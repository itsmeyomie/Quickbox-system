import { CONTRACT_CASES, ContractRow, DataAdapter, Entity } from '@qbc/data-core';
import { createFirestoreAdapter, FakeFirestore } from '@qbc/adapter-firebase';
import { AuditEntry, Merchant, RemittanceBatch, Sale } from '../models';
import { MoneyRepos, MoneyService } from '../domain/money-service';

describe('@qbc/adapter-firebase (Firestore-shaped fake) — shared contract', () => {
  for (const c of CONTRACT_CASES) {
    it(c.name, async () => {
      const db = new FakeFirestore();
      const adapter = createFirestoreAdapter<{ items: ContractRow }>(db, 'acme', ['items']);
      await c.run(adapter);
    });
  }

  it('keeps each company in its own path and cannot see another company\'s rows', async () => {
    const db = new FakeFirestore();
    const a = createFirestoreAdapter<{ items: ContractRow }>(db, 'acme', ['items']);
    const b = createFirestoreAdapter<{ items: ContractRow }>(db, 'globex', ['items']);
    await a.repos.items.save({ id: 'x', name: 'A', amount: 1 });
    expect((await b.repos.items.list()).items.length).toBe(0);
    expect(await b.repos.items.get('x')).toBeUndefined();
    expect([...db.data].filter(([, rows]) => rows.size > 0).map(([k]) => k)).toEqual(['tenants/acme/items']);
  });

  it('rejects unsafe tenant ids', () => {
    const db = new FakeFirestore();
    expect(() => createFirestoreAdapter<{ items: ContractRow }>(db, 'a/b', ['items'])).toThrowError(/Invalid tenant id/);
    expect(() => createFirestoreAdapter<{ items: ContractRow }>(db, '', ['items'])).toThrowError(/Invalid tenant id/);
  });

  it('drops undefined fields instead of crashing Firestore', async () => {
    const db = new FakeFirestore();
    const a = createFirestoreAdapter<{ items: ContractRow & { note?: string } }>(db, 'acme', ['items']);
    await a.repos.items.save({ id: 'u', name: 'U', amount: 1, note: undefined });
    expect(await a.repos.items.get('u')).toEqual({ id: 'u', name: 'U', amount: 1 });
  });

  it('contains-filters are finished in memory', async () => {
    const db = new FakeFirestore();
    const a = createFirestoreAdapter<{ items: ContractRow }>(db, 'acme', ['items']);
    await a.repos.items.save({ id: '1', name: 'Nairobi West', amount: 1 });
    await a.repos.items.save({ id: '2', name: 'Mombasa', amount: 2 });
    const r = await a.repos.items.list({ where: [{ field: 'name', op: 'contains', value: 'nairobi' }] });
    expect(r.items.map((i) => i.id)).toEqual(['1']);
  });
});

describe('MoneyService on the Firestore adapter (strict fake: reads before writes, atomic commit)', () => {
  type Entities = {
    sales: Sale & Entity;
    merchants: Merchant & Entity;
    remittances: RemittanceBatch & Entity;
    audit: AuditEntry & Entity;
  };
  const TODAY = '2026-12-09';
  const NOW = `${TODAY}T10:00:00.000Z`;
  let adapter: DataAdapter<MoneyRepos>;
  let svc: MoneyService;
  let n = 0;

  const addSale = async (): Promise<Sale> =>
    adapter.repos.sales.save({
      id: `s${++n}`,
      orderNumber: `QBC-${n}`,
      merchantId: 'm1',
      status: 'out_for_delivery',
      codAmount: 1000,
      deliveryFee: 200,
      statusHistory: [],
      updatedAt: NOW,
    } as unknown as Sale);

  beforeEach(async () => {
    n = 0;
    adapter = createFirestoreAdapter<Entities>(new FakeFirestore(), 'acme', [
      'sales',
      'merchants',
      'remittances',
      'audit',
    ]) as unknown as DataAdapter<MoneyRepos>;
    svc = new MoneyService(adapter, { orgId: 'acme', actor: () => 'Tester', now: () => NOW });
    await adapter.repos.merchants.save({ id: 'm1', name: 'Shop', codFeePercent: 2 } as Merchant);
  });

  it('runs delivery → remittance → paid → reversed end to end', async () => {
    const s = await addSale();
    await svc.recordDelivery(s.id, { cashCollected: 1000 });
    const batch = await svc.saveRemittance(await svc.previewRemittance('m1', TODAY, TODAY));
    expect(batch.netPayable).toBe(780);
    expect((await adapter.repos.sales.get(s.id))?.remittanceBatchId).toBe(batch.id);
    expect((await svc.markRemittancePaid(batch.id, 'REF1')).status).toBe('paid');
    await svc.reverseRemittance(batch.id, 'Bank bounce');
    expect((await adapter.repos.sales.get(s.id))?.remittanceBatchId).toBeUndefined();
    expect((await adapter.repos.audit.list()).items.length).toBe(4); // delivery, saved, paid, reversed
  });

  it('a failure inside a transaction commits nothing', async () => {
    const s = await addSale();
    await svc.recordDelivery(s.id, { cashCollected: 1000 });
    const preview = await svc.previewRemittance('m1', TODAY, TODAY);
    const realSet = adapter.repos.audit.save.bind(adapter.repos.audit);
    // Audit write is the last step of saveRemittance; the real database fails after the locks.
    const tx = adapter.transactions;
    await expectAsync(
      tx.run(async (r) => {
        await r.remittances.save(preview);
        await r.sales.save({ ...(await r.sales.get(s.id))!, remittanceBatchId: preview.id });
        throw new Error('network dropped');
      })
    ).toBeRejectedWithError('network dropped');
    void realSet;
    expect((await adapter.repos.remittances.list()).items.length).toBe(0);
    expect((await adapter.repos.sales.get(s.id))?.remittanceBatchId).toBeUndefined();
  });

  it('refuses a second batch over locked orders', async () => {
    const s = await addSale();
    await svc.recordDelivery(s.id, { cashCollected: 1000 });
    const first = await svc.saveRemittance(await svc.previewRemittance('m1', TODAY, TODAY));
    await expectAsync(svc.saveRemittance({ ...first, id: 'remit-dup' })).toBeRejectedWithError(/already in remittance/);
  });
});
