import { BinInventory, Product } from '../models';
import {
  adjust, countVariance, deduct, lowStock, planReserve, productDeleteBlocker, receive, release, reserve, restock,
  totalAvailable, totalOnHand, transfer, validateProduct,
} from './stock-rules';

let n = 0;
const id = () => `new-${++n}`;
const row = (binId: string, quantity: number, reserved = 0, productId = 'p1'): BinInventory => ({ id: `${productId}-${binId}`, binId, productId, quantity, reserved });
const prod = (over: Partial<Product> = {}): Product => ({ id: 'p1', orgId: 'o', sku: 'ABC', name: 'Bracelet', active: true, createdAt: '', ...over });

describe('stock rules', () => {
  it('receives into an existing or new bin', () => {
    expect(receive([row('b1', 5)], 'p1', 'b1', 3, id).rows[0].quantity).toBe(8);
    const fresh = receive([], 'p1', 'b2', 4, id);
    expect(fresh.rows[0]).toEqual(jasmine.objectContaining({ binId: 'b2', quantity: 4, reserved: 0 }));
    expect(fresh.movements[0].type).toBe('in');
    expect(() => receive([], 'p1', 'b1', 0, id)).toThrow();
    expect(() => receive([], 'p1', 'b1', 1.5, id)).toThrow();
  });

  it('adjusts with a reason, signs the movement, and protects reserved stock', () => {
    const c = adjust([row('b1', 10, 4)], 'p1', 'b1', 7, 'Damaged in storage', id);
    expect(c.rows[0].quantity).toBe(7);
    expect(c.movements[0].quantity).toBe(-3);
    expect(() => adjust([row('b1', 10, 4)], 'p1', 'b1', 3, 'Lost', id)).toThrowError(/reserved/);
    expect(() => adjust([row('b1', 10)], 'p1', 'b1', 5, '', id)).toThrow();
    expect(() => adjust([row('b1', 10)], 'p1', 'b1', 10, 'same', id)).toThrow();
    expect(adjust([], 'p1', 'b9', 6, 'Found extra', id).rows[0].quantity).toBe(6);
  });

  it('transfers only free stock', () => {
    const inv = [row('b1', 10, 4)];
    const c = transfer(inv, 'p1', 'b1', 'b2', 6, id);
    expect(c.rows[0].quantity).toBe(4);
    expect(c.rows[1]).toEqual(jasmine.objectContaining({ binId: 'b2', quantity: 6 }));
    expect(c.movements.length).toBe(2);
    expect(() => transfer(inv, 'p1', 'b1', 'b2', 7, id)).toThrowError(/Only 6/);
    expect(() => transfer(inv, 'p1', 'b1', 'b1', 1, id)).toThrow();
  });

  it('plans a reservation from the fullest bins and refuses when short', () => {
    const inv = [row('b1', 3), row('b2', 8, 2)];
    expect(planReserve(inv, 'p1', 5)).toEqual([{ productId: 'p1', binId: 'b2', quantity: 5 }]);
    expect(planReserve(inv, 'p1', 8)).toEqual([
      { productId: 'p1', binId: 'b2', quantity: 6 },
      { productId: 'p1', binId: 'b1', quantity: 2 },
    ]);
    expect(() => planReserve(inv, 'p1', 10)).toThrowError(/Not enough stock/);
  });

  it('reserve, release, deduct and restock keep the books straight', () => {
    const inv = [row('b1', 10)];
    const allocs = [{ productId: 'p1', binId: 'b1', quantity: 4 }];
    const reserved = reserve(inv, allocs).rows;
    expect(reserved[0].reserved).toBe(4);
    expect(totalAvailable(reserved, 'p1')).toBe(6);
    expect(release(reserved, allocs).rows[0].reserved).toBe(0);
    const out = deduct(reserved, allocs, 'QBC-1');
    expect(out.rows[0]).toEqual(jasmine.objectContaining({ quantity: 6, reserved: 0 }));
    expect(out.movements[0]).toEqual(jasmine.objectContaining({ type: 'out', quantity: 4, reference: 'QBC-1' }));
    expect(totalOnHand(restock(out.rows, allocs, 'QBC-1').rows, 'p1')).toBe(10);
  });

  it('counts only the differences', () => {
    const v = countVariance([row('b1', 10), row('b2', 5)], [
      { productId: 'p1', binId: 'b1', counted: 10 },
      { productId: 'p1', binId: 'b2', counted: 3 },
      { productId: 'p1', binId: 'b3', counted: 2 },
    ]);
    expect(v.map((x) => x.difference)).toEqual([-2, 2]);
  });

  it('flags low stock by available quantity', () => {
    const items = lowStock([prod({ reorderLevel: 5 }), prod({ id: 'p2', sku: 'X', reorderLevel: 0 })], [row('b1', 8, 4)]);
    expect(items.length).toBe(1);
    expect(items[0].available).toBe(4);
  });

  it('validates products: sku unique, name needed, no negatives', () => {
    expect(validateProduct({ sku: ' abc-1 ', name: ' Ring ' }, []).sku).toBe('ABC-1');
    expect(() => validateProduct({ sku: 'ABC', name: 'Ring' }, [prod()])).toThrowError(/already used/);
    expect(() => validateProduct({ sku: '', name: 'Ring' }, [])).toThrow();
    expect(() => validateProduct({ sku: 'A', name: 'Ring', unitPrice: -1 }, [])).toThrow();
    expect(() => validateProduct({ sku: 'A', name: 'Ring', reorderLevel: 2.5 }, [])).toThrow();
  });

  it('only lets empty, unused products be deleted', () => {
    expect(productDeleteBlocker([row('b1', 2)], 'p1', false)).toContain('stock');
    expect(productDeleteBlocker([row('b1', 0)], 'p1', true)).toContain('Orders');
    expect(productDeleteBlocker([row('b1', 0)], 'p1', false)).toBeNull();
  });
});
