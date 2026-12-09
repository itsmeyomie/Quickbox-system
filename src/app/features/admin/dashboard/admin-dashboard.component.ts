import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { DashboardStats, Driver, Sale } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';
import { SpacedCurrencyPipe as CurrencyPipe } from '../../../shared/spaced-currency.pipe';
import { StatusChipComponent } from '../../../shared/status-chip.component';
import { ColumnChartComponent } from '../../../shared/charts/column-chart.component';
import { DonutChartComponent } from '../../../shared/charts/donut-chart.component';
import { ordersPerDay, riderLoad, statusBreakdown } from './dashboard-insights';

@Component({
  selector: 'qbc-admin-dashboard',
  standalone: true,
  imports: [
    CurrencyPipe,
    RouterLink,
    MatIconModule,
    PageHeaderComponent,
    StatusChipComponent,
    ColumnChartComponent,
    DonutChartComponent,
  ],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.scss',
})
export class AdminDashboardComponent implements OnInit {
  private readonly data = inject(AsyncDataService).api;
  readonly stats = signal<DashboardStats | null>(null);
  readonly sales = signal<Sale[]>([]);
  readonly drivers = signal<Driver[]>([]);

  readonly bars = computed(() => ordersPerDay(this.sales(), new Date().toISOString().slice(0, 10)));
  readonly barItems = computed(() => this.bars().map((b) => ({ label: b.label, value: b.count })));
  readonly weekTotal = computed(() => this.bars().reduce((n, b) => n + b.count, 0));
  readonly slices = computed(() => statusBreakdown(this.sales()));
  readonly sliceItems = computed(() => this.slices().map((s) => ({ label: s.label, value: s.count })));
  readonly riders = computed(() => riderLoad(this.sales(), this.drivers()).slice(0, 5));
  readonly recent = computed(() =>
    [...this.sales()].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')).slice(0, 6)
  );
  async ngOnInit(): Promise<void> {
    const [stats, sales, drivers] = await Promise.all([
      this.data.getDashboardStats(),
      this.data.getSales(),
      this.data.getDrivers(),
    ]);
    this.stats.set(stats);
    this.sales.set(sales);
    this.drivers.set(drivers);
  }
}
