import { DatePipe } from '@angular/common';
import { SpacedCurrencyPipe as CurrencyPipe } from '../../../shared/spaced-currency.pipe';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { PrintService } from '../../../core/services/print.service';
import { Sale, Driver } from '../../../core/models';
import { StatusChipComponent } from '../../../shared/status-chip.component';
import { SaleProductsPipe } from '../../../shared/sale-products.pipe';

@Component({
  selector: 'qbc-dispatch-create',
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    MatTableModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatSnackBarModule,
    CurrencyPipe,
    DatePipe,
    StatusChipComponent,
    SaleProductsPipe,
  ],
  templateUrl: './dispatch-create.component.html',
  styleUrl: './dispatch-create.component.scss',
})
export class DispatchCreateComponent implements OnInit {
  private readonly data = inject(AsyncDataService).api;
  readonly drivers = signal<Driver[]>([]);
  private readonly print = inject(PrintService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly snack = inject(MatSnackBar);

  readonly pool = signal<Sale[]>([]);
  readonly zones = signal<string[]>([]);
  readonly selectedOrderIds = signal<Set<string>>(new Set());

  readonly search = new FormControl('');
  readonly zoneFilter = new FormControl('');
  readonly scheduledFilter = new FormControl('');

  readonly form = this.fb.nonNullable.group({
    name: ['Morning Run', Validators.required],
    date: [new Date().toISOString().slice(0, 10), Validators.required],
    zone: [''],
    driverId: [''],
  });

  readonly orderColumns = [
    'select',
    'orderNumber',
    'customer',
    'phone',
    'products',
    'zone',
    'merchant',
    'cod',
    'scheduled',
    'status',
  ];

  readonly selectedCount = computed(() => this.selectedOrderIds().size);
  readonly selectedCod = computed(() => {
    const ids = this.selectedOrderIds();
    return this.pool().filter((o) => ids.has(o.id)).reduce((s, o) => s + o.codAmount, 0);
  });

  async ngOnInit(): Promise<void> {
    this.zones.set(await this.data.getDistinctZones());
    this.drivers.set(await this.data.getDrivers());
    await this.refreshPool();
    this.search.valueChanges.subscribe(() => void this.refreshPool());
    this.zoneFilter.valueChanges.subscribe(() => void this.refreshPool());
    this.scheduledFilter.valueChanges.subscribe(() => void this.refreshPool());
  }

  async refreshPool(): Promise<void> {
    this.pool.set(
      await this.data.getDispatchPool({
        zone: this.zoneFilter.value || undefined,
        search: this.search.value || undefined,
        scheduledDate: this.scheduledFilter.value || undefined,
      })
    );
    const valid = new Set(this.pool().map((o) => o.id));
    const next = new Set([...this.selectedOrderIds()].filter((id) => valid.has(id)));
    this.selectedOrderIds.set(next);
  }

  isSelected(id: string): boolean {
    return this.selectedOrderIds().has(id);
  }

  toggleOrder(id: string, checked: boolean): void {
    const set = new Set(this.selectedOrderIds());
    if (checked) set.add(id);
    else set.delete(id);
    this.selectedOrderIds.set(set);
  }

  toggleAll(checked: boolean): void {
    if (checked) {
      this.selectedOrderIds.set(new Set(this.pool().map((o) => o.id)));
    } else {
      this.selectedOrderIds.set(new Set());
    }
  }

  allSelected(): boolean {
    const pool = this.pool();
    return pool.length > 0 && pool.every((o) => this.selectedOrderIds().has(o.id));
  }

  selectByZone(): void {
    const zone = this.form.controls.zone.value?.trim();
    if (!zone) {
      this.snack.open('Enter a zone on the dispatch form first', 'OK', { duration: 2500 });
      return;
    }
    const ids = this.pool().filter((o) => o.zone === zone).map((o) => o.id);
    this.selectedOrderIds.set(new Set([...this.selectedOrderIds(), ...ids]));
  }

  async zoneCountsPdf(): Promise<void> {
    const ids = [...this.selectedOrderIds()];
    if (!ids.length) {
      this.snack.open('Select orders for zone counts', 'OK', { duration: 2500 });
      return;
    }
    if (await this.print.downloadZoneCountsPdf(ids, 'Dispatch pool — zone counts')) {
      this.snack.open('Zone counts PDF downloaded', 'OK', { duration: 2500 });
    }
  }

  async waybillsPdf(): Promise<void> {
    const ids = [...this.selectedOrderIds()];
    if (!ids.length) return;
    const n = await this.print.downloadWaybillsPdf(ids);
    if (n) this.snack.open(`Downloaded ${n} waybill PDF(s)`, 'OK', { duration: 3000 });
  }

  printWaybills(): void {
    const ids = [...this.selectedOrderIds()];
    if (!ids.length) return;
    this.print.openWaybills(ids, { autoPrint: true });
  }

  async createDispatch(): Promise<void> {
    const ids = [...this.selectedOrderIds()];
    if (!ids.length) {
      this.snack.open('Select at least one order', 'OK', { duration: 2500 });
      return;
    }
    const v = this.form.getRawValue();
    const dispatch = await this.data.createDispatch({
      name: v.name,
      date: v.date,
      zone: v.zone || undefined,
      driverId: v.driverId || undefined,
      saleIds: ids,
    });
    this.snack.open('Dispatch created', 'OK', { duration: 2500 });
    void this.router.navigate(['/admin/dispatch', dispatch.id]);
  }
}
