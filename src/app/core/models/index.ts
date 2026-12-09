export type UserRole =
  | 'super_admin'
  | 'operations_manager'
  | 'dispatch_manager'
  | 'accountant'
  | 'call_center'
  | 'merchant_admin'
  | 'merchant_staff'
  | 'driver'
  | 'field_manager'
  | 'customer';

export type Portal = 'admin' | 'merchant' | 'driver' | 'manager' | 'customer';

/** Record of an STK push (stored on the sale after API/callback). */
export interface MpesaPaymentRecord {
  id: string;
  type: 'mpesa_stk';
  amount: number;
  phone: string;
  status: 'pending' | 'completed' | 'failed' | 'demo';
  checkoutRequestId?: string;
  merchantRequestId?: string;
  resultCode?: string;
  resultDesc?: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  orgId: string;
  merchantId?: string;
  driverId?: string;
  /** E.164 — orders with this phone on the sale are shown in the customer portal. */
  customerPhone?: string;
  ouId?: string;
  portal: Portal;
  active: boolean;
}

export interface Organization {
  id: string;
  name: string;
  currency: string;
  timezone: string;
  createdAt: string;
}

export interface LineItem {
  sku?: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface Address {
  line1: string;
  line2?: string;
  city: string;
  zone?: string;
}

export type SaleStatus =
  | 'pending'
  | 'confirmed'
  | 'picking'
  | 'packed'
  | 'dispatched'
  | 'out_for_delivery'
  | 'delivered'
  | 'failed'
  | 'cancelled'
  | 'returned';

export interface StatusChange {
  status: SaleStatus;
  at: string;
  by: string;
  note?: string;
}

export interface Sale {
  /** Where this order's stock stands. Missing means the order does not touch warehouse stock. */
  stockState?: import('./warehouse.models').SaleStockState;
  stockAllocations?: import('./warehouse.models').StockAllocation[];
  id: string;
  orgId: string;
  orderNumber: string;
  merchantId: string;
  merchantName?: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: Address;
  lineItems: LineItem[];
  status: SaleStatus;
  statusHistory: StatusChange[];
  codAmount: number;
  deliveryFee: number;
  totalAmount: number;
  paymentMethod: 'cod' | 'prepaid' | 'partial';
  scheduledDate?: string;
  assignedDriverId?: string;
  assignedDriverName?: string;
  dispatchId?: string;
  zone?: string;
  notes?: string;
  trackingToken: string;
  waybillPrinted: boolean;
  source: 'manual' | 'merchant' | 'api' | 'csv' | 'google_sheet' | 'webshop';
  externalRef?: string;
  createdAt: string;
  updatedAt: string;
  /** Amount of COD already collected (e.g. via M-Pesa STK). */
  codPaidAmount?: number;
  /** M-Pesa STK attempts / confirmations (append-only for audit). */
  mpesaPayments?: MpesaPaymentRecord[];
  /**
   * Total COD actually collected (digital + cash) when the driver recorded the delivery.
   * Money reports use this; see `collectedCodAmount()` in DataService for the fallback for older orders.
   */
  codCollectedAmount?: number;
  collectionMethod?: 'cash' | 'mpesa' | 'mixed';
  collectedAt?: string;
  collectedBy?: string;
  /** Required explanation when less than the full COD was collected. */
  collectionNote?: string;
  /** Why the last delivery attempt failed (set with status `failed`). */
  failureReason?: FailureReason;
  failureNote?: string;
  /** Set while the order is counted in an active (draft or paid) remittance batch; blocks double payment. */
  remittanceBatchId?: string;
}

export type FailureReason =
  | 'unreachable'
  | 'refused'
  | 'wrong_address'
  | 'not_home'
  | 'reschedule_requested'
  | 'no_cash'
  | 'other';

export const FAILURE_REASON_LABELS: Record<FailureReason, string> = {
  unreachable: 'Customer not reachable',
  refused: 'Customer refused the parcel',
  wrong_address: 'Wrong or incomplete address',
  not_home: 'Nobody to receive',
  reschedule_requested: 'Customer asked to reschedule',
  no_cash: 'Customer had no cash',
  other: 'Other (explain in note)',
};

/** Who did what, when — for money, status, and assignment changes. */
export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  action:
    | 'status_changed'
    | 'driver_assigned'
    | 'delivery_recorded'
    | 'delivery_failed'
    | 'payment_recorded'
    | 'remittance_saved'
    | 'remittance_paid'
    | 'remittance_reversed'
    | 'stock_changed'
    | 'product_changed'
    | 'warehouse_changed';
  entity: 'sale' | 'remittance' | 'product' | 'warehouse';
  entityId: string;
  detail: string;
}

export interface MerchantSheetIntegration {
  /** Google Sheet ID from the URL */
  sheetId?: string;
  /** Tab gid (default 0) */
  gid?: string;
  /** Optional full published CSV URL (overrides sheetId/gid) */
  publishedCsvUrl?: string;
  /** Secret for Apps Script / bulk API (Bearer token) */
  webhookSecret?: string;
  /** Server sync every 15 min when Firebase Functions are deployed */
  sheetSyncEnabled?: boolean;
  lastSyncAt?: string;
  lastSyncImported?: number;
  lastSyncError?: string;
}

export interface Merchant {
  id: string;
  orgId: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  portalEnabled: boolean;
  active: boolean;
  codFeePercent: number;
  createdAt: string;
  sheetIntegration?: MerchantSheetIntegration;
}

export interface Driver {
  id: string;
  orgId: string;
  name: string;
  phone: string;
  vehicle?: string;
  active: boolean;
  ouId?: string;
  createdAt: string;
}

