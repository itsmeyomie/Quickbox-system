export interface ChartItem {
  label: string;
  value: number;
}

/** Colours used by pie and bar charts; the first follows the company's brand colour. */
export const CHART_COLOURS = [
  'var(--qbc-primary)',
  '#3b5bdb',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#8b5cf6',
  '#94a3b8',
];

/**
 * Totals per group, biggest first. Groups beyond `top` are merged into "Other" so a chart stays readable.
 * Rows with a zero or negative value are ignored.
 */
export function groupTotals<T>(
  rows: T[],
  key: (row: T) => string | undefined,
  value: (row: T) => number,
  top = 6
): ChartItem[] {
  const totals = new Map<string, number>();
  for (const r of rows) {
    const v = value(r);
    if (!(v > 0)) continue;
    const k = (key(r) ?? '').trim() || 'Unknown';
    totals.set(k, (totals.get(k) ?? 0) + v);
  }
  const sorted = [...totals.entries()].map(([label, v]) => ({ label, value: v })).sort((a, b) => b.value - a.value);
  if (sorted.length <= top) return sorted;
  const head = sorted.slice(0, top - 1);
  const other = sorted.slice(top - 1).reduce((n, i) => n + i.value, 0);
  return [...head, { label: 'Other', value: other }];
}

/** Keeps rows created on or after `days` days before `today` (YYYY-MM-DD). `days` of 0 keeps everything. */
export function withinDays<T extends { createdAt?: string }>(rows: T[], today: string, days: number): T[] {
  if (!days) return rows;
  const cutoff = new Date(new Date(today + 'T00:00:00Z').getTime() - (days - 1) * 86_400_000)
    .toISOString()
    .slice(0, 10);
  return rows.filter((r) => (r.createdAt ?? '').slice(0, 10) >= cutoff);
}

export function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}
