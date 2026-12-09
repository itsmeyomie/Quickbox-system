import { DatePipe } from '@angular/common';

import { Component, inject, OnInit, signal } from '@angular/core';

import { FormBuilder, ReactiveFormsModule } from '@angular/forms';

import { RouterLink } from '@angular/router';

import { MatButtonModule } from '@angular/material/button';

import { MatCardModule } from '@angular/material/card';

import { MatCheckboxModule } from '@angular/material/checkbox';

import { MatFormFieldModule } from '@angular/material/form-field';

import { MatInputModule } from '@angular/material/input';

import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { MatTabsModule } from '@angular/material/tabs';

import { MatTableModule } from '@angular/material/table';

import { AuthService } from '../../core/services/auth.service';

import { BulkApiService, generateWebhookSecret } from '../../core/services/bulk-api.service';

import { BulkOrderImportService } from '../../core/services/bulk-order-import.service';

import { AsyncDataService } from '../../core/services/async-data.service';

import { GoogleSheetsService } from '../../core/services/google-sheets.service';

import {

  BULK_ORDER_CSV_HEADERS,

  BULK_ORDER_CSV_TEMPLATE,

  BulkImportResult,

  BulkOrderRow,

} from '../../core/data/bulk-order.types';

import { MerchantSheetIntegration } from '../../core/models';

import { environment } from '../../../environments/environment';



@Component({

  selector: 'qbc-merchant-orders-import',

  standalone: true,

  imports: [

    ReactiveFormsModule,

    RouterLink,

    MatTabsModule,

    MatCardModule,

    MatButtonModule,

    MatFormFieldModule,

    MatInputModule,

    MatSnackBarModule,

    MatTableModule,

    MatCheckboxModule,

    DatePipe,

  ],

  templateUrl: './merchant-orders-import.component.html',

  styleUrl: './merchant-orders-import.component.scss',

})

export class MerchantOrdersImportComponent implements OnInit {

  private readonly auth = inject(AuthService);

  private readonly bulk = inject(BulkOrderImportService);

  private readonly bulkApi = inject(BulkApiService);

  private readonly data = inject(AsyncDataService).api;

  private readonly sheets = inject(GoogleSheetsService);

  private readonly snack = inject(MatSnackBar);

  private readonly fb = inject(FormBuilder);



  readonly merchantId = this.auth.user()?.merchantId ?? '';

  readonly headerLine = BULK_ORDER_CSV_HEADERS.join(', ');

  readonly webhookUrl = `${environment.apiBaseUrl}/v1/merchants/${this.merchantId}/orders/bulk`;

  readonly bulkApiEnabled = this.bulkApi.enabled;

  readonly previewColumns = ['row', 'customer', 'phone', 'product', 'cod'];

  readonly preview = signal<BulkOrderRow[]>([]);

  readonly parseErrors = signal<string[]>([]);

  readonly lastResult = signal<BulkImportResult | null>(null);

  readonly syncing = signal(false);

  readonly lastSyncAt = signal<string | null>(null);

  readonly lastSyncError = signal<string | null>(null);



  readonly sheetForm = this.fb.nonNullable.group({

    sheetUrl: [''],

    sheetId: [''],

    gid: ['0'],

    publishedCsvUrl: [''],

    webhookSecret: [''],

    sheetSyncEnabled: [false],

  });



  async ngOnInit(): Promise<void> {

    const cfg = await this.data.getMerchantSheetIntegration(this.merchantId);

    if (cfg) {

      this.sheetForm.patchValue({

        sheetId: cfg.sheetId ?? '',

        gid: cfg.gid ?? '0',

        publishedCsvUrl: cfg.publishedCsvUrl ?? '',

        webhookSecret: cfg.webhookSecret ?? '',

        sheetSyncEnabled: cfg.sheetSyncEnabled ?? false,

      });

      this.lastSyncAt.set(cfg.lastSyncAt ?? null);

      this.lastSyncError.set(cfg.lastSyncError ?? null);

    }

  }



  downloadTemplate(): void {

    const blob = new Blob([BULK_ORDER_CSV_TEMPLATE], { type: 'text/csv' });

    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');

    a.href = url;

    a.download = 'quickbox-order-template.csv';

    a.click();

    URL.revokeObjectURL(url);

  }



