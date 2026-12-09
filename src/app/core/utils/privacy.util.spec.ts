import { firstName, maskPhone, publicArea, publicDisplayName } from './privacy.util';

describe('privacy.util (public tracking page)', () => {
  it('shows first name and last initial only', () => {
    expect(publicDisplayName('Grace Wanjiku Luah')).toBe('Grace L.');
    expect(publicDisplayName('Henry')).toBe('Henry');
    expect(publicDisplayName('')).toBe('Customer');
    expect(publicDisplayName(undefined)).toBe('Customer');
  });

  it('masks the middle of a phone number', () => {
    const masked = maskPhone('+254712345678');
    expect(masked).toBe('+254 7•• ••• 678');
    expect(masked).not.toContain('12345');
  });

  it('hides very short or missing numbers completely', () => {
    expect(maskPhone('123')).toBe('••••');
    expect(maskPhone(undefined)).toBe('••••');
  });

  it('shows zone and city but never the street line', () => {
    expect(publicArea({ zone: 'Westlands', city: 'Nairobi' })).toBe('Westlands, Nairobi');
    expect(publicArea({ city: 'Kisumu' })).toBe('Kisumu');
    expect(publicArea(undefined)).toBe('');
  });

  it('shows the rider first name only', () => {
    expect(firstName('Peter Otieno')).toBe('Peter');
  });
});
