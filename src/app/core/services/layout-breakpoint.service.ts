import { BreakpointObserver } from '@angular/cdk/layout';
import { inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs/operators';

/** Shared mobile breakpoint (matches layout SCSS). */
export const MOBILE_BREAKPOINT = '(max-width: 768px)';

@Injectable({ providedIn: 'root' })
export class LayoutBreakpointService {
  private readonly observer = inject(BreakpointObserver);

  readonly isMobile = toSignal(
    this.observer.observe(MOBILE_BREAKPOINT).pipe(map((state) => state.matches)),
    { initialValue: typeof window !== 'undefined' && window.matchMedia(MOBILE_BREAKPOINT).matches }
  );
}
