import { Injectable } from '@angular/core';
import { MemoryDbService } from './memory-db.service';
import { IMemoryDataStore } from './data-store.interface';
import { MemoryDatabaseSnapshot, MemoryDbStats } from './memory-db.schema';

@Injectable({ providedIn: 'root' })
export class MemoryDataStoreService implements IMemoryDataStore {
  constructor(private readonly db: MemoryDbService) {}

  getOrg() {
    return this.db.getOrg();
  }
  getSales() {
    return this.db.getSales();
  }
  getSale(id: string) {
    return this.db.getSale(id);
  }
  getSaleByToken(token: string) {
    return this.db.getSaleByToken(token);
  }
  saveSale(sale: Parameters<MemoryDbService['saveSale']>[0]) {
    return this.db.saveSale(sale);
  }
  deleteSale(id: string) {
    return this.db.deleteSale(id);
  }
  nextOrderNumber() {
    return this.db.nextOrderNumber();
  }
  getMerchants() {
    return this.db.getMerchants();
  }
  getMerchant(id: string) {
    return this.db.getMerchant(id);
  }
  saveMerchant(merchant: Parameters<MemoryDbService['saveMerchant']>[0]) {
    return this.db.saveMerchant(merchant);
  }
  getDrivers() {
    return this.db.getDrivers();
  }
  getDriver(id: string) {
    return this.db.getDriver(id);
  }
  saveDriver(driver: Parameters<MemoryDbService['saveDriver']>[0]) {
    return this.db.saveDriver(driver);
  }
  getDispatch(id: string) {
    return this.db.getDispatch(id);
  }
  getDispatches() {
    return this.db.getDispatches();
  }
  saveDispatch(dispatch: Parameters<MemoryDbService['saveDispatch']>[0]) {
    return this.db.saveDispatch(dispatch);
  }
  getRemittances() {
    return this.db.getRemittances();
  }
  saveRemittance(batch: Parameters<MemoryDbService['saveRemittance']>[0]) {
    return this.db.saveRemittance(batch);
  }
  getCalls() {
    return this.db.getCalls();
  }
  saveCall(record: Parameters<MemoryDbService['saveCall']>[0]) {
    return this.db.saveCall(record);
  }
  getTickets() {
    return this.db.getTickets();
  }
  saveTicket(ticket: Parameters<MemoryDbService['saveTicket']>[0]) {
    return this.db.saveTicket(ticket);
  }
  saveProduct(arg: Parameters<MemoryDbService['saveProduct']>[0]) {
    return this.db.saveProduct(arg);
  }
  saveBinInventory(arg: Parameters<MemoryDbService['saveBinInventory']>[0]) {
    return this.db.saveBinInventory(arg);
  }
  saveWarehouse(arg: Parameters<MemoryDbService['saveWarehouse']>[0]) {
    return this.db.saveWarehouse(arg);
  }
  saveWarehouseRow(arg: Parameters<MemoryDbService['saveWarehouseRow']>[0]) {
    return this.db.saveWarehouseRow(arg);
  }
  saveWarehouseSection(arg: Parameters<MemoryDbService['saveWarehouseSection']>[0]) {
    return this.db.saveWarehouseSection(arg);
  }
  saveWarehouseBin(arg: Parameters<MemoryDbService['saveWarehouseBin']>[0]) {
    return this.db.saveWarehouseBin(arg);
  }
  deleteProduct(id: string) {
    this.db.deleteProduct(id);
  }
  deleteBinInventory(id: string) {
    this.db.deleteBinInventory(id);
  }
  deleteWarehouseBin(id: string) {
    this.db.deleteWarehouseBin(id);
  }
  getMessages() {
    return this.db.getMessages();
  }
  saveMessage(record: Parameters<MemoryDbService['saveMessage']>[0]) {
    return this.db.saveMessage(record);
  }
  getSystemUsers() {
    return this.db.getSystemUsers();
  }
  saveSystemUser(user: Parameters<MemoryDbService['saveSystemUser']>[0]) {
    return this.db.saveSystemUser(user);
  }
  getZones() {
    return this.db.getZones();
  }
  getDispatchRuns() {
    return this.db.getDispatchRuns();
  }
  saveDispatchRun(run: Parameters<MemoryDbService['saveDispatchRun']>[0]) {
    return this.db.saveDispatchRun(run);
  }
  getDispatchManagerPaused() {
    return this.db.getDispatchManagerPaused();
  }
  setDispatchManagerPaused(paused: boolean) {
    this.db.setDispatchManagerPaused(paused);
  }
  getDashboardStats() {
    return this.db.getDashboardStats();
  }
  getWarehouses() {
    return this.db.getWarehouses();
  }
  getWarehouse(id: string) {
    return this.db.getWarehouse(id);
  }
  getWarehouseRows(warehouseId: string) {
    return this.db.getWarehouseRows(warehouseId);
  }
  getWarehouseSections(rowId: string) {
    return this.db.getWarehouseSections(rowId);
  }
  getWarehouseBins(sectionId: string) {
    return this.db.getWarehouseBins(sectionId);
  }
  getProducts() {
    return this.db.getProducts();
  }
  getProduct(id: string) {
    return this.db.getProduct(id);
  }
  getBinInventory(binId?: string) {
    return this.db.getBinInventory(binId);
  }
  getStockMovements() {
    return this.db.getStockMovements();
  }
  getReceiveLogs() {
    return this.db.getReceiveLogs();
  }
  saveStockMovement(m: Parameters<MemoryDbService['saveStockMovement']>[0]) {
    return this.db.saveStockMovement(m);
  }
  saveReceiveLog(l: Parameters<MemoryDbService['saveReceiveLog']>[0]) {
    return this.db.saveReceiveLog(l);
  }
  getIntegrations(type?: Parameters<MemoryDbService['getIntegrations']>[0]) {
    return this.db.getIntegrations(type);
  }
  getIntegration(id: string) {
    return this.db.getIntegration(id);
  }
  saveIntegration(c: Parameters<MemoryDbService['saveIntegration']>[0]) {
    return this.db.saveIntegration(c);
  }
  getWebhookSubscriptions() {
    return this.db.getWebhookSubscriptions();
  }
  getWebhookDeliveries(subscriptionId?: string) {
    return this.db.getWebhookDeliveries(subscriptionId);
  }
  saveWebhookSubscription(s: Parameters<MemoryDbService['saveWebhookSubscription']>[0]) {
    return this.db.saveWebhookSubscription(s);
  }
  toggleWebhookSubscription(id: string, active: boolean) {
    this.db.toggleWebhookSubscription(id, active);
  }
  saveWebhookDelivery(d: Parameters<MemoryDbService['saveWebhookDelivery']>[0]) {
    return this.db.saveWebhookDelivery(d);
  }
  getAuditLog() {
    return this.db.getAuditLog();
  }
  saveAuditEntry(entry: Parameters<MemoryDbService['saveAuditEntry']>[0]) {
    return this.db.saveAuditEntry(entry);
  }

  resetDemo(): void {
    this.db.resetToSeed();
    if (typeof location !== 'undefined') {
      location.reload();
    }
  }

  getMemoryStats(): MemoryDbStats {
    return this.db.getStats();
  }

  exportSnapshot(): MemoryDatabaseSnapshot {
    return this.db.toSnapshot();
  }

  exportJson(): string {
    return this.db.exportJson();
  }

  importJson(json: string): void {
    this.db.importSnapshot(json);
  }

  clearAll(): void {
    this.db.clearAll();
  }

  reseed(): void {
    this.db.resetToSeed();
    if (typeof location !== 'undefined') {
      location.reload();
    }
  }
}
