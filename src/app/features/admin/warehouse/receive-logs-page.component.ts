import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MatTableModule } from '@angular/material/table';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { ReceiveLog } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-receive-logs-page',
  standalone: true,
  imports: [DatePipe, MatTableModule, PageHeaderComponent, MatSnackBarModule],
  templateUrl: './receive-logs-page.component.html',
  styleUrl: './receive-logs-page.component.scss',
})
export class ReceiveLogsPageComponent {
  private readonly data = inject(AsyncDataService).api;
  private readonly snack = inject(MatSnackBar);

  readonly rows = signal<ReceiveLog[]>([]);
  readonly columns = ['createdAt', 'reference', 'warehouse', 'lines', 'status'];

  constructor() {
    void this.snack;
    void this.refresh();
  }

  async refresh(): Promise<void> {
    this.rows.set(await this.data.getReceiveLogs());
  }

  lineSummary(log: ReceiveLog): string {
    if (!log.lineItems?.length) return '—';
    return `${log.lineItems.length} line(s)`;
  }
}
