import type { AppCurrencyConfig, AppLocaleConfig, MpesaClientConfig } from './environment.common';

export const environment = {
  production: false,
  useDemoMode: true,
  dataBackend: 'memory' as 'memory' | 'firebase',
  useBulkApi: false,
  memoryDb: {
    persist: 'session' as 'none' | 'session' | 'local',
    storageKey: 'qbc_memory_db_v1',
  },
  appName: 'QuickBox Courier',
  cache: {
    enabled: true,
    queryTtlMs: 30_000,
    maxEntries: 256,
  },
  useServerCache: false,
  apiBaseUrl: 'https://YOUR_PROJECT.cloudfunctions.net/api',
  firebase: {
    apiKey: 'demo',
    authDomain: 'demo.firebaseapp.com',
    projectId: 'demo-quickbox',
    storageBucket: 'demo.appspot.com',
    messagingSenderId: '0',
    appId: 'demo',
  },
  /** IANA timezone for date defaults (customer “today”, reports). */
  defaultTimezone: 'Africa/Nairobi',
  locale: {
    defaultBcp47: 'en-KE',
    defaultLanguage: 'en',
    supportedLanguages: ['en', 'sw', 'fr'],
  } satisfies AppLocaleConfig,
  currency: {
    code: 'KES',
    display: 'symbol-narrow',
    digitsInfo: '1.0-0',
  } satisfies AppCurrencyConfig,
  mpesa: {
    stkUiEnabled: true,
  } satisfies MpesaClientConfig,
};
