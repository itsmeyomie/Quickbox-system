/** Brand tokens — logo from https://quickboxcourier.co.ke/assets/img/logo/logo.png */
export const BRAND = {
  name: 'QuickBox',
  nameFull: 'QuickBox Courier',
  tagline: 'Fast Delivery Solutions',
  /** Official courier mark (same asset on light and dark surfaces). */
  logoUrl: '/assets/img/logo/logo.png',
  logoUrlOnDark: '/assets/img/logo/logo.png',
  logoIconUrl: '/assets/img/logo/logo.png',
  logoAlt: 'QuickBox Courier logo',
  logoFallback: 'QB',
  email: 'info@quickboxcourier.co.ke',
  website: 'https://quickboxcourier.co.ke',
  /** M-Pesa paybill printed on waybills for COD / prepayment. */
  mpesaPaybill: '880100',
  mpesaAccount: '240706',
} as const;

export type BrandLogoVariant = 'light' | 'dark' | 'icon';

export function brandLogoSrc(variant: BrandLogoVariant = 'light'): string {
  switch (variant) {
    case 'dark':
      return BRAND.logoUrlOnDark;
    case 'icon':
      return BRAND.logoIconUrl;
    default:
      return BRAND.logoUrl;
  }
}
