import {
  CollectionLike,
  DocRefLike,
  DocSnapshotLike,
  FirestoreLike,
  FirestoreOp,
  QueryLike,
  QuerySnapshotLike,
  TransactionLike,
} from './firestore-types';

/**
 * In-memory stand-in for Firestore used by tests. It deliberately copies Firestore's strict
 * rules so the adapter cannot pass by relying on things the real service forbids:
 *  - `undefined` field values are rejected
 *  - inside a transaction, every read must happen before the first write
 *  - a transaction's writes are applied together at commit, or discarded on error
 */
export class FakeFirestore implements FirestoreLike {
  readonly data = new Map<string, Map<string, Record<string, unknown>>>();

  private table(path: string): Map<string, Record<string, unknown>> {
    let t = this.data.get(path);
    if (!t) this.data.set(path, (t = new Map()));
    return t;
  }

  private static assertNoUndefined(value: unknown, where = 'value'): void {
    if (value === undefined) throw new Error(`Cannot use "undefined" as a Firestore value (${where})`);
    if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) FakeFirestore.assertNoUndefined(v, `${where}.${k}`);
    }
  }

  docRef(path: string, id: string): DocRefLike & { path: string; id: string } {
    const self = this;
    return {
      path,
      id,
      async get(): Promise<DocSnapshotLike> {
        const d = self.table(path).get(id);
        return { exists: !!d, data: () => (d ? structuredClone(d) : undefined) };
      },
      async set(data) {
        FakeFirestore.assertNoUndefined(data);
        self.table(path).set(id, structuredClone(data));
      },
      async delete() {
        self.table(path).delete(id);
      },
    };
  }

  collection(path: string): CollectionLike {
    const self = this;
    const make = (
      filters: { f: string; op: FirestoreOp; v: unknown }[],
      sorts: { f: string; dir: 'asc' | 'desc' }[],
      lim?: number,
      off = 0
    ): QueryLike => ({
      where: (f, op, v) => make([...filters, { f, op, v }], sorts, lim, off),
      orderBy: (f, dir = 'asc') => make(filters, [...sorts, { f, dir }], lim, off),
      limit: (n) => make(filters, sorts, n, off),
      offset: (n) => make(filters, sorts, lim, n),
      async get(): Promise<QuerySnapshotLike> {
        let rows = [...self.table(path).entries()].filter(([, d]) =>
          filters.every(({ f, op, v }) => {
            const x = d[f] as number | string;
            switch (op) {
              case '==': return x === v;
              case '!=': return x !== undefined && x !== v;
              case '<': return x < (v as number | string);
              case '<=': return x <= (v as number | string);
              case '>': return x > (v as number | string);
              case '>=': return x >= (v as number | string);
              case 'in': return Array.isArray(v) && v.includes(x);
            }
          })
        );
        for (const s of [...sorts].reverse()) {
          rows.sort(([, a], [, b]) => {
            const av = a[s.f] as number | string;
            const bv = b[s.f] as number | string;
            if (av === bv) return 0;
            return (av < bv ? -1 : 1) * (s.dir === 'asc' ? 1 : -1);
          });
        }
        rows = rows.slice(off, lim === undefined ? undefined : off + lim);
        return { docs: rows.map(([id, d]) => ({ id, data: () => structuredClone(d) })) };
      },
    });
    return { ...make([], []), doc: (id: string) => self.docRef(path, id) };
  }

  async runTransaction<T>(work: (tx: TransactionLike) => Promise<T>): Promise<T> {
    const pending: (() => Promise<unknown>)[] = [];
    let wrote = false;
    const tx: TransactionLike = {
      get: async (ref) => {
        if (wrote) {
          throw new Error('Firestore transactions require all reads to be executed before all writes.');
        }
        return ref.get();
      },
      set: (ref, data) => {
        FakeFirestore.assertNoUndefined(data);
        wrote = true;
        pending.push(() => ref.set(data));
      },
      delete: (ref) => {
        wrote = true;
        pending.push(() => ref.delete());
      },
    };
    const result = await work(tx);
    for (const w of pending) await w(); // commit
    return result;
  }
}
