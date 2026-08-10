# QuickBox Courier — QA & commercial readiness

## Automated checks

| Command | What it validates |
|---------|-------------------|
| `npm run test:ci` | Jasmine unit + integration tests (auth, cart, data, routes, utils) |
| `npm run verify:memory` | Demo seed files and memory DB wiring |
| `npm run verify:system` | Routes, logo asset, feature files, production + functions build |
| `npm run verify:all` | Full gate before demo or handover |

## Manual E2E (sellable demo — ~30 min)

### 1. Staff portals (password: `QuickBox2026!`)

| Portal | Email | After login |
|--------|-------|-------------|
| Admin | `admin@quickbox.test` | Dashboard, orders, dispatch, warehouse, users |
| Merchant | `merchant@quickbox.test` | Orders, waybills, import |
| Driver | `driver@quickbox.test` | Delivery inbox, status updates |
| Manager | `manager@quickbox.test` | Field orders view |

### 2. Customer & shop

1. `/shop/browse` — add products, cart, checkout → thank-you page with order refs.
2. `/login` → Customer → `customer@quickbox.test` — orders list matches phone `+254711111101`.
3. Customer shop under `/customer/shop/*` — same flow while logged in.

### 3. Public tracking

- Open a demo order tracking URL from admin order detail (`/track/{token}`).
- Confirm status timeline and M-Pesa panel (demo mode).

### 4. Warehouse

- Admin → Warehouse → Products: totals by product and stock by bin.

### 5. Brand

- QuickBox courier logo on login, sidebars, shop toolbar, favicon.

## Production vs demo (buyer disclosure)

- **Included now:** Multi-portal ops UI, in-memory demo DB, webshop, customer portal, warehouse catalog, M-Pesa STK hooks (Cloud Functions), i18n scaffolding, exports/print.
- **Before live go-live:** Firebase Auth + Firestore, Daraja production credentials, stock decrement on checkout, SLA/hosting, training, support plan.

## Valuation alignment (~USD 10,000)

Position as **turnkey courier operations platform** (not custom one-off):

- 5 portals + public shop + tracking
- COD/remittance/dispatch/warehouse modules
- Integrations scaffold (Shopify, WooCommerce, webhooks, sheets)
- Deployable Angular + Firebase Functions codebase with tests

Document gaps honestly in proposals; use this checklist in acceptance calls.
