import { mapSheetStatusToSaleStatus } from './sheet-status-map';

describe('mapSheetStatusToSaleStatus', () => {
  it('maps empty to pending', () => {
    expect(mapSheetStatusToSaleStatus(undefined)).toBe('pending');
  });

  it('maps sheet labels', () => {
    expect(mapSheetStatusToSaleStatus('Out for delivery')).toBe('out_for_delivery');
    expect(mapSheetStatusToSaleStatus('DELIVERED')).toBe('delivered');
    expect(mapSheetStatusToSaleStatus('Cancelled')).toBe('cancelled');
    expect(mapSheetStatusToSaleStatus('Undispatched')).toBe('pending');
  });

  it('maps fuzzy cancel text', () => {
    expect(mapSheetStatusToSaleStatus('Customer Cancelled')).toBe('cancelled');
  });
});
