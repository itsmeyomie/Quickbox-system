import { Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ContactContext } from '../core/models';
import { CommunicationsService } from '../core/services/communications.service';

@Component({
  selector: 'qbc-contact-actions',
  standalone: true,
  imports: [MatButtonModule, MatIconModule, MatTooltipModule],
  template: `
    @if (compact()) {
      <button
        mat-icon-button
        type="button"
        class="wa-action"
        matTooltip="WhatsApp call (opens chat — tap call in WhatsApp)"
        aria-label="WhatsApp call"
        (click)="call($event)"
      >
        <mat-icon>call</mat-icon>
      </button>
      <button
        mat-icon-button
        type="button"
        class="wa-action wa-msg"
        matTooltip="WhatsApp message"
        aria-label="WhatsApp message"
        (click)="message($event)"
      >
        <mat-icon>chat</mat-icon>
      </button>
    } @else {
      <button mat-stroked-button type="button" class="wa-action" (click)="call($event)">
        <mat-icon>call</mat-icon>
        WhatsApp call
      </button>
      <button mat-stroked-button type="button" class="wa-action wa-msg" (click)="message($event)">
        <mat-icon>chat</mat-icon>
        WhatsApp message
      </button>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      flex-wrap: wrap;
    }
    .wa-action {
      border-color: #25d366 !important;
      color: #128c7e !important;
    }
    .wa-msg {
      background: rgba(37, 211, 102, 0.08);
    }
    button mat-icon {
      margin-right: 0.15rem;
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
    button mat-icon:only-child {
      margin-right: 0;
    }
  `,
})
export class ContactActionsComponent {
  private readonly comms = inject(CommunicationsService);

  readonly phone = input.required<string>();
  readonly customerName = input<string>();
  readonly saleId = input<string>();
  readonly orderNumber = input<string>();
  readonly trackingToken = input<string>();
  readonly codAmount = input<number>();
  readonly compact = input(false);

  private context(): ContactContext {
    return {
      phone: this.phone(),
      customerName: this.customerName(),
      saleId: this.saleId(),
      orderNumber: this.orderNumber(),
      trackingToken: this.trackingToken(),
      codAmount: this.codAmount(),
    };
  }

  call(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    void this.comms.placeCall(this.context());
  }

  message(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    void this.comms.openSendMessageDialog(this.context());
  }
}
