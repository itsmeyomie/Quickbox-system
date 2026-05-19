import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DataService } from '../../../core/services/data.service';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-integrations-hub',
  standalone: true,
  imports: [RouterLink, MatIconModule, PageHeaderComponent, MatSnackBarModule],
  templateUrl: './integrations-hub.component.html',
  styleUrl: './integrations-hub.component.scss',
})
export class IntegrationsHubComponent {
  readonly data = inject(DataService);
  private readonly snack = inject(MatSnackBar);

  readonly docsPath = 'docs/BULK-API.md';

  constructor() {
    void this.snack;
  }
}
