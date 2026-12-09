import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-warehouse-hub',
  standalone: true,
  imports: [RouterLink, MatIconModule, PageHeaderComponent, MatSnackBarModule],
  templateUrl: './warehouse-hub.component.html',
  styleUrl: './warehouse-hub.component.scss',
})
export class WarehouseHubComponent {
  private readonly data = inject(AsyncDataService).api;
  readonly counts = signal({ warehouses: 0, products: 0, movements: 0, receipts: 0, toPick: 0, low: 0 });
  private readonly snack = inject(MatSnackBar);

  constructor() {
    void this.snack;
    void this.load();
  }

  private async load(): Promise<void> {
    this.counts.set({
      warehouses: (await this.data.getWarehouses()).length,
      products: (await this.data.getProducts()).length,
      movements: (await this.data.getStockMovements()).length,
      receipts: (await this.data.getReceiveLogs()).length,
      toPick: (await this.data.getPickList()).length,
      low: (await this.data.getLowStock()).length,
    });
  }
}
