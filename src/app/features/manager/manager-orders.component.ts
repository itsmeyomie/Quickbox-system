import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { FormsModule } from '@angular/forms';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DataService } from '../../core/services/data.service';
import { Sale } from '../../core/models';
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
  private readonly data = inject(DataService);
  private readonly snack = inject(MatSnackBar);
  readonly unassigned = signal<Sale[]>([]);
  readonly drivers = this.data.getDrivers();
  assignDriverId: Record<string, string> = {};

  ngOnInit(): void {
    this.refresh();
  }

  refresh(): void {
    this.unassigned.set(
      this.data.getSales().filter((s) => ['confirmed', 'packed'].includes(s.status) && !s.assignedDriverId)
    );
  }

  assign(sale: Sale): void {
    const driverId = this.assignDriverId[sale.id];
    if (!driverId) return;
    this.data.assignDriver(sale.id, driverId);
    this.snack.open('Driver assigned', 'OK', { duration: 2000 });
    this.refresh();
  }
}
