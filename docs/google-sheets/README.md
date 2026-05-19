# Google Sheets → QuickBox Courier



Merchants can send orders from Google Sheets in three ways.



## Option A — CSV upload (manual)



1. Use columns: `customer_name`, `phone`, `address`, `city`, `zone`, `product`, `quantity`, `unit_price`, `cod`, `delivery_fee`, `payment_method`, `scheduled_date`, `notes`, `external_ref`

2. In Sheets: **File → Download → CSV**

3. In QuickBox: **Merchant → Import / Sheets → CSV upload**



## Option B — Publish sheet & sync (manual or automatic)



1. Fill the sheet using the same headers as the template.

2. **File → Share → Publish to web** → tab → **Comma-separated values (.csv)**.

3. In QuickBox: **Import / Sheets → Google Sheets** → paste Sheet ID → **Save settings**.

4. **Manual:** click **Sync now**.

5. **Automatic (recommended):** enable **Automatic sync every 15 minutes** and deploy Firebase Functions (see [BULK-API.md](./BULK-API.md)).



> Always set **`external_ref`** per row (e.g. `GS-1001`) so repeat syncs skip duplicates.



## Option C — Apps Script (push from Google)



Use when your **bulk API** is deployed.



1. Generate **webhook secret** in QuickBox → save settings.

2. Open your sheet → **Extensions → Apps Script** → paste `QuickBox-Order-Sync.gs`.

3. Set `WEBHOOK_URL` and `WEBHOOK_SECRET`.

4. Run **setup** → **QuickBox → Install hourly auto-send** (or use server auto-sync in Option B).



See [BULK-API.md](./BULK-API.md) for API details and emulator setup.



## Template row example



| customer_name | phone | address | city | zone | product | quantity | unit_price | cod | delivery_fee | payment_method | scheduled_date | notes | external_ref |

|---------------|-------|---------|------|------|---------|----------|------------|-----|--------------|----------------|----------------|-------|----------------|

| Jane Wanjiku | +254712345678 | Westlands | Nairobi | Westlands | Serum | 1 | 2500 | 2500 | 200 | cod | 2026-05-16 | Call first | GS-1001 |


