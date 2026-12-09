import { TestBed } from '@angular/core/testing';
import { DEMO_PRODUCTS } from '../data/demo-warehouse';
import { provideFreshMemoryStack } from '../testing/test-bed-memory';
import { DataService } from './data.service';
import { ShopCartService } from './shop-cart.service';

describe('ShopCartService', () => {
  let cart: ShopCartService;
  let data: DataService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provideFreshMemoryStack(), ShopCartService],
    });
    cart = TestBed.inject(ShopCartService);
    data = TestBed.inject(DataService);
    cart.clear();
  });

  it('adds product to cart', async () => {
    const product = DEMO_PRODUCTS[0];
    const result = await cart.add(product, 1);
    expect(result.ok).toBeTrue();
    expect(cart.totalQuantity()).toBe(1);
    expect(cart.subtotal()).toBe(product.unitPrice!);
  });

  it('rejects product without price', async () => {
    const product = { ...DEMO_PRODUCTS[0], unitPrice: 0 };
    const result = await cart.add(product, 1);
    expect(result.ok).toBeFalse();
  });

  it('places order and clears cart', async () => {
    const product = DEMO_PRODUCTS[0];
    await cart.add(product, 2);
    const before = data.getSales().length;
    const sales = await cart.placeOrder({
      customerName: 'Shop Customer',
      customerPhone: '0711222333',
      addressLine1: 'Ngong Rd',
      city: 'Nairobi',
      deliveryFee: 300,
      paymentMethod: 'cod',
    });
    expect(sales.length).toBe(1);
    expect(data.getSales().length).toBe(before + 1);
    expect(sales[0].source).toBe('webshop');
    expect(cart.lines().length).toBe(0);
  });

  it('splits delivery fee across merchants', async () => {
    await cart.add(DEMO_PRODUCTS[0], 1);
    await cart.add(DEMO_PRODUCTS[2], 1);
    const sales = await cart.placeOrder({
      customerName: 'Multi',
      customerPhone: '0711000000',
      addressLine1: 'A',
      city: 'Nairobi',
      deliveryFee: 500,
      paymentMethod: 'prepaid',
    });
    expect(sales.length).toBe(2);
    const fees = sales.map((s) => s.deliveryFee);
    expect(fees.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(500);
  });
});
