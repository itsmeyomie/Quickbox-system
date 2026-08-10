import { TestBed } from '@angular/core/testing';
import { DEMO_PASSWORD, DEMO_USERS } from '../data/demo-data';
import { DEMO_PRODUCTS } from '../data/demo-warehouse';
import { provideFreshMemoryStack } from '../testing/test-bed-memory';
import { DataService } from './data.service';

describe('DataService (memory integration)', () => {
  let data: DataService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideFreshMemoryStack() });
    data = TestBed.inject(DataService);
  });

  it('authenticates each demo portal user', () => {
    for (const user of DEMO_USERS) {
      const profile = data.authenticatePortalUser(user.email, DEMO_PASSWORD, user.portal);
      expect(profile?.portal).toBe(user.portal);
      expect(profile?.email.toLowerCase()).toBe(user.email.toLowerCase());
    }
  });

  it('rejects wrong password', () => {
    expect(data.authenticatePortalUser('admin@quickbox.test', 'wrong', 'admin')).toBeNull();
  });

  it('creates webshop sale with normalized phone', () => {
    const product = DEMO_PRODUCTS[0];
    const before = data.getSales().length;
    const sale = data.createSale({
      merchantId: product.merchantId!,
      customerName: 'Test Buyer',
      customerPhone: '0711999888',
      deliveryAddress: { line1: 'Test St', city: 'Nairobi' },
      lineItems: [{ sku: product.sku, name: product.name, quantity: 1, unitPrice: product.unitPrice! }],
      codAmount: product.unitPrice!,
      deliveryFee: 200,
      paymentMethod: 'cod',
      source: 'webshop',
    });
    expect(data.getSales().length).toBe(before + 1);
    expect(sale.customerPhone).toBe('+254711999888');
    expect(sale.source).toBe('webshop');
    expect(sale.trackingToken).toContain('trk-');
  });

  it('finds customer orders by phone', () => {
    const customer = DEMO_USERS.find((u) => u.portal === 'customer')!;
    const sales = data.findSalesForCustomerPhone(customer.customerPhone!);
    expect(sales.length).toBeGreaterThan(0);
  });

  it('enforces status workflow transitions', () => {
    const pending = data.getSales().find((s) => s.status === 'pending');
    expect(pending).toBeTruthy();
    const updated = data.updateSaleStatus(pending!.id, 'confirmed');
    expect(updated?.status).toBe('confirmed');
    expect(() => data.updateSaleStatus(pending!.id, 'delivered')).toThrow();
  });

  it('exposes shop catalog with stock', () => {
    const catalog = data.getShopCatalog();
    expect(catalog.length).toBeGreaterThan(0);
    expect(catalog.every((c) => c.unitPrice > 0)).toBeTrue();
  });

  it('tracks sale by tracking token', () => {
    const sale = data.getSales()[0];
    expect(data.getSaleByToken(sale.trackingToken)?.id).toBe(sale.id);
  });
});
