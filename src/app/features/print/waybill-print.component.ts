import { DatePipe, UpperCasePipe } from '@angular/common';
import { SpacedCurrencyPipe as CurrencyPipe } from '../../shared/spaced-currency.pipe';
import { Component, inject, OnInit, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Sale } from '../../core/models';
import { PrintService } from '../../core/services/print.service';
import { BRAND } from '../../core/brand.constants';
import { barcodeSvg, qrCodeImageUrl, trackingUrl as buildTrackingUrl } from '../../core/utils/print.util';
import { saleProductsSummary } from '../../core/utils/sale-display.util';

@Component({
  selector: 'qbc-waybill-print',
  standalone: true,
  imports: [MatButtonModule, MatSnackBarModule, CurrencyPipe, DatePipe, UpperCasePipe],
  templateUrl: './waybill-print.component.html',
  styleUrl: './print-documents.scss',
})
export class WaybillPrintComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly print = inject(PrintService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly snack = inject(MatSnackBar);

  readonly sales = signal<Sale[]>([]);
  readonly autoPrint = signal(false);
  readonly brand = BRAND;
  readonly logoUrl = BRAND.logoIconUrl;

  async ngOnInit(): Promise<void> {
    const ids = (this.route.snapshot.queryParamMap.get('ids') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    this.sales.set(await this.print.resolveSales(ids));
    this.autoPrint.set(this.route.snapshot.queryParamMap.get('autoprint') === '1');
    // Print only after the data has loaded and rendered.
    if (this.autoPrint() && this.sales().length) {
      setTimeout(() => window.print(), 600);
    }
  }

  trackingLink(token: string): string {
    return buildTrackingUrl(token);
  }

  qrUrl(token: string): string {
    return qrCodeImageUrl(this.trackingLink(token), 100);
  }

  barcode(orderNumber: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(barcodeSvg(orderNumber));
  }

  itemsSummary(sale: Sale): string {
    return saleProductsSummary(sale.lineItems);
  }

  doPrint(): void {
    window.print();
  }

  async downloadPdf(): Promise<void> {
    const ids = this.sales().map((s) => s.id);
    const n = await this.print.downloadWaybillsPdf(ids, false);
    if (n) this.snack.open(`Downloaded ${n} waybill PDF(s)`, 'OK', { duration: 3000 });
  }

  close(): void {
    window.close();
  }
}
