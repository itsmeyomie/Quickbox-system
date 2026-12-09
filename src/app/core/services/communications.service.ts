import { inject, Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { SMS_TEMPLATES, SmsTemplate } from '../data/sms-templates';
import { ContactContext, MessageChannel, MessageRecord, Sale } from '../models';
import { openWhatsApp, whatsappChatUrl } from '../utils/phone.util';
import { AuthService } from './auth.service';
import { AsyncDataService } from './async-data.service';
import {
  SendMessageDialogComponent,
  SendMessageDialogData,
  SendMessageDialogResult,
} from '../../shared/send-message-dialog.component';

@Injectable({ providedIn: 'root' })
export class CommunicationsService {
  private readonly data = inject(AsyncDataService).api;
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);

  readonly templates = SMS_TEMPLATES;

  agentName(): string {
    return this.auth.user()?.displayName ?? 'Agent';
  }

  /**
   * Opens the customer in WhatsApp (chat screen — tap the phone icon there to voice-call).
   * Logs the attempt in QuickBox.
   */
  async placeCall(ctx: ContactContext, disposition: CallDispositionQuick = 'callback'): Promise<void> {
    const phone = ctx.phone?.trim();
    if (!phone) {
      this.snack.open('No phone number', 'Dismiss', { duration: 3000 });
      return;
    }
    if (!whatsappChatUrl(phone)) {
      this.snack.open('Invalid phone number for WhatsApp', 'Dismiss', { duration: 4000 });
      return;
    }
    await this.data.logCall({
      customerPhone: phone,
      customerName: ctx.customerName,
      saleId: ctx.saleId,
      orderNumber: ctx.orderNumber,
      disposition,
      direction: 'outbound',
      agentName: this.agentName(),
      notes: 'WhatsApp chat opened (voice call from WhatsApp app)',
    });
    openWhatsApp(phone);
    this.snack.open(
      'WhatsApp opened — tap the call icon in the chat to ring the customer',
      'OK',
      { duration: 5000 }
    );
  }

  async openSendMessageDialog(
    ctx: ContactContext,
    hooks?: { onComplete?: () => void }
  ): Promise<void> {
    const phone = ctx.phone?.trim();
    if (!phone) {
      this.snack.open('No phone number', 'Dismiss', { duration: 3000 });
      return;
    }
    const sale = ctx.saleId ? await this.data.getSale(ctx.saleId) : undefined;
    const ref = this.dialog.open(SendMessageDialogComponent, {
      width: '480px',
      maxWidth: '95vw',
      data: {
        context: ctx,
        templates: this.templates,
        defaultBody: this.applyTemplate(this.templates[0], ctx, sale),
      } satisfies SendMessageDialogData,
    });
    ref.afterClosed().subscribe(async (result: SendMessageDialogResult | undefined) => {
      if (!result) return;
      try {
        const record = await this.sendMessage({
          phone: ctx.phone,
          customerName: ctx.customerName,
          saleId: ctx.saleId,
          orderNumber: ctx.orderNumber,
          body: result.body,
          channel: result.channel,
          templateId: result.templateId,
          openWhatsApp: result.openWhatsApp,
        });
        const via =
          record.channel === 'whatsapp'
            ? 'WhatsApp opened with your message'
            : 'Message logged';
        this.snack.open(`${via} — ${record.recipientPhone}`, 'OK', { duration: 4500 });
        hooks?.onComplete?.();
      } catch (e) {
        this.snack.open((e as Error).message, 'Dismiss', { duration: 6000 });
      }
    });
  }

  async sendMessage(input: {
    phone: string;
    body: string;
    channel?: MessageChannel;
    customerName?: string;
    saleId?: string;
    orderNumber?: string;
    templateId?: string;
    openWhatsApp?: boolean;
  }): Promise<MessageRecord> {
    const body = input.body.trim();
    if (!body) throw new Error('Message cannot be empty');
    if (body.length > 480) throw new Error('Message is too long (max 480 characters)');
    const channel = input.channel ?? 'whatsapp';
    const record = await this.data.sendMessage({
      recipientPhone: input.phone.trim(),
      customerName: input.customerName,
      saleId: input.saleId,
      orderNumber: input.orderNumber,
      channel,
      body,
      templateId: input.templateId,
      senderName: this.agentName(),
    });
    if (channel === 'whatsapp' && input.openWhatsApp !== false) {
      openWhatsApp(input.phone, body);
    }
    return record;
  }

  applyTemplate(template: SmsTemplate, ctx: ContactContext, sale?: Sale): string {
    const trackingUrl =
      ctx.trackingToken && typeof window !== 'undefined'
        ? `${window.location.origin}/track/${ctx.trackingToken}`
        : ctx.orderNumber
          ? `quickbox.co.ke/track`
          : '';
    const cod = ctx.codAmount ?? sale?.codAmount;
    const vars: Record<string, string> = {
      customerName: ctx.customerName ?? sale?.customerName ?? 'Customer',
      orderNumber: ctx.orderNumber ?? sale?.orderNumber ?? '',
      codAmount: cod != null ? String(Math.round(cod)) : '',
      trackingUrl,
    };
    return template.body.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
  }
}

type CallDispositionQuick = 'answered' | 'no_answer' | 'callback' | 'confirmed';
