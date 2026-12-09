/**
 * @qbc/data-core — the database "ports" (D-1).
 *
 * Rules for this package:
 *  - No Firebase, Supabase, Angular or Node imports. Only plain TypeScript.
 *  - Everything is asynchronous, so any real database can implement it.
 *  - Screens and business services depend on these interfaces, never on a vendor.
 *  - Each adapter (memory, Firebase, Supabase) must pass the shared contract tests.
 */

// ——— Query model (D-3) ———

export type FilterOp = 'eq' | 'neq' | 'lt' | 'lte' | 'gt' | 'gte' | 'in' | 'contains';

export interface Filter {
  field: string;
  op: FilterOp;
  value: unknown;
}

export interface Sort {
  field: string;
  direction: 'asc' | 'desc';
}

export interface Query {
  where?: Filter[];
  orderBy?: Sort[];
  /** Page size. Adapters must apply a sane maximum (see Capabilities.maxPageSize). */
  limit?: number;
  /** Opaque cursor returned by a previous page; never built by callers. */
  cursor?: string;
}

export interface Page<T> {
  items: T[];
  /** Present when more rows exist. */
  nextCursor?: string;
}

export type AggregateFn = 'count' | 'sum';

export interface AggregateRequest {
  fn: AggregateFn;
  /** Required for sum. */
  field?: string;
  where?: Filter[];
}

// ——— Entity access ———

/** Every stored record has a string id and belongs to exactly one tenant (company). */
export interface Entity {
  id: string;
}

export interface Repository<T extends Entity> {
  get(id: string): Promise<T | undefined>;
  list(query?: Query): Promise<Page<T>>;
  /** Insert or replace by id. Returns what was stored. */
  save(item: T): Promise<T>;
  delete(id: string): Promise<void>;
  aggregate(request: AggregateRequest): Promise<number>;
}

// ——— Transactions ———

/**
 * Runs `work` so that either every write inside it is stored or none is.
 * The `tx` handed to `work` exposes the same repositories, bound to the transaction.
 * Adapters without real transactions must declare `capabilities.transactions = false`.
 */
export interface TransactionPort<Repos> {
  run<R>(work: (tx: Repos) => Promise<R>): Promise<R>;
}

// ——— Files ———

export interface StoredFile {
  path: string;
  sizeBytes: number;
  contentType: string;
  updatedAt: string;
}

export interface FilePort {
  put(path: string, data: Uint8Array, contentType: string): Promise<StoredFile>;
  get(path: string): Promise<Uint8Array | undefined>;
  delete(path: string): Promise<void>;
  list(prefix: string): Promise<StoredFile[]>;
  /** Time-limited download link, when the backend supports it. */
  signedUrl?(path: string, ttlSeconds: number): Promise<string>;
}

// ——— Auth ———

export interface AuthUser {
  uid: string;
  email: string;
  displayName?: string;
  tenantId: string;
  role: string;
  /** Set for riders and merchant users, so access rules can check ownership. */
  driverId?: string;
  merchantId?: string;
}

export interface AuthPort {
  verifyToken(token: string): Promise<AuthUser | undefined>;
  createUser(email: string, password: string, claims: { tenantId: string; role: string }): Promise<AuthUser>;
  setClaims(uid: string, claims: { tenantId?: string; role?: string }): Promise<void>;
  disableUser(uid: string, disabled: boolean): Promise<void>;
}

// ——— Realtime ———

export type Unsubscribe = () => void;

export interface RealtimePort {
  /** Calls `onChange` with the current result and again whenever it changes. */
  subscribe<T extends Entity>(
    collection: string,
    query: Query,
    onChange: (items: T[]) => void
  ): Unsubscribe;
}

// ——— Usage metering (per-company storage and activity) ———

export interface UsageSnapshot {
  tenantId: string;
  at: string;
  dbBytes: number;
  fileBytes: number;
  recordCounts: Record<string, number>;
}

export interface UsageMeterPort {
  measure(tenantId: string): Promise<UsageSnapshot>;
}

// ——— Scheduler ———

export interface SchedulerPort {
  /** Registers a recurring job, e.g. nightly usage collection. `cron` uses 5-field syntax. */
  schedule(name: string, cron: string, job: () => Promise<void>): void;
}

// ——— Capabilities ———

/** What an adapter can really do, so callers degrade honestly instead of assuming. */
export interface Capabilities {
  transactions: boolean;
  realtime: boolean;
  signedUrls: boolean;
  /** Server-side sum/count; if false the adapter computes in memory (slower, fine for small data). */
  nativeAggregates: boolean;
  maxPageSize: number;
}

// ——— The whole adapter ———

export interface DataAdapter<Repos> {
  readonly name: string;
  readonly capabilities: Capabilities;
  readonly repos: Repos;
  readonly transactions: TransactionPort<Repos>;
  readonly files?: FilePort;
  readonly auth?: AuthPort;
  readonly realtime?: RealtimePort;
  readonly usage?: UsageMeterPort;
  readonly scheduler?: SchedulerPort;
}

// ——— Helpers every adapter can share ———

export function matchesFilter(row: unknown, f: Filter): boolean {
  const v = (row as Record<string, unknown>)[f.field];
  switch (f.op) {
    case 'eq': return v === f.value;
    case 'neq': return v !== f.value;
    case 'lt': return (v as number | string) < (f.value as number | string);
    case 'lte': return (v as number | string) <= (f.value as number | string);
    case 'gt': return (v as number | string) > (f.value as number | string);
    case 'gte': return (v as number | string) >= (f.value as number | string);
    case 'in': return Array.isArray(f.value) && f.value.includes(v);
    case 'contains':
      return typeof v === 'string' && v.toLowerCase().includes(String(f.value).toLowerCase());
  }
}

export function applyQuery<T extends Entity>(rows: T[], query: Query = {}, maxPage = 500): Page<T> {
  let out = rows.filter((r) => (query.where ?? []).every((f) => matchesFilter(r, f)));
  const sorts = query.orderBy ?? [];
  if (sorts.length) {
    out = [...out].sort((a, b) => {
      for (const s of sorts) {
        const av = (a as unknown as Record<string, number | string>)[s.field];
        const bv = (b as unknown as Record<string, number | string>)[s.field];
        if (av === bv) continue;
        const cmp = av < bv ? -1 : 1;
        return s.direction === 'asc' ? cmp : -cmp;
      }
      return 0;
    });
  }
  const start = query.cursor ? Number.parseInt(query.cursor, 10) || 0 : 0;
  const size = Math.min(query.limit ?? maxPage, maxPage);
  const items = out.slice(start, start + size);
  const next = start + size;
  return { items, nextCursor: next < out.length ? String(next) : undefined };
}

export function aggregateRows<T extends Entity>(rows: T[], req: AggregateRequest): number {
  const matched = rows.filter((r) => (req.where ?? []).every((f) => matchesFilter(r, f)));
  if (req.fn === 'count') return matched.length;
  if (!req.field) throw new Error('sum needs a field');
  return matched.reduce((t, r) => t + (Number((r as unknown as Record<string, unknown>)[req.field!]) || 0), 0);
}

export * from './memory-adapter';
export * from './contract';
