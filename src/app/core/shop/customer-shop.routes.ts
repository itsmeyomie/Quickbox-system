import { Routes } from '@angular/router';
import { CUSTOMER_SHOP_ROUTES, SHOP_ROUTES } from './shop-routes.token';

/** Providers for all `/customer/shop/*` routes (set on parent in `app.routes.ts`). */
export const customerShopProviders = [{ provide: SHOP_ROUTES, useValue: CUSTOMER_SHOP_ROUTES }];

/** Child routes for `/customer/shop/*` (customer portal catalog + cart). */
export const customerShopChildRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'browse' },
  {
    path: 'browse',
    loadComponent: () => import('../../features/shop/shop-browse.component').then((m) => m.ShopBrowseComponent),
  },
  {
    path: 'cart',
    loadComponent: () => import('../../features/shop/shop-cart.component').then((m) => m.ShopCartComponent),
  },
  {
    path: 'checkout',
    loadComponent: () =>
      import('../../features/shop/shop-checkout.component').then((m) => m.ShopCheckoutComponent),
  },
  {
    path: 'done',
    loadComponent: () => import('../../features/shop/shop-done.component').then((m) => m.ShopDoneComponent),
  },
];
