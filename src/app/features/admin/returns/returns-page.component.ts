import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Sale, FAILURE_REASON_LABELS } from '../../../core/models';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-returns-page',
  standalone: true,
  imports: [PageHeaderComponent, MatButtonModule, MatSnackBarModule],
  template: `
    <qbc-page-header title="Returns" subtitle="Failed deliveries: receive the parcel back or re-attempt." />
    <div class="table-card">
      <table class="ret">
        <thead>
          <tr><th>Order</th><th>Customer</th><th>Reason</th><th>Driver</th><th></th></tr>
        </thead>
        <tbody>
          @for (s of queue(); track s.id) {
            <tr>
              <td>{{ s.orderNumber }}</td>
              <td>{{ s.customerName }}</td>
              <td>{{ reason(s) }}</td>
              <td>{{ s.assignedDriverName }}</td>
              <td>
                <button mat-button color="primary" type="button" (click)="receive(s)">Received back</button>
                <button mat-button type="button" (click)="reattempt(s)">Re-attempt</button>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="5">No parcels waiting to be returned.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [
    `
      .ret { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
      .ret th, .ret td { text-align: left; padding: 8px 12px; border-bottom: 1px solid #e2e8f0; }
      .ret th { color: #64748b; font-weight: 600; }
    `,
  ],
})
export class ReturnsPageComponent {
  private readonly data = inject(AsyncDataService).api;
  private readonly snack = inject(MatSnackBar);
  readonly queue = signal<Sale[]>([]);

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    this.queue.set(await this.data.getReturnsQueue());
  }

  reason(s: Sale): string {
    return s.failureReason ? FAILURE_REASON_LABELS[s.failureReason] : '—';
  }

  receive(s: Sale): void {
    void this.run(() => this.data.receiveReturn(s.id), 'Marked as returned');
  }

  reattempt(s: Sale): void {
    void this.run(() => this.data.reattemptFailed(s.id), 'Sent back for re-confirmation');
  }

  private async run(action: () => Promise<unknown>, done: string): Promise<void> {
    try {
      await action();
      this.snack.open(done, 'OK', { duration: 2000 });
      await this.load();
    } catch (e) {
      this.snack.open((e as Error).message, 'OK', { duration: 4000 });
    }
  }
}
