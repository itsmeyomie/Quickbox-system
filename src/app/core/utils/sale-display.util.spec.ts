import { saleProductsSummary } from './sale-display.util';

describe('saleProductsSummary', () => {
  it('formats line items', () => {
    expect(
      saleProductsSummary([
        { name: 'Bracelet', quantity: 2, unitPrice: 2500 },
        { name: 'Ring', quantity: 1, unitPrice: 1800 },
      ])
    ).toBe('Bracelet ×2, Ring ×1');
  });

  it('returns em dash when empty', () => {
    expect(saleProductsSummary([])).toBe('—');
  });
});
