export interface LruCacheOptions {
  maxEntries: number;
  ttlMs?: number;
}

interface Entry<V> {
  value: V;
  expiresAt: number;
}

/** LRU + optional TTL for query-result caching. */
export class LruCache<K, V> {
  private readonly map = new Map<K, Entry<V>>();

  constructor(private readonly options: LruCacheOptions) {}

  get(key: K): V | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt > 0 && Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return undefined;
    }
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key: K, value: V): void {
    if (this.map.has(key)) this.map.delete(key);
    while (this.map.size >= this.options.maxEntries) {
      const first = this.map.keys().next().value;
      if (first === undefined) break;
      this.map.delete(first);
    }
    const expiresAt =
      this.options.ttlMs && this.options.ttlMs > 0 ? Date.now() + this.options.ttlMs : 0;
    this.map.set(key, { value, expiresAt });
  }

  delete(key: K): void {
    this.map.delete(key);
  }

  clear(): void {
    this.map.clear();
  }

  invalidatePrefix(prefix: string, keyToString: (k: K) => string = (k) => String(k)): number {
    let n = 0;
    for (const key of [...this.map.keys()]) {
      if (keyToString(key).startsWith(prefix)) {
        this.map.delete(key);
        n++;
      }
    }
    return n;
  }

  get size(): number {
    return this.map.size;
  }
}
