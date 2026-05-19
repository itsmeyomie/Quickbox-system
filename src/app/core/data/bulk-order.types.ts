import { SaleStatus } from '../models';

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
  /** From sheet STATUS column */
  status: SaleStatus;
}

export interface BulkImportRowResult {
  rowNumber: number;
  success: boolean;
  orderNumber?: string;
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

export const BULK_ORDER_CSV_HEADERS = [
  'customer_name',
  'phone',
  'address',
  'city',
  'zone',
  'product',
  'quantity',
  'unit_price',
  'cod',
  'delivery_fee',
  'payment_method',
  'scheduled_date',
  'notes',
  'external_ref',
  'status',
] as const;

export const BULK_ORDER_CSV_TEMPLATE = `${BULK_ORDER_CSV_HEADERS.join(',')}
Jane Wanjiku,+254712345678,Westlands Square Block A,Nairobi,Westlands,Vitamin C Serum,1,2500,2500,200,cod,2026-05-16,Call before delivery,GS-1001
David Otieno,254723456789,Kilimani Road,Nairobi,Kilimani,Phone Case,2,800,1800,200,cod,2026-05-16,,GS-1002`;
