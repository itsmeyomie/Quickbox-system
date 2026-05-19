import express, { Request, Response } from 'express';
import { parseBulkCsv } from './bulk/csv-parser';
import {
  findMerchantById,
  importBulkRows,
  importFromRawOrders,
  resolveMerchant,
  syncMerchantSheet,
  verifyWebhookSecret,
} from './bulk/firestore-import';
import { BulkOrderRow } from './bulk/types';

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'quickbox-api' });
  });

  app.post('/v1/merchants/:merchantId/orders/bulk', async (req, res) => {
    try {
      const merchantId = req.params.merchantId;
      const orgIdQuery = typeof req.query['orgId'] === 'string' ? req.query['orgId'] : undefined;
      const located = orgIdQuery
        ? await resolveMerchant(orgIdQuery, merchantId)
        : await findMerchantById(merchantId);
      if (!located) {
        res.status(404).json({ error: 'Merchant not found' });
        return;
      }
      const { orgId, merchant } = located;
      if (!verifyWebhookSecret(merchant, req.header('authorization'))) {
        res.status(401).json({ error: 'Invalid or missing webhook secret' });
        return;
      }

      const body = req.body as { orders?: Record<string, unknown>[]; rows?: BulkOrderRow[]; csv?: string };
      let result;

      if (typeof body.csv === 'string') {
        const { rows, errors } = parseBulkCsv(body.csv);
        if (errors.length && !rows.length) {
          res.status(400).json({ error: errors.join('; ') });
          return;
        }
        result = await importBulkRows(orgId, merchantId, rows, 'api');
      } else if (Array.isArray(body.orders)) {
        result = await importFromRawOrders(orgId, merchantId, body.orders);
      } else if (Array.isArray(body.rows)) {
        result = await importBulkRows(orgId, merchantId, body.rows, 'api');
      } else {
        res.status(400).json({ error: 'Body must include orders[], rows[], or csv string' });
        return;
      }

      res.json(result);
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  /** Manual / cron trigger for one merchant (same secret as bulk). */
  app.post('/v1/merchants/:merchantId/sheets/sync', async (req, res) => {
    try {
      const merchantId = req.params.merchantId;
      const orgIdQuery = typeof req.query['orgId'] === 'string' ? req.query['orgId'] : undefined;
      const located = orgIdQuery
        ? await resolveMerchant(orgIdQuery, merchantId)
        : await findMerchantById(merchantId);
      if (!located) {
        res.status(404).json({ error: 'Merchant not found' });
        return;
      }
      const { orgId, merchant } = located;
      if (!verifyWebhookSecret(merchant, req.header('authorization'))) {
        res.status(401).json({ error: 'Invalid or missing webhook secret' });
        return;
      }
      const integration = merchant.sheetIntegration;
      if (!integration?.sheetId && !integration?.publishedCsvUrl) {
        res.status(400).json({ error: 'Sheet ID or published CSV URL not configured' });
        return;
      }
      const result = await syncMerchantSheet(orgId, merchantId, integration);
      res.json(result);
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  /** CORS preflight for browser (optional manual sync via API). */
  app.options('*', (_req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.status(204).send();
  });

  app.use((err: Error, _req: Request, res: Response, _next: express.NextFunction) => {
    res.status(500).json({ error: err.message });
  });

  return app;
}
