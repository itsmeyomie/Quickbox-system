import { Sale, SaleStatus } from '../../models';
import { BTree, compareStrings } from './b-tree';

export interface SaleQueryFilters {
  status?: SaleStatus;
  merchantId?: string;
  driverId?: string;
  search?: string;
  limit?: number;
}

/** Inverted indexes + B-trees for O(log n) / O(1) sale lookups. */
export class SaleMemoryIndex {
  private readonly byOrderNumber = new Map<string, string>();
  private readonly byTrackingToken = new Map<string, string>();
  private readonly byExternalRef = new Map<string, string>();
  private readonly byMerchantId = new Map<string, Set<string>>();
  private readonly byStatus = new Map<string, Set<string>>();
  private readonly byDriverId = new Map<string, Set<string>>();
  private readonly byPhone = new Map<string, Set<string>>();
  /** Composite key createdAt:id for stable sort */
  private readonly byCreatedAt = new BTree<string, string>(32);
  private readonly saleIdToTimeKey = new Map<string, string>();

  rebuild(sales: Iterable<Sale>): void {
    this.clear();
    for (const s of sales) this.upsert(s);
  }

  clear(): void {
    this.byOrderNumber.clear();
    this.byTrackingToken.clear();
    this.byExternalRef.clear();
    this.byMerchantId.clear();
    this.byStatus.clear();
    this.byDriverId.clear();
    this.byPhone.clear();
    this.byCreatedAt.clear();
    this.saleIdToTimeKey.clear();
  }

  upsert(sale: Sale, previous?: Sale): void {
    if (previous) this.remove(previous.id, previous);
    this.byOrderNumber.set(sale.orderNumber.toLowerCase(), sale.id);
    this.byTrackingToken.set(sale.trackingToken, sale.id);
    if (sale.externalRef) {
      this.byExternalRef.set(`${sale.merchantId}:${sale.externalRef}`, sale.id);
    }
    this.addToSet(this.byMerchantId, sale.merchantId, sale.id);
    this.addToSet(this.byStatus, sale.status, sale.id);
    if (sale.assignedDriverId) {
      this.addToSet(this.byDriverId, sale.assignedDriverId, sale.id);
    }
    const phoneKey = this.normalizePhone(sale.customerPhone);
    if (phoneKey) this.addToSet(this.byPhone, phoneKey, sale.id);
    const timeKey = this.createdAtKey(sale);
    this.saleIdToTimeKey.set(sale.id, timeKey);
    this.byCreatedAt.insert(timeKey, sale.id);
  }

  remove(saleId: string, sale?: Sale): void {
    this.removeFromSecondary(saleId, sale);
  }

  getIdByOrderNumber(orderNumber: string): string | undefined {
    return this.byOrderNumber.get(orderNumber.toLowerCase());
  }

  getIdByTrackingToken(token: string): string | undefined {
    return this.byTrackingToken.get(token);
  }

  getIdByExternalRef(merchantId: string, externalRef: string): string | undefined {
    return this.byExternalRef.get(`${merchantId}:${externalRef}`);
  }

  get indexedSaleCount(): number {
    return this.saleIdToTimeKey.size;
  }

  /**
   * Resolve sale ids matching filters (newest first via B-tree walk).
   */
  queryIds(filters?: SaleQueryFilters): string[] {
    let ids: Set<string> | null = null;

    const intersect = (next: Set<string>) => {
      if (ids === null) ids = new Set(next);
      else {
        const kept = new Set<string>();
        for (const id of ids) {
          if (next.has(id)) kept.add(id);
        }
        ids = kept;
      }
    };

    if (filters?.merchantId) {
      const set = this.byMerchantId.get(filters.merchantId);
      if (!set?.size) return [];
      intersect(set);
    }
    if (filters?.status) {
      const set = this.byStatus.get(filters.status);
      if (!set?.size) return [];
      intersect(set);
    }
    if (filters?.driverId) {
      const set = this.byDriverId.get(filters.driverId);
      if (!set?.size) return [];
      intersect(set);
    }

    let ordered: string[];
    if (ids === null) {
      ordered = this.byCreatedAt
        .rangeDesc('\uffff', '', compareStrings, filters?.limit ?? Infinity)
        .map((e) => e.value);
    } else {
      const idSet = ids as Set<string>;
      const list: { key: string; id: string }[] = [];
      for (const id of idSet) {
        const saleKey = this.findCreatedAtKeyForId(id);
        if (saleKey) list.push({ key: saleKey, id });
      }
      list.sort((a, b) => compareStrings(b.key, a.key));
      ordered = list.map((x) => x.id);
      if (filters?.limit) ordered = ordered.slice(0, filters.limit);
    }

    return ordered;
  }

  private findCreatedAtKeyForId(saleId: string): string | undefined {
    return this.saleIdToTimeKey.get(saleId);
  }

  private createdAtKey(sale: Sale): string {
    return `${sale.createdAt}:${sale.id}`;
  }

  private normalizePhone(phone: string): string {
    return phone.replace(/\D/g, '').slice(-9);
  }

  private addToSet(map: Map<string, Set<string>>, key: string, saleId: string): void {
    let set = map.get(key);
    if (!set) {
      set = new Set();
      map.set(key, set);
    }
    set.add(saleId);
  }

  private removeFromSecondary(saleId: string, sale?: Sale): void {
    if (sale) {
      this.byOrderNumber.delete(sale.orderNumber.toLowerCase());
      this.byTrackingToken.delete(sale.trackingToken);
      if (sale.externalRef) this.byExternalRef.delete(`${sale.merchantId}:${sale.externalRef}`);
      this.removeFromSet(this.byMerchantId, sale.merchantId, saleId);
      this.removeFromSet(this.byStatus, sale.status, saleId);
      if (sale.assignedDriverId) this.removeFromSet(this.byDriverId, sale.assignedDriverId, saleId);
      const phoneKey = this.normalizePhone(sale.customerPhone);
      if (phoneKey) this.removeFromSet(this.byPhone, phoneKey, saleId);
    } else {
      for (const set of this.byMerchantId.values()) set.delete(saleId);
      for (const set of this.byStatus.values()) set.delete(saleId);
      for (const set of this.byDriverId.values()) set.delete(saleId);
      for (const set of this.byPhone.values()) set.delete(saleId);
    }
    const timeKey = this.saleIdToTimeKey.get(saleId);
    if (timeKey) {
      this.saleIdToTimeKey.delete(saleId);
      this.rebuildCreatedAtTreeExcluding(saleId);
    }
  }

  private rebuildCreatedAtTreeExcluding(excludeSaleId: string): void {
    const entries = this.byCreatedAt
      .range('', '\uffff', compareStrings, 500_000)
      .filter((e) => e.value !== excludeSaleId);
    this.byCreatedAt.clear();
    for (const e of entries) this.byCreatedAt.insert(e.key, e.value);
  }

  private removeFromSet(map: Map<string, Set<string>>, key: string, saleId: string): void {
    const set = map.get(key);
    if (set) {
      set.delete(saleId);
      if (!set.size) map.delete(key);
    }
  }
}
