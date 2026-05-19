import { SaleStatus } from './sheet-status-map';

export interface BulkOrderRow {
  rowNumber: number;
  customerName: string;
  customerPhone: string;
  addressLine1: string;
  city: string;
  zone?: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  codAmount: number;
  deliveryFee: number;
  paymentMethod: 'cod' | 'prepaid';
  scheduledDate?: string;
  notes?: string;
  externalRef?: string;
  status: SaleStatus;
}

export interface BulkImportRowResult {
  rowNumber: number;
  success: boolean;
  orderNumber?: string;
  orderId?: string;
  error?: string;
  skipped?: boolean;
}

export interface BulkImportResult {
  imported: number;
  updated: number;
  skipped: number;
  failed: number;
  rows: BulkImportRowResult[];
}

export interface MerchantSheetIntegration {
  sheetId?: string;
  gid?: string;
  publishedCsvUrl?: string;
  webhookSecret?: string;
  sheetSyncEnabled?: boolean;
  lastSyncAt?: string;
  lastSyncImported?: number;
  lastSyncError?: string;
}

export interface MerchantDoc {
  id: string;
  orgId: string;
  name: string;
  active?: boolean;
  sheetIntegration?: MerchantSheetIntegration;
}

export type BulkOrderSource = 'csv' | 'google_sheet' | 'api';
