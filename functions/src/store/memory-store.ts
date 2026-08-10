import { cacheGet, cacheInvalidateOrg, cacheSet } from '../cache/cache-layer';
import { MerchantDoc } from '../bulk/types';
import { SaleIndex, ServerSale, SaleQuery } from './sale-index';

interface OrgState {
  orderSeq: number;
  sales: Map<string, ServerSale>;
  merchants: Map<string, MerchantDoc>;
  saleIndex: SaleIndex;
}

const orgs = new Map<string, OrgState>();

function orgState(orgId: string): OrgState {
  let o = orgs.get(orgId);
  if (!o) {
    o = {
      orderSeq: 100,
      sales: new Map(),
      merchants: new Map(),
      saleIndex: new SaleIndex(),
    };
    orgs.set(orgId, o);
  }
  return o;
}

export function seedMerchant(orgId: string, merchant: MerchantDoc): void {
  const o = orgState(orgId);
  o.merchants.set(merchant.id, { ...merchant, orgId });
}

export async function getMerchant(
  orgId: string,
  merchantId: string
): Promise<MerchantDoc | null> {
  const cacheKey = `qbc:${orgId}:merchant:${merchantId}`;
  const cached = await cacheGet<MerchantDoc>(cacheKey);
  if (cached) return cached;
  const m = orgState(orgId).merchants.get(merchantId) ?? null;
  if (m) await cacheSet(cacheKey, m, 300);
  return m;
}

export async function findMerchantById(
  merchantId: string
): Promise<{ orgId: string; merchant: MerchantDoc } | null> {
  ensureBootstrap();
  for (const [orgId, state] of orgs) {
    const m = state.merchants.get(merchantId);
    if (m) return { orgId, merchant: m };
  }
  return null;
}

/** Demo org/merchant for API until clients push full snapshots. */
export function ensureBootstrap(): void {
  const orgId = process.env.QBC_ORG_ID ?? 'org-demo-001';
  const o = orgState(orgId);
  if (o.merchants.size > 0) return;
  const merchants: MerchantDoc[] = [
    {
      id: 'merchant-001',
      orgId,
      name: 'TechHub Store',
      active: true,
      sheetIntegration: { webhookSecret: 'demo-secret-change-me' },
    },
    {
      id: 'merchant-002',
      orgId,
      name: 'Fashion Plus',
      active: true,
    },
  ];
  for (const m of merchants) seedMerchant(orgId, m);
}

export async function resolveMerchant(
  orgId: string,
  merchantId: string
): Promise<{ orgId: string; merchant: MerchantDoc } | null> {
  const m = await getMerchant(orgId, merchantId);
  return m ? { orgId, merchant: m } : null;
}

export function nextOrderNumber(orgId: string): string {
  const o = orgState(orgId);
  o.orderSeq += 1;
  return `QBC-NAI-${String(o.orderSeq).padStart(6, '0')}`;
}

export async function saveSale(orgId: string, sale: ServerSale): Promise<ServerSale> {
  const o = orgState(orgId);
  const prev = o.sales.get(sale.id);
  o.sales.set(sale.id, sale);
  o.saleIndex.upsert(sale, prev);
  await cacheInvalidateOrg(orgId);
  return sale;
}

export async function getSale(orgId: string, saleId: string): Promise<ServerSale | null> {
  const cacheKey = `qbc:${orgId}:sale:${saleId}`;
  const cached = await cacheGet<ServerSale>(cacheKey);
  if (cached) return cached;
  const s = orgState(orgId).sales.get(saleId) ?? null;
  if (s) await cacheSet(cacheKey, s, 120);
  return s;
}

export async function listSales(orgId: string, query?: SaleQuery): Promise<ServerSale[]> {
  const cacheKey = `qbc:${orgId}:sales:${JSON.stringify(query ?? {})}`;
  const cached = await cacheGet<ServerSale[]>(cacheKey);
  if (cached) return cached;
  const o = orgState(orgId);
  const ids = o.saleIndex.queryIds(query);
  const sales = ids.map((id) => o.sales.get(id)).filter((s): s is ServerSale => !!s);
  let list = sales;
  if (query?.search) {
    const q = query.search.toLowerCase();
    list = sales.filter(
      (s) =>
        s.orderNumber.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        String(s.customerPhone).includes(q)
    );
  }
  await cacheSet(cacheKey, list, 45);
  return list;
}

export function getSaleIdByExternalRef(orgId: string, merchantId: string, ref: string): string | undefined {
  return orgState(orgId).saleIndex.getByExternal(merchantId, ref);
}

