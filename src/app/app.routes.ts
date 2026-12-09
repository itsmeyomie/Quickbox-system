import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { customerShopChildRoutes, customerShopProviders } from './core/shop/customer-shop.routes';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'shop',
    loadComponent: () => import('./layouts/shop-layout.component').then((m) => m.ShopLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'browse' },
      {
        path: 'browse',
        loadComponent: () => import('./features/shop/shop-browse.component').then((m) => m.ShopBrowseComponent),
      },
      {
        path: 'cart',
        loadComponent: () => import('./features/shop/shop-cart.component').then((m) => m.ShopCartComponent),
      },
      {
        path: 'checkout',
        loadComponent: () =>
          import('./features/shop/shop-checkout.component').then((m) => m.ShopCheckoutComponent),
      },
      {
        path: 'done',
        loadComponent: () => import('./features/shop/shop-done.component').then((m) => m.ShopDoneComponent),
      },
    ],
  },
  {
    path: 'customer',
    canActivate: [authGuard('customer')],
    loadComponent: () => import('./layouts/customer-layout.component').then((m) => m.CustomerLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'orders' },
      {
        path: 'shop',
        providers: customerShopProviders,
        children: customerShopChildRoutes,
      },
      {
        path: 'orders',
        loadComponent: () =>
          import('./features/customer/customer-orders.component').then((m) => m.CustomerOrdersComponent),
      },
      {
        path: 'orders/:id',
        loadComponent: () =>
          import('./features/customer/customer-order-detail.component').then((m) => m.CustomerOrderDetailComponent),
      },
    ],
  },
  {
    path: 'track/:token',
    loadComponent: () =>
      import('./features/tracking/tracking-page.component').then((m) => m.TrackingPageComponent),
  },
  {
    path: 'admin/print',
    canActivate: [authGuard('admin')],
    children: [
      {
        path: 'waybills',
        loadComponent: () =>
          import('./features/print/waybill-print.component').then((m) => m.WaybillPrintComponent),
      },
      {
        path: 'dispatch/:dispatchId',
        loadComponent: () =>
          import('./features/print/dispatch-list-print.component').then(
            (m) => m.DispatchListPrintComponent
          ),
      },
    ],
  },
  {
    path: 'admin',
    canActivate: [authGuard('admin')],
    loadComponent: () => import('./layouts/admin-layout.component').then((m) => m.AdminLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/admin/dashboard/admin-dashboard.component').then((m) => m.AdminDashboardComponent),
      },
      {
        path: 'orders',
        loadComponent: () =>
          import('./features/admin/orders/orders-list.component').then((m) => m.OrdersListComponent),
      },
      {
        path: 'orders/new',
        loadComponent: () =>
          import('./features/admin/orders/order-form.component').then((m) => m.OrderFormComponent),
      },
      {
        path: 'orders/:id',
        loadComponent: () =>
          import('./features/admin/orders/order-detail.component').then((m) => m.OrderDetailComponent),
      },
      {
        path: 'waybills',
        loadComponent: () =>
          import('./features/admin/waybills/waybills-page.component').then((m) => m.WaybillsPageComponent),
      },
      {
        path: 'dispatch-manager',
        loadComponent: () =>
          import('./features/admin/dispatch-manager/dispatch-manager-page.component').then(
            (m) => m.DispatchManagerPageComponent
          ),
      },
      {
        path: 'dispatch',
        pathMatch: 'full',
        loadComponent: () =>
          import('./features/admin/dispatch/dispatch-list.component').then((m) => m.DispatchListComponent),
      },
      {
        path: 'dispatch/create',
        loadComponent: () =>
          import('./features/admin/dispatch/dispatch-create.component').then((m) => m.DispatchCreateComponent),
      },
      {
        path: 'dispatch/:id',
        loadComponent: () =>
          import('./features/admin/dispatch/dispatch-detail.component').then((m) => m.DispatchDetailComponent),
      },
      {
        path: 'merchants/:id',
        loadComponent: () =>
          import('./features/admin/merchants/merchant-detail.component').then((m) => m.MerchantDetailComponent),
      },
      {
        path: 'merchants',
        loadComponent: () =>
          import('./features/admin/merchants/merchants-page.component').then((m) => m.MerchantsPageComponent),
      },
      {
        path: 'drivers/:id',
        loadComponent: () =>
          import('./features/admin/drivers/driver-detail.component').then((m) => m.DriverDetailComponent),
      },
      {
        path: 'drivers',
        loadComponent: () =>
          import('./features/admin/drivers/drivers-page.component').then((m) => m.DriversPageComponent),
      },
      {
        path: 'accounting',
        loadComponent: () =>
          import('./features/admin/accounting/accounting-page.component').then((m) => m.AccountingPageComponent),
      },
      {
        path: 'remittances',
        loadComponent: () =>
          import('./features/admin/remittances/remittances-page.component').then((m) => m.RemittancesPageComponent),
      },
      {
        path: 'returns',
        loadComponent: () =>
          import('./features/admin/returns/returns-page.component').then((m) => m.ReturnsPageComponent),
      },
      {
        path: 'audit',
        loadComponent: () =>
          import('./features/admin/audit/audit-page.component').then((m) => m.AuditPageComponent),
      },
      {
        path: 'call-center',
        loadComponent: () =>
          import('./features/admin/call-center/call-center-page.component').then((m) => m.CallCenterPageComponent),
      },
      {
        path: 'reports',
        loadComponent: () =>
          import('./features/admin/reports/reports-page.component').then((m) => m.ReportsPageComponent),
      },
      {
        path: 'users',
        loadComponent: () =>
          import('./features/admin/users/users-page.component').then((m) => m.UsersPageComponent),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/admin/settings/settings-page.component').then((m) => m.SettingsPageComponent),
      },
      {
        path: 'warehouse',
        loadComponent: () =>
          import('./features/admin/warehouse/warehouse-hub.component').then((m) => m.WarehouseHubComponent),
      },
      {
        path: 'warehouse/warehouses',
        loadComponent: () =>
          import('./features/admin/warehouse/warehouses-list.component').then((m) => m.WarehousesListComponent),
      },
      {
        path: 'warehouse/warehouses/:id',
        loadComponent: () =>
          import('./features/admin/warehouse/warehouse-detail.component').then((m) => m.WarehouseDetailComponent),
      },
      {
        path: 'warehouse/products',
        loadComponent: () =>
          import('./features/admin/warehouse/products-page.component').then((m) => m.ProductsPageComponent),
      },
      {
        path: 'warehouse/stock-movements',
        loadComponent: () =>
          import('./features/admin/warehouse/stock-movements-page.component').then(
            (m) => m.StockMovementsPageComponent
          ),
      },
      {
        path: 'warehouse/pick-list',
        loadComponent: () =>
          import('./features/admin/warehouse/pick-list-page.component').then((m) => m.PickListPageComponent),
      },
      {
        path: 'warehouse/stock-count',
        loadComponent: () =>
          import('./features/admin/warehouse/stock-count-page.component').then((m) => m.StockCountPageComponent),
      },
      {
        path: 'warehouse/receive-logs',
        loadComponent: () =>
          import('./features/admin/warehouse/receive-logs-page.component').then((m) => m.ReceiveLogsPageComponent),
      },
      {
        path: 'integrations',
        loadComponent: () =>
          import('./features/admin/integrations/integrations-hub.component').then((m) => m.IntegrationsHubComponent),
      },
      {
        path: 'integrations/shopify',
        loadComponent: () =>
          import('./features/admin/integrations/shopify-page.component').then((m) => m.ShopifyPageComponent),
      },
      {
        path: 'integrations/woocommerce',
        loadComponent: () =>
          import('./features/admin/integrations/woocommerce-page.component').then((m) => m.WoocommercePageComponent),
      },
      {
        path: 'integrations/webhooks',
        loadComponent: () =>
          import('./features/admin/integrations/webhooks-page.component').then((m) => m.WebhooksPageComponent),
      },
    ],
  },
  {
    path: 'merchant/print',
    canActivate: [authGuard('merchant')],
    children: [
      {
        path: 'waybills',
        loadComponent: () =>
          import('./features/print/waybill-print.component').then((m) => m.WaybillPrintComponent),
      },
    ],
  },
  {
    path: 'merchant',
    canActivate: [authGuard('merchant')],
    loadComponent: () =>
      import('./layouts/merchant-layout.component').then((m) => m.MerchantLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/merchant/merchant-dashboard.component').then((m) => m.MerchantDashboardComponent),
      },
      {
        path: 'orders',
        loadComponent: () =>
          import('./features/merchant/merchant-orders.component').then((m) => m.MerchantOrdersComponent),
      },
      {
        path: 'orders/new',
        loadComponent: () =>
          import('./features/merchant/merchant-order-create.component').then((m) => m.MerchantOrderCreateComponent),
      },
      {
        path: 'orders/import',
        loadComponent: () =>
          import('./features/merchant/merchant-orders-import.component').then(
            (m) => m.MerchantOrdersImportComponent
          ),
      },
      {
        path: 'waybills',
        loadComponent: () =>
          import('./features/merchant/merchant-waybills.component').then((m) => m.MerchantWaybillsComponent),
      },
    ],
  },
  {
    path: 'driver',
    canActivate: [authGuard('driver')],
    loadComponent: () => import('./layouts/driver-layout.component').then((m) => m.DriverLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inbox' },
      {
        path: 'inbox',
        loadComponent: () =>
          import('./features/driver/driver-inbox.component').then((m) => m.DriverInboxComponent),
      },
    ],
  },
  {
    path: 'manager',
    canActivate: [authGuard('manager')],
    loadComponent: () => import('./layouts/manager-layout.component').then((m) => m.ManagerLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'orders' },
      {
        path: 'orders',
        loadComponent: () =>
          import('./features/manager/manager-orders.component').then((m) => m.ManagerOrdersComponent),
      },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
