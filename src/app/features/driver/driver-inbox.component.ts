import { CurrencyPipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AuthService } from '../../core/services/auth.service';
import { DataService } from '../../core/services/data.service';
import { SALE_STATUS_LABELS, Sale, SaleStatus } from '../../core/models';
import { StatusChipComponent } from '../../shared/status-chip.component';
import { PageHeaderComponent } from '../../shared/page-header.component';
import { ContactActionsComponent } from '../../shared/contact-actions.component';
import { SaleProductsPipe } from '../../shared/sale-products.pipe';

@Component({
  selector: 'qbc-driver-inbox',
  standalone: true,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatSnackBarModule,
    CurrencyPipe,
    StatusChipComponent,
    PageHeaderComponent,
    ContactActionsComponent,
    SaleProductsPipe,
  ],
  templateUrl: './driver-inbox.component.html',
})
export class DriverInboxComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly data = inject(DataService);
  private readonly snack = inject(MatSnackBar);
  readonly orders = signal<Sale[]>([]);
  readonly labels = SALE_STATUS_LABELS;

  ngOnInit(): void {
    this.refresh();
  }

  refresh(): void {
    const driverId = this.auth.user()?.driverId;
    if (!driverId) return;
    this.orders.set(
      this.data.getSales({ driverId }).filter((s) =>
        ['dispatched', 'out_for_delivery', 'confirmed', 'packed'].includes(s.status)
      )
    );
  }

  advance(sale: Sale, next: SaleStatus): void {
    try {
      this.data.updateSaleStatus(sale.id, next);
      this.snack.open(`Updated to ${this.labels[next]}`, 'OK', { duration: 2000 });
      this.refresh();
    } catch (e) {
      this.snack.open((e as Error).message, 'Dismiss', { duration: 4000 });
    }
  }
}
