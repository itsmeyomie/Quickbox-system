import {
  aggregateRows,
  AggregateRequest,
  applyQuery,
  Capabilities,
  DataAdapter,
  Entity,
  Filter,
  Page,
  Query,
  Repository,
  TransactionPort,
} from '@qbc/data-core';
import { DocRefLike, FirestoreLike, FirestoreOp, QueryLike, TransactionLike } from './firestore-types';

export * from './firestore-types';

export const FIRESTORE_CAPABILITIES: Capabilities = {
  transactions: true,
  realtime: true, // available through the Firestore SDK; wired separately (D-7+)
  signedUrls: false,
  nativeAggregates: false, // counts and sums are computed from matching rows for now
  maxPageSize: 500,
};

const NATIVE_OPS: Partial<Record<Filter['op'], FirestoreOp>> = {
  eq: '==',
  neq: '!=',
  lt: '<',
  lte: '<=',
  gt: '>',
  gte: '>=',
  in: 'in',
};

/** Firestore rejects `undefined` field values; stored rows drop them, as JSON would. */
function clean<T>(value: T): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
}

/**
 * Data lives under `tenants/{tenantId}/{collection}/{id}`, so one company can never read or
 * write another company's rows through this adapter.
 */
function collectionPath(tenantId: string, name: string): string {
  if (!tenantId || /[\/\s]/.test(tenantId)) throw new Error('Invalid tenant id');
  return `tenants/${tenantId}/${name}`;
}

/** Reads and writes to one collection, either directly or inside a transaction overlay. */
class FirestoreRepository<T extends Entity> implements Repository<T> {
  constructor(
    private readonly db: FirestoreLike,
    private readonly path: string,
    private readonly tx?: TxOverlay
  ) {}

  private ref(id: string): DocRefLike {
    return this.db.collection(this.path).doc(id);
  }

  async get(id: string): Promise<T | undefined> {
    if (this.tx) return this.tx.get<T>(this.path, id, this.ref(id));
    const snap = await this.ref(id).get();
    return snap.exists ? ({ ...(snap.data() as object), id } as T) : undefined;
  }

  async list(query: Query = {}): Promise<Page<T>> {
    const rows = await this.fetchAll(query);
    // Filters Firestore cannot express (contains) and paging are applied on the fetched rows.
    return applyQuery(rows, query, FIRESTORE_CAPABILITIES.maxPageSize);
  }

  /** Native filters/sort are pushed to Firestore; everything else is finished in memory. */
  private async fetchAll(query: Query): Promise<T[]> {
    let q: QueryLike = this.db.collection(this.path);
    for (const f of query.where ?? []) {
      const op = NATIVE_OPS[f.op];
      if (op) q = q.where(f.field, op, f.value);
    }
    const snap = await q.get();
    let rows = snap.docs.map((d) => ({ ...d.data(), id: d.id }) as unknown as T);
    if (this.tx) rows = this.tx.overlayRows<T>(this.path, rows);
    return rows;
  }

  async save(item: T): Promise<T> {
    const data = clean(item);
    if (this.tx) {
      this.tx.set(this.path, item.id, this.ref(item.id), data);
    } else {
      await this.ref(item.id).set(data);
    }
    return { ...data, id: item.id } as unknown as T;
  }

  async delete(id: string): Promise<void> {
    if (this.tx) this.tx.delete(this.path, id, this.ref(id));
    else await this.ref(id).delete();
  }

  async aggregate(request: AggregateRequest): Promise<number> {
    const rows = await this.fetchAll({ where: request.where });
    return aggregateRows(rows, request);
  }
}

/**
 * Firestore transactions must finish all reads before any write. Repositories used by the
 * money service interleave them, so writes are buffered here and applied at commit, and reads
 * inside the transaction see the buffered writes (read-your-writes).
 */
class TxOverlay {
  private writes = new Map<string, { ref: DocRefLike; data: Record<string, unknown> | null }>();

  constructor(private readonly tx: TransactionLike) {}

  private key(path: string, id: string): string {
    return `${path}/${id}`;
  }

  async get<T extends Entity>(path: string, id: string, ref: DocRefLike): Promise<T | undefined> {
    const pending = this.writes.get(this.key(path, id));
    if (pending) return pending.data ? ({ ...pending.data, id } as unknown as T) : undefined;
    const snap = await this.tx.get(ref);
    return snap.exists ? ({ ...(snap.data() as object), id } as T) : undefined;
  }

  overlayRows<T extends Entity>(path: string, rows: T[]): T[] {
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const [key, w] of this.writes) {
      if (!key.startsWith(`${path}/`)) continue;
      const id = key.slice(path.length + 1);
      if (w.data) byId.set(id, { ...w.data, id } as unknown as T);
      else byId.delete(id);
    }
    return [...byId.values()];
  }

  set(path: string, id: string, ref: DocRefLike, data: Record<string, unknown>): void {
    this.writes.set(this.key(path, id), { ref, data });
  }

  delete(path: string, id: string, ref: DocRefLike): void {
    this.writes.set(this.key(path, id), { ref, data: null });
  }

  /** Called once, after all reads, by the transaction runner. */
  flush(): void {
    for (const { ref, data } of this.writes.values()) {
      if (data) this.tx.set(ref, data);
      else this.tx.delete(ref);
    }
  }
}

export type FirestoreRepos<M extends Record<string, Entity>> = { [K in keyof M]: Repository<M[K]> };

export function createFirestoreAdapter<M extends Record<string, Entity>>(
  db: FirestoreLike,
  tenantId: string,
  names: (keyof M & string)[]
): DataAdapter<FirestoreRepos<M>> {
  const build = (tx?: TxOverlay): FirestoreRepos<M> => {
    const repos = {} as FirestoreRepos<M>;
    for (const n of names) {
      repos[n] = new FirestoreRepository<M[typeof n]>(db, collectionPath(tenantId, n), tx);
    }
    return repos;
  };

  const transactions: TransactionPort<FirestoreRepos<M>> = {
    run<R>(work: (tx: FirestoreRepos<M>) => Promise<R>): Promise<R> {
      return db.runTransaction(async (t) => {
        const overlay = new TxOverlay(t);
        const result = await work(build(overlay));
        overlay.flush();
        return result;
      });
    },
  };

  return {
    name: 'firestore',
    capabilities: FIRESTORE_CAPABILITIES,
    repos: build(),
    transactions,
  };
}

export * from './fake-firestore';
