/**
 * Seed Firestore emulator for bulk API testing (no extra deps).
 * Usage:
 *   firebase emulators:start --only firestore,functions
 *   npm run seed:firestore
 */
const PROJECT = process.env.GCLOUD_PROJECT || 'demo-quickbox';
const HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const BASE = `http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents`;

const ORG_ID = 'org-demo-001';
const MERCHANT_ID = 'merchant-001';
const WEBHOOK_SECRET = process.env.QBC_WEBHOOK_SECRET || 'qbc-demo-bulk-secret';

async function setDoc(path, fields) {
  const url = `${BASE}/${path}`;
  const body = { fields: toFirestoreFields(fields) };
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Failed ${path}: ${res.status} ${text}`);
  }
}

function toFirestoreFields(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === null || v === undefined) continue;
    if (typeof v === 'string') out[k] = { stringValue: v };
    else if (typeof v === 'number') out[k] = { integerValue: String(v) };
    else if (typeof v === 'boolean') out[k] = { booleanValue: v };
    else if (typeof v === 'object' && !Array.isArray(v)) {
      out[k] = { mapValue: { fields: toFirestoreFields(v) } };
    }
  }
  return out;
}

await setDoc(`orgs/${ORG_ID}`, {
  name: 'QuickBox Courier Nairobi',
  currency: 'KES',
  timezone: 'Africa/Nairobi',
  createdAt: new Date().toISOString(),
});

await setDoc(`orgs/${ORG_ID}/meta/counters`, { orderSeq: 105 });

await setDoc(`orgs/${ORG_ID}/merchants/${MERCHANT_ID}`, {
  orgId: ORG_ID,
  name: 'Glow Beauty Kenya',
  contactName: 'Mary Akinyi',
  email: 'mary@glowbeauty.test',
  phone: '+254712000001',
  portalEnabled: true,
  active: true,
  codFeePercent: 2,
  createdAt: new Date().toISOString(),
  sheetIntegration: {
    webhookSecret: WEBHOOK_SECRET,
    sheetSyncEnabled: false,
  },
});

console.log('Seeded Firestore emulator');
console.log('Webhook secret:', WEBHOOK_SECRET);
console.log(
  'Bulk URL:',
  `http://127.0.0.1:5001/${PROJECT}/us-central1/api/v1/merchants/${MERCHANT_ID}/orders/bulk`
);
