/** Mirrors src/app/core/utils/sheet-status-map.ts */
export type SaleStatus =
  | 'pending'
  | 'confirmed'
  | 'picking'
  | 'packed'
  | 'dispatched'
  | 'out_for_delivery'
  | 'delivered'
  | 'failed'
  | 'cancelled'
  | 'returned';

export function mapSheetStatusToSaleStatus(raw: string | undefined): SaleStatus {
  const s = (raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (!s) return 'pending';

  const exact: Record<string, SaleStatus> = {
    pending: 'pending',
    undispatched: 'pending',
    new: 'pending',
    open: 'pending',
    unassigned: 'pending',
    confirmed: 'confirmed',
    processing: 'confirmed',
    accepted: 'confirmed',
    picking: 'picking',
    picked: 'picking',
    pick: 'picking',
    packed: 'packed',
    packing: 'packed',
    dispatched: 'dispatched',
    dispatch: 'dispatched',
    out_for_delivery: 'out_for_delivery',
    ofd: 'out_for_delivery',
    in_transit: 'out_for_delivery',
    transit: 'out_for_delivery',
    shipping: 'out_for_delivery',
    on_the_way: 'out_for_delivery',
    en_route: 'out_for_delivery',
    delivered: 'delivered',
    complete: 'delivered',
    completed: 'delivered',
    success: 'delivered',
    successful: 'delivered',
    cancelled: 'cancelled',
    canceled: 'cancelled',
    cancel: 'cancelled',
    failed: 'failed',
    failure: 'failed',
    undelivered: 'failed',
    not_delivered: 'failed',
    returned: 'returned',
    return: 'returned',
  };

  if (exact[s]) return exact[s];
  if (s.includes('cancel')) return 'cancelled';
  if (s.includes('return')) return 'returned';
  if (s.includes('fail') || s.includes('undeliver')) return 'failed';
  if (s.includes('deliver')) return 'delivered';
  if (s.includes('out') && s.includes('deliver')) return 'out_for_delivery';
  if (s.includes('dispatch') && !s.includes('undispatch')) return 'dispatched';
  if (s.includes('pack')) return 'packed';
  if (s.includes('pick')) return 'picking';
  if (s.includes('confirm')) return 'confirmed';

  return 'pending';
}
