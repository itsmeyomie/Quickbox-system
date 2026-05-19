import { CurrencyPipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { DataService } from '../../../core/services/data.service';
import { DashboardStats } from '../../../core/models';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-admin-dashboard',
  standalone: true,
  imports: [CurrencyPipe, RouterLink, MatIconModule, PageHeaderComponent],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.scss',
})
export class AdminDashboardComponent implements OnInit {
  private readonly data = inject(DataService);
  readonly stats = signal<DashboardStats | null>(null);

  ngOnInit(): void {
    this.stats.set(this.data.getDashboardStats());
  }
}
