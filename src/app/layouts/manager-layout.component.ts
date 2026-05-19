import { Component } from '@angular/core';
import { PortalShellComponent } from './portal-shell.component';

@Component({
  selector: 'qbc-manager-layout',
  standalone: true,
  imports: [PortalShellComponent],
  template: `
    <qbc-portal-shell title="Manager" subtitle="Field Manager" [nav]="nav" />
  `,
})
export class ManagerLayoutComponent {
  readonly nav = [{ path: '/manager/orders', label: 'Orders inbox', icon: 'assignment' }];
}
