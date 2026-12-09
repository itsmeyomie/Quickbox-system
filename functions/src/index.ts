import * as admin from 'firebase-admin';
import { onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { createApiApp } from './api';
import { productionMoneyDeps } from './v2/production';
import { runScheduledSheetSync } from './scheduled/sync-sheets';

admin.initializeApp();

const apiApp = createApiApp(productionMoneyDeps());

/** HTTPS API — deploy URL becomes environment.apiBaseUrl */
export const api = onRequest(
  {
    cors: true,
    region: 'us-central1',
    maxInstances: 20,
  },
  (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).send('');
      return;
    }
    apiApp(req, res);
  }
);

/** Automatic Google Sheet sync — every 15 minutes */
export const syncMerchantSheets = onSchedule(
  {
    schedule: 'every 15 minutes',
    region: 'us-central1',
    timeZone: 'Africa/Nairobi',
  },
  async () => {
    const summary = await runScheduledSheetSync();
    console.log('Sheet sync complete', JSON.stringify(summary));
  }
);
