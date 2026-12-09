import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { ExportService } from '../../../core/services/export.service';
import { PrintService } from '../../../core/services/print.service';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-reports-page',
  standalone: true,
  imports: [PageHeaderComponent, MatCardModule, MatButtonModule, MatSnackBarModule],
  templateUrl: './reports-page.component.html',
  styleUrl: './reports-page.component.scss',
})
export class ReportsPageComponent {
  private readonly data = inject(AsyncDataService).api;
  private readonly export = inject(ExportService);
  private readonly print = inject(PrintService);
  private readonly snack = inject(MatSnackBar);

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
