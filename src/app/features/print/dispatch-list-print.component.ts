import { DatePipe, UpperCasePipe } from '@angular/common';
import { SpacedCurrencyPipe as CurrencyPipe } from '../../shared/spaced-currency.pipe';
import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Dispatch, Sale, SALE_STATUS_LABELS } from '../../core/models';
import { PrintService } from '../../core/services/print.service';
import { BRAND } from '../../core/brand.constants';
import { saleProductsSummary } from '../../core/utils/sale-display.util';
import { BrandLogoComponent } from '../../shared/brand-logo.component';

@Component({
  selector: 'qbc-dispatch-list-print',
  standalone: true,
  imports: [MatButtonModule, MatSnackBarModule, CurrencyPipe, DatePipe, UpperCasePipe, BrandLogoComponent],
  templateUrl: './dispatch-list-print.component.html',
  styleUrl: './print-documents.scss',
})
export class DispatchListPrintComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly print = inject(PrintService);
  private readonly snack = inject(MatSnackBar);

  readonly dispatch = signal<Dispatch | null>(null);
  readonly sales = signal<Sale[]>([]);
  readonly labels = SALE_STATUS_LABELS;
  readonly brand = BRAND;
  readonly autoPrint = signal(false);

  readonly totalCod = computed(() =>
    this.sales().reduce((sum, s) => sum + (s.codAmount ?? 0), 0)
  );

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('dispatchId')!;
    const resolved = await this.print.resolveDispatch(id);
    if (resolved) {
      this.dispatch.set(resolved.dispatch);
      this.sales.set(resolved.sales);
    }
    this.autoPrint.set(this.route.snapshot.queryParamMap.get('autoprint') === '1');
    // Print only after the data has loaded and rendered.
    if (this.autoPrint() && this.dispatch()) {
      setTimeout(() => window.print(), 600);
    }
  }

  doPrint(): void {
    window.print();
  }

  close(): void {
    window.close();
  }

  saleProducts(sale: Sale): string {
    return saleProductsSummary(sale.lineItems);
  }

  printWaybills(): void {
    const d = this.dispatch();
    if (!d) return;
    this.print.openWaybills(d.saleIds, { autoPrint: true });
  }

  async downloadPdf(): Promise<void> {
    const d = this.dispatch();
    if (!d) return;
    if (await this.print.downloadDispatchPdf(d.id)) {
      this.snack.open('Dispatch PDF downloaded', 'OK', { duration: 2500 });
    }
  }

  async downloadExcel(): Promise<void> {
    const d = this.dispatch();
    if (!d) return;
    if (await this.print.downloadDispatchExcel(d.id)) {
      this.snack.open('Dispatch Excel downloaded', 'OK', { duration: 2500 });
    }
  }

  async downloadWaybillsPdf(): Promise<void> {
    const d = this.dispatch();
    if (!d) return;
    const n = await this.print.downloadWaybillsPdf(d.saleIds);
    if (n) this.snack.open(`Downloaded ${n} waybill PDF(s)`, 'OK', { duration: 3000 });
  }
}
