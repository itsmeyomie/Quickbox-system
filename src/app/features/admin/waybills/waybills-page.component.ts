import { SelectionModel } from '@angular/cdk/collections';
import { SpacedCurrencyPipe as CurrencyPipe } from '../../../shared/spaced-currency.pipe';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { PrintService } from '../../../core/services/print.service';
import { Sale } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';
import { SaleProductsPipe } from '../../../shared/sale-products.pipe';

@Component({
  selector: 'qbc-waybills-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    MatTableModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatSelectModule,
    RouterLink,
    CurrencyPipe,
    MatSnackBarModule,
    SaleProductsPipe,
  ],
  templateUrl: './waybills-page.component.html',
  styleUrl: './waybills-page.component.scss',
})
export class WaybillsPageComponent implements OnInit {
  private readonly data = inject(AsyncDataService).api;
  private readonly print = inject(PrintService);
  private readonly snack = inject(MatSnackBar);

  readonly filter = new FormControl<'all' | 'unprinted'>('unprinted');
  readonly rows = signal<Sale[]>([]);
  selection = new SelectionModel<Sale>(true, []);

  readonly displayedColumns = [
    'select',
    'orderNumber',
    'customer',
    'phone',
    'products',
    'merchant',
    'printed',
    'cod',
    'actions',
  ];

  async ngOnInit(): Promise<void> {
    await this.refresh();
    this.filter.valueChanges.subscribe(() => void this.refresh());
  }

  async refresh(): Promise<void> {
    const mode = this.filter.value ?? 'unprinted';
    let list = await this.data.getSales();
    if (mode === 'unprinted') {
      list = list.filter((s) => !s.waybillPrinted);
    }
    this.rows.set([...list].sort((a, b) => b.orderNumber.localeCompare(a.orderNumber)));
    this.selection.clear();
  }

  masterToggle(): void {
    const list = this.rows();
    this.selection.selected.length === list.length ? this.selection.clear() : list.forEach((r) => this.selection.select(r));
  }

  isAllSelected(): boolean {
    const list = this.rows();
    return list.length > 0 && this.selection.selected.length === list.length;
  }

  printPdf(id: string, ev: Event): void {
    ev.stopPropagation();
    void this.print.downloadWaybillsPdf([id]);
  }

  openPrint(id: string, ev: Event): void {
    ev.stopPropagation();
    this.print.openWaybills([id], { autoPrint: true });
  }

  bulkPrint(): void {
    const ids = this.selection.selected.map((s) => s.id);
    if (!ids.length) {
      this.snack.open('Select one or more orders', 'OK', { duration: 2000 });
      return;
    }
    this.print.openWaybills(ids, { autoPrint: true });
  }

  async bulkPdf(): Promise<void> {
    const ids = this.selection.selected.map((s) => s.id);
    if (!ids.length) {
      this.snack.open('Select one or more orders', 'OK', { duration: 2000 });
      return;
    }
    const n = await this.print.downloadWaybillsPdf(ids);
    if (n) this.snack.open(`Downloaded ${n} waybill PDF page(s)`, 'OK', { duration: 2500 });
  }
}
