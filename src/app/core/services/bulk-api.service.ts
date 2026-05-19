import { Injectable } from '@angular/core';
import { BulkImportResult, BulkOrderRow } from '../data/bulk-order.types';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class BulkApiService {
  readonly enabled = environment.useBulkApi === true && !this.isPlaceholderApi();

  private isPlaceholderApi(): boolean {
    return environment.apiBaseUrl.includes('YOUR_PROJECT');
  }

  private baseUrl(): string {
    return environment.apiBaseUrl.replace(/\/$/, '');
  }

  async importRows(
    merchantId: string,
    rows: BulkOrderRow[],
    webhookSecret: string
  ): Promise<BulkImportResult> {
    return this.post<BulkImportResult>(
      `/v1/merchants/${merchantId}/orders/bulk`,
      { rows },
      webhookSecret
    );
  }

  async importCsv(merchantId: string, csv: string, webhookSecret: string): Promise<BulkImportResult> {
    return this.post<BulkImportResult>(
      `/v1/merchants/${merchantId}/orders/bulk`,
      { csv },
      webhookSecret
    );
  }

  async syncSheet(
    merchantId: string,
    webhookSecret: string
  ): Promise<BulkImportResult> {
    return this.post<BulkImportResult>(
      `/v1/merchants/${merchantId}/sheets/sync`,
      {},
      webhookSecret
    );
  }

  private async post<T>(path: string, body: unknown, secret: string): Promise<T> {
    const response = await fetch(`${this.baseUrl()}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${secret}`,
      },
      body: JSON.stringify(body),
    });
    const data = (await response.json()) as T & { error?: string };
    if (!response.ok) {
      throw new Error((data as { error?: string }).error ?? `API error ${response.status}`);
    }
    return data;
  }
}

/** Used when saving integration — generate if empty */
export function generateWebhookSecret(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