  onCsvSelected(event: Event): void {

    const input = event.target as HTMLInputElement;

    const file = input.files?.[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {

      const { rows, errors } = this.bulk.parseCsv(String(reader.result));

      this.preview.set(rows);

      this.parseErrors.set(errors);

      this.lastResult.set(null);

    };

    reader.readAsText(file);

    input.value = '';

  }



  async importCsv(): Promise<void> {

    const rows = this.preview();

    if (!rows.length) {

      this.snack.open('Upload and preview a CSV first', 'OK', { duration: 3000 });

      return;

    }

    const secret = await this.ensureWebhookSecret();

    try {

      const result = await this.bulk.importRowsAsync(this.merchantId, rows, 'csv', secret);

      this.lastResult.set(result);

      this.snack.open(

        `Imported ${result.imported}, updated ${result.updated ?? 0}, unchanged ${result.skipped}, failed ${result.failed}`,

        'OK',

        { duration: 4000 }

      );

    } catch (e) {

      this.snack.open((e as Error).message, 'Dismiss', { duration: 6000 });

    }

  }



  applySheetUrl(): void {
    const url = this.sheetForm.controls.sheetUrl.value.trim();
    if (!url) return;

    const parsed = this.sheets.parseSheetUrl(url);
    if (parsed.publishedCsvUrl) {
      this.sheetForm.patchValue({
        publishedCsvUrl: parsed.publishedCsvUrl,
        sheetId: '',
        gid: parsed.gid ?? '0',
      });
      this.snack.open('Published CSV link applied — save settings, then Sync now', 'OK', {
        duration: 4000,
      });
      return;
    }
    if (parsed.sheetId) {
      this.sheetForm.patchValue({
        sheetId: parsed.sheetId,
        gid: parsed.gid ?? '0',
        publishedCsvUrl: '',
      });
      this.snack.open('Sheet ID extracted — publish to web or use a published CSV link for sync', 'OK', {
        duration: 4000,
      });
      return;
    }
    this.snack.open('Could not parse that URL. Paste the full published CSV link.', 'Dismiss', {
      duration: 5000,
    });
  }



  getSheetConfig(): MerchantSheetIntegration {
    const v = this.sheetForm.getRawValue();
    const publishedCsvUrl = v.publishedCsvUrl?.trim() || undefined;
    const sheetId =
      !publishedCsvUrl && v.sheetId?.trim() && v.sheetId.trim().length >= 15
        ? v.sheetId.trim()
        : undefined;

    return {
      sheetId,
      gid: v.gid || '0',
      publishedCsvUrl,
      webhookSecret: v.webhookSecret || undefined,
      sheetSyncEnabled: v.sheetSyncEnabled,
    };
  }



  async saveSheetConfig(): Promise<void> {

    const config = this.getSheetConfig();

    if (!config.webhookSecret) {

      config.webhookSecret = generateWebhookSecret();

      this.sheetForm.patchValue({ webhookSecret: config.webhookSecret });

    }

    await this.data.saveMerchantSheetIntegration(this.merchantId, config);

    this.snack.open('Google Sheet settings saved', 'OK', { duration: 2500 });

  }



  generateSecret(): void {

    const secret = generateWebhookSecret();

    this.sheetForm.patchValue({ webhookSecret: secret });

    this.snack.open('New webhook secret generated — save settings', 'OK', { duration: 3000 });

  }



  async syncSheet(): Promise<void> {

    this.syncing.set(true);

    try {

      const config = this.getSheetConfig();

      if (!config.webhookSecret) {

        config.webhookSecret = generateWebhookSecret();

        this.sheetForm.patchValue({ webhookSecret: config.webhookSecret });

      }

      await this.data.saveMerchantSheetIntegration(this.merchantId, config);

      const result = await this.bulk.syncFromGoogleSheet(this.merchantId, config);

      this.lastResult.set(result);

      this.lastSyncAt.set(new Date().toISOString());

      this.lastSyncError.set(null);

      this.snack.open(

        `Sheet sync: ${result.imported} imported, ${result.updated ?? 0} status updated, ${result.skipped} unchanged, ${result.failed} failed`,

        'OK',

        { duration: 5000 }

      );

    } catch (e) {

      const msg = (e as Error).message;

      this.lastSyncError.set(msg);

      this.snack.open(msg, 'Dismiss', { duration: 6000 });

    } finally {

      this.syncing.set(false);

    }

  }



  copyWebhook(): void {

    void navigator.clipboard.writeText(this.webhookUrl);

    this.snack.open('Webhook URL copied', 'OK', { duration: 2500 });

  }



  copySecret(): void {

    const secret = this.sheetForm.controls.webhookSecret.value;

    if (!secret) {

      this.snack.open('Generate or enter a webhook secret first', 'OK', { duration: 3000 });

      return;

    }

    void navigator.clipboard.writeText(secret);

    this.snack.open('Webhook secret copied', 'OK', { duration: 2500 });

  }



  private async ensureWebhookSecret(): Promise<string | undefined> {

    let secret = this.sheetForm.controls.webhookSecret.value.trim();

    if (!secret && this.bulkApi.enabled) {

      secret = generateWebhookSecret();

      this.sheetForm.patchValue({ webhookSecret: secret });

      await this.data.saveMerchantSheetIntegration(this.merchantId, {

        ...this.getSheetConfig(),

        webhookSecret: secret,

      });

    }

    return secret || undefined;

  }

}


