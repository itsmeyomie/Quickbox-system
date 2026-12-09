import { computed, inject, Injectable, signal } from '@angular/core';
import { Product, LineItem, Sale } from '../models';
import { AsyncDataService } from './async-data.service';

const STORAGE_KEY = 'qbc_shop_cart_v1';

export interface ShopCartLine {
  productId: string;
  sku: string;
  name: string;
  unitPrice: number;
  merchantId: string;
  merchantName?: string;
  quantity: number;
}

export interface ShopCheckoutInput {
  customerName: string;
  customerPhone: string;
  addressLine1: string;
  city: string;
  zone?: string;
  deliveryFee: number;
  paymentMethod: 'cod' | 'prepaid';
  scheduledDate?: string;
}

@Injectable({ providedIn: 'root' })
export class ShopCartService {
  private readonly data = inject(AsyncDataService).api;
  readonly lines = signal<ShopCartLine[]>([]);

  constructor() {
    this.restore();
  }

  readonly totalQuantity = computed(() =>
    this.lines().reduce((sum, line) => sum + line.quantity, 0)
  );

  readonly subtotal = computed(() =>
    this.lines().reduce((sum, line) => sum + line.quantity * line.unitPrice, 0)
  );

  /** Last known availability per product; refreshed by `loadAvailability` and before every change. */
  private readonly availability = signal<Record<string, number>>({});

  availableForProduct(productId: string): number {
    return this.availability()[productId] ?? 0;
  }

  async fetchAvailable(productId: string): Promise<number> {
    const avail = Math.max(
      0,
      (await this.data.getTotalStockByProduct(productId)) -
        (await this.data.getTotalReservedByProduct(productId))
    );
    this.availability.update((m) => ({ ...m, [productId]: avail }));
    return avail;
  }

  async loadAvailability(): Promise<void> {
    for (const l of this.lines()) await this.fetchAvailable(l.productId);
  }

  quantityInCart(productId: string): number {
    return this.lines().find((l) => l.productId === productId)?.quantity ?? 0;
  }

  async add(product: Product, qty: number): Promise<{ ok: boolean; message?: string }> {
    if (qty < 1) return { ok: false, message: 'Invalid quantity' };
    const merchantId =
      product.merchantId?.trim() || (await this.data.getMerchants()).find((m) => m.active)?.id;
    if (!merchantId) return { ok: false, message: 'Product is not linked to a merchant' };

    const unitPrice = product.unitPrice ?? 0;
    if (unitPrice <= 0) return { ok: false, message: 'This product is not listed for sale online' };

    const avail = await this.fetchAvailable(product.id);
    const current = this.quantityInCart(product.id);
    if (current + qty > avail) {
      return { ok: false, message: avail <= 0 ? 'Out of stock' : `Only ${avail} available` };
    }

    const next = [...this.lines()];
    const idx = next.findIndex((l) => l.productId === product.id);
    if (idx >= 0) {
      next[idx] = { ...next[idx], quantity: next[idx].quantity + qty };
    } else {
      next.push({
        productId: product.id,
        sku: product.sku,
        name: product.name,
        unitPrice,
        merchantId,
        merchantName: product.merchantName,
        quantity: qty,
      });
    }
    this.lines.set(next);
    this.persist();
    return { ok: true };
  }

  async setQuantity(
    productId: string,
    quantity: number
  ): Promise<{ ok: boolean; message?: string }> {
    if (quantity < 1) {
      this.remove(productId);
      return { ok: true };
    }
    const avail = await this.fetchAvailable(productId);
    if (quantity > avail) return { ok: false, message: `Only ${avail} available` };
    const next = this.lines().map((l) => (l.productId === productId ? { ...l, quantity } : l));
    this.lines.set(next);
    this.persist();
    return { ok: true };
  }

  remove(productId: string): void {
    this.lines.set(this.lines().filter((l) => l.productId !== productId));
    this.persist();
  }

  clear(): void {
    this.lines.set([]);
    this.persist();
  }

  /** Creates one sale per merchant in the cart; splits delivery fee evenly (rounded up). Clears cart on success. */
  async placeOrder(input: ShopCheckoutInput): Promise<Sale[]> {
    const lines = this.lines();
    if (!lines.length) {
      throw new Error('Your cart is empty');
    }
    const groups = new Map<string, ShopCartLine[]>();
    for (const line of lines) {
      const list = groups.get(line.merchantId) ?? [];
      list.push(line);
      groups.set(line.merchantId, list);
    }
    const n = groups.size;
    const feeEach = n > 0 ? Math.max(0, Math.ceil(input.deliveryFee / n)) : 0;
    const sales: Sale[] = [];
    for (const [, items] of groups) {
      const merchantId = items[0].merchantId;
      const lineItems: LineItem[] = items.map((i) => ({
        sku: i.sku,
        name: i.name,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      }));
      const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
      const codAmount = input.paymentMethod === 'cod' ? subtotal : 0;
      sales.push(
        await this.data.createSale({
          merchantId,
          customerName: input.customerName.trim(),
          customerPhone: input.customerPhone.trim(),
          deliveryAddress: {
            line1: input.addressLine1.trim(),
            city: input.city.trim(),
            zone: input.zone?.trim() || undefined,
          },
          lineItems,
          codAmount,
          deliveryFee: feeEach,
          paymentMethod: input.paymentMethod,
          scheduledDate: input.scheduledDate,
          source: 'webshop',
          notes: 'Online shop checkout',
          status: 'pending',
        })
      );
    }
    this.clear();
    return sales;
  }

  private persist(): void {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(this.lines()));
  }

  private restore(): void {
    if (typeof sessionStorage === 'undefined') return;
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as ShopCartLine[];
      if (!Array.isArray(parsed)) return;
      this.lines.set(
        parsed.filter(
          (l) =>
            l &&
            typeof l.productId === 'string' &&
            typeof l.quantity === 'number' &&
            typeof l.unitPrice === 'number' &&
            typeof l.merchantId === 'string'
        )
      );
    } catch {
      this.lines.set([]);
    }
  }
}
