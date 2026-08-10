import { Provider } from '@angular/core';
import { DATA_STORE } from '../data/data-store.interface';
import { MemoryDataStoreService } from '../data/memory-data-store.service';
import { MemoryDbService } from '../data/memory-db.service';
import { DataService } from '../services/data.service';
import { QueryCacheService } from '../services/query-cache.service';

const STORAGE_KEY = 'qbc_memory_db_v1';
const SESSION_KEY = 'qbc_session';
const CART_KEY = 'qbc_shop_cart_v1';

/** Clear persisted demo state before spinning a fresh in-memory database. */
export function clearQbcBrowserStorage(): void {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(CART_KEY);
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(SESSION_KEY);
  }
}

export function provideFreshMemoryStack(): Provider[] {
  clearQbcBrowserStorage();
  return [
    {
      provide: MemoryDbService,
      useFactory: () => {
        clearQbcBrowserStorage();
        return new MemoryDbService();
      },
    },
    MemoryDataStoreService,
    { provide: DATA_STORE, useExisting: MemoryDataStoreService },
    QueryCacheService,
    DataService,
  ];
}
