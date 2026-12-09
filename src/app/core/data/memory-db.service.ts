import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { normalizePhone } from '../utils/phone.util';
import {
  computeDashboardStats,
  DEMO_CALLS,
  DEMO_TICKETS,
  DEMO_MESSAGES,
  DEMO_DISPATCH_RUNS,
  DEMO_DISPATCHES,
  DEMO_DRIVERS,
  DEMO_MERCHANTS,
  DEMO_ORG,
  DEMO_REMITTANCES,
  DEMO_SALES,
  DEMO_SYSTEM_USERS,
  DEMO_USERS,
  DEMO_PASSWORD,
  DEMO_ZONES,
} from './demo-data';
import {
  DEMO_BIN_INVENTORY,
  DEMO_PRODUCTS,
  DEMO_RECEIVE_LOGS,
  DEMO_STOCK_MOVEMENTS,
  DEMO_WAREHOUSE_BINS,
  DEMO_WAREHOUSES,
  DEMO_WAREHOUSE_ROWS,
  DEMO_WAREHOUSE_SECTIONS,
} from './demo-warehouse';
import {
  DEMO_INTEGRATIONS,
  DEMO_WEBHOOK_DELIVERIES,
  DEMO_WEBHOOK_SUBSCRIPTIONS,
} from './demo-integrations';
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
  UserProfile,
  UserRole,
  Warehouse,
  WarehouseBin,
  WarehouseRow,
  WarehouseSection,
  WebhookDelivery,
  WebhookSubscription,
} from '../models';
import { MemoryDatabaseSnapshot, MemoryDbStats } from './memory-db.schema';
import { SaleMemoryIndex, SaleQueryFilters } from './structures/sale-memory-index';

type PersistMode = 'none' | 'session' | 'local';

interface MemoryState {
  org: Organization;
  sales: Map<string, Sale>;
  merchants: Map<string, Merchant>;
  drivers: Map<string, Driver>;
  dispatches: Map<string, Dispatch>;
  remittances: Map<string, RemittanceBatch>;
  calls: Map<string, CallRecord>;
  tickets: Map<string, Ticket>;
  messages: Map<string, MessageRecord>;
  systemUsers: Map<string, SystemUser>;
  portalProfiles: Map<string, UserProfile>;
  authByEmail: Map<string, { password: string; profileId: string }>;
  zones: Map<string, DeliveryZone>;
  dispatchRuns: Map<string, DispatchManagerRun>;
  dispatchManagerPaused: boolean;
  warehouses: Map<string, Warehouse>;
  warehouseRows: Map<string, WarehouseRow>;
  warehouseSections: Map<string, WarehouseSection>;
  warehouseBins: Map<string, WarehouseBin>;
  products: Map<string, Product>;
  binInventory: Map<string, BinInventory>;
  stockMovements: Map<string, StockMovement>;
  receiveLogs: Map<string, ReceiveLog>;
  integrations: Map<string, IntegrationConnection>;
  webhookSubscriptions: Map<string, WebhookSubscription>;
  webhookDeliveries: Map<string, WebhookDelivery>;
  auditLog: Map<string, AuditEntry>;
  orderSeq: number;
  lastUpdatedAt: string | null;
}

@Injectable({ providedIn: 'root' })
export class MemoryDbService {
  private state: MemoryState = this.createEmptyState();
  private readonly saleIndex = new SaleMemoryIndex();

  constructor() {
    this.bootstrap();
  }

  getSaleIndexStats(): { indexedSales: number } {
    return { indexedSales: this.saleIndex.indexedSaleCount };
  }

  private get persistMode(): PersistMode {
    return environment.memoryDb?.persist ?? 'session';
  }

  private get storageKey(): string {
    return environment.memoryDb?.storageKey ?? 'qbc_memory_db_v1';
  }

