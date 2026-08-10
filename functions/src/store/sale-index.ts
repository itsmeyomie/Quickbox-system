import { BTree, compareStrings } from '../structures/b-tree';

export interface ServerSale {
  id: string;
  orgId: string;
  orderNumber: string;
  merchantId: string;
  merchantName?: string;
  customerName: string;
  customerPhone: string;
  status: string;
  trackingToken: string;
  externalRef?: string;
  assignedDriverId?: string;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface SaleQuery {
  status?: string;
  merchantId?: string;
  driverId?: string;
  search?: string;
}

export class SaleIndex {
  private readonly byOrderNumber = new Map<string, string>();
  private readonly byTracking = new Map<string, string>();
  private readonly byExternal = new Map<string, string>();
  private readonly byMerchant = new Map<string, Set<string>>();
  private readonly byStatus = new Map<string, Set<string>>();
  private readonly byDriver = new Map<string, Set<string>>();
  private readonly byCreatedAt = new BTree<string, string>(32);
  private readonly saleIdToTimeKey = new Map<string, string>();

  rebuild(sales: Iterable<ServerSale>): void {
    this.clear();
    for (const s of sales) this.upsert(s);
  }

  clear(): void {
    this.byOrderNumber.clear();
    this.byTracking.clear();
    this.byExternal.clear();
    this.byMerchant.clear();
    this.byStatus.clear();
    this.byDriver.clear();
    this.byCreatedAt.clear();
    this.saleIdToTimeKey.clear();
  }

  upsert(sale: ServerSale, previous?: ServerSale): void {
    if (previous) this.remove(previous.id, previous);
    this.byOrderNumber.set(sale.orderNumber.toLowerCase(), sale.id);
    this.byTracking.set(sale.trackingToken, sale.id);
    if (sale.externalRef) this.byExternal.set(`${sale.merchantId}:${sale.externalRef}`, sale.id);
    this.addSet(this.byMerchant, sale.merchantId, sale.id);
    this.addSet(this.byStatus, sale.status, sale.id);
    if (sale.assignedDriverId) this.addSet(this.byDriver, sale.assignedDriverId, sale.id);
    const tk = `${sale.createdAt}:${sale.id}`;
    this.saleIdToTimeKey.set(sale.id, tk);
    this.byCreatedAt.insert(tk, sale.id);
  }

  remove(saleId: string, sale: ServerSale): void {
    this.byOrderNumber.delete(sale.orderNumber.toLowerCase());
    this.byTracking.delete(sale.trackingToken);
    if (sale.externalRef) this.byExternal.delete(`${sale.merchantId}:${sale.externalRef}`);
    this.delSet(this.byMerchant, sale.merchantId, saleId);
    this.delSet(this.byStatus, sale.status, saleId);
    if (sale.assignedDriverId) this.delSet(this.byDriver, sale.assignedDriverId, saleId);
    const tk = this.saleIdToTimeKey.get(saleId);
    if (tk) {
      this.saleIdToTimeKey.delete(saleId);
      const rest = this.byCreatedAt
        .range('', '\uffff', compareStrings, 500_000)
        .filter((e) => e.value !== saleId);
      this.byCreatedAt.clear();
      for (const e of rest) this.byCreatedAt.insert(e.key, e.value);
    }
  }

  queryIds(filters?: SaleQuery): string[] {
    let ids: Set<string> | null = null;
    const intersect = (next: Set<string>) => {
      if (ids === null) ids = new Set(next);
      else {
        const kept = new Set<string>();
        for (const id of ids) if (next.has(id)) kept.add(id);
        ids = kept;
      }
    };
    if (filters?.merchantId) {
      const s = this.byMerchant.get(filters.merchantId);
      if (!s?.size) return [];
      intersect(s);
    }
    if (filters?.status) {
      const s = this.byStatus.get(filters.status);
      if (!s?.size) return [];
      intersect(s);
    }
    if (filters?.driverId) {
      const s = this.byDriver.get(filters.driverId);
      if (!s?.size) return [];
      intersect(s);
    }
    if (ids === null) {
      return this.byCreatedAt.rangeDesc('\uffff', '', compareStrings).map((e) => e.value);
    }
    const idSet = ids as Set<string>;
    const list: { key: string; id: string }[] = [];
    for (const id of idSet) {
      const k = this.saleIdToTimeKey.get(id);
      if (k) list.push({ key: k, id });
    }
    list.sort((a, b) => compareStrings(b.key, a.key));
    return list.map((x) => x.id);
  }

  getByExternal(merchantId: string, ref: string): string | undefined {
    return this.byExternal.get(`${merchantId}:${ref}`);
  }

  getIdByOrderNumber(orderNumber: string): string | undefined {
    return this.byOrderNumber.get(orderNumber.toLowerCase());
  }

  private addSet(map: Map<string, Set<string>>, key: string, id: string): void {
    let s = map.get(key);
    if (!s) {
      s = new Set();
      map.set(key, s);
    }
    s.add(id);
  }
  private delSet(map: Map<string, Set<string>>, key: string, id: string): void {
    const s = map.get(key);
    if (s) {
      s.delete(id);
      if (!s.size) map.delete(key);
    }
  }
}
