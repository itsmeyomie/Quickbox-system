import { CurrencyPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RemittanceBatch } from '../../../core/models';
import { DataService } from '../../../core/services/data.service';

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
      <p>Delivery fees (sum): {{ data.deliveryFees | currency:'KES':'symbol-narrow':'1.0-0' }}</p>
      <p>COD fees: {{ data.codFees | currency:'KES':'symbol-narrow':'1.0-0' }}</p>
      <p>Net payable: {{ data.netPayable | currency:'KES':'symbol-narrow':'1.0-0' }}</p>
    </div>
    <div mat-dialog-actions align="end">
      <button mat-button mat-dialog-close type="button">Cancel</button>
      <button mat-flat-button color="primary" type="button" (click)="save()">Save to memory DB</button>
    </div>
  `,
  styles: [
    `
      .body p {
        margin: 6px 0;
      }
    `,
  ],
})
export class RemittancePreviewDialogComponent {
  readonly data = inject(MAT_DIALOG_DATA) as RemittanceBatch;
  private readonly dataService = inject(DataService);
  private readonly dialogRef = inject(MatDialogRef<RemittancePreviewDialogComponent>);
  private readonly snack = inject(MatSnackBar);

  save(): void {
    this.dataService.saveRemittance(this.data);
    this.snack.open('Remittance batch saved', 'OK', { duration: 2000 });
    this.dialogRef.close(true);
  }
}
