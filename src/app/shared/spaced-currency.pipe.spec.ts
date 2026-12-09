import { TestBed } from '@angular/core/testing';
import { SpacedCurrencyPipe } from './spaced-currency.pipe';

describe('SpacedCurrencyPipe', () => {
  const pipe = () => TestBed.runInInjectionContext(() => new SpacedCurrencyPipe());

  it('puts a space after KSh', () => {
    expect(pipe().transform(19400, 'KES', 'symbol-narrow', '1.0-0')).toBe('KSh\u00A019,400');
    expect(pipe().transform(0, 'KES', 'symbol-narrow', '1.0-0')).toBe('KSh\u00A00');
  });

  it('keeps the sign in front', () => {
    expect(pipe().transform(-1500, 'KES', 'symbol-narrow', '1.0-0')).toBe('-KSh\u00A01,500');
  });

  it('leaves other currencies alone and handles empty values', () => {
    expect(pipe().transform(10, 'USD', 'symbol', '1.0-0')).toBe('$10');
    expect(pipe().transform(null)).toBeNull();
  });
});