  private createEmptyState(): MemoryState {
    return {
      org: { ...DEMO_ORG },
      sales: new Map(),
      merchants: new Map(),
      drivers: new Map(),
      dispatches: new Map(),
      remittances: new Map(),
      calls: new Map(),
      tickets: new Map(),
      messages: new Map(),
      systemUsers: new Map(),
      portalProfiles: new Map(),
      authByEmail: new Map(),
      zones: new Map(),
      dispatchRuns: new Map(),
      dispatchManagerPaused: false,
      warehouses: new Map(),
      warehouseRows: new Map(),
      warehouseSections: new Map(),
      warehouseBins: new Map(),
      products: new Map(),
      binInventory: new Map(),
      stockMovements: new Map(),
      receiveLogs: new Map(),
      integrations: new Map(),
      webhookSubscriptions: new Map(),
      webhookDeliveries: new Map(),
      auditLog: new Map(),
      orderSeq: 105,
      lastUpdatedAt: null,
    };
  }

  private bootstrap(): void {
    const restored = this.loadFromStorage() ?? this.migrateLegacyLocalStorage();
    if (restored) {
      this.applySnapshot(restored);
      this.ensureExtendedSeed();
      return;
    }
    this.seedDemo();
    this.persist();
  }

  /** Backfill warehouse/integration demo data when loading older session snapshots. */
  private ensureExtendedSeed(): void {
    if (this.state.warehouses.size === 0) {
      for (const w of DEMO_WAREHOUSES) this.state.warehouses.set(w.id, structuredClone(w));
      for (const r of DEMO_WAREHOUSE_ROWS) this.state.warehouseRows.set(r.id, structuredClone(r));
      for (const s of DEMO_WAREHOUSE_SECTIONS)
        this.state.warehouseSections.set(s.id, structuredClone(s));
      for (const b of DEMO_WAREHOUSE_BINS) this.state.warehouseBins.set(b.id, structuredClone(b));
    }
    if (this.state.products.size === 0) {
      for (const p of DEMO_PRODUCTS) this.state.products.set(p.id, structuredClone(p));
    }
    if (this.state.binInventory.size === 0) {
      for (const i of DEMO_BIN_INVENTORY) this.state.binInventory.set(i.id, structuredClone(i));
    }
    if (this.state.stockMovements.size === 0) {
      for (const m of DEMO_STOCK_MOVEMENTS) this.state.stockMovements.set(m.id, structuredClone(m));
    }
    if (this.state.receiveLogs.size === 0) {
      for (const r of DEMO_RECEIVE_LOGS) this.state.receiveLogs.set(r.id, structuredClone(r));
    }
    if (this.state.integrations.size === 0) {
      for (const i of DEMO_INTEGRATIONS) this.state.integrations.set(i.id, structuredClone(i));
    }
    if (this.state.webhookSubscriptions.size === 0) {
      for (const s of DEMO_WEBHOOK_SUBSCRIPTIONS)
        this.state.webhookSubscriptions.set(s.id, structuredClone(s));
    }
    if (this.state.webhookDeliveries.size === 0) {
      for (const d of DEMO_WEBHOOK_DELIVERIES)
        this.state.webhookDeliveries.set(d.id, structuredClone(d));
    }
    this.normalizePlaceholderProductNames();
    this.touch();
  }

  private normalizePlaceholderProductNames(): void {
    const demoSales = new Map(DEMO_SALES.map((sale) => [sale.id, sale]));
    for (const sale of this.state.sales.values()) {
      const demoSale = demoSales.get(sale.id);
      const merchantProduct = [...this.state.products.values()].find(
        (product) => product.merchantId === sale.merchantId && product.active
      );
      sale.lineItems = sale.lineItems.map((item, index) => {
        const name = item.name.trim();
        if (name && name !== 'Product' && name !== 'Product A') {
          return { ...item, name };
        }
        const demoItem = demoSale?.lineItems[index] ?? demoSale?.lineItems[0];
        const productName = demoItem?.name ?? merchantProduct?.name ?? 'General Merchandise';
        return {
          ...item,
          sku: item.sku ?? demoItem?.sku ?? merchantProduct?.sku,
          name: productName,
          unitPrice: item.unitPrice || demoItem?.unitPrice || merchantProduct?.unitPrice || 0,
        };
      });
    }
    this.reindexSales();
  }

