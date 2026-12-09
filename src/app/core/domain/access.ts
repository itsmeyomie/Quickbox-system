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
