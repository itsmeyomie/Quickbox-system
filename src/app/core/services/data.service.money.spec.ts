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
      expect(batch.netPayable).toBe(2830); // 3500 − 600 delivery − 70 COD fee
      expect(batch.status).toBe('draft');
      expect(batch.saleIds?.length).toBe(3);
    });

    it('pays collected COD minus delivery fees and the COD fee (F-01 fixed)', () => {
      makeSale({ cod: 1000, fee: 200, status: 'delivered' });
      const batch = data.createRemittancePreview(merchant.id, today(), today());
      // Same rule as the seeded demo batches: 84,000 − 2,400 − 1,680 = 79,920.
      expect(batch.netPayable).toBe(780); // 1000 − 200 − 20
    });

    it('goes negative when fees exceed what was collected (merchant owes the courier)', () => {
      makeSale({ cod: 0, fee: 200, status: 'delivered', paymentMethod: 'prepaid' });
      const batch = data.createRemittancePreview(merchant.id, today(), today());
      expect(batch.grossCod).toBe(0);
      expect(batch.netPayable).toBe(-200);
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
      expect(batch.netPayable).toBe(1700); // 2000 − 200 delivery − 100 COD fee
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

  describe('Finance rules (F-02, F-03, F-09 fixed)', () => {
    it('F-02: an order in a saved remittance batch cannot be included in a second batch', () => {
      makeSale({ cod: 1000, status: 'delivered' });
      data.saveRemittance(data.createRemittancePreview(merchant.id, today(), today()));
      const second = data.createRemittancePreview(merchant.id, today(), today());
      expect(second.orderCount).toBe(0);
    });

    it('F-03: income and remittance use the amount actually collected, not the expected COD', () => {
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

    it('F-09: status history records the real user, not the word "user"', () => {
      data.setActorProvider(() => 'Amina Otieno');
      const sale = makeSale({ cod: 100, status: 'pending' });
      const updated = data.updateSaleStatus(sale.id, 'confirmed')!;
      const last = updated.statusHistory[updated.statusHistory.length - 1];
      expect(last.by).toBe('Amina Otieno');
    });
  });

  describe('Driver delivery outcome', () => {
    const outForDelivery = (cod = 1000) => makeSale({ cod, status: 'out_for_delivery' });

    it('records cash collected and marks the order delivered', () => {
      const sale = outForDelivery(1000);
      const done = data.recordDelivery(sale.id, { cashCollected: 1000 });
      expect(done.status).toBe('delivered');
      expect(done.codCollectedAmount).toBe(1000);
      expect(done.collectionMethod).toBe('cash');
      expect(done.collectedAt).toBeTruthy();
      expect(data.collectedCodAmount(done)).toBe(1000);
    });

    it('adds digital payments already received to the cash handed over', () => {
      const sale = outForDelivery(1000);
      data.recordMpesaPaymentAttempt(sale.id, {
        type: 'mpesa_stk',
        amount: 400,
        phone: '+254711000111',
        status: 'completed',
      });
      const done = data.recordDelivery(sale.id, { cashCollected: 600 });
      expect(done.codCollectedAmount).toBe(1000);
      expect(done.collectionMethod).toBe('mixed');
    });

    it('rejects more cash than the balance due', () => {
      const sale = outForDelivery(1000);
      expect(() => data.recordDelivery(sale.id, { cashCollected: 1200 })).toThrowError(
        /more than the balance due/
      );
    });

    it('rejects negative or invalid cash', () => {
      const sale = outForDelivery(1000);
      expect(() => data.recordDelivery(sale.id, { cashCollected: -5 })).toThrow();
      expect(() => data.recordDelivery(sale.id, { cashCollected: NaN })).toThrow();
    });

    it('needs an explanation when less than the full COD is collected', () => {
      const sale = outForDelivery(1000);
      expect(() => data.recordDelivery(sale.id, { cashCollected: 700 })).toThrowError(/Explain why/);
      const done = data.recordDelivery(sale.id, {
        cashCollected: 700,
        note: 'Customer short of cash',
      });
      expect(done.codCollectedAmount).toBe(700);
      expect(done.collectionNote).toBe('Customer short of cash');
    });

    it('feeds the remittance with what was really collected', () => {
      const sale = outForDelivery(1000);
      data.recordDelivery(sale.id, { cashCollected: 700, note: 'short' });
      const batch = data.createRemittancePreview(merchant.id, today(), today());
      expect(batch.grossCod).toBe(700);
    });

    it('only works for orders that are out for delivery', () => {
      const pending = makeSale({ cod: 100, status: 'pending' });
      expect(() => data.recordDelivery(pending.id, { cashCollected: 100 })).toThrow();
      expect(() => data.recordFailedDelivery(pending.id, 'refused')).toThrow();
      expect(() => data.recordDelivery('nope', { cashCollected: 1 })).toThrowError('Order not found');
    });

    it('records a failed delivery with its reason', () => {
      const sale = outForDelivery(500);
      const failed = data.recordFailedDelivery(sale.id, 'unreachable');
      expect(failed.status).toBe('failed');
      expect(failed.failureReason).toBe('unreachable');
      expect(failed.statusHistory[failed.statusHistory.length - 1].note).toContain('not reachable');
    });

    it('needs a description when the reason is "other"', () => {
      const sale = outForDelivery(500);
      expect(() => data.recordFailedDelivery(sale.id, 'other')).toThrowError(
        /Describe what happened/
      );
      expect(data.recordFailedDelivery(sale.id, 'other', 'Gate locked').failureNote).toBe(
        'Gate locked'
      );
    });
  });

  describe('Returns and confirmation gate', () => {
    it('lists failed orders in the returns queue and closes them when received', () => {
      const sale = makeSale({ cod: 500, status: 'out_for_delivery' });
      data.recordFailedDelivery(sale.id, 'refused');
      expect(data.getReturnsQueue().map((s) => s.id)).toContain(sale.id);
      const back = data.receiveReturn(sale.id);
      expect(back.status).toBe('returned');
      expect(data.getReturnsQueue().map((s) => s.id)).not.toContain(sale.id);
    });

    it('re-attempt sends a failed order back to pending', () => {
      const sale = makeSale({ cod: 500, status: 'out_for_delivery' });
      data.recordFailedDelivery(sale.id, 'not_home');
      expect(data.reattemptFailed(sale.id).status).toBe('pending');
    });

    it('only failed orders can be received or re-attempted', () => {
      const sale = makeSale({ cod: 500, status: 'confirmed' });
      expect(() => data.receiveReturn(sale.id)).toThrow();
      expect(() => data.reattemptFailed(sale.id)).toThrow();
    });

    it('an unconfirmed order cannot skip straight to dispatch', () => {
      const sale = makeSale({ cod: 500, status: 'pending' });
      expect(() => data.updateSaleStatus(sale.id, 'dispatched')).toThrow();
    });

    it('a delivered order cannot be changed afterwards', () => {
      const sale = makeSale({ cod: 500, status: 'delivered' });
      expect(() => data.updateSaleStatus(sale.id, 'pending')).toThrow();
    });
  });

  describe('Remittance batch lifecycle', () => {
    const saved = () =>
      data.saveRemittance(data.createRemittancePreview(merchant.id, today(), today()));

    it('locks the orders of a saved batch', () => {
      const sale = makeSale({ cod: 1000, status: 'delivered' });
      const batch = saved();
      expect(data.getSale(sale.id)!.remittanceBatchId).toBe(batch.id);
    });

    it('refuses a second batch that contains an already-locked order', () => {
      makeSale({ cod: 1000, status: 'delivered' });
      const first = saved();
      expect(() => data.saveRemittance({ ...first, id: 'remit-duplicate' })).toThrowError(
        /already in remittance/
      );
    });

    it('marks a draft batch paid and requires a reference', () => {
      makeSale({ cod: 1000, status: 'delivered' });
      const batch = saved();
      expect(() => data.markRemittancePaid(batch.id, '  ')).toThrowError(/payment reference/);
      const paid = data.markRemittancePaid(batch.id, 'QWE123XYZ');
      expect(paid.status).toBe('paid');
      expect(paid.paymentReference).toBe('QWE123XYZ');
      expect(paid.paidAt).toBeTruthy();
      expect(() => data.markRemittancePaid(batch.id, 'again')).toThrowError(/Only draft/);
    });

    it('reversal needs a reason, releases the orders, and cannot be repeated', () => {
      const sale = makeSale({ cod: 1000, status: 'delivered' });
      const batch = saved();
      expect(() => data.reverseRemittance(batch.id, '')).toThrowError(/reason is required/);
      const reversed = data.reverseRemittance(batch.id, 'Wrong period');
      expect(reversed.status).toBe('reversed');
      expect(reversed.reversalReason).toBe('Wrong period');
      expect(data.getSale(sale.id)!.remittanceBatchId).toBeUndefined();
      expect(() => data.reverseRemittance(batch.id, 'again')).toThrowError(/already reversed/);
      // The released order can be remitted again, in the same period.
      expect(data.createRemittancePreview(merchant.id, today(), today()).orderCount).toBe(1);
    });

    it('can reverse a paid batch', () => {
      makeSale({ cod: 1000, status: 'delivered' });
      const batch = saved();
      data.markRemittancePaid(batch.id, 'REF1');
      expect(data.reverseRemittance(batch.id, 'Bank returned payment').status).toBe('reversed');
    });

    it('counts a paid batch under paid this month, using the payment date', () => {
      const before = data.getAccountingSummary();
      makeSale({ cod: 1000, status: 'delivered' });
      const batch = saved();
      data.markRemittancePaid(batch.id, 'REF2');
      const after = data.getAccountingSummary();
      expect(after.remittancesPaidMonth - before.remittancesPaidMonth).toBe(1);
      expect(after.remittancesPending).toBe(before.remittancesPending);
    });

    it('throws for unknown batches', () => {
      expect(() => data.markRemittancePaid('nope', 'x')).toThrowError('Remittance not found');
      expect(() => data.reverseRemittance('nope', 'x')).toThrowError('Remittance not found');
    });
  });

  describe('Audit log', () => {
    it('records status changes with who made them', () => {
      data.setActorProvider(() => 'Brian (dispatcher)');
      const sale = makeSale({ cod: 100, status: 'pending' });
      data.updateSaleStatus(sale.id, 'confirmed');
      const entries = data.getAuditLog({ entity: 'sale', entityId: sale.id });
      expect(entries.length).toBe(1);
      expect(entries[0].action).toBe('status_changed');
      expect(entries[0].actor).toBe('Brian (dispatcher)');
      expect(entries[0].detail).toContain('pending → confirmed');
    });

    it('records deliveries, payments, and remittance actions', () => {
      const sale = makeSale({ cod: 1000, status: 'out_for_delivery' });
      data.recordMpesaPaymentAttempt(sale.id, {
        type: 'mpesa_stk',
        amount: 200,
        phone: '+254711000111',
        status: 'completed',
      });
      data.recordDelivery(sale.id, { cashCollected: 800 });
      const batch = data.saveRemittance(data.createRemittancePreview(merchant.id, today(), today()));
      data.markRemittancePaid(batch.id, 'REF3');
      const actions = data.getAuditLog().map((a) => a.action);
      expect(actions).toContain('payment_recorded');
      expect(actions).toContain('delivery_recorded');
      expect(actions).toContain('remittance_saved');
      expect(actions).toContain('remittance_paid');
    });

    it('does not log a status entry when nothing changed', () => {
      const sale = makeSale({ cod: 100, status: 'confirmed' });
      data.updateSaleStatus(sale.id, 'confirmed');
      expect(data.getAuditLog({ entityId: sale.id }).length).toBe(0);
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
