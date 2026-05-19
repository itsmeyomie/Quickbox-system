import { DEMO_ORG_ID } from './demo-data';
import { IntegrationConnection, WebhookDelivery, WebhookSubscription } from '../models';

export const DEMO_INTEGRATIONS: IntegrationConnection[] = [
  {
    id: 'int-shopify-1',
    orgId: DEMO_ORG_ID,
    merchantId: 'merchant-001',
    merchantName: 'Glow Beauty Kenya',
    type: 'shopify',
    name: 'glowbeauty.myshopify.com',
    shopDomain: 'glowbeauty.myshopify.com',
    active: true,
    isDefault: true,
    lastSyncAt: new Date(Date.now() - 7200000).toISOString(),
    lastSyncImported: 14,
    createdAt: '2026-03-01T08:00:00Z',
  },
  {
    id: 'int-woo-1',
    orgId: DEMO_ORG_ID,
    merchantId: 'merchant-002',
    merchantName: 'TechHub Store',
    type: 'woocommerce',
    name: 'techhub.co.ke',
    shopDomain: 'techhub.co.ke',
    active: true,
    lastSyncAt: new Date(Date.now() - 86400000).toISOString(),
    lastSyncImported: 6,
    createdAt: '2026-03-15T08:00:00Z',
  },
  {
    id: 'int-sheets-1',
    orgId: DEMO_ORG_ID,
    merchantId: 'merchant-001',
    merchantName: 'Glow Beauty Kenya',
    type: 'google_sheets',
    name: 'Order sync sheet',
    active: true,
    lastSyncAt: new Date(Date.now() - 3600000).toISOString(),
    lastSyncImported: 3,
    createdAt: '2026-04-01T08:00:00Z',
  },
  {
    id: 'int-api-1',
    orgId: DEMO_ORG_ID,
    type: 'rest_api',
    name: 'Bulk order API',
    active: true,
    webhookSecret: 'qbc_demo_secret_••••',
    createdAt: '2026-01-01T08:00:00Z',
  },
];

export const DEMO_WEBHOOK_SUBSCRIPTIONS: WebhookSubscription[] = [
  {
    id: 'wh-sub-1',
    orgId: DEMO_ORG_ID,
    merchantId: 'merchant-001',
    merchantName: 'Glow Beauty Kenya',
    url: 'https://merchant.example.com/webhooks/qbc',
    events: ['order.created', 'order.delivered', 'order.failed'],
    active: true,
    secret: 'whsec_demo',
    createdAt: '2026-04-10T08:00:00Z',
  },
];

export const DEMO_WEBHOOK_DELIVERIES: WebhookDelivery[] = [
  {
    id: 'wh-del-1',
    subscriptionId: 'wh-sub-1',
    event: 'order.delivered',
    status: 'success',
    responseCode: 200,
    payloadPreview: '{"orderNumber":"QBC-NAI-000104","status":"delivered"}',
    createdAt: new Date(Date.now() - 1800000).toISOString(),
  },
  {
    id: 'wh-del-2',
    subscriptionId: 'wh-sub-1',
    event: 'order.created',
    status: 'failed',
    responseCode: 502,
    payloadPreview: '{"orderNumber":"QBC-NAI-000105"}',
    createdAt: new Date(Date.now() - 900000).toISOString(),
  },
];
