import { SpacedCurrencyPipe as CurrencyPipe } from '../../shared/spaced-currency.pipe';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FormsModule } from '@angular/forms';
import { Product } from '../../core/models';
import { SHOP_ROUTES } from '../../core/shop/shop-routes.token';
import { AsyncDataService } from '../../core/services/async-data.service';
import { ShopCartService } from '../../core/services/shop-cart.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { BrandLogoComponent } from '../../shared/brand-logo.component';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'qbc-shop-browse',
  standalone: true,
  imports: [
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatSnackBarModule,
    MatFormFieldModule,
    MatInputModule,
    FormsModule,
    CurrencyPipe,
    TranslatePipe,
    BrandLogoComponent,
  ],
  template: `
    <header class="head">
      <qbc-brand-logo variant="light" [width]="48" [height]="48" [fallbackFontSize]="16" />
      <div class="head-text">
      <h1>Warehouse catalog</h1>
      <p>Add items to your cart. Stock is limited to what is available in the warehouse (demo).</p>
      <a mat-stroked-button [routerLink]="shopRoutes.cart">View cart ({{ cart.totalQuantity() }})</a>
      </div>
    </header>
    <div class="grid">
      @for (row of rows(); track row.product.id) {
        <mat-card class="card">
          <div class="card-top">
            <span class="sku">{{ row.product.sku }}</span>
            @if (row.available <= 0) {
              <span class="badge out">Out of stock</span>
            } @else if (row.available < 10) {
              <span class="badge low">Only {{ row.available }} left</span>
            }
          </div>
          <h2>{{ row.product.name }}</h2>
          <p class="merchant">{{ row.product.merchantName || 'Merchant' }}</p>
          <p class="price">
            {{ row.unitPrice | currency: currencyCode : currencyDisplay : digits : localeId }}
          </p>
          @if (row.available > 0) {
            <div class="row">
              <mat-form-field appearance="outline" class="qty-field" subscriptSizing="dynamic">
                <mat-label>Qty</mat-label>
                <input matInput type="number" min="1" [max]="row.available" [(ngModel)]="qty[row.product.id]" />
              </mat-form-field>
              <button mat-flat-button color="primary" type="button" (click)="add(row.product, row.available)">
                {{ 'customer.addToCart' | t }}
              </button>
            </div>
          }
        </mat-card>
      }
    </div>
    @if (rows().length === 0) {
      <p class="empty">No products are listed for online sale yet (need active SKU + list price + stock).</p>
    }
  `,
  styles: `
    .head {
      margin-bottom: 24px;
      display: flex;
      gap: 16px;
      align-items: flex-start;
      flex-wrap: wrap;
    }
    .head-text {
      flex: 1;
      min-width: 200px;
    }
    .head h1 {
      margin: 0 0 8px;
      font-size: 1.5rem;
    }
    .head p {
      margin: 0 0 12px;
      color: #64748b;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 16px;
    }
    .card {
      padding: 16px;
    }
    .card-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
    }
    .sku {
      font-size: 0.75rem;
      color: #64748b;
      font-weight: 600;
    }
    .badge {
      font-size: 0.7rem;
      padding: 2px 8px;
      border-radius: 999px;
      font-weight: 600;
    }
    .badge.out {
      background: #fee2e2;
      color: #b91c1c;
    }
    .badge.low {
      background: #fef3c7;
      color: #b45309;
    }
    .card h2 {
      margin: 0 0 4px;
      font-size: 1.05rem;
    }
    .merchant {
      margin: 0 0 8px;
      font-size: 0.875rem;
      color: #64748b;
    }
    .price {
      margin: 0 0 12px;
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--qbc-primary-dark);
    }
    .row {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      flex-wrap: wrap;
    }
    .qty-field {
      width: 88px;
      margin: 0;
    }
    .empty {
      color: #64748b;
    }
  `,
})
export class ShopBrowseComponent implements OnInit {
  private readonly data = inject(AsyncDataService).api;
  readonly cart = inject(ShopCartService);
  readonly shopRoutes = inject(SHOP_ROUTES);
  private readonly snack = inject(MatSnackBar);

  readonly rows = signal<{ product: Product; available: number; unitPrice: number }[]>([]);
  /** qty input per product id */
  qty: Record<string, number> = {};

  readonly currencyCode = environment.currency.code;
  readonly currencyDisplay = environment.currency.display;
  readonly digits = environment.currency.digitsInfo;
  readonly localeId = environment.locale.defaultBcp47;

  async ngOnInit(): Promise<void> {
    await this.refresh();
  }

  async refresh(): Promise<void> {
    const list = await this.data.getShopCatalog();
    this.rows.set(list);
    for (const r of list) {
      if (this.qty[r.product.id] == null) this.qty[r.product.id] = 1;
    }
  }

  async add(product: Product, maxAvail: number): Promise<void> {
    const raw = this.qty[product.id] ?? 1;
    const qty = Math.min(Math.max(1, Math.floor(Number(raw)) || 1), maxAvail);
    const r = await this.cart.add(product, qty);
    if (r.ok) {
      this.snack.open(`Added ${qty} × ${product.name}`, 'OK', { duration: 2000 });
    } else {
      this.snack.open(r.message ?? 'Could not add', 'Dismiss', { duration: 4000 });
    }
  }
}