export interface Dispatch {
  id: string;
  orgId: string;
  name: string;
  date: string;
  zone?: string;
  driverId?: string;
  driverName?: string;
  saleIds: string[];
  status: 'open' | 'closed';
  createdAt: string;
}

export interface DashboardStats {
  ordersToday: number;
  deliveredToday: number;
  failedToday: number;
  pendingDispatch: number;
  codCollectedToday: number;
  codExpectedToday: number;
  activeDrivers: number;
  activeMerchants: number;
}

export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  picking: 'Picking',
  packed: 'Packed',
  dispatched: 'Dispatched',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  failed: 'Failed',
  cancelled: 'Cancelled',
  returned: 'Returned',
};

export const ALLOWED_TRANSITIONS: Record<SaleStatus, SaleStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['picking', 'cancelled'],
  picking: ['packed', 'cancelled'],
  packed: ['dispatched', 'cancelled'],
  dispatched: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered', 'failed'],
  delivered: [],
  failed: ['returned', 'pending'],
  cancelled: [],
  returned: [],
};

export interface RemittanceBatch {
  id: string;
  orgId: string;
  merchantId: string;
  merchantName?: string;
  periodStart: string;
  periodEnd: string;
  orderCount: number;
  grossCod: number;
  deliveryFees: number;
  codFees: number;
  /** Collected COD − delivery fees − COD fee. Negative means the merchant owes the courier. */
  netPayable: number;
  status: 'draft' | 'paid' | 'reversed';
  createdAt: string;
  /** Orders counted in this batch; they are locked until the batch is reversed. */
  saleIds?: string[];
  paidAt?: string;
  paymentReference?: string;
  reversedAt?: string;
  reversalReason?: string;
}

export interface CallRecord {
  id: string;
  customerPhone: string;
  customerName?: string;
  saleId?: string;
  orderNumber?: string;
  disposition: 'answered' | 'no_answer' | 'callback' | 'confirmed';
  direction?: 'inbound' | 'outbound';
  durationSec?: number;
  agentName: string;
  notes?: string;
  /** How the call was made: normal phone/WhatsApp hand-off, or in-browser WebRTC audio. */
  channel?: 'phone' | 'whatsapp' | 'webrtc';
  /** Ticket opened or updated from this call. */
  ticketId?: string;
  createdAt: string;
}

export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent';
export type TicketStatus = 'open' | 'in_progress' | 'escalated' | 'resolved' | 'closed';
export type TicketCategory =
  | 'delivery_delay'
  | 'failed_delivery'
  | 'wrong_item'
  | 'cod_dispute'
  | 'payment'
  | 'rider_conduct'
  | 'other';

/** 0 = agent, 1 = supervisor, 2 = manager. */
export type EscalationLevel = 0 | 1 | 2;

export interface TicketEvent {
  at: string;
  actor: string;
  action:
    | 'created'
    | 'assigned'
    | 'note'
    | 'in_progress'
    | 'escalated'
    | 'auto_escalated'
    | 'resolved'
    | 'closed'
    | 'reopened';
  detail?: string;
}

export interface Ticket {
  id: string;
  orgId: string;
  number: string;
  subject: string;
  description?: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  customerPhone: string;
  customerName?: string;
  saleId?: string;
  orderNumber?: string;
  callId?: string;
  /** The agent who opened and first handled the ticket (never changes). */
  agent: string;
  /** Who it sits with now (an agent, or the Supervisor / Manager queue after escalation). */
  assignedTo: string;
  escalationLevel: EscalationLevel;
  slaDueAt: string;
  firstResponseAt?: string;
  resolvedAt?: string;
  resolution?: string;
  createdAt: string;
  updatedAt: string;
  events: TicketEvent[];
}

export type MessageChannel = 'sms' | 'whatsapp';
export type MessageStatus = 'sent' | 'failed' | 'queued';

export interface MessageRecord {
  id: string;
  recipientPhone: string;
  customerName?: string;
  saleId?: string;
  orderNumber?: string;
  channel: MessageChannel;
  body: string;
  templateId?: string;
  status: MessageStatus;
  senderName: string;
  providerRef?: string;
  errorMessage?: string;
  createdAt: string;
}

/** Phone + optional order context for call/SMS actions. */
export interface ContactContext {
  phone: string;
  customerName?: string;
  saleId?: string;
  orderNumber?: string;
  trackingToken?: string;
  codAmount?: number;
}

export interface SystemUser {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  active: boolean;
  lastLoginAt?: string;
  portal?: Portal;
  merchantId?: string;
  driverId?: string;
  customerPhone?: string;
}

/** Admin → Users: create a portal login */
export interface CreatePortalUserInput {
  displayName: string;
  email: string;
  password: string;
  role: UserRole;
  merchantId?: string;
  driverId?: string;
  /** Required when role is `customer` — must match the phone on deliveries. */
  customerPhone?: string;
}

/** Admin → Merchants: create vendor + optional portal login */
export interface CreateVendorInput {
  name: string;
  contactName: string;
  email: string;
  phone: string;
  codFeePercent?: number;
  portalEnabled?: boolean;
  createPortalLogin?: boolean;
  loginEmail?: string;
  loginPassword?: string;
  loginDisplayName?: string;
}

export interface DeliveryZone {
  id: string;
  name: string;
  active: boolean;
}

export interface DispatchManagerRun {
  id: string;
  startedAt: string;
  status: 'running' | 'completed' | 'paused';
  assignedCount: number;
  paused: boolean;
}

export * from './warehouse.models';
export * from './integration.models';

export interface AccountingSummary {
  incomeToday: number;
  remittancesPending: number;
  remittancesPaidMonth: number;
  codOutstanding: number;
}
