/**
 * Who may do what (D-5). Pure rules used by the server API for every money action.
 * The browser may hide buttons, but only these rules, run on the server, protect the data.
 */
import { Sale } from '../models';

export type MoneyAction =
  | 'delivery.complete'
  | 'delivery.fail'
  | 'remittance.preview'
  | 'remittance.save'
  | 'remittance.pay'
  | 'remittance.reverse'
  | 'remittance.list';

export interface Actor {
  role: string;
  driverId?: string;
  merchantId?: string;
}

const FINANCE_ROLES = ['super_admin', 'accountant'];
const OPERATIONS_ROLES = ['super_admin', 'operations_manager', 'dispatch_manager', 'field_manager'];

/**
 * - Riders may record the outcome only of orders assigned to them.
 * - Operations staff may record outcomes on any order.
 * - Only finance (super admin, accountant) may build, pay or reverse remittances.
 * - Everyone else (merchants, call centre, customers) has no money actions.
 */
export function can(actor: Actor, action: MoneyAction, sale?: Pick<Sale, 'assignedDriverId'>): boolean {
  switch (action) {
    case 'delivery.complete':
    case 'delivery.fail':
      if (OPERATIONS_ROLES.includes(actor.role)) return true;
      return (
        actor.role === 'driver' &&
        !!actor.driverId &&
        !!sale?.assignedDriverId &&
        sale.assignedDriverId === actor.driverId
      );
    case 'remittance.preview':
    case 'remittance.save':
    case 'remittance.pay':
    case 'remittance.reverse':
    case 'remittance.list':
      return FINANCE_ROLES.includes(actor.role);
  }
}

export type SalesScope =
  | { kind: 'all' }
  | { kind: 'merchant'; merchantId: string }
  | { kind: 'driver'; driverId: string };

const ALL_ORDERS_ROLES = [
  'super_admin',
  'operations_manager',
  'dispatch_manager',
  'accountant',
  'call_center',
  'field_manager',
];

/**
 * Which orders a signed-in user may read through the API.
 * Staff: all of their company's orders. Merchant users: their own merchant's orders.
 * Riders: their assigned orders. Customers and anything unknown: none (null).
 */
export function salesScope(actor: Actor): SalesScope | null {
  if (ALL_ORDERS_ROLES.includes(actor.role)) return { kind: 'all' };
  if ((actor.role === 'merchant_admin' || actor.role === 'merchant_staff') && actor.merchantId) {
    return { kind: 'merchant', merchantId: actor.merchantId };
  }
  if (actor.role === 'driver' && actor.driverId) return { kind: 'driver', driverId: actor.driverId };
  return null;
}

export function saleInScope(
  scope: SalesScope,
  sale: { merchantId?: string; assignedDriverId?: string }
): boolean {
  if (scope.kind === 'all') return true;
  if (scope.kind === 'merchant') return sale.merchantId === scope.merchantId;
  return sale.assignedDriverId === scope.driverId;
}
