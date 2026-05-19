import { Component, inject, Input } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { AuthService } from '../core/services/auth.service';
import { BrandLogoComponent } from '../shared/brand-logo.component';
import { environment } from '../../environments/environment';

export interface NavItem {
  path: string;
  label: string;
  icon: string;
  /** When set, renders a non-clickable section label above this item */
  section?: string;
}

@Component({
  selector: 'qbc-portal-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatIconModule,
    MatButtonModule,
    MatListModule,
    BrandLogoComponent,
  ],
  templateUrl: './portal-shell.component.html',
  styleUrl: './portal-shell.component.scss',
})
export class PortalShellComponent {
  @Input({ required: true }) title!: string;
  @Input({ required: true }) subtitle!: string;
  @Input({ required: true }) nav: NavItem[] = [];

  readonly auth = inject(AuthService);
  readonly memoryBackend = environment.dataBackend === 'memory';
}
