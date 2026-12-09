import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AsyncDataService } from '../../../core/services/async-data.service';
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
  private readonly data = inject(AsyncDataService).api;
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
    void this.refresh();
  }

  async refresh(): Promise<void> {
    this.drivers.set(await this.data.getDrivers());
  }

  async add(): Promise<void> {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    await this.data.createDriver({ ...v, active: true });
    this.form.reset();
    await this.refresh();
    this.snack.open('Driver added', 'OK', { duration: 2000 });
  }
}
