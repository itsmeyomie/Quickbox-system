import { Merchant, RemittanceBatch, Sale } from '../models';
import {
  applyDelivery,
  applyFailure,
  applyPaid,
  applyReversal,
  assertNotLocked,
  buildRemittance,
  codBalanceDue,
  collectedCodAmount,
  deliveredAt,
  remittableSales,
} from './money-rules';

const NOW = '2026-12-09T10:00:00.000Z';

function sale(partial: Partial<Sale> = {}): Sale {
  return {
    id: 's1',
    orderNumber: 'QBC-1',
    merchantId: 'm1',
    status: 'out_for_delivery',
    codAmount: 1000,
    deliveryFee: 200,
    statusHistory: [],
    updatedAt: NOW,
    ...partial,
  } as Sale;
}

const merchant = { id: 'm1', name: 'Shop', codFeePercent: 2 } as Merchant;

describe('money-rules (pure, no database)', () => {
  describe('codBalanceDue / collectedCodAmount', () => {
    it('subtracts digital payments and never goes below zero', () => {
      expect(codBalanceDue(sale({ codPaidAmount: 400 }))).toBe(600);
      expect(codBalanceDue(sale({ codPaidAmount: 5000 }))).toBe(0);
    });

    it('prefers the recorded collection, then digital, then assumes delivered orders were paid', () => {
      expect(collectedCodAmount(sale({ codCollectedAmount: 700, status: 'delivered' }))).toBe(700);
      expect(collectedCodAmount(sale({ codPaidAmount: 300, status: 'delivered' }))).toBe(300);
      expect(collectedCodAmount(sale({ status: 'delivered' }))).toBe(1000);
      expect(collectedCodAmount(sale({ status: 'failed' }))).toBe(0);
    });

    it('takes the delivery time from history', () => {
      const s = sale({
        statusHistory: [{ status: 'delivered', at: '2026-01-02T00:00:00.000Z', by: 'x' }],
      });
      expect(deliveredAt(s)).toBe('2026-01-02T00:00:00.000Z');
    });
  });

  describe('applyDelivery', () => {
    it('records full cash collection', () => {
      const out = applyDelivery(sale(), { cashCollected: 1000 }, NOW, 'Rider Pete');
      expect(out.status).toBe('delivered');
      expect(out.codCollectedAmount).toBe(1000);
      expect(out.collectionMethod).toBe('cash');
      expect(out.collectedBy).toBe('Rider Pete');
    });

    it('does not change the input order', () => {
      const original = sale();
      applyDelivery(original, { cashCollected: 1000 }, NOW, 'x');
      expect(original.status).toBe('out_for_delivery');
    });

    it('marks mixed and digital-only collection', () => {
      expect(applyDelivery(sale({ codPaidAmount: 400 }), { cashCollected: 600 }, NOW, 'x').collectionMethod).toBe('mixed');
      expect(applyDelivery(sale({ codPaidAmount: 1000 }), { cashCollected: 0 }, NOW, 'x').collectionMethod).toBe('mpesa');
    });

    it('rejects over-collection, negatives, NaN and wrong status', () => {
      expect(() => applyDelivery(sale(), { cashCollected: 1001 }, NOW, 'x')).toThrowError(/more than the balance/);
      expect(() => applyDelivery(sale(), { cashCollected: -1 }, NOW, 'x')).toThrow();
      expect(() => applyDelivery(sale(), { cashCollected: NaN }, NOW, 'x')).toThrow();
      expect(() => applyDelivery(sale({ status: 'pending' }), { cashCollected: 1000 }, NOW, 'x')).toThrow();
    });

    it('requires a note when short', () => {
      expect(() => applyDelivery(sale(), { cashCollected: 900 }, NOW, 'x')).toThrowError(/Explain why/);
      expect(applyDelivery(sale(), { cashCollected: 900, note: 'short' }, NOW, 'x').codCollectedAmount).toBe(900);
    });

    it('rounds to two decimals', () => {
      const out = applyDelivery(sale({ codAmount: 10.1 }), { cashCollected: 10.1 }, NOW, 'x');
      expect(out.codCollectedAmount).toBe(10.1);
    });
  });

  describe('applyFailure', () => {
    it('records the reason and a readable history note', () => {
      const out = applyFailure(sale(), 'refused', undefined, NOW, 'x');
      expect(out.status).toBe('failed');
      expect(out.failureReason).toBe('refused');
      expect(out.statusHistory[0].note).toContain('refused');
    });

    it('needs a description for "other" and the right status', () => {
      expect(() => applyFailure(sale(), 'other', ' ', NOW, 'x')).toThrowError(/Describe/);
      expect(() => applyFailure(sale({ status: 'delivered' }), 'refused', undefined, NOW, 'x')).toThrow();
    });
  });

  describe('remittance', () => {
    const delivered = (id: string, over: Partial<Sale> = {}) =>
      sale({
        id,
        status: 'delivered',
        statusHistory: [{ status: 'delivered', at: '2026-12-05T08:00:00.000Z', by: 'x' }],
        ...over,
      });

    it('selects only this merchant\'s delivered, unlocked orders inside the period', () => {
      const list = [
        delivered('a'),
        delivered('b', { merchantId: 'other' }),
        delivered('c', { remittanceBatchId: 'r1' }),
        delivered('d', { status: 'failed' }),
        delivered('e', { statusHistory: [{ status: 'delivered', at: '2026-11-01T00:00:00.000Z', by: 'x' }] }),
      ];
      expect(remittableSales(list, 'm1', '2026-12-01', '2026-12-31').map((s) => s.id)).toEqual(['a']);
    });

    it('computes net = collected − delivery fees − COD fee', () => {
      const b = buildRemittance(merchant, [delivered('a')], '2026-12-01', '2026-12-31', { id: 'r', orgId: 'o', now: NOW });
      expect(b.grossCod).toBe(1000);
      expect(b.deliveryFees).toBe(200);
      expect(b.codFees).toBe(20);
      expect(b.netPayable).toBe(780);
      expect(b.saleIds).toEqual(['a']);
      expect(b.status).toBe('draft');
    });

    it('matches the seeded demo batch: 84,000 − 2,400 − 1,680 = 79,920', () => {
      const m = { ...merchant, codFeePercent: 2 } as Merchant;
      const s = sale({ id: 'big', status: 'delivered', codAmount: 84000, deliveryFee: 2400 });
      expect(buildRemittance(m, [s], 'a', 'b', { id: 'r', orgId: 'o', now: NOW }).netPayable).toBe(79920);
    });

    it('can be negative', () => {
      const s = delivered('p', { codAmount: 0, paymentMethod: 'prepaid' });
      expect(buildRemittance(merchant, [s], 'a', 'b', { id: 'r', orgId: 'o', now: NOW }).netPayable).toBe(-200);
    });

    it('refuses locked orders from another batch only', () => {
      expect(() => assertNotLocked([sale({ remittanceBatchId: 'r1' })], 'r2')).toThrowError(/already in remittance/);
      expect(() => assertNotLocked([sale({ remittanceBatchId: 'r1' }), undefined], 'r1')).not.toThrow();
    });

    const draft = (): RemittanceBatch => ({ id: 'r', status: 'draft' } as RemittanceBatch);

    it('paid and reversed transitions enforce their rules', () => {
      expect(() => applyPaid(draft(), ' ', NOW)).toThrowError(/payment reference/);
      const paid = applyPaid(draft(), 'REF', NOW);
      expect(paid.status).toBe('paid');
      expect(() => applyPaid(paid, 'again', NOW)).toThrowError(/Only draft/);
      expect(() => applyReversal(paid, '', NOW)).toThrowError(/reason is required/);
      const rev = applyReversal(paid, 'bank bounce', NOW);
      expect(rev.status).toBe('reversed');
      expect(() => applyReversal(rev, 'x', NOW)).toThrowError(/already reversed/);
    });
  });
});
