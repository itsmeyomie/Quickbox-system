import { mapSheetStatusToSaleStatus } from './sheet-status-map';
import { BulkOrderRow } from './types';

/** Mirrors src/app/core/services/csv-order-parser.service.ts */
const HEADER_ALIASES: Record<string, string> = {
  customer_name: 'customerName',
  customername: 'customerName',
  client_name: 'customerName',
  name: 'customerName',
  customer: 'customerName',
  phone: 'customerPhone',
  phone_no: 'customerPhone',
  phone_no_1: 'customerPhone',
  phone_no_2: 'phoneAlt',
  customer_phone: 'customerPhone',
  mobile: 'customerPhone',
  address: 'addressLine1',
  address_line1: 'addressLine1',
  delivery_address: 'addressLine1',
  city: 'city',
  zone: 'zone',
  area: 'zone',
  product: 'productName',
  product_name: 'productName',
  item: 'productName',
  quantity: 'quantity',
  qty: 'quantity',
  unit_price: 'unitPrice',
  price: 'unitPrice',
  unitprice: 'unitPrice',
  cod: 'codAmount',
  cod_amount: 'codAmount',
  delivery_fee: 'deliveryFee',
  shipping_fee: 'deliveryFee',
  payment_method: 'paymentMethod',
  payment: 'paymentMethod',
  scheduled_date: 'scheduledDate',
  delivery_date: 'scheduledDate',
  date: 'scheduledDate',
  notes: 'notes',
  note: 'notes',
  special_instructions: 'notes',
  external_ref: 'externalRef',
  reference: 'externalRef',
  order_ref: 'externalRef',
  order_id: 'externalRef',
  merchant_reference: 'externalRef',
  status: 'orderStatus',
  order_status: 'orderStatus',
};

const MAX_ROWS = 500;

export function parseBulkCsv(csvText: string): { rows: BulkOrderRow[]; errors: string[] } {
  const errors: string[] = [];
  const lines = splitLines(csvText.trim());
  if (!lines.length) {
    return { rows: [], errors: ['File is empty'] };
  }

  const headers = parseRow(lines[0]).map((h) => normalizeHeader(h));
  const missing = ['customerName', 'customerPhone', 'addressLine1', 'productName'].filter(
    (f) => !headers.includes(f)
  );
  if (missing.length) {
    errors.push(`Missing required columns: ${missing.join(', ')}`);
    return { rows: [], errors };
  }

  const rows: BulkOrderRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cells = parseRow(line);
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = (cells[idx] ?? '').trim();
    });

    try {
      rows.push(toBulkRow(record, i + 1));
    } catch (e) {
      errors.push(`Row ${i + 1}: ${(e as Error).message}`);
    }
  }

  if (rows.length > MAX_ROWS) {
    return {
      rows: [],
      errors: [`Too many rows (${rows.length}). Maximum is ${MAX_ROWS} per import.`],
    };
  }

  return { rows, errors };
}

function normalizeHeader(raw: string): string {
  const key = raw
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return HEADER_ALIASES[key] ?? key;
}

function toBulkRow(record: Record<string, string>, rowNumber: number): BulkOrderRow {
  const customerName = record['customerName'] || '';
  const customerPhone = record['customerPhone'] || record['phoneAlt'] || '';
  const addressLine1 = record['addressLine1'] || '';
  const productName = record['productName'] || '';

  if (!customerName) throw new Error('customer_name is required');
  if (!customerPhone) throw new Error('phone is required');
  if (!addressLine1) throw new Error('address is required');
  if (!productName) throw new Error('product_name is required');

  const quantity = num(record['quantity'], 1);
  const unitPrice = num(record['unitPrice'], 0);
  const deliveryFee = num(record['deliveryFee'], 200);
  let codAmount = record['codAmount'] ? num(record['codAmount'], 0) : quantity * unitPrice;
  const paymentRaw = (record['paymentMethod'] || 'cod').toLowerCase();
  const paymentMethod = paymentRaw === 'prepaid' ? 'prepaid' : 'cod';
  if (paymentMethod === 'prepaid') codAmount = 0;

  return {
    rowNumber,
    customerName,
    customerPhone,
    addressLine1,
    city: record['city'] || 'Nairobi',
    zone: record['zone'] || undefined,
    productName,
    quantity: Math.max(1, quantity),
    unitPrice,
    codAmount,
    deliveryFee,
    paymentMethod,
    scheduledDate: parseDate(record['scheduledDate']) ?? new Date().toISOString().slice(0, 10),
    notes: record['notes'] || undefined,
    externalRef: record['externalRef'] || undefined,
    status: mapSheetStatusToSaleStatus(record['orderStatus']),
  };
}

function parseDate(value: string | undefined): string | undefined {
  if (!value?.trim()) return undefined;
  const raw = value.trim();

  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const dotted = raw.match(/^(\d{4})\.(\d{2})\.(\d{2})/);
  if (dotted) return `${dotted[1]}-${dotted[2]}-${dotted[3]}`;

  const slash = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (slash) {
    const month = String(Number(slash[1])).padStart(2, '0');
    const day = String(Number(slash[2])).padStart(2, '0');
    return `${slash[3]}-${month}-${day}`;
  }

  return undefined;
}

function num(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const n = Number(String(value).replace(/,/g, ''));
  return Number.isFinite(n) ? n : fallback;
}

function splitLines(text: string): string[] {
  return text.split(/\r?\n/).filter((l) => l.length > 0);
}

function parseRow(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (c === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += c;
    }
  }
  out.push(cur);
  return out;
}
