import * as admin from 'firebase-admin';
import { syncMerchantSheet, updateMerchantSyncError } from '../bulk/firestore-import';
import { MerchantDoc } from '../bulk/types';

const db = () => admin.firestore();

export async function runScheduledSheetSync(): Promise<{
  merchants: number;
  imported: number;
  errors: string[];
}> {
  const snap = await db()
    .collectionGroup('merchants')
    .where('sheetIntegration.sheetSyncEnabled', '==', true)
    .get();

  let imported = 0;
  const errors: string[] = [];

  for (const doc of snap.docs) {
    const orgId = doc.ref.parent.parent?.id;
    if (!orgId) continue;

    const merchant: MerchantDoc = { id: doc.id, ...(doc.data() as Omit<MerchantDoc, 'id'>) };
    const integration = merchant.sheetIntegration;
    if (!integration) continue;
    if (!integration.sheetId && !integration.publishedCsvUrl) {
      errors.push(`${merchant.id}: no sheet configured`);
      continue;
    }
    if (merchant.active === false) continue;

    try {
      const result = await syncMerchantSheet(orgId, merchant.id, integration);
      imported += result.imported;
    } catch (e) {
      const msg = `${merchant.id}: ${(e as Error).message}`;
      errors.push(msg);
      await updateMerchantSyncError(orgId, merchant.id, integration, (e as Error).message);
    }
  }

  return { merchants: snap.size, imported, errors };
}