  /** One-time import from older localStorage-only demo key. */
  private migrateLegacyLocalStorage(): MemoryDatabaseSnapshot | null {
    if (typeof localStorage === 'undefined') return null;
    const legacyKey = 'qbc_local_db_v1';
    const raw = localStorage.getItem(legacyKey);
    if (!raw) return null;
    try {
      const old = JSON.parse(raw) as Omit<MemoryDatabaseSnapshot, 'version' | 'updatedAt'>;
      localStorage.removeItem(legacyKey);
      const extra = old as MemoryDatabaseSnapshot;
      return {
        version: 1,
        org: old.org,
        sales: old.sales ?? [],
        merchants: old.merchants ?? [],
        drivers: old.drivers ?? [],
        dispatches: old.dispatches ?? [],
        orderSeq: old.orderSeq ?? 105,
        updatedAt: new Date().toISOString(),
        remittances: extra.remittances,
        calls: extra.calls,
        systemUsers: extra.systemUsers,
        zones: extra.zones,
        dispatchRuns: extra.dispatchRuns,
        dispatchManagerPaused: extra.dispatchManagerPaused,
      };
    } catch {
      return null;
    }
  }

  private storage(): Storage | null {
    if (typeof window === 'undefined') return null;
    switch (this.persistMode) {
      case 'session':
        return sessionStorage;
      case 'local':
        return localStorage;
      default:
        return null;
    }
  }

