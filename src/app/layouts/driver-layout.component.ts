import { Component } from '@angular/core';
import { PortalShellComponent } from './portal-shell.component';

@Component({
  selector: 'qbc-driver-layout',
  standalone: true,
  imports: [PortalShellComponent],
  template: `
    <qbc-portal-shell title="Driver" subtitle="Driver App" [nav]="nav" />
  `,
})
export class DriverLayoutComponent {
  readonly nav = [{ path: '/driver/inbox', label: 'Delivery inbox', icon: 'inbox' }];
}
