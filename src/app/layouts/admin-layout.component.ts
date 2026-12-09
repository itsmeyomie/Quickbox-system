import { Component } from '@angular/core';
import { PortalShellComponent, NavItem } from './portal-shell.component';

@Component({
  selector: 'qbc-admin-layout',
  standalone: true,
  imports: [PortalShellComponent],
  template: `
    <qbc-portal-shell title="Operations" subtitle="Fast Delivery Solutions" [nav]="nav" />
  `,
})
export class AdminLayoutComponent {
  readonly nav: NavItem[] = [
    { section: 'Operations', path: '/admin/dashboard', label: 'Dashboard', icon: 'dashboard' },
    { path: '/admin/orders', label: 'Orders', icon: 'inventory_2' },
    { path: '/admin/waybills', label: 'Waybills', icon: 'receipt_long' },
    { path: '/admin/dispatch', label: 'Dispatches', icon: 'local_shipping' },
    { path: '/admin/dispatch-manager', label: 'Dispatch manager', icon: 'bolt' },
    { path: '/admin/returns', label: 'Returns', icon: 'assignment_return' },
    { section: 'Partners', path: '/admin/merchants', label: 'Vendors', icon: 'store' },
    { path: '/admin/drivers', label: 'Drivers', icon: 'two_wheeler' },
    { section: 'Finance', path: '/admin/accounting', label: 'Accounting', icon: 'account_balance' },
    { path: '/admin/remittances', label: 'Remittances', icon: 'payments' },
    { section: 'Support', path: '/admin/call-center', label: 'Customer care', icon: 'chat' },
    { section: 'Warehouse', path: '/admin/warehouse', label: 'Warehouse', icon: 'warehouse' },
    {
      section: 'Integrations',
      path: '/admin/integrations',
      label: 'Integrations',
      icon: 'hub',
    },
    { section: 'System', path: '/admin/reports', label: 'Reports', icon: 'assessment' },
    { path: '/admin/users', label: 'Users & roles', icon: 'group' },
    { path: '/admin/audit', label: 'Audit log', icon: 'history' },
    { path: '/admin/settings', label: 'Settings', icon: 'settings' },
  ];
}