  private loadFromStorage(): MemoryDatabaseSnapshot | null {
    const store = this.storage();
    if (!store) return null;
    try {
      const raw = store.getItem(this.storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as MemoryDatabaseSnapshot;
      return parsed?.version === 1 ? parsed : null;
    } catch {
      return null;
    }
  }

  private persist(): void {
    const store = this.storage();
    if (!store) return;
    store.setItem(this.storageKey, JSON.stringify(this.toSnapshot()));
  }

  private touch(): void {
    this.state.lastUpdatedAt = new Date().toISOString();
    this.persist();
  }

  toSnapshot(): MemoryDatabaseSnapshot {
    return {
      version: 1,
      org: structuredClone(this.state.org),
      sales: [...this.state.sales.values()],
      merchants: [...this.state.merchants.values()],
      drivers: [...this.state.drivers.values()],
      dispatches: [...this.state.dispatches.values()],
      orderSeq: this.state.orderSeq,
      updatedAt: this.state.lastUpdatedAt ?? new Date().toISOString(),
      remittances: [...this.state.remittances.values()],
      calls: [...this.state.calls.values()],
      tickets: [...this.state.tickets.values()],
      messages: [...this.state.messages.values()],
      systemUsers: [...this.state.systemUsers.values()],
      portalProfiles: [...this.state.portalProfiles.values()],
      authCredentials: [...this.state.authByEmail.entries()].map(([email, cred]) => ({
        email,
        password: cred.password,
        profileId: cred.profileId,
      })),
      zones: [...this.state.zones.values()],
      dispatchRuns: [...this.state.dispatchRuns.values()],
      dispatchManagerPaused: this.state.dispatchManagerPaused,
      warehouses: [...this.state.warehouses.values()],
      warehouseRows: [...this.state.warehouseRows.values()],
      warehouseSections: [...this.state.warehouseSections.values()],
      warehouseBins: [...this.state.warehouseBins.values()],
      products: [...this.state.products.values()],
      binInventory: [...this.state.binInventory.values()],
      stockMovements: [...this.state.stockMovements.values()],
      receiveLogs: [...this.state.receiveLogs.values()],
      integrations: [...this.state.integrations.values()],
      webhookSubscriptions: [...this.state.webhookSubscriptions.values()],
      webhookDeliveries: [...this.state.webhookDeliveries.values()],
      auditLog: [...this.state.auditLog.values()],
    };
  }

  applySnapshot(snapshot: MemoryDatabaseSnapshot): void {
    this.state = {
      org: structuredClone(snapshot.org),
      sales: new Map(snapshot.sales.map((s) => [s.id, structuredClone(s)])),
      merchants: new Map(snapshot.merchants.map((m) => [m.id, structuredClone(m)])),
      drivers: new Map(snapshot.drivers.map((d) => [d.id, structuredClone(d)])),
      dispatches: new Map(snapshot.dispatches.map((d) => [d.id, structuredClone(d)])),
      remittances: new Map(
        (snapshot.remittances ?? []).map((r) => [r.id, structuredClone(r)])
      ),
      calls: new Map((snapshot.calls ?? []).map((c) => [c.id, structuredClone(c)])),
      tickets: new Map((snapshot.tickets ?? []).map((c) => [c.id, structuredClone(c)])),
      messages: new Map((snapshot.messages ?? []).map((m) => [m.id, structuredClone(m)])),
      systemUsers: new Map(
        (snapshot.systemUsers ?? []).map((u) => [u.id, structuredClone(u)])
      ),
      portalProfiles: new Map(
        (snapshot.portalProfiles ?? []).map((p) => [p.id, structuredClone(p)])
      ),
      authByEmail: new Map(
        (snapshot.authCredentials ?? []).map((c) => [
          c.email.toLowerCase(),
          { password: c.password, profileId: c.profileId },
        ])
      ),
      zones: new Map((snapshot.zones ?? []).map((z) => [z.id, structuredClone(z)])),
      dispatchRuns: new Map(
        (snapshot.dispatchRuns ?? []).map((r) => [r.id, structuredClone(r)])
      ),
      dispatchManagerPaused: snapshot.dispatchManagerPaused ?? false,
      warehouses: new Map((snapshot.warehouses ?? []).map((w) => [w.id, structuredClone(w)])),
      warehouseRows: new Map(
        (snapshot.warehouseRows ?? []).map((r) => [r.id, structuredClone(r)])
      ),
      warehouseSections: new Map(
        (snapshot.warehouseSections ?? []).map((s) => [s.id, structuredClone(s)])
      ),
      warehouseBins: new Map((snapshot.warehouseBins ?? []).map((b) => [b.id, structuredClone(b)])),
      products: new Map((snapshot.products ?? []).map((p) => [p.id, structuredClone(p)])),
      binInventory: new Map(
        (snapshot.binInventory ?? []).map((i) => [i.id, structuredClone(i)])
      ),
      stockMovements: new Map(
        (snapshot.stockMovements ?? []).map((m) => [m.id, structuredClone(m)])
      ),
      receiveLogs: new Map((snapshot.receiveLogs ?? []).map((r) => [r.id, structuredClone(r)])),
      integrations: new Map(
        (snapshot.integrations ?? []).map((i) => [i.id, structuredClone(i)])
      ),
      webhookSubscriptions: new Map(
        (snapshot.webhookSubscriptions ?? []).map((w) => [w.id, structuredClone(w)])
      ),
      webhookDeliveries: new Map(
        (snapshot.webhookDeliveries ?? []).map((d) => [d.id, structuredClone(d)])
      ),
      auditLog: new Map((snapshot.auditLog ?? []).map((a) => [a.id, structuredClone(a)])),
      orderSeq: snapshot.orderSeq,
      lastUpdatedAt: snapshot.updatedAt,
    };
    if (this.state.portalProfiles.size === 0) {
      this.seedPortalAuthFromDemo();
    }
    this.reindexSales();
  }

  seedDemo(): void {
    this.state = this.createEmptyState();
    for (const m of DEMO_MERCHANTS) this.state.merchants.set(m.id, structuredClone(m));
    for (const d of DEMO_DRIVERS) this.state.drivers.set(d.id, structuredClone(d));
    for (const s of DEMO_SALES) this.state.sales.set(s.id, structuredClone(s));
    for (const d of DEMO_DISPATCHES) this.state.dispatches.set(d.id, structuredClone(d));
    for (const r of DEMO_REMITTANCES) this.state.remittances.set(r.id, structuredClone(r));
    for (const c of DEMO_CALLS) this.state.calls.set(c.id, structuredClone(c));
    for (const t of DEMO_TICKETS) this.state.tickets.set(t.id, structuredClone(t));
    for (const m of DEMO_MESSAGES) this.state.messages.set(m.id, structuredClone(m));
    for (const u of DEMO_SYSTEM_USERS) this.state.systemUsers.set(u.id, structuredClone(u));
    this.seedPortalAuthFromDemo();
    for (const z of DEMO_ZONES) this.state.zones.set(z.id, structuredClone(z));
    for (const r of DEMO_DISPATCH_RUNS) this.state.dispatchRuns.set(r.id, structuredClone(r));
    for (const w of DEMO_WAREHOUSES) this.state.warehouses.set(w.id, structuredClone(w));
    for (const r of DEMO_WAREHOUSE_ROWS) this.state.warehouseRows.set(r.id, structuredClone(r));
    for (const s of DEMO_WAREHOUSE_SECTIONS)
      this.state.warehouseSections.set(s.id, structuredClone(s));
    for (const b of DEMO_WAREHOUSE_BINS) this.state.warehouseBins.set(b.id, structuredClone(b));
    for (const p of DEMO_PRODUCTS) this.state.products.set(p.id, structuredClone(p));
    for (const i of DEMO_BIN_INVENTORY) this.state.binInventory.set(i.id, structuredClone(i));
    for (const m of DEMO_STOCK_MOVEMENTS) this.state.stockMovements.set(m.id, structuredClone(m));
    for (const r of DEMO_RECEIVE_LOGS) this.state.receiveLogs.set(r.id, structuredClone(r));
    for (const i of DEMO_INTEGRATIONS) this.state.integrations.set(i.id, structuredClone(i));
    for (const s of DEMO_WEBHOOK_SUBSCRIPTIONS)
      this.state.webhookSubscriptions.set(s.id, structuredClone(s));
    for (const d of DEMO_WEBHOOK_DELIVERIES)
      this.state.webhookDeliveries.set(d.id, structuredClone(d));
    this.state.lastUpdatedAt = new Date().toISOString();
    this.reindexSales();
  }

  private reindexSales(): void {
    this.saleIndex.rebuild(this.state.sales.values());
  }

  clearStorage(): void {
    sessionStorage.removeItem(this.storageKey);
    localStorage.removeItem(this.storageKey);
  }

  resetToSeed(): void {
    this.clearStorage();
    this.seedDemo();
    this.persist();
  }

  clearAll(): void {
    this.clearStorage();
    this.state = this.createEmptyState();
    this.state.lastUpdatedAt = new Date().toISOString();
  }

  importSnapshot(json: string): void {
    const snapshot = JSON.parse(json) as MemoryDatabaseSnapshot;
    if (snapshot.version !== 1) {
      throw new Error('Unsupported database snapshot version');
    }
    this.applySnapshot(snapshot);
    this.persist();
  }

  exportJson(pretty = true): string {
    return JSON.stringify(this.toSnapshot(), null, pretty ? 2 : 0);
  }

  getStats(): MemoryDbStats {
    return {
      sales: this.state.sales.size,
      merchants: this.state.merchants.size,
      drivers: this.state.drivers.size,
      dispatches: this.state.dispatches.size,
      remittances: this.state.remittances.size,
      calls: this.state.calls.size,
      messages: this.state.messages.size,
      systemUsers: this.state.systemUsers.size,
      zones: this.state.zones.size,
      dispatchRuns: this.state.dispatchRuns.size,
      warehouses: this.state.warehouses.size,
      products: this.state.products.size,
      stockMovements: this.state.stockMovements.size,
      integrations: this.state.integrations.size,
      orderSeq: this.state.orderSeq,
      backend: 'memory',
      persistMode: this.persistMode,
      lastUpdatedAt: this.state.lastUpdatedAt,
    };
  }

  getOrg(): Organization {
    return structuredClone(this.state.org);
  }

  getSales(filters?: SaleQueryFilters): Sale[] {
    const ids = this.saleIndex.queryIds(filters);
    const sales = ids
      .map((id) => this.state.sales.get(id))
      .filter((s): s is Sale => !!s)
      .map((s) => structuredClone(s));
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      return sales.filter(
        (s) =>
          s.orderNumber.toLowerCase().includes(q) ||
          s.customerName.toLowerCase().includes(q) ||
          s.customerPhone.includes(q)
      );
    }
    return sales;
  }

