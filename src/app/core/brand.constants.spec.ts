import { BRAND, brandLogoSrc } from './brand.constants';

describe('brand.constants', () => {
  it('uses official QuickBox logo asset', () => {
    expect(BRAND.logoUrl).toBe('/assets/img/logo/logo.png');
    expect(brandLogoSrc('icon')).toContain('logo.png');
  });

  it('points to quickboxcourier.co.ke', () => {
    expect(BRAND.website).toBe('https://quickboxcourier.co.ke');
  });

  it('includes M-Pesa paybill details for waybills', () => {
    expect(BRAND.mpesaPaybill).toBe('880100');
    expect(BRAND.mpesaAccount).toBe('240706');
  });
});
