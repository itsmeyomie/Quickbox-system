import {
  BinInventory,
  ReceiveLog,
  StockAllocation,
  Warehouse,
  WarehouseBin,
} from '../models';
import * as stock from '../domain/stock-rules';
import { agentPerformance, AgentStats } from '../domain/agent-stats';
import {
  addNote,
  autoEscalate,
  closeTicket,
  createTicket,
  escalateTicket,
  reopenTicket,
  resolveTicket,
  startWork,
} from '../domain/ticket-rules';
import { inject, Injectable } from '@angular/core';
import { DATA_STORE, IDataStore, IMemoryDataStore } from '../data/data-store.interface';
import { MemoryDbStats } from '../data/memory-db.schema';
import { MemoryDataStoreService } from '../data/memory-data-store.service';
import { MemoryDbService } from '../data/memory-db.service';
import {
  AccountingSummary,
  ALLOWED_TRANSITIONS,
  AuditEntry,
  CallRecord,
  Ticket,
  TicketPriority,
  TicketCategory,
  FAILURE_REASON_LABELS,
  FailureReason,
  MessageChannel,
  MessageRecord,
  MessageStatus,
  MpesaPaymentRecord,
  CreatePortalUserInput,
  CreateVendorInput,
  DashboardStats,
  DeliveryZone,
  Dispatch,
  DispatchManagerRun,
  Driver,
  IntegrationConnection,
  LineItem,
  Merchant,
  MerchantSheetIntegration,
  Portal,
  Product,
  ProductWarehouseStockLine,
  RemittanceBatch,
  Sale,
  SaleStatus,
  StatusChange,
  SystemUser,
  UserProfile,
  WebhookDelivery,
} from '../models';
import * as rules from '../domain/money-rules';
import {
  portalForRole,
  roleRequiresCustomerPhone,
  roleRequiresDriver,
  roleRequiresMerchant,
} from '../utils/role-portal.util';
import { QueryCacheService } from './query-cache.service';
import { normalizePhone } from '../utils/phone.util';

const round2 = rules.round2;

@Injectable({ providedIn: 'root' })
export class DataService {
  private readonly store: IDataStore =
    inject(DATA_STORE, { optional: true }) ?? inject(MemoryDataStoreService);
  private readonly memoryDb = inject(MemoryDbService, { optional: true });
  private readonly queryCache = inject(QueryCacheService);
  private actorProvider: () => string = () => 'system';

  /** AuthService registers who is signed in so status and money changes carry a real name. */
  setActorProvider(provider: () => string): void {
    this.actorProvider = provider;
  }

  private actor(): string {
    return this.actorProvider() || 'system';
  }

  private audit(
    action: AuditEntry['action'],
    entity: AuditEntry['entity'],
    entityId: string,
    detail: string
  ): void {
    this.store.saveAuditEntry({
      id: `audit-${crypto.randomUUID().slice(0, 10)}`,
      at: new Date().toISOString(),
      actor: this.actor(),
      action,
      entity,
      entityId,
      detail,
    });
  }

  getAuditLog(filters?: { entity?: AuditEntry['entity']; entityId?: string }): AuditEntry[] {
    let list = this.store.getAuditLog();
    if (filters?.entity) list = list.filter((a) => a.entity === filters.entity);
    if (filters?.entityId) list = list.filter((a) => a.entityId === filters.entityId);
    return list;
  }

  /** In-memory DB helpers (testing / settings). */
  get memory(): IMemoryDataStore | null {
    return 'getMemoryStats' in this.store ? (this.store as IMemoryDataStore) : null;
  }

  getClientCacheStats(): {
    queryCache: { listEntries: number; saleEntries: number };
    saleIndex: { indexedSales: number } | null;
  } {
    return {
      queryCache: this.queryCache.stats(),
      saleIndex: this.memoryDb?.getSaleIndexStats() ?? null,
    };
  }

  getDashboardStats(): DashboardStats {
    return this.store.getDashboardStats();
  }

  getOrg() {
    return this.store.getOrg();
  }

  // ——— Sales ———
  getSales(filters?: {
    status?: SaleStatus;
    merchantId?: string;
    driverId?: string;
    search?: string;
  }): Sale[] {
    const cacheKey = this.queryCache.saleListKey(filters);
    const cached = this.queryCache.getSaleList(cacheKey);
    if (cached) return cached;

    let list: Sale[];
    if (this.memoryDb) {
      list = this.memoryDb.getSales(filters);
    } else {
      list = this.store.getSales();
      if (filters?.status) list = list.filter((s) => s.status === filters.status);
      if (filters?.merchantId) list = list.filter((s) => s.merchantId === filters.merchantId);
      if (filters?.driverId) list = list.filter((s) => s.assignedDriverId === filters.driverId);
      if (filters?.search) {
        const q = filters.search.toLowerCase();
        list = list.filter(
          (s) =>
            s.orderNumber.toLowerCase().includes(q) ||
            s.customerName.toLowerCase().includes(q) ||
            s.customerPhone.includes(q) ||
            (s.merchantName?.toLowerCase().includes(q) ?? false) ||
            s.lineItems.some(
              (i) => i.name.toLowerCase().includes(q) || (i.sku?.toLowerCase().includes(q) ?? false)
            )
        );
      }
    }
    this.queryCache.setSaleList(cacheKey, list);
    return list;
  }

  getSale(id: string): Sale | undefined {
    const cached = this.queryCache.getSale(id);
    if (cached) return cached;
    const sale = this.store.getSale(id);
    if (sale) this.queryCache.setSale(sale);
    return sale;
  }

  private bustSaleCache(): void {
    this.queryCache.invalidateSales();
  }

  private persistSale(sale: Sale): Sale {
    const saved = this.store.saveSale(sale);
    this.bustSaleCache();
    return saved;
  }

  getSaleByToken(token: string): Sale | undefined {
    return this.store.getSaleByToken(token);
  }

  /** Orders where customer phone matches (E.164 normalized). */
  findSalesForCustomerPhone(phone: string): Sale[] {
    const target = normalizePhone(phone);
    if (!target) return [];
    return this.getSales().filter((s) => normalizePhone(s.customerPhone) === target);
  }

  /** Remaining COD to collect after M-Pesa partials. */
  codBalanceDue(sale: Sale): number {
    return rules.codBalanceDue(sale);
  }

  /** Append payment record and optionally increase codPaidAmount (STK success / demo). */
  recordMpesaPaymentAttempt(
    saleId: string,
    partial: Omit<MpesaPaymentRecord, 'id' | 'createdAt'>
  ): Sale | null {
    const sale = this.store.getSale(saleId);
    if (!sale) return null;
    const now = new Date().toISOString();
    const id = `mpesa-${crypto.randomUUID().slice(0, 10)}`;
    const record: MpesaPaymentRecord = { ...partial, id, createdAt: now };
    const payments = [...(sale.mpesaPayments ?? []), record];
    let codPaidAmount = sale.codPaidAmount ?? 0;
    if (partial.status === 'completed' || partial.status === 'demo') {
      codPaidAmount = Math.min(sale.codAmount, codPaidAmount + partial.amount);
    }
    this.audit(
      'payment_recorded',
      'sale',
      saleId,
      `M-Pesa ${partial.status}: ${partial.amount} from ${partial.phone}`
    );
    return this.persistSale({
      ...sale,
      mpesaPayments: payments,
      codPaidAmount,
      updatedAt: now,
    });
  }

