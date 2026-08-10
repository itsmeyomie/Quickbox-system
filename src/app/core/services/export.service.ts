import { Injectable } from '@angular/core';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Dispatch, RemittanceBatch, Sale, SALE_STATUS_LABELS } from '../models';
import { BRAND } from '../brand.constants';
import { qrCodeImageUrl, trackingUrl } from '../utils/print.util';
import { saleProductsSummary } from '../utils/sale-display.util';

const WAYBILL_W_MM = 101.6;
const WAYBILL_H_MM = 152.4;
const BRAND_ORANGE: [number, number, number] = [241, 95, 34];
const BRAND_ORANGE_LIGHT: [number, number, number] = [255, 247, 237];

@Injectable({ providedIn: 'root' })
export class ExportService {
  private logoDataUrl: string | null = null;
  async downloadWaybillsPdf(sales: Sale[], fileName?: string): Promise<void> {
    if (!sales.length) return;
    const doc = new jsPDF({
      unit: 'mm',
      format: [WAYBILL_W_MM, WAYBILL_H_MM],
      orientation: 'portrait',
    });

    for (let i = 0; i < sales.length; i++) {
      if (i > 0) {
        doc.addPage([WAYBILL_W_MM, WAYBILL_H_MM], 'portrait');
      }
      await this.drawWaybillPage(doc, sales[i]);
    }

    doc.save(fileName ?? `quickbox-waybills-${this.timestamp()}.pdf`);
  }

  downloadDispatchPdf(dispatch: Dispatch, sales: Sale[], fileName?: string): void {
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const totalCod = sales.reduce((s, o) => s + o.codAmount, 0);

    doc.setFillColor(...BRAND_ORANGE);
    doc.rect(0, 0, pageWidth, 14, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.text('QuickBox Courier — Dispatch manifest', 14, 9);

    doc.setTextColor(30, 30, 30);
    doc.setFontSize(11);
    let y = 22;
    doc.setFont('helvetica', 'bold');
    doc.text(dispatch.name, 14, y);
    doc.setFont('helvetica', 'normal');
    y += 7;
    doc.setFontSize(9);
    doc.text(`Date: ${dispatch.date}  |  Driver: ${dispatch.driverName ?? 'Unassigned'}  |  Zone: ${dispatch.zone ?? 'All'}`, 14, y);
    y += 5;
    doc.text(`Status: ${dispatch.status}  |  Orders: ${sales.length}  |  Total COD: KES ${totalCod.toLocaleString()}`, 14, y);
    y += 8;

    autoTable(doc, {
      startY: y,
      head: [['#', 'Order', 'Customer', 'Phone', 'Product', 'Zone', 'Address', 'COD (KES)', 'Status']],
      body: sales.map((s, idx) => [
        String(idx + 1),
        s.orderNumber,
        s.customerName,
        s.customerPhone,
        saleProductsSummary(s.lineItems),
        s.zone ?? '—',
        `${s.deliveryAddress.line1}, ${s.deliveryAddress.city}`,
        s.codAmount.toLocaleString(),
        SALE_STATUS_LABELS[s.status],
      ]),
      foot: [['', '', '', '', '', '', 'TOTAL', totalCod.toLocaleString(), `${sales.length} orders`]],
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: BRAND_ORANGE, textColor: 255 },
      footStyles: { fillColor: BRAND_ORANGE_LIGHT, textColor: 30, fontStyle: 'bold' },
      margin: { left: 14, right: 14 },
    });

    const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 40;
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 120);
    doc.text(`Printed ${new Date().toLocaleString()} · QuickBox Courier`, 14, finalY + 10);

