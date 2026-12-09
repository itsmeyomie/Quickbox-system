import express, { NextFunction, Request, Response } from 'express';
import type { AuthUser, DataAdapter } from '../shared/data-core/index';
import { Actor, can, MoneyAction } from '../shared/domain/access';
import { MoneyRepos, MoneyService } from '../shared/domain/money-service';
import type { FailureReason } from '../shared/models/index';

export interface MoneyApiDeps {
  /** Turns a bearer token into the signed-in user, or undefined if it is not valid. */
  verifyToken(token: string): Promise<AuthUser | undefined>;
  /** The company's database; always chosen from the verified user's tenant, never from the request. */
  adapterFor(tenantId: string): DataAdapter<MoneyRepos>;
}

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

type Authed = Request & { user: AuthUser; money: MoneyService; adapter: DataAdapter<MoneyRepos> };

const FAILURE_REASONS: FailureReason[] = [
  'unreachable',
  'refused',
  'wrong_address',
  'not_home',
  'reschedule_requested',
  'no_cash',
  'other',
];

function str(body: unknown, key: string, max = 500): string {
  const v = (body as Record<string, unknown> | undefined)?.[key];
  if (typeof v !== 'string') throw new HttpError(400, `${key} is required`);
  if (v.length > max) throw new HttpError(400, `${key} is too long`);
  return v;
}
function optStr(body: unknown, key: string, max = 500): string | undefined {
  const v = (body as Record<string, unknown> | undefined)?.[key];
  if (v === undefined || v === null || v === '') return undefined;
  if (typeof v !== 'string') throw new HttpError(400, `${key} must be text`);
  if (v.length > max) throw new HttpError(400, `${key} is too long`);
  return v;
}
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function actorOf(u: AuthUser): Actor {
  return { role: u.role, driverId: u.driverId, merchantId: u.merchantId };
}

function wrap(handler: (req: Authed, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req as Authed, res).catch(next);
  };
}

export function mountMoneyRoutes(app: express.Express, deps: MoneyApiDeps): void {
  const router = express.Router();

  // 1. Authenticate every request.
  router.use(async (req, _res, next) => {
    try {
      const header = req.header('Authorization') ?? '';
      const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
      if (!token) throw new HttpError(401, 'Sign in required');
      const user = await deps.verifyToken(token);
      if (!user || !user.tenantId) throw new HttpError(401, 'Invalid or expired sign-in');
      const adapter = deps.adapterFor(user.tenantId);
      const a = req as Authed;
      a.user = user;
      a.adapter = adapter;
      a.money = new MoneyService(adapter, {
        orgId: user.tenantId,
        actor: () => user.displayName || user.email || user.uid,
      });
      next();
    } catch (e) {
      next(e);
    }
  });

  const require = (req: Authed, action: MoneyAction, sale?: { assignedDriverId?: string }): void => {
    if (!can(actorOf(req.user), action, sale)) throw new HttpError(403, 'You are not allowed to do this');
  };

  // 2. Rider / operations: record the outcome of a delivery.
  router.post(
    '/deliveries/:saleId/complete',
    wrap(async (req, res) => {
      const sale = await req.adapter.repos.sales.get(req.params['saleId'] as string);
      if (!sale) throw new HttpError(404, 'Order not found');
      require(req, 'delivery.complete', sale);
      const cash = Number((req.body as Record<string, unknown>)?.['cashCollected']);
      const done = await req.money.recordDelivery(sale.id, {
        cashCollected: cash,
        note: optStr(req.body, 'note'),
      });
      res.json({ sale: done });
    })
  );

  router.post(
    '/deliveries/:saleId/fail',
    wrap(async (req, res) => {
      const sale = await req.adapter.repos.sales.get(req.params['saleId'] as string);
      if (!sale) throw new HttpError(404, 'Order not found');
      require(req, 'delivery.fail', sale);
      const reason = str(req.body, 'reason') as FailureReason;
      if (!FAILURE_REASONS.includes(reason)) throw new HttpError(400, 'Unknown failure reason');
      const failed = await req.money.recordFailedDelivery(sale.id, reason, optStr(req.body, 'note'));
      res.json({ sale: failed });
    })
  );

  // 3. Finance: remittances. The server builds every batch itself; clients never send totals.
  function period(body: unknown): { merchantId: string; start: string; end: string } {
    const merchantId = str(body, 'merchantId', 100);
    const start = str(body, 'periodStart', 10);
    const end = str(body, 'periodEnd', 10);
    if (!DATE.test(start) || !DATE.test(end)) throw new HttpError(400, 'Dates must be YYYY-MM-DD');
    if (start > end) throw new HttpError(400, 'Start date is after end date');
    return { merchantId, start, end };
  }

  router.post(
    '/remittances/preview',
    wrap(async (req, res) => {
      require(req, 'remittance.preview');
      const p = period(req.body);
      res.json({ batch: await req.money.previewRemittance(p.merchantId, p.start, p.end) });
    })
  );

  router.post(
    '/remittances',
    wrap(async (req, res) => {
      require(req, 'remittance.save');
      const p = period(req.body);
      const draft = await req.money.previewRemittance(p.merchantId, p.start, p.end);
      if (draft.orderCount === 0) throw new HttpError(400, 'No unpaid delivered orders in this period');
      res.status(201).json({ batch: await req.money.saveRemittance(draft) });
    })
  );

  router.get(
    '/remittances',
    wrap(async (req, res) => {
      require(req, 'remittance.list');
      const page = await req.adapter.repos.remittances.list({ orderBy: [{ field: 'createdAt', direction: 'desc' }], limit: 200 });
      res.json({ batches: page.items });
    })
  );

  router.post(
    '/remittances/:id/pay',
    wrap(async (req, res) => {
      require(req, 'remittance.pay');
      res.json({ batch: await req.money.markRemittancePaid(req.params['id'] as string, str(req.body, 'reference', 100)) });
    })
  );

  router.post(
    '/remittances/:id/reverse',
    wrap(async (req, res) => {
      require(req, 'remittance.reverse');
      res.json({ batch: await req.money.reverseRemittance(req.params['id'] as string, str(req.body, 'reason', 300)) });
    })
  );

  // 4. Errors: business-rule messages are safe to show; anything else is hidden.
  router.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    if (/not found$/i.test(err.message)) {
      res.status(404).json({ error: err.message });
      return;
    }
    if (BUSINESS_ERRORS.some((re) => re.test(err.message))) {
      res.status(400).json({ error: err.message });
      return;
    }
    console.error('money api error', err);
    res.status(500).json({ error: 'Something went wrong. Try again.' });
  });

  app.use('/v2/money', router);
}

const BUSINESS_ERRORS = [
  /^Only /,
  /^Cash collected/,
  /^Explain why/,
  /^Describe what happened/,
  /^Enter the payment reference/,
  /^A reason is required/,
  /already in remittance/,
  /already reversed/,
];
