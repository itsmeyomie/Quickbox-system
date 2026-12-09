import { Component, computed, input } from '@angular/core';
import { CHART_COLOURS, ChartItem, percent } from './chart-data';

const RADIUS = 52;
const LENGTH = 2 * Math.PI * RADIUS;

/** Pie/donut chart with a centre total and a legend. Colours follow the brand colour first. */
@Component({
  selector: 'qbc-donut-chart',
  standalone: true,
  template: `
    @if (total() > 0) {
      <div class="wrap">
        <svg viewBox="0 0 140 140" class="donut" role="img" [attr.aria-label]="ariaLabel()">
          <circle cx="70" cy="70" [attr.r]="r" class="bg" />
          @for (a of arcs(); track a.label) {
            <circle
              cx="70" cy="70" [attr.r]="r" class="arc"
              [style.stroke]="a.colour"
              [attr.stroke-dasharray]="a.dash"
              [attr.stroke-dashoffset]="a.offset"
            />
          }
        </svg>
        <div class="centre">
          <strong [style.font-size.rem]="centreSize()">{{ centreValue() }}</strong>
          <span>{{ centreLabel() }}</span>
        </div>
      </div>
      <ul class="legend">
        @for (a of arcs(); track a.label) {
          <li>
            <i class="dot" [style.background]="a.colour"></i>
            <span class="name">{{ a.label }}</span>
            <b>{{ a.display }}</b>
            <em>{{ a.pct }}%</em>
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
      .wrap { position: relative; width: 160px; height: 160px; margin: 4px auto 16px; }
      .donut { width: 100%; height: 100%; transform: rotate(-90deg); }
      .bg { fill: none; stroke: color-mix(in srgb, var(--qbc-primary) 8%, #e5e7eb); stroke-width: 16; }
      .arc { fill: none; stroke-width: 16; stroke-linecap: round; transition: stroke-dasharray 0.4s ease; }
      .centre { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; }
      .centre strong { font-family: 'Urbanist', 'Inter', sans-serif; font-size: 1.6rem; line-height: 1.1; font-variant-numeric: tabular-nums; }
      .centre span { font-size: 0.75rem; color: var(--qbc-muted); }
      .legend { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
      .legend li { display: flex; align-items: center; gap: 10px; font-size: 0.875rem; }
      .name { text-transform: capitalize; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .legend b { margin-left: auto; font-variant-numeric: tabular-nums; white-space: nowrap; }
      .legend em { font-style: normal; color: var(--qbc-muted); width: 3.2em; text-align: right; font-variant-numeric: tabular-nums; }
      .dot { width: 10px; height: 10px; border-radius: 50%; flex: none; }
      .empty { color: var(--qbc-muted); font-size: 0.875rem; margin: 8px 0; }
    `,
  ],
})
export class DonutChartComponent {
  readonly items = input.required<ChartItem[]>();
  readonly centreLabel = input('total');
  /** Formats a value for the legend and the centre (default: plain number with thousands separators). */
  readonly format = input<(v: number) => string>((v) => v.toLocaleString('en-KE'));
  readonly title = input('Chart');
  readonly r = RADIUS;

  readonly total = computed(() => this.items().reduce((n, i) => n + i.value, 0));
  readonly centreValue = computed(() => this.format()(this.total()));
  /** Long centre text (money) is set smaller so it stays inside the ring. */
  readonly centreSize = computed(() => {
    const n = this.centreValue().length;
    return n <= 4 ? 1.7 : n <= 7 ? 1.25 : 0.95;
  });
  readonly ariaLabel = computed(() => `${this.title()}: ` + this.items().map((i) => `${i.label} ${this.format()(i.value)}`).join(', '));

  readonly arcs = computed(() => {
    const total = this.total();
    let offset = 0;
    return this.items().map((i, idx) => {
      const length = total ? (i.value / total) * LENGTH : 0;
      const arc = {
        label: i.label,
        display: this.format()(i.value),
        pct: percent(i.value, total),
        colour: CHART_COLOURS[idx % CHART_COLOURS.length],
        dash: `${Math.max(0, length - 2)} ${LENGTH}`,
        offset: -offset,
      };
      offset += length;
      return arc;
    });
  });
}
