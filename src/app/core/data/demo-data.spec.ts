import {
  computeDashboardStats,
  DEMO_MERCHANTS,
  DEMO_PASSWORD,
  DEMO_SALES,
  DEMO_USERS,
} from './demo-data';
import { DEMO_PRODUCTS } from './demo-warehouse';

describe('demo-data', () => {
  it('seeds all portal demo users', () => {
    const portals = DEMO_USERS.map((u) => u.portal);
    expect(portals).toContain('admin');
    expect(portals).toContain('merchant');
    expect(portals).toContain('driver');
    expect(portals).toContain('manager');
    expect(portals).toContain('customer');
  });

  it('has demo password and sales', () => {
    expect(DEMO_PASSWORD.length).toBeGreaterThan(8);
    expect(DEMO_SALES.length).toBeGreaterThan(0);
    expect(DEMO_MERCHANTS.filter((m) => m.active).length).toBeGreaterThan(0);
  });

  it('lists shop products with prices', () => {
    const priced = DEMO_PRODUCTS.filter((p) => (p.unitPrice ?? 0) > 0);
    expect(priced.length).toBeGreaterThan(0);
  });

  it('computeDashboardStats returns numeric KPIs', () => {
    const stats = computeDashboardStats(DEMO_SALES, [], DEMO_MERCHANTS);
    expect(stats.ordersToday).toBeGreaterThanOrEqual(0);
    expect(stats.activeMerchants).toBeGreaterThan(0);
  });
});
