import { Injectable, inject } from '@angular/core';
import { AsyncDataService } from './async-data.service';
import { ExportService } from './export.service';

@Injectable({ providedIn: 'root' })
export class PrintService {
  private readonly data = inject(AsyncDataService).api;
  private readonly export = inject(ExportService);

  openWaybills(
    saleIds: string[],
    options?: { autoPrint?: boolean; markPrinted?: boolean; portal?: 'admin' | 'merchant' }
  ): void {
    if (!saleIds.length) return;
    if (options?.markPrinted !== false) {
      void Promise.all(saleIds.map((id) => this.data.markWaybillPrinted(id)));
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

  async resolveSales(ids: string[]) {
    return (await Promise.all(ids.map((id) => this.data.getSale(id)))).filter(
      (s): s is NonNullable<typeof s> => !!s
    );
  }

  async resolveDispatch(dispatchId: string) {
    const dispatch = await this.data.getDispatch(dispatchId);
    if (!dispatch) return null;
    const sales = (await Promise.all(dispatch.saleIds.map((id) => this.data.getSale(id)))).filter(
      (s): s is NonNullable<typeof s> => !!s
    );
    return { dispatch, sales };
  }

  async downloadWaybillsPdf(saleIds: string[], markPrinted = true): Promise<number> {
    const sales = await this.resolveSales(saleIds);
    if (!sales.length) return 0;
    await this.export.downloadWaybillsPdf(sales);
    if (markPrinted) await Promise.all(saleIds.map((id) => this.data.markWaybillPrinted(id)));
    return sales.length;
  }

  async downloadDispatchPdf(dispatchId: string): Promise<boolean> {
    const resolved = await this.resolveDispatch(dispatchId);
    if (!resolved) return false;
    this.export.downloadDispatchPdf(resolved.dispatch, resolved.sales);
    return true;
  }

  async downloadDispatchExcel(dispatchId: string): Promise<boolean> {
    const resolved = await this.resolveDispatch(dispatchId);
    if (!resolved) return false;
    this.export.downloadDispatchExcel(resolved.dispatch, resolved.sales);
    return true;
  }

  async downloadZoneCountsPdf(saleIds: string[], title: string): Promise<boolean> {
    const sales = await this.resolveSales(saleIds);
    if (!sales.length) return false;
    this.export.downloadZoneCountsPdf(sales, title);
    return true;
  }

  async downloadDispatchZoneCountsPdf(dispatchId: string): Promise<boolean> {
    const resolved = await this.resolveDispatch(dispatchId);
    if (!resolved) return false;
    this.export.downloadZoneCountsPdf(
      resolved.sales,
      `${resolved.dispatch.name} · ${resolved.dispatch.date}`
    );
    return true;
  }
}
