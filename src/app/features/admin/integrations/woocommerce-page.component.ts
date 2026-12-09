import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AsyncDataService } from '../../../core/services/async-data.service';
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
  private readonly data = inject(AsyncDataService).api;
  private readonly snack = inject(MatSnackBar);

  readonly rows = signal<IntegrationConnection[]>([]);
  readonly columns = ['name', 'merchant', 'lastSync', 'imported', 'status', 'active', 'actions'];

  constructor() {
    void this.refresh();
  }

  async refresh(): Promise<void> {
    this.rows.set(await this.data.getIntegrations('woocommerce'));
  }

  async sync(id: string): Promise<void> {
    const res = await this.data.syncIntegration(id);
    await this.refresh();
    if (res.error) {
      this.snack.open(res.error, 'Dismiss', { duration: 4000 });
    } else {
      this.snack.open(`Synced · imported ${res.imported}`, 'OK', { duration: 2500 });
    }
  }

  async toggleActive(row: IntegrationConnection, active: boolean): Promise<void> {
    const current = row.active;
    if (active === current) return;
    await this.data.toggleIntegrationActive(row.id);
    await this.refresh();
    this.snack.open(active ? 'Integration enabled' : 'Integration paused', 'OK', { duration: 2000 });
  }

  statusLabel(row: IntegrationConnection): string {
    if (row.lastSyncError) return `Error: ${row.lastSyncError}`;
    if (!row.active) return 'Inactive';
    return 'Healthy';
  }
}
