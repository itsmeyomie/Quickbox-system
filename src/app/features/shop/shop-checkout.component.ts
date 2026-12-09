import { SpacedCurrencyPipe as CurrencyPipe } from '../../shared/spaced-currency.pipe';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ShopCartService } from '../../core/services/shop-cart.service';
import { AuthService } from '../../core/services/auth.service';
import { SHOP_ROUTES } from '../../core/shop/shop-routes.token';
import { BrandLogoComponent } from '../../shared/brand-logo.component';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'qbc-shop-checkout',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSnackBarModule,
    CurrencyPipe,
    BrandLogoComponent,
  ],
  template: `
    <header class="head">
      <qbc-brand-logo variant="light" [width]="40" [height]="40" [fallbackFontSize]="14" />
      <div class="head-text">
        <h1>Checkout</h1>
        <a mat-stroked-button [routerLink]="shopRoutes.cart">← Back to cart</a>
      </div>
    </header>
    @if (cart.lines().length === 0) {
      <mat-card class="card pad">
        <p>Your cart is empty.</p>
        <a mat-flat-button color="primary" [routerLink]="shopRoutes.browse">Browse products</a>
      </mat-card>
    } @else {
      <div class="layout">
        <mat-card class="card pad">
          <h2>Delivery &amp; contact</h2>
          <form [formGroup]="form" (ngSubmit)="submit()" class="form">
            <mat-form-field appearance="outline" class="full">
              <mat-label>Full name</mat-label>
              <input matInput formControlName="customerName" />
            </mat-form-field>
            <mat-form-field appearance="outline" class="full">
              <mat-label>Phone</mat-label>
              <input matInput formControlName="customerPhone" placeholder="+254 or 07…" />
            </mat-form-field>
            <mat-form-field appearance="outline" class="full">
              <mat-label>Street / building</mat-label>
              <input matInput formControlName="addressLine1" />
            </mat-form-field>
            <mat-form-field appearance="outline" class="half">
              <mat-label>City</mat-label>
              <input matInput formControlName="city" />
            </mat-form-field>
            <mat-form-field appearance="outline" class="half">
              <mat-label>Zone (optional)</mat-label>
              <input matInput formControlName="zone" />
            </mat-form-field>
            <mat-form-field appearance="outline" class="half">
              <mat-label>Delivery fee ({{ currencyCode }})</mat-label>
              <input matInput type="number" formControlName="deliveryFee" />
              <mat-hint>Split across sellers if your cart has more than one merchant.</mat-hint>
            </mat-form-field>
            <mat-form-field appearance="outline" class="half">
              <mat-label>Deliver on</mat-label>
              <input matInput type="date" formControlName="scheduledDate" />
            </mat-form-field>
            <mat-form-field appearance="outline" class="full">
              <mat-label>Payment</mat-label>
              <mat-select formControlName="paymentMethod">
                <mat-option value="cod">Cash on delivery</mat-option>
                <mat-option value="prepaid">Prepaid</mat-option>
              </mat-select>
            </mat-form-field>
            @if (error()) {
              <p class="err">{{ error() }}</p>
            }
            <button mat-flat-button color="primary" type="submit" [disabled]="loading()">
              {{ loading() ? 'Placing order…' : 'Place order' }}
            </button>
          </form>
        </mat-card>
        <mat-card class="card pad summary">
          <h2>Order summary</h2>
          <ul class="lines">
            @for (line of cart.lines(); track line.productId) {
              <li>
                {{ line.name }} × {{ line.quantity }} —
                {{
                  line.quantity * line.unitPrice
                    | currency: currencyCode : currencyDisplay : digits : localeId
                }}
              </li>
            }
          </ul>
          <p class="tot">
            <strong>Subtotal:</strong>
            {{ cart.subtotal() | currency: currencyCode : currencyDisplay : digits : localeId }}
          </p>
          <p class="hint">
            One delivery order is created per merchant. You will get a tracking link for each.
          </p>
        </mat-card>
      </div>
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
    .layout {
      display: grid;
      grid-template-columns: 1fr 320px;
      gap: 20px;
      align-items: start;
    }
    @media (max-width: 900px) {
      .layout {
        grid-template-columns: 1fr;
      }
    }
    .card.pad {
      padding: 20px;
    }
    .form {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    .full {
      flex: 1 1 100%;
    }
    .half {
      flex: 1 1 200px;
      min-width: 160px;
    }
    h2 {
      margin: 0 0 16px;
      font-size: 1.1rem;
    }
    .lines {
      margin: 0 0 12px;
      padding-left: 18px;
      font-size: 0.9rem;
      color: #334155;
    }
    .tot {
      margin: 0;
      font-size: 1rem;
    }
    .hint {
      font-size: 0.8rem;
      color: #64748b;
      margin-top: 12px;
    }
    .err {
      color: #b91c1c;
      flex: 1 1 100%;
      margin: 0;
    }
  `,
})
export class ShopCheckoutComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  readonly cart = inject(ShopCartService);
  readonly shopRoutes = inject(SHOP_ROUTES);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly snack = inject(MatSnackBar);

  readonly loading = signal(false);
  readonly error = signal('');

  readonly currencyCode = environment.currency.code;
  readonly currencyDisplay = environment.currency.display;
  readonly digits = environment.currency.digitsInfo;
  readonly localeId = environment.locale.defaultBcp47;

  readonly form = this.fb.nonNullable.group({
    customerName: ['', Validators.required],
    customerPhone: ['', [Validators.required, Validators.minLength(9)]],
    addressLine1: ['', Validators.required],
    city: ['Nairobi', Validators.required],
    zone: [''],
    deliveryFee: [200, [Validators.required, Validators.min(0)]],
    scheduledDate: [new Date().toISOString().slice(0, 10), Validators.required],
    paymentMethod: ['cod' as 'cod' | 'prepaid', Validators.required],
  });

  ngOnInit(): void {
    const u = this.auth.user();
    if (u?.portal === 'customer') {
      const phone = u.customerPhone ?? '';
      this.form.patchValue({
        customerName: u.displayName,
        customerPhone: phone.startsWith('+') ? phone : phone.replace(/^\+?/, ''),
      });
    }
  }

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    try {
      const v = this.form.getRawValue();
      const sales = await this.cart.placeOrder({
        customerName: v.customerName,
        customerPhone: v.customerPhone,
        addressLine1: v.addressLine1,
        city: v.city,
        zone: v.zone || undefined,
        deliveryFee: Number(v.deliveryFee) || 0,
        paymentMethod: v.paymentMethod,
        scheduledDate: v.scheduledDate,
      });
      const ids = sales.map((s) => s.id).join(',');
      this.snack.open('Order placed!', 'OK', { duration: 2500 });
      void this.router.navigateByUrl(`${this.shopRoutes.done}?ids=${encodeURIComponent(ids)}`);
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.loading.set(false);
    }
  }
}
