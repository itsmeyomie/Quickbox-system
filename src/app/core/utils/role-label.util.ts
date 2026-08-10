import { Portal, UserRole } from '../models';

const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super admin',
  operations_manager: 'Operations manager',
  dispatch_manager: 'Dispatch manager',
  accountant: 'Accountant',
  call_center: 'Call center',
  merchant_admin: 'Merchant admin',
  merchant_staff: 'Merchant staff',
  driver: 'Driver',
  field_manager: 'Field manager',
  customer: 'Customer',
};

const PORTAL_LABELS: Record<Portal, string> = {
  admin: 'Operations',
  merchant: 'Merchant',
  driver: 'Driver',
  manager: 'Field manager',
  customer: 'Customer',
};

export function roleLabel(role: UserRole): string {
  return ROLE_LABELS[role] ?? role;
}

export function portalLabel(portal: Portal): string {
  return PORTAL_LABELS[portal] ?? portal;
}

export interface UserMenuLink {
  label: string;
  icon: string;
  route: string;
}

/** Portal-specific shortcuts shown in the account menu. */
export function userMenuLinks(portal: Portal): UserMenuLink[] {
  switch (portal) {
    case 'admin':
      return [
        { label: 'Dashboard', icon: 'dashboard', route: '/admin/dashboard' },
        { label: 'Orders', icon: 'inventory_2', route: '/admin/orders' },
        { label: 'Settings', icon: 'settings', route: '/admin/settings' },
        { label: 'Users', icon: 'group', route: '/admin/users' },
      ];
    case 'merchant':
      return [
        { label: 'Dashboard', icon: 'dashboard', route: '/merchant/dashboard' },
        { label: 'My orders', icon: 'inventory_2', route: '/merchant/orders' },
        { label: 'New order', icon: 'add_box', route: '/merchant/orders/new' },
        { label: 'Waybills', icon: 'receipt_long', route: '/merchant/waybills' },
      ];
    case 'driver':
      return [{ label: 'Delivery inbox', icon: 'inbox', route: '/driver/inbox' }];
    case 'manager':
      return [{ label: 'Orders', icon: 'list_alt', route: '/manager/orders' }];
    case 'customer':
      return [
        { label: 'Your orders', icon: 'list_alt', route: '/customer/orders' },
        { label: 'Shop', icon: 'storefront', route: '/customer/shop/browse' },
        { label: 'Cart', icon: 'shopping_cart', route: '/customer/shop/cart' },
      ];
  }
}
