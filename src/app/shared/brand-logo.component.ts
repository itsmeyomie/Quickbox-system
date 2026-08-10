import { Component, Input, computed, signal } from '@angular/core';
import { BRAND, BrandLogoVariant, brandLogoSrc } from '../core/brand.constants';

@Component({
  selector: 'qbc-brand-logo',
  standalone: true,
  template: `
    @if (!failed()) {
      <img
        [src]="src()"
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
        object-position: left center;
        display: block;
        background: transparent;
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
  /** `light` = full logo on white; `dark` = full logo on primary/navy; `icon` = compact mark. */
  @Input() variant: BrandLogoVariant = 'light';

  readonly failed = signal(false);

  readonly src = computed(() => brandLogoSrc(this.variant));
}
