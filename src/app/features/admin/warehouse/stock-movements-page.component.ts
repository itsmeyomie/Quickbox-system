import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { StockMovement } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-stock-movements-page',
  standalone: true,
  imports: [DatePipe, MatTableModule, PageHeaderComponent, MatSnackBarModule],
  templateUrl: './stock-movements-page.component.html',
  styleUrl: './stock-movements-page.component.scss',
})
export class StockMovementsPageComponent {
  private readonly data = inject(AsyncDataService).api;
  private readonly snack = inject(MatSnackBar);

  readonly rows = signal<StockMovement[]>([]);
  readonly columns = ['createdAt', 'type', 'product', 'quantity', 'bin', 'reference', 'createdBy'];

  constructor() {
    void this.snack;
    void this.refresh();
  }

  async refresh(): Promise<void> {
    this.rows.set(await this.data.getStockMovements());
  }
}
