# Bulk orders API & automatic sheet sync

## Endpoints (Cloud Function `api`)

| Method | Path | Auth |
|--------|------|------|
| GET | `/health` | None |
| POST | `/v1/merchants/{merchantId}/orders/bulk` | `Authorization: Bearer {webhookSecret}` |
| POST | `/v1/merchants/{merchantId}/sheets/sync` | Same |

### Bulk body (choose one)

```json
{ "orders": [ { "customer_name": "Jane", "phone": "+2547...", "address": "...", "external_ref": "GS-1" } ] }
```

```json
{ "csv": "customer_name,phone,address,...\nJane,+2547..." }
```

```json
{ "rows": [ { "rowNumber": 2, "customerName": "Jane", ... } ] }
```

Response: `{ "imported": 1, "skipped": 0, "failed": 0, "rows": [...] }`

## Automatic sync (every 15 minutes)

1. Merchant saves Sheet ID + **webhook secret** in **Import / Sheets**.
2. Enable **Automatic sync every 15 minutes**.
3. Deploy functions — scheduled job `syncMerchantSheets` runs in Firebase.

Requires published Google Sheet (CSV URL).

## Local emulator

```bash
cd functions && npm install && npm run build
firebase emulators:start --only firestore,functions
node tools/seed-firestore.mjs
```

In `environment.development.ts`:

```ts
useBulkApi: true,
apiBaseUrl: 'http://127.0.0.1:5001/demo-quickbox/us-central1/api',
```

Use webhook secret `qbc-demo-bulk-secret` (from seed script).

## Deploy

```bash
cd functions && npm run build
firebase deploy --only functions,firestore:indexes
```

Set production `apiBaseUrl` to `https://us-central1-PROJECT_ID.cloudfunctions.net/api`.
