import {
  portalForRole,
  roleRequiresCustomerPhone,
  roleRequiresDriver,
  roleRequiresMerchant,
} from './role-portal.util';

describe('role-portal.util', () => {
  it('maps roles to portals', () => {
    expect(portalForRole('super_admin')).toBe('admin');
    expect(portalForRole('merchant_admin')).toBe('merchant');
    expect(portalForRole('driver')).toBe('driver');
    expect(portalForRole('field_manager')).toBe('manager');
    expect(portalForRole('customer')).toBe('customer');
  });

  it('flags required profile fields', () => {
    expect(roleRequiresMerchant('merchant_staff')).toBeTrue();
    expect(roleRequiresDriver('driver')).toBeTrue();
    expect(roleRequiresCustomerPhone('customer')).toBeTrue();
    expect(roleRequiresCustomerPhone('super_admin')).toBeFalse();
  });
});
