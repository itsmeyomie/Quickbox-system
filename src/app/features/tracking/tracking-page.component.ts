import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { DataService } from '../../core/services/data.service';
import { SALE_STATUS_LABELS, Sale } from '../../core/models';
import { StatusChipComponent } from '../../shared/status-chip.component';
import { BRAND } from '../../core/brand.constants';
import { BrandLogoComponent } from '../../shared/brand-logo.component';

@Component({
  selector: 'qbc-tracking-page',
  standalone: true,
  imports: [DatePipe, StatusChipComponent, BrandLogoComponent],
  templateUrl: './tracking-page.component.html',
  styleUrl: './tracking-page.component.scss',
})
export class TrackingPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(DataService);
  readonly sale = signal<Sale | null>(null);
  readonly labels = SALE_STATUS_LABELS;
  readonly brand = BRAND;

  ngOnInit(): void {
    const token = this.route.snapshot.paramMap.get('token');
    if (token) {
      this.sale.set(this.data.getSaleByToken(token) ?? null);
    }
  }
}
