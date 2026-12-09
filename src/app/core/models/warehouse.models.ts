export interface Warehouse {
  id: string;
  orgId: string;
  name: string;
  code: string;
  address?: string;
  active: boolean;
  createdAt: string;
}

export interface WarehouseRow {
  id: string;
  warehouseId: string;
  name: string;
  sortOrder: number;
}

export interface WarehouseSection {
  id: string;
  rowId: string;
  name: string;
  sortOrder: number;
}

export interface WarehouseBin {
  id: string;
  sectionId: string;
  code: string;
  sortOrder: number;
}

export interface Product {
  id: string;
  orgId: string;
  merchantId?: string;
  merchantName?: string;
  sku: string;
  name: string;
  /** Unit selling price for web shop / catalog (optional). */
  unitPrice?: number;
  /** Alert when total stock falls to this number or below. */
  reorderLevel?: number;
  active: boolean;
  createdAt: string;
}

export interface BinInventory {
  id: string;
  binId: string;
  productId: string;
  quantity: number;
  reserved: number;
}

export type StockMovementType = 'in' | 'out' | 'adjust' | 'transfer';

/** Stock set aside for one order, remembered so it can be released, deducted or put back exactly. */
export interface StockAllocation {
  productId: string;
  binId: string;
  quantity: number;
}

export type SaleStockState = 'none' | 'reserved' | 'deducted' | 'returned';

export interface StockMovement {
  id: string;
  productId: string;
  productName?: string;
  binId?: string;
  binCode?: string;
  type: StockMovementType;
  quantity: number;
  reference?: string;
  note?: string;
  createdAt: string;
  createdBy: string;
}

export interface ReceiveLogLine {
  productId: string;
  productName: string;
  quantity: number;
  /** Bin the goods were shelved in. */
  binId?: string;
}

export interface ReceiveLog {
  id: string;
  warehouseId: string;
  warehouseName?: string;
  merchantId?: string;
  reference: string;
  status: 'draft' | 'completed';
  lineItems: ReceiveLogLine[];
  createdAt: string;
}

/** One bin-level stock line (for admin “all products × quantity” views). */
export interface ProductWarehouseStockLine {
  productId: string;
  sku: string;
  productName: string;
  merchantName?: string;
  warehouseId: string;
  warehouseName: string;
  binCode: string;
  quantity: number;
  reserved: number;
}
