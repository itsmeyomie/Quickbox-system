import {
  AuditEntry,
  BinInventory,
  CallRecord,
  Ticket,
  MessageRecord,
  DeliveryZone,
  Dispatch,
  DispatchManagerRun,
  Driver,
  IntegrationConnection,
  Merchant,
  Organization,
  Product,
  ReceiveLog,
  RemittanceBatch,
  Sale,
  StockMovement,
  SystemUser,
  UserProfile,
  Warehouse,
  WarehouseBin,
  WarehouseRow,
  WarehouseSection,
  WebhookDelivery,
  WebhookSubscription,
} from '../models';

/** Serializable snapshot of the in-memory database (for export/import and optional persistence). */
export interface MemoryDatabaseSnapshot {
  version: 1;
  org: Organization;
  sales: Sale[];
  merchants: Merchant[];
  drivers: Driver[];
  dispatches: Dispatch[];
  orderSeq: number;
  updatedAt: string;
  remittances?: RemittanceBatch[];
  calls?: CallRecord[];
  tickets?: Ticket[];
  messages?: MessageRecord[];
  systemUsers?: SystemUser[];
  portalProfiles?: UserProfile[];
  authCredentials?: { email: string; password: string; profileId: string }[];
  zones?: DeliveryZone[];
  dispatchRuns?: DispatchManagerRun[];
  dispatchManagerPaused?: boolean;
  warehouses?: Warehouse[];
  warehouseRows?: WarehouseRow[];
  warehouseSections?: WarehouseSection[];
  warehouseBins?: WarehouseBin[];
  products?: Product[];
  binInventory?: BinInventory[];
  stockMovements?: StockMovement[];
  receiveLogs?: ReceiveLog[];
  integrations?: IntegrationConnection[];
  webhookSubscriptions?: WebhookSubscription[];
  webhookDeliveries?: WebhookDelivery[];
  auditLog?: AuditEntry[];
}

export interface MemoryDbStats {
  sales: number;
  merchants: number;
  drivers: number;
  dispatches: number;
  remittances: number;
  calls: number;
  messages: number;
  systemUsers: number;
  zones: number;
  dispatchRuns: number;
  warehouses: number;
  products: number;
  stockMovements: number;
  integrations: number;
  orderSeq: number;
  backend: 'memory';
  persistMode: 'none' | 'session' | 'local';
  lastUpdatedAt: string | null;
}
