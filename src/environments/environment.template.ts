/**
 * Copy to `environment.ts` and fill values. No M-Pesa secrets belong in the client:
 * STK is initiated via `apiBaseUrl` → Cloud Functions using `MPESA_*` env vars.
 */

export const environment = {
  production: true,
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
  apiBaseUrl: 'https://us-central1-YOUR_PROJECT_ID.cloudfunctions.net/api',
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
    defaultLanguage: 'en' as const,
    supportedLanguages: ['en', 'sw', 'fr'] as const,
  },
  currency: {
    code: 'KES',
    display: 'symbol-narrow' as const,
    digitsInfo: '1.0-0',
  },
  mpesa: {
    stkUiEnabled: true,
  },
};
