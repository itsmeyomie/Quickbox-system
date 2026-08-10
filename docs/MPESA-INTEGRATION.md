# M-Pesa (Safaricom Daraja) STK integration

This app never stores Daraja **consumer secret** or **passkey** in the browser. The Angular client calls your HTTPS API; Cloud Functions hold credentials and talk to Safaricom.

## 1. Client (`src/environments/environment.ts`)

1. Set **`apiBaseUrl`** to your deployed Functions HTTP base URL (no trailing slash), e.g. `https://us-central1-PROJECT.cloudfunctions.net/api`.
2. Leave the placeholder `YOUR_PROJECT` out of the final URL — the health check treats that as “API not configured” and the UI runs in **local demo** STK mode.
3. **`mpesa.stkUiEnabled`**: set to `false` to hide “Pay with M-Pesa” on public tracking and customer pages.

Demo / memory DB: STK success updates **in-browser memory** when using the demo store. A live callback updating **only** the server’s in-memory sale will not sync to other tabs until you wire a shared database.

## 2. Cloud Functions environment variables

Set these on the Functions runtime (Firebase `firebase functions:config:set` legacy env, or **Google Cloud Console → Cloud Functions → your function → Edit → Runtime environment variables**):

| Variable | Description |
|----------|-------------|
| `MPESA_CONSUMER_KEY` | Daraja app consumer key |
| `MPESA_CONSUMER_SECRET` | Daraja app consumer secret |
| `MPESA_SHORTCODE` | Paybill or till number (sandbox test shortcode from Safaricom) |
| `MPESA_PASSKEY` | Lipa na M-Pesa online passkey from Daraja |
| `MPESA_CALLBACK_URL` | Public **HTTPS** URL Safaricom POSTs to, e.g. `https://REGION-PROJECT.cloudfunctions.net/api/v1/webhooks/mpesa/callback` |
| `MPESA_ENV` | Optional: `sandbox` (default) or `live` |

Endpoints (see `functions/src/mpesa/mpesa-routes.ts`):

- `GET /v1/mpesa/config` — non-secret flags for diagnostics
- `POST /v1/mpesa/stk-push` — body: `{ orgId, saleId, phone, amount, transactionDesc? }`
- `POST /v1/webhooks/mpesa/callback` — Daraja STK result callback

## 3. Daraja portal checklist

1. Create an app in [Safaricom Daraja](https://developer.safaricom.co.ke/) and copy consumer key/secret.
2. For sandbox, use the **test credentials** and shortcode from their docs.
3. Register the **validation & confirmation** / STK callback URL that matches `MPESA_CALLBACK_URL` (exact URL your API exposes).
4. Switch `MPESA_ENV` to `live` only after go-live review.

## 4. Testing

1. Deploy functions; confirm `GET …/health` reports M-Pesa / Daraja as configured when all `MPESA_*` vars are set.
2. From the app: open a sale with COD balance, use **Pay with M-Pesa**, enter a **sandbox** test MSISDN, approve the STK on the test handset or simulator per Safaricom docs.
