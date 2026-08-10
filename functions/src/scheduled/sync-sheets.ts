import { updateMerchantSyncError, syncMerchantSheet } from '../bulk/memory-import';
import { ensureBootstrap, listMerchantsWithSheetSync } from '../store/memory-store';

export async function runScheduledSheetSync(): Promise<{
  merchants: number;
  imported: number;
  errors: string[];
}> {
  ensureBootstrap();
  const targets = listMerchantsWithSheetSync();
  let imported = 0;
  const errors: string[] = [];

  for (const { orgId, merchant } of targets) {
    const integration = merchant.sheetIntegration;
    if (!integration) continue;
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

  return { merchants: targets.length, imported, errors };
}
