import { SpacedCurrencyPipe as CurrencyPipe } from '../../shared/spaced-currency.pipe';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { Sale } from '../../core/models';
import { AsyncDataService } from '../../core/services/async-data.service';
import { SHOP_ROUTES } from '../../core/shop/shop-routes.token';
import { BrandLogoComponent } from '../../shared/brand-logo.component';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'qbc-shop-done',
  standalone: true,
  imports: [RouterLink, MatCardModule, MatButtonModule, CurrencyPipe, BrandLogoComponent],
  template: `
    <header class="done-head">
      <qbc-brand-logo variant="light" [width]="56" [height]="56" [fallbackFontSize]="18" />
      <div>
        <h1>Thank you!</h1>
        <p class="lead">Your order was placed. Keep these references for tracking.</p>
      </div>
    </header>
    @if (sales().length === 0) {
      <mat-card class="card">
        <p>We could not load order details. Check Admin → Orders for new web shop orders.</p>
        <a mat-flat-button color="primary" [routerLink]="shopRoutes.browse">Back to shop</a>
      </mat-card>
    } @else {
      @for (sale of sales(); track sale.id) {
        <mat-card class="card">
          <p class="ord"><strong>Order</strong> {{ sale.orderNumber }}</p>
          <p><strong>Merchant:</strong> {{ sale.merchantName || sale.merchantId }}</p>
          <p>
            <strong>Total:</strong>
            {{ sale.totalAmount | currency: currencyCode : currencyDisplay : digits : localeId }}
          </p>
          <a mat-stroked-button [routerLink]="['/track', sale.trackingToken]">Track shipment</a>
        </mat-card>
      }
      <div class="actions">
        <a mat-flat-button color="primary" [routerLink]="shopRoutes.browse">Continue shopping</a>
        @if (shopRoutes.orders) {
          <a mat-stroked-button [routerLink]="shopRoutes.orders">My orders</a>
        }
        <a mat-button routerLink="/login">Staff login</a>
      </div>
    }
  `,
  styles: `
    .done-head {
      display: flex;
      gap: 16px;
      align-items: flex-start;
      margin-bottom: 20px;
    }
    h1 {
      margin: 0 0 8px;
    }
    .lead {
      color: #64748b;
      margin: 0;
    }
    .card {
      padding: 16px;
      margin-bottom: 12px;
    }
    .ord {
      margin-top: 0;
    }
    .actions {
      margin-top: 20px;
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }
  `,
})
export class ShopDoneComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(AsyncDataService).api;
  readonly shopRoutes = inject(SHOP_ROUTES);

  readonly sales = signal<Sale[]>([]);

  readonly currencyCode = environment.currency.code;
  readonly currencyDisplay = environment.currency.display;
  readonly digits = environment.currency.digitsInfo;
  readonly localeId = environment.locale.defaultBcp47;

  async ngOnInit(): Promise<void> {
    const raw = this.route.snapshot.queryParamMap.get('ids') ?? '';
    const ids = raw.split(',').map((s) => s.trim()).filter(Boolean);
    const list = (await Promise.all(ids.map((id) => this.data.getSale(id)))).filter(
      (s): s is Sale => !!s
    );
    this.sales.set(list);
  }
}
