import { inject, Injectable, signal } from '@angular/core';
import { AsyncDataService } from './async-data.service';
import { AuthService } from './auth.service';
import { CALL_SIGNALLING, SignalMessage } from './call-signalling';

export type CallState = 'idle' | 'calling' | 'ringing' | 'connected' | 'ended';

export interface IncomingCall {
  callId: string;
  from: string;
  fromName: string;
  offer: RTCSessionDescriptionInit;
}

/** STUN finds public addresses. Calls across strict networks also need a TURN server (add it here). */
const ICE_SERVERS: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];

/**
 * In-browser voice calls. Each browser tab is a "line" with an id; a call is an offer/answer
 * exchange over the signalling port, then audio flows directly between the two sides.
 * Every finished call is written to the call log automatically (channel "webrtc").
 */
@Injectable({ providedIn: 'root' })
export class WebRtcCallService {
  private readonly signalling = inject(CALL_SIGNALLING);
  private readonly data = inject(AsyncDataService).api;
  private readonly auth = inject(AuthService);

  /** This tab's line id. A real deployment would use the signed-in user's id. */
  readonly lineId = `line-${crypto.randomUUID().slice(0, 6)}`;
  readonly state = signal<CallState>('idle');
  readonly incoming = signal<IncomingCall | null>(null);
  readonly peerLabel = signal('');
  readonly muted = signal(false);
  readonly seconds = signal(0);
  readonly error = signal('');

  private pc: RTCPeerConnection | null = null;
  private local: MediaStream | null = null;
  private callId = '';
  private peerId = '';
  private timer: ReturnType<typeof setInterval> | null = null;
  private startedAt = 0;
  private outbound = false;
  private pendingCandidates: RTCIceCandidateInit[] = [];
  private audio: HTMLAudioElement | null = null;

  constructor() {
    this.signalling.listen((m) => void this.onSignal(m));
  }

  get supported(): boolean {
    return typeof RTCPeerConnection !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  }

  private agentName(): string {
    return this.auth.user()?.displayName ?? 'Agent';
  }

  async call(toLine: string, label = toLine): Promise<void> {
    if (this.state() !== 'idle' && this.state() !== 'ended') return;
    this.error.set('');
    if (!this.supported) return this.fail('This browser cannot place in-browser calls.');
    try {
      this.reset();
      this.outbound = true;
      this.callId = crypto.randomUUID();
      this.peerId = toLine;
      this.peerLabel.set(label);
      this.state.set('calling');
      await this.openMic();
      const pc = this.newConnection();
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      this.signalling.send({
        type: 'invite', callId: this.callId, from: this.lineId, fromName: this.agentName(), to: toLine, offer,
      });
    } catch (e) {
      this.fail(this.describe(e));
    }
  }

  async accept(): Promise<void> {
    const inc = this.incoming();
    if (!inc) return;
    try {
      this.outbound = false;
      this.callId = inc.callId;
      this.peerId = inc.from;
      this.peerLabel.set(inc.fromName);
      this.incoming.set(null);
      await this.openMic();
      const pc = this.newConnection();
      await pc.setRemoteDescription(inc.offer);
      await this.flushCandidates();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.signalling.send({ type: 'answer', callId: this.callId, to: this.peerId, answer });
    } catch (e) {
      this.signalling.send({ type: 'reject', callId: inc.callId, to: inc.from });
      this.fail(this.describe(e));
    }
  }

  decline(): void {
    const inc = this.incoming();
    if (!inc) return;
    this.signalling.send({ type: 'reject', callId: inc.callId, to: inc.from });
    this.incoming.set(null);
    this.state.set('idle');
  }

  hangUp(): void {
    if (this.callId && this.peerId) this.signalling.send({ type: 'hangup', callId: this.callId, to: this.peerId });
    void this.finish();
  }

  toggleMute(): void {
    const next = !this.muted();
    this.local?.getAudioTracks().forEach((t) => (t.enabled = !next));
    this.muted.set(next);
  }

