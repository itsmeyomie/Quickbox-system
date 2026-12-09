import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DEMO_PASSWORD, DEMO_USERS } from '../data/demo-data';
import { Portal, UserProfile } from '../models';
import { AsyncDataService } from './async-data.service';
import { environment } from '../../../environments/environment';

const SESSION_KEY = 'qbc_session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly data = inject(AsyncDataService).api;
  readonly user = signal<UserProfile | null>(null);
  readonly loading = signal(true);

  constructor(private readonly router: Router) {
    this.restoreSession();
    // Status and money changes in DataService record who made them.
    void this.data.setActorProvider(() => this.user()?.displayName ?? 'system');
  }

  private restoreSession(): void {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY) ?? localStorage.getItem(SESSION_KEY);
      if (raw) {
        this.user.set(JSON.parse(raw) as UserProfile);
      }
    } finally {
      this.loading.set(false);
    }
  }

  /** Demo auth when `useDemoMode` or in-memory backend (no Firebase Auth wired yet). */
  private useDemoAuth(): boolean {
    return environment.useDemoMode || environment.dataBackend === 'memory';
  }

  async login(email: string, password: string, portal: Portal): Promise<boolean> {
    if (this.useDemoAuth()) {
      const dynamic = await this.data.authenticatePortalUser(email, password, portal);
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
    const raw = JSON.stringify(profile);
    sessionStorage.setItem(SESSION_KEY, raw);
    localStorage.setItem(SESSION_KEY, raw);
    this.user.set(profile);
  }

  logout(): void {
    const portal = this.user()?.portal;
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
    this.user.set(null);
    void this.router.navigate(['/login'], {
      queryParams: portal ? { portal } : {},
    });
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
      case 'customer':
        return '/customer/orders';
    }
  }

  redirectAfterLogin(): void {
    const u = this.user();
    if (u) {
      void this.router.navigateByUrl(this.getPortalHome(u.portal));
    }
  }
}
