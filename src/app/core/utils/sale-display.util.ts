import { LineItem } from '../models';

/** One-line product summary for tables and lists. */
export function saleProductsSummary(lineItems: LineItem[] | undefined | null): string {
  if (!lineItems?.length) return '—';
  return lineItems.map((i) => `${i.name} ×${i.quantity}`).join(', ');
}
