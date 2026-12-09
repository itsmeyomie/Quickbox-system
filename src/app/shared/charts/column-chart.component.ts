import { Component, computed, input } from '@angular/core';
import { ChartItem } from './chart-data';

/** Vertical bar chart (e.g. orders per day). Shows value labels when there are few bars. */
@Component({
  selector: 'qbc-column-chart',
  standalone: true,
  template: `
    <div class="bars" role="img" [attr.aria-label]="ariaLabel()" [style.min-height.px]="height()">
      @for (b of bars(); track $index) {
        <div class="col" [title]="b.label + ': ' + b.display">
          <span class="val">{{ showValues() ? b.display : '' }}</span>
          <div class="track"><div class="bar" [class.empty]="b.value === 0" [style.height.%]="b.pct"></div></div>
          <span class="lab">{{ b.showLabel ? b.label : '' }}</span>
        </div>
      }
    </div>
  `,
  styles: [
    `
      :host { display: block; height: 100%; }
      .bars { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; align-items: stretch; height: 100%; }
      .col { display: flex; flex-direction: column; align-items: center; gap: 6px; min-width: 0; }
      .track { flex: 1; width: 100%; max-width: 44px; display: flex; align-items: flex-end; background: color-mix(in srgb, var(--qbc-primary) 6%, transparent); border-radius: 12px; overflow: hidden; min-height: 80px; }
      .bar { width: 100%; min-height: 4px; border-radius: 12px; background: var(--qbc-gloss-brand); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.5); transition: height 0.4s ease; }
      .bar.empty { background: transparent; box-shadow: none; }
      .val { font-size: 0.78rem; font-weight: 700; font-variant-numeric: tabular-nums; min-height: 1.1em; white-space: nowrap; }
      .lab { font-size: 0.72rem; color: var(--qbc-muted); min-height: 1.1em; white-space: nowrap; }
    `,
  ],
})
export class ColumnChartComponent {
  readonly items = input.required<ChartItem[]>();
  readonly height = input(220);
  readonly title = input('Chart');
  readonly format = input<(v: number) => string>((v) => v.toLocaleString('en-KE'));

  readonly showValues = computed(() => this.items().length <= 10);
  readonly bars = computed(() => {
    const max = Math.max(1, ...this.items().map((i) => i.value));
    const every = Math.max(1, Math.ceil(this.items().length / 8));
    return this.items().map((i, idx) => ({
      label: i.label,
      value: i.value,
      display: this.format()(i.value),
      pct: Math.round((i.value / max) * 100),
      showLabel: (this.items().length - 1 - idx) % every === 0,
    }));
  });
  readonly ariaLabel = computed(() => `${this.title()}: ` + this.items().map((i) => `${i.label} ${this.format()(i.value)}`).join(', '));
}
