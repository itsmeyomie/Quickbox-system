/**
 * The smallest slice of the Firestore Admin API the adapter uses.
 * `firebase-admin`'s Firestore satisfies this structurally; tests use an in-memory fake.
 * Keeping it narrow means this package has no firebase imports at all.
 */
export interface DocSnapshotLike {
  exists: boolean;
  data(): Record<string, unknown> | undefined;
}

export interface DocRefLike {
  get(): Promise<DocSnapshotLike>;
  set(data: Record<string, unknown>): Promise<unknown>;
  delete(): Promise<unknown>;
}

export interface QuerySnapshotLike {
  docs: { id: string; data(): Record<string, unknown> }[];
}

export type FirestoreOp = '==' | '!=' | '<' | '<=' | '>' | '>=' | 'in';

export interface QueryLike {
  where(field: string, op: FirestoreOp, value: unknown): QueryLike;
  orderBy(field: string, direction?: 'asc' | 'desc'): QueryLike;
  limit(n: number): QueryLike;
  offset(n: number): QueryLike;
  get(): Promise<QuerySnapshotLike>;
}

export interface CollectionLike extends QueryLike {
  doc(id: string): DocRefLike;
}

export interface TransactionLike {
  get(ref: DocRefLike): Promise<DocSnapshotLike>;
  set(ref: DocRefLike, data: Record<string, unknown>): unknown;
  delete(ref: DocRefLike): unknown;
}

export interface FirestoreLike {
  collection(path: string): CollectionLike;
  runTransaction<T>(work: (tx: TransactionLike) => Promise<T>): Promise<T>;
}
