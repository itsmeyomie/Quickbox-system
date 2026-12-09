import { DatePipe } from '@angular/common';
import { SpacedCurrencyPipe as CurrencyPipe } from '../../../shared/spaced-currency.pipe';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { Merchant, Sale } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';
import { SaleProductsPipe } from '../../../shared/sale-products.pipe';

@Component({
  selector: 'qbc-merchant-detail',
  standalone: true,
  imports: [
    PageHeaderComponent,
    MatCardModule,
    MatButtonModule,
    MatSlideToggleModule,
    MatTableModule,
    RouterLink,
    CurrencyPipe,
    DatePipe,
    MatSnackBarModule,
    SaleProductsPipe,
  ],
  templateUrl: './merchant-detail.component.html',
  styleUrl: './merchant-detail.component.scss',
})
export class MerchantDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(AsyncDataService).api;
  private readonly snack = inject(MatSnackBar);

  readonly merchant = signal<Merchant | undefined>(undefined);
  readonly ordersCount = signal(0);
  readonly recentOrders = signal<Sale[]>([]);
  readonly orderColumns = ['orderNumber', 'customer', 'phone', 'products', 'status', 'cod', 'scheduled'];

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    const m = await this.data.getMerchant(id);
    this.merchant.set(m);
    const sales = await this.data.getSales({ merchantId: id });
    this.ordersCount.set(sales.length);
    this.recentOrders.set(
      [...sales].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 12)
    );
  }

  async togglePortal(): Promise<void> {
    const m = this.merchant();
    if (!m) return;
    await this.data.toggleMerchantPortal(m.id);
    this.merchant.set(await this.data.getMerchant(m.id));
    this.snack.open('Portal setting updated', 'OK', { duration: 2000 });
  }

  async toggleActive(): Promise<void> {
    const m = this.merchant();
    if (!m) return;
    await this.data.toggleMerchantActive(m.id);
    this.merchant.set(await this.data.getMerchant(m.id));
    this.snack.open('Merchant active flag updated', 'OK', { duration: 2000 });
  }
}
