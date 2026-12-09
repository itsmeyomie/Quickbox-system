import { Driver, Sale, SaleStatus } from '../../../core/models';

export interface DayBar {
  date: string;
  label: string;
  count: number;
  cod: number;
}

export interface StatusSlice {
  status: SaleStatus;
  label: string;
  count: number;
  share: number;
}

export interface RiderLoad {
  id: string;
  name: string;
  active: number;
  delivered: number;
}

const TERMINAL: SaleStatus[] = ['delivered', 'failed', 'cancelled', 'returned'];

export function statusLabel(s: string): string {
  return s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

/** Orders created on each of the last `days` days, ending on `today` (YYYY-MM-DD), oldest first. */
export function ordersPerDay(sales: Pick<Sale, 'createdAt' | 'codAmount'>[], today: string, days = 7): DayBar[] {
  const end = new Date(today + 'T00:00:00Z');
  const bars: DayBar[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(end.getTime() - i * 86_400_000);
    const iso = d.toISOString().slice(0, 10);
    bars.push({
      date: iso,
      label: d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }),
      count: 0,
      cod: 0,
    });
  }
  const byDate = new Map(bars.map((b) => [b.date, b]));
  for (const s of sales) {
    const bar = byDate.get((s.createdAt ?? '').slice(0, 10));
    if (bar) {
      bar.count += 1;
      bar.cod += s.codAmount || 0;
    }
  }
  return bars;
}

/** Share of orders in each status, largest first. Shares add up to 1 (or all 0 when there are no orders). */
export function statusBreakdown(sales: Pick<Sale, 'status'>[]): StatusSlice[] {
  const counts = new Map<SaleStatus, number>();
  for (const s of sales) counts.set(s.status, (counts.get(s.status) ?? 0) + 1);
  const total = sales.length;
  return [...counts.entries()]
    .map(([status, count]) => ({ status, label: statusLabel(status), count, share: total ? count / total : 0 }))
    .sort((a, b) => b.count - a.count);
}

/** Open and delivered orders per rider, busiest first. Orders with no rider are ignored. */
export function riderLoad(sales: Pick<Sale, 'assignedDriverId' | 'status'>[], drivers: Pick<Driver, 'id' | 'name' | 'active'>[]): RiderLoad[] {
  return drivers
    .filter((d) => d.active)
    .map((d) => {
      const mine = sales.filter((s) => s.assignedDriverId === d.id);
      return {
        id: d.id,
        name: d.name,
        active: mine.filter((s) => !TERMINAL.includes(s.status)).length,
        delivered: mine.filter((s) => s.status === 'delivered').length,
      };
    })
    .sort((a, b) => b.active - a.active || b.delivered - a.delivered);
}
