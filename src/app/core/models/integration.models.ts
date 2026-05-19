export type IntegrationType = 'shopify' | 'woocommerce' | 'google_sheets' | 'webhook' | 'rest_api';

export interface IntegrationConnection {
  id: string;
  orgId: string;
  merchantId?: string;
  merchantName?: string;
  type: IntegrationType;
  name: string;
  shopDomain?: string;
  active: boolean;
  isDefault?: boolean;
  lastSyncAt?: string;
  lastSyncImported?: number;
  lastSyncError?: string;
  webhookSecret?: string;
  createdAt: string;
}

export interface WebhookSubscription {
  id: string;
  orgId: string;
  merchantId?: string;
  merchantName?: string;
  url: string;
  events: string[];
  active: boolean;
  secret?: string;
  createdAt: string;
}

export interface WebhookDelivery {
  id: string;
  subscriptionId: string;
  event: string;
  status: 'success' | 'failed' | 'pending';
  responseCode?: number;
  payloadPreview?: string;
  createdAt: string;
}

export const INTEGRATION_TYPE_LABELS: Record<IntegrationType, string> = {
  shopify: 'Shopify',
  woocommerce: 'WooCommerce',
  google_sheets: 'Google Sheets',
  webhook: 'Outbound webhooks',
  rest_api: 'REST API',
};
