import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { AuditEntry } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-audit-page',
  standalone: true,
  imports: [PageHeaderComponent, DatePipe],
  template: `
    <qbc-page-header title="Audit log" subtitle="Who changed money, status and assignments, and when." />
    <div class="table-card">
      <table class="audit">
        <thead>
          <tr><th>When</th><th>Who</th><th>Action</th><th>Record</th><th>Detail</th></tr>
        </thead>
        <tbody>
          @for (e of entries(); track e.id) {
            <tr>
              <td>{{ e.at | date: 'medium' }}</td>
              <td>{{ e.actor }}</td>
              <td>{{ e.action }}</td>
              <td>{{ e.entity }} {{ e.entityId }}</td>
              <td>{{ e.detail }}</td>
            </tr>
          } @empty {
            <tr><td colspan="5">No activity recorded yet.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [
    `
      .audit { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
      .audit th, .audit td { text-align: left; padding: 8px 12px; border-bottom: 1px solid #e2e8f0; }
      .audit th { color: #64748b; font-weight: 600; }
    `,
  ],
})
export class AuditPageComponent {
  private readonly data = inject(AsyncDataService).api;
  readonly entries = signal<AuditEntry[]>([]);

  constructor() {
    void this.data.getAuditLog().then((list) => this.entries.set(list.slice(0, 500)));
  }
}
