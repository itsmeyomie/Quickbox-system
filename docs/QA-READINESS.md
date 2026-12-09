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

## Baseline — 9 December 2026 (Phase 0, task T0-1)

Recorded before any change from [QBC-OPERATIONS-AND-DELIVERY-PLAN.md](QBC-OPERATIONS-AND-DELIVERY-PLAN.md).

| Check | Result |
|-------|--------|
| `npm run test:ci` (Chrome Headless) | 42 of 42 passed |
| `npm run verify:memory` | Passed |
| `npm run verify:system` (routes, logo, features, production build, functions build) | Passed |
| `npm run test:functions` (functions build + sheet-status map) | Passed |
| Development build (`ng build --configuration development`) | Passed |

Findings from the baseline:
- Only 12 spec files existed and none covered money (COD balance, remittance, STK payment recording, accounting).
- This document already lists "stock decrement on checkout" as missing before go-live, so warehouse stock is **not** linked to orders (plan task T2-9 confirmed, no longer [VERIFY]).
- Not yet checked: behaviour in a browser, reports page, Google Sheets sync against a real sheet.

## Money and workflow tests — 9 December 2026 (Phase 0, task T0-2)

New file: `src/app/core/services/data.service.money.spec.ts`.

| Check | Result |
|-------|--------|
| `npm run test:ci` | 70 passed, 4 pending (skipped on purpose), 0 failed |

Covers: COD balance, M-Pesa payment recording, remittance preview (totals, merchant and period filtering, fee percentage), status workflow rules, accounting summary, and order totals.

The 4 pending specs document known defects and will be switched on by the fix tasks:

| Pending spec | Defect | Fix task |
|--------------|--------|----------|
| Orders in a saved batch cannot be in a second batch | F-02 | T1-3 |
| Income and remittance use collected, not expected, COD | F-03 | T1-2 |
| Status history records the real user | F-09 | T1-8 |
| Tracking tokens are not derived from the order id | F-15 | T3-7 |

One current-behaviour test records that net payable is **gross COD minus COD fee only** (delivery fees not deducted, F-01). It must change when the owner confirms the remittance formula (T1-1).

## Findings from the real merchant file — 9 December 2026

Source: `docs/GLOBE TROVE X QUICKBOX  - MAY 2026.csv` (285 orders). It contains real customer names and phone numbers; do not publish it.

| ID | Finding | Evidence |
|----|---------|----------|
| F-18 | Dates are read as month/day but the file uses day/month | 50 rows have a first number above 12 (`15/05/2026`), none have a second number above 12 |
| F-19 | Phone `2540729329428` (extra 0 after 254) is kept as `+2540729329428` | `normalizePhone` only checks the `254` prefix |
| F-20 | No unit price column, so item price is 0 and order total equals the delivery fee | `toBulkRow` takes `unitPrice` from a column the file lacks |

The file's columns (client name, phone no., phone no.2, address, city, product name, COD amount, quantity, status, delivery date, special instructions, order id) are all recognised by the header aliases; the three problems above are in how the values are read. Plan task T0-4 fixes them.

## Merchant-import fixes — 9 December 2026 (Phase 0, task T0-4)

| Defect | Fix | Tests |
|--------|-----|-------|
| F-18 dates read month/day | A number above 12 decides which is the day; when both are 12 or below the default is day/month (`AMBIGUOUS_SLASH_DATE_ORDER` in `csv-order-parser.service.ts` and `functions/src/bulk/csv-parser.ts`); impossible dates (31 April) are rejected | `csv-order-parser.service.spec.ts`, `tools/test-functions-csv-parser.mjs` |
| F-19 stray 0 after 254 | `normalizePhone` drops it (app and new `functions/src/bulk/phone.ts`) | `phone.util.spec.ts`, server test |
| F-20 item price 0 | Unit price = COD amount ÷ quantity when the file has no price column (COD orders only) | both test files |
| New | The server import did not normalize phone numbers at all; it now does | server test |

Gate result after the fixes: `npm run verify:all` passes — 83 app tests passed and 4 pending (documented defects F-02, F-03, F-09, F-15), memory check OK, system readiness OK including production and functions builds, server sheet-status and CSV tests OK.

Behaviour change to know about: an ambiguous slash date such as `03/04/2026` is now read as 3 April (it was 4 March). Dates like `15/05/2026` were broken before and are now correct. Plan decision 20 asks the owner to confirm day/month as the default.

Still open: the delivery fee defaults to 200 when a file has none (an assumption until merchant rate cards exist, plan task T1-6).
