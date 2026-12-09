# QuickBox Courier (QBC) — Operations Review & Delivery Plan

**Version:** 1.0 (draft for owner review)
**Date:** 9 December 2026
**Scope:** (A) how a courier operates, department by department; (B) what QBC does and does not support today; (C) the work, split into tasks; (D) Cellulant (Tingg) payment integration; (E) turning QBC into a **SaaS product** that any courier company can sign up for and run as their own; (F) a **rider app** and a **client tracking app**; (G) a **platform admin console** for us, the vendor, to issue 8-digit activation licences, set up and monitor client companies, link their M-Pesa, and switch non-paying clients off; (H) **hosting on a free tier to start, and tracking how much storage each client uses**.
**Companion to:** [QUICKBOX-COURIER-BUSINESS-DOCUMENT.md](QUICKBOX-COURIER-BUSINESS-DOCUMENT.md) (the original product requirements).

> **How to read this document.** Part 1 explains how a courier runs. Part 2 compares QBC with that. Part 4 holds the tasks. Each task has an ID, a priority, the files it touches, and acceptance criteria that can be tested. Items marked **[VERIFY]** are things I believe but have not confirmed in code or in the provider's documentation. Items marked **[DECISION]** need an answer from the business owner before work starts.

> **About "Parcel Grid".** I could not find a courier or platform of that name online, so I have not copied any of its features. Part 1 uses the standard operating model that Kenyan e-commerce couriers and 3PLs follow. If you can send a link or screenshots of Parcel Grid, I will compare it with this plan and adjust the tasks.

---

## 1. How a courier works

### 1.1 The money and the parcel move on two separate tracks

| Track | Starts | Ends | Owner |
|-------|--------|------|-------|
| **Parcel track** | Merchant hands over an order | Customer receives it, or it goes back to the merchant | Operations |
| **Cash track** | Customer pays (COD or prepaid) | Merchant is paid, minus fees | Finance |

Most courier problems come from the two tracks drifting apart: a parcel marked delivered with no cash, cash received with no matching parcel, or a merchant paid twice. A good system keeps them tied together at every step.

### 1.2 Departments and what each must be able to do

| # | Department | What it does every day | What it needs from the system |
|---|------------|------------------------|-------------------------------|
| D1 | **Sales / merchant onboarding** | Signs merchants, agrees rate card (zones, weight, COD fee, return fee), creates the merchant account | Merchant profile, rate card, portal login, API key/secret, bank or M-Pesa payout details |
| D2 | **Order desk / integrations** | Receives orders by form, CSV, Google Sheet, API, Shopify/WooCommerce; fixes bad data | Validated intake, duplicate detection, bulk import with error report, import history |
| D3 | **Call centre / confirmation** | Phones customers to confirm address, date, and COD amount; handles "no answer" and "call back" | Order queue by agent, call log tied to order, confirm/reschedule/cancel actions, SMS templates |
| D4 | **Warehouse / inbound** | Receives parcels and stock, shelves them, picks and packs | Receive log (GRN), bins, stock by merchant, pick list, parcel scan |
| D5 | **Dispatch / control tower** | Groups confirmed parcels by zone, assigns drivers, prints manifests, watches the day's progress | Dispatch pool, zone counts, driver capacity, manifest print, reassign, live run status |
| D6 | **Last-mile drivers** | Collect the run, deliver, collect cash, report outcome with a reason | Mobile inbox, one-tap status, failure reasons, COD amount entry, proof of delivery, cash handover |
| D7 | **Field / hub managers** | Check parcels out to drivers and back in, handle shortages, supervise drivers | Scan-out/scan-in, driver inventory, discrepancy report |
| D8 | **Returns** | Receives failed parcels, retries or returns them to merchants | Return queue, reason, re-attempt limit, return-to-merchant manifest |
| D9 | **Customer service** | Answers "where is my parcel?" and handles complaints | Public tracking, status history, order notes, contact actions |
| D10 | **Finance** | Reconciles driver cash, M-Pesa/card receipts, merchant remittances, expenses, and profit | Driver cash ledger, payment log, remittance batches (paid/reversed), statements, exports, audit trail |
| D11 | **Management** | Watches delivery rate, failed rate, cash outstanding, driver performance | Dashboard, reports, exports, filters by date/zone/merchant/driver |
| D12 | **IT / administration** | Manages users, roles, settings, integrations, backups, security | Roles and permissions, audit log, settings, backups, monitoring |

### 1.3 The standard order journey (what "correct" looks like)

1. **Intake.** Merchant sends the order. System assigns an order number and tracking token and rejects bad or duplicate data.
2. **Confirmation.** Call centre confirms address, date, and amount. Unconfirmed orders do not go to dispatch.
3. **Warehouse.** Parcel is received (scanned), shelved, picked, packed. Stock changes are recorded.
4. **Dispatch.** Parcels are grouped by zone into a run and assigned to a driver. The driver collects the run (scan-out). Each parcel is now the driver's responsibility.
5. **Delivery.** Driver marks each parcel delivered or failed. Failed needs a **reason**. Delivered with COD needs the **amount collected and method** (cash or digital).
6. **Cash.** The customer pays by cash or digital means. Digital payments arrive automatically and are matched to the parcel. Cash is handed to the office by the driver and checked against what was expected.
7. **Returns.** Failed parcels come back in (scan-in), are re-attempted or returned to the merchant.
8. **Remittance.** Finance totals each merchant's collected cash for a period, deducts delivery, COD, and return fees, pays them, and marks the batch paid. Delivered orders in a batch are locked so they cannot be paid twice.
9. **Reporting and audit.** Every status change, payment, and assignment records who did it and when.

---

## 2. Where QBC stands today

Findings come from reading the code and running a development build (it compiled) and the memory-database check (it passed). I have **not** run the full unit test suite, the end-to-end script, or the app in a browser.

### 2.1 Coverage by department

| Dept | Status | What exists | Main gaps |
|------|--------|-------------|-----------|
| D1 Merchant onboarding | Partial | Merchant CRUD, portal login, COD fee %, portal toggle | No rate card (zones/weight), no payout details, no API key management |
| D2 Order desk | Good | Admin and merchant forms, CSV, Google Sheet, bulk API, de-duplication by external reference | Webshop sync (Shopify/WooCommerce) is simulated; no import history screen **[VERIFY]** |
| D3 Call centre | Partial | Call log with dispositions, SMS template list | Messages are only recorded, not sent; no agent queue or follow-up/SLA |
| D4 Warehouse | Partial | Warehouses, bins, products, receive logs, stock movements | No pick/pack tasks, no parcel scan; link between orders and stock is unclear **[VERIFY]** |
| D5 Dispatch | Partial | Dispatch sheets, print, undispatch, pool filters, round-robin auto-assign | Auto-assign ignores zone and capacity; no live run view |
| D6 Drivers | Weak | Inbox with status buttons | No failure reason, no COD amount entry, no proof of delivery, no GPS, no offline mode |
| D7 Field managers | Weak | Assign driver to unassigned orders | No scan-out/scan-in, no driver inventory |
| D8 Returns | Missing | Statuses `failed`, `returned` exist | No return queue, reasons, re-attempts, or return manifest |
| D9 Customer service | Good | Public tracking page, status history | No customer notifications |
| D10 Finance | Weak | Accounting summary, remittance preview and batch list, STK push | See defects in 2.2 |
| D11 Management | Partial | Dashboard, reports, Excel/PDF export | Reports not reviewed in detail **[VERIFY]** |
| D12 IT / admin | Weak | Users page, settings, memory-DB export/import | Demo auth only; no roles or permissions; no audit log |

### 2.2 Defects and risks found (fix before anything is paid out)

| ID | Severity | Finding | Where |
|----|----------|---------|-------|
| F-01 | **High** | Remittance net payable ignores delivery fees; it deducts only the COD fee. The preview shows delivery fees but they never reduce the payout. **[DECISION]** confirm the intended rule (the requirements document says fees are deducted). | `data.service.ts:791` `createRemittancePreview` |
| F-02 | **High** | A remittance batch cannot be marked paid or reversed from the UI, and saving a batch does not lock its orders, so the same delivered orders can be paid twice. | `remittances-page.component.ts`, `remittance-preview-dialog.component.ts` |
| F-03 | **High** | Money figures use expected COD (`codAmount`), not what was collected (`codPaidAmount` or driver-entered amount). Short or failed collections are invisible. | `data.service.ts` accounting and remittance code |
| F-04 | **High** | API read endpoints `/v1/orgs/:orgId/sales` have no authentication; any caller can list any org's orders (names, phones, addresses). | `functions/src/api.ts` |
| F-05 | **High** | Login is demo-only with a shared password stored in client code; the Firebase Auth path returns `false`. Session is kept in browser storage and trusted by the route guard. | `auth.service.ts`, `demo-data.ts` |
| F-06 | Medium | Pending M-Pesa checkouts are held in server memory; a restart between the push and the callback loses the payment record. | `functions/src/mpesa/pending-checkout.ts` |
| F-07 | Medium | M-Pesa callback is not authenticated and does not check the amount or the receipt; STK "completed" can be recorded for the pending amount without verifying the callback's amount. **[VERIFY]** | `mpesa-routes.ts` |
| F-08 | Medium | Merchant webhook secret is compared with `===` (not constant-time) and stored in plain text. | `functions/src/bulk/memory-import.ts` |
| F-09 | Medium | Status changes record `by: 'user'` or `'import'`, not the real person, and any signed-in user in a portal can perform any allowed transition. | `data.service.ts` `updateSaleStatus` |
| F-10 | Medium | Driver can mark `delivered` with no COD amount and `failed` with no reason. | `driver-inbox.component.ts` |
| F-11 | Medium | Shopify, WooCommerce, webhook test, SMS, and WhatsApp are simulated (fixed counts, always "success"). The screens look live but do nothing. | `data.service.ts` `syncIntegration`, `sendMessage`, `testWebhookSubscription` |
| F-12 | Low | CORS is `*` on the API. | `functions/src/index.ts`, `api.ts` |
| F-13 | Low | `bulk-order-import.service.ts` has stray blank lines on every line (formatting only). | that file |
| F-14 | Low | `createDispatch` moves `confirmed` orders straight to `dispatched`, skipping `picking`/`packed`. Decide if that is intended. **[DECISION]** | `data.service.ts` |
| F-15 | **High** | Tracking tokens are guessable: `trk-` plus the first 8 characters of a UUID (about 32 bits, with a fixed prefix). Anyone can try tokens on `/track/:token`. What that page reveals (name, phone, address) must be checked **[VERIFY]**, and tokens must become long and random. | `data.service.ts` `createSale`, `memory-import.ts` |
| F-16 | **High (for SaaS)** | The app is built for one company. Organisation is a single fixed value (`DEMO_ORG`, `getOrg()`, `QBC_ORG_ID`), the brand is hard-coded (`brand.constants.ts`), the order prefix is hard-coded (`QBC-NAI-`), and currency and timezone come from build-time environment files. Two companies cannot safely share one deployment today. | `memory-db.service.ts`, `brand.constants.ts`, `environment*.ts`, `functions/src/store/memory-store.ts` |
| F-17 | **High** | The data interface `IDataStore` is synchronous, so no real database can implement it. All 54 files that use `DataService` call it synchronously. It must become asynchronous before any Firebase or other adapter can exist (task D-2). | `data-store.interface.ts`, `data.service.ts`, 54 files |
| F-18 | **High** | **Delivery dates are read the wrong way round.** The CSV parser treats every `aa/bb/yyyy` date as month/day (US style). The real merchant file in `docs/` (Globe Trove, 285 orders) uses day/month: 50 rows have a first number above 12 and none have a second number above 12. So `09/05/2026` (9 May) becomes September 5, and `15/05/2026` becomes the invalid month 15. Every imported order from this merchant gets a wrong or broken delivery date. | `csv-order-parser.service.ts` `parseDate` |
| F-19 | Medium | **Phone numbers with a stray zero are kept wrong.** The same file has numbers like `2540729329428` (254 plus an extra 0). `normalizePhone` keeps them as `+2540729329428`, so the customer cannot be called, texted, or matched to their portal account. | `phone.util.ts` `normalizePhone` |
| F-20 | Medium | **Imported orders from this file get a zero item price.** The file has a COD amount and quantity but no unit price, so the line item price becomes 0 and the order total equals only the delivery fee. COD is right, but item and total amounts are wrong in lists, waybills, and reports. | `csv-order-parser.service.ts` `toBulkRow` |

