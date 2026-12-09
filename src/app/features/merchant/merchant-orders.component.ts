import { DatePipe } from '@angular/common';
import { SpacedCurrencyPipe as CurrencyPipe } from '../../shared/spaced-currency.pipe';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { AuthService } from '../../core/services/auth.service';
import { AsyncDataService } from '../../core/services/async-data.service';
import { PrintService } from '../../core/services/print.service';
import { SALE_STATUS_LABELS, Sale } from '../../core/models';
import { StatusChipComponent } from '../../shared/status-chip.component';
import { SaleProductsPipe } from '../../shared/sale-products.pipe';

@Component({
  selector: 'qbc-merchant-orders',
  standalone: true,
  imports: [
    RouterLink,
    MatTableModule,
    MatButtonModule,
    MatSnackBarModule,
    CurrencyPipe,
    DatePipe,
    StatusChipComponent,
    SaleProductsPipe,
  ],
  templateUrl: './merchant-orders.component.html',
})
export class MerchantOrdersComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly data = inject(AsyncDataService).api;
  private readonly print = inject(PrintService);
  private readonly snack = inject(MatSnackBar);
  readonly orders = signal<Sale[]>([]);
  readonly labels = SALE_STATUS_LABELS;
  readonly columns = ['orderNumber', 'customer', 'phone', 'products', 'status', 'cod', 'scheduled', 'actions'];

  async ngOnInit(): Promise<void> {
    const merchantId = this.auth.user()?.merchantId;
    if (merchantId) {
      this.orders.set(await this.data.getSales({ merchantId }));
    }
  }

  printWaybill(saleId: string, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.print.openWaybills([saleId], { autoPrint: true, portal: 'merchant' });
  }

  async downloadWaybillPdf(saleId: string, event: Event): Promise<void> {
    event.preventDefault();
    event.stopPropagation();
    const n = await this.print.downloadWaybillsPdf([saleId]);
    if (n) this.snack.open('Waybill PDF downloaded', 'OK', { duration: 2500 });
  }
}
