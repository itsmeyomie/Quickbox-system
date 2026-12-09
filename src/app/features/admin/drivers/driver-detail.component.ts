import { DatePipe } from '@angular/common';
import { SpacedCurrencyPipe as CurrencyPipe } from '../../../shared/spaced-currency.pipe';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { Driver, Sale } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';
import { SaleProductsPipe } from '../../../shared/sale-products.pipe';

@Component({
  selector: 'qbc-driver-detail',
  standalone: true,
  imports: [
    PageHeaderComponent,
    MatCardModule,
    MatSlideToggleModule,
    MatTableModule,
    RouterLink,
    CurrencyPipe,
    DatePipe,
    MatSnackBarModule,
    SaleProductsPipe,
  ],
  templateUrl: './driver-detail.component.html',
  styleUrl: './driver-detail.component.scss',
})
export class DriverDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(AsyncDataService).api;
  private readonly snack = inject(MatSnackBar);

  readonly driver = signal<Driver | undefined>(undefined);
  readonly assignedOrders = signal<Sale[]>([]);
  readonly columns = ['orderNumber', 'customer', 'phone', 'products', 'status', 'cod', 'scheduled'];

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.driver.set(await this.data.getDriver(id));
    const sales = await this.data.getSales({ driverId: id });
    this.assignedOrders.set(
      [...sales].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    );
  }

  async toggleActive(): Promise<void> {
    const d = this.driver();
    if (!d) return;
    await this.data.toggleDriverActive(d.id);
    this.driver.set(await this.data.getDriver(d.id));
    this.snack.open('Driver status updated', 'OK', { duration: 2000 });
  }
}
