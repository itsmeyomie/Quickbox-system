import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AsyncDataService } from './async-data.service';

export interface StkPushResponse {
  ok?: boolean;
  demo?: boolean;
  ResponseCode?: string | number;
  CheckoutRequestID?: string;
  MerchantRequestID?: string;
  CustomerMessage?: string;
  error?: string;
}

@Injectable({ providedIn: 'root' })
export class MpesaService {
  private readonly data = inject(AsyncDataService).api;

  get stkUiEnabled(): boolean {
    return environment.mpesa.stkUiEnabled;
  }

  apiConfigured(): boolean {
    return !environment.apiBaseUrl.includes('YOUR_PROJECT');
  }

  /**
   * Initiate STK. Browser-only demo records payment locally.
   * With `apiBaseUrl` set, calls Cloud Function Daraja proxy (still works in demo DB if API returns demo).
   */
  async initiateStk(params: {
    saleId: string;
    phone: string;
    amount: number;
    transactionDesc?: string;
  }): Promise<StkPushResponse> {
    const phone = this.formatMsisdn(params.phone);
    const amount = Math.floor(params.amount);
    const desc = (params.transactionDesc ?? 'COD').slice(0, 13);

    if (!this.apiConfigured()) {
      await this.data.recordMpesaPaymentAttempt(params.saleId, {
        type: 'mpesa_stk',
        amount,
        phone,
        status: 'demo',
        checkoutRequestId: `DEMO-${Date.now()}`,
        resultDesc: 'Local demo — set environment.apiBaseUrl + Cloud Functions MPESA_* for live STK.',
      });
      return {
        ok: true,
        demo: true,
        CustomerMessage: 'Demo payment recorded in your browser session.',
      };
    }

    try {
      const res = await fetch(`${environment.apiBaseUrl.replace(/\/$/, '')}/v1/mpesa/stk-push`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orgId: (await this.data.getOrg()).id,
          saleId: params.saleId,
          phone,
          amount,
          transactionDesc: desc,
        }),
      });
      const json = (await res.json()) as StkPushResponse & { error?: string };
      if (!res.ok) {
        await this.data.recordMpesaPaymentAttempt(params.saleId, {
          type: 'mpesa_stk',
          amount,
          phone,
          status: 'failed',
          resultDesc: json.error ?? `HTTP ${res.status}`,
        });
        return { ok: false, error: json.error ?? `HTTP ${res.status}` };
      }

      if (json.demo) {
        await this.data.recordMpesaPaymentAttempt(params.saleId, {
          type: 'mpesa_stk',
          amount,
          phone,
          status: 'demo',
          resultDesc: String(json.CustomerMessage ?? 'API demo'),
        });
        return json;
      }

      const code = json.ResponseCode;
      const ok = code === 0 || code === '0';
      if (ok && json.CheckoutRequestID) {
        await this.data.recordMpesaPaymentAttempt(params.saleId, {
          type: 'mpesa_stk',
          amount,
          phone,
          status: 'pending',
          checkoutRequestId: json.CheckoutRequestID,
          merchantRequestId: json.MerchantRequestID,
        });
      } else if (!ok) {
        await this.data.recordMpesaPaymentAttempt(params.saleId, {
          type: 'mpesa_stk',
          amount,
          phone,
          status: 'failed',
          resultDesc: String(json.CustomerMessage ?? json.error ?? 'STK failed'),
        });
      }
      return json;
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  }

  formatMsisdn(raw: string): string {
    const d = raw.replace(/\D/g, '');
    if (d.startsWith('254') && d.length >= 12) return d.slice(0, 12);
    if (d.startsWith('0') && d.length >= 10) return `254${d.slice(1)}`.slice(0, 12);
    if (d.length >= 9) return `254${d.slice(-9)}`;
    return d;
  }
}
