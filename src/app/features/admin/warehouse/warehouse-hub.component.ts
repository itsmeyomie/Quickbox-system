import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DataService } from '../../../core/services/data.service';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-warehouse-hub',
  standalone: true,
  imports: [RouterLink, MatIconModule, PageHeaderComponent, MatSnackBarModule],
  templateUrl: './warehouse-hub.component.html',
  styleUrl: './warehouse-hub.component.scss',
})
export class WarehouseHubComponent {
  readonly data = inject(DataService);
  private readonly snack = inject(MatSnackBar);

  constructor() {
    void this.snack;
  }
}
