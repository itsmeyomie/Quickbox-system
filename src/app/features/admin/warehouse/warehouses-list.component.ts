import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { askForm } from '../../../shared/form-dialog.component';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { Warehouse } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-warehouses-list',
  standalone: true,
  imports: [RouterLink, MatTableModule, PageHeaderComponent, MatSnackBarModule, MatButtonModule, MatIconModule, MatMenuModule, MatDialogModule],
  templateUrl: './warehouses-list.component.html',
  styleUrl: './warehouses-list.component.scss',
})
export class WarehousesListComponent {
  private readonly data = inject(AsyncDataService).api;
  private readonly snack = inject(MatSnackBar);

  readonly rows = signal<Warehouse[]>([]);
  private readonly dialog = inject(MatDialog);
  readonly columns = ['name', 'code', 'address', 'active', 'actions'];

  constructor() {
    void this.snack;
    void this.refresh();
  }

  private async run(work: () => Promise<unknown>, done: string): Promise<void> {
    try {
      await work();
      await this.refresh();
      this.snack.open(done, 'OK', { duration: 2500 });
    } catch (e) {
      this.snack.open(e instanceof Error ? e.message : 'That did not work', 'OK', { duration: 6000 });
    }
  }

  async add(): Promise<void> {
    const v = await askForm(this.dialog, { title: 'Add warehouse', submitLabel: 'Add', fields: [
      { key: 'name', label: 'Name', required: true }, { key: 'code', label: 'Short code', required: true, hint: 'e.g. MBA' }, { key: 'address', label: 'Address' } ] });
    if (v) await this.run(() => this.data.createWarehouse({ name: String(v['name']), code: String(v['code']), address: String(v['address'] ?? '') }), 'Warehouse added');
  }

  async edit(w: Warehouse): Promise<void> {
    const v = await askForm(this.dialog, { title: `Edit ${w.name}`, fields: [
      { key: 'name', label: 'Name', required: true, value: w.name }, { key: 'code', label: 'Short code', required: true, value: w.code }, { key: 'address', label: 'Address', value: w.address ?? '' } ] });
    if (v) await this.run(() => this.data.updateWarehouse(w.id, { name: String(v['name']), code: String(v['code']), address: String(v['address'] ?? '') }), 'Warehouse updated');
  }

  async toggle(w: Warehouse): Promise<void> {
    await this.run(() => this.data.setWarehouseActive(w.id, !w.active), w.active ? 'Warehouse deactivated' : 'Warehouse activated');
  }

  async refresh(): Promise<void> {
    this.rows.set(await this.data.getWarehouses());
  }
}
