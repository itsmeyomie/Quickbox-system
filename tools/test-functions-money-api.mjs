/**
 * HTTP-level test of the money API (D-6): sign-in, roles, tenant isolation, business rules.
 * Uses the memory adapter, so it needs no Firebase.
 */
import http from 'node:http';
import { createApiApp } from '../functions/lib/api.js';
import { saveSale } from '../functions/lib/store/memory-store.js';
import { createMemoryAdapter } from '../functions/lib/shared/data-core/index.js';

const NAMES = ['sales', 'merchants', 'remittances', 'audit'];
const tenants = { acme: createMemoryAdapter(NAMES), globex: createMemoryAdapter(NAMES) };
const users = {
  'rider-1': { uid: 'u1', email: 'r1@x.test', displayName: 'Pete', tenantId: 'acme', role: 'driver', driverId: 'd1' },
  'rider-2': { uid: 'u2', email: 'r2@x.test', displayName: 'Sam', tenantId: 'acme', role: 'driver', driverId: 'd2' },
  ops: { uid: 'u3', email: 'o@x.test', displayName: 'Olive', tenantId: 'acme', role: 'operations_manager' },
  fin: { uid: 'u4', email: 'f@x.test', displayName: 'Fay', tenantId: 'acme', role: 'accountant' },
  merchant: { uid: 'u5', email: 'm@x.test', tenantId: 'acme', role: 'merchant_admin', merchantId: 'm1' },
  'globex-fin': { uid: 'u6', email: 'g@x.test', displayName: 'Gus', tenantId: 'globex', role: 'accountant' },
};

