import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatCardModule } from '@angular/material/card';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DataService } from '../../../core/services/data.service';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-warehouse-detail',
  standalone: true,
  imports: [DatePipe, MatExpansionModule, MatCardModule, PageHeaderComponent, MatSnackBarModule],
  templateUrl: './warehouse-detail.component.html',
  styleUrl: './warehouse-detail.component.scss',
})
export class WarehouseDetailComponent implements OnInit {
  private readonly data = inject(DataService);
  private readonly route = inject(ActivatedRoute);
  private readonly snack = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  readonly layout = signal<ReturnType<DataService['getWarehouseLayout']>>(null);

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((pm) => {
      const wid = pm.get('id');
      if (!wid) {
        this.layout.set(null);
        this.snack.open('Missing warehouse id', 'Dismiss', { duration: 4000 });
        return;
      }
      const lay = this.data.getWarehouseLayout(wid);
      if (!lay) {
        this.snack.open('Warehouse not found', 'Dismiss', { duration: 4000 });
      }
      this.layout.set(lay);
    });
  }
}
