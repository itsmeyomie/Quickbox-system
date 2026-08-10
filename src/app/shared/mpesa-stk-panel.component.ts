import { CurrencyPipe } from '@angular/common';
import { Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { environment } from '../../environments/environment';
import { DataService } from '../core/services/data.service';
import { MpesaService } from '../core/services/mpesa.service';
import { I18nService } from '../core/i18n/i18n.service';
import { TranslatePipe } from '../core/i18n/translate.pipe';

@Component({
  selector: 'qbc-mpesa-stk-panel',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSnackBarModule,
    CurrencyPipe,
    TranslatePipe,
  ],
  template: `
    <div class="stk-panel">
      <h4>{{ 'mpesa.title' | t }}</h4>
      <p class="balance">
        {{ 'customer.codBalance' | t }}:
        <strong>{{ maxAmount() | currency: currencyCode : currencyDisplay : digits : i18n.bcp47() }}</strong>
      </p>
      <form [formGroup]="form" (ngSubmit)="pay()" class="stk-form">
        <mat-form-field appearance="outline" class="full">
          <mat-label>{{ 'mpesa.phone' | t }}</mat-label>
          <input matInput formControlName="phone" placeholder="2547XXXXXXXX" />
        </mat-form-field>
        <button mat-flat-button color="primary" type="submit" [disabled]="loading() || maxAmount() <= 0">
          {{ 'mpesa.pay' | t }}
        </button>
      </form>
      <p class="hint">{{ 'mpesa.demoNote' | t }}</p>
      @if (!apiOk) {
        <p class="warn">{{ 'mpesa.configureApi' | t }}</p>
      }
    </div>
  `,
  styles: `
    .stk-panel {
      margin-top: 12px;
      padding: 16px;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      background: #fafafa;
    }
    .balance {
      margin: 0 0 12px;
    }
    .stk-form {
      display: flex;
      flex-direction: column;
      gap: 12px;
      align-items: flex-start;
    }
    .full {
      width: 100%;
      max-width: 320px;
    }
    .hint,
    .warn {
      font-size: 0.8125rem;
      color: #64748b;
      margin: 12px 0 0;
    }
    .warn {
      color: #b45309;
    }
  `,
})
export class MpesaStkPanelComponent {
  private readonly fb = inject(FormBuilder);
  readonly mpesa = inject(MpesaService);
  private readonly data = inject(DataService);
  private readonly snack = inject(MatSnackBar);
  readonly i18n = inject(I18nService);

  readonly saleId = input.required<string>();
  readonly maxAmount = input.required<number>();

  readonly loading = signal(false);
  readonly currencyCode = environment.currency.code;
  readonly currencyDisplay = environment.currency.display;
  readonly digits = environment.currency.digitsInfo;
  readonly apiOk = this.mpesa.apiConfigured();

  readonly form = this.fb.nonNullable.group({
    phone: ['', [Validators.required, Validators.minLength(9)]],
  });

  async pay(): Promise<void> {
    if (this.form.invalid || this.maxAmount() <= 0) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    try {
      const r = await this.mpesa.initiateStk({
        saleId: this.saleId(),
        phone: this.form.controls.phone.value,
        amount: this.maxAmount(),
        transactionDesc: `COD ${this.saleId().slice(0, 6)}`,
      });
      if (r.ok || r.demo) {
        this.snack.open(this.i18n.t('mpesa.success'), 'OK', { duration: 5000 });
      } else {
        this.snack.open(r.error ?? 'STK failed', 'Dismiss', { duration: 6000 });
      }
    } finally {
      this.loading.set(false);
    }
  }
}
