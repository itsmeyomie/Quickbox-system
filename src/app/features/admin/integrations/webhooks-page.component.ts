import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { WebhookDelivery, WebhookSubscription } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-webhooks-page',
  standalone: true,
  imports: [
    DatePipe,
    MatButtonModule,
    MatSlideToggleModule,
    MatTableModule,
    PageHeaderComponent,
    MatSnackBarModule,
  ],
  templateUrl: './webhooks-page.component.html',
  styleUrl: './webhooks-page.component.scss',
})
export class WebhooksPageComponent {
  private readonly data = inject(AsyncDataService).api;
  private readonly snack = inject(MatSnackBar);

  readonly subs = signal<WebhookSubscription[]>([]);
  readonly deliveries = signal<WebhookDelivery[]>([]);

  readonly subColumns = ['merchant', 'url', 'events', 'active', 'actions'];
  readonly delColumns = ['createdAt', 'subscription', 'event', 'status', 'responseCode'];

  constructor() {
    void this.refresh();
  }

  async refresh(): Promise<void> {
    this.subs.set(await this.data.getWebhookSubscriptions());
    this.deliveries.set(await this.data.getWebhookDeliveries());
  }

  subscriptionLabel(id: string): string {
    const sub = this.subs().find((s) => s.id === id);
    return sub ? `${sub.merchantName || 'Org'} · ${sub.url}` : id;
  }

  async toggle(sub: WebhookSubscription, active: boolean): Promise<void> {
    if (sub.active === active) return;
    await this.data.toggleWebhookSubscription(sub.id, active);
    await this.refresh();
    this.snack.open(active ? 'Webhook enabled' : 'Webhook paused', 'OK', { duration: 2000 });
  }

  async test(subId: string): Promise<void> {
    await this.data.testWebhookSubscription(subId);
    await this.refresh();
    this.snack.open('Test delivery recorded', 'OK', { duration: 2200 });
  }
}
