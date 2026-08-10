/**
 * Safaricom Daraja Lipa na M-Pesa Online STK Push.
 * Set env: MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_SHORTCODE, MPESA_PASSKEY,
 * MPESA_CALLBACK_URL (public HTTPS), MPESA_ENV=sandbox|live
 */

export function darajaBase(): string {
  return process.env.MPESA_ENV === 'live'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke';
}

function lipaTimestamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

export async function fetchAccessToken(): Promise<string> {
  const key = process.env.MPESA_CONSUMER_KEY;
  const secret = process.env.MPESA_CONSUMER_SECRET;
  if (!key || !secret) throw new Error('MPESA_CONSUMER_KEY and MPESA_CONSUMER_SECRET required');
  const auth = Buffer.from(`${key}:${secret}`).toString('base64');
  const res = await fetch(`${darajaBase()}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` },
  });
  const j = (await res.json()) as { access_token?: string; error_description?: string; errorMessage?: string };
  if (!j.access_token) throw new Error(j.error_description ?? j.errorMessage ?? 'OAuth failed');
  return j.access_token;
}

export async function initiateStkPush(params: {
  phone: string;
  amount: number;
  accountReference: string;
  transactionDesc: string;
}): Promise<Record<string, unknown>> {
  const shortcode = process.env.MPESA_SHORTCODE ?? '';
  const passkey = process.env.MPESA_PASSKEY ?? '';
  const cb = process.env.MPESA_CALLBACK_URL ?? '';
  if (!shortcode || !passkey || !cb) {
    throw new Error('MPESA_SHORTCODE, MPESA_PASSKEY, MPESA_CALLBACK_URL required');
  }
  const token = await fetchAccessToken();
  const ts = lipaTimestamp();
  const password = Buffer.from(`${shortcode}${passkey}${ts}`).toString('base64');
  const body = {
    BusinessShortCode: shortcode,
    Password: password,
    Timestamp: ts,
    TransactionType: 'CustomerPayBillOnline',
    Amount: Math.floor(params.amount),
    PartyA: params.phone,
    PartyB: shortcode,
    PhoneNumber: params.phone,
    CallBackURL: cb,
    AccountReference: params.accountReference.slice(0, 12),
    TransactionDesc: params.transactionDesc.slice(0, 13),
  };
  const res = await fetch(`${darajaBase()}/mpesa/stkpush/v1/processrequest`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return (await res.json()) as Record<string, unknown>;
}

export function formatKenyaMsisdn(raw: string): string {
  const d = raw.replace(/\D/g, '');
  if (d.startsWith('254') && d.length >= 12) return d.slice(0, 12);
  if (d.startsWith('0') && d.length >= 10) return `254${d.slice(1)}`.slice(0, 12);
  if (d.length >= 9) return `254${d.slice(-9)}`;
  return d;
}
