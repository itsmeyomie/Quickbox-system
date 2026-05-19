import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DataService } from '../../../core/services/data.service';
import { Driver } from '../../../core/models';

@Component({
  selector: 'qbc-drivers-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatTableModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSnackBarModule,
  ],
  templateUrl: './drivers-page.component.html',
})
export class DriversPageComponent {
  private readonly data = inject(DataService);
  private readonly fb = inject(FormBuilder);
  private readonly snack = inject(MatSnackBar);

  readonly drivers = signal<Driver[]>([]);
  readonly columns = ['name', 'phone', 'vehicle', 'active'];

  readonly form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    phone: ['', Validators.required],
    vehicle: [''],
  });

  constructor() {
    this.refresh();
  }

  refresh(): void {
    this.drivers.set(this.data.getDrivers());
  }

  add(): void {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.data.createDriver({ ...v, active: true });
    this.form.reset();
    this.refresh();
    this.snack.open('Driver added', 'OK', { duration: 2000 });
  }
}
