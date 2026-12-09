import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { askForm } from '../../../shared/form-dialog.component';
import { Component, inject, signal } from '@angular/core';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { ReceiveLog } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-receive-logs-page',
  standalone: true,
  imports: [DatePipe, MatTableModule, PageHeaderComponent, MatSnackBarModule, MatButtonModule, MatIconModule, MatDialogModule],
  templateUrl: './receive-logs-page.component.html',
  styleUrl: './receive-logs-page.component.scss',
})
export class ReceiveLogsPageComponent {
  private readonly data = inject(AsyncDataService).api;
  private readonly snack = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  readonly rows = signal<ReceiveLog[]>([]);
  readonly columns = ['createdAt', 'reference', 'warehouse', 'lines', 'status'];

  constructor() {
    void this.snack;
    void this.refresh();
  }

  async newReceipt(): Promise<void> {
    const [products, bins] = await Promise.all([this.data.getProducts(), this.data.getBinOptions()]);
    const v = await askForm(this.dialog, {
      title: 'New goods receipt', submitLabel: 'Receive', message: 'Each receipt shelves one product in one bin. Add more receipts for more products.',
      fields: [
        { key: 'reference', label: 'Delivery note / reference', required: true },
        { key: 'productId', label: 'Product', type: 'select', required: true, options: products.filter((p) => p.active).map((p) => ({ value: p.id, label: `${p.sku} · ${p.name}` })) },
        { key: 'binId', label: 'Warehouse · bin', type: 'select', required: true, options: bins.map((b) => ({ value: b.id, label: b.label })) },
        { key: 'quantity', label: 'Quantity', type: 'number', required: true, min: 1 },
      ],
    });
    if (!v) return;
    const bin = bins.find((b) => b.id === v['binId'])!;
    try {
      await this.data.createReceiveLog({ warehouseId: bin.warehouseId, reference: String(v['reference']), lines: [{ productId: String(v['productId']), binId: bin.id, quantity: Number(v['quantity']) }] });
      await this.refresh();
      this.snack.open('Stock received and shelved', 'OK', { duration: 2500 });
    } catch (e) {
      this.snack.open(e instanceof Error ? e.message : 'Could not receive', 'OK', { duration: 6000 });
    }
  }

  async refresh(): Promise<void> {
    this.rows.set(await this.data.getReceiveLogs());
  }

  lineSummary(log: ReceiveLog): string {
    if (!log.lineItems?.length) return '—';
    return `${log.lineItems.length} line(s)`;
  }
}
