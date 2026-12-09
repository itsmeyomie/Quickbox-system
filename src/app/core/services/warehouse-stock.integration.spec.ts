import { TestBed } from '@angular/core/testing';
import { DEMO_PRODUCTS } from '../data/demo-warehouse';
import { provideFreshMemoryStack } from '../testing/test-bed-memory';
import { DataService } from './data.service';

describe('Warehouse stock (memory integration)', () => {
  let data: DataService;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideFreshMemoryStack() });
    data = TestBed.inject(DataService);
  });

  const product = () => DEMO_PRODUCTS[0];
  const order = (qty: number, status: 'pending' | 'confirmed' = 'confirmed') =>
    data.createSale({
      merchantId: product().merchantId!,
      customerName: 'T', customerPhone: '0711999888',
      deliveryAddress: { line1: 'x', city: 'Nairobi' },
      lineItems: [{ sku: product().sku, name: product().name, quantity: qty, unitPrice: 100 }],
      codAmount: 100, deliveryFee: 0, paymentMethod: 'cod', status,
    });

  it('reserves on confirm, takes out on dispatch, puts back on return', () => {
    const onHand = data.getTotalStockByProduct(product().id);
    const reservedBefore = data.getTotalReservedByProduct(product().id);
    const s = order(2);
    expect(data.getTotalReservedByProduct(product().id)).toBe(reservedBefore + 2);
    data.updateSaleStatus(s.id, 'picking');
    data.updateSaleStatus(s.id, 'packed');
    data.updateSaleStatus(s.id, 'dispatched');
    expect(data.getTotalStockByProduct(product().id)).toBe(onHand - 2);
    expect(data.getTotalReservedByProduct(product().id)).toBe(reservedBefore);
    expect(data.getStockMovements().some((m) => m.type === 'out' && m.reference === s.orderNumber)).toBeTrue();
    data.updateSaleStatus(s.id, 'out_for_delivery');
    data.updateSaleStatus(s.id, 'failed');
    data.updateSaleStatus(s.id, 'returned');
    expect(data.getTotalStockByProduct(product().id)).toBe(onHand);
  });

  it('releases the reservation on cancel and refuses an order bigger than stock', () => {
    const reservedBefore = data.getTotalReservedByProduct(product().id);
    const s = order(1);
    data.updateSaleStatus(s.id, 'cancelled');
    expect(data.getTotalReservedByProduct(product().id)).toBe(reservedBefore);
    expect(() => order(100000)).toThrowError(/Not enough stock/);
  });

  it('edits products, blocks deleting ones with stock, and deletes empty unused ones', () => {
    const p = data.createProduct({ sku: 'new-1', name: 'Test Item', unitPrice: 50, reorderLevel: 3 });
    expect(p.sku).toBe('NEW-1');
    expect(() => data.createProduct({ sku: 'NEW-1', name: 'Dup' })).toThrowError(/already used/);
    data.updateProduct(p.id, { sku: 'NEW-1', name: 'Renamed', unitPrice: 60 });
    const bin = data.getBinOptions()[0];
    data.receiveStock(p.id, bin.id, 5, 'DN-1');
    expect(() => data.deleteProduct(p.id)).toThrowError(/stock/);
    expect(data.getLowStock().some((x) => x.productId === p.id)).toBeFalse();
    data.adjustStock(p.id, bin.id, 2, 'Damaged');
    expect(data.getLowStock().some((x) => x.productId === p.id)).toBeTrue();
    data.removeStockLine(p.id, bin.id, 'Clearing out');
    data.deleteProduct(p.id);
    expect(data.getProducts().some((x) => x.id === p.id)).toBeFalse();
  });

  it('transfers, counts, and manages warehouses and bins', () => {
    const p = data.createProduct({ sku: 'MV-1', name: 'Movable' });
    const wh = data.createWarehouse({ name: 'Mombasa Depot', code: 'mba' });
    const b1 = data.addBin(wh.id, 'a-01');
    const b2 = data.addBin(wh.id, 'a-02');
    expect(() => data.addBin(wh.id, 'A-01')).toThrowError(/already exists/);
    data.receiveStock(p.id, b1.id, 10);
    data.transferStock(p.id, b1.id, b2.id, 4);
    expect(data.getBinOptions().length).toBeGreaterThan(2);
    const changed = data.applyStockCount([{ productId: p.id, binId: b2.id, counted: 3 }], 'Cycle count');
    expect(changed).toBe(1);
    expect(() => data.deleteBin(b1.id)).toThrowError(/holds stock/);
    expect(() => data.setWarehouseActive(wh.id, false)).toThrowError(/holds stock/);
  });

  it('records a goods-received note and shelves the stock', () => {
    const bin = data.getBinOptions()[0];
    const before = data.getTotalStockByProduct(product().id);
    const log = data.createReceiveLog({ warehouseId: bin.warehouseId, reference: 'DN-77', lines: [{ productId: product().id, binId: bin.id, quantity: 6 }] });
    expect(log.status).toBe('completed');
    expect(data.getTotalStockByProduct(product().id)).toBe(before + 6);
  });
});
