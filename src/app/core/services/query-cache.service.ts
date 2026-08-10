import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { LruCache } from '../data/structures/lru-cache';
import { Sale, SaleStatus } from '../models';

export interface SaleListCacheKey {
  status?: SaleStatus;
  merchantId?: string;
  driverId?: string;
  search?: string;
}

@Injectable({ providedIn: 'root' })
export class QueryCacheService {
  private readonly cfg = environment.cache ?? { enabled: true, queryTtlMs: 30_000, maxEntries: 256 };
  private readonly saleLists = new LruCache<string, Sale[]>({
    maxEntries: this.cfg.maxEntries ?? 256,
    ttlMs: this.cfg.queryTtlMs ?? 30_000,
  });
  private readonly salesById = new LruCache<string, Sale>({
    maxEntries: this.cfg.maxEntries ?? 256,
    ttlMs: this.cfg.queryTtlMs ?? 30_000,
  });

  get enabled(): boolean {
    return this.cfg.enabled !== false;
  }

  saleListKey(filters?: SaleListCacheKey): string {
    return `sales:${JSON.stringify(filters ?? {})}`;
  }

  getSaleList(key: string): Sale[] | undefined {
    if (!this.enabled) return undefined;
    return this.saleLists.get(key);
  }

  setSaleList(key: string, sales: Sale[]): void {
    if (!this.enabled) return;
    this.saleLists.set(key, sales);
  }

  getSale(id: string): Sale | undefined {
    if (!this.enabled) return undefined;
    return this.salesById.get(`sale:${id}`);
  }

  setSale(sale: Sale): void {
    if (!this.enabled) return;
    this.salesById.set(`sale:${sale.id}`, sale);
  }

  invalidateSales(): void {
    this.saleLists.clear();
    this.salesById.clear();
  }

  stats(): { listEntries: number; saleEntries: number } {
    return { listEntries: this.saleLists.size, saleEntries: this.salesById.size };
  }
}
