import { Component, Input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrandLogoComponent } from './brand-logo.component';

@Component({
  selector: 'qbc-page-header',
  standalone: true,
  imports: [RouterLink, BrandLogoComponent],
  template: `
    <header class="qbc-page-header">
      @if (showBrand) {
        <qbc-brand-logo class="page-logo" variant="light" [width]="40" [height]="40" [fallbackFontSize]="14" />
      }
      <div class="qbc-page-header-text">
        @if (backLink) {
          <a class="back" [routerLink]="backLink">{{ backLabel }}</a>
        }
        <h1>{{ title }}</h1>
        @if (subtitle) {
          <p>{{ subtitle }}</p>
        }
      </div>
      <div class="qbc-page-header-actions">
        <ng-content />
      </div>
    </header>
  `,
  styles: [
    `
      .qbc-page-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 16px;
        margin-bottom: 20px;
        flex-wrap: wrap;
      }
      .page-logo {
        flex-shrink: 0;
        margin-top: 4px;
      }
      .qbc-page-header-text {
        flex: 1;
        min-width: 0;
      }
      .qbc-page-header-text h1 {
        margin: 0;
        font-size: 1.625rem;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: #0f172a;
      }
      .qbc-page-header-text p {
        margin: 6px 0 0;
        color: #64748b;
        font-size: 0.9375rem;
        max-width: 52rem;
      }
      .back {
        display: inline-block;
        margin-bottom: 6px;
        font-size: 0.8125rem;
        font-weight: 500;
        color: var(--qbc-primary);
        text-decoration: none;
      }
      .back:hover {
        text-decoration: underline;
      }
      .qbc-page-header-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }
    `,
  ],
})
export class PageHeaderComponent {
  @Input({ required: true }) title!: string;
  @Input() subtitle?: string;
  @Input() backLink?: string;
  @Input() backLabel = '← Back';
  /** Show compact logo beside the title (use on pages without a sidebar brand). */
  @Input() showBrand = false;
}
