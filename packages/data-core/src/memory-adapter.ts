import {
  aggregateRows,
  applyQuery,
  AggregateRequest,
  Capabilities,
  DataAdapter,
  Entity,
  Page,
  Query,
  Repository,
  TransactionPort,
} from './index';

/** Reference repository backed by a Map. Real adapters must behave identically (see contract tests). */
export class MemoryRepository<T extends Entity> implements Repository<T> {
  constructor(private rows: Map<string, T> = new Map(), private readonly maxPage = 500) {}

  /** Used by the transaction port to snapshot and roll back. */
  snapshot(): Map<string, T> {
    return new Map([...this.rows].map(([k, v]) => [k, structuredClone(v)]));
  }
  restore(snap: Map<string, T>): void {
    this.rows = snap;
  }

  async get(id: string): Promise<T | undefined> {
    const row = this.rows.get(id);
    return row ? structuredClone(row) : undefined;
  }
  async list(query?: Query): Promise<Page<T>> {
    const page = applyQuery([...this.rows.values()], query, this.maxPage);
    return { ...page, items: page.items.map((r) => structuredClone(r)) };
  }
  async save(item: T): Promise<T> {
    const copy = structuredClone(item);
    this.rows.set(copy.id, copy);
    return structuredClone(copy);
  }
  async delete(id: string): Promise<void> {
    this.rows.delete(id);
  }
  async aggregate(request: AggregateRequest): Promise<number> {
    return aggregateRows([...this.rows.values()], request);
  }
}

export type MemoryRepos<M extends Record<string, Entity>> = { [K in keyof M]: MemoryRepository<M[K]> };

/** Builds a complete adapter for the given entity names, with all-or-nothing transactions. */
export function createMemoryAdapter<M extends Record<string, Entity>>(
  names: (keyof M)[]
): DataAdapter<MemoryRepos<M>> {
  const repos = {} as MemoryRepos<M>;
  for (const n of names) repos[n] = new MemoryRepository<M[typeof n]>();

  let tail: Promise<unknown> = Promise.resolve();
  const transactions: TransactionPort<MemoryRepos<M>> = {
    run<R>(work: (tx: MemoryRepos<M>) => Promise<R>): Promise<R> {
      // One transaction at a time keeps rollback exact.
      const result = tail.then(async () => {
        const snaps = names.map((n) => [n, repos[n].snapshot()] as const);
        try {
          return await work(repos);
        } catch (e) {
          for (const [n, s] of snaps) repos[n].restore(s as never);
          throw e;
        }
      });
      tail = result.catch(() => undefined);
      return result;
    },
  };

  const capabilities: Capabilities = {
    transactions: true,
    realtime: false,
    signedUrls: false,
    nativeAggregates: false,
    maxPageSize: 500,
  };
  return { name: 'memory', capabilities, repos, transactions };
}