### 2.3 What I could not check yet

- The full unit test suite (`npm run test:ci`) and the end-to-end script (`npm run verify:system`).
- The behaviour of each screen in a browser.
- The CSV in `docs/` that appears to be real merchant data, `WAYBILL.md`, `QA-READINESS.md`, `MPESA-INTEGRATION.md` beyond the first section, and the reports page.

Task T0-1 closes this gap first.

---

## 3. Principles for the work

1. **Money before polish.** Anything that can cause a wrong payment is fixed before new features.
2. **Every parcel and every shilling has an owner and a trail.** No state change without a user, a time, and a reason where relevant.
3. **One source of truth.** Payments, orders, and stock live in the database, not in a server's memory.
4. **Test each task before the next one starts.** A task is done only when its acceptance criteria pass and `npm run build` and the test suite are green.
5. **Do not fake it.** A feature that is simulated is either built for real or clearly labelled as demo in the UI.

---

## 4. Tasks

Priority: **P0** blocks safe operation; **P1** needed for a working courier; **P2** improves operation.
Each phase ends with a **gate**: the checks that must pass before the next phase starts.

### Phase 0 — Baseline and safety net

| ID | Pri | Task | Acceptance criteria |
|----|-----|------|---------------------|
| T0-1 | P0 | **Establish the baseline.** Run `npm run test:ci`, `npm run verify:all`, and the functions build. Read the unread docs and the CSV. Record pass/fail in `docs/QA-READINESS.md`. | Written list of passing and failing checks; any failing test has a ticket |
| T0-2 | P0 | **Add missing tests around money.** Unit tests for remittance maths, COD balance, status transitions, and STK payment recording. | Tests fail on current F-01/F-03 behaviour, then pass after fixes |
| T0-3 | P2 | Fix formatting in `bulk-order-import.service.ts` (F-13). | File formatted, behaviour unchanged, tests green |
| T0-4 | P0 | **Fix the merchant-import defects (F-18, F-19, F-20).** Dates: if the first number is above 12 read day/month, if the second is above 12 read month/day, and when both are 12 or below use the company's date setting (default day/month for Kenya, see S-4). Phones: drop the extra 0 after `254`. Prices: when no unit price is given, derive it from COD amount divided by quantity (and flag prepaid orders). Use the real Globe Trove file as the test fixture (with names and phone numbers replaced by dummy values). | All 285 rows of the test copy import with correct dates, valid `+254` phones, and item price × quantity equal to the COD amount; unit tests cover each rule |

**Phase 0 status (9 December 2026):** T0-1 done and T0-2 done (results in `docs/QA-READINESS.md`: 70 tests pass, 4 pending that document F-02, F-03, F-09, F-15). T0-4 done (import defects F-18, F-19, F-20 fixed; 83 tests pass, 4 pending). T0-3 (formatting only) not started.

**Gate 0:** baseline recorded, money tests written.

### Phase 1 — Finance correctness (D10)

| ID | Pri | Task | Acceptance criteria |
|----|-----|------|---------------------|
| T1-1 | P0 | **Confirm and fix the remittance formula (F-01).** [DECISION] owner confirms: net = collected COD − delivery fees − COD fee − return fees. Implement it, show every line in the preview. | Preview totals equal a hand calculation for 5 sample orders; unit tests cover COD, prepaid, and partial |
| T1-2 | P0 | **Collected, not expected (F-03).** Money figures use the amount actually collected per order. Add `codCollectedAmount`, `collectionMethod` (`cash`, `mpesa`, `card`), and `collectedAt` to `Sale`. | Accounting and remittances change when a collection is short |
| T1-3 | P0 | **Batch lifecycle (F-02).** Add Mark paid (with reference and date) and Reverse (admin only, with reason). Saving a batch locks its orders (`remittanceBatchId` on each sale). | An order cannot appear in two active batches; reversing releases the lock; every action is logged |
| T1-4 | P1 | **Driver cash handover.** Driver's expected cash vs handed in, per day; shortage flagged. New screen for finance. | Day-end report per driver shows expected, received, variance |
| T1-5 | P1 | **Merchant statement.** Per-merchant statement (orders, fees, remittances) as PDF and Excel; visible in the merchant portal for their own data only. | Merchant sees only their data; totals match the batch |
| T1-6 | P1 | **Rate card.** Per-merchant charges by zone and weight, COD %, return fee. Used by remittance and shown on order creation. | Changing a rate card changes new orders only |
| T1-7 | P2 | **Expenses and simple P&L.** Record expenses (fuel, salaries, etc.) and show income less expenses by month. | P&L equals income minus expenses for a test month |
| T1-8 | P1 | **Audit log.** Record who, what, when for status, payment, assignment, batch, and user changes. | Every money and status action has a log row with the real user |

**Gate 1:** remittance for a sample merchant reconciles to the cent against a hand calculation; no order can be paid twice.

### Phase 2 — Operations by department

