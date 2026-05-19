# QuickBox Courier (QBC)

Orange-themed Angular logistics platform with Firebase backend. MVP includes admin, merchant, driver, and manager portals plus public shipment tracking.

## Quick start (demo mode — no Firebase required)

```bash
npm install
npm start
```

Open http://localhost:4200

### Demo logins

| Portal   | Email                  | Password        |
|----------|------------------------|-----------------|
| Admin    | admin@quickbox.test    | QuickBox2026!   |
| Merchant | merchant@quickbox.test | QuickBox2026!   |
| Driver   | driver@quickbox.test   | QuickBox2026!   |
| Manager  | manager@quickbox.test  | QuickBox2026!   |

Demo mode uses an **in-memory database** (JavaScript `Map` collections) with optional **sessionStorage** persistence so you can test without Firebase (`environment.development.ts` → `dataBackend: 'memory'`).

### Memory DB options (`environment.development.ts`)

```ts
memoryDb: {
  persist: 'session', // 'none' | 'session' | 'local'
  storageKey: 'qbc_memory_db_v1',
}
```

| Mode | Behavior |
|------|----------|
| `none` | Pure RAM — cleared on refresh |
| `session` | Survives refresh in the same tab (default) |
| `local` | Survives browser restarts |

**Admin → Settings** — export/import JSON, reseed demo, or clear all data.

### Merchant order import (CSV + Google Sheets)

**Merchant → Import / Sheets**

- **CSV upload** — export from Google Sheets, upload file, preview, import
- **Google Sheets sync** — publish sheet to web, paste Sheet ID, click **Sync now**
- **Automatic sync** — enable in merchant settings; server polls every 15 min (Firebase Functions)
- **Apps Script** — optional hourly push; see `docs/google-sheets/`

**Bulk API & emulators:** [docs/google-sheets/BULK-API.md](docs/google-sheets/BULK-API.md)

```bash
npm run functions:install && npm run functions:build
npm run emulators
# other terminal:
npm run seed:firestore
```

## Production build

```bash
npm run build
```

Output: `dist/quickbox-courier/browser`

## Firebase setup

1. Create a Firebase project at https://console.firebase.google.com
2. Enable **Authentication** (Email/Password) and **Firestore**
3. Copy config into `src/environments/environment.ts`
4. Set `useDemoMode: false`
5. Deploy:

```bash
npm run build
firebase deploy
```

## Features (MVP)

- **Admin**: Dashboard, orders CRUD, status workflow, dispatch, merchants, drivers, settings
- **Merchant**: Dashboard, create orders, order list
- **Driver**: Delivery inbox, status updates (out for delivery / delivered / failed)
- **Manager**: Assign drivers to unassigned orders
- **Public tracking**: `/track/{token}` (e.g. from demo order `trk-sale-003`)

## Project structure

```
src/app/
  core/          models, guards, services, demo data
  features/      auth, admin, merchant, driver, manager, tracking
  layouts/       portal shells (orange sidebar)
docs/            business requirements document
```

## Business document

See [docs/QUICKBOX-COURIER-BUSINESS-DOCUMENT.md](docs/QUICKBOX-COURIER-BUSINESS-DOCUMENT.md).

## Waybill (shipping label)

- Layout reference image: [docs/assets/waybill-label-sample.svg](docs/assets/waybill-label-sample.svg)
- Guide: [docs/WAYBILL.md](docs/WAYBILL.md)
- In app: Admin or Merchant → order → **Print waybill** (4×6 label with barcode + QR)

## License

Private — QuickBox Courier
