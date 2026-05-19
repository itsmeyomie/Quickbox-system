# QuickBox Courier (QBC)
## Business & Product Requirements Document (BPRD)

**Document version:** 1.0  
**Date:** 15 May 2026  
**Product:** QuickBox Courier — Operations & Merchant Platform  
**Stack (target):** Angular · Firebase · Orange brand theme  
**Status:** Foundation document — precedes full application build  

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)  
2. [Vision, Mission & Value Proposition](#2-vision-mission--value-proposition)  
3. [Market & Competitive Context](#3-market--competitive-context)  
4. [Business Model & Revenue](#4-business-model--revenue)  
5. [Stakeholders & User Roles](#5-stakeholders--user-roles)  
6. [Product Scope — Module Overview](#6-product-scope--module-overview)  
7. [Operational Workflows](#7-operational-workflows)  
8. [Functional Requirements by Module](#8-functional-requirements-by-module)  
9. [Non-Functional Requirements](#9-non-functional-requirements)  
10. [Integrations & External Systems](#10-integrations--external-systems)  
11. [Technical Architecture (Angular + Firebase)](#11-technical-architecture-angular--firebase)  
12. [Brand, UX & Design System](#12-brand-ux--design-system)  
13. [Data Model Overview](#13-data-model-overview)  
14. [Security, Compliance & Privacy](#14-security-compliance--privacy)  
15. [Reporting & Analytics](#15-reporting--analytics)  
16. [Implementation Roadmap](#16-implementation-roadmap)  
17. [Success Metrics (KPIs)](#17-success-metrics-kpis)  
18. [Risks & Mitigations](#18-risks--mitigations)  
19. [Assumptions & Dependencies](#19-assumptions--dependencies)  
20. [Glossary](#20-glossary)  
21. [Appendices](#21-appendices)  

---

## 1. Executive Summary

**QuickBox Courier (QBC)** is a cloud-native logistics and order-fulfillment platform designed for courier companies, 3PL operators, and e-commerce merchants in East Africa (primary: Kenya). The system manages the full lifecycle of a shipment—from order intake through warehouse processing, dispatch, last-mile delivery, cash-on-delivery (COD) collection, and merchant remittance.

The platform will be delivered as a **ready-to-use web application** with:

- **Angular** single-page applications for staff, merchants, drivers, and managers  
- **Firebase** (Authentication, Firestore, Cloud Functions, Storage, Hosting, FCM) as the backend  
- A distinctive **orange** visual identity for brand recognition in the market  

This document defines the business case, product scope, workflows, and technical direction required to build a system comparable in capability to established regional platforms (e.g. City Sprint), while remaining maintainable on a modern serverless stack suitable for rapid deployment and day-one operations.

**Primary outcome:** A merchant or courier operator can sign up, configure their business, receive orders (manual or integrated), dispatch drivers, track deliveries in real time, reconcile COD, and remit to merchants—without spreadsheets or disconnected tools.

---

## 2. Vision, Mission & Value Proposition

### 2.1 Vision

To become the default operating system for last-mile logistics and e-commerce fulfillment in East Africa—fast, transparent, and affordable for merchants of every size.

### 2.2 Mission

Equip courier businesses and their merchant clients with one integrated platform that replaces phone calls, WhatsApp threads, and Excel for order tracking, dispatch, payments, and reporting.

### 2.3 Value Proposition

| Audience | Pain today | QBC delivers |
|----------|------------|--------------|
| **Courier / 3PL operator** | Fragmented tools, poor visibility, manual dispatch | Unified ops dashboard, auto-dispatch rules, live driver map |
| **Merchant (e-commerce, D2C)** | Delayed updates, unclear COD balances | Self-service portal, order API, remittance statements |
| **Driver** | Paper runsheets, disputed COD | Mobile-friendly inbox, scan-to-confirm, digital proof of delivery |
| **End customer** | No tracking, missed calls | SMS/WhatsApp updates, public tracking link |
| **Finance / admin** | Reconciliation nightmares | M-Pesa logs, remittance batches, exportable reports |

### 2.4 Product Principles

1. **Day-one usable** — Core flows (create order → assign → deliver → remit) work without advanced configuration.  
2. **Role-based clarity** — Each user sees only what they need.  
3. **Mobile-first for field** — Drivers and managers work from phones.  
4. **Integration-ready** — Shopify, WooCommerce, webhooks, REST API from launch.  
5. **Offline-tolerant where it matters** — Driver status updates queue when connectivity is poor.  
6. **Audit everything** — Status changes, payments, and assignments are logged.

---

## 3. Market & Competitive Context

### 3.1 Target Geography

| Phase | Countries | Notes |
|-------|-----------|-------|
| **Launch** | Kenya | M-Pesa, common delivery zones (Nairobi, Mombasa, Kisumu, Nakuru) |
| **Phase 2** | Uganda, Tanzania | Extend payments and SMS providers |

### 3.2 Target Customers

1. **Courier startups** — 5–50 drivers, growing merchant base  
2. **Established 3PL / fulfillment houses** — Warehouse + delivery + COD remittance  
3. **E-commerce merchants** — Need outsourced delivery only (merchant portal)  
4. **Call-center-led sales businesses** — TV/radio/social commerce with high follow-up volume  

### 3.3 Competitive Reference

Regional platforms (e.g. City Sprint) demonstrate market demand for:

- Order fulfillment + warehousing  
- COD collection and scheduled remittance  
- Call center integration  
- E-commerce store connectors  
- Merchant and driver portals  

**QBC differentiation:**

- Modern **Angular + Firebase** stack — faster iteration, lower ops overhead  
- **Orange-branded**, merchant-white-label option (future)  
- Transparent pricing module built-in  
- AI-assisted follow-up and chat (Phase 2, Firebase + Vertex/Gemini optional)

---

## 4. Business Model & Revenue

### 4.1 Revenue Streams (for QBC as SaaS vendor)

| Stream | Description | Typical pricing model |
|--------|-------------|------------------------|
| **Platform subscription** | Per organization / courier company | Tiered: Starter / Growth / Enterprise (monthly) |
| **Per-order fee** | Micro-fee per successful delivery | Optional add-on for low-volume merchants |
| **SMS / WhatsApp passthrough** | Message costs + margin | Usage-based |
| **Payment gateway fee share** | M-Pesa STK / paybill integration | Small % or flat per transaction |
| **Premium integrations** | Shopify Plus, custom API SLA | Add-on |
| **Onboarding & training** | One-time setup for large clients | Professional services |

### 4.2 Revenue Streams (for Courier using QBC)

Couriers bill **their** merchants via configurable **rate cards**:

- Per zone / per KM  
- Weight brackets  
- COD handling fee (% or flat)  
- Return trip fee  
- Storage / warehousing daily rate  

QBC stores **merchant charges** and generates **invoices** and **remittance deductions** automatically.

### 4.3 Pricing Tiers (Illustrative — SaaS to Courier)

| Tier | Drivers | Merchants | Orders/mo | Features |
|------|---------|-----------|-----------|----------|
| **Starter** | ≤ 10 | ≤ 5 | 2,000 | Core ops, 1 warehouse, basic reports |
| **Growth** | ≤ 50 | ≤ 25 | 15,000 | Integrations, call center lite, API |
| **Enterprise** | Unlimited | Unlimited | Custom | Multi-OU, SSO, dedicated support, SLA |

---

## 5. Stakeholders & User Roles

### 5.1 Organization Hierarchy

```
Organization (Courier Company)
 └── Operating Unit (OU) — e.g. "Nairobi Hub", "Mombasa Hub"
      └── Warehouse(s)
      └── Teams (Drivers, Call Center, Warehouse staff)
```

Multi-tenant: each **Organization** is isolated in Firebase (`orgId` on all documents).

### 5.2 User Roles & Portals

| Role | Portal | Primary responsibilities |
|------|--------|---------------------------|
| **Super Admin** | Admin (`/admin`) | Org settings, billing, all modules |
| **Operations Manager** | Admin | Sales/orders, dispatch, inventory oversight |
| **Dispatch Manager** | Admin — Dispatch Manager | Auto-assign, force assign, run logs |
| **Warehouse Staff** | Admin — Warehouse | GRN, pick/pack, bin management |
| **Call Center Agent** | Admin — Follow-up / Calls | Confirm orders, schedule delivery |
| **Call Center Supervisor** | Admin — Call Center RT | Live queue, agent performance |
| **Accountant** | Admin — Accounting | Income, remittances, P&L, M-Pesa reconciliation |
| **Merchant Admin** | Merchant (`/merchant`) | Orders, products, reports, remittance view |
| **Merchant Staff** | Merchant | Create orders, print waybills |
| **Driver** | Driver (`/driver`) | Deliveries, COD, status updates, GPS |
| **Field Manager** | Manager (`/manager`) | Assign orders, scan, driver inventory |
| **Courier Partner** | Courier (`/courier`) | Sub-contractor view (optional module) |
| **API Client** | API keys | Machine-to-machine order create/status |

### 5.3 Permissions Model

- Role-based access control (RBAC) stored in Firestore: `roles/{roleId}.permissions[]`  
- Custom roles configurable per organization (Enterprise)  
- **Impersonation** (Super Admin only, audited) for merchant support  

---

## 6. Product Scope — Module Overview

The following modules constitute a **complete** system aligned with industry-standard courier ops platforms.

| # | Module | Priority | Description |
|---|--------|----------|-------------|
| M1 | **Authentication & Users** | P0 | Login, 2FA, profiles, sessions, org onboarding |
| M2 | **Dashboard & KPIs** | P0 | Executive dashboard, filters by date/OU/merchant |
| M3 | **Sales / Orders** | P0 | Core order entity: create, edit, status, bulk actions |
| M4 | **Customers** | P0 | Customer lookup by phone, order history |
| M5 | **Merchants** | P0 | Merchant CRUD, charges, portal access, webhooks |
| M6 | **Products & Catalog** | P1 | SKU, inventory link, product dictionary per merchant |
| M7 | **Inventory & Warehouse** | P1 | Stock, bins, GRN, LPO, movements |
| M8 | **Dispatch** | P0 | Dispatch sheets, print, zone counts |
| M9 | **Dispatch Manager** | P1 | Rules engine, geofences, auto-assign, run logs |
| M10 | **Drivers & Groups** | P0 | Driver roster, groups, schedules, mobile access |
| M11 | **Driver Mobile Experience** | P0 | Inbox, status updates, POD photo, COD |
| M12 | **Manager Field App** | P1 | Scan assign, driver inventory, performance |
| M13 | **Geofences & Maps** | P1 | Zones, boundaries, map view for orders |
| M14 | **Call Center** | P1 | Calls log, attach sale, recordings metadata |
| M15 | **Follow-up** | P1 | Agent queue, dispositions, SLA breaches |
| M16 | **WhatsApp & SMS** | P1 | Notifications, two-way WhatsApp inbox |
| M17 | **Waybills & Printing** | P0 | Generate, bulk print, barcode/QR |
| M18 | **COD & Payments** | P0 | COD tracking, M-Pesa STK/logs |
| M19 | **Remittances** | P0 | Batch generation, preview, export, reverse |
| M20 | **Accounting** | P1 | Income, expenses, P&L, financial dashboard |
| M21 | **E-commerce Integrations** | P1 | WooCommerce, Shopify, OpenCart, generic webhook |
| M22 | **Merchant API** | P0 | REST API for order create/track |
| M23 | **Reports & Exports** | P0 | Excel/PDF exports, scheduled reports |
| M24 | **Settings** | P0 | Status workflow, SMS templates, org config |
| M25 | **Notifications (FCM)** | P0 | Push to drivers/managers |
| M26 | **Audit & Logs** | P0 | Activity log, login tracking |
| M27 | **AI Assistant** | P2 | Chat over business data, alerts (post-MVP) |

**P0 = Required for "ready to use today" MVP launch**  
**P1 = Complete commercial parity (weeks 2–6)**  
**P2 = Differentiation (optional)**

---

## 7. Operational Workflows

### 7.1 Order Lifecycle (Happy Path)

```mermaid
flowchart LR
    A[Order Created] --> B[Pending / Call Center]
    B --> C[Confirmed]
    C --> D[Warehouse Pick]
    D --> E[Dispatched]
    E --> F[Out for Delivery]
    F --> G[Delivered]
    G --> H[COD Collected]
    H --> I[Remitted to Merchant]
```

**Configurable statuses** per organization (Settings → Status Transitions).

### 7.2 Order Sources

| Source | Flow |
|--------|------|
| Manual (admin) | Ops creates sale in admin UI |
| Merchant portal | Merchant submits order |
| API | `POST /v1/orders` with API key |
| WooCommerce / Shopify webhook | Cloud Function ingests → creates sale |
| Bulk upload | Excel/CSV import |
| WhatsApp | Agent links conversation → creates order |

### 7.3 Dispatch Workflow

1. Orders in **Confirmed** state appear in dispatch pool (filter by zone/OU).  
2. Dispatcher creates **Dispatch sheet** (group by zone/driver).  
3. Optional: **Dispatch Manager** auto-assigns based on geofence, capacity, priority.  
4. Driver receives assignment via **FCM** + driver inbox.  
5. Manager can **scan** parcel barcode to reassign.  

### 7.4 COD & Remittance Workflow

1. Driver marks **Delivered** and enters **COD amount collected**.  
2. System records **payment** against sale (expected vs actual).  
3. Accountant runs **remittance preview** for merchant (date range).  
4. System deducts **delivery fees** per merchant charge card.  
5. **Remittance batch** generated → export bank sheet / M-Pesa bulk.  
6. Mark batch **paid**; merchants see update in portal.  

### 7.5 Return / Exchange Workflow

- Status: **Failed delivery** → **Return to warehouse** → **Return to merchant**  
- **Exchange** module: link original sale to replacement sale  

### 7.6 Call Center Workflow

1. Inbound call logged (manual or telephony integration).  
2. Agent searches customer by phone → views open orders.  
3. Agent confirms address/date → updates sale.  
4. Optional: attach call recording URL.  
5. Follow-up queue for **no-answer** or **callback** dispositions.  

---

## 8. Functional Requirements by Module

### M1 — Authentication & Users

| ID | Requirement | Acceptance criteria |
|----|-------------|---------------------|
| M1.1 | Email/password login for all portals | Firebase Auth; lockout after N failures |
| M1.2 | Optional 2FA (TOTP) | Enforced for admin roles (configurable) |
| M1.3 | Password reset via email | Firebase password reset flow |
| M1.4 | User CRUD with role assignment | Admin can invite users; email verification |
| M1.5 | Multi-portal routing | `/admin`, `/merchant`, `/driver`, `/manager` |
| M1.6 | Session management | View/revoke other sessions (admin) |
| M1.7 | Org registration wizard | Company name, OU, timezone, currency (KES default) |

### M3 — Sales / Orders (Core)

| ID | Requirement | Acceptance criteria |
|----|-------------|---------------------|
| M3.1 | Create order with line items | Product, qty, price, COD flag, delivery address |
| M3.2 | Auto-generate order number | Unique per org: `QBC-NAI-000123` |
| M3.3 | Status transitions with validation | Only allowed transitions from settings |
| M3.4 | Bulk status update | Select N orders → change status |
| M3.5 | Bulk delivery date update | Date picker + apply |
| M3.6 | Order timeline / activity log | Who changed what, when |
| M3.7 | Operation comments | Internal notes vs customer-visible |
| M3.8 | Assign to manager/driver | From order detail or dispatch |
| M3.9 | Search & filters | Status, merchant, zone, date, phone, order # |
| M3.10 | Soft delete / archive | Deleted orders recoverable 30 days |

**Order data fields (minimum):**

- Merchant, OU, customer (name, phone, alt phone)  
- Delivery address (structured + lat/lng optional)  
- Zone / geofence  
- Line items[], subtotal, delivery fee, total, COD amount  
- Payment method: COD / Prepaid / Partial  
- Scheduled delivery date  
- Source channel, external order ID  
- Assigned driver, dispatch ID  
- Waybill printed flag  

### M5 — Merchants

| ID | Requirement | Acceptance criteria |
|----|-------------|---------------------|
| M5.1 | Merchant profile | Legal name, contact, KRA PIN (optional), bank/M-Pesa paybill |
| M5.2 | Enable/disable merchant portal | Toggle; reset password |
| M5.3 | Merchant charge card | Zones, weight, COD % — used in remittance |
| M5.4 | Webhook subscriptions | URL, events, secret, test delivery |
| M5.5 | Call center agent mapping | Per-merchant assigned agents |
| M5.6 | Merge duplicate merchants | Preview + merge with audit |

### M8 — Dispatch

| ID | Requirement | Acceptance criteria |
|----|-------------|---------------------|
| M8.1 | Create dispatch from selected orders | Name, date, zone, driver optional |
| M8.2 | Dispatch print view | PDF/print-friendly manifest |
| M8.3 | Zone count PDF | Summary counts per zone |
| M8.4 | Bulk transit / undispatch | Revert orders to prior state |

### M10–M11 — Drivers

| ID | Requirement | Acceptance criteria |
|----|-------------|---------------------|
| M10.1 | Driver profile | Name, phone, vehicle, OU, active flag |
| M10.2 | Driver groups | Group for bulk assign rules |
| M10.3 | GPS location update | Periodic + on status change (Firestore geo) |
| M11.1 | Driver inbox | Today's assigned orders, sorted by route |
| M11.2 | Status buttons | One-tap: Picked up, Out for delivery, Delivered, Failed |
| M11.3 | POD capture | Photo upload to Firebase Storage |
| M11.4 | COD entry on delivery | Validate against expected COD |
| M11.5 | Offline queue | IndexedDB queue sync when online |

### M17 — Waybills

| ID | Requirement | Acceptance criteria |
|----|-------------|---------------------|
| M17.1 | Generate waybill per order | Barcode + QR with tracking URL |
| M17.2 | Bulk print | Filter → PDF with N labels per page |
| M17.3 | Public tracking page | `track.quickbox.co.ke/{token}` no login |

### M18–M19 — Payments & Remittance

| ID | Requirement | Acceptance criteria |
|----|-------------|---------------------|
| M18.1 | Record M-Pesa payment | Manual + webhook from Daraja |
| M18.2 | M-Pesa webhook log | Retry failed processing |
| M19.1 | Remittance preview | Date range, fees breakdown |
| M19.2 | Generate remittance batch | Lock included sales |
| M19.3 | Export CSV/PDF | Bank upload format |
| M19.4 | Reverse batch | Admin only; audit trail |

### M22 — Merchant API

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/v1/orders` | POST | Create order |
| `/v1/orders/{id}` | GET | Order status + timeline |
| `/v1/orders/{id}/cancel` | POST | Cancel if allowed |
| `/v1/webhooks` | CRUD | Manage subscriptions |

Authentication: `Authorization: Bearer {apiKey}` — keys stored hashed in Firestore.

### M24 — Settings

- Organization profile, logo (orange default), timezone  
- **Status transitions** matrix (drag-drop UI)  
- **SMS templates** per event (order confirmed, out for delivery, delivered)  
- **Default OU** and warehouses  
- **Number sequences** for orders/waybills  

---

## 9. Non-Functional Requirements

| Category | Requirement |
|----------|-------------|
| **Availability** | 99.5% MVP; 99.9% target (Firebase SLA) |
| **Performance** | Order list < 2s for 10k records (paginated, indexed queries) |
| **Scalability** | 500 concurrent drivers per org; Firestore composite indexes planned |
| **Security** | Firebase Security Rules; no client-side trust; API via Cloud Functions |
| **Backup** | Firestore daily export to Cloud Storage |
| **Localization** | English launch; Swahili UI strings Phase 2 |
| **Currency** | KES primary; multi-currency Phase 2 |
| **Browser support** | Chrome, Edge, Safari last 2 versions; mobile responsive |
| **Accessibility** | WCAG 2.1 AA target for admin (Phase 2 hardening) |

---

## 10. Integrations & External Systems

| Integration | Purpose | Phase |
|-------------|---------|-------|
| **Safaricom Daraja (M-Pesa)** | STK push, C2B validation/confirmation, webhook logs | P0 |
| **Africa's Talking / Twilio** | SMS notifications | P0 |
| **WhatsApp Business API** | Templates + inbox | P1 |
| **WooCommerce REST** | Order sync, webhooks | P1 |
| **Shopify** | OAuth app, webhooks | P1 |
| **OpenCart** | Webhook + store API | P2 |
| **Google Maps** | Geocoding, map display, route display | P1 |
| **Email (SendGrid / Firebase Extensions)** | Password reset, reports | P0 |
| **Telephony (optional)** | Call metadata — manual entry MVP | P2 |

---

## 11. Technical Architecture (Angular + Firebase)

### 11.1 High-Level Diagram

```mermaid
flowchart TB
    subgraph clients [Angular Apps]
        A[Admin App]
        M[Merchant App]
        D[Driver App]
        MG[Manager App]
        T[Public Tracking]
    end

    subgraph firebase [Google Firebase]
        AUTH[Firebase Auth]
        FS[(Firestore)]
        CF[Cloud Functions]
        ST[Cloud Storage]
        FCM[FCM Push]
        HOST[Firebase Hosting]
    end

    subgraph external [External]
        MP[M-Pesa Daraja]
        SMS[SMS Gateway]
        EC[E-commerce Stores]
    end

    A & M & D & MG & T --> HOST
    A & M & D & MG --> AUTH
    A & M & D & MG --> FS
    A & M & D & MG --> CF
    D --> ST
    CF --> FS
    CF --> MP & SMS & EC
    CF --> FCM
    FCM --> D & MG
```

### 11.2 Angular Project Structure

**Monorepo (Nx recommended):**

```
quickbox-courier/
├── apps/
│   ├── admin/          # Main operations (lazy-loaded feature modules)
│   ├── merchant/
│   ├── driver/
│   ├── manager/
│   └── tracking/       # Lightweight public tracking
├── libs/
│   ├── ui/             # Orange design system components
│   ├── data-access/    # Firestore services, models
│   ├── auth/           # Guards, interceptors
│   ├── feature-orders/
│   ├── feature-dispatch/
│   └── util/
```

**Admin feature modules (lazy routes):**

- `dashboard`, `sales`, `merchants`, `dispatch`, `dispatch-manager`  
- `drivers`, `inventory`, `warehouse`, `accounting`, `reports`  
- `call-center`, `follow-up`, `settings`, `users`  

### 11.3 Firebase Services Mapping

| Concern | Firebase product |
|---------|------------------|
| Auth | Firebase Authentication (email, optional phone) |
| Database | Cloud Firestore (multi-tenant `orgs/{orgId}/...`) |
| Business logic | Cloud Functions (Node 20) — webhooks, remittance calc, API |
| Files | Cloud Storage — POD images, exports, waybill PDFs |
| Hosting | Firebase Hosting — SPA routing per app |
| Push | Firebase Cloud Messaging |
| Scheduled jobs | Cloud Scheduler → Functions (reminders, auto-dispatch) |
| Search | Algolia extension OR Firestore + Typesense (Phase 2) |

### 11.4 Firestore Top-Level Collections

```
orgs/{orgId}
  ├── users/{userId}
  ├── roles/{roleId}
  ├── merchants/{merchantId}
  ├── customers/{customerId}
  ├── products/{productId}
  ├── sales/{saleId}          # orders
  ├── dispatches/{dispatchId}
  ├── drivers/{driverId}
  ├── warehouses/{warehouseId}
  ├── inventory/{skuId}
  ├── remittanceBatches/{batchId}
  ├── mpesaLogs/{logId}
  ├── settings/config
  └── activityLogs/{logId}

publicTracking/{token}         # read-only projection
apiKeys/{keyId}                # hashed keys
```

### 11.5 Cloud Functions (Essential)

| Function | Trigger | Purpose |
|----------|---------|---------|
| `onSaleCreate` | Firestore create | Notify, geocode address, webhook |
| `onSaleStatusChange` | Firestore update | SMS, merchant webhook, FCM |
| `mpesaWebhook` | HTTPS | Process Daraja callbacks |
| `woocommerceWebhook` | HTTPS | Ingest orders |
| `apiCreateOrder` | HTTPS | Merchant API |
| `generateRemittance` | Callable | Build batch + PDF |
| `generateWaybillPdf` | Callable | Storage URL |
| `scheduledAutoDispatch` | Scheduler | Run dispatch rules |

### 11.6 Security Rules Strategy

- All reads/writes require `request.auth != null`  
- Custom claims: `orgId`, `role`, `ouIds[]`  
- Merchant users: `merchantId` claim — only their data  
- Drivers: only assigned sales + own profile  
- Public tracking: separate collection with opaque token, no PII beyond status  

---

## 12. Brand, UX & Design System

### 12.1 Brand Identity — QuickBox Courier

| Element | Specification |
|---------|---------------|
| **Primary color** | Orange `#F97316` (Tailwind orange-500) |
| **Primary dark** | `#EA580C` (hover, active) |
| **Primary light** | `#FFEDD5` (backgrounds, badges) |
| **Accent** | Deep charcoal `#1F2937` (text, sidebar) |
| **Success** | `#16A34A` |
| **Warning** | `#EAB308` |
| **Error** | `#DC2626` |
| **Logo** | Box + motion arrow motif; wordmark "QuickBox" |
| **Typography** | **Inter** or **DM Sans** — UI; **JetBrains Mono** — order numbers |

### 12.2 UI Patterns

- **Sidebar navigation** (admin) — collapsible, orange active indicator  
- **Data tables** — sticky header, column filters, export button  
- **Status chips** — color-coded per workflow state  
- **Empty states** — illustration + CTA ("Create first order")  
- **Mobile bottom nav** (driver/manager) — 4 items max  

### 12.3 Angular Material / PrimeNG

Recommend **Angular Material** themed with orange palette + custom SCSS variables in `libs/ui`.

---

## 13. Data Model Overview

### 13.1 Core Entity: Sale (Order)

```typescript
interface Sale {
  id: string;
  orgId: string;
  orderNumber: string;
  merchantId: string;
  ouId: string;
  customerId: string;
  status: string;
  statusHistory: StatusChange[];
  lineItems: LineItem[];
  deliveryAddress: Address;
  zoneId?: string;
  geofenceId?: string;
  codAmount: number;
  deliveryFee: number;
  totalAmount: number;
  paymentMethod: 'cod' | 'prepaid' | 'partial';
  scheduledDate?: Timestamp;
  assignedDriverId?: string;
  dispatchId?: string;
  source: 'manual' | 'merchant' | 'api' | 'woocommerce' | 'shopify';
  externalId?: string;
  waybillPrinted: boolean;
  trackingToken: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy: string;
}
```

### 13.2 Merchant Charge Card (Simplified)

```typescript
interface MerchantCharge {
  merchantId: string;
  zones: { zoneId: string; flatFee: number }[];
  codFeePercent: number;
  returnFee: number;
  effectiveFrom: Timestamp;
}
```

---

## 14. Security, Compliance & Privacy

| Area | Approach |
|------|----------|
| **Kenya DPA 2019** | Privacy policy; data minimization; merchant DPA addendum |
| **PCI** | No card storage MVP; M-Pesa only via Daraja |
| **Audit** | Immutable `activityLogs` for financial/status changes |
| **API keys** | Rotatable; scoped per merchant |
| **Impersonation** | Logged; time-limited session |
| **Backups** | Encrypted GCS exports; EU/US region per Firebase project choice |

---

## 15. Reporting & Analytics

### 15.1 Standard Reports

| Report | Audience | Format |
|--------|----------|--------|
| Daily delivery summary | Ops | Dashboard + PDF |
| Driver performance | Manager | Excel |
| Merchant remittance statement | Merchant | PDF |
| COD reconciliation | Accounting | Excel |
| Failed delivery analysis | Ops | Dashboard |
| Zone performance | Dispatch | Chart |
| Inventory stock on hand | Warehouse | Excel |

### 15.2 Dashboard KPIs (Admin Home)

- Orders today / delivered / failed %  
- COD collected vs expected  
- Active drivers / avg deliveries per driver  
- Pending remittance amount  
- Call center: calls today, conversion rate  

---

## 16. Implementation Roadmap

### Phase 0 — Foundation (Week 1)
- Firebase project, Angular monorepo, orange theme  
- Auth, org onboarding, users/roles  
- Firestore rules skeleton  

### Phase 1 — MVP "Ready Today" (Weeks 2–3)
**Goal: Courier can run deliveries this week**

- Sales/orders CRUD + status workflow  
- Merchants (basic) + merchant portal orders  
- Drivers + driver inbox + status updates  
- Dispatch create + print  
- Waybills + public tracking  
- Dashboard (core KPIs)  
- SMS notifications (order events)  
- M-Pesa manual + webhook log  

### Phase 2 — Commercial Complete (Weeks 4–6)
- Remittances + merchant charges  
- Inventory + warehouse bins  
- Dispatch manager + geofences  
- Manager scan app  
- WooCommerce + API  
- Accounting module (basic)  
- Reports export  

### Phase 3 — Scale & Differentiate (Weeks 7–10)
- Call center + follow-up  
- WhatsApp inbox  
- Shopify, auto-dispatch AI rules  
- AI chat / insights  
- Multi-country, advanced analytics  

---

## 17. Success Metrics (KPIs)

| Metric | Target (90 days post-launch) |
|--------|------------------------------|
| Time to first delivered order (new org) | < 4 hours |
| Order status update latency | < 30 seconds |
| Driver app crash rate | < 0.5% sessions |
| Merchant portal weekly active | > 60% of merchants |
| Remittance accuracy | 99.9% match with COD |
| Support tickets per 1000 orders | < 5 |
| Platform uptime | > 99.5% |

---

## 18. Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Firestore query costs at scale | High bills | Pagination, denormalization, aggregate docs |
| M-Pesa webhook failures | Lost payments | Idempotent logs + manual retry UI |
| Driver offline data loss | Wrong status | IndexedDB queue + conflict resolution |
| Scope creep | Delayed launch | Strict P0 gate for MVP |
| Poor address data | Failed deliveries | Geocoding + call center confirmation step |

---

## 19. Assumptions & Dependencies

### 19.1 Assumptions

1. Initial customers are Kenya-based and accept KES.  
2. Users have smartphones (Android majority) for driver app.  
3. Organization admin will configure statuses and zones during onboarding.  
4. Firebase Blaze plan approved for Cloud Functions and external APIs.  

### 19.2 Dependencies

- Safaricom Daraja production credentials  
- SMS provider account  
- Domain: `app.quickbox.co.ke` (or client domain)  
- Google Maps API key  
- Apple/Google developer accounts for FCM (driver push)  

---

## 20. Glossary

| Term | Definition |
|------|------------|
| **Sale** | Internal name for an order/shipment record |
| **OU** | Operating Unit — branch or hub |
| **COD** | Cash on Delivery |
| **GRN** | Goods Received Note (inbound stock) |
| **LPO** | Local Purchase Order |
| **Remittance** | Payment from courier to merchant after deducting fees |
| **Waybill** | Shipping label with barcode/tracking |
| **Dispatch** | Group of orders assigned for a delivery run |
| **POD** | Proof of Delivery (photo/signature) |
| **3PL** | Third-party logistics provider |

---

## 21. Appendices

### Appendix A — Status Workflow (Default Template)

| Status | Description | Next allowed |
|--------|-------------|--------------|
| `pending` | Awaiting confirmation | confirmed, cancelled |
| `confirmed` | Ready for warehouse | picking, cancelled |
| `picking` | Being picked | packed |
| `packed` | Ready to dispatch | dispatched |
| `dispatched` | On dispatch sheet | out_for_delivery |
| `out_for_delivery` | With driver | delivered, failed |
| `delivered` | Successfully delivered | — |
| `failed` | Delivery attempt failed | return_initiated, rescheduled |
| `cancelled` | Cancelled | — |
| `returned` | Returned to merchant | — |

### Appendix B — Portal URL Structure

| Portal | URL | Angular app |
|--------|-----|-------------|
| Admin | `https://app.quickbox.co.ke` | `admin` |
| Merchant | `https://app.quickbox.co.ke/merchant` | `merchant` |
| Driver | `https://app.quickbox.co.ke/driver` | `driver` |
| Manager | `https://app.quickbox.co.ke/manager` | `manager` |
| Tracking | `https://track.quickbox.co.ke/{token}` | `tracking` |

### Appendix C — Sample Merchant API Payload

```json
{
  "merchantReference": "WC-10482",
  "customer": {
    "name": "Jane Wanjiku",
    "phone": "+254712345678",
    "address": "Westlands, Nairobi",
    "latitude": -1.2674,
    "longitude": 36.8120
  },
  "items": [
    { "sku": "SKU-001", "name": "Vitamin C Serum", "quantity": 2, "unitPrice": 1500 }
  ],
  "codAmount": 3500,
  "deliveryFee": 200,
  "scheduledDate": "2026-05-16",
  "notes": "Call before delivery"
}
```

### Appendix D — Document Approval

| Role | Name | Signature | Date |
|------|------|-----------|------|
| Product Owner | | | |
| Technical Lead | | | |
| Business Sponsor | | | |

---

## Next Steps

1. **Review and approve** this business document.  
2. **Confirm MVP scope** (Phase 1 modules only vs full P0+P1).  
3. **Provide credentials** — Firebase project, Daraja, SMS, domain.  
4. **Begin implementation** — Angular monorepo + Firebase scaffold per Section 11 and Roadmap Section 16.  

---

*End of document — QuickBox Courier BPRD v1.0*