const app = createApiApp({
  verifyToken: async (t) => users[t],
  adapterFor: (tenantId) => tenants[tenantId],
});
const server = http.createServer(app);
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}/v2/money`;

let failed = 0;
const check = (label, got, expected) => {
  if (JSON.stringify(got) !== JSON.stringify(expected)) {
    console.error(`FAIL ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(got)}`);
    failed++;
  }
};
async function call(method, path, token, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json() };
}

const today = new Date().toISOString().slice(0, 10);
const acme = tenants.acme.repos;
await acme.merchants.save({ id: 'm1', name: 'Shop', codFeePercent: 2 });
const seed = (id, over = {}) =>
  acme.sales.save({
    id, orderNumber: id.toUpperCase(), merchantId: 'm1', status: 'out_for_delivery', assignedDriverId: 'd1',
    codAmount: 1000, deliveryFee: 200, statusHistory: [], updatedAt: new Date().toISOString(), ...over,
  });
await seed('s1');
await seed('s2');
await seed('s3', { assignedDriverId: 'd2' });

// Sign-in
check('no token', (await call('POST', '/deliveries/s1/complete', '', { cashCollected: 1000 })).status, 401);
check('bad token', (await call('POST', '/deliveries/s1/complete', 'nobody', { cashCollected: 1000 })).status, 401);

// Riders
check('rider cannot finish another rider\'s order', (await call('POST', '/deliveries/s3/complete', 'rider-1', { cashCollected: 1000 })).status, 403);
check('missing order', (await call('POST', '/deliveries/zzz/complete', 'rider-1', { cashCollected: 1 })).status, 404);
const over = await call('POST', '/deliveries/s1/complete', 'rider-1', { cashCollected: 5000 });
check('over-collection rejected', [over.status, /more than the balance/.test(over.json.error)], [400, true]);
const short = await call('POST', '/deliveries/s1/complete', 'rider-1', { cashCollected: 700 });
check('short without a note rejected', [short.status, /Explain why/.test(short.json.error)], [400, true]);
const ok = await call('POST', '/deliveries/s1/complete', 'rider-1', { cashCollected: 1000 });
check('rider completes own order', [ok.status, ok.json.sale?.status, ok.json.sale?.codCollectedAmount], [200, 'delivered', 1000]);
check('actor name is the signed-in user', ok.json.sale?.collectedBy, 'Pete');
check('cannot deliver twice', (await call('POST', '/deliveries/s1/complete', 'rider-1', { cashCollected: 0 })).status, 400);
check('bad failure reason', (await call('POST', '/deliveries/s2/fail', 'rider-1', { reason: 'bogus' })).status, 400);
const failedRes = await call('POST', '/deliveries/s2/fail', 'rider-1', { reason: 'refused' });
check('rider records a failure', [failedRes.status, failedRes.json.sale?.failureReason], [200, 'refused']);
check('operations can record on any order', (await call('POST', '/deliveries/s3/complete', 'ops', { cashCollected: 1000 })).status, 200);

// Finance
const q = { merchantId: 'm1', periodStart: today, periodEnd: today };
check('rider cannot preview remittance', (await call('POST', '/remittances/preview', 'rider-1', q)).status, 403);
check('operations cannot preview remittance', (await call('POST', '/remittances/preview', 'ops', q)).status, 403);
check('merchant cannot list remittances', (await call('GET', '/remittances', 'merchant')).status, 403);
check('bad dates', (await call('POST', '/remittances/preview', 'fin', { ...q, periodStart: 'yesterday' })).status, 400);
check('start after end', (await call('POST', '/remittances/preview', 'fin', { ...q, periodStart: '2999-01-01' })).status, 400);
const prev = await call('POST', '/remittances/preview', 'fin', q);
check('preview totals (2 orders)', [prev.status, prev.json.batch?.orderCount, prev.json.batch?.netPayable], [200, 2, 1560]);
const saved = await call('POST', '/remittances', 'fin', { ...q, netPayable: 99999, orderCount: 99 });
check('save ignores client totals', [saved.status, saved.json.batch?.netPayable, saved.json.batch?.orderCount], [201, 1560, 2]);
check('second save finds nothing left', (await call('POST', '/remittances', 'fin', q)).status, 400);
const id = saved.json.batch?.id;
check('ops cannot pay', (await call('POST', `/remittances/${id}/pay`, 'ops', { reference: 'X' })).status, 403);
check('pay needs a reference', (await call('POST', `/remittances/${id}/pay`, 'fin', { reference: ' ' })).status, 400);
check('finance pays', (await call('POST', `/remittances/${id}/pay`, 'fin', { reference: 'QWE1' })).json.batch?.status, 'paid');
check('reverse needs a reason', (await call('POST', `/remittances/${id}/reverse`, 'fin', { reason: '' })).status, 400);
check('finance reverses', (await call('POST', `/remittances/${id}/reverse`, 'fin', { reason: 'bank bounce' })).json.batch?.status, 'reversed');
check('unknown batch', (await call('POST', '/remittances/nope/pay', 'fin', { reference: 'x' })).status, 404);

// Tenant isolation: another company's finance user sees none of acme's data.
const other = await call('GET', '/remittances', 'globex-fin');
check('other company sees no batches', [other.status, other.json.batches?.length], [200, 0]);
check('other company cannot touch acme order', (await call('POST', '/deliveries/s1/complete', 'globex-fin', { cashCollected: 1 })).status, 404);
check('other company cannot preview acme merchant', (await call('POST', '/remittances/preview', 'globex-fin', q)).status, 404);

// Audit trail
const audit = (await acme.audit.list()).items;
check('audit records the real names', audit.some((a) => a.actor === 'Pete' && a.action === 'delivery_recorded'), true);
check('audit records finance actions', audit.filter((a) => a.actor === 'Fay').length >= 3, true);

// ——— /v1 order reads (F-21: used to need no sign-in at all) ———
const v1 = base.replace('/v2/money', '/v1');
async function get(path, token) {
  const res = await fetch(v1 + path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return { status: res.status, json: await res.json() };
}
const mk = (id, merchantId, assignedDriverId) => ({
  id, orgId: 'acme', orderNumber: id.toUpperCase(), merchantId, status: 'pending', assignedDriverId,
  customerName: 'Secret Name', customerPhone: '+254700000000', codAmount: 100, deliveryFee: 0,
  deliveryAddress: { line1: 'Private Rd', city: 'Nairobi' }, lineItems: [], statusHistory: [],
  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
});
await saveSale('acme', mk('v1a', 'm1', 'd1'));
await saveSale('acme', mk('v1b', 'm2', 'd2'));
await saveSale('globex', { ...mk('g1', 'm9', 'd9'), orgId: 'globex' });

check('no token, no orders', (await get('/orgs/acme/sales', '')).status, 401);
check('bad token, no orders', (await get('/orgs/acme/sales', 'nobody')).status, 401);
check('no token, no single order', (await get('/orgs/acme/sales/v1a', '')).status, 401);
const staff = await get('/orgs/acme/sales', 'ops');
check('staff see their company', [staff.status, staff.json.sales?.map((s) => s.id).sort()], [200, ['v1a', 'v1b']]);
check('other company is refused', (await get('/orgs/acme/sales', 'globex-fin')).status, 403);
check('cannot read another company order by id', (await get('/orgs/globex/sales/g1', 'fin')).status, 403);
const mer = await get('/orgs/acme/sales', 'merchant');
check('merchant sees own orders only', [mer.status, mer.json.sales?.map((s) => s.id)], [200, ['v1a']]);
const merOther = await get('/orgs/acme/sales?merchantId=m2', 'merchant');
check('merchant cannot widen the filter', merOther.json.sales?.map((s) => s.id), ['v1a']);
const rid = await get('/orgs/acme/sales', 'rider-1');
check('rider sees own orders only', [rid.status, rid.json.sales?.map((s) => s.id)], [200, ['v1a']]);
check('rider cannot open another rider order', (await get('/orgs/acme/sales/v1b', 'rider-1')).status, 404);
check('merchant cannot open another merchant order', (await get('/orgs/acme/sales/v1b', 'merchant')).status, 404);
check('own order opens', (await get('/orgs/acme/sales/v1a', 'merchant')).json.id, 'v1a');
const health = await fetch(v1.replace('/v1', '/health')).then((r) => r.json());
check('health reveals nothing but liveness', Object.keys(health).sort(), ['ok', 'service']);
check('cache stats need sign-in', (await get('/cache/stats', '')).status, 401);
check('cache stats are admin-only', (await get('/cache/stats', 'ops')).status, 403);

// Without sign-in configured the routes stay closed.
const closed = http.createServer(createApiApp());
await new Promise((r) => closed.listen(0, r));
const closedRes = await fetch(`http://127.0.0.1:${closed.address().port}/v1/orgs/acme/sales`);
check('closed when auth is not configured', closedRes.status, 503);
closed.close();

server.close();
if (failed) {
  console.error(`${failed} check(s) failed`);
  process.exit(1);
}
console.log('money API checks passed');
