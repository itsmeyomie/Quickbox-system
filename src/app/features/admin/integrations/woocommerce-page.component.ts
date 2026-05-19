import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DataService } from '../../../core/services/data.service';
import { IntegrationConnection } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-woocommerce-page',
  standalone: true,
  imports: [
    DatePipe,
    MatButtonModule,
    MatSlideToggleModule,
    MatTableModule,
    PageHeaderComponent,
    MatSnackBarModule,
  ],
  templateUrl: './woocommerce-page.component.html',
  styleUrl: './woocommerce-page.component.scss',
})
export class WoocommercePageComponent {
  private readonly data = inject(DataService);
  private readonly snack = inject(MatSnackBar);

  readonly rows = signal<IntegrationConnection[]>([]);
  readonly columns = ['name', 'merchant', 'lastSync', 'imported', 'status', 'active', 'actions'];

  constructor() {
    this.refresh();
  }

  refresh(): void {
    this.rows.set(this.data.getIntegrations('woocommerce'));
  }

  sync(id: string): void {
    const res = this.data.syncIntegration(id);
    this.refresh();
    if (res.error) {
      this.snack.open(res.error, 'Dismiss', { duration: 4000 });
    } else {
      this.snack.open(`Synced · imported ${res.imported}`, 'OK', { duration: 2500 });
    }
  }

  toggleActive(row: IntegrationConnection, active: boolean): void {
    const current = row.active;
    if (active === current) return;
    this.data.toggleIntegrationActive(row.id);
    this.refresh();
    this.snack.open(active ? 'Integration enabled' : 'Integration paused', 'OK', { duration: 2000 });
  }

  statusLabel(row: IntegrationConnection): string {
    if (row.lastSyncError) return `Error: ${row.lastSyncError}`;
    if (!row.active) return 'Inactive';
    return 'Healthy';
  }
}
