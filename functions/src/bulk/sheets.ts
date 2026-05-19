import { MerchantSheetIntegration } from './types';

export interface ParsedSheetUrl {
  publishedCsvUrl?: string;
  sheetId?: string;
  gid?: string;
}

export function normalizePublishedCsvUrl(url: string): string {
  const u = url.trim();
  if (/output=csv/i.test(u)) {
    return u;
  }
  const sep = u.includes('?') ? '&' : '?';
  return `${u}${sep}single=true&output=csv`;
}

export function parseSheetUrl(url: string): ParsedSheetUrl {
  const trimmed = url.trim();
  if (!trimmed) return {};

  const gidMatch = trimmed.match(/[?#&]gid=(\d+)/);
  const gid = gidMatch?.[1] ?? '0';

  if (/\/pub(\?|$)/i.test(trimmed) || /output=csv/i.test(trimmed)) {
    return { publishedCsvUrl: normalizePublishedCsvUrl(trimmed), gid };
  }

  const pacx = trimmed.match(/\/spreadsheets\/d\/e\/(2PACX-[a-zA-Z0-9-_]+)/i);
  if (pacx) {
    return {
      publishedCsvUrl: normalizePublishedCsvUrl(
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

export function buildSheetExportUrl(config: MerchantSheetIntegration): string {
  if (config.publishedCsvUrl?.trim()) {
    return normalizePublishedCsvUrl(config.publishedCsvUrl);
  }
  const sheetId = config.sheetId?.trim();
  if (!sheetId || sheetId.length < 15) {
    throw new Error('Enter a published CSV URL or a valid Sheet ID (not /d/e/… links in Sheet ID).');
  }
  const gid = config.gid?.trim() || '0';
  return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
}

export async function fetchPublishedSheetCsv(config: MerchantSheetIntegration): Promise<string> {
  const url = buildSheetExportUrl(config);
  const response = await fetch(url, { method: 'GET' });
  if (!response.ok) {
    throw new Error(
      `Could not fetch sheet (HTTP ${response.status}). Use the published CSV link in Published CSV URL.`
    );
  }
  const text = await response.text();
  if (text.includes('<!DOCTYPE html') || text.includes('<html')) {
    throw new Error('Received HTML instead of CSV. Publish the sheet to the web.');
  }
  return text;
}
