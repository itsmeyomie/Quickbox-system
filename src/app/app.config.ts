import { ApplicationConfig, DEFAULT_CURRENCY_CODE, LOCALE_ID, provideZoneChangeDetection } from '@angular/core';
import { DATE_PIPE_DEFAULT_OPTIONS } from '@angular/common';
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
    { provide: LOCALE_ID, useValue: environment.locale.defaultBcp47 },
    { provide: DEFAULT_CURRENCY_CODE, useValue: environment.currency.code },
    {
      provide: DATE_PIPE_DEFAULT_OPTIONS,
      useValue: { timezone: environment.defaultTimezone },
    },
    ...(environment.dataBackend === 'memory'
      ? [{ provide: DATA_STORE, useExisting: MemoryDataStoreService }]
      : []),
  ],
};
