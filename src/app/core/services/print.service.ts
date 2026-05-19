import { Injectable, inject } from '@angular/core';
import { DataService } from './data.service';
import { ExportService } from './export.service';

@Injectable({ providedIn: 'root' })
export class PrintService {
  private readonly data = inject(DataService);
  private readonly export = inject(ExportService);

  openWaybills(
    saleIds: string[],
    options?: { autoPrint?: boolean; markPrinted?: boolean; portal?: 'admin' | 'merchant' }
  ): void {
    if (!saleIds.length) return;
    if (options?.markPrinted !== false) {
      saleIds.forEach((id) => this.data.markWaybillPrinted(id));
    }
    const portal = options?.portal ?? 'admin';
    const q = new URLSearchParams({ ids: saleIds.join(',') });
    if (options?.autoPrint) q.set('autoprint', '1');
    window.open(`/${portal}/print/waybills?${q.toString()}`, '_blank', 'noopener');
  }

  openDispatchList(dispatchId: string, options?: { autoPrint?: boolean }): void {
    const q = options?.autoPrint ? '?autoprint=1' : '';
    window.open(`/admin/print/dispatch/${dispatchId}${q}`, '_blank', 'noopener');
  }

  resolveSales(ids: string[]) {
    return ids.map((id) => this.data.getSale(id)).filter((s): s is NonNullable<typeof s> => !!s);
  }

  resolveDispatch(dispatchId: string) {
    const dispatch = this.data.getDispatch(dispatchId);
    if (!dispatch) return null;
    const sales = dispatch.saleIds
      .map((id) => this.data.getSale(id))
      .filter((s): s is NonNullable<typeof s> => !!s);
    return { dispatch, sales };
  }

  async downloadWaybillsPdf(saleIds: string[], markPrinted = true): Promise<number> {
    const sales = this.resolveSales(saleIds);
    if (!sales.length) return 0;
    await this.export.downloadWaybillsPdf(sales);
    if (markPrinted) saleIds.forEach((id) => this.data.markWaybillPrinted(id));
    return sales.length;
  }

  downloadDispatchPdf(dispatchId: string): boolean {
    const resolved = this.resolveDispatch(dispatchId);
    if (!resolved) return false;
    this.export.downloadDispatchPdf(resolved.dispatch, resolved.sales);
    return true;
  }

  downloadDispatchExcel(dispatchId: string): boolean {
    const resolved = this.resolveDispatch(dispatchId);
    if (!resolved) return false;
    this.export.downloadDispatchExcel(resolved.dispatch, resolved.sales);
    return true;
  }

  downloadZoneCountsPdf(saleIds: string[], title: string): boolean {
    const sales = this.resolveSales(saleIds);
    if (!sales.length) return false;
    this.export.downloadZoneCountsPdf(sales, title);
    return true;
  }

  downloadDispatchZoneCountsPdf(dispatchId: string): boolean {
    const resolved = this.resolveDispatch(dispatchId);
    if (!resolved) return false;
    this.export.downloadZoneCountsPdf(
      resolved.sales,
      `${resolved.dispatch.name} · ${resolved.dispatch.date}`
    );
    return true;
  }
}
