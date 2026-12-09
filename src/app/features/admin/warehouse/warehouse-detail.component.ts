import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { askForm } from '../../../shared/form-dialog.component';
import { MatCardModule } from '@angular/material/card';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DataService } from '../../../core/services/data.service';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-warehouse-detail',
  standalone: true,
  imports: [DatePipe, MatExpansionModule, MatCardModule, PageHeaderComponent, MatSnackBarModule, MatButtonModule, MatIconModule, MatDialogModule],
  templateUrl: './warehouse-detail.component.html',
  styleUrl: './warehouse-detail.component.scss',
})
export class WarehouseDetailComponent implements OnInit {
  private readonly data = inject(AsyncDataService).api;
  private readonly route = inject(ActivatedRoute);
  private readonly snack = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = inject(MatDialog);
  private warehouseId = '';

  readonly layout = signal<Awaited<ReturnType<DataService['getWarehouseLayout']>>>(null);

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(async (pm) => {
      const wid = pm.get('id');
      if (!wid) {
        this.layout.set(null);
        this.snack.open('Missing warehouse id', 'Dismiss', { duration: 4000 });
        return;
      }
      this.warehouseId = wid;
      const lay = await this.data.getWarehouseLayout(wid);
      if (!lay) {
        this.snack.open('Warehouse not found', 'Dismiss', { duration: 4000 });
      }
      this.layout.set(lay);
    });
  }

  private async reload(): Promise<void> {
    this.layout.set(await this.data.getWarehouseLayout(this.warehouseId));
  }

  async addBin(): Promise<void> {
    const v = await askForm(this.dialog, { title: 'Add bin', submitLabel: 'Add', fields: [{ key: 'code', label: 'Bin code', required: true, hint: 'e.g. A-03' }] });
    if (!v) return;
    try {
      await this.data.addBin(this.warehouseId, String(v['code']));
      await this.reload();
      this.snack.open('Bin added', 'OK', { duration: 2000 });
    } catch (e) {
      this.snack.open(e instanceof Error ? e.message : 'Could not add bin', 'OK', { duration: 5000 });
    }
  }

  async deleteBin(id: string, code: string): Promise<void> {
    const v = await askForm(this.dialog, { title: `Delete bin ${code}?`, message: 'Only empty bins can be deleted.', submitLabel: 'Delete', danger: true });
    if (!v) return;
    try {
      await this.data.deleteBin(id);
      await this.reload();
      this.snack.open('Bin deleted', 'OK', { duration: 2000 });
    } catch (e) {
      this.snack.open(e instanceof Error ? e.message : 'Could not delete bin', 'OK', { duration: 5000 });
    }
  }
}
