import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { LowStockItem } from '../../../core/domain/stock-rules';
import { Merchant, Product, ProductWarehouseStockLine } from '../../../core/models';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { askForm, FormField } from '../../../shared/form-dialog.component';
import { PageHeaderComponent } from '../../../shared/page-header.component';

type BinOption = { id: string; label: string };

@Component({
  selector: 'qbc-products-page',
  standalone: true,
  imports: [
    RouterLink, MatTableModule, PageHeaderComponent, MatSnackBarModule, MatFormFieldModule, MatInputModule,
    MatButtonModule, MatIconModule, MatMenuModule, MatDialogModule,
  ],
  templateUrl: './products-page.component.html',
  styleUrl: './products-page.component.scss',
})
export class ProductsPageComponent {
  private readonly data = inject(AsyncDataService).api;
  private readonly snack = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  readonly search = signal('');
  readonly rows = signal<Product[]>([]);
  readonly locationRows = signal<ProductWarehouseStockLine[]>([]);
  readonly lowStock = signal<LowStockItem[]>([]);
  readonly onHandMap = signal<Record<string, number>>({});
  readonly reservedMap = signal<Record<string, number>>({});
  private merchants: Merchant[] = [];
  private bins: (BinOption & { warehouseId: string })[] = [];
  /** Maps "warehouse name · bin code" back to a bin id for the stock-line actions. */
  private binByLabel = new Map<string, string>();

  readonly columns = ['sku', 'name', 'merchant', 'onHand', 'reserved', 'available', 'status', 'actions'];
  readonly locationColumns = ['warehouse', 'bin', 'sku', 'product', 'quantity', 'reserved', 'available', 'actions'];

  readonly filteredRows = computed(() => {
    const q = this.search().trim().toLowerCase();
    const list = this.rows();
    return !q ? list : list.filter((p) => [p.sku, p.name, p.merchantName ?? ''].some((s) => s.toLowerCase().includes(q)));
  });

