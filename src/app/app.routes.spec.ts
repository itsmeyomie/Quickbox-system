import { routes } from './app.routes';

describe('app routes', () => {
  const flatPaths = (rs: typeof routes, prefix = ''): string[] => {
    const out: string[] = [];
    for (const r of rs) {
      const seg = r.path ?? '';
      const full = seg ? `${prefix}/${seg}`.replace(/\/+/g, '/') : prefix || '/';
      if (r.redirectTo) {
        out.push(`${full} -> ${r.redirectTo}`);
      } else {
        out.push(full);
      }
      if (r.children) out.push(...flatPaths(r.children, full === '/' ? '' : full));
    }
    return out;
  };

  it('includes all customer-facing entry points', () => {
    const paths = flatPaths(routes).join('\n');
    expect(paths).toContain('/login');
    expect(paths).toContain('/shop');
    expect(paths).toContain('/customer');
    expect(paths).toContain('/track/:token');
  });

  it('includes staff portals', () => {
    const paths = flatPaths(routes).join('\n');
    expect(paths).toContain('/admin');
    expect(paths).toContain('/merchant');
    expect(paths).toContain('/driver');
    expect(paths).toContain('/manager');
  });

  it('includes warehouse and integrations', () => {
    const paths = flatPaths(routes).join('\n');
    expect(paths).toContain('warehouse/products');
    expect(paths).toContain('integrations');
  });
});
