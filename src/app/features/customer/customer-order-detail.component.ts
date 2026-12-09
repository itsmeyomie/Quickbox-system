import { DatePipe } from '@angular/common';
import { SpacedCurrencyPipe as CurrencyPipe } from '../../shared/spaced-currency.pipe';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { codBalanceDue } from '../../core/utils/money.util';
import { AuthService } from '../../core/services/auth.service';
import { AsyncDataService } from '../../core/services/async-data.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { SALE_STATUS_LABELS, Sale } from '../../core/models';
import { StatusChipComponent } from '../../shared/status-chip.component';
import { MpesaStkPanelComponent } from '../../shared/mpesa-stk-panel.component';
import { SaleProductsPipe } from '../../shared/sale-products.pipe';
import { normalizePhone } from '../../core/utils/phone.util';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'qbc-customer-order-detail',
  standalone: true,
  imports: [
    RouterLink,
    MatCardModule,
    MatButtonModule,
    PageHeaderComponent,
    TranslatePipe,
    DatePipe,
    CurrencyPipe,
    StatusChipComponent,
    MpesaStkPanelComponent,
    SaleProductsPipe,
  ],
  template: `
    <qbc-page-header
      [title]="i18n.t('customer.orderDetail')"
      backLink="/customer/orders"
      [backLabel]="i18n.t('customer.ordersTitle')"
    />
    @if (sale(); as s) {
      <mat-card class="card">
        <p class="order-line">
          <strong>{{ s.orderNumber }}</strong>
          <qbc-status-chip [status]="s.status" />
        </p>
        <p>{{ s.customerName }}</p>
        <p class="phone">{{ s.customerPhone }}</p>
        <p><strong>Product:</strong> {{ s | saleProducts }}</p>
        <p>{{ s.deliveryAddress.line1 }}, {{ s.deliveryAddress.city }}</p>
        @if (s.assignedDriverName) {
          <p>Driver: {{ s.assignedDriverName }}</p>
        }
        <p>
          {{ 'customer.colCreated' | t }}: {{ s.createdAt | date: 'medium' : undefined : i18n.bcp47() }}
        </p>
        @if (s.scheduledDate) {
          <p>Scheduled: {{ s.scheduledDate | date: 'mediumDate' : undefined : i18n.bcp47() }}</p>
        }
        <p>
          {{ 'customer.colTotal' | t }}:
          {{ s.totalAmount | currency: currencyCode : currencyDisplay : digits : i18n.bcp47() }}
        </p>
        <p>
          {{ 'customer.codBalance' | t }}:
          <strong>{{ codDue() | currency: currencyCode : currencyDisplay : digits : i18n.bcp47() }}</strong>
        </p>
        <h3>Timeline</h3>
        <ul>
          @for (h of s.statusHistory; track h.at + h.status) {
            <li>{{ labels[h.status] }} — {{ h.at | date: 'short' : undefined : i18n.bcp47() }}</li>
          }
        </ul>
        <a mat-stroked-button [routerLink]="['/track', s.trackingToken]">{{ 'customer.track' | t }}</a>
        @if (stkEnabled && codDue() > 0) {
          <qbc-mpesa-stk-panel [saleId]="s.id" [maxAmount]="codDue()" />
        }
      </mat-card>
    } @else {
      <p class="warn">Order not found or does not match your phone.</p>
    }
  `,
  styles: `
    .card {
      padding: 20px;
    }
    .order-line {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .warn {
      color: #b45309;
    }
  `,
})
export class CustomerOrderDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly data = inject(AsyncDataService).api;
  private readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);

  readonly sale = signal<Sale | null>(null);
  readonly labels = SALE_STATUS_LABELS;

  readonly stkEnabled = environment.mpesa.stkUiEnabled;
  readonly currencyCode = environment.currency.code;
  readonly currencyDisplay = environment.currency.display;
  readonly digits = environment.currency.digitsInfo;

  readonly codDue = computed(() => {
    const s = this.sale();
    return s ? codBalanceDue(s) : 0;
  });

  async ngOnInit(): Promise<void> {
    const phone = this.auth.user()?.customerPhone;
    if (!phone) {
      void this.router.navigate(['/login'], { queryParams: { portal: 'customer' } });
      return;
    }
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      void this.router.navigate(['/customer', 'orders']);
      return;
    }
    const s = await this.data.getSale(id);
    if (!s || normalizePhone(s.customerPhone) !== normalizePhone(phone)) {
      this.sale.set(null);
      return;
    }
    this.sale.set(s);
  }
}
