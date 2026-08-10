import type { Express, Request, Response } from 'express';
import {
  appendMpesaPaymentBySaleId,
  ensureBootstrap,
  getSale,
} from '../store/memory-store';
import { darajaBase, fetchAccessToken, formatKenyaMsisdn, initiateStkPush } from './daraja-stk';
import { pendingStkDelete, pendingStkGet, pendingStkSet } from './pending-checkout';

export function mountMpesaRoutes(app: Express): void {
  app.get('/v1/mpesa/config', (_req: Request, res: Response) => {
    const configured = !!(
      process.env.MPESA_CONSUMER_KEY &&
      process.env.MPESA_CONSUMER_SECRET &&
      process.env.MPESA_SHORTCODE &&
      process.env.MPESA_PASSKEY &&
      process.env.MPESA_CALLBACK_URL
    );
    res.json({
      configured,
      base: darajaBase(),
      env: process.env.MPESA_ENV ?? 'sandbox',
    });
  });

  app.post('/v1/mpesa/stk-push', async (req: Request, res: Response) => {
    try {
      ensureBootstrap();
      const orgId = String(req.body?.orgId ?? '');
      const saleId = String(req.body?.saleId ?? '');
      const phone = String(req.body?.phone ?? '');
      const amount = Number(req.body?.amount);
      const transactionDesc = String(req.body?.transactionDesc ?? 'COD');

      if (!orgId || !saleId || !phone || !Number.isFinite(amount)) {
        res.status(400).json({ error: 'orgId, saleId, phone, amount required' });
        return;
      }
      if (amount < 1 || amount > 250000) {
        res.status(400).json({ error: 'amount must be 1–250000' });
        return;
      }

      const darajaReady = !!(
        process.env.MPESA_CONSUMER_KEY &&
        process.env.MPESA_CONSUMER_SECRET &&
        process.env.MPESA_SHORTCODE &&
        process.env.MPESA_PASSKEY &&
        process.env.MPESA_CALLBACK_URL
      );

      if (!darajaReady) {
        await appendMpesaPaymentBySaleId(orgId, saleId, {
          amount: Math.floor(amount),
          status: 'demo',
          phone: formatKenyaMsisdn(phone),
          resultDesc: 'Server demo — set MPESA_* environment variables for real STK.',
        });
        res.json({
          ok: true,
          demo: true,
          ResponseCode: '0',
          CustomerMessage: 'Demo STK recorded on API memory store. Configure Daraja for live prompts.',
        });
        return;
      }

      const sale = await getSale(orgId, saleId);
      if (!sale) {
        res.status(404).json({
          error:
            'Sale not found on API. For live STK, orders must exist on the same backend as this function (sync from Firestore or post orders to API).',
        });
        return;
      }

      const msisdn = formatKenyaMsisdn(phone);
      const accRef = String(sale.orderNumber ?? saleId).replace(/\s/g, '').slice(0, 12);
      const out = await initiateStkPush({
        phone: msisdn,
        amount: Math.floor(amount),
        accountReference: accRef,
        transactionDesc: transactionDesc || 'COD',
      });

      const checkoutId = out.CheckoutRequestID as string | undefined;
      const code = out.ResponseCode;
      const ok = code === 0 || code === '0';
      if (checkoutId && ok) {
        pendingStkSet(checkoutId, {
          orgId,
          saleId,
          amount: Math.floor(amount),
          phone: msisdn,
        });
      }

      res.json(out);
    } catch (e) {
      res.status(500).json({ error: (e as Error).message });
    }
  });

  /** Safaricom POSTs JSON here — must be a public HTTPS URL in Daraja app settings. */
  app.post('/v1/webhooks/mpesa/callback', async (req: Request, res: Response) => {
    try {
      const cb = (req.body as { Body?: { stkCallback?: Record<string, unknown> } })?.Body?.stkCallback;
      if (!cb) {
        res.status(200).json({ ResultCode: 0, ResultDesc: 'ok' });
        return;
      }
      const checkoutRequestId = String(cb.CheckoutRequestID ?? '');
      const resultCode = Number(cb.ResultCode ?? 1);
      const resultDesc = String(cb.ResultDesc ?? '');
      const pending = pendingStkGet(checkoutRequestId);
      if (pending) {
        await appendMpesaPaymentBySaleId(pending.orgId, pending.saleId, {
          amount: pending.amount,
          phone: pending.phone,
          status: resultCode === 0 ? 'completed' : 'failed',
          checkoutRequestId,
          resultDesc,
        });
        pendingStkDelete(checkoutRequestId);
      }
      res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
    } catch {
      res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
    }
  });
}

/** Health check helper: OAuth only (no STK). */
export async function mpesaOAuthSmoke(): Promise<boolean> {
  try {
    if (!process.env.MPESA_CONSUMER_KEY) return false;
    await fetchAccessToken();
    return true;
  } catch {
    return false;
  }
}
