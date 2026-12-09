import { DEMO_ORG_ID } from './demo-data';
import {
  BinInventory,
  Product,
  ReceiveLog,
  StockMovement,
  Warehouse,
  WarehouseBin,
  WarehouseRow,
  WarehouseSection,
} from '../models';

export const DEMO_WAREHOUSES: Warehouse[] = [
  {
    id: 'wh-001',
    orgId: DEMO_ORG_ID,
    name: 'Nairobi Main DC',
    code: 'NAI-DC',
    address: 'Industrial Area, Nairobi',
    active: true,
    createdAt: '2026-01-10T08:00:00Z',
  },
];

export const DEMO_WAREHOUSE_ROWS: WarehouseRow[] = [
  { id: 'row-a', warehouseId: 'wh-001', name: 'Row A', sortOrder: 1 },
  { id: 'row-b', warehouseId: 'wh-001', name: 'Row B', sortOrder: 2 },
];

export const DEMO_WAREHOUSE_SECTIONS: WarehouseSection[] = [
  { id: 'sec-a1', rowId: 'row-a', name: 'Section 1', sortOrder: 1 },
  { id: 'sec-a2', rowId: 'row-a', name: 'Section 2', sortOrder: 2 },
  { id: 'sec-b1', rowId: 'row-b', name: 'Section 1', sortOrder: 1 },
];

export const DEMO_WAREHOUSE_BINS: WarehouseBin[] = [
  { id: 'bin-a1-01', sectionId: 'sec-a1', code: 'A1-01', sortOrder: 1 },
  { id: 'bin-a1-02', sectionId: 'sec-a1', code: 'A1-02', sortOrder: 2 },
  { id: 'bin-a2-01', sectionId: 'sec-a2', code: 'A2-01', sortOrder: 1 },
  { id: 'bin-b1-01', sectionId: 'sec-b1', code: 'B1-01', sortOrder: 1 },
];

export const DEMO_PRODUCTS: Product[] = [
  {
    id: 'prod-001',
    orgId: DEMO_ORG_ID,
    merchantId: 'merchant-001',
    merchantName: 'Glow Beauty Kenya',
    sku: 'GB-BRACELET',
    name: 'Copper Bracelet',
    unitPrice: 2500,
    reorderLevel: 20,
    active: true,
    createdAt: '2026-02-01T10:00:00Z',
  },
  {
    id: 'prod-002',
    orgId: DEMO_ORG_ID,
    merchantId: 'merchant-001',
    merchantName: 'Glow Beauty Kenya',
    sku: 'GB-RING',
    name: 'Owl Ring',
    unitPrice: 1800,
    reorderLevel: 10,
    active: true,
    createdAt: '2026-02-01T10:00:00Z',
  },
  {
    id: 'prod-003',
    orgId: DEMO_ORG_ID,
    merchantId: 'merchant-002',
    merchantName: 'TechHub Store',
    sku: 'TH-METER',
    name: 'Digital Angle Meter',
    unitPrice: 4200,
    reorderLevel: 5,
    active: true,
    createdAt: '2026-03-01T10:00:00Z',
  },
  {
    id: 'prod-004',
    orgId: DEMO_ORG_ID,
    merchantId: 'merchant-002',
    merchantName: 'TechHub Store',
    sku: 'TH-CABLE',
    name: 'USB-C Charging Cable',
    unitPrice: 900,
    reorderLevel: 15,
    active: true,
    createdAt: '2026-03-05T10:00:00Z',
  },
];

export const DEMO_BIN_INVENTORY: BinInventory[] = [
  { id: 'inv-1', binId: 'bin-a1-01', productId: 'prod-001', quantity: 120, reserved: 0 },
  { id: 'inv-2', binId: 'bin-a1-02', productId: 'prod-002', quantity: 8, reserved: 0 },
  { id: 'inv-3', binId: 'bin-b1-01', productId: 'prod-003', quantity: 30, reserved: 0 },
  // Out of stock on purpose, so the empty-shelf alert and the shop's "sold out" state show up in the demo.
  { id: 'inv-4', binId: 'bin-a2-01', productId: 'prod-004', quantity: 0, reserved: 0 },
];

export const DEMO_STOCK_MOVEMENTS: StockMovement[] = [
  {
    id: 'mov-001',
    productId: 'prod-001',
    productName: 'Copper Bracelet',
    binId: 'bin-a1-01',
    binCode: 'A1-01',
    type: 'in',
    quantity: 50,
    reference: 'RCV-2026-001',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    createdBy: 'warehouse',
  },
  {
    id: 'mov-002',
    productId: 'prod-001',
    productName: 'Copper Bracelet',
    binId: 'bin-a1-01',
    binCode: 'A1-01',
    type: 'out',
    quantity: 12,
    reference: 'QBC-NAI-000101',
    note: 'Picked for order',
    createdAt: new Date(Date.now() - 3600000).toISOString(),
    createdBy: 'system',
  },
];

export const DEMO_RECEIVE_LOGS: ReceiveLog[] = [
  {
    id: 'rcv-001',
    warehouseId: 'wh-001',
    warehouseName: 'Nairobi Main DC',
    merchantId: 'merchant-001',
    reference: 'PO-GLOW-4421',
    status: 'completed',
    lineItems: [
      { productId: 'prod-001', productName: 'Copper Bracelet', quantity: 50 },
      { productId: 'prod-002', productName: 'Owl Ring', quantity: 20 },
    ],
    createdAt: new Date(Date.now() - 172800000).toISOString(),
  },
];
