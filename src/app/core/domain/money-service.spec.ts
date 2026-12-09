import { createMemoryAdapter, DataAdapter, Entity, Repository } from '@qbc/data-core';
import { AuditEntry, Merchant, RemittanceBatch, Sale } from '../models';
import { MoneyRepos, MoneyService } from './money-service';

type Entities = {
  sales: Sale & Entity;
  merchants: Merchant & Entity;
  remittances: RemittanceBatch & Entity;
  audit: AuditEntry & Entity;
};

const TODAY = '2026-12-09';
const NOW = `${TODAY}T10:00:00.000Z`;

describe('MoneyService on the database ports (memory adapter)', () => {
  let adapter: DataAdapter<MoneyRepos>;
  let svc: MoneyService;
  let n = 0;

  const merchant = { id: 'm1', name: 'Shop', codFeePercent: 2 } as Merchant;

  async function addSale(over: Partial<Sale> = {}): Promise<Sale> {
    const sale = {
      id: `s${++n}`,
      orderNumber: `QBC-${n}`,
      merchantId: 'm1',
      status: 'out_for_delivery',
      codAmount: 1000,
      deliveryFee: 200,
      statusHistory: [],
      updatedAt: NOW,
      ...over,
    } as Sale;
    return adapter.repos.sales.save(sale);
  }

  beforeEach(async () => {
    n = 0;
    adapter = createMemoryAdapter<Entities>(['sales', 'merchants', 'remittances', 'audit']) as unknown as DataAdapter<MoneyRepos>;
    svc = new MoneyService(adapter, { orgId: 'org1', actor: () => 'Tester', now: () => NOW });
    await adapter.repos.merchants.save(merchant);
  });

  it('records a delivery and an audit entry in one go', async () => {
    const s = await addSale();
    const done = await svc.recordDelivery(s.id, { cashCollected: 1000 });
    expect(done.status).toBe('delivered');
    expect((await adapter.repos.sales.get(s.id))?.codCollectedAmount).toBe(1000);
    const audit = (await adapter.repos.audit.list()).items;
    expect(audit.length).toBe(1);
    expect(audit[0].actor).toBe('Tester');
    expect(audit[0].action).toBe('delivery_recorded');
  });

  it('a rejected delivery changes nothing and writes no audit entry', async () => {
    const s = await addSale();
    await expectAsync(svc.recordDelivery(s.id, { cashCollected: 5000 })).toBeRejectedWithError(/more than the balance/);
    expect((await adapter.repos.sales.get(s.id))?.status).toBe('out_for_delivery');
    expect((await adapter.repos.audit.list()).items.length).toBe(0);
  });

  it('records a failed delivery', async () => {
    const s = await addSale();
    const failed = await svc.recordFailedDelivery(s.id, 'unreachable');
    expect(failed.failureReason).toBe('unreachable');
    expect((await adapter.repos.audit.list()).items[0].action).toBe('delivery_failed');
  });

  async function deliveredSale(over: Partial<Sale> = {}): Promise<Sale> {
    const s = await addSale();
    await svc.recordDelivery(s.id, { cashCollected: 1000, ...over });
    return (await adapter.repos.sales.get(s.id))!;
  }

  it('previews, saves and locks a remittance batch', async () => {
    const s = await deliveredSale();
    const preview = await svc.previewRemittance('m1', TODAY, TODAY);
    expect(preview.netPayable).toBe(780);
    expect(preview.saleIds).toEqual([s.id]);
    await svc.saveRemittance(preview);
    expect((await adapter.repos.sales.get(s.id))?.remittanceBatchId).toBe(preview.id);
    expect((await svc.previewRemittance('m1', TODAY, TODAY)).orderCount).toBe(0);
  });

  it('FORCED FAILURE: a failure while locking orders leaves no batch and no locks', async () => {
    const a = await deliveredSale();
    const b = await deliveredSale();
    const preview = await svc.previewRemittance('m1', TODAY, TODAY);

    // Break the sales repository on the second order write, in the middle of the transaction.
    const sales = adapter.repos.sales as Repository<Sale>;
    const realSave = sales.save.bind(sales);
    let writes = 0;
    sales.save = async (item: Sale) => {
      if (++writes === 2) throw new Error('database went away');
      return realSave(item);
    };

    await expectAsync(svc.saveRemittance(preview)).toBeRejectedWithError('database went away');
    sales.save = realSave;

    expect((await adapter.repos.remittances.list()).items.length).toBe(0);
    expect((await adapter.repos.sales.get(a.id))?.remittanceBatchId).toBeUndefined();
    expect((await adapter.repos.sales.get(b.id))?.remittanceBatchId).toBeUndefined();
    // The audit trail has no "saved" entry for the failed attempt either.
    expect((await adapter.repos.audit.list({ where: [{ field: 'action', op: 'eq', value: 'remittance_saved' }] })).items.length).toBe(0);
  });

  it('refuses a second batch containing locked orders', async () => {
    await deliveredSale();
    const first = await svc.previewRemittance('m1', TODAY, TODAY);
    await svc.saveRemittance(first);
    await expectAsync(svc.saveRemittance({ ...first, id: 'remit-dup' })).toBeRejectedWithError(/already in remittance/);
  });

  it('marks paid then reverses, releasing the orders', async () => {
    const s = await deliveredSale();
    const batch = await svc.saveRemittance(await svc.previewRemittance('m1', TODAY, TODAY));
    await expectAsync(svc.markRemittancePaid(batch.id, '')).toBeRejectedWithError(/payment reference/);
    expect((await svc.markRemittancePaid(batch.id, 'REF9')).status).toBe('paid');
    const reversed = await svc.reverseRemittance(batch.id, 'Bank returned it');
    expect(reversed.status).toBe('reversed');
    expect((await adapter.repos.sales.get(s.id))?.remittanceBatchId).toBeUndefined();
    expect((await svc.previewRemittance('m1', TODAY, TODAY)).orderCount).toBe(1);
  });

  it('reports unknown records plainly', async () => {
    await expectAsync(svc.recordDelivery('nope', { cashCollected: 1 })).toBeRejectedWithError('Order not found');
    await expectAsync(svc.markRemittancePaid('nope', 'x')).toBeRejectedWithError('Remittance not found');
    await expectAsync(svc.previewRemittance('nope', TODAY, TODAY)).toBeRejectedWithError('Merchant not found');
  });
});