  getSale(id: string): Sale | undefined {
    const s = this.state.sales.get(id);
    return s ? structuredClone(s) : undefined;
  }

  getSaleByToken(token: string): Sale | undefined {
    const id = this.saleIndex.getIdByTrackingToken(token);
    if (id) {
      const s = this.state.sales.get(id);
      return s ? structuredClone(s) : undefined;
    }
    return undefined;
  }

  saveSale(sale: Sale): Sale {
    const copy = structuredClone(sale);
    const previous = this.state.sales.get(copy.id);
    this.state.sales.set(copy.id, copy);
    this.saleIndex.upsert(copy, previous);
    this.touch();
    return copy;
  }

  deleteSale(id: string): void {
    const previous = this.state.sales.get(id);
    if (previous) this.saleIndex.remove(id, previous);
    this.state.sales.delete(id);
    this.touch();
  }

  nextOrderNumber(): string {
    this.state.orderSeq += 1;
    this.touch();
    return `QBC-NAI-${String(this.state.orderSeq).padStart(6, '0')}`;
  }

  getMerchants(): Merchant[] {
    return [...this.state.merchants.values()].map((m) => structuredClone(m));
  }

  getMerchant(id: string): Merchant | undefined {
    const m = this.state.merchants.get(id);
    return m ? structuredClone(m) : undefined;
  }

