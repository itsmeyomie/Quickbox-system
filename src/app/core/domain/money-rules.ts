/**
 * Money rules (D-5). Pure functions: no Angular, no database, no clock, no randomness.
 * Every adapter and every service uses these same rules, so they are tested once, here.
 */
import {
  FAILURE_REASON_LABELS,
  FailureReason,
  Merchant,
  RemittanceBatch,
  Sale,
} from '../models';

export const round2 = (n: number): number => Math.round(n * 100) / 100;

/** What the customer still owes on delivery (COD minus anything already paid digitally). */
export function codBalanceDue(sale: Pick<Sale, 'codAmount' | 'codPaidAmount'>): number {
  return Math.max(0, round2(sale.codAmount - (sale.codPaidAmount ?? 0)));
}

/** When the order was delivered (from its history, not from the last edit time). */
export function deliveredAt(sale: Sale): string {
  const entry = [...sale.statusHistory].reverse().find((h) => h.status === 'delivered');
  return entry?.at ?? sale.updatedAt;
}

/**
 * COD actually collected for an order. Uses the driver's recorded collection when present;
 * otherwise digital (M-Pesa) payments; otherwise, for older delivered orders with no collection
 * record (imports, demo data), the expected COD is assumed collected.
 */
export function collectedCodAmount(sale: Sale): number {
  if (sale.codCollectedAmount !== undefined) return sale.codCollectedAmount;
  if ((sale.codPaidAmount ?? 0) > 0) return sale.codPaidAmount ?? 0;
  return sale.status === 'delivered' ? sale.codAmount : 0;
}

export interface DeliveryInput {
  cashCollected: number;
  note?: string;
}

/** Returns the order as it should be after a confirmed delivery, or throws a plain-language error. */
export function applyDelivery(sale: Sale, input: DeliveryInput, now: string, actor: string): Sale {
  if (sale.status !== 'out_for_delivery') {
    throw new Error('Only orders that are out for delivery can be marked delivered');
  }
  const cash = round2(Number(input.cashCollected));
  if (!Number.isFinite(cash) || cash < 0) throw new Error('Cash collected must be zero or more');
  const due = codBalanceDue(sale);
  if (cash > due) {
    throw new Error(`Cash collected (${cash}) is more than the balance due (${due})`);
  }
  const digital = sale.codPaidAmount ?? 0;
  const total = round2(digital + cash);
  const note = input.note?.trim();
  if (total < sale.codAmount && !note) {
    throw new Error('Explain why less than the full amount was collected');
  }
  return {
    ...sale,
    status: 'delivered',
    statusHistory: [
      ...sale.statusHistory,
      { status: 'delivered', at: now, by: actor, note: note || undefined },
    ],
    codCollectedAmount: total,
    collectionMethod:
      total === 0 ? undefined : digital > 0 && cash > 0 ? 'mixed' : digital > 0 ? 'mpesa' : 'cash',
    collectedAt: now,
    collectedBy: actor,
    collectionNote: note || undefined,
    failureReason: undefined,
    failureNote: undefined,
    updatedAt: now,
  };
}

/** Returns the order as it should be after a failed attempt, or throws. A reason is required. */
export function applyFailure(
  sale: Sale,
  reason: FailureReason,
  note: string | undefined,
  now: string,
  actor: string
): Sale {
  if (sale.status !== 'out_for_delivery') {
    throw new Error('Only orders that are out for delivery can be marked failed');
  }
  const cleanNote = note?.trim();
  if (reason === 'other' && !cleanNote) throw new Error('Describe what happened');
  const label = FAILURE_REASON_LABELS[reason];
  return {
    ...sale,
    status: 'failed',
    statusHistory: [
      ...sale.statusHistory,
      { status: 'failed', at: now, by: actor, note: cleanNote ? `${label}: ${cleanNote}` : label },
    ],
    failureReason: reason,
    failureNote: cleanNote || undefined,
    updatedAt: now,
  };
}

/** Delivered orders of one merchant in a period that are not already in an active batch. */
export function remittableSales(
  sales: Sale[],
  merchantId: string,
  periodStart: string,
  periodEnd: string
): Sale[] {
  return sales.filter((s) => {
    if (s.merchantId !== merchantId || s.status !== 'delivered') return false;
    if (s.remittanceBatchId) return false;
    const day = deliveredAt(s).slice(0, 10);
    return day >= periodStart && day <= periodEnd;
  });
}

/**
 * Net payable = collected COD − delivery fees − COD handling fee.
 * Negative means the merchant owes the courier.
 */
export function buildRemittance(
  merchant: Merchant,
  sales: Sale[],
  periodStart: string,
  periodEnd: string,
  meta: { id: string; orgId: string; now: string }
): RemittanceBatch {
  const grossCod = sales.reduce((sum, s) => sum + collectedCodAmount(s), 0);
  const deliveryFees = sales.reduce((sum, s) => sum + s.deliveryFee, 0);
  const codFees = grossCod * (merchant.codFeePercent / 100);
  const netPayable = grossCod - deliveryFees - codFees;
  return {
    saleIds: sales.map((s) => s.id),
    id: meta.id,
    orgId: meta.orgId,
    merchantId: merchant.id,
    merchantName: merchant.name,
    periodStart,
    periodEnd,
    orderCount: sales.length,
    grossCod: round2(grossCod),
    deliveryFees: round2(deliveryFees),
    codFees: round2(codFees),
    netPayable: round2(netPayable),
    status: 'draft',
    createdAt: meta.now,
  };
}

/** Throws if any of the given orders already belongs to a different active batch. */
export function assertNotLocked(sales: (Sale | undefined)[], batchId: string): void {
  for (const sale of sales) {
    if (sale?.remittanceBatchId && sale.remittanceBatchId !== batchId) {
      throw new Error(`Order ${sale.orderNumber} is already in remittance ${sale.remittanceBatchId}`);
    }
  }
}

export function applyPaid(batch: RemittanceBatch, reference: string, now: string): RemittanceBatch {
  if (batch.status !== 'draft') throw new Error('Only draft batches can be marked paid');
  const ref = reference.trim();
  if (!ref) throw new Error('Enter the payment reference (M-Pesa code, bank reference, or cheque)');
  return { ...batch, status: 'paid', paidAt: now, paymentReference: ref };
}

export function applyReversal(batch: RemittanceBatch, reason: string, now: string): RemittanceBatch {
  if (batch.status === 'reversed') throw new Error('This batch is already reversed');
  const why = reason.trim();
  if (!why) throw new Error('A reason is required to reverse a batch');
  return { ...batch, status: 'reversed', reversedAt: now, reversalReason: why };
}
