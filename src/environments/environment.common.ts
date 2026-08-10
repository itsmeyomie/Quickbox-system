/**
 * Shared shape for `environment.ts` and `environment.development.ts`.
 * Copy values here for production — no secrets in client for M-Pesa (STK goes through your API).
 */
export interface AppLocaleConfig {
  /** BCP 47, e.g. en-KE, en-US, fr-FR */
  defaultBcp47: string;
  /** UI language keys we ship strings for */
  defaultLanguage: 'en' | 'sw' | 'fr';
  supportedLanguages: readonly ('en' | 'sw' | 'fr')[];
}

export interface AppCurrencyConfig {
  /** ISO 4217, e.g. KES, USD, EUR */
  code: string;
  /** Angular currency pipe: symbol | symbol-narrow | code */
  display: 'symbol' | 'symbol-narrow' | 'code';
  /** Minimum fraction digits for money pipes */
  digitsInfo: string;
}

export interface MpesaClientConfig {
  /**
   * Show “Pay with M-Pesa” on tracking / customer pages.
   * Actual STK is initiated server-side; paste Daraja credentials on Cloud Functions only.
   */
  stkUiEnabled: boolean;
}
