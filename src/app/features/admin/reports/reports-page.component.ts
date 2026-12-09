import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { ExportService } from '../../../core/services/export.service';
import { PrintService } from '../../../core/services/print.service';
import { Driver, Sale } from '../../../core/models';
import { ChartItem, groupTotals, percent, withinDays } from '../../../shared/charts/chart-data';
import { ColumnChartComponent } from '../../../shared/charts/column-chart.component';
import { DonutChartComponent } from '../../../shared/charts/donut-chart.component';
import { HBarChartComponent } from '../../../shared/charts/hbar-chart.component';
import { PageHeaderComponent } from '../../../shared/page-header.component';
import { ordersPerDay, statusLabel } from '../dashboard/dashboard-insights';

export type ReportRange = 7 | 30 | 0;
const kes = (v: number): string => 'KSh\u00A0' + Math.round(v).toLocaleString('en-KE');

@Component({
  selector: 'qbc-reports-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    MatCardModule,
    MatButtonModule,
    MatSnackBarModule,
    DonutChartComponent,
    ColumnChartComponent,
    HBarChartComponent,
  ],
  templateUrl: './reports-page.component.html',
  styleUrl: './reports-page.component.scss',
})
export class ReportsPageComponent implements OnInit {
  private readonly data = inject(AsyncDataService).api;
  private readonly export = inject(ExportService);
  private readonly print = inject(PrintService);
  private readonly snack = inject(MatSnackBar);

  readonly ranges: { value: ReportRange; label: string }[] = [
    { value: 7, label: 'Last 7 days' },
    { value: 30, label: 'Last 30 days' },
    { value: 0, label: 'All time' },
  ];
  readonly range = signal<ReportRange>(30);
  readonly sales = signal<Sale[]>([]);
  readonly drivers = signal<Driver[]>([]);
  readonly kes = kes;
  private readonly today = new Date().toISOString().slice(0, 10);

  readonly scoped = computed(() => withinDays(this.sales(), this.today, this.range()));
  readonly total = computed(() => this.scoped().length);
  readonly delivered = computed(() => this.scoped().filter((s) => s.status === 'delivered').length);
  readonly failed = computed(() => this.scoped().filter((s) => s.status === 'failed' || s.status === 'returned').length);
  readonly successRate = computed(() => {
    const done = this.delivered() + this.failed();
    return done ? percent(this.delivered(), done) + '%' : '—';
  });
  readonly codValue = computed(() => this.scoped().reduce((n, s) => n + (s.codAmount || 0), 0));
  readonly codCollected = computed(() => this.scoped().reduce((n, s) => n + (s.codCollectedAmount || 0), 0));

  readonly perDay = computed<ChartItem[]>(() => {
    const days = this.range() === 7 ? 7 : 30;
    return ordersPerDay(this.scoped(), this.today, days).map((b) => ({
      label: days === 7 ? b.label : b.date.slice(8) + '/' + b.date.slice(5, 7),
      value: b.count,
    }));
  });
  readonly byStatus = computed(() => groupTotals(this.scoped(), (s) => statusLabel(s.status), () => 1));
  readonly codByMerchant = computed(() => groupTotals(this.scoped(), (s) => s.merchantName, (s) => s.codAmount));
  readonly topZones = computed(() =>
    groupTotals(this.scoped(), (s) => s.deliveryAddress?.zone || s.deliveryAddress?.city, () => 1)
  );
  readonly deliveredByRider = computed(() => {
    const names = new Map(this.drivers().map((d) => [d.id, d.name]));
    return groupTotals(
      this.scoped().filter((s) => s.status === 'delivered'),
      (s) => (s.assignedDriverId ? names.get(s.assignedDriverId) : undefined),
      () => 1
    );
  });
  readonly failureReasons = computed(() =>
    groupTotals(this.scoped().filter((s) => !!s.failureReason), (s) => statusLabel(s.failureReason ?? ''), () => 1)
  );

  async ngOnInit(): Promise<void> {
    const [sales, drivers] = await Promise.all([this.data.getSales(), this.data.getDrivers()]);
    this.sales.set(sales);
    this.drivers.set(drivers);
  }

  async ordersExcel(): Promise<void> {
    const sales = await this.data.getSales();
    if (!sales.length) {
      this.snack.open('No orders to export', 'OK', { duration: 2000 });
      return;
    }
    this.export.downloadOrdersExportExcel(sales);
    this.snack.open('Orders export downloaded', 'OK', { duration: 2000 });
  }

  async dispatchPdf(): Promise<void> {
    const d = (await this.data.getDispatches())[0];
    if (!d || !(await this.print.downloadDispatchPdf(d.id))) {
      this.snack.open('No dispatch available', 'OK', { duration: 2500 });
      return;
    }
    this.snack.open('Dispatch PDF started', 'OK', { duration: 2000 });
  }

  async dispatchExcel(): Promise<void> {
    const d = (await this.data.getDispatches())[0];
    if (!d || !(await this.print.downloadDispatchExcel(d.id))) {
      this.snack.open('No dispatch available', 'OK', { duration: 2500 });
      return;
    }
  }

  async remittanceExcel(): Promise<void> {
    const batches = await this.data.getRemittances();
    if (!batches.length) {
      this.snack.open('No remittance batches', 'OK', { duration: 2000 });
      return;
    }
    this.export.downloadRemittancesExcel(batches);
  }

  async zoneCountsPdf(): Promise<void> {
    const sales = await this.data.getSales();
    if (!sales.length) return;
    this.export.downloadZoneCountsPdf(sales, 'All orders — zone counts');
    this.snack.open('Zone counts PDF downloaded', 'OK', { duration: 2000 });
  }
}
