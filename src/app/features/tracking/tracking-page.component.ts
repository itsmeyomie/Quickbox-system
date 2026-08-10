import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { environment } from '../../../environments/environment';
import { DataService } from '../../core/services/data.service';
import { SALE_STATUS_LABELS, Sale } from '../../core/models';
import { StatusChipComponent } from '../../shared/status-chip.component';
import { BRAND } from '../../core/brand.constants';
import { BrandLogoComponent } from '../../shared/brand-logo.component';
import { MpesaStkPanelComponent } from '../../shared/mpesa-stk-panel.component';
import { SaleProductsPipe } from '../../shared/sale-products.pipe';

@Component({
  selector: 'qbc-tracking-page',
  standalone: true,
  imports: [DatePipe, StatusChipComponent, BrandLogoComponent, MpesaStkPanelComponent, SaleProductsPipe],
  templateUrl: './tracking-page.component.html',
  styleUrl: './tracking-page.component.scss',
})
export class TrackingPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(DataService);
  readonly sale = signal<Sale | null>(null);
  readonly labels = SALE_STATUS_LABELS;
  readonly brand = BRAND;
  readonly stkEnabled = environment.mpesa.stkUiEnabled;

  readonly codDue = computed(() => {
    const s = this.sale();
    return s && this.stkEnabled ? this.data.codBalanceDue(s) : 0;
  });

  ngOnInit(): void {
    const token = this.route.snapshot.paramMap.get('token');
    if (token) {
      this.sale.set(this.data.getSaleByToken(token) ?? null);
    }
  }
}
