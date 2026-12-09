import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DataService } from '../../../core/services/data.service';
import { MemoryDbStats } from '../../../core/data/memory-db.schema';
import { environment } from '../../../../environments/environment';
import { BrandThemeService, DEFAULT_BRAND } from '../../../core/services/brand-theme.service';
import { PageHeaderComponent } from '../../../shared/page-header.component';

@Component({
  selector: 'qbc-settings-page',
  standalone: true,
  imports: [DatePipe, MatButtonModule, MatSnackBarModule, PageHeaderComponent],
  templateUrl: './settings-page.component.html',
  styleUrl: './settings-page.component.scss',
})
export class SettingsPageComponent implements OnInit {
  private readonly data = inject(DataService);
  private readonly snack = inject(MatSnackBar);
  readonly brand = inject(BrandThemeService);
  readonly presets = ['#f26522', '#2563eb', '#059669', '#7c3aed', '#e11d48', '#0f766e', '#d97706', '#0f172a'];
  readonly defaultBrand = DEFAULT_BRAND;

  readonly org = this.data.getOrg();
  readonly dataBackend = environment.dataBackend;
  readonly demoMode = environment.useDemoMode;
  readonly backendInfo = signal(this.data.getDataBackendInfo());
  readonly memoryStats = signal<MemoryDbStats | null>(null);
  readonly clientCache = signal(this.data.getClientCacheStats());

  pickColour(value: string): void {
    if (!this.brand.set(value)) this.snack.open('Enter a colour like #2563eb', 'OK', { duration: 3000 });
  }

  ngOnInit(): void {
    this.refreshStats();
  }

  refreshStats(): void {
    this.backendInfo.set(this.data.getDataBackendInfo());
    this.memoryStats.set(this.data.memory?.getMemoryStats() ?? null);
    this.clientCache.set(this.data.getClientCacheStats());
  }

  reset(): void {
    if (confirm('Reset in-memory database to demo seed?')) {
      this.data.resetDemo();
    }
  }

  reseed(): void {
    if (confirm('Reload demo seed data?')) {
      this.data.reseedMemory();
    }
  }

  clear(): void {
    if (confirm('Clear ALL in-memory data? This cannot be undone.')) {
      this.data.clearMemory();
    }
  }

  exportDb(): void {
    const json = this.data.exportMemoryJson();
    if (!json) return;
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qbc-memory-db-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.snack.open('Database exported', 'OK', { duration: 2000 });
  }

  importDb(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          this.data.importMemoryJson(String(reader.result));
          this.refreshStats();
          this.snack.open('Database imported', 'OK', { duration: 2000 });
          setTimeout(() => location.reload(), 500);
        } catch (e) {
          this.snack.open((e as Error).message, 'Dismiss', { duration: 4000 });
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }
}
