import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DataService } from '../../../core/services/data.service';

@Component({
  selector: 'qbc-order-form',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatSnackBarModule,
  ],
  templateUrl: './order-form.component.html',
  styleUrl: './order-form.component.scss',
})
export class OrderFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly data = inject(DataService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly snack = inject(MatSnackBar);

  readonly merchants = this.data.getMerchants();

  readonly form = this.fb.nonNullable.group({
    merchantId: ['', Validators.required],
    customerName: ['', Validators.required],
    customerPhone: ['', Validators.required],
    addressLine1: ['', Validators.required],
    city: ['Nairobi', Validators.required],
    zone: [''],
    productName: ['', [Validators.required, Validators.pattern(/\S/)]],
    quantity: [1, [Validators.required, Validators.min(1)]],
    unitPrice: [1000, [Validators.required, Validators.min(0)]],
    deliveryFee: [200, [Validators.required, Validators.min(0)]],
    paymentMethod: ['cod' as const, Validators.required],
    scheduledDate: [new Date().toISOString().slice(0, 10), Validators.required],
    notes: [''],
  });

  ngOnInit(): void {
    if (this.merchants.length) {
      this.form.patchValue({ merchantId: this.merchants[0].id });
    }
  }

  submit(): void {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    const subtotal = v.quantity * v.unitPrice;
    const sale = this.data.createSale({
      merchantId: v.merchantId,
      customerName: v.customerName,
      customerPhone: v.customerPhone,
      deliveryAddress: { line1: v.addressLine1, city: v.city, zone: v.zone || undefined },
      lineItems: [{ name: v.productName.trim(), quantity: v.quantity, unitPrice: v.unitPrice }],
      codAmount: v.paymentMethod === 'cod' ? subtotal : 0,
      deliveryFee: v.deliveryFee,
      paymentMethod: v.paymentMethod,
      scheduledDate: v.scheduledDate,
      notes: v.notes,
      status: 'confirmed',
    });
    this.snack.open(`Order ${sale.orderNumber} created`, 'OK', { duration: 3000 });
    void this.router.navigate(['/admin/orders', sale.id]);
  }
}
