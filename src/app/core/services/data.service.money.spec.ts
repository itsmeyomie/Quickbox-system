import { TestBed } from '@angular/core/testing';
import { ALLOWED_TRANSITIONS, Merchant, Sale, SaleStatus } from '../models';
import { provideFreshMemoryStack } from '../testing/test-bed-memory';
import { DataService } from './data.service';

/**
 * Phase 0 / T0-2 — safety net around money and order workflow.
 * Specs marked `xit` document known defects from docs/QBC-OPERATIONS-AND-DELIVERY-PLAN.md;
 * they stay pending (not failing) until the matching fix task is done.
 */
describe('DataService money and workflow rules', () => {
  let data: DataService;
  let merchant: Merchant;

  const today = () => new Date().toISOString().slice(0, 10);

  function makeSale(opts: {
    cod: number;
    fee?: number;
    status?: SaleStatus;
    merchantId?: string;
    paymentMethod?: Sale['paymentMethod'];
  }): Sale {
    return data.createSale({
      merchantId: opts.merchantId ?? merchant.id,
      customerName: 'Test Customer',
      customerPhone: '0711000111',
      deliveryAddress: { line1: 'Test Street', city: 'Nairobi', zone: 'Westlands' },
      lineItems: [{ name: 'Test item', quantity: 1, unitPrice: opts.cod }],
      codAmount: opts.cod,
      deliveryFee: opts.fee ?? 200,
      paymentMethod: opts.paymentMethod ?? 'cod',
      status: opts.status,
    });
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideFreshMemoryStack() });
    data = TestBed.inject(DataService);
    // Isolated merchant so remittance totals are not mixed with demo orders.
    merchant = data.createMerchant({
      name: 'Money Test Merchant',
      contactName: 'Tester',
      email: 'money@test.local',
      phone: '+254700000000',
      portalEnabled: true,
      active: true,
      codFeePercent: 2,
    });
  });

  describe('COD balance', () => {
    it('is the full amount when nothing is paid', () => {
      expect(data.codBalanceDue(makeSale({ cod: 1000 }))).toBe(1000);
    });

    it('reduces by the amount already paid', () => {
      const sale = { ...makeSale({ cod: 1000 }), codPaidAmount: 400 };
      expect(data.codBalanceDue(sale)).toBe(600);
    });

    it('never goes below zero when over-paid', () => {
      const sale = { ...makeSale({ cod: 1000 }), codPaidAmount: 1500 };
      expect(data.codBalanceDue(sale)).toBe(0);
    });

    it('rounds to two decimals', () => {
      const sale = { ...makeSale({ cod: 100.1 }), codPaidAmount: 0.05 };
      expect(data.codBalanceDue(sale)).toBe(100.05);
    });
  });

  describe('M-Pesa payment recording', () => {
    it('adds a completed payment to the paid amount and keeps the record', () => {
      const sale = makeSale({ cod: 1000 });
      const updated = data.recordMpesaPaymentAttempt(sale.id, {
        type: 'mpesa_stk',
        amount: 400,
        phone: '+254711000111',
        status: 'completed',
      })!;
      expect(updated.codPaidAmount).toBe(400);
      expect(updated.mpesaPayments?.length).toBe(1);
      expect(updated.mpesaPayments![0].status).toBe('completed');
      expect(data.codBalanceDue(updated)).toBe(600);
    });

    it('counts demo payments as paid', () => {
      const sale = makeSale({ cod: 500 });
      const updated = data.recordMpesaPaymentAttempt(sale.id, {
        type: 'mpesa_stk',
        amount: 500,
        phone: '+254711000111',
        status: 'demo',
      })!;
      expect(updated.codPaidAmount).toBe(500);
    });

    it('does not change the paid amount for pending or failed attempts, but records them', () => {
      const sale = makeSale({ cod: 500 });
      data.recordMpesaPaymentAttempt(sale.id, {
        type: 'mpesa_stk',
        amount: 500,
        phone: '+254711000111',
        status: 'pending',
      });
      const updated = data.recordMpesaPaymentAttempt(sale.id, {
        type: 'mpesa_stk',
        amount: 500,
        phone: '+254711000111',
        status: 'failed',
      })!;
      expect(updated.codPaidAmount ?? 0).toBe(0);
      expect(updated.mpesaPayments?.length).toBe(2);
    });

    it('caps the paid amount at the COD amount', () => {
      const sale = makeSale({ cod: 300 });
      data.recordMpesaPaymentAttempt(sale.id, {
        type: 'mpesa_stk',
        amount: 200,
        phone: '+254711000111',
        status: 'completed',
      });
      const updated = data.recordMpesaPaymentAttempt(sale.id, {
        type: 'mpesa_stk',
        amount: 200,
        phone: '+254711000111',
        status: 'completed',
      })!;
      expect(updated.codPaidAmount).toBe(300);
    });

    it('returns null for an unknown order', () => {
      expect(
        data.recordMpesaPaymentAttempt('no-such-sale', {
          type: 'mpesa_stk',
          amount: 10,
          phone: '+254711000111',
          status: 'completed',
        })
      ).toBeNull();
    });
  });

  describe('Remittance preview (current behaviour)', () => {
    it('totals delivered orders for the merchant in the period', () => {
      makeSale({ cod: 1000, fee: 200, status: 'delivered' });
      makeSale({ cod: 2000, fee: 200, status: 'delivered' });
      makeSale({ cod: 500, fee: 200, status: 'delivered' });
      const batch = data.createRemittancePreview(merchant.id, today(), today());
      expect(batch.orderCount).toBe(3);
      expect(batch.grossCod).toBe(3500);
      expect(batch.deliveryFees).toBe(600);
      expect(batch.codFees).toBe(70); // 2% of 3500
      expect(batch.status).toBe('draft');
    });

    it('currently pays gross COD minus the COD fee only (delivery fees are NOT deducted — F-01)', () => {
      makeSale({ cod: 1000, fee: 200, status: 'delivered' });
      const batch = data.createRemittancePreview(merchant.id, today(), today());
      // If the owner decides delivery fees must be deducted, this expectation changes to 780.
      expect(batch.netPayable).toBe(980);
    });

    it('ignores orders that are not delivered', () => {
      makeSale({ cod: 1000, status: 'delivered' });
      makeSale({ cod: 900, status: 'out_for_delivery' });
      makeSale({ cod: 800, status: 'failed' });
      makeSale({ cod: 700, status: 'cancelled' });
      const batch = data.createRemittancePreview(merchant.id, today(), today());
      expect(batch.orderCount).toBe(1);
      expect(batch.grossCod).toBe(1000);
    });

    it('ignores other merchants', () => {
      const other = data.createMerchant({
        name: 'Other',
        contactName: 'O',
        email: 'o@test.local',
        phone: '+254700000001',
        portalEnabled: true,
        active: true,
        codFeePercent: 5,
      });
      makeSale({ cod: 1000, status: 'delivered' });
      makeSale({ cod: 4000, status: 'delivered', merchantId: other.id });
      const batch = data.createRemittancePreview(merchant.id, today(), today());
      expect(batch.grossCod).toBe(1000);
    });

    it('excludes orders delivered outside the period', () => {
      makeSale({ cod: 1000, status: 'delivered' });
      const batch = data.createRemittancePreview(merchant.id, '2000-01-01', '2000-01-31');
      expect(batch.orderCount).toBe(0);
      expect(batch.netPayable).toBe(0);
    });

    it('uses the merchant COD fee percentage', () => {
      const m = data.createMerchant({
        name: 'Five percent',
        contactName: 'F',
        email: 'f@test.local',
        phone: '+254700000002',
        portalEnabled: true,
        active: true,
        codFeePercent: 5,
      });
      makeSale({ cod: 2000, status: 'delivered', merchantId: m.id });
      const batch = data.createRemittancePreview(m.id, today(), today());
      expect(batch.codFees).toBe(100);
      expect(batch.netPayable).toBe(1900);
    });

    it('throws for an unknown merchant', () => {
      expect(() => data.createRemittancePreview('nope', today(), today())).toThrowError(
        'Merchant not found'
      );
    });

    it('does not save anything until saveRemittance is called', () => {
      makeSale({ cod: 1000, status: 'delivered' });
      const before = data.getRemittances().length;
      const batch = data.createRemittancePreview(merchant.id, today(), today());
      expect(data.getRemittances().length).toBe(before);
      data.saveRemittance(batch);
      expect(data.getRemittances().length).toBe(before + 1);
    });
  });

  describe('Known defects (pending until fixed)', () => {
    xit('F-02: an order in a saved remittance batch cannot be included in a second batch', () => {
      makeSale({ cod: 1000, status: 'delivered' });
      data.saveRemittance(data.createRemittancePreview(merchant.id, today(), today()));
      const second = data.createRemittancePreview(merchant.id, today(), today());
      expect(second.orderCount).toBe(0);
    });

    xit('F-03: income and remittance use the amount actually collected, not the expected COD', () => {
      const sale = makeSale({ cod: 1000, status: 'delivered' });
      data.recordMpesaPaymentAttempt(sale.id, {
        type: 'mpesa_stk',
        amount: 400,
        phone: '+254711000111',
        status: 'completed',
      });
      const batch = data.createRemittancePreview(merchant.id, today(), today());
      expect(batch.grossCod).toBe(400);
    });

    xit('F-09: status history records the real user, not the word "user"', () => {
      const sale = makeSale({ cod: 100, status: 'pending' });
      const updated = data.updateSaleStatus(sale.id, 'confirmed')!;
      const last = updated.statusHistory[updated.statusHistory.length - 1];
      expect(last.by).not.toBe('user');
    });

  });

  describe('Tracking tokens (F-15 fixed)', () => {
    it('cannot be derived from the order id and is long and unique', () => {
      const a = makeSale({ cod: 100 });
      const b = makeSale({ cod: 100 });
      expect(a.trackingToken).not.toContain(a.id);
      expect(a.trackingToken.length).toBeGreaterThanOrEqual(32);
      expect(a.trackingToken).not.toBe(b.trackingToken);
      expect(data.getSaleByToken(a.trackingToken)?.id).toBe(a.id);
    });
  });

  describe('Status workflow', () => {
    it('allows the full happy path in order', () => {
      const sale = makeSale({ cod: 100 });
      const path: SaleStatus[] = [
        'confirmed',
        'picking',
        'packed',
        'dispatched',
        'out_for_delivery',
        'delivered',
      ];
      let current = sale;
      for (const next of path) {
        current = data.updateSaleStatus(current.id, next)!;
        expect(current.status).toBe(next);
      }
      // initial + one history entry per step
      expect(current.statusHistory.length).toBe(path.length + 1);
    });

    it('treats delivered, cancelled, and returned as final', () => {
      for (const final of ['delivered', 'cancelled', 'returned'] as SaleStatus[]) {
        expect(ALLOWED_TRANSITIONS[final]).toEqual([]);
        const sale = makeSale({ cod: 100, status: final });
        expect(() => data.updateSaleStatus(sale.id, 'pending')).toThrow();
      }
    });

    it('lets a failed order go to returned or back to pending, and nowhere else', () => {
      expect(ALLOWED_TRANSITIONS.failed.sort()).toEqual(['pending', 'returned']);
      const sale = makeSale({ cod: 100, status: 'failed' });
      expect(() => data.updateSaleStatus(sale.id, 'delivered')).toThrow();
      expect(data.updateSaleStatus(sale.id, 'returned')?.status).toBe('returned');
    });

    it('rejects skipping steps', () => {
      const sale = makeSale({ cod: 100, status: 'pending' });
      expect(() => data.updateSaleStatus(sale.id, 'out_for_delivery')).toThrow();
      expect(() => data.updateSaleStatus(sale.id, 'delivered')).toThrow();
    });

    it('bulk update changes only valid transitions and reports the count', () => {
      const a = makeSale({ cod: 100, status: 'pending' });
      const b = makeSale({ cod: 100, status: 'confirmed' });
      const c = makeSale({ cod: 100, status: 'delivered' });
      const count = data.bulkUpdateSaleStatus([a.id, b.id, c.id], 'confirmed');
      // a: pending→confirmed ok; b: already confirmed (same status allowed); c: delivered is final
      expect(count).toBe(2);
      expect(data.getSale(c.id)!.status).toBe('delivered');
    });

    it('imports can set any status without workflow rules (documented exception)', () => {
      const sale = makeSale({ cod: 100, status: 'pending' });
      const updated = data.applyImportedSaleStatus(sale.id, 'delivered', 'sheet')!;
      expect(updated.status).toBe('delivered');
      expect(updated.statusHistory[updated.statusHistory.length - 1].by).toBe('import');
    });
  });

  describe('Accounting summary', () => {
    it('adds delivered COD delivered today to income', () => {
      const before = data.getAccountingSummary();
      makeSale({ cod: 750, status: 'delivered' });
      expect(data.getAccountingSummary().incomeToday - before.incomeToday).toBe(750);
    });

    it('counts in-flight orders as COD outstanding and excludes delivered and failed', () => {
      const before = data.getAccountingSummary();
      makeSale({ cod: 300, status: 'dispatched' });
      makeSale({ cod: 200, status: 'out_for_delivery' });
      makeSale({ cod: 999, status: 'delivered' });
      makeSale({ cod: 888, status: 'failed' });
      expect(data.getAccountingSummary().codOutstanding - before.codOutstanding).toBe(500);
    });

    it('counts draft remittances as pending', () => {
      const before = data.getAccountingSummary();
      makeSale({ cod: 1000, status: 'delivered' });
      data.saveRemittance(data.createRemittancePreview(merchant.id, today(), today()));
      expect(data.getAccountingSummary().remittancesPending - before.remittancesPending).toBe(1);
    });
  });

  describe('Order totals', () => {
    it('total is item subtotal plus delivery fee', () => {
      const sale = data.createSale({
        merchantId: merchant.id,
        customerName: 'T',
        customerPhone: '0711000222',
        deliveryAddress: { line1: 'x', city: 'Nairobi' },
        lineItems: [
          { name: 'A', quantity: 2, unitPrice: 150 },
          { name: 'B', quantity: 1, unitPrice: 50 },
        ],
        codAmount: 350,
        deliveryFee: 200,
        paymentMethod: 'cod',
      });
      expect(sale.totalAmount).toBe(550);
    });

    it('rejects an item with a blank name', () => {
      expect(() =>
        data.createSale({
          merchantId: merchant.id,
          customerName: 'T',
          customerPhone: '0711000222',
          deliveryAddress: { line1: 'x', city: 'Nairobi' },
          lineItems: [{ name: '   ', quantity: 1, unitPrice: 10 }],
          codAmount: 10,
          deliveryFee: 0,
          paymentMethod: 'cod',
        })
      ).toThrowError('Product name is required');
    });
  });
});
