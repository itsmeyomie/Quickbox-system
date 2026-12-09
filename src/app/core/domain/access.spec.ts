import { Actor, can, saleInScope, salesScope } from './access';

describe('access rules', () => {
  const rider: Actor = { role: 'driver', driverId: 'd1' };
  const mine = { assignedDriverId: 'd1' };
  const theirs = { assignedDriverId: 'd2' };

  it('a rider can finish only their own orders', () => {
    expect(can(rider, 'delivery.complete', mine)).toBeTrue();
    expect(can(rider, 'delivery.fail', mine)).toBeTrue();
    expect(can(rider, 'delivery.complete', theirs)).toBeFalse();
    expect(can(rider, 'delivery.complete', {})).toBeFalse();
    expect(can(rider, 'delivery.complete')).toBeFalse();
  });

  it('a rider without a driver id gets nothing, even for an unassigned order', () => {
    expect(can({ role: 'driver' }, 'delivery.complete', {})).toBeFalse();
  });

  it('operations staff can record outcomes on any order', () => {
    expect(can({ role: 'operations_manager' }, 'delivery.complete', theirs)).toBeTrue();
    expect(can({ role: 'dispatch_manager' }, 'delivery.fail', theirs)).toBeTrue();
  });

  it('only finance handles remittances', () => {
    for (const a of ['remittance.preview', 'remittance.save', 'remittance.pay', 'remittance.reverse', 'remittance.list'] as const) {
      expect(can({ role: 'accountant' }, a)).toBeTrue();
      expect(can({ role: 'super_admin' }, a)).toBeTrue();
      expect(can({ role: 'operations_manager' }, a)).toBeFalse();
      expect(can(rider, a)).toBeFalse();
      expect(can({ role: 'merchant_admin', merchantId: 'm1' }, a)).toBeFalse();
      expect(can({ role: 'customer' }, a)).toBeFalse();
    }
  });

  it('merchants, call centre and customers have no money actions', () => {
    for (const role of ['merchant_admin', 'merchant_staff', 'call_center', 'customer']) {
      expect(can({ role }, 'delivery.complete', mine)).toBeFalse();
    }
  });

  describe('which orders a user may read', () => {
    it('staff see everything in their company', () => {
      for (const role of ['super_admin', 'operations_manager', 'dispatch_manager', 'accountant', 'call_center', 'field_manager']) {
        expect(salesScope({ role })).toEqual({ kind: 'all' });
      }
    });

    it('merchant users see only their merchant; riders only their orders', () => {
      const m = salesScope({ role: 'merchant_staff', merchantId: 'm1' })!;
      expect(m).toEqual({ kind: 'merchant', merchantId: 'm1' });
      expect(saleInScope(m, { merchantId: 'm1' })).toBeTrue();
      expect(saleInScope(m, { merchantId: 'm2' })).toBeFalse();
      const d = salesScope(rider)!;
      expect(saleInScope(d, { assignedDriverId: 'd1' })).toBeTrue();
      expect(saleInScope(d, { assignedDriverId: 'd2' })).toBeFalse();
      expect(saleInScope(d, {})).toBeFalse();
    });

    it('customers, unlinked merchants and unknown roles see nothing', () => {
      expect(salesScope({ role: 'customer' })).toBeNull();
      expect(salesScope({ role: 'merchant_admin' })).toBeNull();
      expect(salesScope({ role: 'driver' })).toBeNull();
      expect(salesScope({ role: 'mystery' })).toBeNull();
    });
  });
});