  createSale(input: {
    merchantId: string;
    customerName: string;
    customerPhone: string;
    deliveryAddress: Sale['deliveryAddress'];
    lineItems: LineItem[];
    codAmount: number;
    deliveryFee: number;
    paymentMethod: Sale['paymentMethod'];
    scheduledDate?: string;
    notes?: string;
    source?: Sale['source'];
    status?: SaleStatus;
    externalRef?: string;
  }): Sale {
    const merchant = this.store.getMerchant(input.merchantId);
    const now = new Date().toISOString();
    const lineItems = input.lineItems.map((item) => ({ ...item, name: item.name.trim() }));
    if (lineItems.some((item) => !item.name)) {
      throw new Error('Product name is required');
    }
    const subtotal = lineItems.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
    const id = `sale-${crypto.randomUUID().slice(0, 8)}`;
    const status = input.status ?? 'pending';
    const sale: Sale = {
      id,
      orgId: this.store.getOrg().id,
      orderNumber: this.store.nextOrderNumber(),
      merchantId: input.merchantId,
      merchantName: merchant?.name,
      customerName: input.customerName,
      customerPhone: normalizePhone(input.customerPhone),
      deliveryAddress: input.deliveryAddress,
      lineItems,
      status,
      statusHistory: [{ status: 'pending', at: now, by: this.actor() }],
      codAmount: input.codAmount,
      deliveryFee: input.deliveryFee,
      totalAmount: subtotal + input.deliveryFee,
      paymentMethod: input.paymentMethod,
      scheduledDate: input.scheduledDate,
      notes: input.notes,
      // 122 random bits: cannot be guessed or derived from the order id (F-15).
      trackingToken: `trk-${crypto.randomUUID().replace(/-/g, '')}`,
      waybillPrinted: false,
      source: input.source ?? 'manual',
      externalRef: input.externalRef,
      zone: input.deliveryAddress.zone,
      createdAt: now,
      updatedAt: now,
    };
    if (status !== 'pending') {
      sale.statusHistory.push({ status, at: now, by: this.actor() });
      this.syncSaleStock(sale, status);
    }
    return this.persistSale(sale);
  }

  /** Apply status from sheet/CSV import without workflow transition rules. */
  applyImportedSaleStatus(saleId: string, status: SaleStatus, note?: string): Sale | null {
    const sale = this.store.getSale(saleId);
    if (!sale || sale.status === status) return sale ?? null;
    const now = new Date().toISOString();
    sale.status = status;
    sale.statusHistory = [
      ...sale.statusHistory,
      { status, at: now, by: 'import', note: note ?? 'Updated from sheet sync' },
    ];
    sale.updatedAt = now;
    return this.persistSale(sale);
  }

  updateSaleStatus(saleId: string, status: SaleStatus, note?: string): Sale | null {
    const sale = this.store.getSale(saleId);
    if (!sale) return null;
    const allowed = ALLOWED_TRANSITIONS[sale.status];
    if (!allowed.includes(status) && sale.status !== status) {
      throw new Error(`Cannot transition from ${sale.status} to ${status}`);
    }
    this.syncSaleStock(sale, status);
    const now = new Date().toISOString();
    const previous = sale.status;
    const change: StatusChange = { status, at: now, by: this.actor(), note };
    sale.status = status;
    sale.statusHistory = [...sale.statusHistory, change];
    sale.updatedAt = now;
    if (previous !== status) {
      this.audit('status_changed', 'sale', saleId, `${previous} → ${status}${note ? ` (${note})` : ''}`);
    }
    return this.persistSale(sale);
  }

  assignDriver(saleId: string, driverId: string): Sale | null {
    const sale = this.store.getSale(saleId);
    const driver = this.store.getDriver(driverId);
    if (!sale || !driver) return null;
    sale.assignedDriverId = driverId;
    sale.assignedDriverName = driver.name;
    sale.updatedAt = new Date().toISOString();
    this.audit('driver_assigned', 'sale', saleId, `Assigned to ${driver.name}`);
    return this.persistSale(sale);
  }

  /** When the order was delivered (from its history, not from the last edit time). */
  deliveredAt(sale: Sale): string {
    return rules.deliveredAt(sale);
  }

  /**
   * COD actually collected for an order. Uses the driver's recorded collection when present;
   * otherwise digital (M-Pesa) payments; otherwise, for older delivered orders with no collection
   * record (imports, demo data), the expected COD is assumed collected.
   */
  collectedCodAmount(sale: Sale): number {
    return rules.collectedCodAmount(sale);
  }

  /**
   * Driver confirms delivery and the cash handed over now. Digital payments already received
   * are added automatically. Less than the full COD needs an explanation.
   */
  recordDelivery(saleId: string, input: { cashCollected: number; note?: string }): Sale {
    const sale = this.store.getSale(saleId);
    if (!sale) throw new Error('Order not found');
    const updated = rules.applyDelivery(sale, input, new Date().toISOString(), this.actor());
    this.audit(
      'delivery_recorded',
      'sale',
      saleId,
      `Collected ${updated.codCollectedAmount} of ${sale.codAmount} (${updated.collectionMethod ?? 'none'})${updated.collectionNote ? ` — ${updated.collectionNote}` : ''}`
    );
    return this.persistSale(updated);
  }

  /** Failed orders still waiting to be received back at the warehouse. */
  getReturnsQueue(): Sale[] {
    return this.getSales().filter((s) => s.status === 'failed');
  }

  /** Warehouse confirms the parcel is physically back; closes the order as returned. */
  receiveReturn(saleId: string, note?: string): Sale {
    const sale = this.store.getSale(saleId);
    if (!sale) throw new Error('Order not found');
    if (sale.status !== 'failed') throw new Error('Only failed orders can be received as returns');
    const updated = this.updateSaleStatus(saleId, 'returned', note?.trim() || 'Parcel received back');
    if (!updated) throw new Error('Could not update the order');
    return updated;
  }

  /** Re-open a failed order for another attempt (back to pending for call-centre re-confirmation). */
  reattemptFailed(saleId: string, note?: string): Sale {
    const sale = this.store.getSale(saleId);
    if (!sale) throw new Error('Order not found');
    if (sale.status !== 'failed') throw new Error('Only failed orders can be re-attempted');
    const updated = this.updateSaleStatus(saleId, 'pending', note?.trim() || 'Re-attempt requested');
    if (!updated) throw new Error('Could not update the order');
    return updated;
  }

  /** Driver reports a failed attempt; a reason is required. */
  recordFailedDelivery(saleId: string, reason: FailureReason, note?: string): Sale {
    const sale = this.store.getSale(saleId);
    if (!sale) throw new Error('Order not found');
    const updated = rules.applyFailure(sale, reason, note, new Date().toISOString(), this.actor());
    const label = FAILURE_REASON_LABELS[reason];
    this.audit('delivery_failed', 'sale', saleId, note?.trim() ? `${label} — ${note.trim()}` : label);
    return this.persistSale(updated);
  }

