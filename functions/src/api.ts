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
import { saleInScope, salesScope } from './shared/domain/access';
import type { AuthUser } from './shared/data-core/index';

export function createApiApp(moneyDeps?: MoneyApiDeps): express.Express {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  mountMpesaRoutes(app);
  if (moneyDeps) mountMoneyRoutes(app, moneyDeps);

  // Public health check: confirms the service is up and nothing else (no counts, no config).
  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'quickbox-api' });
  });

  /** Signed-in user for the /v1 read routes. Without auth configured these routes stay closed. */
  async function signedIn(req: Request, res: Response): Promise<AuthUser | undefined> {
    if (!moneyDeps) {
      res.status(503).json({ error: 'Sign-in is not configured on this server' });
      return undefined;
    }
    const header = req.header('Authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const user = token ? await moneyDeps.verifyToken(token) : undefined;
    if (!user || !user.tenantId) {
      res.status(401).json({ error: 'Sign in required' });
      return undefined;
    }
    return user;
  }

  // Operational stats: company administrators only.
  app.get('/v1/cache/stats', async (req, res) => {
    const user = await signedIn(req, res);
    if (!user) return;
    if (user.role !== 'super_admin') {
      res.status(403).json({ error: 'You are not allowed to do this' });
      return;
    }
    res.json({
      redis: { enabled: isRedisEnabled(), connected: await redisPing() },
      memory: cacheMemoryStats(),
      store: memoryStoreStats(),
      mpesa: { darajaConfigured: await mpesaOAuthSmoke() },
    });
  });

  app.get('/v1/orgs/:orgId/sales', async (req, res) => {
    try {
      const user = await signedIn(req, res);
      if (!user) return;
      const orgId = req.params.orgId;
      // A user can only read their own company, and only the orders their role allows.
      if (user.tenantId !== orgId) {
        res.status(403).json({ error: 'You are not allowed to do this' });
        return;
      }
      const scope = salesScope({ role: user.role, merchantId: user.merchantId, driverId: user.driverId });
      if (!scope) {
        res.status(403).json({ error: 'You are not allowed to do this' });
        return;
      }
      ensureBootstrap();
      const sales = await listSales(orgId, {
        status: typeof req.query['status'] === 'string' ? req.query['status'] : undefined,
        merchantId: scope.kind === 'merchant' ? scope.merchantId : typeof req.query['merchantId'] === 'string' ? req.query['merchantId'] : undefined,
        driverId: scope.kind === 'driver' ? scope.driverId : typeof req.query['driverId'] === 'string' ? req.query['driverId'] : undefined,
        search: typeof req.query['search'] === 'string' ? req.query['search'] : undefined,
      });
      res.json({ sales, count: sales.length });
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  app.get('/v1/orgs/:orgId/sales/:saleId', async (req, res) => {
    try {
      const user = await signedIn(req, res);
      if (!user) return;
      if (user.tenantId !== req.params.orgId) {
        res.status(403).json({ error: 'You are not allowed to do this' });
        return;
      }
      const scope = salesScope({ role: user.role, merchantId: user.merchantId, driverId: user.driverId });
      if (!scope) {
        res.status(403).json({ error: 'You are not allowed to do this' });
        return;
      }
      ensureBootstrap();
      const sale = await getSale(req.params.orgId, req.params.saleId);
      // Orders outside the user's scope look exactly like orders that do not exist.
      if (!sale || !saleInScope(scope, sale as { merchantId?: string; assignedDriverId?: string })) {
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
