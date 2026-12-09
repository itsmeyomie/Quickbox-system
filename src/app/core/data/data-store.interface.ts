import {
  AuditEntry,
  BinInventory,
  CallRecord,
  Ticket,
  MessageRecord,
  DashboardStats,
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
  Warehouse,
  WarehouseBin,
  WarehouseRow,
  WarehouseSection,
  WebhookDelivery,
  WebhookSubscription,
} from '../models';
import { MemoryDatabaseSnapshot, MemoryDbStats } from './memory-db.schema';

/** Data access contract — memory implementation today; Firestore implementation later. */
export interface IDataStore {
  getOrg(): Organization;
  getSales(): Sale[];
  getSale(id: string): Sale | undefined;
  getSaleByToken(token: string): Sale | undefined;
  saveSale(sale: Sale): Sale;
  deleteSale(id: string): void;
  nextOrderNumber(): string;
  getMerchants(): Merchant[];
  getMerchant(id: string): Merchant | undefined;
  saveMerchant(merchant: Merchant): Merchant;
  getDrivers(): Driver[];
  getDriver(id: string): Driver | undefined;
  saveDriver(driver: Driver): Driver;
  getDispatch(id: string): Dispatch | undefined;
  getDispatches(): Dispatch[];
  saveDispatch(dispatch: Dispatch): Dispatch;
  getRemittances(): RemittanceBatch[];
  saveRemittance(batch: RemittanceBatch): RemittanceBatch;
  getCalls(): CallRecord[];
  saveCall(record: CallRecord): CallRecord;
  getTickets(): Ticket[];
  saveTicket(ticket: Ticket): Ticket;
  getMessages(): MessageRecord[];
  saveMessage(record: MessageRecord): MessageRecord;
  getSystemUsers(): SystemUser[];
  saveSystemUser(user: SystemUser): SystemUser;
  getZones(): DeliveryZone[];
  getDispatchRuns(): DispatchManagerRun[];
  saveDispatchRun(run: DispatchManagerRun): DispatchManagerRun;
  getDispatchManagerPaused(): boolean;
  setDispatchManagerPaused(paused: boolean): void;
  getDashboardStats(): DashboardStats;
  getWarehouses(): Warehouse[];
  getWarehouse(id: string): Warehouse | undefined;
  getWarehouseRows(warehouseId: string): WarehouseRow[];
  getWarehouseSections(rowId: string): WarehouseSection[];
  getWarehouseBins(sectionId: string): WarehouseBin[];
  getProducts(): Product[];
  getProduct(id: string): Product | undefined;
  getBinInventory(binId?: string): BinInventory[];
  getStockMovements(): StockMovement[];
  getReceiveLogs(): ReceiveLog[];
  /** Writes the movement to the log only; stock rows are saved separately with saveBinInventory. */
  saveStockMovement(movement: StockMovement): StockMovement;
  saveProduct(product: Product): Product;
  deleteProduct(id: string): void;
  saveBinInventory(row: BinInventory): BinInventory;
  deleteBinInventory(id: string): void;
  saveWarehouse(warehouse: Warehouse): Warehouse;
  saveWarehouseRow(row: WarehouseRow): WarehouseRow;
  saveWarehouseSection(section: WarehouseSection): WarehouseSection;
  saveWarehouseBin(bin: WarehouseBin): WarehouseBin;
  deleteWarehouseBin(id: string): void;
  saveReceiveLog(log: ReceiveLog): ReceiveLog;
  getIntegrations(type?: IntegrationConnection['type']): IntegrationConnection[];
  getIntegration(id: string): IntegrationConnection | undefined;
  saveIntegration(conn: IntegrationConnection): IntegrationConnection;
  getWebhookSubscriptions(): WebhookSubscription[];
  getWebhookDeliveries(subscriptionId?: string): WebhookDelivery[];
  saveWebhookSubscription(sub: WebhookSubscription): WebhookSubscription;
  toggleWebhookSubscription(id: string, active: boolean): void;
  saveWebhookDelivery(delivery: WebhookDelivery): WebhookDelivery;
  getAuditLog(): AuditEntry[];
  saveAuditEntry(entry: AuditEntry): AuditEntry;
  resetDemo(): void;
}

/** Extended API for in-memory testing (Admin → Settings). */
export interface IMemoryDataStore extends IDataStore {
  getMemoryStats(): MemoryDbStats;
  exportSnapshot(): MemoryDatabaseSnapshot;
  exportJson(): string;
  importJson(json: string): void;
  clearAll(): void;
  reseed(): void;
}

import { InjectionToken } from '@angular/core';

export const DATA_STORE = new InjectionToken<IDataStore>('DATA_STORE');
