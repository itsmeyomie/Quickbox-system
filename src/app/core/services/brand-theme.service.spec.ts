import { TestBed } from '@angular/core/testing';
import { BrandThemeService, DEFAULT_BRAND, normaliseHex, onColourFor } from './brand-theme.service';

describe('brand colour', () => {
  it('normalises valid colours and rejects junk', () => {
    expect(normaliseHex('#F26522')).toBe('#f26522');
    expect(normaliseHex('2563EB')).toBe('#2563eb');
    expect(normaliseHex('#abc')).toBe('#aabbcc');
    expect(normaliseHex('red')).toBeNull();
    expect(normaliseHex('#12345')).toBeNull();
    expect(normaliseHex('url(x)')).toBeNull();
    expect(normaliseHex('')).toBeNull();
    expect(normaliseHex(null)).toBeNull();
  });

  it('picks readable text for the button colour', () => {
    expect(onColourFor('#f26522')).toBe('#ffffff'); // default orange keeps white text
    expect(onColourFor('#2563eb')).toBe('#ffffff');
    expect(onColourFor('#0f766e')).toBe('#ffffff');
    expect(onColourFor('#fde047')).toBe('#111827'); // yellow needs dark text
    expect(onColourFor('#ffffff')).toBe('#111827');
    expect(onColourFor('#000000')).toBe('#ffffff');
  });

  describe('service', () => {
    let svc: BrandThemeService;
    beforeEach(() => {
      localStorage.removeItem('qbc_brand_colour');
      svc = TestBed.inject(BrandThemeService);
    });
    afterEach(() => svc.reset());

    it('applies a colour to the page and remembers it', () => {
      expect(svc.set('#7c3aed')).toBeTrue();
      expect(document.documentElement.style.getPropertyValue('--qbc-primary')).toBe('#7c3aed');
      expect(document.documentElement.style.getPropertyValue('--qbc-on-primary')).toBe('#ffffff');
      expect(localStorage.getItem('qbc_brand_colour')).toBe('#7c3aed');
      svc.init();
      expect(svc.colour()).toBe('#7c3aed');
    });

    it('ignores invalid input', () => {
      expect(svc.set('not-a-colour')).toBeFalse();
      expect(svc.colour()).toBe(DEFAULT_BRAND);
    });

    it('reset returns to the default', () => {
      svc.set('#e11d48');
      svc.reset();
      expect(svc.colour()).toBe(DEFAULT_BRAND);
      expect(localStorage.getItem('qbc_brand_colour')).toBeNull();
    });
  });
});
