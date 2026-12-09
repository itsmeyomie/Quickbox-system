import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { CommunicationsService } from '../../../core/services/communications.service';
import { CallRecord, ContactContext, MessageRecord, Ticket, TicketCategory, TicketPriority } from '../../../core/models';
import { AgentStats, teamTotals } from '../../../core/domain/agent-stats';
import { CATEGORY_LABELS, slaState, SlaState } from '../../../core/domain/ticket-rules';
import { WebRtcCallService } from '../../../core/services/webrtc-call.service';
import { PageHeaderComponent } from '../../../shared/page-header.component';
import { ContactActionsComponent } from '../../../shared/contact-actions.component';

@Component({
  selector: 'qbc-call-center-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DatePipe,
    PageHeaderComponent,
    ContactActionsComponent,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSnackBarModule,
    MatTabsModule,
  ],
  templateUrl: './call-center-page.component.html',
  styleUrl: './call-center-page.component.scss',
})
export class CallCenterPageComponent implements OnInit, OnDestroy {
  private readonly data = inject(AsyncDataService).api;
  private readonly comms = inject(CommunicationsService);
  private readonly fb = inject(FormBuilder);
  private readonly snack = inject(MatSnackBar);
  readonly rtc = inject(WebRtcCallService);

  readonly tickets = signal<Ticket[]>([]);
  readonly perf = signal<AgentStats[]>([]);
  readonly totals = computed(() => teamTotals(this.perf()));
  readonly selectedId = signal<string | null>(null);
  readonly selected = computed(() => this.tickets().find((t) => t.id === this.selectedId()) ?? null);
  readonly ticketFilter = new FormControl<'open' | 'all'>('open');
  readonly actionText = new FormControl('', { nonNullable: true });
  readonly lineToCall = new FormControl('', { nonNullable: true });
  readonly categories = Object.entries(CATEGORY_LABELS) as [TicketCategory, string][];
  readonly priorities: TicketPriority[] = ['low', 'normal', 'high', 'urgent'];
  readonly now = signal(new Date().toISOString());
  private tick: ReturnType<typeof setInterval> | null = null;

  readonly ticketForm = this.fb.nonNullable.group({
    subject: ['', Validators.required],
    customerPhone: ['', Validators.required],
    customerName: [''],
    orderNumber: [''],
    category: this.fb.nonNullable.control<TicketCategory>('delivery_delay'),
    priority: this.fb.nonNullable.control<TicketPriority>('normal'),
    description: [''],
  });

  readonly dispositionFilter = new FormControl<'all' | CallRecord['disposition']>('all');
  readonly messageChannelFilter = new FormControl<'all' | MessageRecord['channel']>('all');
  readonly calls = signal<CallRecord[]>([]);
  readonly messages = signal<MessageRecord[]>([]);
  readonly stats = signal({ total: 0, answered: 0, callbacks: 0, messages: 0 });

  readonly logForm = this.fb.nonNullable.group({
    customerPhone: ['', Validators.required],
    customerName: [''],
    disposition: this.fb.nonNullable.control<CallRecord['disposition']>('answered'),
    agentName: [this.comms.agentName(), Validators.required],
    notes: [''],
  });

  readonly quickContact = this.fb.nonNullable.group({
    phone: ['', Validators.required],
    customerName: [''],
    orderNumber: [''],
  });

  readonly callColumns = [
    'createdAt',
    'phone',
    'customer',
    'orderNumber',
    'disposition',
    'via',
    'duration',
    'agent',
    'actions',
  ];
  readonly messageColumns = ['createdAt', 'phone', 'customer', 'channel', 'body', 'sender', 'status'];

  async ngOnInit(): Promise<void> {
    await this.refresh();
    this.tick = setInterval(() => this.now.set(new Date().toISOString()), 30_000);
    this.dispositionFilter.valueChanges.subscribe(() => void this.refreshCalls());
    this.messageChannelFilter.valueChanges.subscribe(() => void this.refreshMessages());
  }

  ngOnDestroy(): void {
    if (this.tick) clearInterval(this.tick);
  }

  async refresh(): Promise<void> {
    await this.refreshTickets();
    await this.refreshCalls();
    await this.refreshMessages();
    const allCalls = await this.data.getCalls();
    this.stats.set({
      total: allCalls.length,
      answered: allCalls.filter(
        (c) => c.disposition === 'answered' || c.disposition === 'confirmed'
      ).length,
      callbacks: allCalls.filter((c) => c.disposition === 'callback').length,
      messages: (await this.data.getMessages()).length,
    });
  }