  markWaybillPrinted(saleId: string): void {
    const sale = this.store.getSale(saleId);
    if (sale) {
      sale.waybillPrinted = true;
      sale.updatedAt = new Date().toISOString();
      this.persistSale(sale);
    }
  }

  // ——— Merchants ———
  getMerchants(): Merchant[] {
    return this.store.getMerchants();
  }

  getMerchant(id: string): Merchant | undefined {
    return this.store.getMerchant(id);
  }

  saveMerchant(merchant: Merchant): Merchant {
    return this.store.saveMerchant(merchant);
  }

  saveMerchantSheetIntegration(merchantId: string, integration: MerchantSheetIntegration): Merchant {
    const merchant = this.store.getMerchant(merchantId);
    if (!merchant) throw new Error('Merchant not found');
    return this.store.saveMerchant({
      ...merchant,
      sheetIntegration: { ...merchant.sheetIntegration, ...integration },
    });
  }

  getMerchantSheetIntegration(merchantId: string): MerchantSheetIntegration | undefined {
    return this.store.getMerchant(merchantId)?.sheetIntegration;
  }

  createMerchant(input: Omit<Merchant, 'id' | 'orgId' | 'createdAt'>): Merchant {
    return this.store.saveMerchant({
      ...input,
      id: `merchant-${crypto.randomUUID().slice(0, 8)}`,
      orgId: this.store.getOrg().id,
      createdAt: new Date().toISOString(),
    });
  }

  /** Create vendor (merchant) with optional merchant-portal login — demo/memory backend. */
  createVendor(input: CreateVendorInput): Merchant {
    const merchant = this.createMerchant({
      name: input.name.trim(),
      contactName: input.contactName.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      portalEnabled: input.portalEnabled ?? true,
      active: true,
      codFeePercent: input.codFeePercent ?? 2,
    });

    if (input.createPortalLogin) {
      const password = input.loginPassword?.trim() ?? '';
      if (password.length < 6) {
        throw new Error('Portal password must be at least 6 characters');
      }
      this.createPortalUser({
        displayName: input.loginDisplayName?.trim() || input.contactName.trim(),
        email: (input.loginEmail?.trim() || input.email).trim(),
        password,
        role: 'merchant_admin',
        merchantId: merchant.id,
      });
    }

    return merchant;
  }

  isEmailRegistered(email: string): boolean {
    return this.memoryDb?.isEmailRegistered(email) ?? false;
  }

  authenticatePortalUser(
    email: string,
    password: string,
    portal: Portal
  ): UserProfile | null {
    return this.memoryDb?.authenticatePortalUser(email, password, portal) ?? null;
  }

  createPortalUser(input: CreatePortalUserInput): SystemUser {
    if (!this.memoryDb) {
      throw new Error(
        'Creating users requires the in-memory demo backend. Connect Firebase Auth for production.'
      );
    }
    const portal = portalForRole(input.role);
    if (roleRequiresMerchant(input.role) && !input.merchantId) {
      throw new Error('Select a merchant for this role');
    }
    if (roleRequiresDriver(input.role) && !input.driverId) {
      throw new Error('Select a driver for this role');
    }
    if (roleRequiresCustomerPhone(input.role) && !input.customerPhone?.trim()) {
      throw new Error('Customer phone is required for customer accounts');
    }
    if (input.password.length < 6) {
      throw new Error('Password must be at least 6 characters');
    }
    return this.memoryDb.createPortalUser({
      displayName: input.displayName.trim(),
      email: input.email.trim(),
      password: input.password,
      role: input.role,
      portal,
      merchantId: input.merchantId,
      driverId: input.driverId,
      customerPhone: input.customerPhone?.trim(),
    });
  }

  // ——— Drivers ———
  getDrivers(): Driver[] {
    return this.store.getDrivers();
  }

  getDriver(id: string): Driver | undefined {
    return this.store.getDriver(id);
  }

  saveDriver(driver: Driver): Driver {
    return this.store.saveDriver(driver);
  }

  createDriver(input: Omit<Driver, 'id' | 'orgId' | 'createdAt'>): Driver {
    return this.store.saveDriver({
      ...input,
      id: `driver-${crypto.randomUUID().slice(0, 8)}`,
      orgId: this.store.getOrg().id,
      createdAt: new Date().toISOString(),
    });
  }

  // ——— Dispatches ———
  getDispatch(id: string): Dispatch | undefined {
    return this.store.getDispatch(id);
  }

  getDispatches(): Dispatch[] {
    return this.store.getDispatches();
  }

