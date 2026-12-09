import { Component, computed, input } from '@angular/core';
import { ChartItem } from './chart-data';

/** Horizontal bar chart for rankings (top zones, merchants, riders). */
@Component({
  selector: 'qbc-hbar-chart',
  standalone: true,
  template: `
    @if (rows().length) {
      <ul class="rows" role="img" [attr.aria-label]="ariaLabel()">
        @for (r of rows(); track r.label) {
          <li>
            <div class="top"><span class="name">{{ r.label }}</span><b>{{ r.display }}</b></div>
            <div class="track"><div class="fill" [style.width.%]="r.pct"></div></div>
          </li>
        }
      </ul>
    } @else {
      <p class="empty">No data for this period.</p>
    }
  `,
  styles: [
    `
      :host { display: block; }
      .rows { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; }
      .top { display: flex; justify-content: space-between; gap: 12px; font-size: 0.875rem; margin-bottom: 6px; }
      .name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      b { font-variant-numeric: tabular-nums; white-space: nowrap; }
      .track { height: 10px; border-radius: 999px; background: color-mix(in srgb, var(--qbc-primary) 8%, #e5e7eb); overflow: hidden; }
      .fill { height: 100%; border-radius: 999px; background: var(--qbc-gloss-brand); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.5); transition: width 0.4s ease; }
      .empty { color: var(--qbc-muted); font-size: 0.875rem; margin: 8px 0; }
    `,
  ],
})
export class HBarChartComponent {
  readonly items = input.required<ChartItem[]>();
  readonly title = input('Chart');
  readonly format = input<(v: number) => string>((v) => v.toLocaleString('en-KE'));

  readonly rows = computed(() => {
    const max = Math.max(1, ...this.items().map((i) => i.value));
    return this.items().map((i) => ({ label: i.label, display: this.format()(i.value), pct: Math.max(3, Math.round((i.value / max) * 100)) }));
  });
  readonly ariaLabel = computed(() => `${this.title()}: ` + this.items().map((i) => `${i.label} ${this.format()(i.value)}`).join(', '));
}