| ID | Dept | Pri | Task | Acceptance criteria |
|----|------|-----|------|---------------------|
| T2-1 | D6 | P0 | **Driver delivery outcome (F-10).** `Delivered` requires COD amount and method; `Failed` requires a reason from a list (not reachable, refused, wrong address, rescheduled, other). | Cannot submit without the required fields; reason shown on order and in reports |
| T2-2 | D6 | P1 | **Proof of delivery.** Photo and/or recipient name or code on delivery. | POD visible on the order and on the tracking page (name only) |
| T2-3 | D6 | P2 | **Driver location and offline queue.** Periodic location; queue status updates when offline and sync later. | Updates made offline appear after reconnect, no duplicates |
| T2-4 | D7 | P1 | **Scan-out and scan-in.** Scan a waybill barcode to hand a parcel to a driver and to receive it back. Driver inventory view. | Parcel count out minus delivered minus returned equals driver inventory |
| T2-5 | D8 | P1 | **Returns workflow.** Failed orders go to a return queue; re-attempt (max N) or return to merchant; return manifest print. | A failed order can be re-attempted twice, then must be returned; each step logged |
| T2-6 | D3 | P1 | **Confirmation queue.** Pending orders listed by agent; confirm, reschedule, cancel; "no answer" and "callback" tracked with a due time. | An order cannot be dispatched until confirmed (or explicitly overridden with a reason) |
| T2-7 | D3 | P1 | **Real SMS (F-11).** Integrate an SMS provider (e.g. Africa's Talking) for order events; delivery status stored. Until then label the screen "demo". | A test SMS reaches a phone; failures are recorded |
| T2-8 | D5 | P1 | **Smarter dispatch.** Auto-assign by zone, driver capacity, and driver active flag; show run status. [DECISION] on F-14 (skipping picking). | Orders in one zone go to a driver covering that zone; drivers are not over capacity |
| T2-9 | D4 | P1 | **Warehouse-to-order link.** Reserve stock when an order is confirmed, release on cancel, deduct on dispatch. Pick list. **[VERIFY]** current behaviour first. | Stock on hand equals received minus dispatched for a test product |
| T2-10 | D2 | P1 | **Make integrations honest (F-11).** Either implement Shopify/WooCommerce sync and webhook delivery for real, or mark them demo. | A test order placed in a store sandbox appears in QBC |
| T2-11 | D9 | P2 | **Customer notifications.** SMS on confirmed, out for delivery, delivered, failed. | Messages sent once per event, using templates |
| T2-12 | D11 | P1 | **Operational reports.** Daily delivery summary, failed-delivery reasons, driver performance, zone performance, COD outstanding. | Each report matches a hand count for a test day; exports to Excel |

**Gate 2:** one full order run (intake → confirm → pick → dispatch → deliver or fail → cash → return) done by hand in the app for each department, with every record present.

### Phase UX — A premium, professional interface

**Your standard:** a solid, professional, high-standard interface that could be used by the King of England. In practice that means: calm and formal, no clutter, no rough edges, nothing that looks like a demo, nothing that fails in front of an important person. I read this as quality bars, not as a style:

1. **Trust and clarity.** Every screen answers "where am I, what is happening, what can I do next" at a glance.
2. **Restraint.** Few colours, one typeface family, generous spacing, consistent alignment. Decoration only where it helps.
3. **Polish in every state.** Loading, empty, error, offline, no-permission, and success states are all designed, never left as blank space or raw error text.
4. **No fake or broken things.** Simulated features are labelled or removed (F-11). No dead buttons, no placeholder text, no wrong numbers.
5. **Accessible to everyone.** Meets WCAG 2.2 level AA: contrast, keyboard use, screen readers, readable text sizes.
6. **Fast and stable on a cheap phone and a slow network.**
7. **Brandable.** Everything above must still hold when a client company changes its colours and logo (S-4a), including a poor choice of colours, so the design system limits what can break.

**Where the interface stands today (from the code I read; I have not reviewed screens in a browser yet):** Angular Material with an orange and navy theme, brand colours partly in CSS variables, a shared page header and status chip, a portal shell with a sidebar, and print layouts for waybills. There is no written design system, no visual or accessibility testing, and the Material palette is fixed orange at build time.

**Do this together with the data interface work (D-2).** Both touch about 50 screens. Converting each page to the async data interface and redesigning it in the same pass avoids doing every page twice.

| ID | Pri | Task | Acceptance criteria |
|----|-----|------|---------------------|
| U-1 | P0 | **Interface audit.** Run the app and capture every screen at phone, tablet, and desktop widths; list problems (alignment, spacing, contrast, truncation, missing states, inconsistent buttons). | Audit document with screenshots and a ranked fix list |
| U-2 | P0 | **Design system.** Written tokens (colour roles, type scale, spacing, radius, shadow, motion), and a component library (buttons, forms, tables, cards, dialogs, status chips, banners, empty states, toasts) built on the existing Material base. Colour roles are generated from the tenant's chosen colours with contrast checks (links to S-4a). | One page documents every token and component; changing the two brand colours re-themes a sample screen with no contrast failures |
| U-3 | P0 | **Application shell and navigation.** Clear sidebar and top bar, breadcrumbs, search, notifications, user menu, role-based menu items, mobile layout. | A new user finds any feature within two clicks; works at 360 px width |
| U-4 | P0 | **Data tables and forms standard.** One table pattern (sorting, filters, paging, column choice, bulk actions, export, sticky header) and one form pattern (labels, inline validation, helpful messages, safe delete confirmation). Replace the browser `confirm()` pop-ups with proper dialogs. | Every list and form in the app uses the pattern; no native `confirm()` or `alert()` remains |
| U-5 | P0 | **All states designed.** Skeleton loaders, empty states with a next action, friendly error and retry, offline banner, permission-denied page, 404 page, session-expired flow. | Each screen shows a designed state for loading, empty, and failure, verified by test |
| U-6 | P1 | **Key screens redone first:** login, admin dashboard, orders list and detail, dispatch, remittances and accounting, merchant dashboard, rider app, client tracking page. | Each reviewed against U-1 findings and the design system; signed off |
| U-7 | P1 | **Premium print and PDF.** Waybills, dispatch sheets, remittance statements, invoices: consistent layout, correct paper sizes, crisp barcodes and QR, the client's logo and brand, no clipped text. | Printed samples on A4 and 4×6 labels inspected; barcodes scan |
| U-8 | P1 | **Data visualisation.** Dashboard charts and KPI tiles follow one chart style, readable and colour-blind safe. | Charts pass contrast checks and have text alternatives |
| U-9 | P1 | **Accessibility to WCAG 2.2 AA.** Automated checks in CI plus manual keyboard and screen-reader passes on key flows. | No serious automated findings; the order-to-delivery flow works with keyboard only |
| U-10 | P1 | **Language and wording.** Consistent, plain, polite wording in English and Swahili; one voice across the app, SMS, and tracking page; no jargon in customer-facing screens. | Wording guide followed on every screen; reviewed by a native speaker per language |
| U-11 | P1 | **Performance budget.** Set size and speed targets (first load, page switch, large lists); virtual scrolling for long lists; image sizes controlled. | Budgets enforced in the build; targets met on a mid-range phone |
| U-12 | P2 | **Visual regression tests.** Screenshot comparison of key screens in CI at three widths, for the default brand and one custom brand. | A deliberate colour change in a component shows up as a reviewed difference |
| U-13 | P2 | **Dark mode and motion.** Optional dark theme; restrained motion that respects "reduce motion". | Both themes pass contrast; no motion when the user opts out |
| U-14 | P2 | **User testing.** Watch one person per role (admin, call centre, dispatcher, rider, customer) complete real tasks; fix what slows them. | Five people complete their main task unaided; issues logged and fixed |

**Gate UX:** audit items marked high are fixed, the design system page is published, the key screens pass accessibility and visual checks, and a person who has never seen the app can place an order and track it without help.

### Phase 3 — Security and production readiness (D12)

| ID | Pri | Task | Acceptance criteria |
|----|-----|------|---------------------|
| T3-1 | P0 | **Real authentication (F-05).** Firebase Auth with custom claims (`orgId`, `role`, `merchantId`, `driverId`). Remove shared demo password from production builds. | No demo credentials in the production bundle; wrong password fails |
| T3-2 | P0 | **Roles and permissions.** Server-checked: who can change status, assign, mark remittance paid, reverse, export. | A driver cannot call an admin action even by crafting a request |
| T3-3 | P0 | **Secure the API (F-04, F-08, F-12).** Require auth on all `/v1/orgs/...` endpoints; constant-time secret compare; hash stored secrets; restrict CORS to the app origin. | Unauthenticated request returns 401; another org's id returns 403 |
| T3-4 | P0 | **Real database, tenant-aware from day one.** Implement the real `IDataStore` on the database chosen in Phase 3H (first adapter: Firebase Firestore under `tenants/{tenantId}/...`; any other database later through the interface in Phase 3H, tasks D-1 to D-12); move the server memory store into it. Tighten the access rules (row-level security policies, or `firestore.rules`) for merchant, driver, and customer scoping. Build it with Phase 3S in mind: no query may run without an `orgId`. | Data survives restart; a merchant cannot read another merchant's orders (rules test) |
| T3-7 | P0 | **Unguessable tracking tokens (F-15).** Replace `trk-<id>` with a long random token (at least 128 bits); keep old links working only until a cut-off date. Limit what the public page shows (first name, status, area; no full phone or address). | Token cannot be derived from the order id; public response contains no full phone or street address |
| T3-5 | P1 | **Backups and monitoring.** Daily Firestore export; error alerts. | Restore tested once |
| T3-6 | P1 | **Customer portal safety.** Customer orders matched by phone only — add phone verification (OTP). | Cannot view another number's orders |

**Gate 3:** security checklist passes; data persists; a penetration-style check with crafted requests finds no cross-org or cross-role access.

### Phase 3H — Hosting, database choice, and storage metering

**Your direction:** you will host it yourself, starting on a free tier, choosing between Firebase and Supabase, and you want to see how much space each client uses.

#### Free-tier facts (checked 9 December 2026; recheck before committing, prices change)

| | Supabase Free | Firebase Spark (free) | Firebase Blaze (pay as you go) |
|---|---|---|---|
| Database | Postgres, 500 MB per project ([pricing](https://supabase.com/pricing)) | Firestore with a small daily free quota (one source lists 50K reads and 20K writes a day; verify) | Same free daily quota, then pay per read and write |
| File storage | 1 GB | Small free amount (one source lists 500 MB; verify) | Free amount, then pay per GB |
| Server code (payment callbacks, scheduled jobs) | Edge Functions included | **Not available.** Cloud Functions need the Blaze plan ([Firebase plans](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans)) | Available, with a monthly free tier |
| Pauses when idle | **Yes, after 1 week of inactivity**; the app is down until someone restores it | No | No |
| Backups | **None on Free**; export it yourself ([Supabase pricing](https://supabase.com/pricing)) | None automatic; scheduled export needs Blaze | Scheduled export available |
| Next step up | Pro from $25 a month: 8 GB database, 100 GB files, daily backups for 7 days, no pausing | Blaze (needs a billing card) | n/a |

What this means in plain words:
- **Firebase's free plan cannot receive payment callbacks or run the nightly jobs this system needs** (Tingg and M-Pesa confirmations, licence expiry, sheet sync). So "free Firebase" really means Blaze with a billing card attached. Blaze has a free quota and you set a budget alert, but the bill is open-ended unless you cap it.
- **Supabase Free does include server functions, but the project goes to sleep after a week of no use and has no backups.** That is fine for building and for a pilot you watch, and **not fine for a client who is paying you**. Plan to move to Pro ($25 a month) before the first paying client.

#### Decision: keep Firebase, and build a database interface so any database can be swapped in

You chose to stay on **Firebase** and to make the database replaceable (Supabase or anything else later). That is a good plan if the interface is designed properly. It is **not free of cost**, so the first thing to know is the state of the code today.

**What the code looks like today (checked by search):**
- There is already an interface, `IDataStore` (`src/app/core/data/data-store.interface.ts`), and one implementation (the in-memory store). That is the right idea.
- **But it is synchronous.** Every method returns data immediately (`getSales(): Sale[]`). A real database (Firestore, Supabase, or any other) answers later, over the network. So the interface must first become asynchronous, and that change reaches **54 files** that use `DataService` (every portal page, the shop, tracking, print, and import services).
- The Firebase libraries are installed but **no code uses them yet**; the "Firebase" mentions in `src` are only configuration placeholders. So there is no Firebase data to migrate, and no Firebase-specific code to unpick.
- The server side (`functions/`) has its own separate memory store with the same data shapes, so the same interface idea must be shared by both sides.

**The design: "ports and adapters."** The application only talks to a small set of interfaces (the ports). Each database is a plug-in (an adapter) that implements them. A setting chooses the adapter at start-up.

```
 Screens and rider/tracking apps
              |
        Our API (backend)           <- all business rules live here, once
              |
   +----------+------------------------------+
   |  Ports (interfaces, no database words)  |
   |  Data · Transactions · Files · Auth ·   |
   |  Realtime · Usage meter · Scheduler     |
   +----------+------------------------------+
        |            |              |
   Memory adapter  Firebase adapter  Supabase / other adapter
   (tests, demo)   (first, live)     (later, if needed)
```

**Design rules (these are what make switching real, not just possible on paper):**

1. **Everything is asynchronous** and returns plain data (our own types, with dates as text), never database objects such as Firestore timestamps or references.
2. **Company scoping lives inside every adapter.** Each call carries a company id, and the adapter refuses to run without one. No screen ever builds a database path.
3. **Money actions use a transaction port.** "Mark this remittance batch paid and lock its orders" runs as one unit; the Firebase adapter uses Firestore transactions, a SQL adapter would use a database transaction. The business code only says "run these together".
4. **Queries are described in our own neutral way** (filters, sort, page cursor), plus first-class **count and sum** operations, so a SQL database can total in the database and Firestore can use its own aggregation queries. No raw query strings leak out.
5. **IDs are made by the application** (random strings), not by the database, so data moves between databases unchanged.
6. **Business rules stay in our code,** not in database triggers or rules. Rules like "an order cannot be in two remittance batches" are enforced by our service and *also* by a database constraint as a safety net per adapter.
7. **Files, login, live updates, usage reporting, and scheduled jobs each get their own port,** because they differ between providers too (Firebase Storage vs Supabase Storage, Firebase Auth vs Supabase Auth, and so on). Storage usage per company (section M) is a port method, because Firestore cannot report it and Postgres can.
8. **Capability flags.** Each adapter declares what it supports (transactions, live updates, size reporting). A feature that needs something an adapter lacks fails with a clear message instead of misbehaving.
9. **Screens do not talk to the database directly.** They call our API, which uses the ports. This keeps the Firebase libraries out of the screens, so changing database only touches the server adapters. (The cost: more server calls, which on Firebase's pay-as-you-go plan are billed. Live updates for the rider map and tracking page go through the realtime port.) **[DECISION]**

**What the interface does not remove (be honest about this):**
- **Access rules are rewritten per database.** Firestore rules and Postgres row-level security are different languages. Each adapter ships and tests its own.
- **Indexes are per database.** Firestore needs a composite-index file; SQL needs migrations.
- **Some things will be slower or costlier on one adapter.** Heavy reports are cheap on SQL and costly on Firestore. The contract tests include timing checks so we notice.
- **Switching still needs a migration and a rehearsal.** The interface makes it a controlled job of days, not a rewrite.

**The safety that makes swapping trustworthy: one shared contract test suite.** The same set of tests (create an order, query by status and date, count and sum, transaction rolls back on failure, company A cannot read company B, file upload and size report) runs against **every** adapter. A new database is "supported" only when it passes the whole suite.

**A migration tool built on the same ports** copies one company at a time from adapter A to adapter B, then compares counts and totals before anyone switches over.

**Firebase specifics to plan for:**
- Server functions and scheduled jobs need the **Blaze** plan (a billing card is attached). Set a **monthly budget cap and alert** on day one; Firebase does not stop spending by itself.
- Firebase Storage for files may also require Blaze **[VERIFY]**.
- Firestore data goes under `tenants/{tenantId}/...`; the adapter owns the layout.
- The Firestore adapter keeps its own **usage counters** per company (document counts and stored file bytes, updated on write), since Firestore has no "how big is this company" query.

| ID | Pri | Task | Acceptance criteria |
|----|-----|------|---------------------|
| D-1 | P0 | **Write the ports.** A shared package (for example `packages/data-core`) holding our data types and the interfaces: Data (per entity), Transaction, Files, Auth, Realtime, UsageMeter, Scheduler, plus capability flags. Used by both the Angular app and `functions/`. | The package builds on its own, has no Firebase or Supabase imports, and both apps compile against it |
| D-2 | P0 | **Make the data interface asynchronous** and rename `IDataStore` accordingly; update `DataService` and the memory adapter. Convert the 54 files that call it, page by page, keeping the app working after each page. | The app runs on the async memory adapter; `npm run build` and all tests pass; no screen calls anything synchronously |
| D-3 | P0 | **Neutral query and aggregate model.** Filter, sort, cursor paging, count, and sum, replacing the ad-hoc filtering now inside `DataService.getSales`. | Order list, dispatch pool, and remittance totals use it; results match the old behaviour on the demo data |
| D-4 | P0 | **Transaction port and the money services.** Move remittance, COD payment recording, and dispatch into services that use it. Fixes F-02 and F-03 on the way. | A forced failure in the middle of a remittance leaves no half-saved state |
| D-5 | P0 | **Move business rules into one service layer** (status workflow, fees, quotas, licence checks) that sits above the ports and does not know which database is used. | Rules are tested without any database; the same rules run for every adapter |
| D-6 | P0 | **Our API as the only door for screens.** Screens call the API; the API calls the ports. Move the Express routes in `functions/` onto the same ports and share the service layer with the client code that remains. | No Firebase or database import exists in `src/app` |
| D-7 | P0 | **Adapter selection by configuration** (a setting per environment), with the memory adapter for tests and demo. | Changing one setting switches the adapter with no code change |
| D-8 | P0 | **Contract test suite.** One suite, run against the memory adapter and the Firebase emulator in CI. | Suite green on both; adding a new adapter means running this suite |
| D-9 | P0 | **Firebase adapter.** Firestore under `tenants/{tenantId}/...`, Firebase Auth with company and role claims, Firebase Storage, usage counters, access rules, composite indexes, budget alert. Passes D-8. | Cross-company reads fail in the emulator; data survives a restart; usage report matches stored sizes |
| D-10 | P1 | **Migration tool.** Copy one company between adapters with verification (counts, totals, file checksums); dry-run mode. | A demo company moved from memory to Firebase and back compares equal |
| D-11 | P1 | **Second adapter as a proof (this is H-1).** A Supabase adapter for sales and merchants on a free project, passing the same contract tests. | The shared suite passes without changing any business code |
| D-12 | P2 | **Per-company database routing.** Allow one company to live on a different adapter from the others (for example a large client on its own database). | Two companies on two adapters run side by side in one deployment |

Tasks H-2 to H-8 below apply to **whichever database is live**. Where they say Supabase, read "the active adapter" (Firebase first). Section M's usage tracking is delivered through the Usage meter port, so it works on every adapter.

**Effort note:** D-2 (async conversion across 54 files) and D-4 are the largest pieces. Plan **3–4 weeks** for D-1 to D-9 before real data can be stored.

#### Reference: why you might move to Supabase later

| Need | Why Supabase fits better than Firestore |
|------|------------------------------------------|
| **Tenant isolation** | Row-level security makes the database itself refuse cross-company reads, even if application code has a bug. Firestore relies on rules plus careful paths. |
| **Money correctness** | Remittances, payments, and COD need transactions, unique constraints, and locking so an order cannot be paid twice. Postgres does this natively. |
| **Reports and accounting** | Dashboards, remittance totals, and cash reconciliation are SQL queries. In Firestore each report is many reads, which are billed one by one and slow. |
| **Storage tracking per client** | File sizes are stored with each file, so usage per client is a simple query. Firestore has no built-in "size of this client's data". |
| **Cost predictability** | A flat monthly price. Firestore charges per read and write, which grows with dashboard refreshes and rider location updates. |
| **Realtime** | Built in for the rider location and the tracking map. |

**Cost of choosing Supabase:** the app was started on Firebase (`firebase.json`, `firestore.rules`, `@angular/fire`, Cloud Functions in `functions/`), but the Firestore data layer was never written; everything runs on in-memory data behind the `IDataStore` interface. So the change is **building the real data layer once**, not migrating existing data. The Express API in `functions/` moves to Supabase Edge Functions (or runs on a small host), and the scheduled sheet sync moves to a database scheduler. Keep Firebase Hosting or any static host for the Angular apps **[VERIFY]**.

**If you prefer Firebase,** the plan still works: use Blaze with a budget cap, keep tenant data under `orgs/{orgId}/...`, and add the usage counters in section M below by hand (Firestore cannot report them). It will cost more engineering effort for reports, usage tracking, and money rules.

| ID | Pri | Task | Acceptance criteria |
|----|-----|------|---------------------|
| H-1 | P1 | **Second-adapter proof (same as D-11, done after the interface exists).** On a free Supabase project: implement the Supabase adapter for sales and merchants, two tenants with row-level security, a payment callback on an Edge Function, a scheduled job, a file upload with a per-client size report, and a rider-location realtime channel. | Cross-tenant read attempts fail; callback reaches the function; scheduled job runs; usage query returns correct bytes for each client; decision recorded |
| H-2 | P0 | **Schema and migrations.** Every table has `tenant_id`; migrations are versioned in the repository; seed script for a demo tenant. | A fresh project can be rebuilt from the repository in one command |
| H-3 | P0 | **Authentication with tenant and role claims.** Sign-in issues a token carrying `tenant_id`, `role`, `merchant_id`, `driver_id`; row-level policies read them. Replaces the demo login (T3-1). | A tampered token is rejected; policies deny by default |
| H-4 | P0 | **File storage layout.** Files saved as `tenant_id/kind/year-month/file`; limits on type and size; photos resized and compressed on upload (target 100–200 KB for proof of delivery). | An upload of a 6 MB photo is stored under 250 KB; a file outside the tenant's folder is refused |
| H-5 | P0 | **Backups.** On the free plan: a daily scheduled export of the database and file list to storage outside Supabase (for example a free object-storage bucket), with a tested restore. On Pro: use daily backups and keep the external export as a second copy. | A restore into an empty project is rehearsed and timed |
| H-6 | P0 | **Environments.** Separate development, staging, and production projects (the free plan allows two active projects, so production is the first to move to Pro). Secrets kept out of the repository. | No production secret exists in a development project or in git |
| H-7 | P1 | **Limits and cost watch.** Alerts when the platform reaches 70% and 90% of its database size, file storage, and function quotas; monthly cost report. | Alert fires in a test; owner sees remaining headroom on one screen |
| H-8 | P1 | **Upgrade runbook.** Written steps to move from Free to Pro (or Firebase to Blaze) without downtime, and the trigger: first paying client, 70% of any limit, or the first missed backup. | Runbook rehearsed once on staging |

#### Rough capacity of the free tier (assumptions to measure in H-1, not facts)

The free limits are for the **whole platform**, shared by every client:
- Database 500 MB. If one order with its history and indexes takes about 3 KB, that is on the order of 100,000 orders across all clients combined, less what other tables use.
- Files 1 GB. If a compressed proof-of-delivery photo is about 150 KB, that is roughly 6,000 photos across all clients combined.

So on the free tier, **each client needs a small quota** (for example 25 MB of database and 100 MB of files for a trial client) and the platform must show remaining headroom at all times. Photos are the biggest risk, which is why H-4 compresses them.

#### M. Storage and usage tracking per client

You asked to see how much space each client uses. The platform admin console (Phase 3P) shows this in the client directory and on each client's page.

| ID | Pri | Task | Acceptance criteria |
|----|-----|------|---------------------|
| M-1 | P0 | **Usage collector.** A nightly job records, per client: database size (estimated from row counts and sizes per table), file storage (sum of stored file sizes under that client's folder), and counts of orders, riders, merchants, photos, SMS sent, and API calls. File size is also updated at upload time. Saved in a `tenant_usage_daily` table. | For a test client, reported file bytes equal the real total within 1%; database size within 10% (estimate) |
| M-2 | P0 | **Platform view.** In the client directory: used vs allowed for database and files, as numbers and a bar, sortable; plus the platform's own total against the free or paid limit. A client page shows a 90-day trend. | Largest clients are visible in one click; totals of all clients plus system data match the provider's dashboard roughly |
| M-3 | P0 | **Quotas per plan.** Each plan sets database, file, and monthly order limits; set from the capacity numbers above and raised when the platform moves to Pro. | Quotas editable per plan and per client |
| M-4 | P0 | **Enforcement.** Warn the client's admins at 80%; at 100% block **new uploads and imports** (not order creation or delivery), with a clear message and an upgrade option. Never delete client data automatically. | A client at its file limit can still create orders and mark deliveries, but cannot upload a photo until space is freed or the plan is upgraded |
| M-5 | P1 | **Client-facing usage page.** Each client sees its own usage, what uses the most space (photos, exports, imports), and how to free space. | A client sees only its own numbers |
| M-6 | P1 | **Retention and clean-up tools.** Settings per client: delete proof photos after N months, archive old delivered orders to a downloadable file, delete old exports and import files. Defaults set conservatively. | Running a clean-up reduces measured usage and is logged |
| M-7 | P2 | **Extra space as an add-on.** Sell extra storage or order packs; usage-based billing line on the invoice (links to P-6, P-11). | Buying an add-on raises that client's limit immediately |
| M-8 | P2 | **Cost per client.** Estimate what each client costs you (storage, functions, SMS) against what it pays, to find unprofitable plans. | Report available monthly |

**Gate 3H:** the contract tests (D-8) pass on the memory and Firebase adapters, the Firebase budget cap is set; a restore from backup has been rehearsed; the usage report for two test clients matches the real stored sizes.

### Phase 3S — SaaS multi-tenancy (sell QBC to any courier company)

**Goal:** a new courier company signs up, gets its own branded workspace with its own merchants, riders, orders, money, and settings, and can never see another company's data. The business model is described in section 4 of the original [business document](QUICKBOX-COURIER-BUSINESS-DOCUMENT.md); this phase makes it real. Terms: **platform** = us (QBC as a product), **tenant** = a courier company using it, **merchant** = a tenant's client (online shop).

**Why this comes before payments and the apps:** every payment, rider action, and tracking link must belong to a tenant. Adding tenants afterwards means rewriting data, rules, and integrations.

| ID | Pri | Task | Acceptance criteria |
|----|-----|------|---------------------|
| S-1 | P0 | **Tenant model (F-16).** `tenants` collection (id, name, slug, status, plan, settings). Remove the single fixed organisation. The tenant is resolved on the **server** from the signed-in user's claims, or from the tracking token or webhook credential, and never from a value the browser sends. | Two tenants in one deployment; each request is scoped to exactly one |
| S-2 | P0 | **Data isolation.** Every collection lives under `tenants/{tenantId}/...`; Firestore rules and API checks enforce it; automated cross-tenant tests run in CI. | A user of tenant A cannot read, write, list, or guess tenant B's orders, riders, payments, or files (tests prove it for every collection) |
| S-3 | P0 | **Self-service onboarding.** Sign-up wizard: company name, country, currency, timezone, first admin. Creates the tenant and seeds defaults (statuses, zones, SMS templates, number sequence). Trial period. | A new company is usable within 10 minutes with no help from us |
| S-4 | P0 | **Tenant settings replace hard-coded values.** Brand name, logo, colours, support contact, currency, timezone, language, order-number prefix and sequence, status workflow, zones, units, tax. Remove `BRAND`, `QBC-NAI-`, and build-time currency from runtime logic. | Two tenants show different branding, currency, and order numbers in the same build |
| S-4a | P0 | **Brand studio: each company sets its own colours and logo.** Settings page where a tenant admin uploads a logo (light, dark, and square icon versions), picks a primary colour and an accent colour, sets name, tagline, support email, website, and payment details printed on waybills. Live preview before saving. Colours are applied at **runtime** through CSS variables, not at build time. The app derives the full palette (hover, light, muted, sidebar) from the chosen colours and **checks contrast** so text stays readable; bad choices are rejected or auto-adjusted. Applies everywhere: admin, merchant, rider app, tracking page, login, printed waybills and dispatch lists, PDF and Excel exports, emails and SMS sender name, and the browser tab icon and app name when installed. Logos are stored per tenant in file storage with type and size limits. A "reset to default" button restores the platform look. Current state: the colours in `styles.scss` are already CSS variables (`--qbc-primary` and others), but the Angular Material palette is compiled from fixed orange, and the logo, name, tagline, email, website, and M-Pesa paybill and account (`880100`, `240706`) are hard-coded in `brand.constants.ts`. These must move into tenant settings. **[VERIFY]** how many components or print styles use fixed colours or the old name. | Changing the colour and logo in settings updates every screen, the printed waybill, and the tracking page for that tenant within one page reload and without a new build; two tenants show different brands side by side; a logo with the wrong type or size is refused; a low-contrast colour pair is flagged; the QuickBox paybill never appears on another tenant's waybill |
| S-5 | P1 | **Plans, limits, and billing.** Starter / Growth / Enterprise (drivers, merchants, orders per month, features). Usage metering; limits enforced with a clear message; subscription invoicing; suspend on non-payment. **[DECISION]** how tenants pay us (Tingg, M-Pesa, card, invoice). | A Starter tenant is blocked at its order limit; upgrading unblocks it; a suspended tenant can only see a "contact billing" page |
| S-6 | P1 | **Tenant addresses and white label.** Each tenant gets `slug.<our-domain>`; optional custom domain; tracking links and emails use the tenant's domain and brand. | A tracking link opens on the tenant's own domain with its logo |
| S-7 | P1 | **Platform super-admin console.** Expanded into its own phase (3P) below: licences, client setup, activity, M-Pesa linking, billing, and the on/off switch. | See Phase 3P |
| S-8 | P0 | **Per-tenant secrets and integrations.** Each tenant stores its own payment, SMS, and webhook credentials in the secret manager; the platform never reads or logs them. API keys are per tenant and per merchant, hashed. | Tenant A's Tingg credentials cannot be used for tenant B's payments |
| S-9 | P1 | **Per-tenant roles.** Roles and permissions defined per tenant (default set provided), checked on the server. Builds on T3-2. | A tenant admin can create a custom role; it applies only inside that tenant |
| S-10 | P1 | **Data rights and backups.** Per-tenant export, deletion on request, and restore. | Tenant export contains only its data; deletion removes it everywhere including backups schedule |
| S-11 | P1 | **Fair use and monitoring.** Per-tenant rate limits, cost and usage dashboards, alerts for noisy tenants. | One tenant's bulk import cannot slow another tenant's riders |
| S-12 | P2 | **Localisation per tenant.** English and Swahili first; per-tenant language and date/number formats; templates translated. | Switching a tenant's language changes UI, SMS, and tracking page |

**Gate 3S:** a second tenant is created from scratch through onboarding, runs a full order journey, and the cross-tenant test suite is green.

### Phase 3P — Platform admin console (the vendor's control room)

**Goal:** a separate, locked-down application used only by **our staff** to sell, activate, set up, watch, bill, and if necessary switch off client companies. Clients (tenants) never see it. It is a different app and a different sign-in from the courier admin portal, with its own roles and its own audit log.

**Key point on 8-digit licences.** An 8-digit code has only 100 million possibilities, which an automated script can try quickly. So the code is only an **activation key**, never the thing that holds the entitlement. The rules below make it safe:

- Generated with a cryptographically secure random generator, never sequential or based on the client name; the last digit may be a check digit so typing errors are caught before a lookup.
- Stored only as a keyed hash (HMAC), shown once at creation, never retrievable afterwards.
- **Single use** by default, with an expiry date (for example 30 days to activate) and bound to a plan, a client record, and optionally the e-mail or phone of the person who will activate.
- Activation attempts are rate-limited per device and per address, with lock-out after repeated failures and alerts to us.
- A licence only starts the tenant. Whether the tenant may keep using the service is decided by its **licence record on the server** (status, plan, paid-until date), checked on every request.

**[DECISION]** Hosted or self-hosted. The plan assumes **we host it** (clients sign in to our service). That is the only setup where we can reliably switch a client off. If a client could run its own copy, a licence check can be removed from that copy, so switching off would not be dependable.

| ID | Pri | Task | Acceptance criteria |
|----|-----|------|---------------------|
| P-1 | P0 | **Separate platform app and staff accounts.** Own sign-in with mandatory two-step verification; staff roles: Owner, Billing, Support (read plus impersonate), Read-only. Every action written to a platform audit log. | A courier admin cannot reach the platform app; a Support user cannot change billing; every action is logged with who, what, and when |
| P-2 | P0 | **Licence generator.** Create licences one at a time or in bulk: choose plan, term, features, activation expiry, optional client. Revoke, regenerate, extend, or transfer a licence. Export a batch for resellers. Rules above enforced. | Codes are 8 digits, unique, random, shown once; a used, expired, or revoked code is refused with a generic message; 1,000 wrong guesses from one source are blocked |
| P-3 | P0 | **Activation flow.** The client enters the code in the sign-up wizard (S-3). The server checks it and creates the tenant on the licensed plan with a first admin. | A valid code creates a working workspace in under 10 minutes; the same code cannot be used again |
| P-4 | P0 | **Client directory and setup.** List of all clients with plan, status, paid-until, rider and merchant counts, last active. Create a client for them (company details, contacts, country, currency), apply a setup checklist (brand, zones, status workflow, first merchant, first rider, M-Pesa linked, test order). Notes and tags per client. | A client can be fully set up from the console without touching the database; checklist shows what is missing |
| P-5 | P0 | **Link the client's M-Pesa and payments.** Per client: paybill or till number, Daraja or Tingg credentials, callback URL, environment (test or live). Credentials go to the secret store (S-8), never shown again. A "test connection" button sends a 1-shilling request and confirms the callback arrives. Switch the payment link on or off per client. | A client with an invalid key is told exactly what failed; secrets never appear in the console, logs, or exports; a client's payments can only use that client's credentials |
| P-6 | P0 | **Subscription billing and payment matching.** Each client has a billing account: plan price, invoice date, paid-until date. Clients pay us by **M-Pesa paybill, Tingg, or bank transfer**. For paybill and Tingg, the provider's payment confirmation is matched automatically to the client (account number = client code) and extends the paid-until date. For bank transfers, staff record the payment with proof (or import the bank statement) and the same extension applies. Invoices and receipts generated. | A test payment from a client's phone extends its paid-until date by the right period with no manual step; a wrong or duplicate payment lands in an exceptions list |
| P-7 | P0 | **Licence state machine and the on/off switch.** States: `trial` → `active` → `grace` (overdue, still working, warnings) → `suspended` → `cancelled`. Transitions happen automatically from the paid-until date, and can be overridden by staff with a reason. See the rules below. | A client that has not paid moves to grace and then suspended on the configured days with no staff action; staff can switch it back on in one click; every change is audited |
| P-8 | P1 | **Reminders and dunning.** Automatic SMS and e-mail before expiry, on the due date, and during grace; an in-app banner for the client's admins. Templates editable by us. | Reminders go out once per stage; stop automatically after payment |
| P-9 | P0 | **Client activity view.** Per client: sign-ins, active users, orders created and delivered per day, riders active, payments collected, SMS used, failed imports, errors, last activity time; trend charts; usage against plan limits, **including database and file space used per client (see section M in Phase 3H)**. Platform-wide dashboard: active clients, new this month, monthly recurring revenue, overdue, churn, top and quiet clients. | Figures match the client's own reports for a test day; a client with no activity for N days is flagged |
| P-10 | P1 | **Alerts and health.** Alert on: payment failures, error spikes, a client near or over its limits, a client gone quiet, repeated failed activations, suspicious sign-ins. | Each alert type can be triggered in a test and reaches the right staff |
| P-11 | P1 | **Plans and features.** Create and edit plans (price, limits, included features); feature flags per client (rider app, Tingg, API, SMS credits, white-label); change a client's plan with pro-rata rules. | Turning a feature off hides it and blocks its server calls for that client only |
| P-12 | P1 | **Support tools.** Impersonate a client user (time-limited, reason required, visible in the client's own audit log); send a broadcast or in-app announcement to chosen clients; support notes and ticket links. | Impersonation ends automatically; the client can see it happened |
| P-13 | P1 | **SMS credits and usage billing.** Per-client SMS balance; top-up; usage invoiced or deducted; sending blocked at zero. | A client at zero credit cannot send SMS; order flow is not blocked |
| P-14 | P2 | **Client lifecycle.** Export a client's data, cancel, and delete after a retention period; restore from backup; transfer a client between plans or resellers. | Export contains only that client's data; deletion is irreversible and audited |
| P-15 | P2 | **Resellers and partners.** Optional reseller accounts who can issue licences and see only their own clients, with commission reports. | A reseller cannot see another reseller's clients |

**What "switch off" does (rules to confirm [DECISION]).** Switching a client off must be firm but fair, because it affects real parcels and real customers:

| State | Courier staff | Riders | Customers tracking parcels |
|-------|---------------|--------|----------------------------|
| **Active / trial** | Full access | Full | Full |
| **Grace** (overdue, for example 7 days) | Full access with a warning banner | Full | Full |
| **Suspended** | **Read-only**: can view, export, and pay; cannot create orders, dispatch, import, or send SMS | Can finish parcels already on their run, no new runs | Tracking keeps working; online payment keeps working so customers are not harmed |
| **Cancelled** | Sign-in shows "contact billing"; data export available for a set number of days | Signed out | Tracking shows a neutral message |

Data is never held hostage: even when suspended, the client can export their own data. Switching off is checked **on the server** on every request, so it cannot be bypassed from the browser.

**Gate 3P:** the full life of one test client runs end to end with no manual database work: generate a code → client activates → staff finish setup and link M-Pesa → client pays the subscription → client stops paying and is moved to grace and then suspended automatically → client pays again and is back on within a minute → activity and audit log show every step.

### Phase 4 — Cellulant (Tingg) payment integration

See Part 5 for the design. In a SaaS product, **each tenant uses its own Tingg account** by default, so the platform never holds a tenant's money (S-8). Tasks:

| ID | Pri | Task | Acceptance criteria |
|----|-----|------|---------------------|
| T4-0 | P0 | **Account and decisions.** Obtain Tingg sandbox and live credentials; confirm the product version (Express vs Custom Checkout), enabled payment methods (M-Pesa, Airtel, cards), fee schedule, settlement account, and whether Tingg Payouts will be used for remittances. **[DECISION]** SaaS model: (a) each tenant brings its own Tingg account (recommended, simplest, platform never holds funds), or (b) the platform holds one Tingg account and splits settlement to tenants (needs Tingg's written approval and may carry regulatory duties). | Written confirmation of each; credentials stored in secret manager per tenant, not in the repo |
| T4-1 | P0 | **Payments ledger.** A persistent `payments` collection: provider, internal reference, provider reference, order(s), amount, currency, status, raw callback, timestamps. | Every attempt has one row; rows are never deleted |
| T4-2 | P0 | **Provider abstraction.** `PaymentProvider` interface with the existing Daraja STK and a new Tingg implementation, so the UI does not care which is used. | Switching provider by configuration works in tests |
| T4-3 | P0 | **Create payment (server).** Endpoint that validates the order and amount **on the server**, creates a unique merchant transaction reference, calls Tingg, and returns a checkout link or triggers the prompt. | Amount cannot be changed from the browser; reference is unique and stored before the call |
| T4-4 | P0 | **Callback (IPN) handler.** Public endpoint that validates the notification, checks reference, amount, currency, and status, applies it once (idempotent), updates the order's collected amount, and acknowledges as Tingg requires. | Replaying the same callback does not double-credit; wrong amount is flagged, not applied |
| T4-5 | P0 | **Status query and reconciliation.** Scheduled job queries Tingg for payments stuck in pending and corrects them; manual "re-check" button for finance. | A payment whose callback was lost is settled within the job interval |
| T4-6 | P1 | **UI.** "Pay now" on the tracking page, customer portal, driver screen (send prompt to customer), and admin order page; clear states: pending, paid, failed, expired. | Each state is visible and correct in a sandbox test |
| T4-7 | P1 | **Fees and settlement.** Record Tingg fees per payment and settlement batches; reconcile Tingg settlement reports with the payments ledger. | Finance can see gross, fee, net per payment and a daily match report |
| T4-8 | P2 | **Refunds.** Initiate a refund through Tingg for a paid order that is cancelled or returned; record it. | Refund appears in the ledger and on the order |
| T4-9 | P2 | **Merchant payouts via Tingg.** Pay approved remittance batches to merchants (M-Pesa/bank) and store the result on the batch. Requires T4-0 confirmation. | A paid batch has a provider reference; failure leaves the batch unpaid |
| T4-10 | P1 | **Go-live.** Switch to live credentials after the sandbox test script passes; monitor the first day's payments. | Live test payment of a small amount succeeds, reconciles, and is refunded |

**Gate 4:** the sandbox test script in section 5.6 passes in full.

### Phase 4R — Rider app

**Goal:** a phone app riders use all day: get the run, navigate, deliver, collect money, prove delivery, and hand over cash. Works on poor networks.

**Recommended approach [DECISION]:** build it as an installable **Progressive Web App (PWA)** in the same Angular codebase (shared models, services, and tenant branding), as a separate lightweight app so it loads fast on cheap phones. If app-store presence or reliable background location is needed, wrap it with Capacitor later. A PWA gets camera, barcode scanning, location, and offline storage from the browser; background location on iPhone is the main limit.

| ID | Pri | Task | Acceptance criteria |
|----|-----|------|---------------------|
| R-1 | P0 | **App shell.** Separate Angular app (e.g. `apps/rider`) sharing the core library; installable PWA; tenant branding; English and Swahili; large touch targets; low-data mode. | Installs to the home screen; first load under 3 s on a mid-range phone on 3G (measured) |
| R-2 | P0 | **Rider sign-in.** Phone number with PIN or one-time code; tenant resolved from the invite link; device-bound session; admin can disconnect a rider. | A rider from tenant A cannot sign in to tenant B; a disabled rider is signed out |
| R-3 | P0 | **Today's run.** Parcels assigned to me, grouped by zone and ordered by route; accept the run; counts for to-deliver, delivered, failed, cash expected. | List matches the dispatch sheet exactly |
| R-4 | P0 | **Parcel screen.** Customer name, address, notes, amount due; one-tap call, SMS, WhatsApp, and open in Google Maps or Waze. Phone numbers are masked in the UI where the tenant wants it. | Each action opens the right app with the right data |
| R-5 | P0 | **Delivery outcome (T2-1).** Delivered requires COD amount and method; Failed requires a reason; Rescheduled picks a date. | Cannot finish a parcel with required fields missing |
| R-6 | P1 | **Proof of delivery (T2-2).** Photo, recipient name, and optional one-time code sent to the customer; stored with time and location. | POD is attached to the order and viewable by admin and merchant |
| R-7 | P0 | **Collect payment.** Cash entry; or "Send payment request" to the customer's phone through Tingg (T4-6); shows paid when the callback arrives. | Rider sees the payment turn paid without refreshing |
| R-8 | P1 | **My cash.** Cash expected, collected, handed in, and balance for today and this week. Handover is confirmed by finance (T1-4). | Totals equal the finance view for the same rider |
| R-9 | P1 | **Scan.** Scan waybill barcode to confirm pick-up from the hub and to mark return-in (T2-4). | Wrong parcel gives a clear error and is logged |
| R-10 | P0 | **Offline mode.** Run, parcels, and outcomes work offline; actions queue and sync in order; conflicts resolved by server time with a visible notice. | Airplane-mode test: 10 deliveries recorded offline all appear once after reconnect |
| R-11 | P1 | **Location sharing.** With the rider's consent, send location while on a run (every 30–60 s) so clients can see the rider and dispatch can see the fleet. Stops when the run ends. | Battery use measured; location stops at run end |
| R-12 | P1 | **Notifications.** Push for new or reassigned parcels and messages from dispatch. | A reassigned parcel appears on the rider's phone within 30 s |
| R-13 | P2 | **Shift and incident reporting.** Start and end shift; report accident, theft, customer abuse, with photo. | Reports reach dispatch immediately |
| R-14 | P2 | **Rider performance.** Own stats: deliveries, success rate, ratings. | Matches the management report |

**Gate 4R:** a rider completes a 10-parcel run on a real phone, including two failures, one partial payment, and a connection drop.

### Phase 4C — Client tracking app

**Goal:** customers know where their parcel is without calling anyone, can pay, and can adjust delivery. It is the face of the tenant's brand, so it must be fast, safe, and clear. The same app serves three groups: **recipients** (the customers receiving parcels), **merchants** who want a link to share, and **tenants** who want to white-label it.

**Recommended approach [DECISION]:** an installable, public **PWA** at the tenant's address (S-6), with no sign-in required for a single parcel. A customer account (phone plus one-time code) shows all parcels for that number.

| ID | Pri | Task | Acceptance criteria |
|----|-----|------|---------------------|
| C-1 | P0 | **Track by link or number.** Open from the SMS link (T3-7 token) or type the waybill number plus phone digits; clear timeline from order placed to delivered; plain-language status. | A wrong number or token gives a generic "not found", never a hint about which part was wrong |
| C-2 | P0 | **Privacy by design.** Show only what the recipient needs: first name, status, delivery area, rider first name. Never show other parcels, full phone, or merchant's internal notes. Rate-limit lookups. | Automated test: public response contains none of the hidden fields; repeated guessing is blocked |
| C-3 | P1 | **Live map and ETA.** While the parcel is out for delivery, show the rider's approximate position and a time window. Hidden before dispatch and after delivery. | Map appears only in the out-for-delivery state; position age under 2 minutes or shown as "last seen" |
| C-4 | P0 | **Pay now (T4-6).** Pay the balance by M-Pesa, Airtel, or card through Tingg; show pending, paid, failed. The page reads status from the server, not from the URL. | Paying in sandbox updates the page and the order without manual refresh |
| C-5 | P1 | **Self-service changes.** Request reschedule, change delivery address or phone, or ask to hold the parcel; goes to the call centre queue (T2-6) as a request, not an instant edit. | Request appears in the confirmation queue with the customer's wording |
| C-6 | P1 | **Notifications.** SMS or WhatsApp on key events and optional web push; customer can opt out. | One message per event; opt-out respected |
| C-7 | P1 | **Delivery confirmation and rating.** Show POD summary and ask for a 1–5 rating and comment; low ratings alert the tenant. | Rating stored against the order and rider; low rating creates an alert |
| C-8 | P1 | **My parcels.** Phone plus one-time code shows all current and past parcels for that number (replaces the weak phone-only match, T3-6). | Cannot see another number's parcels; code expires in minutes |
| C-9 | P2 | **Merchant tracking page and embed.** Merchants get a branded tracking link and a small snippet for their website. | Link and snippet work on a sample shop site |
| C-10 | P2 | **Accessibility and language.** English and Swahili; readable on small screens and slow connections. | Passes basic accessibility checks; page under 150 KB on first load |

**Gate 4C:** a test parcel is tracked from placement to delivery on a phone by someone outside the team, paid for through Tingg sandbox, and rated.

### Phase 5 — Full system verification and handover

| ID | Pri | Task | Acceptance criteria |
|----|-----|------|---------------------|
| T5-1 | P0 | **Regression suite.** Automated tests for every phase's acceptance criteria; `npm run verify:all` updated. | All green in CI |
| T5-2 | P0 | **Role walk-through.** Run the full journey as admin, merchant, driver, manager, and customer; record screenshots. | Checklist in `QA-READINESS.md` signed off |
| T5-3 | P1 | **Load check.** About 300 concurrent users and 10,000 orders; list pages under 2 seconds. | Measured results recorded |
| T5-4 | P1 | **Documentation and training.** User guide per department; admin runbook (backups, restore, secrets, incident). | Each department has a one-page guide |
| T5-5 | P1 | **Pilot.** Run with one real merchant for one week alongside the old process; compare parcel counts and cash. | Zero unexplained differences, or each one explained and fixed |

---

### Phase N — Notifications, webhooks and live app updates (owner request, 9 December 2026)

The owner wants three things on top of the rider and client apps: **push notifications**, **webhooks**, and **a way to update the Android app while someone is using it**.

| ID | Pri | Task | Acceptance criteria |
|----|-----|------|---------------------|
| N-1 | P0 | **Notification service (one door).** A server-side service that decides who is told what (rider: new assignment, order changed or cancelled; customer: out for delivery, delivered, failed; merchant: delivered, remittance paid; admin: failed deliveries, quota warnings, licence changes) and sends by channel: push, SMS/WhatsApp, email. Each message is logged per tenant. | One event produces the right messages on the right channels; a failed channel is retried and logged |
| N-2 | P0 | **Push notifications.** Web Push for the PWAs and Firebase Cloud Messaging for the Android app. Device tokens saved per user and per company, removed when they sign out or the token expires. Users can switch categories on or off. | A rider with the app closed gets a notification within seconds of an assignment; opting out stops it |
| N-3 | P1 | **Webhooks (outgoing) — finish and harden.** The subscription screen and delivery log already exist in the demo. Make them real: signed requests (HMAC with a per-subscription secret), retries with back-off for 24 hours, a delivery log with replay, an event catalogue (order created, status changed, delivered, failed, remittance paid), and per-company limits. | A receiver can verify the signature; a down receiver gets retries; replay works |
| N-4 | P1 | **Webhooks (incoming).** Keep the existing merchant order webhook; add Tingg payment callbacks to the same verified, idempotent entry point (see Phase 4). | Repeated or forged calls change nothing |
| N-5 | P0 | **Live updates for the rider app (web part).** The rider and client apps are PWAs with a service worker. Each release is published with a version number. A running app checks for a new version in the background and, when one is ready, shows "Update available — Reload" (never reloads in the middle of a delivery form; applies on the next safe moment or when the rider taps). A server switch can **force** an update for a broken version. | Publish a new version while a test phone has the app open; the phone shows the prompt within minutes and runs the new version after reload; the forced update blocks the old one |
| N-6 | P1 | **Android packaging.** Wrap the rider PWA as an Android app (Trusted Web Activity or Capacitor). Because the app loads our hosted web code, most updates need **no Play Store release**. Store releases are only needed for native changes (permissions, push plugin, icon). The app checks a minimum supported version from the server and asks to update from the Play Store when the native shell is too old. | A web change reaches installed phones without a store release; an old native shell is told to update |
| N-7 | P1 | **Safe release process.** Staged rollout (for example 10% of riders first), a kill switch, and rollback to the previous version in one step. Database changes are backward compatible for one version, so riders on the old version do not break. | A bad release can be stopped and rolled back without losing data |
| N-8 | P2 | **Offline queue for riders.** Delivery outcomes recorded without signal are stored on the phone and sent when the connection returns, with the original time. Pairs with N-5 so an update never discards the queue. | Airplane-mode delivery syncs correctly after an app update |

**Notes**
- Push needs Firebase Cloud Messaging and a server to send it, so the **Blaze plan** is required (already assumed for Cloud Functions).
- SMS/WhatsApp sending needs a provider account (for example Africa's Talking) and costs money per message.
- "Update while someone is using it": the safe pattern is *prompt, then apply at a calm moment*. Forcing a reload mid-delivery can lose typed cash amounts; N-8 protects against that.

## 5. Cellulant (Tingg) integration design

### 5.1 What Cellulant provides

Cellulant's Tingg platform offers hosted checkout for card and mobile-money payments, a status query, refunds, and payouts. Its developer documentation describes two ways to take payments: **Express Checkout** (customer is sent to a hosted page) and **Custom Checkout API** (your own screens). Both use a callback URL for final status. See the [Tingg developer portal](https://docs.tingg.africa/docs/developer-portal) and the [Express Checkout guide](https://docs.tingg.africa/docs/checkout-v3-express-checkout).

Facts taken from those pages (verify again when building, since providers change them):

- The flow runs: authenticate → post the checkout/charge request → implement the callback URL → query request status → refund if needed ([developer portal](https://docs.tingg.africa/docs/developer-portal)).
- Tingg posts the final transaction status to your callback URL. It expects an acknowledgement, and retries about every 30 seconds for 24 hours until it gets one ([callback docs](https://docs.tingg.africa/docs/callback)).
- Express Checkout takes a `callback_url` for the server notification and a `success_redirect_url` for the customer ([Express Checkout guide](https://docs.tingg.africa/docs/checkout-v3-express-checkout)). The Express webhook page says the callback fires once the customer has paid in full ([webhook guide](https://docs.tingg.africa/docs/checkout-v3-implement-webhook-via-callback-url)).
- An OpenAPI mirror lists `api-approval.tingg.africa` as sandbox and `api.tingg.africa` as production ([apis.io Express Checkout spec](https://apis.io/apis/cellulant/cellulant-express-checkout-api/)). **[VERIFY]** against the official site before use.

Details I am **not** sure of and will confirm from the docs and the Tingg account manager: the exact request and response fields, how the callback is signed or authenticated, the acknowledgement body, token expiry, and which product version our account uses.

### 5.2 Why Tingg alongside the existing M-Pesa Daraja code

- One integration covers M-Pesa, Airtel Money, and cards, so customers choose how they pay.
- The existing Daraja STK code stays as a fallback and as the provider abstraction's first implementation (T4-2).
- **[DECISION]** whether Tingg replaces Daraja or both stay available. Both are supported by the design.

### 5.3 Proposed flow (Express Checkout, simplest and safest first)

```
Customer / driver / admin           QBC app                QBC server (Functions)            Tingg
        |  Pay now (order X)  --->   |                            |                              |
        |                            |  POST /v1/payments  ---->  | validate order + amount      |
        |                            |                            | create payments row (pending)|
        |                            |                            | request checkout  ---------> |
        |                            |  <---- checkout link ----  | <---- link / request id ---- |
        |  <---- opens link ---------|                            |                              |
        |  pays on Tingg (M-Pesa / card)  ----------------------------------------------------->  |
        |                            |                            | <---- callback (final status)|
        |                            |                            | verify, apply once (idempotent)
        |                            |                            | update order + ledger        |
        |                            |                            | ---- acknowledge ----------> |
        |  <-- redirect to success page; page re-reads payment status from QBC, not from the URL --|
```

Rule: **the redirect is never proof of payment.** Only the verified callback, or a status query to Tingg, can mark a payment as paid.

### 5.4 Server design

New files under `functions/src/payments/`:

| File | Purpose |
|------|---------|
| `payment-provider.ts` | Interface: `createPayment`, `queryStatus`, `refund`, `verifyCallback` |
| `tingg-provider.ts` | Tingg implementation (auth token, create, query, refund) |
| `daraja-provider.ts` | Wrap the existing Daraja STK code in the same interface |
| `payments-routes.ts` | `POST /v1/payments`, `GET /v1/payments/:id`, `POST /v1/webhooks/tingg/callback`, `POST /v1/payments/:id/recheck` |
| `payments-store.ts` | Read/write the `payments` ledger (Firestore, not memory) |
| `reconcile.ts` | Scheduled job for stuck payments and settlement matching |

Endpoints and checks:

- **Create:** requires an authenticated user allowed to collect on that order. Amount is taken from the order's balance due on the server. Rejects if the balance is zero, the order is cancelled, or a payment is already pending (unless expired).
- **Callback:** verify the notification as Tingg specifies; look up the payment by our merchant transaction reference; compare amount and currency with the ledger; apply only if status is still pending; store the raw payload; acknowledge. Unknown reference or mismatched amount → store as an exception for finance, do not apply.
- **Idempotency:** a unique key per payment; processing is wrapped in a transaction so a replay cannot add the amount twice.
- **Partial payments:** supported because COD already tracks `codPaidAmount`; the ledger sums only confirmed payments.
- **Secrets:** client ID/secret and any signing keys live in the secret manager (Firebase secrets), never in the Angular bundle or the repository. In the SaaS model they are stored **per tenant** (S-8) and loaded by the tenant resolved on the server.
- **Callback routing:** the callback URL carries an opaque per-payment reference, so the server can find the tenant and payment without trusting the request body. Each tenant's credentials are used to verify and query its own payments only.

### 5.5 Data model

`payments/{paymentId}`: `orgId`, `saleId` (or `saleIds`), `provider` (`tingg` | `daraja`), `merchantTxnRef` (unique), `providerRef`, `amount`, `currency`, `method` (`mpesa` | `airtel` | `card` | `unknown`), `status` (`created` | `pending` | `paid` | `failed` | `expired` | `refunded` | `exception`), `payerPhone`, `fee`, `rawCallback`, `createdBy`, `createdAt`, `paidAt`.
`Sale` gains `codCollectedAmount`, `collectionMethod`, `collectedAt` (T1-2) and a derived paid state.

### 5.6 Sandbox test script (Gate 4)

1. Pay the exact balance → order shows paid, ledger row `paid`, collected amount equals balance.
2. Pay a partial amount (if supported) → balance reduces, order stays unpaid.
3. Customer cancels on the Tingg page → row `failed` or `expired`, order unchanged.
4. Replay the same callback three times → amount credited once.
5. Callback with a different amount → flagged as exception, nothing credited.
6. Callback lost (blocked) → recheck job settles it within the job interval.
7. Tamper with the amount in the browser request → server ignores it.
8. Two quick "Pay now" clicks → one active payment.
9. Refund a paid order → ledger shows refunded, collected amount reduces.
10. Restart the server between create and callback → payment still settles.

---

## 6. Order of work and rough effort

| Phase | Scope | Rough effort* |
|-------|-------|---------------|
| 0 | Baseline and tests | 1–2 days |
| 1 | Finance correctness | 1–2 weeks |
| 2 | Operations by department | 3–4 weeks |
| UX | Premium interface and design system (done together with D-2 across about 50 screens) | 4–6 weeks |
| 3 | Security and production readiness | 2–3 weeks |
| 3H | Database interface (D-1 to D-12), Firebase adapter, hosting, storage metering | 5–7 weeks (D-1 to D-9 about 3–4 weeks; the async conversion of 54 files is the largest piece) |
| 3S | SaaS multi-tenancy | 3–5 weeks |
| 3P | Platform admin console (licences, clients, billing, on/off) | 4–6 weeks |
| 4 | Cellulant integration | 2–3 weeks (depends on Tingg account approval time) |
| 4R | Rider app | 4–6 weeks |
| N | Notifications, webhooks, live app updates | 3-4 weeks (after the rider app exists) |
| 4C | Client tracking app | 3–4 weeks |
| 5 | Verification, pilot, handover | 1–2 weeks |

\*Estimates for one developer; they are guesses, not commitments.

**Recommended order:** 0 → 1 → the database interface (D-1 to D-9) and Phase 3 together (T3-4 becomes the Firebase adapter and is tenant-aware) → 3S → 3P → 2, 4, 4R and 4C. Phase 3P comes straight after 3S because we should not hand the product to a second company before we can activate, bill, and switch it off. A first version of P-1 to P-4 and P-7 can ship before the rest of 3P. Phases 2, 4, 4R and 4C can run in parallel once 3S is done, because they all need real authentication, a real database, and tenants. Do not start Phase 4 before 3 and 3S: payments must not be stored in server memory, and each payment must belong to a tenant. The rider and client apps can be designed earlier, but they should not go live before 3S.

## 7. Decisions needed from the owner

1. **Remittance formula (F-01):** confirm which fees are deducted from the merchant's payout.
2. **Tingg vs Daraja:** replace M-Pesa Daraja, or offer both?
3. **Tingg account:** who holds the account, and has the sandbox been issued? Is Tingg Payouts wanted for merchant remittances?
4. **Dispatch (F-14):** may confirmed orders go straight to dispatched, or must they pass through picking and packing?
5. **Parcel Grid:** share a link or screenshots if you want this plan compared with it.
6. **Real operating rules:** return attempts allowed, return fee, driver cash handover deadline, shortage policy.
7. **Priority:** payment integration first, or finance and operations fixes first? (This plan recommends fixes first, because Tingg is only useful once collected amounts are recorded correctly.)
8. **Branding limits:** may tenants pick any colour and logo, or should the platform restrict choices (for example a "Powered by" footer on the Starter plan, removable on higher plans)?
9. **SaaS pricing and billing:** plan limits and prices, and how tenants pay us. Free trial length?
10. **Tenant payments:** each tenant brings its own Tingg account (recommended), or the platform collects and splits?
11. **App technology:** PWA first for riders and clients (recommended), or native store apps from the start?
12. **Domains:** which product domain, and will tenants be allowed custom domains?
13. **Existing customer:** is QuickBox itself the first tenant, and do its current data and branding migrate into the multi-tenant system?
14. ~~Hosted or self-hosted~~ **Answered: you host it.** Starting on a free tier with Firebase or Supabase; recommendation and free-tier limits are in Phase 3H. **Database decision: keep Firebase, with a database interface so another (such as Supabase) can be plugged in later (Phase 3H, D-1 to D-12).** Still to confirm: that screens call only our API and never the database directly (design rule 9), and the date you will attach the Blaze billing card with a spending cap (Firebase's free plan cannot run server code).
15. **Licence rules:** one-time activation code, or a renewable one? Code lifetime before activation? Should codes be sold through resellers?
16. **Overdue policy:** how many days of grace, what suspended clients can still do, and how long data is kept after cancelling (see the table in Phase 3P).
17. ~~How clients pay us~~ **Answered: Tingg, M-Pesa paybill, or bank transfer** (see P-6). Still to confirm: billing period (monthly, quarterly, yearly), who issues tax invoices, and how bank payments are confirmed (staff enter them with proof, or import the bank statement).
18. **Free-tier limits:** what quota does a trial client get (the platform's free space is shared by everyone), and what happens at 100%? The plan proposes blocking new uploads and imports only (M-4).
19. **Design direction:** do you have a reference (a website or app you admire), brand guidelines, or a preferred look (formal and dark, light and airy)? Should the platform's own look be neutral so each client's brand leads?
20. **Date format for imports:** day/month for Kenyan merchants (the evidence in the real file supports this), set per company, with day/month as the default?

---

## 8. Definition of done (every task)

- Acceptance criteria demonstrated, not just coded.
- Unit tests added or updated; `npm run build` and the test suite pass.
- No new demo-only behaviour presented as live.
- Money and status changes write an audit entry with the real user.
- `docs/` updated; the task marked done in this document.

**Status update (9 December 2026, later):** Done and covered by tests (117 pass, 0 skipped): T0-3 formatting; T3-7 unguessable tracking tokens and a private public tracking page (first name + initial, masked phone, area only); T1-1 remittance formula (net = collected COD − delivery fees − COD fee, matching the seeded demo batches; negative net allowed); T1-2 collected-cash fields; T1-3 batch lifecycle (orders locked on save, mark paid with reference, reverse with reason); T1-8 lite audit log with the real signed-in user (admin "Audit log" page); T2-1 driver must enter cash collected (reason if short) and a reason for failures; T2-5/T2-6 returns queue (receive back / re-attempt) and the existing status-transition gate. Defaults applied for owner decisions: delivery fees are deducted from remittance; ambiguous slash dates read day/month. Not started: D-1..D-12 async database interface and Firebase adapter, Phase 3 auth/security, multi-tenancy, platform admin console, Cellulant Tingg (needs the owner's Tingg credentials), rider and client PWAs, UI redesign, warehouse stock decrement on checkout.

**D-1 status (9 December 2026):** Done in part. `packages/data-core` holds the async ports (repositories, query/page/aggregate model, transactions, files, auth, realtime, usage meter, scheduler, capability flags), a reference memory adapter with all-or-nothing transactions, and a contract test list that every adapter must pass. It builds on its own (`npm run build:data-core`) with no Firebase, Supabase or Angular imports, and the Angular app compiles against it through the `@qbc/data-core` path. **Not done yet:** `functions/` does not import it yet, and the package does not yet contain the entity types (they still live in `src/app/core/models`). Both belong with D-2/D-6.

**D-2 status (9 December 2026):** Started, not finished. Chosen route: an `AsyncDataService` bridge (`src/app/core/services/async-data.service.ts`) gives every `DataService` method as a Promise (business-rule errors become rejections), so screens can be migrated one page at a time while the app keeps working. Migrated so far: Remittances page and its preview dialog, Returns, Audit log, Driver inbox. About 41 other screens still call `DataService` synchronously. Final step, once every screen is migrated: make `IDataStore`/`DataService` internally async on top of `@qbc/data-core` and delete the bridge. 128 tests pass.

**D-2 status update (9 December 2026, later):** All screens except Admin → Settings (a memory-database diagnostics page that is tied to the demo backend) now use the asynchronous bridge. Still on the synchronous `DataService`: five core services (`auth`, `communications`, `mpesa`, `print`, `shop-cart`). They must be converted before the data layer underneath can become truly async, and then the bridge can be removed. The app builds and 128 tests pass. The owner's new requirements (push notifications, webhooks, live Android updates) are recorded as Phase N.

**D-2 status update (9 December 2026, end of day):** All screens and all core services (auth, communications, mpesa, print, shop-cart, bulk import) now reach data only through the asynchronous bridge. Print pages wait for data before auto-printing. The bridge's `Async<T>` type uses `Awaited`, so when `DataService` itself later becomes async over a real adapter, no screen or service has to change. **Left for D-4/D-5:** the inside of `DataService` and `IDataStore` are still synchronous over the in-memory store, and Admin → Settings (memory diagnostics) still uses `DataService` directly by design. Those two are the next step: rewrite `DataService` on top of `@qbc/data-core` repositories together with the transaction work (D-4) and the service layer (D-5), because they change the same code. 128 tests pass.

**D-4 / D-5 status (9 December 2026):** Done for the money steps. `src/app/core/domain/money-rules.ts` holds the money rules as pure functions (collected cash, balance due, delivery and failure outcomes, remittance totals, batch lock, paid and reversed rules) and `money-service.ts` runs delivery, failure, remittance save, mark-paid and reversal inside transactions on the `@qbc/data-core` ports. A test forces a database failure in the middle of saving a batch and shows that no batch, no order lock and no audit entry remain (D-4 acceptance). Rules are tested with no database (D-5 acceptance for money). `DataService` now calls the same rules, so there is one copy of each rule. 153 tests pass. **Not done:** status workflow, dispatch, fees, quotas and licence checks are not yet in the rules layer; `DataService` is not yet built on the repositories (the app still runs on the old store), and `MoneyService` is not yet used by the app. Both come with the adapter work (D-6 to D-9).

**D-7 status — Firestore adapter (9 December 2026):** `packages/adapter-firebase` implements the `@qbc/data-core` ports on Firestore, with no firebase import (an Admin SDK Firestore is passed in). Data lives at `tenants/{tenantId}/{collection}/{id}`, so a company cannot reach another's rows; unsafe tenant ids are rejected. Transactions buffer writes and commit after all reads (Firestore's rule), with read-your-writes inside the transaction. `undefined` fields are dropped. The shared contract passes, and `MoneyService` runs delivery → remittance → paid → reversed on it, with failed transactions committing nothing: 167 tests pass. **Verified against a strict in-memory fake only.** `tools/test-firestore-emulator.ts` runs the same contract against the real emulator; it has **not been run** (no Firebase emulator installed on this machine). Known limits: counts and sums are computed from matching rows (no native aggregates yet); paging uses offset, which Firestore bills for skipped rows; `contains` filters run in memory; Firestore composite indexes are not yet declared for the queries the app will use; no file, auth, realtime or usage-meter adapters yet. Also fixed in `firestore.rules`: `publicTracking` could be listed by anyone (now `get` only), and `tenants/**` is closed to browsers.

**D-6 status — server API (9 December 2026):** Started with the money steps. `functions/src/v2/money-routes.ts` serves `/v2/money/*` on `MoneyService` and the adapter: rider/operations delivery outcomes, and finance remittance preview, save, list, pay and reverse. Every request must carry a signed-in user's token; the company's database is chosen from the verified token, never from the request; roles are enforced by `core/domain/access.ts` (riders only their own orders; only super admin and accountant handle remittances); the server rebuilds every batch itself and ignores any totals the client sends; unexpected errors are hidden from the caller. Shared code is copied into `functions/src/shared` at build time by `tools/sync-shared.mjs` (generated, git-ignored). `tools/test-functions-money-api.mjs` runs 40-odd HTTP checks (sign-in, roles, tenant isolation, business rules, audit names) and is part of `npm run test:functions`. **Not done:** the screens still call the in-browser store, not this API; Firebase custom claims (`tenantId`, `role`, `driverId`, `merchantId`) must be set by the onboarding code that does not exist yet; production wiring (`v2/production.ts`) is untested without a Firebase project. **Finding F-21 (High) — FIXED, see next note:** the existing `GET /v1/orgs/:orgId/sales` and `/sales/:saleId` routes need no sign-in at all, so anyone who knows an organisation id can read its orders (names, phones, addresses). They must be moved behind the same sign-in or removed before any real data is hosted.

**F-21 fixed (9 December 2026):** `GET /v1/orgs/:orgId/sales` and `/sales/:saleId` now need a signed-in user whose company matches the URL. Staff see all of their company's orders, merchant users only their merchant's (any filter they send is overridden), riders only their assigned orders, customers none; an order outside a user's scope looks the same as one that does not exist. `/v1/cache/stats` is super-admin only and `/health` now shows only that the service is up (it used to show order counts, cache state and whether M-Pesa was configured). If sign-in is not configured on the server, these routes answer 503 instead of opening up. The browser's `ServerCacheService` sends the user's token once the Firebase sign-in layer registers a token provider (not built yet; until then, server reads fail closed and the app uses its local data). Covered by 20 more HTTP checks and rule tests: 175 app tests pass. **Still open on the server:** the bulk-import and sheet-sync routes use per-merchant webhook secrets (still a shared secret in the request, no rate limit or signature), and the M-Pesa routes have not been reviewed for caller checks; both go into Phase 3 (T3-x) review.

**UI refresh and runtime brand colour (9 December 2026):** the app now has a glossy look (soft canvas, glass sidebar and top bar, glossy buttons, round icon badges, soft cards) and a single brand colour that drives it. `BrandThemeService` sets `--qbc-primary` (and a readable text colour, white unless that would fall below 3:1 contrast) at start-up; every other shade (highlights, shadows, tints, sidebar, Material buttons, fields, toggles, tabs) is derived from it in `styles.scss`. Admin → Settings has the picker with presets, a custom colour and reset. Verified in a real browser on 31 screens across all portals at desktop (1366) and phone (390) widths: no console errors, no sideways overflow, no unrendered icons; screens fixed along the way: the orders table overflowing its card (Product cell out of table layout, Actions now stick to the edge on desktop and scroll with the row on phones), the account pill, link-style buttons showing dark text, remittance statuses as chips, nested cards. **Not done (belongs to 3S):** the colour is stored per browser, not per company, and there is no logo upload yet; saving it on the company record and applying it for each tenant at sign-in comes with the multi-tenant brand studio. PDFs and printed waybills still use the fixed orange.

**Typography, dashboard and report charts (9 December 2026):** chose the light analytics-dashboard direction (large readable figures, trend chart, status breakdown, recent activity) as the best fit for courier and COD work from the Dribbble dashboard-ui tag (closest shot: a shipment-tracking dashboard); the designs themselves were not copied. **Type system:** Inter for text, Urbanist for headings and figures, normal letter-spacing everywhere (Material's default tracking made form text and buttons look stretched), tabular figures in tables and stat cards. **Money:** every amount now prints as "KSh 19,400" (non-breaking space; it used to run together as "Ksh19,400") through one `currency` pipe replacement used by all 23 components. **Dashboard:** adds orders-this-week bars, an order-status pie, recent orders and rider workload. **Reports:** adds a period filter (7 days, 30 days, all time), five KPIs, and charts: orders per day (bars), orders by status (pie), COD value by merchant (pie), busiest zones (bars), delivered by rider (bars) and failed-delivery reasons (pie), above the existing exports. Charts are plain SVG and CSS in `shared/charts` (no library). 190 app tests pass; all portals re-checked at desktop and phone width with no errors or sideways overflow. **Known limits:** demo data is small (all orders on one day), so charts look sparse until real volume; the charts do not yet drill down into the orders behind a bar or slice, and the PDF/Excel exports do not include them.

**Customer care: tickets, escalation, call logging, agent performance, WebRTC calling (9 December 2026):** the old WhatsApp page is now "Customer care". **Tickets:** categories, priorities with SLA hours (urgent 2, high 8, normal 24, low 72), a full timeline, and escalation agent → supervisor → manager with a required reason; the SLA clock restarts at half the window on escalation, and overdue tickets escalate automatically whenever tickets are read. Rules are pure functions in `core/domain/ticket-rules.ts`, saved through the same store port as everything else. **Call log:** each call now records channel (phone, WhatsApp, in-browser), length and linked ticket. **Agent performance:** `core/domain/agent-stats.ts` gives calls, answer rate, average call length, confirmations, callbacks owed, tickets opened and resolved, escalation rate, average fix time, first-reply time and overdue tickets per agent, with team totals. **WebRTC:** in-browser voice calls with mute, timer and automatic call logging, through a signalling port (`CALL_SIGNALLING`). **Limits:** the shipped signalling adapter is BroadcastChannel, so calls work between tabs of one browser only; calls between devices need a Firestore or WebSocket adapter and a TURN server (not built); there are no call recordings or live queue/IVR yet; tickets are not yet linked from the order page; ticket numbers are counted from the stored list (a server will need a proper sequence). The WebRTC audio path itself was not exercised with a real microphone in testing.

**Warehouse: full stock management (9 December 2026):** the warehouse section is no longer read-only. **Products:** add, edit, activate/deactivate and delete (delete refused while there is stock or order history); SKU must be unique; per-product low-stock alert level with a banner. **Stock:** receive goods (goods-received note with reference), set a counted quantity with a required reason, move stock between bins or warehouses (reserved stock cannot move), remove a line, and a stock-count page that saves only the differences as logged adjustments. **Sites:** add, edit and deactivate warehouses (refused while holding stock); add and delete bins (empty only). **Order link (T2-9):** confirming an order reserves stock from the fullest bins; cancelling releases it; dispatch takes it out; a returned parcel goes back to its bin; an order bigger than stock is refused with the shortfall. Orders are matched to products by SKU (and merchant); lines with no matching product are not stock-managed. **Pick list:** orders to pick with their bins in walking order, start picking, tick items, mark packed. All changes are written to the movement log and the audit log. Rules are pure and tested in `core/domain/stock-rules.ts`. **Known limits:** orders confirmed before this change are reserved when picking starts, not retroactively; the order-import path does not move stock; no barcode scanning, batch/expiry tracking, merchant-only stock view or storage fees yet; one product per goods receipt; the initial JavaScript bundle is about 87 kB over its warning budget.
