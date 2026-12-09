import { SpacedCurrencyPipe as CurrencyPipe } from '../../shared/spaced-currency.pipe';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs/operators';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FormsModule } from '@angular/forms';
import { ShopCartService } from '../../core/services/shop-cart.service';
import { SHOP_ROUTES } from '../../core/shop/shop-routes.token';
import { BrandLogoComponent } from '../../shared/brand-logo.component';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'qbc-shop-cart',
  standalone: true,
  imports: [
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatTableModule,
    MatSnackBarModule,
    MatFormFieldModule,
    MatInputModule,
    FormsModule,
    CurrencyPipe,
    BrandLogoComponent,
  ],
  template: `
    <header class="head">
      <qbc-brand-logo variant="light" [width]="40" [height]="40" [fallbackFontSize]="14" />
      <div class="head-text">
        <h1>Your cart</h1>
        <a mat-stroked-button [routerLink]="shopRoutes.browse">← Continue shopping</a>
      </div>
    </header>
    @if (cart.lines().length === 0) {
      <mat-card class="empty-card">
        <p>Your cart is empty.</p>
        <a mat-flat-button color="primary" [routerLink]="shopRoutes.browse">Browse products</a>
      </mat-card>
    } @else {
      <mat-card class="card">
        <table mat-table [dataSource]="cart.lines()" class="table">
          <ng-container matColumnDef="name">
            <th mat-header-cell *matHeaderCellDef>Product</th>
            <td mat-cell *matCellDef="let row">
              <strong>{{ row.name }}</strong>
              <div class="sub">{{ row.sku }} · {{ row.merchantName || 'Seller' }}</div>
            </td>
          </ng-container>
          <ng-container matColumnDef="price">
            <th mat-header-cell *matHeaderCellDef>Price</th>
            <td mat-cell *matCellDef="let row">
              {{ row.unitPrice | currency: currencyCode : currencyDisplay : digits : localeId }}
            </td>
          </ng-container>
          <ng-container matColumnDef="qty">
            <th mat-header-cell *matHeaderCellDef>Qty</th>
            <td mat-cell *matCellDef="let row">
              <mat-form-field appearance="outline" class="qty" subscriptSizing="dynamic">
                <input
                  matInput
                  type="number"
                  min="1"
                  [max]="cart.availableForProduct(row.productId)"
                  [(ngModel)]="qtyDraft[row.productId]"
                  (blur)="applyQty(row.productId)"
                />
              </mat-form-field>
            </td>
          </ng-container>
          <ng-container matColumnDef="lineTotal">
            <th mat-header-cell *matHeaderCellDef>Line total</th>
            <td mat-cell *matCellDef="let row">
              {{
                row.quantity * row.unitPrice | currency: currencyCode : currencyDisplay : digits : localeId
              }}
            </td>
          </ng-container>
          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef></th>
            <td mat-cell *matCellDef="let row">
              <button mat-button type="button" color="warn" (click)="remove(row.productId)">Remove</button>
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
        </table>
        <div class="summary">
          <p>
            <strong>Subtotal:</strong>
            {{ cart.subtotal() | currency: currencyCode : currencyDisplay : digits : localeId }}
          </p>
          <a mat-flat-button color="primary" [routerLink]="shopRoutes.checkout">Proceed to checkout</a>
        </div>
      </mat-card>
    }
  `,
  styles: `
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: 16px;
      margin-bottom: 20px;
    }
    .head-text {
      flex: 1;
      min-width: 200px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .head h1 {
      margin: 0;
      font-size: 1.5rem;
    }
    .empty-card {
      padding: 24px;
      text-align: center;
    }
    .card {
      padding: 0;
      overflow: hidden;
    }
    .table {
      width: 100%;
    }
    .sub {
      font-size: 0.8rem;
      color: #64748b;
    }
    .qty {
      width: 88px;
      margin: 0;
    }
    .summary {
      padding: 16px 20px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
  `,
})
export class ShopCartComponent implements OnInit {
  readonly cart = inject(ShopCartService);
  readonly shopRoutes = inject(SHOP_ROUTES);
  private readonly snack = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly columns = ['name', 'price', 'qty', 'lineTotal', 'actions'];
  readonly currencyCode = environment.currency.code;
  readonly currencyDisplay = environment.currency.display;
  readonly digits = environment.currency.digitsInfo;
  readonly localeId = environment.locale.defaultBcp47;

  /** Two-way draft for qty inputs */
  qtyDraft: Record<string, number> = {};

  ngOnInit(): void {
    void this.cart.loadAvailability();
    this.syncDrafts();
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => this.syncDrafts());
  }

  private syncDrafts(): void {
    for (const line of this.cart.lines()) {
      this.qtyDraft[line.productId] = line.quantity;
    }
  }

  async applyQty(productId: string): Promise<void> {
    const v = Math.floor(Number(this.qtyDraft[productId]) || 1);
    const r = await this.cart.setQuantity(productId, v);
    if (!r.ok) {
      this.snack.open(r.message ?? 'Invalid quantity', 'OK', { duration: 3000 });
    }
    this.syncDrafts();
  }

  remove(productId: string): void {
    this.cart.remove(productId);
    delete this.qtyDraft[productId];
  }
}
