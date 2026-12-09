import express, { Request, Response } from 'express';
import { parseBulkCsv } from './bulk/csv-parser';
import {
  findMerchantById,
  importBulkRows,
  importFromRawOrders,
  resolveMerchant,
  syncMerchantSheet,
  verifyWebhookSecret,
} from './bulk/memory-import';
import { BulkOrderRow } from './bulk/types';
import { cacheMemoryStats } from './cache/cache-layer';
import { isRedisEnabled, redisPing } from './cache/redis-client';
import { ensureBootstrap, getSale, listSales, memoryStoreStats } from './store/memory-store';
import { mountMpesaRoutes, mpesaOAuthSmoke } from './mpesa/mpesa-routes';
import { mountMoneyRoutes, MoneyApiDeps } from './v2/money-routes';

export function createApiApp(moneyDeps?: MoneyApiDeps): express.Express {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  mountMpesaRoutes(app);
  if (moneyDeps) mountMoneyRoutes(app, moneyDeps);

  app.get('/health', async (_req, res) => {
    ensureBootstrap();
    res.json({
      ok: true,
      service: 'quickbox-api',
      dataBackend: 'memory',
      redis: isRedisEnabled() ? await redisPing() : false,
      store: memoryStoreStats(),
      cache: cacheMemoryStats(),
      mpesa: { darajaConfigured: await mpesaOAuthSmoke() },
    });
  });

  app.get('/v1/cache/stats', async (_req, res) => {
    res.json({
      redis: { enabled: isRedisEnabled(), connected: await redisPing() },
      memory: cacheMemoryStats(),
      store: memoryStoreStats(),
    });
  });

  app.get('/v1/orgs/:orgId/sales', async (req, res) => {
    try {
      ensureBootstrap();
      const orgId = req.params.orgId;
      const sales = await listSales(orgId, {
        status: typeof req.query['status'] === 'string' ? req.query['status'] : undefined,
        merchantId: typeof req.query['merchantId'] === 'string' ? req.query['merchantId'] : undefined,
        driverId: typeof req.query['driverId'] === 'string' ? req.query['driverId'] : undefined,
        search: typeof req.query['search'] === 'string' ? req.query['search'] : undefined,
      });
      res.json({ sales, count: sales.length });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  app.get('/v1/orgs/:orgId/sales/:saleId', async (req, res) => {
    try {
      ensureBootstrap();
      const sale = await getSale(req.params.orgId, req.params.saleId);
      if (!sale) {
        res.status(404).json({ error: 'Sale not found' });
        return;
      }
      res.json(sale);
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  app.post('/v1/merchants/:merchantId/orders/bulk', async (req, res) => {
    try {
      ensureBootstrap();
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

  app.post('/v1/merchants/:merchantId/sheets/sync', async (req, res) => {
    try {
      ensureBootstrap();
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
