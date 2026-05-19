export const environment = {
  production: false,
  useDemoMode: true,
  /** Use in-memory DB until Firebase is connected. */
  dataBackend: 'memory' as 'memory' | 'firebase',
  /** POST bulk imports to Cloud Functions (set true with emulators or deployed API). */
  useBulkApi: false,
  memoryDb: {
    /** `session` = survives refresh in same tab; `none` = pure RAM; `local` = survives browser restarts */
    persist: 'session' as 'none' | 'session' | 'local',
    storageKey: 'qbc_memory_db_v1',
  },
  appName: 'QuickBox Courier',
  /** Emulator: http://127.0.0.1:5001/PROJECT_ID/us-central1/api */
  apiBaseUrl: 'https://YOUR_PROJECT.cloudfunctions.net/api',
  firebase: {
    apiKey: 'demo',
    authDomain: 'demo.firebaseapp.com',
    projectId: 'demo-quickbox',
    storageBucket: 'demo.appspot.com',
    messagingSenderId: '0',
    appId: 'demo',
  },
};
