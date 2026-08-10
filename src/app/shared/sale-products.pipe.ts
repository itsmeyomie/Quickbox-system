import { Pipe, PipeTransform } from '@angular/core';
import { LineItem, Sale } from '../core/models';
import { saleProductsSummary } from '../core/utils/sale-display.util';

@Pipe({ name: 'saleProducts', standalone: true })
export class SaleProductsPipe implements PipeTransform {
  transform(value: Sale | LineItem[] | null | undefined): string {
    if (!value) return '—';
    if (Array.isArray(value)) return saleProductsSummary(value);
    return saleProductsSummary(value.lineItems);
  }
}
