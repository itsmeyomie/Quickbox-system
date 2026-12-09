import { SpacedCurrencyPipe as CurrencyPipe } from '../../../shared/spaced-currency.pipe';
import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RemittanceBatch } from '../../../core/models';
import { AsyncDataService } from '../../../core/services/async-data.service';

@Component({
  selector: 'qbc-remittance-preview-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule, CurrencyPipe],
  template: `
    <h2 mat-dialog-title>Remittance preview</h2>
    <div mat-dialog-content class="body">
      <p><strong>{{ data.merchantName }}</strong></p>
      <p>Period: {{ data.periodStart }} → {{ data.periodEnd }}</p>
      <p>Orders counted: {{ data.orderCount }}</p>
      <p>Gross COD: {{ data.grossCod | currency:'KES':'symbol-narrow':'1.0-0' }}</p>
      <p>− Delivery fees: {{ data.deliveryFees | currency:'KES':'symbol-narrow':'1.0-0' }}</p>
      <p>− COD fees: {{ data.codFees | currency:'KES':'symbol-narrow':'1.0-0' }}</p>
      <p><strong>Net payable: {{ data.netPayable | currency:'KES':'symbol-narrow':'1.0-0' }}</strong></p>
      @if (data.netPayable < 0) {
        <p class="warn">Fees exceed collections: the merchant owes the courier this amount.</p>
      }
      @if (error) {
        <p class="warn" role="alert">{{ error }}</p>
      }
    </div>
    <div mat-dialog-actions align="end">
      <button mat-button mat-dialog-close type="button">Cancel</button>
      <button mat-flat-button color="primary" type="button" [disabled]="data.orderCount === 0" (click)="save()">
        Save batch and lock orders
      </button>
    </div>
  `,
  styles: [
    `
      .body p {
        margin: 6px 0;
      }
      .warn {
        color: #b91c1c;
      }
    `,
  ],
})
export class RemittancePreviewDialogComponent {
  readonly data = inject(MAT_DIALOG_DATA) as RemittanceBatch;
  private readonly dataService = inject(AsyncDataService).api;
  private readonly dialogRef = inject(MatDialogRef<RemittancePreviewDialogComponent>);
  private readonly snack = inject(MatSnackBar);

  error = '';

  async save(): Promise<void> {
    try {
      await this.dataService.saveRemittance(this.data);
    } catch (e) {
      this.error = (e as Error).message;
      return;
    }
    this.snack.open('Remittance batch saved', 'OK', { duration: 2000 });
    this.dialogRef.close(true);
  }
}
