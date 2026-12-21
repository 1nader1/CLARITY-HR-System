import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth';

/** Blocks a route unless the user holds a valid (unexpired) token. */
export const authGuard: CanActivateFn = () => {
  const router = inject(Router);
  const auth = inject(AuthService);

  if (auth.hasValidToken()) {
    return true;
  }

  auth.logout();
  return router.createUrlTree(['/login']);
};

/** Blocks a route unless the signed-in user has one of the given roles. The API enforces the same rules. */
export const roleGuard = (...allowed: string[]): CanActivateFn => () => {
  const router = inject(Router);
  const auth = inject(AuthService);

  if (!auth.hasValidToken()) {
    auth.logout();
    return router.createUrlTree(['/login']);
  }

  return allowed.includes(auth.getRole()) ? true : router.createUrlTree(['/employees']);
};
