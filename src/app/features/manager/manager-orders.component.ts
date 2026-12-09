import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { FormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AsyncDataService } from '../../core/services/async-data.service';
import { Driver, Sale } from '../../core/models';
import { StatusChipComponent } from '../../shared/status-chip.component';
import { SaleProductsPipe } from '../../shared/sale-products.pipe';

@Component({
  selector: 'qbc-manager-orders',
  standalone: true,
  imports: [
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatSelectModule,
    MatSnackBarModule,
    StatusChipComponent,
    SaleProductsPipe,
  ],
  templateUrl: './manager-orders.component.html',
})
export class ManagerOrdersComponent implements OnInit {
  private readonly data = inject(AsyncDataService).api;
  private readonly snack = inject(MatSnackBar);
  readonly unassigned = signal<Sale[]>([]);
  readonly drivers = signal<Driver[]>([]);
  assignDriverId: Record<string, string> = {};

  async ngOnInit(): Promise<void> {
    this.drivers.set(await this.data.getDrivers());
    await this.refresh();
  }

  async refresh(): Promise<void> {
    this.unassigned.set(
      (await this.data.getSales()).filter((s) => ['confirmed', 'packed'].includes(s.status) && !s.assignedDriverId)
    );
  }

  async assign(sale: Sale): Promise<void> {
    const driverId = this.assignDriverId[sale.id];
    if (!driverId) return;
    await this.data.assignDriver(sale.id, driverId);
    this.snack.open('Driver assigned', 'OK', { duration: 2000 });
    await this.refresh();
  }
}
