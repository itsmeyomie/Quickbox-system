import { Component, Input, signal } from '@angular/core';
import { BRAND } from '../core/brand.constants';

@Component({
  selector: 'qbc-brand-logo',
  standalone: true,
  template: `
    @if (!failed()) {
      <img
        [src]="brand.logoUrl"
        [alt]="brand.logoAlt"
        class="brand-logo-img"
        [style.width.px]="width"
        [style.height.px]="height"
        (error)="failed.set(true)"
      />
    } @else {
      <span
        class="brand-logo-fallback"
        [style.width.px]="width"
        [style.height.px]="height"
        [style.fontSize.px]="fallbackFontSize"
        >{{ brand.logoFallback }}</span
      >
    }
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        flex-shrink: 0;
      }
      .brand-logo-img {
        object-fit: contain;
        display: block;
      }
      .brand-logo-fallback {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 12px;
        background: var(--qbc-primary);
        color: #fff;
        font-weight: 800;
        line-height: 1;
      }
    `,
  ],
})
export class BrandLogoComponent {
  readonly brand = BRAND;

  @Input() width = 42;
  @Input() height = 42;
  @Input() fallbackFontSize = 18;

  readonly failed = signal(false);
}
