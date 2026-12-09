import { Injectable, signal } from '@angular/core';

export const DEFAULT_BRAND = '#f26522';
const STORAGE_KEY = 'qbc_brand_colour';

/** Accepts #rgb or #rrggbb and returns lower-case #rrggbb, or null if it is not a colour. */
export function normaliseHex(input: string | null | undefined): string | null {
  const v = (input ?? '').trim().toLowerCase();
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v);
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return `#${h}`;
}

/** WCAG relative luminance of a #rrggbb colour (0 = black, 1 = white). */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/**
 * Text colour for buttons and badges in the brand colour: white unless white would be too faint
 * (below 3:1, the WCAG minimum for bold UI text), in which case dark ink.
 */
export function onColourFor(hex: string): '#ffffff' | '#111827' {
  const contrastWhite = 1.05 / (luminance(hex) + 0.05);
  return contrastWhite >= 3 ? '#ffffff' : '#111827';
}

/**
 * Applies a company's brand colour to the whole UI.
 * Only two CSS variables are set; every shade (gloss highlight, shadow, tints, sidebar) is derived
 * from --qbc-primary in styles.scss.
 */
@Injectable({ providedIn: 'root' })
export class BrandThemeService {
  readonly colour = signal(DEFAULT_BRAND);

  /** Call once at start-up: re-applies the colour this browser last used. */
  init(): void {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {
      /* storage blocked: use default */
    }
    this.apply(normaliseHex(saved) ?? DEFAULT_BRAND);
  }

  /** Returns false (and changes nothing) if the value is not a valid colour. */
  set(input: string): boolean {
    const hex = normaliseHex(input);
    if (!hex) return false;
    this.apply(hex);
    try {
      localStorage.setItem(STORAGE_KEY, hex);
    } catch {
      /* ignore */
    }
    return true;
  }

  reset(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    this.apply(DEFAULT_BRAND);
  }

  private apply(hex: string): void {
    this.colour.set(hex);
    const root = document.documentElement.style;
    root.setProperty('--qbc-primary', hex);
    root.setProperty('--qbc-on-primary', onColourFor(hex));
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', hex);
  }
}
