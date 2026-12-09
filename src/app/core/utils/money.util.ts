import { Sale } from '../models';

/** What the customer still owes on delivery (COD minus anything already paid digitally). */
export function codBalanceDue(sale: Pick<Sale, 'codAmount' | 'codPaidAmount'>): number {
  const paid = sale.codPaidAmount ?? 0;
  return Math.max(0, Math.round((sale.codAmount - paid) * 100) / 100);
}
