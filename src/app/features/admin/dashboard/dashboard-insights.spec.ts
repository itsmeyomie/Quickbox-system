import { ordersPerDay, riderLoad, statusBreakdown } from './dashboard-insights';

describe('dashboard insights', () => {
  it('counts orders per day over the last 7 days, oldest first', () => {
    const bars = ordersPerDay(
      [
        { createdAt: '2026-12-09T08:00:00Z', codAmount: 1000 },
        { createdAt: '2026-12-09T15:00:00Z', codAmount: 500 },
        { createdAt: '2026-12-07T10:00:00Z', codAmount: 200 },
        { createdAt: '2026-11-01T10:00:00Z', codAmount: 999 }, // too old
      ],
      '2026-12-09'
    );
    expect(bars.length).toBe(7);
    expect(bars[0].date).toBe('2026-12-03');
    expect(bars[6].date).toBe('2026-12-09');
    expect(bars[6].count).toBe(2);
    expect(bars[6].cod).toBe(1500);
    expect(bars[4].count).toBe(1);
    expect(bars.reduce((n, b) => n + b.count, 0)).toBe(3);
  });

  it('breaks orders down by status and shares add up', () => {
    const slices = statusBreakdown([
      { status: 'delivered' },
      { status: 'pending' },
      { status: 'pending' },
      { status: 'out_for_delivery' },
    ]);
    expect(slices[0].status).toBe('pending');
    expect(slices[0].share).toBe(0.5);
    expect(slices.find((s) => s.status === 'out_for_delivery')?.label).toBe('Out for delivery');
    expect(slices.reduce((n, s) => n + s.share, 0)).toBeCloseTo(1, 10);
    expect(statusBreakdown([])).toEqual([]);
  });

  it('shows each active rider\'s open and delivered orders, busiest first', () => {
    const load = riderLoad(
      [
        { assignedDriverId: 'a', status: 'out_for_delivery' },
        { assignedDriverId: 'a', status: 'delivered' },
        { assignedDriverId: 'b', status: 'dispatched' },
        { assignedDriverId: 'b', status: 'packed' },
        { status: 'pending' },
      ],
      [
        { id: 'a', name: 'Ann', active: true },
        { id: 'b', name: 'Ben', active: true },
        { id: 'c', name: 'Off', active: false },
      ]
    );
    expect(load.map((l) => l.name)).toEqual(['Ben', 'Ann']);
    expect(load[0]).toEqual({ id: 'b', name: 'Ben', active: 2, delivered: 0 });
    expect(load[1]).toEqual({ id: 'a', name: 'Ann', active: 1, delivered: 1 });
  });
});
