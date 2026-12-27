import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import type { UserType } from '../models/authenticated-user';
import { AuthorizationService } from '../services/authorization/authorization.service';
import { AuthenticationSessionService } from '../services/authentication/authentication-session.service';

export const authenticatedGuard: CanActivateFn = (_route, state) => {
  const session = inject(AuthenticationSessionService);
  const router = inject(Router);

  return session.ensureLoaded().pipe(
    map((user) => user
      ? true
      : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } })),
    catchError(() => of(router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url, error: 'session_unavailable' },
    }))),
  );
};

export const userTypeGuard: CanActivateFn = (route) => {
  const session = inject(AuthenticationSessionService);
  const authorization = inject(AuthorizationService);
  const router = inject(Router);
  const allowedTypes = route.data['userTypes'] as readonly UserType[] | undefined;

  return session.ensureLoaded().pipe(
    map((user) => {
      if (!user) return router.createUrlTree(['/login']);
      if (allowedTypes && authorization.canAccessUserType(user, allowedTypes)) return true;
      return router.createUrlTree(['/login'], { queryParams: { error: 'access_denied' } });
    }),
    catchError(() => of(router.createUrlTree(['/login'], {
      queryParams: { error: 'session_unavailable' },
    }))),
  );
};
