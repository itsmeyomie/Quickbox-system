import { DataAdapter, Entity } from './index';

export interface ContractRow extends Entity {
  name: string;
  amount: number;
}

type Repos = { items: import('./index').Repository<ContractRow> };

export interface ContractCase {
  name: string;
  run: (adapter: DataAdapter<Repos>) => Promise<void>;
}

const fail = (msg: string): never => {
  throw new Error(`Contract violation: ${msg}`);
};
const eq = (a: unknown, b: unknown, msg: string) => {
  if (a !== b) fail(`${msg} (expected ${String(b)}, got ${String(a)})`);
};

/**
 * Behaviour every adapter (memory, Firebase, Supabase …) must show.
 * The Angular spec runs these against the memory adapter; an adapter's own test
 * runs the same list against a real emulator or test project.
 */
export const CONTRACT_CASES: ContractCase[] = [
  {
    name: 'save then get returns an equal but separate copy',
    async run(a) {
      const saved = await a.repos.items.save({ id: 'a', name: 'A', amount: 5 });
      saved.name = 'changed outside';
      eq((await a.repos.items.get('a'))?.name, 'A', 'stored row must not alias the caller object');
    },
  },
  {
    name: 'get of a missing id is undefined',
    async run(a) {
      eq(await a.repos.items.get('nope'), undefined, 'missing row');
    },
  },
  {
    name: 'save replaces by id; delete removes',
    async run(a) {
      await a.repos.items.save({ id: 'a', name: 'A', amount: 1 });
      await a.repos.items.save({ id: 'a', name: 'A2', amount: 2 });
      eq((await a.repos.items.list()).items.length, 1, 'one row after replace');
      await a.repos.items.delete('a');
      eq((await a.repos.items.list()).items.length, 0, 'empty after delete');
    },
  },
  {
    name: 'filters, sorting and cursor paging',
    async run(a) {
      for (let i = 1; i <= 5; i++) await a.repos.items.save({ id: `r${i}`, name: i % 2 ? 'odd' : 'even', amount: i * 10 });
      const odd = await a.repos.items.list({ where: [{ field: 'name', op: 'eq', value: 'odd' }], orderBy: [{ field: 'amount', direction: 'desc' }] });
      eq(odd.items.map((r) => r.id).join(','), 'r5,r3,r1', 'filter + sort desc');
      const p1 = await a.repos.items.list({ orderBy: [{ field: 'amount', direction: 'asc' }], limit: 2 });
      eq(p1.items.length, 2, 'first page size');
      if (!p1.nextCursor) fail('first page must have a cursor');
      const p2 = await a.repos.items.list({ orderBy: [{ field: 'amount', direction: 'asc' }], limit: 2, cursor: p1.nextCursor });
      eq(p2.items.map((r) => r.id).join(','), 'r3,r4', 'second page');
      const p3 = await a.repos.items.list({ orderBy: [{ field: 'amount', direction: 'asc' }], limit: 2, cursor: p2.nextCursor });
      eq(p3.nextCursor, undefined, 'last page has no cursor');
    },
  },
  {
    name: 'count and sum with filters',
    async run(a) {
      for (let i = 1; i <= 4; i++) await a.repos.items.save({ id: `s${i}`, name: i > 2 ? 'big' : 'small', amount: i * 100 });
      eq(await a.repos.items.aggregate({ fn: 'count' }), 4, 'count all');
      eq(await a.repos.items.aggregate({ fn: 'sum', field: 'amount', where: [{ field: 'name', op: 'eq', value: 'big' }] }), 700, 'sum big');
    },
  },
  {
    name: 'a failed transaction leaves no partial writes',
    async run(a) {
      await a.repos.items.save({ id: 'keep', name: 'keep', amount: 1 });
      let threw = false;
      try {
        await a.transactions.run(async (tx) => {
          await tx.items.save({ id: 'new', name: 'new', amount: 2 });
          await tx.items.delete('keep');
          throw new Error('boom');
        });
      } catch {
        threw = true;
      }
      eq(threw, true, 'error must propagate');
      eq(await a.repos.items.get('new'), undefined, 'rolled-back insert');
      eq((await a.repos.items.get('keep'))?.name, 'keep', 'rolled-back delete');
    },
  },
  {
    name: 'a successful transaction stores everything',
    async run(a) {
      await a.transactions.run(async (tx) => {
        await tx.items.save({ id: 't1', name: 't', amount: 1 });
        await tx.items.save({ id: 't2', name: 't', amount: 2 });
      });
      eq((await a.repos.items.list()).items.length, 2, 'both rows stored');
    },
  },
];