  saveMerchant(merchant: Merchant): Merchant {
    const copy = structuredClone(merchant);
    this.state.merchants.set(copy.id, copy);
    this.touch();
    return copy;
  }

  getDrivers(): Driver[] {
    return [...this.state.drivers.values()].map((d) => structuredClone(d));
  }

  getDriver(id: string): Driver | undefined {
    const d = this.state.drivers.get(id);
    return d ? structuredClone(d) : undefined;
  }

  saveDriver(driver: Driver): Driver {
    const copy = structuredClone(driver);
    this.state.drivers.set(copy.id, copy);
    this.touch();
    return copy;
  }

  getDispatch(id: string): Dispatch | undefined {
    return this.state.dispatches.get(id);
  }

  getDispatches(): Dispatch[] {
    return [...this.state.dispatches.values()]
      .map((d) => structuredClone(d))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  saveDispatch(dispatch: Dispatch): Dispatch {
    const copy = structuredClone(dispatch);
    this.state.dispatches.set(copy.id, copy);
    this.touch();
    return copy;
  }

  getRemittances(): RemittanceBatch[] {
    return [...this.state.remittances.values()]
      .map((r) => structuredClone(r))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  saveRemittance(batch: RemittanceBatch): RemittanceBatch {
    const copy = structuredClone(batch);
    this.state.remittances.set(copy.id, copy);
    this.touch();
    return copy;
  }

  getCalls(): CallRecord[] {
    return [...this.state.calls.values()]
      .map((c) => structuredClone(c))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getTickets(): Ticket[] {
    return [...this.state.tickets.values()]
      .map((t) => structuredClone(t))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  saveTicket(ticket: Ticket): Ticket {
    const copy = structuredClone(ticket);
    this.state.tickets.set(copy.id, copy);
    this.touch();
    return copy;
  }

  saveCall(record: CallRecord): CallRecord {
    const copy = structuredClone(record);
    this.state.calls.set(copy.id, copy);
    this.touch();
    return copy;
  }

  getMessages(): MessageRecord[] {
    return [...this.state.messages.values()]
      .map((m) => structuredClone(m))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  saveMessage(record: MessageRecord): MessageRecord {
    const copy = structuredClone(record);
    this.state.messages.set(copy.id, copy);
    this.touch();
    return copy;
  }

  getSystemUsers(): SystemUser[] {
    return [...this.state.systemUsers.values()]
      .map((u) => structuredClone(u))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  saveSystemUser(user: SystemUser): SystemUser {
    const copy = structuredClone(user);
    this.state.systemUsers.set(copy.id, copy);
    this.touch();
    return copy;
  }

  isEmailRegistered(email: string): boolean {
    return this.state.authByEmail.has(email.trim().toLowerCase());
  }

  authenticatePortalUser(
    email: string,
    password: string,
    portal: UserProfile['portal']
  ): UserProfile | null {
    const cred = this.state.authByEmail.get(email.trim().toLowerCase());
    if (!cred || cred.password !== password) return null;
    const profile = this.state.portalProfiles.get(cred.profileId);
    if (!profile || !profile.active || profile.portal !== portal) return null;
    return structuredClone(profile);
  }

  createPortalUser(input: {
    displayName: string;
    email: string;
    password: string;
    role: UserRole;
    portal: UserProfile['portal'];
    merchantId?: string;
    driverId?: string;
    customerPhone?: string;
  }): SystemUser {
    const emailKey = input.email.trim().toLowerCase();
    if (this.state.authByEmail.has(emailKey)) {
      throw new Error('A user with this email already exists');
    }

    const profileId = `user-${crypto.randomUUID().slice(0, 8)}`;
    const customerPhone =
      input.customerPhone?.trim() ? normalizePhone(input.customerPhone.trim()) : undefined;
    const profile: UserProfile = {
      id: profileId,
      email: input.email.trim(),
      displayName: input.displayName.trim(),
      role: input.role,
      orgId: this.state.org.id,
      portal: input.portal,
      merchantId: input.merchantId,
      driverId: input.driverId,
      customerPhone,
      active: true,
    };

    const systemUser: SystemUser = {
      id: `su-${crypto.randomUUID().slice(0, 8)}`,
      email: profile.email,
      displayName: profile.displayName,
      role: profile.role,
      active: true,
      portal: profile.portal,
      merchantId: profile.merchantId,
      driverId: profile.driverId,
      customerPhone: profile.customerPhone,
    };

    this.state.portalProfiles.set(profileId, profile);
    this.state.authByEmail.set(emailKey, { password: input.password, profileId });
    this.state.systemUsers.set(systemUser.id, systemUser);
    this.touch();
    return structuredClone(systemUser);
  }

  private seedPortalAuthFromDemo(): void {
    this.state.portalProfiles.clear();
    this.state.authByEmail.clear();
    for (const profile of DEMO_USERS) {
      const copy = structuredClone(profile);
      this.state.portalProfiles.set(copy.id, copy);
      this.state.authByEmail.set(copy.email.toLowerCase(), {
        password: DEMO_PASSWORD,
        profileId: copy.id,
      });
    }
  }

  getZones(): DeliveryZone[] {
    return [...this.state.zones.values()]
      .map((z) => structuredClone(z))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  getDispatchRuns(): DispatchManagerRun[] {
    return [...this.state.dispatchRuns.values()]
      .map((r) => structuredClone(r))
      .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
  }

  saveDispatchRun(run: DispatchManagerRun): DispatchManagerRun {
    const copy = structuredClone(run);
    this.state.dispatchRuns.set(copy.id, copy);
    this.touch();
    return copy;
  }

  getDispatchManagerPaused(): boolean {
    return this.state.dispatchManagerPaused;
  }

  setDispatchManagerPaused(paused: boolean): void {
    this.state.dispatchManagerPaused = paused;
    this.touch();
  }

  getDashboardStats(): DashboardStats {
    return computeDashboardStats(this.getSales(), this.getDrivers(), this.getMerchants());
  }

  // ——— Warehouse ———
  getWarehouses(): Warehouse[] {
    return [...this.state.warehouses.values()].map((w) => structuredClone(w));
  }

  getWarehouse(id: string): Warehouse | undefined {
    const w = this.state.warehouses.get(id);
    return w ? structuredClone(w) : undefined;
  }

  getWarehouseRows(warehouseId: string): WarehouseRow[] {
    return [...this.state.warehouseRows.values()]
      .filter((r) => r.warehouseId === warehouseId)
      .map((r) => structuredClone(r))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  getWarehouseSections(rowId: string): WarehouseSection[] {
    return [...this.state.warehouseSections.values()]
      .filter((s) => s.rowId === rowId)
      .map((s) => structuredClone(s))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  getWarehouseBins(sectionId: string): WarehouseBin[] {
    return [...this.state.warehouseBins.values()]
      .filter((b) => b.sectionId === sectionId)
      .map((b) => structuredClone(b))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  getProducts(): Product[] {
    return [...this.state.products.values()]
      .map((p) => structuredClone(p))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  getProduct(id: string): Product | undefined {
    const p = this.state.products.get(id);
    return p ? structuredClone(p) : undefined;
  }

  getBinInventory(binId?: string): BinInventory[] {
    let list = [...this.state.binInventory.values()];
    if (binId) list = list.filter((i) => i.binId === binId);
    return list.map((i) => structuredClone(i));
  }

  getStockMovements(): StockMovement[] {
    return [...this.state.stockMovements.values()]
      .map((m) => structuredClone(m))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getReceiveLogs(): ReceiveLog[] {
    return [...this.state.receiveLogs.values()]
      .map((r) => structuredClone(r))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  saveStockMovement(movement: StockMovement): StockMovement {
    const copy = structuredClone(movement);
    this.state.stockMovements.set(copy.id, copy);
    this.touch();
    return copy;
  }

  saveProduct(product: Product): Product {
    const copy = structuredClone(product);
    this.state.products.set(copy.id, copy);
    this.touch();
    return copy;
  }

  deleteProduct(id: string): void {
    this.state.products.delete(id);
    this.touch();
  }

  saveBinInventory(row: BinInventory): BinInventory {
    const copy = structuredClone(row);
    this.state.binInventory.set(copy.id, copy);
    this.touch();
    return copy;
  }

  deleteBinInventory(id: string): void {
    this.state.binInventory.delete(id);
    this.touch();
  }

  saveWarehouse(warehouse: Warehouse): Warehouse {
    const copy = structuredClone(warehouse);
    this.state.warehouses.set(copy.id, copy);
    this.touch();
    return copy;
  }

  saveWarehouseRow(row: WarehouseRow): WarehouseRow {
    const copy = structuredClone(row);
    this.state.warehouseRows.set(copy.id, copy);
    this.touch();
    return copy;
  }

  saveWarehouseSection(section: WarehouseSection): WarehouseSection {
    const copy = structuredClone(section);
    this.state.warehouseSections.set(copy.id, copy);
    this.touch();
    return copy;
  }

  saveWarehouseBin(bin: WarehouseBin): WarehouseBin {
    const copy = structuredClone(bin);
    this.state.warehouseBins.set(copy.id, copy);
    this.touch();
    return copy;
  }

  deleteWarehouseBin(id: string): void {
    this.state.warehouseBins.delete(id);
    this.touch();
  }

  saveReceiveLog(log: ReceiveLog): ReceiveLog {
    const copy = structuredClone(log);
    this.state.receiveLogs.set(copy.id, copy);
    this.touch();
    return copy;
  }

  // ——— Integrations ———
  getIntegrations(type?: IntegrationConnection['type']): IntegrationConnection[] {
    let list = [...this.state.integrations.values()];
    if (type) list = list.filter((i) => i.type === type);
    return list
      .map((i) => structuredClone(i))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getIntegration(id: string): IntegrationConnection | undefined {
    const i = this.state.integrations.get(id);
    return i ? structuredClone(i) : undefined;
  }

  saveIntegration(conn: IntegrationConnection): IntegrationConnection {
    const copy = structuredClone(conn);
    this.state.integrations.set(copy.id, copy);
    this.touch();
    return copy;
  }

  getWebhookSubscriptions(): WebhookSubscription[] {
    return [...this.state.webhookSubscriptions.values()].map((s) => structuredClone(s));
  }

  getWebhookDeliveries(subscriptionId?: string): WebhookDelivery[] {
    let list = [...this.state.webhookDeliveries.values()];
    if (subscriptionId) list = list.filter((d) => d.subscriptionId === subscriptionId);
    return list
      .map((d) => structuredClone(d))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  saveWebhookSubscription(sub: WebhookSubscription): WebhookSubscription {
    const copy = structuredClone(sub);
    this.state.webhookSubscriptions.set(copy.id, copy);
    this.touch();
    return copy;
  }

  toggleWebhookSubscription(id: string, active: boolean): void {
    const sub = this.state.webhookSubscriptions.get(id);
    if (sub) {
      sub.active = active;
      this.touch();
    }
  }

  saveWebhookDelivery(delivery: WebhookDelivery): WebhookDelivery {
    const copy = structuredClone(delivery);
    this.state.webhookDeliveries.set(copy.id, copy);
    this.touch();
    return copy;
  }

  // ——— Audit log (append-only) ———
  getAuditLog(): AuditEntry[] {
    return [...this.state.auditLog.values()]
      .map((a) => structuredClone(a))
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }

  saveAuditEntry(entry: AuditEntry): AuditEntry {
    const copy = structuredClone(entry);
    this.state.auditLog.set(copy.id, copy);
    this.touch();
    return copy;
  }
}