  private async onSignal(m: SignalMessage): Promise<void> {
    if (m.to !== this.lineId) return;
    if (m.type === 'invite') {
      if (this.state() !== 'idle' && this.state() !== 'ended') {
        this.signalling.send({ type: 'reject', callId: m.callId, to: m.from });
        return;
      }
      this.incoming.set({ callId: m.callId, from: m.from, fromName: m.fromName, offer: m.offer });
      this.state.set('ringing');
      return;
    }
    if (m.callId !== this.callId && m.callId !== this.incoming()?.callId) return;
    if (m.type === 'answer' && this.pc) {
      await this.pc.setRemoteDescription(m.answer);
      await this.flushCandidates();
    } else if (m.type === 'candidate') {
      if (this.pc?.remoteDescription) await this.pc.addIceCandidate(m.candidate);
      else this.pendingCandidates.push(m.candidate);
    } else if (m.type === 'reject') {
      this.error.set('The other side declined the call.');
      await this.finish(true);
    } else if (m.type === 'hangup') {
      if (this.incoming()) this.incoming.set(null);
      await this.finish();
    }
  }

  private async flushCandidates(): Promise<void> {
    for (const c of this.pendingCandidates.splice(0)) await this.pc?.addIceCandidate(c);
  }

  private async openMic(): Promise<void> {
    this.local = await navigator.mediaDevices.getUserMedia({ audio: true });
  }

  private newConnection(): RTCPeerConnection {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.pc = pc;
    this.local?.getTracks().forEach((t) => pc.addTrack(t, this.local!));
    pc.onicecandidate = (e) => {
      if (e.candidate) this.signalling.send({ type: 'candidate', callId: this.callId, to: this.peerId, candidate: e.candidate.toJSON() });
    };
    pc.ontrack = (e) => {
      this.audio ??= new Audio();
      this.audio.srcObject = e.streams[0];
      void this.audio.play().catch(() => undefined);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') this.markConnected();
      else if (pc.connectionState === 'failed') void this.finish(true);
    };
    return pc;
  }

  private markConnected(): void {
    if (this.state() === 'connected') return;
    this.state.set('connected');
    this.startedAt = Date.now();
    this.timer = setInterval(() => this.seconds.set(Math.round((Date.now() - this.startedAt) / 1000)), 1000);
  }

  private async finish(failed = false): Promise<void> {
    const wasConnected = this.state() === 'connected';
    const duration = wasConnected ? Math.round((Date.now() - this.startedAt) / 1000) : 0;
    const label = this.peerLabel();
    const outbound = this.outbound;
    const hadCall = !!this.callId;
    this.cleanup();
    this.state.set('ended');
    if (hadCall && (wasConnected || outbound)) {
      await this.data.logCall({
        customerPhone: label || 'in-browser line',
        customerName: label || undefined,
        disposition: wasConnected ? 'answered' : 'no_answer',
        direction: outbound ? 'outbound' : 'inbound',
        durationSec: duration,
        agentName: this.agentName(),
        channel: 'webrtc',
        notes: failed && !wasConnected ? 'In-browser call did not connect' : 'In-browser (WebRTC) call',
      });
    }
  }

  private cleanup(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.pc?.close();
    this.pc = null;
    this.local?.getTracks().forEach((t) => t.stop());
    this.local = null;
    if (this.audio) this.audio.srcObject = null;
    this.pendingCandidates = [];
    this.muted.set(false);
  }

  private reset(): void {
    this.cleanup();
    this.seconds.set(0);
    this.callId = '';
    this.peerId = '';
  }

  private fail(message: string): void {
    this.error.set(message);
    this.cleanup();
    this.callId = '';
    this.state.set('idle');
  }

  private describe(e: unknown): string {
    const name = (e as DOMException)?.name;
    if (name === 'NotAllowedError') return 'Microphone permission was denied. Allow it in the browser and try again.';
    if (name === 'NotFoundError') return 'No microphone was found on this device.';
    return e instanceof Error ? e.message : 'The call failed.';
  }
}
