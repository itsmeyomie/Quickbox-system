import { Injectable, inject } from '@angular/core';
import { DataService } from './data.service';

/** Same methods as T, but every one returns a Promise. Non-method members are dropped. */
export type Async<T> = {
  [K in keyof T as T[K] extends (...args: never[]) => unknown ? K : never]: T[K] extends (
    ...args: infer A
  ) => infer R
    ? (...args: A) => Promise<Awaited<R>>
    : never;
};

/**
 * D-2 migration bridge.
 *
 * Screens move to this asynchronous API one page at a time. Today each call is served by the
 * synchronous in-memory `DataService`; when the data layer underneath becomes truly asynchronous
 * (Firebase, Supabase) nothing in a migrated screen has to change.
 *
 * Rules for migrated screens: never read the result synchronously, always `await`, and show
 * errors from rejected promises (a thrown business-rule error becomes a rejection here).
 */
@Injectable({ providedIn: 'root' })
export class AsyncDataService {
  private readonly inner = inject(DataService);

  /** Promise-returning view of every DataService method. */
  readonly api: Async<DataService> = new Proxy({} as Async<DataService>, {
    get: (_target, name: string | symbol) => {
      const member = (this.inner as unknown as Record<string | symbol, unknown>)[name];
      if (typeof member !== 'function') return undefined;
      return (...args: unknown[]) =>
        new Promise((resolve, reject) => {
          // Defer so callers can never depend on synchronous completion.
          queueMicrotask(() => {
            try {
              resolve((member as (...a: unknown[]) => unknown).apply(this.inner, args));
            } catch (e) {
              reject(e);
            }
          });
        });
    },
  });
}
