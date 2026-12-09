import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { Dispatch } from '../../../core/models';

@Component({
  selector: 'qbc-dispatch-list',
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    MatTableModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  templateUrl: './dispatch-list.component.html',
  styleUrl: './dispatch-list.component.scss',
})
export class DispatchListComponent implements OnInit {
  private readonly data = inject(AsyncDataService).api;

  readonly dispatches = signal<Dispatch[]>([]);
  readonly zones = signal<string[]>([]);
  readonly search = new FormControl('');
  readonly zoneFilter = new FormControl('');
  readonly statusFilter = new FormControl<'open' | 'closed' | ''>('');
  readonly dateFilter = new FormControl('');

  readonly columns = ['name', 'date', 'zone', 'driver', 'orders', 'status', 'actions'];

  async ngOnInit(): Promise<void> {
    this.zones.set(await this.data.getDistinctZones());
    this.poolCount.set((await this.data.getDispatchPool()).length);
    await this.refresh();
    this.search.valueChanges.subscribe(() => void this.refresh());
    this.zoneFilter.valueChanges.subscribe(() => void this.refresh());
    this.statusFilter.valueChanges.subscribe(() => void this.refresh());
    this.dateFilter.valueChanges.subscribe(() => void this.refresh());
  }

  async refresh(): Promise<void> {
    const q = (this.search.value ?? '').toLowerCase();
    const zone = this.zoneFilter.value ?? '';
    const status = this.statusFilter.value ?? '';
    const date = this.dateFilter.value ?? '';

    this.dispatches.set(
      (await this.data.getDispatches())
        .filter((d) => {
          if (zone && d.zone !== zone) return false;
          if (status && d.status !== status) return false;
          if (date && d.date !== date) return false;
          if (q) {
            const hay = `${d.name} ${d.driverName ?? ''} ${d.zone ?? ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        })
    );
  }

  readonly poolCount = signal(0);

  pendingCount(): number {
    return this.poolCount();
  }
}
