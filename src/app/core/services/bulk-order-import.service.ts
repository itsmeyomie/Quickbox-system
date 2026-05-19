import { Injectable } from '@angular/core';

import { BulkImportResult, BulkOrderRow } from '../data/bulk-order.types';

import { MerchantSheetIntegration, Sale } from '../models';

import { BulkApiService } from './bulk-api.service';

import { CsvOrderParserService } from './csv-order-parser.service';

import { DataService } from './data.service';

import { GoogleSheetsService } from './google-sheets.service';



@Injectable({ providedIn: 'root' })

export class BulkOrderImportService {

  constructor(

    private readonly csv: CsvOrderParserService,

    private readonly sheets: GoogleSheetsService,

    private readonly data: DataService,

    private readonly bulkApi: BulkApiService

  ) {}



  parseCsv(csvText: string) {

    return this.csv.parse(csvText);

  }



  importRows(

    merchantId: string,

    rows: BulkOrderRow[],

    source: 'csv' | 'google_sheet'

  ): BulkImportResult {

    return this.importRowsLocal(merchantId, rows, source);

  }



  async importRowsAsync(

    merchantId: string,

    rows: BulkOrderRow[],

    source: 'csv' | 'google_sheet',

    webhookSecret?: string

  ): Promise<BulkImportResult> {

    if (this.bulkApi.enabled && webhookSecret) {

      return this.bulkApi.importRows(merchantId, rows, webhookSecret);

    }

    return this.importRowsLocal(merchantId, rows, source);

  }



  async importCsvAsync(

    merchantId: string,

    csvText: string,

    source: 'csv' | 'google_sheet',

    webhookSecret?: string

  ): Promise<BulkImportResult> {

    if (this.bulkApi.enabled && webhookSecret) {

      return this.bulkApi.importCsv(merchantId, csvText, webhookSecret);

    }

    const { rows, errors } = this.csv.parse(csvText);

    if (errors.length && !rows.length) {

      throw new Error(errors.join('; '));

    }

    return this.importRowsLocal(merchantId, rows, source);

  }



  async syncFromGoogleSheet(

    merchantId: string,

    config: MerchantSheetIntegration

  ): Promise<BulkImportResult> {

    const secret = config.webhookSecret?.trim();

    if (this.bulkApi.enabled && secret) {

      const result = await this.bulkApi.syncSheet(merchantId, secret);

      this.data.saveMerchantSheetIntegration(merchantId, {

        ...config,

        lastSyncAt: new Date().toISOString(),

        lastSyncImported: result.imported,

        lastSyncError: undefined,

      });

      return result;

    }



    const csvText = await this.sheets.fetchCsv(config);

    const { rows, errors } = this.csv.parse(csvText);

    if (errors.length && !rows.length) {

      throw new Error(errors.join('; '));

    }

    const result = this.importRowsLocal(merchantId, rows, 'google_sheet');

    this.data.saveMerchantSheetIntegration(merchantId, {

      ...config,

      lastSyncAt: new Date().toISOString(),

      lastSyncImported: result.imported,

    });

    return result;

  }



  private importRowsLocal(

    merchantId: string,

    rows: BulkOrderRow[],

    source: 'csv' | 'google_sheet'

  ): BulkImportResult {

    const result: BulkImportResult = { imported: 0, updated: 0, skipped: 0, failed: 0, rows: [] };

    const existing = this.data.getSales({ merchantId });



    for (const row of rows) {

      if (row.externalRef) {
        const prior = this.findByExternalRef(existing, merchantId, row.externalRef);
        if (prior) {
          if (prior.status !== row.status) {
            this.data.applyImportedSaleStatus(
              prior.id,
              row.status,
              `Sheet status → ${row.status}`
            );
            result.updated++;
            result.rows.push({
              rowNumber: row.rowNumber,
              success: true,
              orderNumber: prior.orderNumber,
            });
          } else {
            result.skipped++;
            result.rows.push({ rowNumber: row.rowNumber, success: true, skipped: true });
          }
          continue;
        }
      }

      try {

        const sale = this.data.createSale({

          merchantId,

          customerName: row.customerName,

          customerPhone: row.customerPhone,

          deliveryAddress: {

            line1: row.addressLine1,

            city: row.city,

            zone: row.zone,

          },

          lineItems: [

            { name: row.productName, quantity: row.quantity, unitPrice: row.unitPrice },

          ],

          codAmount: row.codAmount,

          deliveryFee: row.deliveryFee,

          paymentMethod: row.paymentMethod,

          scheduledDate: row.scheduledDate,

          notes: row.notes,

          externalRef: row.externalRef,

          source,

          status: row.status,

        });

        existing.unshift(sale);

        result.imported++;

        result.rows.push({ rowNumber: row.rowNumber, success: true, orderNumber: sale.orderNumber });

      } catch (e) {

        result.failed++;

        result.rows.push({

          rowNumber: row.rowNumber,

          success: false,

          error: (e as Error).message,

        });

      }

    }

    return result;

  }



  private findByExternalRef(
    sales: Sale[],
    merchantId: string,
    ref: string
  ): Sale | undefined {
    return sales.find(
      (s) => s.merchantId === merchantId && s.externalRef?.toLowerCase() === ref.toLowerCase()
    );
  }

}


