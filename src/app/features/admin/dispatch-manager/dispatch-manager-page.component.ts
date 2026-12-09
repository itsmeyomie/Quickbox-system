import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { AsyncDataService } from '../../../core/services/async-data.service';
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
  private readonly data = inject(AsyncDataService).api;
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

  async ngOnInit(): Promise<void> {
    await this.refresh();
    this.paused.set(await this.data.isDispatchManagerPaused());
  }

  async refresh(): Promise<void> {
    this.runs.set(await this.data.getDispatchRuns());
    this.poolSize.set((await this.data.getDispatchPool()).length);
  }

  async onPauseChange(wantPaused: boolean): Promise<void> {
    if (wantPaused === this.paused()) return;
    await this.data.toggleDispatchManagerPause();
    this.paused.set(await this.data.isDispatchManagerPaused());
    this.snack.open(wantPaused ? 'Auto-assign paused' : 'Auto-assign running', 'OK', {
      duration: 2000,
    });
  }

  async runNow(): Promise<void> {
    const run = await this.data.runDispatchManager();
    if (run.status === 'paused') {
      this.snack.open('Dispatch manager is paused — unpause to assign.', 'OK', { duration: 3500 });
    } else {
      this.snack.open(`Assigned ${run.assignedCount} order(s)`, 'OK', { duration: 2500 });
    }
    await this.refresh();
  }
}
