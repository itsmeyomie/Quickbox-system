import { Component, computed, inject, signal } from '@angular/core';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { Product, ProductWarehouseStockLine } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-products-page',
  standalone: true,
  imports: [
    MatTableModule,
    PageHeaderComponent,
    MatSnackBarModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
  ],
  templateUrl: './products-page.component.html',
  styleUrl: './products-page.component.scss',
})
export class ProductsPageComponent {
  private readonly data = inject(AsyncDataService).api;
  private readonly snack = inject(MatSnackBar);

  readonly search = signal('');
  readonly rows = signal<Product[]>([]);
  readonly locationRows = signal<ProductWarehouseStockLine[]>([]);

  readonly columns = ['sku', 'name', 'merchant', 'onHand', 'reserved', 'available', 'active'];
  readonly locationColumns = [
    'warehouse',
    'bin',
    'sku',
    'product',
    'merchant',
    'quantity',
    'reserved',
    'available',
  ];

  readonly filteredRows = computed(() => {
    const q = this.search().trim().toLowerCase();
    let list = this.rows();
    if (q) {
      list = list.filter(
        (p) =>
          p.sku.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          (p.merchantName ?? '').toLowerCase().includes(q)
      );
    }
    return list;
  });

  readonly filteredLocationRows = computed(() => {
    const q = this.search().trim().toLowerCase();
    let list = this.locationRows();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.sku.toLowerCase().includes(q) ||
        r.productName.toLowerCase().includes(q) ||
        (r.merchantName ?? '').toLowerCase().includes(q) ||
        r.warehouseName.toLowerCase().includes(q) ||
        r.binCode.toLowerCase().includes(q)
    );
  });

  constructor() {
    void this.snack;
    void this.loadData();
  }

  private readonly onHandMap = signal<Record<string, number>>({});
  private readonly reservedMap = signal<Record<string, number>>({});

  private async loadData(): Promise<void> {
    const products = await this.data.getProducts();
    this.rows.set(products);
    this.locationRows.set(await this.data.getProductWarehouseStockLines());
    const onHand: Record<string, number> = {};
    const reserved: Record<string, number> = {};
    for (const p of products) {
      onHand[p.id] = await this.data.getTotalStockByProduct(p.id);
      reserved[p.id] = await this.data.getTotalReservedByProduct(p.id);
    }
    this.onHandMap.set(onHand);
    this.reservedMap.set(reserved);
  }

  onSearch(ev: Event): void {
    const v = (ev.target as HTMLInputElement).value;
    this.search.set(v);
  }

  refresh(): void {
    void this.loadData();
    this.snack.open('Stock data refreshed', 'OK', { duration: 1500 });
  }

  onHand(productId: string): number {
    return this.onHandMap()[productId] ?? 0;
  }

  reserved(productId: string): number {
    return this.reservedMap()[productId] ?? 0;
  }

  available(productId: string): number {
    return Math.max(0, this.onHand(productId) - this.reserved(productId));
  }

  lineAvailable(row: ProductWarehouseStockLine): number {
    return Math.max(0, row.quantity - row.reserved);
  }
}
