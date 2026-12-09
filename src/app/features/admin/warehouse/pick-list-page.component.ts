import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { SaleStatus } from '../../../core/models';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { DataService } from '../../../core/services/data.service';
import { PageHeaderComponent } from '../../../shared/page-header.component';

type Pick = Awaited<ReturnType<DataService['getPickList']>>;

@Component({
  selector: 'qbc-pick-list-page',
  standalone: true,
  imports: [PageHeaderComponent, MatButtonModule, MatIconModule, MatSnackBarModule],
  templateUrl: './pick-list-page.component.html',
  styleUrl: './pick-list-page.component.scss',
})
export class PickListPageComponent {
  private readonly data = inject(AsyncDataService).api;
  private readonly snack = inject(MatSnackBar);
  readonly orders = signal<Pick>([]);
  readonly ticked = signal<Set<string>>(new Set());

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    this.orders.set(await this.data.getPickList());
  }

  key(saleId: string, i: number): string {
    return `${saleId}:${i}`;
  }

  toggle(saleId: string, i: number): void {
    const s = new Set(this.ticked());
    const k = this.key(saleId, i);
    if (s.has(k)) s.delete(k); else s.add(k);
    this.ticked.set(s);
  }

  allTicked(o: Pick[number]): boolean {
    return o.lines.every((_, i) => this.ticked().has(this.key(o.saleId, i)));
  }

  async move(o: Pick[number], to: SaleStatus): Promise<void> {
    try {
      await this.data.updateSaleStatus(o.saleId, to);
      await this.load();
      this.snack.open(`${o.orderNumber} is now ${to}`, 'OK', { duration: 2000 });
    } catch (e) {
      this.snack.open(e instanceof Error ? e.message : 'Could not update the order', 'OK', { duration: 5000 });
    }
  }
}
