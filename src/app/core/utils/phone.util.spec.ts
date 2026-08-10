import { normalizePhone, telUri, whatsappDigits } from './phone.util';

describe('phone.util', () => {
  it('normalizes 07xx to +254', () => {
    expect(normalizePhone('0711 111 101')).toBe('+254711111101');
  });

  it('keeps +254 format', () => {
    expect(normalizePhone('+254 722 333 444')).toBe('+254722333444');
  });

  it('normalizes 9-digit local', () => {
    expect(normalizePhone('711111101')).toBe('+254711111101');
  });

  it('whatsappDigits strips plus', () => {
    expect(whatsappDigits('+254711111101')).toBe('254711111101');
  });

  it('telUri uses normalized number', () => {
    expect(telUri('0711111101')).toBe('tel:+254711111101');
  });
});
