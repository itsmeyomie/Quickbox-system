import { DatePipe } from '@angular/common';
import { SpacedCurrencyPipe as CurrencyPipe } from '../../../shared/spaced-currency.pipe';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { FormsModule } from '@angular/forms';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { PrintService } from '../../../core/services/print.service';
import { ALLOWED_TRANSITIONS, Driver, SALE_STATUS_LABELS, Sale, SaleStatus } from '../../../core/models';
import { StatusChipComponent } from '../../../shared/status-chip.component';
import { ContactActionsComponent } from '../../../shared/contact-actions.component';

@Component({
  selector: 'qbc-order-detail',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    DatePipe,
    FormsModule,
    MatButtonModule,
    MatSelectModule,
    MatFormFieldModule,
    MatSnackBarModule,
    StatusChipComponent,
    ContactActionsComponent,
  ],
  templateUrl: './order-detail.component.html',
  styleUrl: './order-detail.component.scss',
})
export class OrderDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(AsyncDataService).api;
  private readonly print = inject(PrintService);
  private readonly snack = inject(MatSnackBar);

  readonly sale = signal<Sale | null>(null);
  readonly labels = SALE_STATUS_LABELS;
  readonly drivers = signal<Driver[]>([]);
  nextStatus: SaleStatus | '' = '';
  selectedDriver = '';

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id')!;
    this.drivers.set(await this.data.getDrivers());
    this.sale.set((await this.data.getSale(id)) ?? null);
    this.selectedDriver = this.sale()?.assignedDriverId ?? '';
  }

  allowedNext(): SaleStatus[] {
    const s = this.sale();
    return s ? ALLOWED_TRANSITIONS[s.status] : [];
  }

  async updateStatus(): Promise<void> {
    const s = this.sale();
    if (!s || !this.nextStatus) return;
    try {
      const updated = await this.data.updateSaleStatus(s.id, this.nextStatus);
      if (updated) {
        this.sale.set(updated);
        this.nextStatus = '';
        this.snack.open('Status updated', 'OK', { duration: 2000 });
      }
    } catch (e) {
      this.snack.open((e as Error).message, 'Dismiss', { duration: 4000 });
    }
  }

  async assignDriver(): Promise<void> {
    const s = this.sale();
    if (!s || !this.selectedDriver) return;
    const updated = await this.data.assignDriver(s.id, this.selectedDriver);
    if (updated) {
      this.sale.set(updated);
      this.snack.open('Driver assigned', 'OK', { duration: 2000 });
    }
  }

  printWaybill(): void {
    const s = this.sale();
    if (!s) return;
    this.print.openWaybills([s.id], { autoPrint: true });
  }

  async downloadWaybillPdf(): Promise<void> {
    const s = this.sale();
    if (!s) return;
    const n = await this.print.downloadWaybillsPdf([s.id]);
    if (n) this.snack.open('Waybill PDF downloaded', 'OK', { duration: 2500 });
  }
}
