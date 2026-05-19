import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { DataService } from '../../../core/services/data.service';
import { DispatchManagerRun } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-dispatch-manager-page',
  standalone: true,
  imports: [
    PageHeaderComponent,
    MatButtonModule,
    MatCardModule,
    MatSlideToggleModule,
    MatTableModule,
    MatSnackBarModule,
    DatePipe,
  ],
  templateUrl: './dispatch-manager-page.component.html',
  styleUrl: './dispatch-manager-page.component.scss',
})
export class DispatchManagerPageComponent implements OnInit {
  private readonly data = inject(DataService);
  private readonly snack = inject(MatSnackBar);

  readonly paused = signal(false);
  readonly runs = signal<DispatchManagerRun[]>([]);
  readonly poolSize = signal(0);
  readonly displayedColumns = ['startedAt', 'status', 'assignedCount', 'paused'];

  readonly stats = computed(() => {
    const list = this.runs();
    const last = list[0];
    return {
      runs: list.length,
      lastAssigned: last?.assignedCount ?? 0,
      pool: this.poolSize(),
    };
  });

  ngOnInit(): void {
    this.refresh();
    this.paused.set(this.data.isDispatchManagerPaused());
  }

  refresh(): void {
    this.runs.set(this.data.getDispatchRuns());
    this.poolSize.set(this.data.getDispatchPool().length);
  }

  onPauseChange(wantPaused: boolean): void {
    if (wantPaused === this.paused()) return;
    this.data.toggleDispatchManagerPause();
    this.paused.set(this.data.isDispatchManagerPaused());
    this.snack.open(wantPaused ? 'Auto-assign paused' : 'Auto-assign running', 'OK', {
      duration: 2000,
    });
  }

  runNow(): void {
    const run = this.data.runDispatchManager();
    if (run.status === 'paused') {
      this.snack.open('Dispatch manager is paused — unpause to assign.', 'OK', { duration: 3500 });
    } else {
      this.snack.open(`Assigned ${run.assignedCount} order(s)`, 'OK', { duration: 2500 });
    }
    this.refresh();
  }
}