  async refreshTickets(): Promise<void> {
    this.tickets.set(await this.data.getTickets());
    this.perf.set(await this.data.getAgentPerformance());
  }

  visibleTickets(): Ticket[] {
    const all = this.tickets();
    return this.ticketFilter.value === 'all' ? all : all.filter((t) => t.status !== 'resolved' && t.status !== 'closed');
  }

  sla(t: Ticket): SlaState {
    return slaState(t, this.now());
  }

  label(c: TicketCategory): string {
    return CATEGORY_LABELS[c];
  }

  async openTicket(): Promise<void> {
    if (this.ticketForm.invalid) {
      this.ticketForm.markAllAsTouched();
      return;
    }
    const v = this.ticketForm.getRawValue();
    try {
      const t = await this.data.openTicket({
        subject: v.subject,
        description: v.description || undefined,
        category: v.category,
        priority: v.priority,
        customerPhone: v.customerPhone,
        customerName: v.customerName || undefined,
        orderNumber: v.orderNumber || undefined,
        agent: this.comms.agentName(),
      });
      this.ticketForm.patchValue({ subject: '', description: '', orderNumber: '' });
      await this.refreshTickets();
      this.selectedId.set(t.id);
      this.snack.open(`Ticket ${t.number} opened`, 'OK', { duration: 2500 });
    } catch (e) {
      this.snack.open(e instanceof Error ? e.message : 'Could not open ticket', 'OK', { duration: 4000 });
    }
  }

  async act(action: 'note' | 'start' | 'escalate' | 'resolve' | 'close' | 'reopen'): Promise<void> {
    const t = this.selected();
    if (!t) return;
    try {
      await this.data.ticketAction(t.id, action, this.comms.agentName(), this.actionText.value);
      this.actionText.setValue('');
      await this.refreshTickets();
    } catch (e) {
      this.snack.open(e instanceof Error ? e.message : 'Action failed', 'OK', { duration: 4000 });
    }
  }

  async startWebCall(): Promise<void> {
    if (!this.lineToCall.value.trim()) return;
    await this.rtc.call(this.lineToCall.value.trim());
  }

  async endWebCall(): Promise<void> {
    this.rtc.hangUp();
    setTimeout(() => void this.refresh(), 300);
  }

  mmss(total: number): string {
    return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
  }

  async refreshCalls(): Promise<void> {
    const d = this.dispositionFilter.value;
    const list =
      d && d !== 'all' ? await this.data.getCalls({ disposition: d }) : await this.data.getCalls();
    this.calls.set(list);
  }

  async refreshMessages(): Promise<void> {
    const ch = this.messageChannelFilter.value;
    const list =
      ch && ch !== 'all' ? await this.data.getMessages({ channel: ch }) : await this.data.getMessages();
    this.messages.set(list);
  }

  quickContext(): ContactContext {
    const v = this.quickContact.getRawValue();
    return {
      phone: v.phone,
      customerName: v.customerName || undefined,
      orderNumber: v.orderNumber || undefined,
    };
  }

  quickCall(): void {
    if (this.quickContact.invalid) {
      this.quickContact.markAllAsTouched();
      return;
    }
    void this.comms.placeCall(this.quickContext());
  }

  quickMessage(): void {
    if (this.quickContact.invalid) {
      this.quickContact.markAllAsTouched();
      return;
    }
    void this.comms.openSendMessageDialog(this.quickContext(), { onComplete: () => void this.refresh() });
  }

  async submitLog(): Promise<void> {
    if (this.logForm.invalid) return;
    const v = this.logForm.getRawValue();
    await this.data.logCall({
      customerPhone: v.customerPhone,
      customerName: v.customerName || undefined,
      disposition: v.disposition,
      direction: 'inbound',
      agentName: v.agentName,
      notes: v.notes || undefined,
    });
    this.logForm.patchValue({ customerPhone: '', customerName: '', notes: '' });
    await this.refresh();
    this.snack.open('Call logged', 'OK', { duration: 2000 });
  }

  rowContext(row: CallRecord): ContactContext {
    return {
      phone: row.customerPhone,
      customerName: row.customerName,
      saleId: row.saleId,
      orderNumber: row.orderNumber,
    };
  }
}
