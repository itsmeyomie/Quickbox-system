/** Copy to environment.ts and fill in your Firebase project values. Set useDemoMode: false. */

export const environment = {

  production: true,

  useDemoMode: false,

  dataBackend: 'firebase' as 'memory' | 'firebase',

  useBulkApi: true,

  memoryDb: {

    persist: 'none' as 'none' | 'session' | 'local',

    storageKey: 'qbc_memory_db_v1',

  },

  appName: 'QuickBox Courier',

  apiBaseUrl: 'https://us-central1-YOUR_PROJECT_ID.cloudfunctions.net/api',

  firebase: {

    apiKey: 'YOUR_API_KEY',

    authDomain: 'YOUR_PROJECT.firebaseapp.com',

    projectId: 'YOUR_PROJECT_ID',

    storageBucket: 'YOUR_PROJECT.appspot.com',

    messagingSenderId: 'YOUR_SENDER_ID',

    appId: 'YOUR_APP_ID',

  },

};


