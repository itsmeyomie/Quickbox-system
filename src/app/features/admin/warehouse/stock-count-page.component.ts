import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ProductWarehouseStockLine } from '../../../core/models';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { askForm } from '../../../shared/form-dialog.component';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-stock-count-page',
  standalone: true,
  imports: [FormsModule, PageHeaderComponent, MatButtonModule, MatSnackBarModule, MatDialogModule],
  templateUrl: './stock-count-page.component.html',
  styleUrl: './stock-count-page.component.scss',
})
export class StockCountPageComponent {
  private readonly data = inject(AsyncDataService).api;
  private readonly snack = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  readonly lines = signal<ProductWarehouseStockLine[]>([]);
  /** What the counter typed, keyed by line. Blank means "not counted". */
  readonly counted = signal<Record<string, number | null>>({});
  private binIds = new Map<string, string>();

  readonly changes = computed(() => {
    const c = this.counted();
    return this.lines().filter((l) => c[this.key(l)] !== null && c[this.key(l)] !== undefined && c[this.key(l)] !== l.quantity);
  });

  constructor() {
    void this.load();
  }

  key(l: ProductWarehouseStockLine): string {
    return `${l.productId}|${l.warehouseName}|${l.binCode}`;
  }

  private async load(): Promise<void> {
    const [lines, bins] = await Promise.all([this.data.getProductWarehouseStockLines(), this.data.getBinOptions()]);
    this.binIds = new Map(bins.map((b) => [b.label, b.id]));
    this.lines.set(lines);
    this.counted.set({});
  }

  set(l: ProductWarehouseStockLine, value: string): void {
    this.counted.update((c) => ({ ...c, [this.key(l)]: value === '' ? null : Number(value) }));
  }

  diff(l: ProductWarehouseStockLine): number | null {
    const v = this.counted()[this.key(l)];
    return v === null || v === undefined ? null : v - l.quantity;
  }

  async apply(): Promise<void> {
    const v = await askForm(this.dialog, {
      title: `Apply ${this.changes().length} difference(s)?`, submitLabel: 'Apply count',
      message: 'Each difference becomes a logged stock adjustment.',
      fields: [{ key: 'reason', label: 'Reason', required: true, value: 'Stock count' }],
    });
    if (!v) return;
    const lines = this.changes().map((l) => ({ productId: l.productId, binId: this.binIds.get(`${l.warehouseName} · ${l.binCode}`) ?? '', counted: this.counted()[this.key(l)] as number }));
    try {
      const n = await this.data.applyStockCount(lines, String(v['reason']));
      await this.load();
      this.snack.open(`${n} adjustment(s) saved`, 'OK', { duration: 3000 });
    } catch (e) {
      this.snack.open(e instanceof Error ? e.message : 'Could not apply the count', 'OK', { duration: 6000 });
      await this.load();
    }
  }
}
