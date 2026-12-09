import { CurrencyPipe } from '@angular/common';
import { DEFAULT_CURRENCY_CODE, inject, LOCALE_ID, Pipe, PipeTransform } from '@angular/core';

/**
 * Drop-in replacement for Angular's `currency` pipe that prints Kenyan shillings as "KSh 19,400"
 * (with a non-breaking space) instead of the run-together "Ksh19,400". Other currencies pass through.
 */
@Pipe({ name: 'currency', standalone: true })
export class SpacedCurrencyPipe implements PipeTransform {
  private readonly base = new CurrencyPipe(inject(LOCALE_ID), inject(DEFAULT_CURRENCY_CODE));

  transform(
    value: number | string | null | undefined,
    currencyCode?: string,
    display?: 'code' | 'symbol' | 'symbol-narrow' | string | boolean,
    digitsInfo?: string,
    locale?: string
  ): string | null {
    const out = this.base.transform(value as number, currencyCode, display, digitsInfo, locale);
    return out == null ? out : out.replace(/^(-?)(Ksh|KSh|KES)\s*/, '$1KSh\u00A0');
  }
}
