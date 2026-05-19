import { Component } from '@angular/core';
import { PortalShellComponent, NavItem } from './portal-shell.component';

@Component({
  selector: 'qbc-merchant-layout',
  standalone: true,
  imports: [PortalShellComponent],
  template: `
    <qbc-portal-shell title="Merchant" subtitle="Merchant portal" [nav]="nav" />
  `,
})
export class MerchantLayoutComponent {
  readonly nav: NavItem[] = [
    { section: 'Overview', path: '/merchant/dashboard', label: 'Dashboard', icon: 'dashboard' },
    { section: 'Orders', path: '/merchant/orders', label: 'My orders', icon: 'inventory_2' },
    { path: '/merchant/orders/new', label: 'New order', icon: 'add_box' },
    { path: '/merchant/orders/import', label: 'Import / Sheets', icon: 'upload_file' },
    { path: '/merchant/waybills', label: 'Waybills', icon: 'receipt_long' },
  ];
}
