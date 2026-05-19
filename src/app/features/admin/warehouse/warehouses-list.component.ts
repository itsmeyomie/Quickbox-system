import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DataService } from '../../../core/services/data.service';
import { Warehouse } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-warehouses-list',
  standalone: true,
  imports: [RouterLink, MatTableModule, PageHeaderComponent, MatSnackBarModule],
  templateUrl: './warehouses-list.component.html',
  styleUrl: './warehouses-list.component.scss',
})
export class WarehousesListComponent {
  private readonly data = inject(DataService);
  private readonly snack = inject(MatSnackBar);

  readonly rows = signal<Warehouse[]>([]);
  readonly columns = ['name', 'code', 'address', 'active'];

  constructor() {
    void this.snack;
    this.refresh();
  }

  refresh(): void {
    this.rows.set(this.data.getWarehouses());
  }
}
