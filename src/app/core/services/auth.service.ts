import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DEMO_PASSWORD, DEMO_USERS } from '../data/demo-data';
import { Portal, UserProfile } from '../models';
import { DataService } from './data.service';
import { environment } from '../../../environments/environment';

const SESSION_KEY = 'qbc_session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly data = inject(DataService);
  readonly user = signal<UserProfile | null>(null);
  readonly loading = signal(true);

  constructor(private readonly router: Router) {
    this.restoreSession();
  }

  private restoreSession(): void {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (raw) {
        this.user.set(JSON.parse(raw) as UserProfile);
      }
    } finally {
      this.loading.set(false);
    }
  }

  async login(email: string, password: string, portal: Portal): Promise<boolean> {
    if (environment.useDemoMode) {
      const dynamic = this.data.authenticatePortalUser(email, password, portal);
      if (dynamic) {
        this.setSession(dynamic);
        return true;
      }
      const profile = DEMO_USERS.find(
        (u) => u.email.toLowerCase() === email.toLowerCase() && u.portal === portal
      );
      if (!profile || password !== DEMO_PASSWORD) {
        return false;
      }
      this.setSession(profile);
      return true;
    }
    // Firebase Auth integration point — configure environment.useDemoMode = false
    return false;
  }

  private setSession(profile: UserProfile): void {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(profile));
    this.user.set(profile);
  }

  logout(): void {
    sessionStorage.removeItem(SESSION_KEY);
    this.user.set(null);
    void this.router.navigate(['/login']);
  }

  getPortalHome(portal: Portal): string {
    switch (portal) {
      case 'admin':
        return '/admin/dashboard';
      case 'merchant':
        return '/merchant/dashboard';
      case 'driver':
        return '/driver/inbox';
      case 'manager':
        return '/manager/orders';
    }
  }

  redirectAfterLogin(): void {
    const u = this.user();
    if (u) {
      void this.router.navigateByUrl(this.getPortalHome(u.portal));
    }
  }
}
