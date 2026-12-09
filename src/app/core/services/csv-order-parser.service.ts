import { Injectable } from '@angular/core';
import { BulkOrderRow } from '../data/bulk-order.types';
import { mapSheetStatusToSaleStatus } from '../utils/sheet-status-map';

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

/**
 * Order used when a slash date such as 03/04/2026 could be read either way.
 * Kenyan merchants use day/month. Dates with a number above 12 are never ambiguous and are
 * always read correctly regardless of this setting. Becomes a per-company setting in the SaaS phase.
 */
export const AMBIGUOUS_SLASH_DATE_ORDER: 'dmy' | 'mdy' = 'dmy';

/** Converts `a/b/yyyy` to `yyyy-mm-dd`, or undefined when it is not a real date. */
export function slashDateToIso(a: number, b: number, year: string): string | undefined {
  let day: number;
  let month: number;
  if (a > 12 && b <= 12) {
    day = a;
    month = b;
  } else if (b > 12 && a <= 12) {
    month = a;
    day = b;
  } else if (a <= 12 && b <= 12) {
    if (AMBIGUOUS_SLASH_DATE_ORDER === 'dmy') {
      day = a;
      month = b;
    } else {
      month = a;
      day = b;
    }
  } else {
    return undefined;
  }
  const y = Number(year);
  const check = new Date(Date.UTC(y, month - 1, day));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return undefined;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

@Injectable({ providedIn: 'root' })
export class CsvOrderParserService {
  parse(csvText: string): { rows: BulkOrderRow[]; errors: string[] } {
    const errors: string[] = [];
    const lines = this.splitLines(csvText.trim());
    if (!lines.length) {
      return { rows: [], errors: ['File is empty'] };
    }

    const headers = this.parseRow(lines[0]).map((h) => this.normalizeHeader(h));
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
      const cells = this.parseRow(line);
      const record: Record<string, string> = {};
      headers.forEach((h, idx) => {
        record[h] = (cells[idx] ?? '').trim();
      });

      try {
        rows.push(this.toBulkRow(record, i + 1));
      } catch (e) {
        errors.push(`Row ${i + 1}: ${(e as Error).message}`);
      }
    }

    return { rows, errors };
  }

  private normalizeHeader(raw: string): string {
    const key = raw
      .replace(/^\uFEFF/, '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return HEADER_ALIASES[key] ?? key;
  }

  private toBulkRow(record: Record<string, string>, rowNumber: number): BulkOrderRow {
    const customerName = record['customerName'] || '';
    const customerPhone = record['customerPhone'] || record['phoneAlt'] || '';
    const addressLine1 = record['addressLine1'] || '';
    const productName = record['productName'] || '';

    if (!customerName) throw new Error('customer_name is required');
    if (!customerPhone) throw new Error('phone is required');
    if (!addressLine1) throw new Error('address is required');
    if (!productName) throw new Error('product_name is required');

    const quantity = this.num(record['quantity'], 1);
    let unitPrice = this.num(record['unitPrice'], 0);
    const deliveryFee = this.num(record['deliveryFee'], 200);
    let codAmount = record['codAmount'] ? this.num(record['codAmount'], 0) : quantity * unitPrice;
    const paymentRaw = (record['paymentMethod'] || 'cod').toLowerCase();
    const paymentMethod = paymentRaw === 'prepaid' ? 'prepaid' : 'cod';
    if (paymentMethod === 'prepaid') codAmount = 0;
    // Many merchant sheets give only the COD amount and quantity, no unit price.
    if (paymentMethod === 'cod' && unitPrice === 0 && codAmount > 0) {
      unitPrice = Math.round((codAmount / Math.max(1, quantity)) * 100) / 100;
    }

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
      scheduledDate: this.parseDate(record['scheduledDate']) ?? new Date().toISOString().slice(0, 10),
      notes: record['notes'] || undefined,
      externalRef: record['externalRef'] || undefined,
      status: mapSheetStatusToSaleStatus(record['orderStatus']),
    };
  }

  /** Accepts YYYY-MM-DD, MM/DD/YYYY, DD/MM/YYYY (when day > 12), and YYYY.MM.DD HH:mm:ss */
  private parseDate(value: string | undefined): string | undefined {
    if (!value?.trim()) return undefined;
    const raw = value.trim();

    const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

    const dotted = raw.match(/^(\d{4})\.(\d{2})\.(\d{2})/);
    if (dotted) return `${dotted[1]}-${dotted[2]}-${dotted[3]}`;

    const slash = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (slash) {
      return slashDateToIso(Number(slash[1]), Number(slash[2]), slash[3]);
    }

    return undefined;
  }

  private num(value: string | undefined, fallback: number): number {
    if (!value) return fallback;
    const n = Number(String(value).replace(/,/g, ''));
    return Number.isFinite(n) ? n : fallback;
  }

  private splitLines(text: string): string[] {
    return text.split(/\r?\n/).filter((l) => l.length > 0);
  }

  /** Minimal RFC4180-style CSV row parser */
  private parseRow(line: string): string[] {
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
}
