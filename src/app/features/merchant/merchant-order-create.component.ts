import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService } from '../../core/services/auth.service';
import { AsyncDataService } from '../../core/services/async-data.service';

@Component({
  selector: 'qbc-merchant-order-create',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatSnackBarModule,
  ],
  templateUrl: './merchant-order-create.component.html',
})
export class MerchantOrderCreateComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly data = inject(AsyncDataService).api;
  private readonly router = inject(Router);
  private readonly snack = inject(MatSnackBar);

  readonly form = this.fb.nonNullable.group({
    customerName: ['', Validators.required],
    customerPhone: ['', Validators.required],
    addressLine1: ['', Validators.required],
    city: ['Nairobi', Validators.required],
    productName: ['', [Validators.required, Validators.pattern(/\S/)]],
    quantity: [1, Validators.min(1)],
    unitPrice: [1500, Validators.min(0)],
    deliveryFee: [200, Validators.min(0)],
    scheduledDate: [new Date().toISOString().slice(0, 10)],
  });

  async submit(): Promise<void> {
    const merchantId = this.auth.user()?.merchantId;
    if (!merchantId || this.form.invalid) return;
    const v = this.form.getRawValue();
    const subtotal = v.quantity * v.unitPrice;
    const sale = await this.data.createSale({
      merchantId,
      customerName: v.customerName,
      customerPhone: v.customerPhone,
      deliveryAddress: { line1: v.addressLine1, city: v.city },
      lineItems: [{ name: v.productName.trim(), quantity: v.quantity, unitPrice: v.unitPrice }],
      codAmount: subtotal,
      deliveryFee: v.deliveryFee,
      paymentMethod: 'cod',
      scheduledDate: v.scheduledDate,
      source: 'merchant',
      status: 'pending',
    });
    this.snack.open(`Order ${sale.orderNumber} submitted`, 'OK', { duration: 3000 });
    void this.router.navigate(['/merchant/orders']);
  }
}