  readonly filteredLocationRows = computed(() => {
    const q = this.search().trim().toLowerCase();
    const list = this.locationRows();
    return !q ? list : list.filter((r) => [r.sku, r.productName, r.warehouseName, r.binCode].some((s) => s.toLowerCase().includes(q)));
  });

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    const [products, lines, low, merchants, bins] = await Promise.all([
      this.data.getProducts(), this.data.getProductWarehouseStockLines(), this.data.getLowStock(),
      this.data.getMerchants(), this.data.getBinOptions(),
    ]);
    this.rows.set(products);
    this.locationRows.set(lines);
    this.lowStock.set(low);
    this.merchants = merchants;
    this.bins = bins;
    this.binByLabel = new Map(bins.map((b) => [b.label, b.id]));
    const onHand: Record<string, number> = {};
    const reserved: Record<string, number> = {};
    for (const l of lines) {
      onHand[l.productId] = (onHand[l.productId] ?? 0) + l.quantity;
      reserved[l.productId] = (reserved[l.productId] ?? 0) + l.reserved;
    }
    this.onHandMap.set(onHand);
    this.reservedMap.set(reserved);
  }

  onSearch(ev: Event): void {
    this.search.set((ev.target as HTMLInputElement).value);
  }

  onHand(id: string): number { return this.onHandMap()[id] ?? 0; }
  reserved(id: string): number { return this.reservedMap()[id] ?? 0; }
  available(id: string): number { return Math.max(0, this.onHand(id) - this.reserved(id)); }
  lineAvailable(r: ProductWarehouseStockLine): number { return Math.max(0, r.quantity - r.reserved); }
  isLow(id: string): boolean { return this.lowStock().some((l) => l.productId === id); }

  private async run(work: () => Promise<unknown>, done: string): Promise<void> {
    try {
      await work();
      await this.load();
      this.snack.open(done, 'OK', { duration: 2500 });
    } catch (e) {
      this.snack.open(e instanceof Error ? e.message : 'That did not work', 'OK', { duration: 6000 });
    }
  }

  private productFields(p?: Product): FormField[] {
    return [
      { key: 'sku', label: 'SKU', required: true, value: p?.sku },
      { key: 'name', label: 'Product name', required: true, value: p?.name },
      { key: 'merchantId', label: 'Merchant (owner of the goods)', type: 'select', value: p?.merchantId ?? '', options: [{ value: '', label: 'Not assigned' }, ...this.merchants.map((m) => ({ value: m.id, label: m.name }))] },
      { key: 'unitPrice', label: 'Selling price (KSh)', type: 'number', value: p?.unitPrice ?? 0 },
      { key: 'reorderLevel', label: 'Low-stock alert at', type: 'number', value: p?.reorderLevel ?? 0, hint: '0 turns the alert off' },
    ];
  }

  async addProduct(): Promise<void> {
    const v = await askForm(this.dialog, { title: 'Add product', submitLabel: 'Add', fields: this.productFields() });
    if (!v) return;
    await this.run(() => this.data.createProduct({ sku: String(v['sku']), name: String(v['name']), merchantId: v['merchantId'] ? String(v['merchantId']) : undefined, unitPrice: Number(v['unitPrice']) || undefined, reorderLevel: Number(v['reorderLevel']) || 0 }), 'Product added');
  }

  async editProduct(p: Product): Promise<void> {
    const v = await askForm(this.dialog, { title: `Edit ${p.sku}`, fields: this.productFields(p) });
    if (!v) return;
    await this.run(() => this.data.updateProduct(p.id, { sku: String(v['sku']), name: String(v['name']), merchantId: v['merchantId'] ? String(v['merchantId']) : undefined, unitPrice: Number(v['unitPrice']) || undefined, reorderLevel: Number(v['reorderLevel']) || 0 }), 'Product updated');
  }

  async toggleActive(p: Product): Promise<void> {
    await this.run(() => this.data.setProductActive(p.id, !p.active), p.active ? 'Product deactivated' : 'Product activated');
  }

  async deleteProduct(p: Product): Promise<void> {
    const v = await askForm(this.dialog, { title: `Delete ${p.name}?`, message: 'This cannot be undone. Products with stock or order history cannot be deleted; deactivate them instead.', submitLabel: 'Delete', danger: true });
    if (v) await this.run(() => this.data.deleteProduct(p.id), 'Product deleted');
  }

  private binField(value = ''): FormField {
    return { key: 'binId', label: 'Warehouse · bin', type: 'select', required: true, value, options: this.bins.map((b) => ({ value: b.id, label: b.label })) };
  }

  async receive(p?: Product): Promise<void> {
    const v = await askForm(this.dialog, {
      title: p ? `Receive stock: ${p.name}` : 'Receive stock', submitLabel: 'Receive',
      fields: [
        ...(p ? [] : [{ key: 'productId', label: 'Product', type: 'select' as const, required: true, options: this.rows().filter((x) => x.active).map((x) => ({ value: x.id, label: `${x.sku} · ${x.name}` })) }]),
        this.binField(), { key: 'quantity', label: 'Quantity received', type: 'number', required: true, min: 1 },
        { key: 'reference', label: 'Delivery note / reference', required: true },
      ],
    });
    if (!v) return;
    const bin = this.bins.find((b) => b.id === v['binId']);
    await this.run(() => this.data.createReceiveLog({ warehouseId: bin!.warehouseId, reference: String(v['reference']), lines: [{ productId: p?.id ?? String(v['productId']), binId: String(v['binId']), quantity: Number(v['quantity']) }] }), 'Stock received');
  }

  private binIdOf(r: ProductWarehouseStockLine): string {
    return this.binByLabel.get(`${r.warehouseName} · ${r.binCode}`) ?? '';
  }

  async adjust(r: ProductWarehouseStockLine): Promise<void> {
    const v = await askForm(this.dialog, {
      title: `Set count: ${r.productName} in ${r.binCode}`, message: `System shows ${r.quantity} (${r.reserved} reserved for orders).`, submitLabel: 'Save count',
      fields: [{ key: 'qty', label: 'Counted quantity', type: 'number', required: true, value: r.quantity }, { key: 'reason', label: 'Reason (damage, loss, found…)', required: true }],
    });
    if (v) await this.run(() => this.data.adjustStock(r.productId, this.binIdOf(r), Number(v['qty']), String(v['reason'])), 'Count saved');
  }

  async move(r: ProductWarehouseStockLine): Promise<void> {
    const v = await askForm(this.dialog, {
      title: `Move ${r.productName} from ${r.binCode}`, message: `${this.lineAvailable(r)} available to move.`, submitLabel: 'Move',
      fields: [this.binField(), { key: 'qty', label: 'Quantity to move', type: 'number', required: true, min: 1 }],
    });
    if (v) await this.run(() => this.data.transferStock(r.productId, this.binIdOf(r), String(v['binId']), Number(v['qty'])), 'Stock moved');
  }

  async removeLine(r: ProductWarehouseStockLine): Promise<void> {
    const v = await askForm(this.dialog, {
      title: `Remove ${r.productName} from ${r.binCode}?`, message: `This writes off ${r.quantity} unit(s) and clears the line.`, submitLabel: 'Remove', danger: true,
      fields: [{ key: 'reason', label: 'Reason', required: true }],
    });
    if (v) await this.run(() => this.data.removeStockLine(r.productId, this.binIdOf(r), String(v['reason'])), 'Line removed');
  }
}
