/**
 * Signalling port for WebRTC calls. WebRTC moves the audio peer to peer, but the two sides must
 * first swap an offer, an answer and network candidates through some channel. That channel is
 * this port, so it can be swapped without touching the call logic (same idea as the data layer).
 *
 * Shipped adapter: BroadcastChannel, which connects two tabs of the same browser. It is enough to
 * try the softphone for real. For calls between real people on different devices, add an adapter
 * backed by Firestore or a WebSocket and provide it as CALL_SIGNALLING.
 */
import { InjectionToken } from '@angular/core';

export type SignalMessage =
  | { type: 'invite'; callId: string; from: string; fromName: string; to: string; offer: RTCSessionDescriptionInit }
  | { type: 'answer'; callId: string; to: string; answer: RTCSessionDescriptionInit }
  | { type: 'candidate'; callId: string; to: string; candidate: RTCIceCandidateInit }
  | { type: 'reject'; callId: string; to: string }
  | { type: 'hangup'; callId: string; to: string };

export interface CallSignalling {
  send(message: SignalMessage): void;
  /** Returns an unsubscribe function. */
  listen(handler: (message: SignalMessage) => void): () => void;
}

export const CALL_SIGNALLING = new InjectionToken<CallSignalling>('CALL_SIGNALLING', {
  providedIn: 'root',
  factory: () => new BroadcastChannelSignalling(),
});

export class BroadcastChannelSignalling implements CallSignalling {
  private readonly channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('qbc-call-signalling');

  send(message: SignalMessage): void {
    this.channel?.postMessage(message);
  }

  listen(handler: (message: SignalMessage) => void): () => void {
    if (!this.channel) return () => undefined;
    const fn = (e: MessageEvent<SignalMessage>) => handler(e.data);
    this.channel.addEventListener('message', fn);
    return () => this.channel?.removeEventListener('message', fn);
  }
}
