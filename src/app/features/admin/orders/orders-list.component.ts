import { DatePipe, KeyValuePipe } from '@angular/common';
import { SpacedCurrencyPipe as CurrencyPipe } from '../../../shared/spaced-currency.pipe';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { PrintService } from '../../../core/services/print.service';
import { SALE_STATUS_LABELS, Sale, SaleStatus } from '../../../core/models';
import { StatusChipComponent } from '../../../shared/status-chip.component';
import { PageHeaderComponent } from '../../../shared/page-header.component';
import { ContactActionsComponent } from '../../../shared/contact-actions.component';
import { SaleProductsPipe } from '../../../shared/sale-products.pipe';

@Component({
  selector: 'qbc-orders-list',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatTableModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatMenuModule,
    MatIconModule,
    CurrencyPipe,
    DatePipe,
    KeyValuePipe,
    StatusChipComponent,
    MatSnackBarModule,
    PageHeaderComponent,
    ContactActionsComponent,
    SaleProductsPipe,
  ],
  templateUrl: './orders-list.component.html',
  styleUrl: './orders-list.component.scss',
})
export class OrdersListComponent implements OnInit {
  private readonly data = inject(AsyncDataService).api;
  private readonly print = inject(PrintService);
  private readonly snack = inject(MatSnackBar);
  readonly search = new FormControl('');
  readonly statusFilter = new FormControl<SaleStatus | ''>('');
  readonly bulkStatus = new FormControl<SaleStatus | ''>('');
  readonly bulkDate = new FormControl(new Date().toISOString().slice(0, 10));
  readonly orders = signal<Sale[]>([]);
  readonly selectedIds = signal<Set<string>>(new Set());
  readonly labels = SALE_STATUS_LABELS;
  readonly displayedColumns = [
    'select',
    'orderNumber',
    'customer',
    'products',
    'status',
    'cod',
    'scheduled',
    'actions',
  ];

  async ngOnInit(): Promise<void> {
    await this.refresh();
    this.search.valueChanges.subscribe(() => void this.refresh());
    this.statusFilter.valueChanges.subscribe(() => void this.refresh());
  }

  sourceLabel(source: Sale['source']): string {
    const labels: Record<Sale['source'], string> = {
      manual: 'Manual',
      merchant: 'Merchant',
      api: 'API',
      csv: 'CSV',
      google_sheet: 'Sheet',
      webshop: 'Web shop',
    };
    return labels[source] ?? source;
  }

  async refresh(): Promise<void> {
    this.orders.set(
      await this.data.getSales({
        search: this.search.value || undefined,
        status: (this.statusFilter.value as SaleStatus) || undefined,
      })
    );
    const valid = new Set(this.orders().map((o) => o.id));
    this.selectedIds.set(new Set([...this.selectedIds()].filter((id) => valid.has(id))));
  }

  isSelected(id: string): boolean {
    return this.selectedIds().has(id);
  }

  toggle(id: string, checked: boolean): void {
    const set = new Set(this.selectedIds());
    if (checked) set.add(id);
    else set.delete(id);
    this.selectedIds.set(set);
  }

  toggleAll(checked: boolean): void {
    this.selectedIds.set(checked ? new Set(this.orders().map((o) => o.id)) : new Set());
  }

  allSelected(): boolean {
    const list = this.orders();
    return list.length > 0 && list.every((o) => this.selectedIds().has(o.id));
  }

  async applyBulkStatus(): Promise<void> {
    const status = this.bulkStatus.value as SaleStatus;
    const ids = [...this.selectedIds()];
    if (!status || !ids.length) {
      this.snack.open('Select orders and a status', 'OK', { duration: 2500 });
      return;
    }
    const n = await this.data.bulkUpdateSaleStatus(ids, status);
    this.snack.open(`Updated ${n} order(s)`, 'OK', { duration: 2500 });
    this.selectedIds.set(new Set());
    await this.refresh();
  }

  async applyBulkDate(): Promise<void> {
    const ids = [...this.selectedIds()];
    const date = this.bulkDate.value;
    if (!ids.length || !date) {
      this.snack.open('Select orders and a date', 'OK', { duration: 2500 });
      return;
    }
    const n = await this.data.bulkUpdateDeliveryDate(ids, date);
    this.snack.open(`Updated delivery date on ${n} order(s)`, 'OK', { duration: 2500 });
    await this.refresh();
  }

  printWaybill(orderId: string, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.print.openWaybills([orderId], { autoPrint: true });
  }

  async downloadWaybillPdf(orderId: string, event: Event): Promise<void> {
    event.preventDefault();
    event.stopPropagation();
    const n = await this.print.downloadWaybillsPdf([orderId]);
    if (n) this.snack.open('Waybill PDF downloaded', 'OK', { duration: 2500 });
  }
}