    const safeName = dispatch.name.replace(/[^\w\-]+/g, '_').slice(0, 40);
    doc.save(fileName ?? `dispatch-${safeName}-${dispatch.date}.pdf`);
  }

  downloadZoneCountsPdf(sales: Sale[], title: string, fileName?: string): void {
    const byZone = new Map<string, { count: number; cod: number }>();
    for (const s of sales) {
      const zone = s.zone?.trim() || 'Unzoned';
      const row = byZone.get(zone) ?? { count: 0, cod: 0 };
      row.count++;
      row.cod += s.codAmount;
      byZone.set(zone, row);
    }
    const zones = [...byZone.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    const totalOrders = sales.length;
    const totalCod = sales.reduce((sum, s) => sum + s.codAmount, 0);

    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    doc.setFillColor(...BRAND_ORANGE);
    doc.rect(0, 0, 210, 14, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.text('QuickBox Courier — Zone counts', 14, 9);

    doc.setTextColor(30, 30, 30);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(title, 14, 24);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(
      `Generated ${new Date().toLocaleString()} · ${totalOrders} orders · Total COD KES ${totalCod.toLocaleString()}`,
      14,
      30
    );

    autoTable(doc, {
      startY: 36,
      head: [['Zone', 'Orders', 'COD (KES)']],
      body: zones.map(([zone, row]) => [zone, String(row.count), row.cod.toLocaleString()]),
      foot: [['TOTAL', String(totalOrders), totalCod.toLocaleString()]],
      styles: { fontSize: 10, cellPadding: 3 },
      headStyles: { fillColor: BRAND_ORANGE, textColor: 255 },
      footStyles: { fillColor: BRAND_ORANGE_LIGHT, textColor: 30, fontStyle: 'bold' },
      margin: { left: 14, right: 14 },
    });

    doc.save(fileName ?? `zone-counts-${this.timestamp()}.pdf`);
  }

  downloadDispatchExcel(dispatch: Dispatch, sales: Sale[], fileName?: string): void {
    const totalCod = sales.reduce((s, o) => s + o.codAmount, 0);
    const meta = [
      ['QuickBox Courier — Dispatch manifest'],
      ['Dispatch name', dispatch.name],
      ['Date', dispatch.date],
      ['Driver', dispatch.driverName ?? ''],
      ['Zone', dispatch.zone ?? ''],
      ['Status', dispatch.status],
      ['Order count', sales.length],
      ['Total COD (KES)', totalCod],
      [],
    ];

    const headers = [
      '#',
      'Order number',
      'Customer',
      'Phone',
      'Address',
      'City',
      'Zone',
      'Merchant',
      'COD',
      'Delivery fee',
      'Payment',
      'Status',
      'Scheduled',
      'Items',
      'Notes',
      'External ref',
    ];

    const rows = sales.map((s, i) => [
      i + 1,
      s.orderNumber,
      s.customerName,
      s.customerPhone,
      s.deliveryAddress.line1,
      s.deliveryAddress.city,
      s.zone ?? '',
      s.merchantName ?? '',
      s.codAmount,
      s.deliveryFee,
      s.paymentMethod,
      SALE_STATUS_LABELS[s.status],
      s.scheduledDate ?? '',
      s.lineItems.map((li) => `${li.name} x${li.quantity}`).join('; '),
      s.notes ?? '',
      s.externalRef ?? '',
    ]);

    const ws = XLSX.utils.aoa_to_sheet([...meta, headers, ...rows]);
    ws['!cols'] = headers.map((h) => ({ wch: Math.max(h.length, 12) }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Dispatch');
    const safeName = dispatch.name.replace(/[^\w\-]+/g, '_').slice(0, 28);
    XLSX.writeFile(wb, fileName ?? `dispatch-${safeName}-${dispatch.date}.xlsx`);
  }

  downloadOrdersExportExcel(sales: Sale[], fileName?: string): void {
    if (!sales.length) return;
    const headers = [
      'Order number',
      'Status',
      'Customer',
      'Phone',
      'Merchant',
      'Zone',
      'COD',
      'Delivery fee',
      'Scheduled',
      'Created',
    ];
    const rows = sales.map((s) => [
      s.orderNumber,
      SALE_STATUS_LABELS[s.status],
      s.customerName,
      s.customerPhone,
      s.merchantName ?? '',
      s.zone ?? '',
      s.codAmount,
      s.deliveryFee,
      s.scheduledDate ?? '',
      s.createdAt,
    ]);
    const ws = XLSX.utils.aoa_to_sheet([['QuickBox — Orders export'], [], headers, ...rows]);
    ws['!cols'] = headers.map((h) => ({ wch: Math.max(h.length, 14) }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Orders');
    XLSX.writeFile(wb, fileName ?? `orders-export-${this.timestamp()}.xlsx`);
  }

  downloadRemittancesExcel(batches: RemittanceBatch[], fileName?: string): void {
    if (!batches.length) return;
    const headers = [
      'Merchant',
      'Period start',
      'Period end',
      'Orders',
      'Gross COD',
      'Delivery fees',
      'COD fees',
      'Net payable',
      'Status',
      'Created',
    ];
    const rows = batches.map((b) => [
      b.merchantName ?? b.merchantId,
      b.periodStart,
      b.periodEnd,
      b.orderCount,
      b.grossCod,
      b.deliveryFees,
      b.codFees,
      b.netPayable,
      b.status,
      b.createdAt,
    ]);
    const ws = XLSX.utils.aoa_to_sheet([['QuickBox — Remittance batches'], [], headers, ...rows]);
    ws['!cols'] = headers.map((h) => ({ wch: Math.max(h.length, 12) }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Remittances');
    XLSX.writeFile(wb, fileName ?? `remittances-${this.timestamp()}.xlsx`);
  }

  private async drawWaybillPage(doc: jsPDF, sale: Sale): Promise<void> {
    const m = 5;
    const headerH = 16;
    doc.setDrawColor(...BRAND_ORANGE);
    doc.setLineWidth(0.6);
    doc.rect(m, m, WAYBILL_W_MM - m * 2, WAYBILL_H_MM - m * 2);

    let brandTextX = m + 2;
    try {
      const logoData = await this.getLogoDataUrl();
      const logoW = 14;
      const logoH = 12;
      doc.addImage(logoData, 'PNG', m + 2, m + 2, logoW, logoH);
      brandTextX = m + 2 + logoW + 2;
    } catch {
      doc.setFillColor(...BRAND_ORANGE);
      doc.rect(m + 2, m + 2, 10, 10, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('QB', m + 7, m + 8.5, { align: 'center' });
      brandTextX = m + 14;
    }

    doc.setTextColor(...BRAND_ORANGE);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text(BRAND.nameFull, brandTextX, m + 6);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(65, 80, 148);
    doc.text(BRAND.tagline, brandTextX, m + 10);

    doc.setTextColor(20, 20, 20);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(sale.orderNumber, WAYBILL_W_MM - m, m + 7, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(sale.orderNumber, WAYBILL_W_MM / 2, m + headerH, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 100, 100);
    const bodyTop = m + headerH + 4;
    doc.text('DELIVER TO', m + 2, bodyTop);

    doc.setTextColor(20, 20, 20);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(sale.customerName, m + 2, bodyTop + 6, { maxWidth: 58 });

    doc.setFontSize(10);
    doc.text(sale.customerPhone, m + 2, bodyTop + 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const addr = `${sale.deliveryAddress.line1}, ${sale.deliveryAddress.city}${sale.zone ? ' · ' + sale.zone : ''}`;
    doc.text(addr, m + 2, bodyTop + 18, { maxWidth: 58 });

    try {
      const qrData = await this.loadImageDataUrl(qrCodeImageUrl(trackingUrl(sale.trackingToken), 120));
      doc.addImage(qrData, 'PNG', WAYBILL_W_MM - m - 28, bodyTop - 2, 26, 26);
      doc.setFontSize(6);
      doc.setTextColor(100, 100, 100);
      doc.text('Scan to track', WAYBILL_W_MM - m - 15, bodyTop + 26, { align: 'center' });
    } catch {
      doc.setFontSize(7);
      doc.text('Track: ' + trackingUrl(sale.trackingToken), m + 2, bodyTop + 26, { maxWidth: 90 });
    }

    const detailsY = bodyTop + 32;
    doc.setFontSize(7);
    doc.setTextColor(100, 100, 100);
    doc.text('Merchant', m + 2, detailsY);
    doc.text('Scheduled', m + 35, detailsY);
    doc.text('Payment', m + 68, detailsY);
    doc.setTextColor(20, 20, 20);
    doc.text(sale.merchantName ?? '—', m + 2, detailsY + 4, { maxWidth: 30 });
    doc.text(sale.scheduledDate ?? '—', m + 35, detailsY + 4);
    doc.text(sale.paymentMethod.toUpperCase(), m + 68, detailsY + 4);

    doc.setFillColor(...BRAND_ORANGE_LIGHT);
    doc.rect(m + 2, detailsY + 8, WAYBILL_W_MM - (m + 2) * 2, 12, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...BRAND_ORANGE);
    doc.setFontSize(8);
    doc.text('COD COLLECT', m + 4, detailsY + 14);
    doc.setFontSize(14);
    doc.text(`KES ${sale.codAmount.toLocaleString()}`, WAYBILL_W_MM - m - 4, detailsY + 16, {
      align: 'right',
    });

    const payY = detailsY + 22;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.rect(m + 2, payY - 2, WAYBILL_W_MM - (m + 2) * 2, 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(100, 100, 100);
    doc.text('PAYMENT DETAILS', m + 4, payY + 2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(20, 20, 20);
    doc.text('Paybill', m + 4, payY + 6);
    doc.setFont('helvetica', 'bold');
    doc.text(BRAND.mpesaPaybill, m + 22, payY + 6);
    doc.setFont('helvetica', 'normal');
    doc.text('Account', m + 4, payY + 10);
    doc.setFont('helvetica', 'bold');
    doc.text(BRAND.mpesaAccount, m + 22, payY + 10);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(20, 20, 20);
    doc.setFontSize(7);
    const items = sale.lineItems.map((i) => `${i.name} ×${i.quantity}`).join(', ');
    doc.text(`Items: ${items}`, m + 2, payY + 16, { maxWidth: WAYBILL_W_MM - m * 2 - 4 });
    if (sale.notes) {
      doc.text(`Notes: ${sale.notes}`, m + 2, payY + 22, { maxWidth: WAYBILL_W_MM - m * 2 - 4 });
    }

    doc.setFontSize(5.5);
    doc.setTextColor(130, 130, 130);
    doc.text(trackingUrl(sale.trackingToken), m + 2, WAYBILL_H_MM - m - 3, { maxWidth: WAYBILL_W_MM - m * 2 - 4 });
  }

  private async getLogoDataUrl(): Promise<string> {
    if (this.logoDataUrl) return this.logoDataUrl;
    const path = BRAND.logoIconUrl.startsWith('/') ? BRAND.logoIconUrl : `/${BRAND.logoIconUrl}`;
    const url =
      typeof window !== 'undefined' && window.location?.origin
        ? `${window.location.origin}${path}`
        : path;
    this.logoDataUrl = await this.loadImageDataUrl(url);
    return this.logoDataUrl;
  }

  private async loadImageDataUrl(url: string): Promise<string> {
    const res = await fetch(url);
    if (!res.ok) throw new Error('QR load failed');
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('QR read failed'));
      reader.readAsDataURL(blob);
    });
  }

  private timestamp(): string {
    return new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  }
}
