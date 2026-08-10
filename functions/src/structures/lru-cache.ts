export class LruCache<K, V> {
  private readonly map = new Map<K, { value: V; expiresAt: number }>();
  constructor(
    private readonly maxEntries: number,
    private readonly ttlMs = 60_000
  ) {}
  get(key: K): V | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (this.ttlMs > 0 && Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return undefined;
    }
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }
  set(key: K, value: V): void {
    if (this.map.has(key)) this.map.delete(key);
    while (this.map.size >= this.maxEntries) {
      const first = this.map.keys().next().value;
      if (first === undefined) break;
      this.map.delete(first);
    }
    this.map.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }
  clear(): void {
    this.map.clear();
  }
  invalidatePrefix(prefix: string): void {
    for (const key of [...this.map.keys()]) {
      if (String(key).startsWith(prefix)) this.map.delete(key);
    }
  }
  get size(): number {
    return this.map.size;
  }
}
