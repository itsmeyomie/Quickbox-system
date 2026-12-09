import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService } from '../../core/services/auth.service';
import { AsyncDataService } from '../../core/services/async-data.service';
import { PrintService } from '../../core/services/print.service';
import { Sale } from '../../core/models';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { SaleProductsPipe } from '../../shared/sale-products.pipe';

@Component({
  selector: 'qbc-merchant-waybills',
  standalone: true,
  imports: [
    MatTableModule,
    MatButtonModule,
    MatCheckboxModule,
    MatSnackBarModule,
    PageHeaderComponent,
    SaleProductsPipe,
  ],
  templateUrl: './merchant-waybills.component.html',
  styleUrl: './merchant-waybills.component.scss',
})
export class MerchantWaybillsComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly data = inject(AsyncDataService).api;
  private readonly print = inject(PrintService);
  private readonly snack = inject(MatSnackBar);
  readonly orders = signal<Sale[]>([]);
  readonly selected = signal<Set<string>>(new Set());
  readonly columns = ['select', 'orderNumber', 'customer', 'phone', 'products', 'printed'];

  async ngOnInit(): Promise<void> {
    const merchantId = this.auth.user()?.merchantId;
    if (merchantId) {
      this.orders.set(await this.data.getSales({ merchantId }));
    }
  }

  toggle(id: string, checked: boolean): void {
    const set = new Set(this.selected());
    if (checked) set.add(id);
    else set.delete(id);
    this.selected.set(set);
  }

  printSelected(): void {
    const ids = [...this.selected()];
    if (!ids.length) return;
    this.print.openWaybills(ids, { autoPrint: true, portal: 'merchant' });
  }

  async pdfSelected(): Promise<void> {
    const ids = [...this.selected()];
    if (!ids.length) return;
    const n = await this.print.downloadWaybillsPdf(ids);
    if (n) this.snack.open(`Downloaded ${n} PDF(s)`, 'OK', { duration: 2500 });
  }
}
