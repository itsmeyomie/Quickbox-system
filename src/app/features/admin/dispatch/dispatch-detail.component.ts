import { DatePipe } from '@angular/common';
import { SpacedCurrencyPipe as CurrencyPipe } from '../../../shared/spaced-currency.pipe';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { PrintService } from '../../../core/services/print.service';
import { Dispatch, Sale, SALE_STATUS_LABELS, Driver } from '../../../core/models';
import { StatusChipComponent } from '../../../shared/status-chip.component';
import { SaleProductsPipe } from '../../../shared/sale-products.pipe';

@Component({
  selector: 'qbc-dispatch-detail',
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    MatTableModule,
    MatButtonModule,
    MatFormFieldModule,
    MatSelectModule,
    MatCheckboxModule,
    MatSnackBarModule,
    CurrencyPipe,
    DatePipe,
    StatusChipComponent,
    SaleProductsPipe,
  ],
  templateUrl: './dispatch-detail.component.html',
  styleUrl: './dispatch-detail.component.scss',
})
export class DispatchDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(AsyncDataService).api;
  readonly drivers = signal<Driver[]>([]);
  private readonly print = inject(PrintService);
  private readonly fb = inject(FormBuilder);
  private readonly snack = inject(MatSnackBar);

  readonly dispatch = signal<Dispatch | null>(null);
  readonly sales = signal<Sale[]>([]);
  readonly selectedOrderIds = signal<Set<string>>(new Set());
  readonly labels = SALE_STATUS_LABELS;

  readonly driverForm = this.fb.nonNullable.group({ driverId: [''] });

  readonly orderColumns = ['select', 'orderNumber', 'customer', 'phone', 'products', 'zone', 'cod', 'status', 'actions'];
  readonly totalCod = computed(() => this.sales().reduce((s, o) => s + o.codAmount, 0));

  async ngOnInit(): Promise<void> {
    this.drivers.set(await this.data.getDrivers());
    await this.load();
  }

  async load(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id')!;
    const d = await this.data.getDispatch(id);
    if (!d) {
      this.dispatch.set(null);
      this.sales.set([]);
      return;
    }
    this.dispatch.set(d);
    this.sales.set(
      (await Promise.all(d.saleIds.map((sid) => this.data.getSale(sid)))).filter(
        (s): s is Sale => !!s
      )
    );
    this.driverForm.patchValue({ driverId: d.driverId ?? '' });
    this.selectedOrderIds.set(new Set());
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

  async saveDriver(): Promise<void> {
    const d = this.dispatch();
    if (!d) return;
    const driverId = this.driverForm.getRawValue().driverId;
    await this.data.updateDispatch(d.id, { driverId: driverId || undefined });
    await this.load();
    this.snack.open('Driver updated on dispatch', 'OK', { duration: 2500 });
  }

  async closeDispatch(): Promise<void> {
    const d = this.dispatch();
    if (!d || d.status === 'closed') return;
    await this.data.closeDispatch(d.id);
    await this.load();
    this.snack.open('Dispatch closed', 'OK', { duration: 2500 });
  }

  async undispatchSelected(): Promise<void> {
    const ids = [...this.selectedOrderIds()];
    if (!ids.length) {
      this.snack.open('Select orders to undispatch', 'OK', { duration: 2500 });
      return;
    }
    const n = await this.data.undispatchSales(ids);
    this.snack.open(`Removed ${n} order(s) from dispatch`, 'OK', { duration: 3000 });
    await this.load();
  }

  printManifest(): void {
    const d = this.dispatch();
    if (!d) return;
    this.print.openDispatchList(d.id, { autoPrint: true });
  }

  async downloadPdf(): Promise<void> {
    const d = this.dispatch();
    if (!d) return;
    if (await this.print.downloadDispatchPdf(d.id)) {
      this.snack.open('Dispatch PDF downloaded', 'OK', { duration: 2500 });
    }
  }

  async downloadExcel(): Promise<void> {
    const d = this.dispatch();
    if (!d) return;
    if (await this.print.downloadDispatchExcel(d.id)) {
      this.snack.open('Dispatch Excel downloaded', 'OK', { duration: 2500 });
    }
  }

  async zoneCountsPdf(): Promise<void> {
    const d = this.dispatch();
    if (!d) return;
    if (await this.print.downloadDispatchZoneCountsPdf(d.id)) {
      this.snack.open('Zone counts PDF downloaded', 'OK', { duration: 2500 });
    }
  }

  async waybillsPdf(): Promise<void> {
    const d = this.dispatch();
    if (!d) return;
    const n = await this.print.downloadWaybillsPdf(d.saleIds);
    if (n) this.snack.open(`Downloaded ${n} waybill PDF(s)`, 'OK', { duration: 3000 });
  }

  printWaybills(): void {
    const d = this.dispatch();
    if (!d) return;
    this.print.openWaybills(d.saleIds, { autoPrint: true });
  }
}
