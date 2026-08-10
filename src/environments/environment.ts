import type { AppCurrencyConfig, AppLocaleConfig, MpesaClientConfig } from './environment.common';

export const environment = {
  production: true,
  /** Keep true until Firebase Auth is connected; memory DB still requires demo login. */
  useDemoMode: true,
  dataBackend: 'memory' as 'memory' | 'firebase',
  useBulkApi: true,
  memoryDb: {
    persist: 'none' as 'none' | 'session' | 'local',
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
    apiKey: 'YOUR_API_KEY',
    authDomain: 'YOUR_PROJECT.firebaseapp.com',
    projectId: 'YOUR_PROJECT_ID',
    storageBucket: 'YOUR_PROJECT.appspot.com',
    messagingSenderId: 'YOUR_SENDER_ID',
    appId: 'YOUR_APP_ID',
  },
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
