import { groupTotals, percent, withinDays } from './chart-data';

describe('chart data', () => {
  const rows = [
    { m: 'A', v: 100 },
    { m: 'B', v: 300 },
    { m: 'A', v: 50 },
    { m: '', v: 10 },
    { m: 'C', v: 0 },
  ];

  it('totals per group, biggest first, ignoring zero values', () => {
    expect(groupTotals(rows, (r) => r.m, (r) => r.v)).toEqual([
      { label: 'B', value: 300 },
      { label: 'A', value: 150 },
      { label: 'Unknown', value: 10 },
    ]);
  });

  it('merges the tail into Other', () => {
    const many = ['a', 'b', 'c', 'd', 'e'].map((m, i) => ({ m, v: 10 - i }));
    const out = groupTotals(many, (r) => r.m, (r) => r.v, 3);
    expect(out.map((i) => i.label)).toEqual(['a', 'b', 'Other']);
    expect(out[2].value).toBe(8 + 7 + 6);
    expect(out.reduce((n, i) => n + i.value, 0)).toBe(10 + 9 + 8 + 7 + 6);
  });

  it('keeps only recent rows, or all when days is 0', () => {
    const sales = [
      { createdAt: '2026-12-09T10:00:00Z' },
      { createdAt: '2026-12-03T10:00:00Z' },
      { createdAt: '2026-12-02T10:00:00Z' },
      { createdAt: '2026-10-01T10:00:00Z' },
    ];
    expect(withinDays(sales, '2026-12-09', 7).length).toBe(2);
    expect(withinDays(sales, '2026-12-09', 30).length).toBe(3);
    expect(withinDays(sales, '2026-12-09', 0).length).toBe(4);
  });

  it('rounds percentages and survives zero', () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(0, 0)).toBe(0);
  });
});
