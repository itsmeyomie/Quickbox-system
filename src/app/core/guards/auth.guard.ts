import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { Portal } from '../models';

export const authGuard =
  (portal?: Portal): CanActivateFn =>
  () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const user = auth.user();
    if (!user) {
      return router.createUrlTree(['/login'], { queryParams: { portal: portal ?? 'admin' } });
    }
    if (portal && user.portal !== portal) {
      return router.createUrlTree([auth.getPortalHome(user.portal)]);
    }
    return true;
  };
