/**
 * Warehouse stock rules. Pure functions: pass the current stock rows in, get the changed rows
 * and the movements to log back. Nothing here reads a database or the clock, so every rule is
 * tested exactly and can run on a server later.
 *
 * Vocabulary: `quantity` is what physically sits in a bin; `reserved` is the part of it already
 * promised to confirmed orders; available = quantity - reserved.
 */
import { BinInventory, Product, StockAllocation, StockMovementType } from '../models';

export interface MovementDraft {
  productId: string;
  binId: string;
  type: StockMovementType;
  /** Always positive, except adjustments, which are signed (+ found, - lost). */
  quantity: number;
  note?: string;
  reference?: string;
}

export interface StockChange {
  /** Full new versions of the rows that changed (new rows included). */
  rows: BinInventory[];
  movements: MovementDraft[];
}

type IdFactory = () => string;
const positive = (n: number, what = 'Quantity'): void => {
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${what} must be a whole number above zero`);
};
const findRow = (inv: BinInventory[], productId: string, binId: string): BinInventory | undefined =>
  inv.find((r) => r.productId === productId && r.binId === binId);

export const availableIn = (r: Pick<BinInventory, 'quantity' | 'reserved'>): number => Math.max(0, r.quantity - r.reserved);

export function totalOnHand(inv: BinInventory[], productId: string): number {
  return inv.filter((r) => r.productId === productId).reduce((n, r) => n + r.quantity, 0);
}
export function totalAvailable(inv: BinInventory[], productId: string): number {
  return inv.filter((r) => r.productId === productId).reduce((n, r) => n + availableIn(r), 0);
}

/** Goods arriving into a bin. */
export function receive(inv: BinInventory[], productId: string, binId: string, qty: number, newId: IdFactory, reference?: string): StockChange {
  positive(qty);
  const row = findRow(inv, productId, binId);
  const next: BinInventory = row ? { ...row, quantity: row.quantity + qty } : { id: newId(), binId, productId, quantity: qty, reserved: 0 };
  return { rows: [next], movements: [{ productId, binId, type: 'in', quantity: qty, reference, note: 'Received' }] };
}

/** Sets the real count in a bin (damage, loss, found stock). A reason is required. */
export function adjust(inv: BinInventory[], productId: string, binId: string, newQty: number, reason: string, newId: IdFactory): StockChange {
  if (!Number.isInteger(newQty) || newQty < 0) throw new Error('Count must be zero or a whole number');
  if (reason.trim().length < 3) throw new Error('Give a reason for the adjustment');
  const row = findRow(inv, productId, binId);
  const before = row?.quantity ?? 0;
  if (newQty === before) throw new Error('That is already the quantity in this bin');
  if (row && newQty < row.reserved) {
    throw new Error(`${row.reserved} are reserved for orders. Count cannot go below that until those orders ship or are cancelled.`);
  }
  const next: BinInventory = row ? { ...row, quantity: newQty } : { id: newId(), binId, productId, quantity: newQty, reserved: 0 };
  return { rows: [next], movements: [{ productId, binId, type: 'adjust', quantity: newQty - before, note: reason.trim() }] };
}

/** Moves free (unreserved) stock between bins, in the same warehouse or another. */
export function transfer(inv: BinInventory[], productId: string, fromBin: string, toBin: string, qty: number, newId: IdFactory, note?: string): StockChange {
  positive(qty);
  if (fromBin === toBin) throw new Error('Choose a different destination bin');
  const from = findRow(inv, productId, fromBin);
  if (!from || availableIn(from) < qty) {
    throw new Error(`Only ${from ? availableIn(from) : 0} available to move from that bin (reserved stock cannot be moved)`);
  }
  const to = findRow(inv, productId, toBin);
  const toNext: BinInventory = to ? { ...to, quantity: to.quantity + qty } : { id: newId(), binId: toBin, productId, quantity: qty, reserved: 0 };
  return {
    rows: [{ ...from, quantity: from.quantity - qty }, toNext],
    movements: [
      { productId, binId: fromBin, type: 'transfer', quantity: -qty, note: note ?? `Moved out to bin ${toBin}` },
      { productId, binId: toBin, type: 'transfer', quantity: qty, note: note ?? `Moved in from bin ${fromBin}` },
    ],
  };
}

/** Decides which bins an order's stock comes from: fullest available bin first. Throws if short. */
export function planReserve(inv: BinInventory[], productId: string, qty: number): StockAllocation[] {
  positive(qty);
  const rows = inv.filter((r) => r.productId === productId && availableIn(r) > 0).sort((a, b) => availableIn(b) - availableIn(a));
  let need = qty;
  const out: StockAllocation[] = [];
  for (const r of rows) {
    if (need <= 0) break;
    const take = Math.min(need, availableIn(r));
    out.push({ productId, binId: r.binId, quantity: take });
    need -= take;
  }
  if (need > 0) throw new Error(`Not enough stock: ${qty - need} available, ${qty} needed`);
  return out;
}

function applyAllocations(inv: BinInventory[], allocs: StockAllocation[], dQty: (a: StockAllocation) => number, dRes: (a: StockAllocation) => number): BinInventory[] {
  return allocs.map((a) => {
    const row = findRow(inv, a.productId, a.binId);
    if (!row) throw new Error('Stock record for this order has been removed');
    return { ...row, quantity: Math.max(0, row.quantity + dQty(a)), reserved: Math.max(0, row.reserved + dRes(a)) };
  });
}

export const reserve = (inv: BinInventory[], allocs: StockAllocation[]): StockChange => ({
  rows: applyAllocations(inv, allocs, () => 0, (a) => a.quantity),
  movements: [],
});

export const release = (inv: BinInventory[], allocs: StockAllocation[]): StockChange => ({
  rows: applyAllocations(inv, allocs, () => 0, (a) => -a.quantity),
  movements: [],
});

/** Goods leave the warehouse for an order: reserved and on-hand both drop. */
export const deduct = (inv: BinInventory[], allocs: StockAllocation[], reference: string): StockChange => ({
  rows: applyAllocations(inv, allocs, (a) => -a.quantity, (a) => -a.quantity),
  movements: allocs.map((a) => ({ productId: a.productId, binId: a.binId, type: 'out' as const, quantity: a.quantity, reference, note: 'Dispatched' })),
});

/** A returned parcel goes back to the bin it came from. */
export const restock = (inv: BinInventory[], allocs: StockAllocation[], reference: string): StockChange => ({
  rows: applyAllocations(inv, allocs, (a) => a.quantity, () => 0),
  movements: allocs.map((a) => ({ productId: a.productId, binId: a.binId, type: 'in' as const, quantity: a.quantity, reference, note: 'Returned parcel restocked' })),
});

export interface CountLine {
  productId: string;
  binId: string;
  counted: number;
}
export interface CountVariance extends CountLine {
  system: number;
  difference: number;
}

/** Compares a physical count with the system. Only differences are returned. */
export function countVariance(inv: BinInventory[], lines: CountLine[]): CountVariance[] {
  return lines
    .map((l) => {
      const system = findRow(inv, l.productId, l.binId)?.quantity ?? 0;
      return { ...l, system, difference: l.counted - system };
    })
    .filter((v) => v.difference !== 0);
}

export interface LowStockItem {
  productId: string;
  name: string;
  sku: string;
  onHand: number;
  available: number;
  reorderLevel: number;
}

export function lowStock(products: Product[], inv: BinInventory[]): LowStockItem[] {
  return products
    .filter((p) => p.active && typeof p.reorderLevel === 'number' && p.reorderLevel > 0)
    .map((p) => ({ productId: p.id, name: p.name, sku: p.sku, onHand: totalOnHand(inv, p.id), available: totalAvailable(inv, p.id), reorderLevel: p.reorderLevel! }))
    .filter((x) => x.available <= x.reorderLevel)
    .sort((a, b) => a.available - b.available);
}

export interface ProductInput {
  sku: string;
  name: string;
  unitPrice?: number;
  reorderLevel?: number;
  merchantId?: string;
}

/** Cleans and checks product details. `others` is every other product (for the SKU uniqueness check). */
export function validateProduct(input: ProductInput, others: Product[]): ProductInput {
  const sku = input.sku.trim().toUpperCase();
  const name = input.name.trim();
  if (!sku) throw new Error('SKU is required');
  if (name.length < 2) throw new Error('Product name is required');
  if (others.some((p) => p.sku.toUpperCase() === sku && (!input.merchantId || !p.merchantId || p.merchantId === input.merchantId))) {
    throw new Error(`SKU ${sku} is already used`);
  }
  if (input.unitPrice !== undefined && (!(input.unitPrice >= 0))) throw new Error('Price cannot be negative');
  if (input.reorderLevel !== undefined && (!Number.isInteger(input.reorderLevel) || input.reorderLevel < 0)) {
    throw new Error('Reorder level must be zero or a whole number');
  }
  return { ...input, sku, name };
}

/** Returns why a product cannot be deleted, or null if it can. Products with stock history can only be deactivated. */
export function productDeleteBlocker(inv: BinInventory[], productId: string, usedByOrders: boolean): string | null {
  if (inv.some((r) => r.productId === productId && (r.quantity > 0 || r.reserved > 0))) return 'It still has stock in the warehouse. Adjust the stock to zero first.';
  if (usedByOrders) return 'Orders use this product. Deactivate it instead so history stays intact.';
  return null;
}
