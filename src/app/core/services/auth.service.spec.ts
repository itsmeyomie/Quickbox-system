import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { DEMO_PASSWORD } from '../data/demo-data';
import { provideFreshMemoryStack } from '../testing/test-bed-memory';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let auth: AuthService;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), ...provideFreshMemoryStack(), AuthService],
    });
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  it('logs in admin demo user', async () => {
    const ok = await auth.login('admin@quickbox.test', DEMO_PASSWORD, 'admin');
    expect(ok).toBeTrue();
    expect(auth.user()?.portal).toBe('admin');
    expect(localStorage.getItem('qbc_session')).toContain('admin@quickbox.test');
  });

  it('logs in customer demo user', async () => {
    const ok = await auth.login('customer@quickbox.test', DEMO_PASSWORD, 'customer');
    expect(ok).toBeTrue();
    expect(auth.user()?.customerPhone).toBe('+254711111101');
  });

  it('rejects invalid credentials', async () => {
    const ok = await auth.login('admin@quickbox.test', 'bad', 'admin');
    expect(ok).toBeFalse();
    expect(auth.user()).toBeNull();
  });

  it('maps portal home routes', () => {
    expect(auth.getPortalHome('admin')).toBe('/admin/dashboard');
    expect(auth.getPortalHome('merchant')).toBe('/merchant/dashboard');
    expect(auth.getPortalHome('driver')).toBe('/driver/inbox');
    expect(auth.getPortalHome('customer')).toBe('/customer/orders');
  });

  it('logout clears session', async () => {
    await auth.login('driver@quickbox.test', DEMO_PASSWORD, 'driver');
    const navSpy = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    auth.logout();
    expect(auth.user()).toBeNull();
    expect(localStorage.getItem('qbc_session')).toBeNull();
    expect(navSpy).toHaveBeenCalled();
  });
});
