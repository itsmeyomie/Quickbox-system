import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BRAND, BrandLogoVariant } from '../core/brand.constants';
import { BrandLogoComponent } from './brand-logo.component';

@Component({
  selector: 'qbc-brand-link',
  standalone: true,
  imports: [RouterLink, BrandLogoComponent],
  template: `
    <a [routerLink]="link" class="qbc-brand-link">
      <qbc-brand-logo [variant]="variant" [width]="logoWidth" [height]="logoHeight" [fallbackFontSize]="14" />
      @if (showText) {
        <span class="qbc-brand-link-text">{{ showFullName ? brand.nameFull : brand.name }}</span>
      }
    </a>
  `,
  styles: `
    .qbc-brand-link {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      color: inherit;
      text-decoration: none;
      font-weight: 700;
      min-width: 0;
    }
    .qbc-brand-link:hover {
      opacity: 0.92;
    }
    .qbc-brand-link-text {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  `,
})
export class BrandLinkComponent {
  readonly brand = BRAND;

  @Input({ required: true }) link!: string | string[];
  @Input() variant: BrandLogoVariant = 'dark';
  @Input() logoWidth = 40;
  @Input() logoHeight = 40;
  @Input() showText = true;
  @Input() showFullName = true;
}
