import { CurrencyPipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { AuthService } from '../../core/services/auth.service';
import { DataService } from '../../core/services/data.service';

@Component({
  selector: 'qbc-merchant-dashboard',
  standalone: true,
  imports: [CurrencyPipe, RouterLink, MatButtonModule],
  templateUrl: './merchant-dashboard.component.html',
})
export class MerchantDashboardComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly data = inject(DataService);
  readonly totalOrders = signal(0);
  readonly pending = signal(0);
  readonly delivered = signal(0);
  readonly codTotal = signal(0);

  ngOnInit(): void {
    const merchantId = this.auth.user()?.merchantId;
    if (!merchantId) return;
    const sales = this.data.getSales({ merchantId });
    this.totalOrders.set(sales.length);
    this.pending.set(sales.filter((s) => !['delivered', 'cancelled'].includes(s.status)).length);
    this.delivered.set(sales.filter((s) => s.status === 'delivered').length);
    this.codTotal.set(sales.filter((s) => s.status === 'delivered').reduce((a, s) => a + s.codAmount, 0));
  }
}
