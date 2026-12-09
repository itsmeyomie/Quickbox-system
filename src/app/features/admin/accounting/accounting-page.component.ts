import { DatePipe } from '@angular/common';
import { SpacedCurrencyPipe as CurrencyPipe } from '../../../shared/spaced-currency.pipe';
import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { AccountingSummary, Sale } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';
import { SaleProductsPipe } from '../../../shared/sale-products.pipe';

@Component({
  selector: 'qbc-accounting-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    MatCardModule,
    MatButtonModule,
    MatTableModule,
    RouterLink,
    CurrencyPipe,
    DatePipe,
    SaleProductsPipe,
  ],
  templateUrl: './accounting-page.component.html',
  styleUrl: './accounting-page.component.scss',
})
export class AccountingPageComponent implements OnInit {
  private readonly data = inject(AsyncDataService).api;
  readonly summary = signal<AccountingSummary | null>(null);
  readonly incomeRows = signal<Sale[]>([]);
  readonly incomeColumns = ['orderNumber', 'customer', 'phone', 'products', 'merchant', 'delivered', 'cod'];

  async ngOnInit(): Promise<void> {
    this.summary.set(await this.data.getAccountingSummary());
    const delivered = (await this.data.getSales({ status: 'delivered' }))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    this.incomeRows.set(delivered.slice(0, 15));
  }
}
