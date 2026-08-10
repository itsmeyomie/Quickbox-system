import { Portal, UserRole } from '../models';

export function portalForRole(role: UserRole): Portal {
  switch (role) {
    case 'merchant_admin':
    case 'merchant_staff':
      return 'merchant';
    case 'driver':
      return 'driver';
    case 'field_manager':
      return 'manager';
    case 'customer':
      return 'customer';
    default:
      return 'admin';
  }
}

export function roleRequiresMerchant(role: UserRole): boolean {
  return role === 'merchant_admin' || role === 'merchant_staff';
}

export function roleRequiresDriver(role: UserRole): boolean {
  return role === 'driver';
}

export function roleRequiresCustomerPhone(role: UserRole): boolean {
  return role === 'customer';
}

export const ADMIN_CREATABLE_ROLES: { value: UserRole; label: string }[] = [
  { value: 'super_admin', label: 'Super admin' },
  { value: 'operations_manager', label: 'Operations manager' },
  { value: 'dispatch_manager', label: 'Dispatch manager' },
  { value: 'accountant', label: 'Accountant' },
  { value: 'call_center', label: 'Call center' },
  { value: 'merchant_admin', label: 'Merchant admin' },
  { value: 'merchant_staff', label: 'Merchant staff' },
  { value: 'driver', label: 'Driver' },
  { value: 'field_manager', label: 'Field manager' },
  { value: 'customer', label: 'Customer (track orders)' },
];
