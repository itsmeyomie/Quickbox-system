import { portalLabel, roleLabel, userMenuLinks } from './role-label.util';

describe('role-label.util', () => {
  it('labels roles and portals', () => {
    expect(roleLabel('super_admin')).toBe('Super admin');
    expect(portalLabel('customer')).toBe('Customer');
  });

  it('returns portal menu links', () => {
    expect(userMenuLinks('admin').some((l) => l.route === '/admin/settings')).toBeTrue();
    expect(userMenuLinks('customer').some((l) => l.route.includes('/shop/browse'))).toBeTrue();
  });
});