export function listMerchantsWithSheetSync(): { orgId: string; merchant: MerchantDoc }[] {
  const out: { orgId: string; merchant: MerchantDoc }[] = [];
  for (const [orgId, state] of orgs) {
    for (const m of state.merchants.values()) {
      if (m.sheetIntegration?.sheetSyncEnabled && (m.sheetIntegration.sheetId || m.sheetIntegration.publishedCsvUrl)) {
        out.push({ orgId, merchant: m });
      }
    }
  }
  return out;
}

export async function updateMerchantIntegration(
  orgId: string,
  merchantId: string,
  integration: MerchantDoc['sheetIntegration']
): Promise<void> {
  const m = await getMerchant(orgId, merchantId);
  if (!m) return;
  m.sheetIntegration = integration;
  orgState(orgId).merchants.set(merchantId, m);
  await cacheInvalidateOrg(orgId);
}

export function getSaleIdByOrderNumber(orgId: string, orderNumber: string): string | undefined {
  return orgState(orgId).saleIndex.getIdByOrderNumber(orderNumber);
}

export async function appendMpesaPaymentOnSale(
  orgId: string,
  orderNumber: string,
  patch: {
    amount: number;
    status: 'pending' | 'completed' | 'failed' | 'demo';
    phone: string;
    checkoutRequestId?: string;
    merchantRequestId?: string;
    resultDesc?: string;
  }
): Promise<ServerSale | null> {
  const id = getSaleIdByOrderNumber(orgId, orderNumber);
  if (!id) return null;
  const sale = orgState(orgId).sales.get(id);
  if (!sale) return null;
  const now = new Date().toISOString();
  const payId = `mpesa-${Date.now()}`;
  const payments = Array.isArray(sale.mpesaPayments) ? [...(sale.mpesaPayments as object[])] : [];
  payments.push({
    id: payId,
    type: 'mpesa_stk',
    amount: patch.amount,
    phone: patch.phone,
    status: patch.status,
    checkoutRequestId: patch.checkoutRequestId,
    merchantRequestId: patch.merchantRequestId,
    resultDesc: patch.resultDesc,
    createdAt: now,
  });
  let codPaid = typeof sale.codPaidAmount === 'number' ? sale.codPaidAmount : 0;
  const codAmount = typeof sale.codAmount === 'number' ? sale.codAmount : 0;
  if (patch.status === 'completed' || patch.status === 'demo') {
    codPaid = Math.min(codAmount, codPaid + patch.amount);
  }
  const next = {
    ...sale,
    mpesaPayments: payments,
    codPaidAmount: codPaid,
    updatedAt: now,
  } as ServerSale;
  return saveSale(orgId, next);
}

export async function appendMpesaPaymentBySaleId(
  orgId: string,
  saleId: string,
  patch: {
    amount: number;
    status: 'pending' | 'completed' | 'failed' | 'demo';
    phone: string;
    checkoutRequestId?: string;
    merchantRequestId?: string;
    resultDesc?: string;
  }
): Promise<ServerSale | null> {
  const sale = orgState(orgId).sales.get(saleId);
  if (!sale) return null;
  const now = new Date().toISOString();
  const payId = `mpesa-${Date.now()}`;
  const payments = Array.isArray(sale.mpesaPayments) ? [...(sale.mpesaPayments as object[])] : [];
  payments.push({
    id: payId,
    type: 'mpesa_stk',
    amount: patch.amount,
    phone: patch.phone,
    status: patch.status,
    checkoutRequestId: patch.checkoutRequestId,
    merchantRequestId: patch.merchantRequestId,
    resultDesc: patch.resultDesc,
    createdAt: now,
  });
  let codPaid = typeof sale.codPaidAmount === 'number' ? sale.codPaidAmount : 0;
  const codAmount = typeof sale.codAmount === 'number' ? sale.codAmount : 0;
  if (patch.status === 'completed' || patch.status === 'demo') {
    codPaid = Math.min(codAmount, codPaid + patch.amount);
  }
  const next = {
    ...sale,
    mpesaPayments: payments,
    codPaidAmount: codPaid,
    updatedAt: now,
  } as ServerSale;
  return saveSale(orgId, next);
}

export function memoryStoreStats(): {
  orgs: number;
  sales: number;
  merchants: number;
} {
  let sales = 0;
  let merchants = 0;
  for (const o of orgs.values()) {
    sales += o.sales.size;
    merchants += o.merchants.size;
  }
  return { orgs: orgs.size, sales, merchants };
}
