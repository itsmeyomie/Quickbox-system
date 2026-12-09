import { SpacedCurrencyPipe as CurrencyPipe } from '../../shared/spaced-currency.pipe';
import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService } from '../../core/services/auth.service';
import { AsyncDataService } from '../../core/services/async-data.service';
import {
  FAILURE_REASON_LABELS,
  FailureReason,
  SALE_STATUS_LABELS,
  Sale,
  SaleStatus,
} from '../../core/models';
import { StatusChipComponent } from '../../shared/status-chip.component';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { ContactActionsComponent } from '../../shared/contact-actions.component';
import { SaleProductsPipe } from '../../shared/sale-products.pipe';

@Component({
  selector: 'qbc-driver-inbox',
  standalone: true,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatSnackBarModule,
    CurrencyPipe,
    StatusChipComponent,
    PageHeaderComponent,
    ContactActionsComponent,
    SaleProductsPipe,
  ],
  templateUrl: './driver-inbox.component.html',
  styleUrl: './driver-inbox.component.scss',
})
export class DriverInboxComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly data = inject(AsyncDataService).api;
  private readonly snack = inject(MatSnackBar);
  readonly orders = signal<Sale[]>([]);
  readonly labels = SALE_STATUS_LABELS;

  async ngOnInit(): Promise<void> {
    await this.refresh();
  }

  async refresh(): Promise<void> {
    const driverId = this.auth.user()?.driverId;
    if (!driverId) return;
    this.orders.set(
      (await this.data.getSales({ driverId })).filter((s) =>
        ['dispatched', 'out_for_delivery', 'confirmed', 'packed'].includes(s.status)
      )
    );
  }

  readonly failureReasons = Object.entries(FAILURE_REASON_LABELS) as [FailureReason, string][];
  /** Which order has its delivery/failure form open, and which one. */
  readonly openForm = signal<{ id: string; mode: 'deliver' | 'fail' } | null>(null);

  open(sale: Sale, mode: 'deliver' | 'fail'): void {
    this.openForm.set({ id: sale.id, mode });
  }

  cancelForm(): void {
    this.openForm.set(null);
  }

  balanceDue(sale: Sale): number {
    return Math.max(0, sale.codAmount - (sale.codPaidAmount ?? 0));
  }

  submitDelivery(sale: Sale, cash: string, note: string): void {
    void this.attempt(
      () => this.data.recordDelivery(sale.id, { cashCollected: Number(cash || 0), note }),
      'Delivery recorded'
    );
  }

  submitFailure(sale: Sale, reason: string, note: string): void {
    void this.attempt(
      () => this.data.recordFailedDelivery(sale.id, reason as FailureReason, note),
      'Failed attempt recorded'
    );
  }

  private async attempt(action: () => Promise<unknown>, done: string): Promise<void> {
    try {
      await action();
      this.openForm.set(null);
      this.snack.open(done, 'OK', { duration: 2500 });
      await this.refresh();
    } catch (e) {
      this.snack.open((e as Error).message, 'Dismiss', { duration: 4500 });
    }
  }

  async advance(sale: Sale, next: SaleStatus): Promise<void> {
    try {
      await this.data.updateSaleStatus(sale.id, next);
      this.snack.open(`Updated to ${this.labels[next]}`, 'OK', { duration: 2000 });
      await this.refresh();
    } catch (e) {
      this.snack.open((e as Error).message, 'Dismiss', { duration: 4000 });
    }
  }
}
