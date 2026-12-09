import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { SmsTemplate } from '../core/data/sms-templates';
import { ContactContext, MessageChannel } from '../core/models';
import { CommunicationsService } from '../core/services/communications.service';
import { AsyncDataService } from '../core/services/async-data.service';
import { smsUri } from '../core/utils/phone.util';

export interface SendMessageDialogData {
  context: ContactContext;
  templates: SmsTemplate[];
  defaultBody?: string;
}

export interface SendMessageDialogResult {
  body: string;
  channel: MessageChannel;
  templateId?: string;
  openWhatsApp?: boolean;
}

@Component({
  selector: 'qbc-send-message-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
  ],
  template: `
    <h2 mat-dialog-title>WhatsApp message</h2>
    <mat-dialog-content>
      <p class="recipient">
        To: <strong>{{ data.context.customerName || 'Customer' }}</strong>
        · {{ data.context.phone }}
        @if (data.context.orderNumber) {
          <br /><span class="order">Order {{ data.context.orderNumber }}</span>
        }
      </p>
      <p class="wa-hint">
        Opens WhatsApp with your message ready to send (same as Click to Chat).
      </p>
      <form [formGroup]="form" class="msg-form">
        <mat-form-field appearance="outline" class="full">
          <mat-label>Template</mat-label>
          <mat-select formControlName="templateId" (selectionChange)="onTemplate($event.value)">
            <mat-option value="">Custom message</mat-option>
            @for (t of data.templates; track t.id) {
              <mat-option [value]="t.id">{{ t.label }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline" class="full">
          <mat-label>Message</mat-label>
          <textarea matInput rows="5" formControlName="body"></textarea>
          <mat-hint align="end">{{ form.controls.body.value.length }} / 480</mat-hint>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Cancel</button>
      <button mat-stroked-button type="button" (click)="sendViaSms()">SMS instead</button>
      <button mat-flat-button class="wa-btn" type="button" (click)="sendViaWhatsApp()">
        <mat-icon>chat</mat-icon>
        Open WhatsApp
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .recipient {
      margin: 0 0 0.5rem;
      font-size: 0.9rem;
      color: var(--qbc-text-muted, #64748b);
    }
    .wa-hint {
      margin: 0 0 1rem;
      font-size: 0.8125rem;
      color: #64748b;
    }
    .order {
      font-size: 0.85rem;
    }
    .msg-form {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      min-width: 280px;
    }
    .full {
      width: 100%;
    }
    .wa-btn {
      background: #25d366 !important;
      color: #fff !important;
    }
    .wa-btn mat-icon {
      margin-right: 4px;
    }
  `,
})
export class SendMessageDialogComponent {
  private readonly ref = inject(MatDialogRef<SendMessageDialogComponent, SendMessageDialogResult>);
  readonly data = inject<SendMessageDialogData>(MAT_DIALOG_DATA);
  private readonly fb = inject(FormBuilder);
  private readonly comms = inject(CommunicationsService);
  private readonly dataSvc = inject(AsyncDataService).api;

  readonly form = this.fb.nonNullable.group({
    templateId: [''],
    body: [this.data.defaultBody ?? '', [Validators.required, Validators.maxLength(480)]],
  });

  async onTemplate(templateId: string): Promise<void> {
    if (!templateId) return;
    const t = this.data.templates.find((x) => x.id === templateId);
    if (!t) return;
    const sale = this.data.context.saleId
      ? await this.dataSvc.getSale(this.data.context.saleId)
      : undefined;
    this.form.patchValue({ body: this.comms.applyTemplate(t, this.data.context, sale) });
  }

  sendViaWhatsApp(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.ref.close({
      body: v.body,
      channel: 'whatsapp',
      templateId: v.templateId || undefined,
      openWhatsApp: true,
    });
  }

  sendViaSms(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const body = this.form.controls.body.value;
    if (typeof window !== 'undefined') {
      window.location.href = smsUri(this.data.context.phone, body);
    }
    this.ref.close({
      body,
      channel: 'sms',
      templateId: this.form.controls.templateId.value || undefined,
      openWhatsApp: false,
    });
  }
}