  createDispatch(input: {
    name: string;
    date: string;
    zone?: string;
    driverId?: string;
    saleIds: string[];
  }): Dispatch {
    const driver = input.driverId ? this.store.getDriver(input.driverId) : undefined;
    const dispatch: Dispatch = {
      id: `dispatch-${crypto.randomUUID().slice(0, 8)}`,
      orgId: this.store.getOrg().id,
      name: input.name,
      date: input.date,
      zone: input.zone,
      driverId: input.driverId,
      driverName: driver?.name,
      saleIds: input.saleIds,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    this.store.saveDispatch(dispatch);
    for (const saleId of input.saleIds) {
      const sale = this.store.getSale(saleId);
      if (sale) {
        sale.dispatchId = dispatch.id;
        sale.assignedDriverId = input.driverId;
        sale.assignedDriverName = driver?.name;
        if (['confirmed', 'packed'].includes(sale.status)) {
          sale.status = 'dispatched';
          sale.statusHistory.push({
            status: 'dispatched',
            at: new Date().toISOString(),
            by: 'dispatch',
          });
        }
        sale.updatedAt = new Date().toISOString();
        this.persistSale(sale);
      }
    }
    return dispatch;
  }

  updateDispatch(
    dispatchId: string,
    updates: Partial<Pick<Dispatch, 'name' | 'date' | 'zone' | 'driverId' | 'status' | 'saleIds'>>
  ): Dispatch | undefined {
    const dispatch = this.store.getDispatch(dispatchId);
    if (!dispatch) return undefined;
    const { driverId, ...rest } = updates;
    Object.assign(dispatch, rest);
    if (driverId !== undefined) {
      const driver = driverId ? this.store.getDriver(driverId) : undefined;
      dispatch.driverId = driverId || undefined;
      dispatch.driverName = driver?.name;
    }
    this.store.saveDispatch(dispatch);
    if (updates.driverId !== undefined) {
      for (const saleId of dispatch.saleIds) {
        const sale = this.store.getSale(saleId);
        if (sale) {
          sale.assignedDriverId = dispatch.driverId;
          sale.assignedDriverName = dispatch.driverName;
          sale.updatedAt = new Date().toISOString();
          this.persistSale(sale);
        }
      }
    }
    return dispatch;
  }

  closeDispatch(dispatchId: string): Dispatch | undefined {
    return this.updateDispatch(dispatchId, { status: 'closed' });
  }

  undispatchSales(saleIds: string[], reason = 'undispatch'): number {
    let count = 0;
    for (const saleId of saleIds) {
      const sale = this.store.getSale(saleId);
      if (!sale?.dispatchId) continue;
      const dispatch = this.store.getDispatch(sale.dispatchId);
      if (dispatch) {
        dispatch.saleIds = dispatch.saleIds.filter((id) => id !== saleId);
        this.store.saveDispatch(dispatch);
      }
      sale.dispatchId = undefined;
      sale.assignedDriverId = undefined;
      sale.assignedDriverName = undefined;
      if (sale.status === 'dispatched') {
        sale.status = 'packed';
        sale.statusHistory.push({
          status: 'packed',
          at: new Date().toISOString(),
          by: reason,
        });
      }
      sale.updatedAt = new Date().toISOString();
      this.persistSale(sale);
      count++;
    }
    return count;
  }

  getDispatchPool(filters?: {
    zone?: string;
    search?: string;
    scheduledDate?: string;
  }): Sale[] {
    return this.getSales().filter((s) => {
      if (!['confirmed', 'packed'].includes(s.status)) return false;
      if (s.dispatchId) return false;
      if (filters?.zone && s.zone !== filters.zone) return false;
      if (filters?.scheduledDate && s.scheduledDate !== filters.scheduledDate) return false;
      if (filters?.search) {
        const q = filters.search.toLowerCase();
        const hay = `${s.orderNumber} ${s.customerName} ${s.customerPhone} ${s.zone ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  getDistinctZones(): string[] {
    const zones = new Set<string>();
    for (const s of this.getSales()) {
      if (s.zone) zones.add(s.zone);
    }
    return [...zones].sort();
  }

  resetDemo(): void {
    this.store.resetDemo();
  }

  exportMemoryJson(): string | null {
    return this.memory?.exportJson() ?? null;
  }

  importMemoryJson(json: string): void {
    this.memory?.importJson(json);
  }

  reseedMemory(): void {
    this.memory?.reseed();
  }

  clearMemory(): void {
    this.memory?.clearAll();
    if (typeof location !== 'undefined') {
      location.reload();
    }
  }

  // ——— Admin extended entities ———
  getRemittances(filters?: { merchantId?: string; status?: RemittanceBatch['status'] }): RemittanceBatch[] {
    let list = this.store.getRemittances();
    if (filters?.merchantId) list = list.filter((r) => r.merchantId === filters.merchantId);
    if (filters?.status) list = list.filter((r) => r.status === filters.status);
    return list;
  }

  getRemittance(id: string): RemittanceBatch | undefined {
    return this.store.getRemittances().find((r) => r.id === id);
  }

  /**
   * Saves a batch and locks its orders so they cannot be paid in a second batch.
   * Throws if any order already belongs to a different active batch.
   */
  saveRemittance(batch: RemittanceBatch): RemittanceBatch {
    const ids = batch.saleIds ?? [];
    if (batch.status !== 'reversed') {
      rules.assertNotLocked(ids.map((id) => this.store.getSale(id)), batch.id);
    }
    const saved = this.store.saveRemittance(batch);
    if (saved.status !== 'reversed') {
      for (const id of ids) {
        const sale = this.store.getSale(id);
        if (sale && sale.remittanceBatchId !== saved.id) {
          this.persistSale({ ...sale, remittanceBatchId: saved.id });
        }
      }
    }
    this.audit(
      'remittance_saved',
      'remittance',
      saved.id,
      `${saved.merchantName ?? saved.merchantId}: ${saved.orderCount} orders, net ${saved.netPayable}`
    );
    return saved;
  }

  /** Marks a draft batch as paid to the merchant; a payment reference is required. */
  markRemittancePaid(batchId: string, reference: string): RemittanceBatch {
    const batch = this.getRemittance(batchId);
    if (!batch) throw new Error('Remittance not found');
    const saved = this.store.saveRemittance(rules.applyPaid(batch, reference, new Date().toISOString()));
    this.audit('remittance_paid', 'remittance', batchId, `Paid, reference ${saved.paymentReference}`);
    return saved;
  }

  /** Reverses a draft or paid batch and releases its orders so they can be included again. */
  reverseRemittance(batchId: string, reason: string): RemittanceBatch {
    const batch = this.getRemittance(batchId);
    if (!batch) throw new Error('Remittance not found');
    const reversed = rules.applyReversal(batch, reason, new Date().toISOString());
    for (const id of batch.saleIds ?? []) {
      const sale = this.store.getSale(id);
      if (sale?.remittanceBatchId === batchId) {
        this.persistSale({ ...sale, remittanceBatchId: undefined });
      }
    }
    const saved = this.store.saveRemittance(reversed);
    this.audit('remittance_reversed', 'remittance', batchId, `Reversed: ${reversed.reversalReason}`);
    return saved;
  }

  /** Confirms all reads/writes go through the injected store (memory in dev). */
  getDataBackendInfo(): {
    backend: string;
    isMemory: boolean;
    stats: MemoryDbStats | null;
  } {
    const isMemory = 'getMemoryStats' in this.store;
    return {
      backend: isMemory ? 'memory' : 'external',
      isMemory,
      stats: isMemory ? (this.store as IMemoryDataStore).getMemoryStats() : null,
    };
  }

  getCalls(filters?: { disposition?: CallRecord['disposition'] }): CallRecord[] {
    let list = this.store.getCalls();
    if (filters?.disposition) list = list.filter((c) => c.disposition === filters.disposition);
    return list;
  }

  getTickets(filters?: { status?: Ticket['status']; assignedTo?: string }): Ticket[] {
    this.runAutoEscalation();
    let list = this.store.getTickets();
    if (filters?.status) list = list.filter((t) => t.status === filters.status);
    if (filters?.assignedTo) list = list.filter((t) => t.assignedTo === filters.assignedTo);
    return list;
  }

  private nextTicketNumber(): string {
    return 'TKT-' + String(this.store.getTickets().length + 1).padStart(4, '0');
  }

  private requireTicket(id: string): Ticket {
    const t = this.store.getTickets().find((x) => x.id === id);
    if (!t) throw new Error('Ticket not found');
    return t;
  }

  openTicket(input: {
    subject: string;
    description?: string;
    category: TicketCategory;
    priority: TicketPriority;
    customerPhone: string;
    customerName?: string;
    saleId?: string;
    orderNumber?: string;
    callId?: string;
    agent: string;
  }): Ticket {
    const { agent, ...rest } = input;
    const t = createTicket(rest, {
      orgId: this.store.getOrg().id,
      actor: agent,
      now: new Date().toISOString(),
      id: `tkt-${crypto.randomUUID().slice(0, 8)}`,
      number: this.nextTicketNumber(),
    });
    return this.store.saveTicket(t);
  }

  ticketAction(
    id: string,
    action: 'note' | 'start' | 'escalate' | 'resolve' | 'close' | 'reopen',
    actor: string,
    text = ''
  ): Ticket {
    const t = this.requireTicket(id);
    const now = new Date().toISOString();
    const next =
      action === 'note' ? addNote(t, text, actor, now)
      : action === 'start' ? startWork(t, actor, now)
      : action === 'escalate' ? escalateTicket(t, text, actor, now)
      : action === 'resolve' ? resolveTicket(t, text, actor, now)
      : action === 'close' ? closeTicket(t, actor, now)
      : reopenTicket(t, text, actor, now);
    return this.store.saveTicket(next);
  }

  /** Runs the SLA check whenever tickets are read, so overdue ones move up without a timer. */
  private runAutoEscalation(): void {
    for (const t of autoEscalate(this.store.getTickets(), new Date().toISOString())) this.store.saveTicket(t);
  }

  getAgentPerformance(): AgentStats[] {
    return agentPerformance(this.store.getCalls(), this.store.getTickets(), new Date().toISOString());
  }

  getMessages(filters?: {
    channel?: MessageChannel;
    saleId?: string;
    phone?: string;
  }): MessageRecord[] {
    let list = this.store.getMessages();
    if (filters?.channel) list = list.filter((m) => m.channel === filters.channel);
    if (filters?.saleId) list = list.filter((m) => m.saleId === filters.saleId);
    if (filters?.phone) {
      const p = filters.phone.replace(/\s/g, '');
      list = list.filter((m) => m.recipientPhone.replace(/\s/g, '').includes(p));
    }
    return list;
  }

  getSystemUsers(): SystemUser[] {
    return this.store.getSystemUsers();
  }

  getZones(): DeliveryZone[] {
    return this.store.getZones();
  }

  getDispatchRuns(): DispatchManagerRun[] {
    return this.store.getDispatchRuns();
  }

  isDispatchManagerPaused(): boolean {
    return this.store.getDispatchManagerPaused();
  }

  getAccountingSummary(): AccountingSummary {
    const today = new Date().toISOString().slice(0, 10);
    const monthPrefix = today.slice(0, 7);
    const sales = this.getSales();
    const remittances = this.store.getRemittances();
    return {
      incomeToday: round2(
        sales
          .filter((s) => s.status === 'delivered' && this.deliveredAt(s).slice(0, 10) === today)
          .reduce((sum, s) => sum + this.collectedCodAmount(s), 0)
      ),
      remittancesPending: remittances.filter((r) => r.status === 'draft').length,
      remittancesPaidMonth: remittances.filter(
        (r) => r.status === 'paid' && (r.paidAt ?? r.createdAt).slice(0, 7) === monthPrefix
      ).length,
      codOutstanding: sales
        .filter((s) =>
          ['confirmed', 'packed', 'dispatched', 'out_for_delivery'].includes(s.status)
        )
        .reduce((sum, s) => sum + s.codAmount, 0),
    };
  }

  runDispatchManager(): DispatchManagerRun {
    const startedAt = new Date().toISOString();
    if (this.store.getDispatchManagerPaused()) {
      return this.store.saveDispatchRun({
        id: `dmr-${crypto.randomUUID().slice(0, 8)}`,
        startedAt,
        status: 'paused',
        assignedCount: 0,
        paused: true,
      });
    }
    const pool = this.getDispatchPool();
    const drivers = this.getDrivers().filter((d) => d.active);
    let assigned = 0;
    if (pool.length && drivers.length) {
      let di = 0;
      for (const sale of pool) {
        const driver = drivers[di % drivers.length];
        this.assignDriver(sale.id, driver.id);
        assigned++;
        di++;
      }
    }
    return this.store.saveDispatchRun({
      id: `dmr-${crypto.randomUUID().slice(0, 8)}`,
      startedAt,
      status: 'completed',
      assignedCount: assigned,
      paused: false,
    });
  }

  toggleDispatchManagerPause(): boolean {
    const next = !this.store.getDispatchManagerPaused();
    this.store.setDispatchManagerPaused(next);
    return next;
  }

  bulkUpdateSaleStatus(saleIds: string[], status: SaleStatus): number {
    let count = 0;
    for (const id of saleIds) {
      try {
        if (this.updateSaleStatus(id, status)) count++;
      } catch {
        /* invalid transition */
      }
    }
    return count;
  }

  bulkUpdateDeliveryDate(saleIds: string[], date: string): number {
    let count = 0;
    for (const id of saleIds) {
      const sale = this.getSale(id);
      if (!sale) continue;
      sale.scheduledDate = date;
      sale.updatedAt = new Date().toISOString();
      this.persistSale(sale);
      count++;
    }
    return count;
  }

  toggleMerchantPortal(merchantId: string): boolean | null {
    const m = this.getMerchant(merchantId);
    if (!m) return null;
    m.portalEnabled = !m.portalEnabled;
    this.saveMerchant(m);
    return m.portalEnabled;
  }

  toggleMerchantActive(merchantId: string): boolean | null {
    const m = this.getMerchant(merchantId);
    if (!m) return null;
    m.active = !m.active;
    this.saveMerchant(m);
    return m.active;
  }

  toggleDriverActive(driverId: string): boolean | null {
    const d = this.getDriver(driverId);
    if (!d) return null;
    d.active = !d.active;
    this.saveDriver(d);
    return d.active;
  }

  toggleUserActive(userId: string): boolean | null {
    const users = this.store.getSystemUsers();
    const u = users.find((x) => x.id === userId);
    if (!u) return null;
    const next = { ...u, active: !u.active };
    this.store.saveSystemUser(next);
    return next.active;
  }

  logCall(input: {
    customerPhone: string;
    customerName?: string;
    saleId?: string;
    orderNumber?: string;
    disposition: CallRecord['disposition'];
    direction?: CallRecord['direction'];
    durationSec?: number;
    agentName: string;
    notes?: string;
    channel?: CallRecord['channel'];
    ticketId?: string;
  }): CallRecord {
    const record: CallRecord = {
      id: `call-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
      ...input,
    };
    return this.store.saveCall(record);
  }

  sendMessage(input: {
    recipientPhone: string;
    customerName?: string;
    saleId?: string;
    orderNumber?: string;
    channel: MessageChannel;
    body: string;
    templateId?: string;
    senderName: string;
    status?: MessageStatus;
  }): MessageRecord {
    const record: MessageRecord = {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
      recipientPhone: input.recipientPhone,
      customerName: input.customerName,
      saleId: input.saleId,
      orderNumber: input.orderNumber,
      channel: input.channel,
      body: input.body,
      templateId: input.templateId,
      senderName: input.senderName,
      status: input.status ?? 'sent',
      providerRef: `demo-${crypto.randomUUID().slice(0, 8)}`,
    };
    return this.store.saveMessage(record);
  }

  createRemittancePreview(merchantId: string, periodStart: string, periodEnd: string): RemittanceBatch {
    const merchant = this.getMerchant(merchantId);
    if (!merchant) throw new Error('Merchant not found');
    return rules.buildRemittance(
      merchant,
      rules.remittableSales(this.getSales(), merchantId, periodStart, periodEnd),
      periodStart,
      periodEnd,
      {
        id: `remit-${crypto.randomUUID().slice(0, 8)}`,
        orgId: this.store.getOrg().id,
        now: new Date().toISOString(),
      }
    );
  }

  // ——— Warehouse: stock tied to orders ———

  private newId(prefix: string): string {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }

  /** Order lines that match a warehouse product by SKU (and merchant). Lines with no match are not stock-managed. */
  private stockLinesFor(sale: Sale): { productId: string; quantity: number }[] {
    const products = this.store.getProducts();
    const out: { productId: string; quantity: number }[] = [];
    for (const item of sale.lineItems) {
      if (!item.sku) continue;
      const sku = item.sku.trim().toUpperCase();
      const p = products.find((x) => x.sku.toUpperCase() === sku && (!x.merchantId || x.merchantId === sale.merchantId));
      if (p && item.quantity > 0) out.push({ productId: p.id, quantity: item.quantity });
    }
    return out;
  }

  private commitStock(change: stock.StockChange, reference?: string, noteOverride?: string): void {
    for (const r of change.rows) this.store.saveBinInventory(r);
    const products = new Map(this.store.getProducts().map((p) => [p.id, p.name]));
    const now = new Date().toISOString();
    for (const m of change.movements) {
      this.store.saveStockMovement({
        id: this.newId('mv'),
        productId: m.productId,
        productName: products.get(m.productId),
        binId: m.binId,
        binCode: this.resolveBinLocation(m.binId).binCode,
        type: m.type,
        quantity: m.quantity,
        reference: m.reference ?? reference,
        note: noteOverride ?? m.note,
        createdAt: now,
        createdBy: this.actor(),
      });
    }
  }

  /**
   * Keeps warehouse stock in step with an order's status:
   * confirmed → reserve; cancelled → release; dispatched → take out; returned → put back.
   * Throws (before anything changes) if there is not enough stock.
   */
  private syncSaleStock(sale: Sale, to: SaleStatus): void {
    const lines = this.stockLinesFor(sale);
    if (!lines.length) return;
    const state = sale.stockState ?? 'none';
    const inv = (): BinInventory[] => this.store.getBinInventory();
    const reserveAll = (): StockAllocation[] => {
      const allocs: StockAllocation[] = [];
      let working = inv();
      for (const l of lines) {
        const plan = stock.planReserve(working, l.productId, l.quantity);
        allocs.push(...plan);
        working = working.map((r) => {
          const hit = plan.find((a) => a.binId === r.binId && a.productId === r.productId);
          return hit ? { ...r, reserved: r.reserved + hit.quantity } : r;
        });
      }
      return allocs;
    };
    const dispatching = to === 'dispatched' || to === 'out_for_delivery';
    if (state === 'none' && (to === 'confirmed' || to === 'picking' || to === 'packed' || dispatching)) {
      const allocs = reserveAll();
      this.commitStock(stock.reserve(inv(), allocs));
      sale.stockAllocations = allocs;
      sale.stockState = 'reserved';
    }
    const current = sale.stockState ?? 'none';
    const allocs = sale.stockAllocations ?? [];
    if (current === 'reserved' && dispatching) {
      this.commitStock(stock.deduct(inv(), allocs, sale.orderNumber));
      sale.stockState = 'deducted';
    } else if (current === 'reserved' && to === 'cancelled') {
      this.commitStock(stock.release(inv(), allocs));
      sale.stockState = 'none';
      sale.stockAllocations = [];
    } else if (current === 'deducted' && (to === 'returned' || to === 'cancelled')) {
      this.commitStock(stock.restock(inv(), allocs, sale.orderNumber));
      sale.stockState = 'returned';
    }
  }

  /** Orders waiting to be picked, with the bin each item comes from, sorted so a picker walks the aisle once. */
  getPickList(): {
    saleId: string;
    orderNumber: string;
    customerName: string;
    merchantName?: string;
    status: SaleStatus;
    lines: { binCode: string; sku: string; name: string; quantity: number }[];
  }[] {
    const products = new Map(this.store.getProducts().map((p) => [p.id, p]));
    const inv = this.store.getBinInventory();
    const linesFor = (s: Sale): { binCode: string; sku: string; name: string; quantity: number }[] => {
      if (s.stockState === 'reserved') {
        return (s.stockAllocations ?? []).map((a) => ({
          binCode: this.resolveBinLocation(a.binId).binCode,
          sku: products.get(a.productId)?.sku ?? '',
          name: products.get(a.productId)?.name ?? 'Unknown product',
          quantity: a.quantity,
        }));
      }
      // Not reserved yet (older orders): show where the stock would come from. Starting to pick reserves it.
      return s.lineItems.map((item) => {
        const match = this.stockLinesFor({ ...s, lineItems: [item] })[0];
        let binCode = 'Not stocked';
        if (match) {
          try {
            binCode = stock.planReserve(inv, match.productId, match.quantity).map((a) => this.resolveBinLocation(a.binId).binCode).join(', ');
          } catch {
            binCode = 'Short on stock';
          }
        }
        return { binCode, sku: item.sku ?? '', name: item.name, quantity: item.quantity };
      });
    };
    return this.store
      .getSales()
      .filter((s) => s.status === 'confirmed' || s.status === 'picking' || s.status === 'packed')
      .map((s) => ({
        saleId: s.id,
        orderNumber: s.orderNumber,
        customerName: s.customerName,
        merchantName: s.merchantName,
        status: s.status,
        lines: linesFor(s).sort((x, y) => x.binCode.localeCompare(y.binCode)),
      }))
      .sort((a, b) => (a.lines[0]?.binCode ?? '').localeCompare(b.lines[0]?.binCode ?? ''));
  }

  // ——— Warehouse: products and stock editing ———

  private productFromInput(input: stock.ProductInput, others: Product[]): stock.ProductInput & { merchantName?: string } {
    const clean = stock.validateProduct(input, others);
    const merchant = clean.merchantId ? this.store.getMerchant(clean.merchantId) : undefined;
    return { ...clean, merchantName: merchant?.name };
  }

  createProduct(input: stock.ProductInput): Product {
    const clean = this.productFromInput(input, this.store.getProducts());
    const p: Product = {
      id: this.newId('prod'),
      orgId: this.store.getOrg().id,
      active: true,
      createdAt: new Date().toISOString(),
      ...clean,
    };
    this.audit('product_changed', 'product', p.id, `Added ${p.sku} · ${p.name}`);
    return this.store.saveProduct(p);
  }

  updateProduct(id: string, input: stock.ProductInput): Product {
    const existing = this.store.getProduct(id);
    if (!existing) throw new Error('Product not found');
    const clean = this.productFromInput(input, this.store.getProducts().filter((p) => p.id !== id));
    this.audit('product_changed', 'product', id, `Edited ${clean.sku} · ${clean.name}`);
    return this.store.saveProduct({ ...existing, ...clean });
  }

  setProductActive(id: string, active: boolean): Product {
    const existing = this.store.getProduct(id);
    if (!existing) throw new Error('Product not found');
    this.audit('product_changed', 'product', id, `${existing.sku} ${active ? 'activated' : 'deactivated'}`);
    return this.store.saveProduct({ ...existing, active });
  }

  deleteProduct(id: string): void {
    const existing = this.store.getProduct(id);
    if (!existing) throw new Error('Product not found');
    const sku = existing.sku.toUpperCase();
    const used = this.store.getSales().some((s) => s.lineItems.some((i) => i.sku?.toUpperCase() === sku));
    const why = stock.productDeleteBlocker(this.store.getBinInventory(), id, used);
    if (why) throw new Error(why);
    for (const r of this.store.getBinInventory().filter((x) => x.productId === id)) this.store.deleteBinInventory(r.id);
    this.store.deleteProduct(id);
    this.audit('product_changed', 'product', id, `Deleted ${existing.sku} · ${existing.name}`);
  }

  receiveStock(productId: string, binId: string, quantity: number, reference?: string): void {
    this.requireProductAndBin(productId, binId);
    this.commitStock(stock.receive(this.store.getBinInventory(), productId, binId, quantity, () => this.newId('inv'), reference?.trim() || undefined));
    this.audit('stock_changed', 'product', productId, `Received ${quantity}`);
  }

  adjustStock(productId: string, binId: string, newQuantity: number, reason: string): void {
    this.requireProductAndBin(productId, binId);
    this.commitStock(stock.adjust(this.store.getBinInventory(), productId, binId, newQuantity, reason, () => this.newId('inv')));
    this.audit('stock_changed', 'product', productId, `Count set to ${newQuantity}: ${reason.trim()}`);
  }

  transferStock(productId: string, fromBin: string, toBin: string, quantity: number, note?: string): void {
    this.requireProductAndBin(productId, fromBin);
    this.requireProductAndBin(productId, toBin);
    this.commitStock(stock.transfer(this.store.getBinInventory(), productId, fromBin, toBin, quantity, () => this.newId('inv'), note?.trim() || undefined));
    this.audit('stock_changed', 'product', productId, `Moved ${quantity} between bins`);
  }

  /** Removes a product from a bin entirely (stock must be counted down to zero first, with a reason). */
  removeStockLine(productId: string, binId: string, reason: string): void {
    const row = this.store.getBinInventory(binId).find((r) => r.productId === productId);
    if (!row) throw new Error('Nothing stored for this product in that bin');
    if (row.reserved > 0) throw new Error(`${row.reserved} are reserved for orders, so this line cannot be removed yet`);
    if (row.quantity > 0) this.adjustStock(productId, binId, 0, reason);
    this.store.deleteBinInventory(row.id);
  }

  /** Applies a physical stock count: every difference becomes an adjustment with the same reason. */
  applyStockCount(lines: stock.CountLine[], reason: string): number {
    const variances = stock.countVariance(this.store.getBinInventory(), lines);
    for (const v of variances) this.adjustStock(v.productId, v.binId, v.counted, reason);
    return variances.length;
  }

  getStockCountVariance(lines: stock.CountLine[]): stock.CountVariance[] {
    return stock.countVariance(this.store.getBinInventory(), lines);
  }

  getLowStock(): stock.LowStockItem[] {
    return stock.lowStock(this.store.getProducts(), this.store.getBinInventory());
  }

  getBinOptions(): { id: string; code: string; warehouseId: string; warehouseName: string; label: string }[] {
    const out: { id: string; code: string; warehouseId: string; warehouseName: string; label: string }[] = [];
    for (const wh of this.store.getWarehouses().filter((w) => w.active)) {
      for (const row of this.store.getWarehouseRows(wh.id)) {
        for (const sec of this.store.getWarehouseSections(row.id)) {
          for (const bin of this.store.getWarehouseBins(sec.id)) {
            out.push({ id: bin.id, code: bin.code, warehouseId: wh.id, warehouseName: wh.name, label: `${wh.name} · ${bin.code}` });
          }
        }
      }
    }
    return out.sort((a, b) => a.label.localeCompare(b.label));
  }

  private requireProductAndBin(productId: string, binId: string): void {
    if (!this.store.getProduct(productId)) throw new Error('Product not found');
    if (!this.getBinOptions().some((b) => b.id === binId)) throw new Error('Choose a bin in an active warehouse');
  }

  /** Records a goods-received note and shelves each line in its bin. */
  createReceiveLog(input: {
    warehouseId: string;
    merchantId?: string;
    reference: string;
    lines: { productId: string; binId: string; quantity: number }[];
  }): ReceiveLog {
    if (!input.lines.length) throw new Error('Add at least one product');
    if (!input.reference.trim()) throw new Error('Reference is required (e.g. delivery note number)');
    const wh = this.store.getWarehouse(input.warehouseId);
    if (!wh) throw new Error('Warehouse not found');
    const binIds = new Set(this.getBinOptions().filter((b) => b.warehouseId === wh.id).map((b) => b.id));
    for (const l of input.lines) if (!binIds.has(l.binId)) throw new Error('Every line needs a bin in this warehouse');
    // Apply line by line so two lines for the same bin add up.
    for (const l of input.lines) this.receiveStock(l.productId, l.binId, l.quantity, input.reference);
    const products = new Map(this.store.getProducts().map((p) => [p.id, p.name]));
    return this.store.saveReceiveLog({
      id: this.newId('rcv'),
      warehouseId: wh.id,
      warehouseName: wh.name,
      merchantId: input.merchantId,
      reference: input.reference.trim(),
      status: 'completed',
      lineItems: input.lines.map((l) => ({ productId: l.productId, productName: products.get(l.productId) ?? '', quantity: l.quantity, binId: l.binId })),
      createdAt: new Date().toISOString(),
    });
  }

  // ——— Warehouse: sites and bins ———

  createWarehouse(input: { name: string; code: string; address?: string }): Warehouse {
    const name = input.name.trim();
    const code = input.code.trim().toUpperCase();
    if (name.length < 2 || !code) throw new Error('Name and code are required');
    if (this.store.getWarehouses().some((w) => w.code.toUpperCase() === code)) throw new Error(`Code ${code} is already used`);
    const w: Warehouse = { id: this.newId('wh'), orgId: this.store.getOrg().id, name, code, address: input.address?.trim() || undefined, active: true, createdAt: new Date().toISOString() };
    this.audit('warehouse_changed', 'warehouse', w.id, `Added ${name}`);
    return this.store.saveWarehouse(w);
  }

  updateWarehouse(id: string, input: { name: string; code: string; address?: string }): Warehouse {
    const w = this.store.getWarehouse(id);
    if (!w) throw new Error('Warehouse not found');
    const code = input.code.trim().toUpperCase();
    if (input.name.trim().length < 2 || !code) throw new Error('Name and code are required');
    if (this.store.getWarehouses().some((x) => x.id !== id && x.code.toUpperCase() === code)) throw new Error(`Code ${code} is already used`);
    this.audit('warehouse_changed', 'warehouse', id, `Edited ${input.name.trim()}`);
    return this.store.saveWarehouse({ ...w, name: input.name.trim(), code, address: input.address?.trim() || undefined });
  }

  /** Switching a warehouse off is refused while it still holds stock. */
  setWarehouseActive(id: string, active: boolean): Warehouse {
    const w = this.store.getWarehouse(id);
    if (!w) throw new Error('Warehouse not found');
    if (!active) {
      const binIds = new Set(this.getBinOptions().filter((b) => b.warehouseId === id).map((b) => b.id));
      if (this.store.getBinInventory().some((r) => binIds.has(r.binId) && (r.quantity > 0 || r.reserved > 0))) {
        throw new Error('This warehouse still holds stock. Move it to another warehouse first.');
      }
    }
    this.audit('warehouse_changed', 'warehouse', id, `${w.name} ${active ? 'activated' : 'deactivated'}`);
    return this.store.saveWarehouse({ ...w, active });
  }

  /** Adds a bin. A first row and section are created automatically if the warehouse has none. */
  addBin(warehouseId: string, code: string): WarehouseBin {
    const wh = this.store.getWarehouse(warehouseId);
    if (!wh) throw new Error('Warehouse not found');
    const clean = code.trim().toUpperCase();
    if (!clean) throw new Error('Bin code is required');
    if (this.getBinOptions().concat().some((b) => b.warehouseId === warehouseId && b.code.toUpperCase() === clean)) {
      throw new Error(`Bin ${clean} already exists here`);
    }
    let row = this.store.getWarehouseRows(warehouseId)[0];
    if (!row) row = this.store.saveWarehouseRow({ id: this.newId('row'), warehouseId, name: 'Row A', sortOrder: 1 });
    let section = this.store.getWarehouseSections(row.id)[0];
    if (!section) section = this.store.saveWarehouseSection({ id: this.newId('sec'), rowId: row.id, name: 'Section 1', sortOrder: 1 });
    const bins = this.store.getWarehouseBins(section.id);
    return this.store.saveWarehouseBin({ id: this.newId('bin'), sectionId: section.id, code: clean, sortOrder: bins.length + 1 });
  }

  deleteBin(binId: string): void {
    const busy = this.store.getBinInventory(binId).some((r) => r.quantity > 0 || r.reserved > 0);
    if (busy) throw new Error('This bin still holds stock. Move or count it down to zero first.');
    for (const r of this.store.getBinInventory(binId)) this.store.deleteBinInventory(r.id);
    this.store.deleteWarehouseBin(binId);
  }

  // ——— Warehouse ———
  getWarehouses() {
    return this.store.getWarehouses();
  }
  getWarehouse(id: string) {
    return this.store.getWarehouse(id);
  }
  getWarehouseLayout(warehouseId: string) {
    const warehouse = this.getWarehouse(warehouseId);
    if (!warehouse) return null;
    const products = this.getProducts();
    const inventory = this.store.getBinInventory();
    const rows = this.store.getWarehouseRows(warehouseId).map((row) => ({
      ...row,
      sections: this.store.getWarehouseSections(row.id).map((section) => ({
        ...section,
        bins: this.store.getWarehouseBins(section.id).map((bin) => ({
          ...bin,
          items: inventory
            .filter((i) => i.binId === bin.id)
            .map((i) => ({
              ...i,
              product: products.find((p) => p.id === i.productId),
            })),
        })),
      })),
    }));
    return { warehouse, rows };
  }
  getProducts() {
    return this.store.getProducts();
  }

  /** Active catalog items with a list price and warehouse availability (for public shop). */
  getShopCatalog(): { product: Product; available: number; unitPrice: number }[] {
    return this.getProducts()
      .filter((p) => p.active && (p.unitPrice ?? 0) > 0)
      .map((p) => ({
        product: p,
        available: Math.max(0, this.getTotalStockByProduct(p.id) - this.getTotalReservedByProduct(p.id)),
        unitPrice: p.unitPrice ?? 0,
      }))
      .sort((a, b) => a.product.name.localeCompare(b.product.name));
  }

  getStockMovements() {
    return this.store.getStockMovements();
  }
  getReceiveLogs() {
    return this.store.getReceiveLogs();
  }
  getTotalStockByProduct(productId: string): number {
    return this.store
      .getBinInventory()
      .filter((i) => i.productId === productId)
      .reduce((s, i) => s + i.quantity, 0);
  }

  getTotalReservedByProduct(productId: string): number {
    return this.store
      .getBinInventory()
      .filter((i) => i.productId === productId)
      .reduce((s, i) => s + i.reserved, 0);
  }

  /** Flat list: every product × bin × quantity across all warehouses. */
  getProductWarehouseStockLines(): ProductWarehouseStockLine[] {
    const products = this.getProducts();
    const lines: ProductWarehouseStockLine[] = [];
    for (const inv of this.store.getBinInventory()) {
      const p = products.find((x) => x.id === inv.productId);
      if (!p) continue;
      const loc = this.resolveBinLocation(inv.binId);
      lines.push({
        productId: p.id,
        sku: p.sku,
        productName: p.name,
        merchantName: p.merchantName,
        warehouseId: loc.warehouseId,
        warehouseName: loc.warehouseName,
        binCode: loc.binCode,
        quantity: inv.quantity,
        reserved: inv.reserved,
      });
    }
    return lines.sort((a, b) => {
      const byName = a.productName.localeCompare(b.productName);
      if (byName !== 0) return byName;
      const byWh = a.warehouseName.localeCompare(b.warehouseName);
      if (byWh !== 0) return byWh;
      return a.binCode.localeCompare(b.binCode);
    });
  }

  private resolveBinLocation(binId: string): {
    warehouseId: string;
    warehouseName: string;
    binCode: string;
  } {
    for (const wh of this.getWarehouses()) {
      for (const row of this.store.getWarehouseRows(wh.id)) {
        for (const sec of this.store.getWarehouseSections(row.id)) {
          for (const bin of this.store.getWarehouseBins(sec.id)) {
            if (bin.id === binId) {
              return { warehouseId: wh.id, warehouseName: wh.name, binCode: bin.code };
            }
          }
        }
      }
    }
    return { warehouseId: 'unknown', warehouseName: 'Unknown warehouse', binCode: binId };
  }

  // ——— Integrations ———
  getIntegrations(type?: IntegrationConnection['type']) {
    return this.store.getIntegrations(type);
  }
  getIntegration(id: string) {
    return this.store.getIntegration(id);
  }
  getWebhookSubscriptions() {
    return this.store.getWebhookSubscriptions();
  }
  getWebhookDeliveries(subscriptionId?: string) {
    return this.store.getWebhookDeliveries(subscriptionId);
  }

  syncIntegration(integrationId: string): { imported: number; error?: string } {
    const conn = this.getIntegration(integrationId);
    if (!conn) return { imported: 0, error: 'Not found' };
    if (!conn.active) return { imported: 0, error: 'Integration inactive' };
    const imported = conn.type === 'shopify' ? 3 : conn.type === 'woocommerce' ? 2 : 1;
    const updated: typeof conn = {
      ...conn,
      lastSyncAt: new Date().toISOString(),
      lastSyncImported: imported,
      lastSyncError: undefined,
    };
    this.store.saveIntegration(updated);
    return { imported };
  }

  toggleIntegrationActive(id: string): boolean | null {
    const conn = this.getIntegration(id);
    if (!conn) return null;
    const updated = { ...conn, active: !conn.active };
    this.store.saveIntegration(updated);
    return updated.active;
  }

  toggleWebhookSubscription(id: string, active: boolean): void {
    this.store.toggleWebhookSubscription(id, active);
  }

  testWebhookSubscription(id: string): WebhookDelivery {
    return this.store.saveWebhookDelivery({
      id: `wh-del-${crypto.randomUUID().slice(0, 8)}`,
      subscriptionId: id,
      event: 'order.created',
      status: 'success',
      responseCode: 200,
      payloadPreview: '{"test":true}',
      createdAt: new Date().toISOString(),
    });
  }
}
