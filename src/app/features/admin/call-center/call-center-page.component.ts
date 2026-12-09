import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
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
import { CallRecord, ContactContext, MessageRecord } from '../../../core/models';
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
export class CallCenterPageComponent implements OnInit {
  private readonly data = inject(AsyncDataService).api;
  private readonly comms = inject(CommunicationsService);
  private readonly fb = inject(FormBuilder);
  private readonly snack = inject(MatSnackBar);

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
    'agent',
    'actions',
  ];
  readonly messageColumns = ['createdAt', 'phone', 'customer', 'channel', 'body', 'sender', 'status'];

  async ngOnInit(): Promise<void> {
    await this.refresh();
    this.dispositionFilter.valueChanges.subscribe(() => void this.refreshCalls());
    this.messageChannelFilter.valueChanges.subscribe(() => void this.refreshMessages());
  }

  async refresh(): Promise<void> {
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
