import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { environment } from '../environments/environment';
import { DATA_STORE } from './core/data/data-store.interface';
import { MemoryDataStoreService } from './core/data/memory-data-store.service';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideAnimations(),
    ...(environment.dataBackend === 'memory'
      ? [{ provide: DATA_STORE, useExisting: MemoryDataStoreService }]
      : []),
  ],
};
