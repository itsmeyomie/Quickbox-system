import { parseBulkCsv } from './csv-parser';
import {
  BulkImportResult,
  BulkOrderRow,
  BulkOrderSource,
  MerchantDoc,
  MerchantSheetIntegration,
} from './types';
import {
  getMerchant,
  getSaleIdByExternalRef,
  listSales,
  nextOrderNumber,
  saveSale,
  updateMerchantIntegration,
} from '../store/memory-store';
import { ServerSale } from '../store/sale-index';

export async function resolveMerchant(orgId: string, merchantId: string) {
  const merchant = await getMerchant(orgId, merchantId);
  return merchant ? { orgId, merchant } : null;
}

export { findMerchantById } from '../store/memory-store';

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
  if (!merchant) throw new Error('Merchant not found');
  if (merchant.active === false) throw new Error('Merchant is inactive');

  const result: BulkImportResult = { imported: 0, updated: 0, skipped: 0, failed: 0, rows: [] };

  for (const row of rows) {
    if (row.externalRef) {
      const existingId = getSaleIdByExternalRef(orgId, merchantId, row.externalRef);
      if (existingId) {
        const existing = (await listSales(orgId)).find((s) => s.id === existingId);
        if (existing && existing.status !== row.status) {
          const now = new Date().toISOString();
          existing.status = row.status;
          existing.updatedAt = now;
          const hist = (existing.statusHistory as { status: string; at: string; by: string }[]) ?? [];
          hist.push({ status: row.status, at: now, by: 'import' });
          existing.statusHistory = hist;
          await saveSale(orgId, existing);
          result.updated++;
          result.rows.push({
            rowNumber: row.rowNumber,
            success: true,
            orderNumber: existing.orderNumber,
            orderId: existing.id,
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

  return result;
}

async function createSale(
  orgId: string,
  merchantId: string,
  merchantName: string | undefined,
  row: BulkOrderRow,
  source: BulkOrderSource
): Promise<ServerSale> {
  const now = new Date().toISOString();
  const lineItems = [{ name: row.productName, quantity: row.quantity, unitPrice: row.unitPrice }];
  const subtotal = lineItems.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
  const orderNumber = nextOrderNumber(orgId);
  const id = `sale-${crypto.randomUUID().slice(0, 12)}`;
  const status = row.status ?? 'pending';
  const statusHistory = [{ status: 'pending', at: now, by: 'bulk-import' }];
  if (status !== 'pending') statusHistory.push({ status, at: now, by: 'bulk-import' });

  const sale: ServerSale = {
    id,
    orgId,
    orderNumber,
    merchantId,
    merchantName,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    deliveryAddress: { line1: row.addressLine1, city: row.city, zone: row.zone },
    lineItems,
    status,
    statusHistory,
    codAmount: row.codAmount,
    deliveryFee: row.deliveryFee,
    totalAmount: subtotal + row.deliveryFee,
    paymentMethod: row.paymentMethod,
    scheduledDate: row.scheduledDate,
    notes: row.notes,
    // 122 random bits: cannot be guessed or derived from the order id (F-15).
    trackingToken: `trk-${crypto.randomUUID().replace(/-/g, '')}`,
    waybillPrinted: false,
    source,
    externalRef: row.externalRef,
    zone: row.zone,
    createdAt: now,
    updatedAt: now,
  };

  return saveSale(orgId, sale);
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
  if (errors.length && !rows.length) throw new Error(errors.join('; '));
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
  if (errors.length && !rows.length) throw new Error(errors.join('; '));
  const result = await importBulkRows(orgId, merchantId, rows, 'google_sheet');
  await updateMerchantIntegration(orgId, merchantId, {
    ...integration,
    lastSyncAt: new Date().toISOString(),
    lastSyncImported: result.imported,
    lastSyncError: undefined,
  });
  return result;
}

export async function updateMerchantSyncError(
  orgId: string,
  merchantId: string,
  integration: MerchantSheetIntegration,
  message: string
): Promise<void> {
  await updateMerchantIntegration(orgId, merchantId, {
    ...integration,
    lastSyncAt: new Date().toISOString(),
    lastSyncError: message.slice(0, 500),
  });
}
