import * as admin from 'firebase-admin';
import { parseBulkCsv } from './csv-parser';
import { SaleStatus } from './sheet-status-map';
import {
  BulkImportResult,
  BulkOrderRow,
  BulkOrderSource,
  MerchantDoc,
  MerchantSheetIntegration,
} from './types';

const db = () => admin.firestore();

export async function getMerchant(orgId: string, merchantId: string): Promise<MerchantDoc | null> {
  const snap = await db().doc(`orgs/${orgId}/merchants/${merchantId}`).get();
  if (!snap.exists) return null;
  return { id: snap.id, ...(snap.data() as Omit<MerchantDoc, 'id'>) };
}

export async function resolveMerchant(
  orgId: string,
  merchantId: string
): Promise<{ orgId: string; merchant: MerchantDoc } | null> {
  const merchant = await getMerchant(orgId, merchantId);
  return merchant ? { orgId, merchant } : null;
}

export function findMerchantById(merchantId: string): Promise<{ orgId: string; merchant: MerchantDoc } | null> {
  return db()
    .collectionGroup('merchants')
    .where(admin.firestore.FieldPath.documentId(), '==', merchantId)
    .limit(1)
    .get()
    .then((snap) => {
      if (snap.empty) return null;
      const doc = snap.docs[0];
      const orgId = doc.ref.parent.parent?.id;
      if (!orgId) return null;
      return { orgId, merchant: { id: doc.id, ...(doc.data() as Omit<MerchantDoc, 'id'>) } };
    });
}

export function verifyWebhookSecret(merchant: MerchantDoc, authHeader: string | undefined): boolean {
  const secret = merchant.sheetIntegration?.webhookSecret?.trim();
  if (!secret) return false;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  return token.length > 0 && token === secret;
}

export async function importBulkRows(
  orgId: string,
  merchantId: string,
  rows: BulkOrderRow[],
  source: BulkOrderSource
): Promise<BulkImportResult> {
  const merchant = await getMerchant(orgId, merchantId);
  if (!merchant) {
    throw new Error('Merchant not found');
  }
  if (merchant.active === false) {
    throw new Error('Merchant is inactive');
  }

  const result: BulkImportResult = { imported: 0, updated: 0, skipped: 0, failed: 0, rows: [] };
  const salesCol = db().collection(`orgs/${orgId}/sales`);

  for (const row of rows) {
    if (row.externalRef) {
      const dup = await salesCol
        .where('merchantId', '==', merchantId)
        .where('externalRef', '==', row.externalRef)
        .limit(1)
        .get();
      if (!dup.empty) {
        const doc = dup.docs[0];
        const current = doc.data()['status'] as SaleStatus;
        if (current !== row.status) {
          await applyImportedSaleStatus(orgId, doc.id, doc.data()['trackingToken'] as string, row.status);
          result.updated++;
          result.rows.push({
            rowNumber: row.rowNumber,
            success: true,
            orderNumber: doc.data()['orderNumber'] as string,
            orderId: doc.id,
          });
        } else {
          result.skipped++;
          result.rows.push({ rowNumber: row.rowNumber, success: true, skipped: true });
        }
        continue;
      }
    }

    try {
      const sale = await createSale(orgId, merchantId, merchant.name, row, source);
      result.imported++;
      result.rows.push({
        rowNumber: row.rowNumber,
        success: true,
        orderNumber: sale.orderNumber,
        orderId: sale.id,
      });
    } catch (e) {
      result.failed++;
      result.rows.push({
        rowNumber: row.rowNumber,
        success: false,
        error: (e as Error).message,
      });
    }
  }

  await logImportBatch(orgId, merchantId, source, result);
  return result;
}

async function createSale(
  orgId: string,
  merchantId: string,
  merchantName: string | undefined,
  row: BulkOrderRow,
  source: BulkOrderSource
): Promise<{ id: string; orderNumber: string }> {
  const now = new Date().toISOString();
  const lineItems = [{ name: row.productName, quantity: row.quantity, unitPrice: row.unitPrice }];
  const subtotal = lineItems.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
  const orderNumber = await nextOrderNumber(orgId);
  const id = db().collection(`orgs/${orgId}/sales`).doc().id;

  const status = row.status ?? 'pending';
  const statusHistory: { status: SaleStatus; at: string; by: string }[] = [
    { status: 'pending', at: now, by: 'bulk-import' },
  ];
  if (status !== 'pending') {
    statusHistory.push({ status, at: now, by: 'bulk-import' });
  }

  const sale = {
    id,
    orgId,
    orderNumber,
    merchantId,
    merchantName,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    deliveryAddress: {
      line1: row.addressLine1,
      city: row.city,
      zone: row.zone,
    },
    lineItems,
    status,
    statusHistory,
    codAmount: row.codAmount,
    deliveryFee: row.deliveryFee,
    totalAmount: subtotal + row.deliveryFee,
    paymentMethod: row.paymentMethod,
    scheduledDate: row.scheduledDate,
    notes: row.notes,
    trackingToken: `trk-${crypto.randomUUID().replace(/-/g, '')}`,
    waybillPrinted: false,
    source,
    externalRef: row.externalRef,
    zone: row.zone,
    createdAt: now,
    updatedAt: now,
  };

  const batch = db().batch();
  batch.set(db().doc(`orgs/${orgId}/sales/${id}`), sale);
  batch.set(
    db().doc(`publicTracking/${sale.trackingToken}`),
    {
      orgId,
      saleId: id,
      orderNumber,
      status: sale.status,
      merchantName,
      customerName: row.customerName,
      updatedAt: now,
    },
    { merge: true }
  );
  await batch.commit();

  return { id, orderNumber };
}

