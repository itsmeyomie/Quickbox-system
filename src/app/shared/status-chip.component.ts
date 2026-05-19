import { Component, Input } from '@angular/core';
import { SALE_STATUS_LABELS, SaleStatus } from '../core/models';

@Component({
  selector: 'qbc-status-chip',
  standalone: true,
  template: `<span class="status-chip" [class]="status">{{ displayLabel }}</span>`,
})
export class StatusChipComponent {
  @Input({ required: true }) status!: SaleStatus;
  @Input() label?: string;

  get displayLabel(): string {
    return this.label ?? SALE_STATUS_LABELS[this.status];
  }
}
