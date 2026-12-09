import { SpacedCurrencyPipe as CurrencyPipe } from '../../../shared/spaced-currency.pipe';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { Merchant, RemittanceBatch } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';
import { RemittancePreviewDialogComponent } from './remittance-preview-dialog.component';

@Component({
  selector: 'qbc-remittances-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    MatTableModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    CurrencyPipe,
    MatSnackBarModule,
  ],
  templateUrl: './remittances-page.component.html',
  styleUrl: './remittances-page.component.scss',
})
export class RemittancesPageComponent implements OnInit {
  private readonly data = inject(AsyncDataService).api;
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  private readonly route = inject(ActivatedRoute);

  readonly merchants = signal<Merchant[]>([]);
  readonly batches = signal<RemittanceBatch[]>([]);
  readonly merchantFilter = new FormControl<string | null>(null);
  readonly statusFilter = new FormControl<'all' | RemittanceBatch['status']>('all');
  readonly previewMerchantId = new FormControl<string | null>(null);
  readonly periodStart = new FormControl(this.monthStart());
  readonly periodEnd = new FormControl(this.today());

  readonly displayedColumns = ['merchant', 'period', 'orders', 'gross', 'fees', 'net', 'status', 'actions'];

  async ngOnInit(): Promise<void> {
    this.merchants.set(await this.data.getMerchants());
    const qpMerchant = this.route.snapshot.queryParamMap.get('merchant');
    if (qpMerchant) {
      this.merchantFilter.setValue(qpMerchant);
      this.previewMerchantId.setValue(qpMerchant);
    }
    await this.refresh();
    this.merchantFilter.valueChanges.subscribe(() => void this.refresh());
    this.statusFilter.valueChanges.subscribe(() => void this.refresh());
  }

  private monthStart(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  }

  private today(): string {
    return new Date().toISOString().slice(0, 10);
  }

  async refresh(): Promise<void> {
    const mid = this.merchantFilter.value || undefined;
    const st = this.statusFilter.value;
    let list = await this.data.getRemittances({ merchantId: mid });
    if (st && st !== 'all') {
      list = list.filter((b) => b.status === st);
    }
    this.batches.set(list);
  }

  markPaid(batch: RemittanceBatch): void {
    const ref = window.prompt('Payment reference (M-Pesa code, bank reference or cheque no.)');
    if (ref === null) return;
    void this.run(() => this.data.markRemittancePaid(batch.id, ref), 'Marked as paid');
  }

  reverse(batch: RemittanceBatch): void {
    const why = window.prompt('Why is this batch being reversed? Its orders will be released.');
    if (why === null) return;
    void this.run(() => this.data.reverseRemittance(batch.id, why), 'Batch reversed');
  }

  private async run(action: () => Promise<unknown>, done: string): Promise<void> {
    try {
      await action();
      this.snack.open(done, 'OK', { duration: 2500 });
      await this.refresh();
    } catch (e) {
      this.snack.open((e as Error).message, 'OK', { duration: 4000 });
    }
  }

  async openPreview(): Promise<void> {
    const merchantId = this.previewMerchantId.value;
    const start = this.periodStart.value;
    const end = this.periodEnd.value;
    if (!merchantId || !start || !end) {
      this.snack.open('Pick merchant and period', 'OK', { duration: 2500 });
      return;
    }
    try {
      const draft = await this.data.createRemittancePreview(merchantId, start, end);
      this.dialog
        .open(RemittancePreviewDialogComponent, { width: '420px', data: draft })
        .afterClosed()
        .subscribe((saved) => {
          if (saved) void this.refresh();
        });
    } catch {
      this.snack.open('Could not build preview', 'OK', { duration: 2500 });
    }
  }
}
