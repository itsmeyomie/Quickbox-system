import { Injectable } from '@angular/core';
import { MerchantSheetIntegration } from '../models';

export interface ParsedSheetUrl {
  publishedCsvUrl?: string;
  sheetId?: string;
  gid?: string;
}

@Injectable({ providedIn: 'root' })
export class GoogleSheetsService {
  /** CSV export URL for a published or link-shared Google Sheet */
  buildExportUrl(config: MerchantSheetIntegration): string {
    if (config.publishedCsvUrl?.trim()) {
      return this.normalizePublishedCsvUrl(config.publishedCsvUrl);
    }
    const sheetId = config.sheetId?.trim();
    if (!sheetId || sheetId.length < 15) {
      throw new Error(
        'Enter a published CSV link (recommended) or a valid Google Sheet ID. ' +
          'Links with /d/e/2PACX-… must go in Published CSV URL, not Sheet ID.'
      );
    }
    const gid = config.gid?.trim() || '0';
    return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
  }

  async fetchCsv(config: MerchantSheetIntegration): Promise<string> {
    const url = this.buildExportUrl(config);
    const response = await fetch(url, { method: 'GET', mode: 'cors' });
    if (!response.ok) {
      const hint =
        config.sheetId === 'e' || (config.sheetId?.length ?? 0) < 15
          ? ' Your Sheet ID looks wrong — paste the full published CSV link in Published CSV URL instead.'
          : '';
      throw new Error(
        `Could not fetch sheet (HTTP ${response.status}).${hint} ` +
          'Use File → Share → Publish to web → CSV, then paste that link in Published CSV URL.'
      );
    }
    const text = await response.text();
    if (text.includes('<!DOCTYPE html') || text.includes('<html')) {
      throw new Error(
        'Received HTML instead of CSV. Paste the published CSV link (with output=csv) in Published CSV URL.'
      );
    }
    return text;
  }

  /**
   * Parses a Google Sheets URL into either a published CSV link or a standard sheet ID.
   * Published links use /d/e/2PACX-…/pub — do not extract "e" as the sheet ID.
   */
  parseSheetUrl(url: string): ParsedSheetUrl {
    const trimmed = url.trim();
    if (!trimmed) return {};

    const gid = this.extractGidFromUrl(trimmed) ?? '0';

    if (/\/pub(\?|$)/i.test(trimmed) || /output=csv/i.test(trimmed)) {
      return {
        publishedCsvUrl: this.normalizePublishedCsvUrl(trimmed),
        gid,
      };
    }

    const pacx = trimmed.match(/\/spreadsheets\/d\/e\/(2PACX-[a-zA-Z0-9-_]+)/i);
    if (pacx) {
      return {
        publishedCsvUrl: this.normalizePublishedCsvUrl(
          `https://docs.google.com/spreadsheets/d/e/${pacx[1]}/pub?gid=${gid}`
        ),
        gid,
      };
    }

    const standard = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]{15,})(?:\/|$|\?)/);
    if (standard) {
      return { sheetId: standard[1], gid };
    }

    return {};
  }

  /** @deprecated Use parseSheetUrl — kept for compatibility */
  extractSheetIdFromUrl(url: string): string | null {
    return this.parseSheetUrl(url).sheetId ?? null;
  }

  extractGidFromUrl(url: string): string | null {
    const m = url.match(/[?#&]gid=(\d+)/);
    return m?.[1] ?? null;
  }

  normalizePublishedCsvUrl(url: string): string {
    const u = url.trim();
    if (/output=csv/i.test(u)) {
      return u;
    }
    const sep = u.includes('?') ? '&' : '?';
    return `${u}${sep}single=true&output=csv`;
  }
}
