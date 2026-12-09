import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { Merchant } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'qbc-merchants-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    PageHeaderComponent,
    MatTableModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatCardModule,
    MatCheckboxModule,
    MatSnackBarModule,
  ],
  templateUrl: './merchants-page.component.html',
  styleUrl: './merchants-page.component.scss',
})
export class MerchantsPageComponent {
  private readonly data = inject(AsyncDataService).api;
  private readonly fb = inject(FormBuilder);
  private readonly snack = inject(MatSnackBar);

  readonly merchants = signal<Merchant[]>([]);
  readonly columns = ['name', 'contact', 'email', 'phone', 'portal', 'active'];
  readonly demoMode = environment.useDemoMode;

  readonly form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    contactName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', Validators.required],
    codFeePercent: [2, [Validators.required, Validators.min(0), Validators.max(100)]],
    portalEnabled: [true],
    createPortalLogin: [true],
    loginEmail: [''],
    loginPassword: ['', Validators.minLength(6)],
    loginDisplayName: [''],
  });

  constructor() {
    void this.refresh();
  }

  async refresh(): Promise<void> {
    this.merchants.set(await this.data.getMerchants());
  }

  async add(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    try {
      const merchant = await this.data.createVendor({
        name: v.name,
        contactName: v.contactName,
        email: v.email,
        phone: v.phone,
        codFeePercent: v.codFeePercent,
        portalEnabled: v.portalEnabled,
        createPortalLogin: v.createPortalLogin,
        loginEmail: v.loginEmail || v.email,
        loginPassword: v.createPortalLogin ? v.loginPassword : undefined,
        loginDisplayName: v.loginDisplayName || v.contactName,
      });
      this.form.reset({
        name: '',
        contactName: '',
        email: '',
        phone: '',
        codFeePercent: 2,
        portalEnabled: true,
        createPortalLogin: true,
        loginEmail: '',
        loginPassword: '',
        loginDisplayName: '',
      });
      await this.refresh();
      const msg = v.createPortalLogin
        ? `Vendor "${merchant.name}" created with merchant portal login`
        : `Vendor "${merchant.name}" created`;
      this.snack.open(msg, 'OK', { duration: 4000 });
    } catch (e) {
      this.snack.open((e as Error).message, 'Dismiss', { duration: 6000 });
    }
  }
}
