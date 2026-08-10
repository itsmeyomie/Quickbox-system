import { InjectionToken } from '@angular/core';

export interface ShopRoutesConfig {
  browse: string;
  cart: string;
  checkout: string;
  done: string;
  /** After placing an order (customer portal). */
  orders?: string;
}

export const DEFAULT_SHOP_ROUTES: ShopRoutesConfig = {
  browse: '/shop/browse',
  cart: '/shop/cart',
  checkout: '/shop/checkout',
  done: '/shop/done',
};

export const CUSTOMER_SHOP_ROUTES: ShopRoutesConfig = {
  browse: '/customer/shop/browse',
  cart: '/customer/shop/cart',
  checkout: '/customer/shop/checkout',
  done: '/customer/shop/done',
  orders: '/customer/orders',
};

export const SHOP_ROUTES = new InjectionToken<ShopRoutesConfig>('SHOP_ROUTES', {
  factory: () => DEFAULT_SHOP_ROUTES,
});