async function applyImportedSaleStatus(
  orgId: string,
  saleId: string,
  trackingToken: string,
  status: SaleStatus
): Promise<void> {
  const now = new Date().toISOString();
  const saleRef = db().doc(`orgs/${orgId}/sales/${saleId}`);
  await saleRef.update({
    status,
    updatedAt: now,
    statusHistory: admin.firestore.FieldValue.arrayUnion({
      status,
      at: now,
      by: 'import',
      note: 'Updated from sheet sync',
    }),
  });
  await db().doc(`publicTracking/${trackingToken}`).set({ status, updatedAt: now }, { merge: true });
}

async function nextOrderNumber(orgId: string): Promise<string> {
  const counterRef = db().doc(`orgs/${orgId}/meta/counters`);
  const orderNumber = await db().runTransaction(async (tx) => {
    const snap = await tx.get(counterRef);
    const seq = (snap.data()?.['orderSeq'] as number | undefined) ?? 100;
    const next = seq + 1;
    tx.set(counterRef, { orderSeq: next }, { merge: true });
    return `QBC-NAI-${String(next).padStart(6, '0')}`;
  });
  return orderNumber;
}

async function logImportBatch(
  orgId: string,
  merchantId: string,
  source: BulkOrderSource,
  result: BulkImportResult
): Promise<void> {
  await db().collection(`orgs/${orgId}/importBatches`).add({
    merchantId,
    source,
    imported: result.imported,
    skipped: result.skipped,
    failed: result.failed,
    createdAt: new Date().toISOString(),
  });
}

export async function importFromRawOrders(
  orgId: string,
  merchantId: string,
  rawOrders: Record<string, unknown>[]
): Promise<BulkImportResult> {
  const lines: string[] = [];
  if (rawOrders.length > 0) {
    const headerKeys = Object.keys(rawOrders[0]).map((k) =>
      k.trim().toLowerCase().replace(/\s+/g, '_')
    );
    lines.push(headerKeys.join(','));
    for (const o of rawOrders) {
      lines.push(
        headerKeys
          .map((h) => {
            const key = Object.keys(o).find(
              (k) => k.trim().toLowerCase().replace(/\s+/g, '_') === h
            );
            return csvEscape(String(key != null ? o[key] : ''));
          })
          .join(',')
      );
    }
  }
  const { rows, errors } = parseBulkCsv(lines.join('\n'));
  if (errors.length && !rows.length) {
    throw new Error(errors.join('; '));
  }
  return importBulkRows(orgId, merchantId, rows, 'api');
}

function csvEscape(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function syncMerchantSheet(
  orgId: string,
  merchantId: string,
  integration: MerchantSheetIntegration
): Promise<BulkImportResult> {
  const { fetchPublishedSheetCsv } = await import('./sheets');
  const csvText = await fetchPublishedSheetCsv(integration);
  const { rows, errors } = parseBulkCsv(csvText);
  if (errors.length && !rows.length) {
    throw new Error(errors.join('; '));
  }
  const result = await importBulkRows(orgId, merchantId, rows, 'google_sheet');
  await db()
    .doc(`orgs/${orgId}/merchants/${merchantId}`)
    .set(
      {
        sheetIntegration: {
          ...integration,
          lastSyncAt: new Date().toISOString(),
          lastSyncImported: result.imported,
          lastSyncError: admin.firestore.FieldValue.delete(),
        },
      },
      { merge: true }
    );
  return result;
}

export async function updateMerchantSyncError(
  orgId: string,
  merchantId: string,
  integration: MerchantSheetIntegration,
  message: string
): Promise<void> {
  await db()
    .doc(`orgs/${orgId}/merchants/${merchantId}`)
    .set(
      {
        sheetIntegration: {
          ...integration,
          lastSyncAt: new Date().toISOString(),
          lastSyncError: message.slice(0, 500),
        },
      },
      { merge: true }
    );
}
