import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { AsyncDataService } from '../../../core/services/async-data.service';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-integrations-hub',
  standalone: true,
  imports: [RouterLink, MatIconModule, PageHeaderComponent, MatSnackBarModule],
  templateUrl: './integrations-hub.component.html',
  styleUrl: './integrations-hub.component.scss',
})
export class IntegrationsHubComponent {
  private readonly data = inject(AsyncDataService).api;
  readonly counts = signal({ shopify: 0, woocommerce: 0, google_sheets: 0, webhook: 0, rest_api: 0 });
  private readonly snack = inject(MatSnackBar);

  readonly docsPath = 'docs/BULK-API.md';

  constructor() {
    void this.snack;
    void this.load();
  }

  private async load(): Promise<void> {
    const types = ['shopify', 'woocommerce', 'google_sheets', 'webhook', 'rest_api'] as const;
    const out = { ...this.counts() };
    for (const t of types) out[t] = (await this.data.getIntegrations(t)).length;
    this.counts.set(out);
  }
}
