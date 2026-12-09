import { DatePipe } from '@angular/common';
import { SpacedCurrencyPipe as CurrencyPipe } from '../../shared/spaced-currency.pipe';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTableModule } from '@angular/material/table';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { AuthService } from '../../core/services/auth.service';
import { Sale } from '../../core/models';
import { AsyncDataService } from '../../core/services/async-data.service';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslatePipe } from '../../core/i18n/translate.pipe';
import { StatusChipComponent } from '../../shared/status-chip.component';
import { SaleProductsPipe } from '../../shared/sale-products.pipe';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'qbc-customer-orders',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatTableModule,
    PageHeaderComponent,
    TranslatePipe,
    DatePipe,
    CurrencyPipe,
    StatusChipComponent,
    SaleProductsPipe,
  ],
  template: `
    <qbc-page-header [title]="i18n.t('customer.ordersTitle')">
      <a mat-flat-button color="primary" routerLink="/customer/shop/browse">{{ 'customer.shop' | t }}</a>
    </qbc-page-header>
    <mat-card class="filters">
      <form [formGroup]="form" class="filter-row" (ngSubmit)="applyFilters()">
        <mat-form-field appearance="outline">
          <mat-label>{{ 'customer.dateFrom' | t }}</mat-label>
          <input matInput type="date" formControlName="dateFrom" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'customer.dateTo' | t }}</mat-label>
          <input matInput type="date" formControlName="dateTo" />
        </mat-form-field>
        <mat-form-field appearance="outline" class="grow">
          <mat-label>{{ 'customer.search' | t }}</mat-label>
          <input matInput formControlName="search" />
        </mat-form-field>
        <button mat-flat-button color="primary" type="submit">{{ 'customer.apply' | t }}</button>
        <button mat-stroked-button type="button" (click)="clearFilters()">{{ 'customer.clear' | t }}</button>
      </form>
    </mat-card>
    @if (rows().length === 0) {
      <p class="empty">{{ 'customer.noOrders' | t }}</p>
    } @else {
      <table mat-table [dataSource]="rows()" class="mat-elevation-z1 table">
        <ng-container matColumnDef="orderNumber">
          <th mat-header-cell *matHeaderCellDef>{{ 'customer.colOrder' | t }}</th>
          <td mat-cell *matCellDef="let row">{{ row.orderNumber }}</td>
        </ng-container>
        <ng-container matColumnDef="phone">
          <th mat-header-cell *matHeaderCellDef>{{ 'customer.colPhone' | t }}</th>
          <td mat-cell *matCellDef="let row" class="cell-phone">{{ row.customerPhone }}</td>
        </ng-container>
        <ng-container matColumnDef="products">
          <th mat-header-cell *matHeaderCellDef>{{ 'customer.colProduct' | t }}</th>
          <td mat-cell *matCellDef="let row" class="cell-products" [title]="row | saleProducts">{{ row | saleProducts }}</td>
        </ng-container>
        <ng-container matColumnDef="createdAt">
          <th mat-header-cell *matHeaderCellDef>{{ 'customer.colCreated' | t }}</th>
          <td mat-cell *matCellDef="let row">{{ row.createdAt | date: 'mediumDate' : undefined : i18n.bcp47() }}</td>
        </ng-container>
        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef>{{ 'customer.colStatus' | t }}</th>
          <td mat-cell *matCellDef="let row"><qbc-status-chip [status]="row.status" /></td>
        </ng-container>
        <ng-container matColumnDef="total">
          <th mat-header-cell *matHeaderCellDef>{{ 'customer.colTotal' | t }}</th>
          <td mat-cell *matCellDef="let row">
            {{ row.totalAmount | currency: currencyCode : currencyDisplay : digits : i18n.bcp47() }}
          </td>
        </ng-container>
        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let row">
            <a mat-button [routerLink]="['/customer', 'orders', row.id]">{{ 'customer.orderDetail' | t }}</a>
            <a mat-button [routerLink]="['/track', row.trackingToken]">{{ 'customer.track' | t }}</a>
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
        <tr mat-row *matRowDef="let row; columns: displayedColumns"></tr>
      </table>
    }
  `,
  styles: `
    .filters {
      padding: 16px;
      margin-bottom: 16px;
    }
    .filter-row {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
    }
    .grow {
      flex: 1;
      min-width: 200px;
    }
    .empty {
      color: #64748b;
      margin-top: 16px;
    }
    .table {
      width: 100%;
      background: #fff;
    }
  `,
})
export class CustomerOrdersComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly data = inject(AsyncDataService).api;
  readonly i18n = inject(I18nService);

  readonly currencyCode = environment.currency.code;
  readonly currencyDisplay = environment.currency.display;
  readonly digits = environment.currency.digitsInfo;

  readonly displayedColumns = ['orderNumber', 'phone', 'products', 'createdAt', 'status', 'total', 'actions'];

  private readonly filterFrom = signal('');
  private readonly filterTo = signal('');
  private readonly filterQ = signal('');

  readonly form = this.fb.nonNullable.group({
    dateFrom: [''],
    dateTo: [''],
    search: [''],
  });

  private readonly allOrders = signal<Sale[]>([]);

  constructor() {
    const phone = this.auth.user()?.customerPhone;
    if (phone) void this.data.findSalesForCustomerPhone(phone).then((l) => this.allOrders.set(l));
  }

  readonly rows = computed(() => {
    let list = this.allOrders();
    const from = this.filterFrom();
    const to = this.filterTo();
    const q = this.filterQ().trim().toLowerCase();
    if (from) {
      const start = new Date(from + 'T00:00:00');
      list = list.filter((s) => new Date(s.createdAt) >= start);
    }
    if (to) {
      const end = new Date(to + 'T23:59:59.999');
      list = list.filter((s) => new Date(s.createdAt) <= end);
    }
    if (q) {
      list = list.filter(
        (s) =>
          s.orderNumber.toLowerCase().includes(q) ||
          s.customerName.toLowerCase().includes(q) ||
          s.customerPhone.toLowerCase().includes(q) ||
          s.lineItems.some((i) => i.name.toLowerCase().includes(q)) ||
          `${s.deliveryAddress.line1} ${s.deliveryAddress.city}`.toLowerCase().includes(q)
      );
    }
    return [...list].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  });

  applyFilters(): void {
    const v = this.form.getRawValue();
    this.filterFrom.set(v.dateFrom?.trim() ?? '');
    this.filterTo.set(v.dateTo?.trim() ?? '');
    this.filterQ.set(v.search?.trim() ?? '');
  }

  clearFilters(): void {
    this.form.reset({ dateFrom: '', dateTo: '', search: '' });
    this.filterFrom.set('');
    this.filterTo.set('');
    this.filterQ.set('');
  }
}
