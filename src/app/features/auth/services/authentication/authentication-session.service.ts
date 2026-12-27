import { HttpErrorResponse } from '@angular/common/http';
import { Service, inject, signal } from '@angular/core';
import { Observable, catchError, finalize, map, of, shareReplay, switchMap, tap, throwError } from 'rxjs';
import type { AuthenticatedUser } from '../../models/authenticated-user';
import type { LoginRequest } from '../../models/login-request';
import { AuthenticationService } from './authentication.service';

export type AuthenticationStatus = 'unknown' | 'loading' | 'anonymous' | 'authenticated';

@Service()
export class AuthenticationSessionService {
  private readonly authentication = inject(AuthenticationService);
  private pendingRequest$: Observable<AuthenticatedUser | null> | null = null;

  readonly currentUser = signal<AuthenticatedUser | null>(null);
  readonly status = signal<AuthenticationStatus>('unknown');

  ensureLoaded(): Observable<AuthenticatedUser | null> {
    if (this.status() === 'authenticated') return of(this.currentUser());
    if (this.status() === 'anonymous') return of(null);
    if (this.pendingRequest$) return this.pendingRequest$;

    this.status.set('loading');
    const request$ = this.authentication.getCurrentUser().pipe(
      map((user) => user as AuthenticatedUser | null),
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          return of(null);
        }

        this.status.set('unknown');
        return throwError(() => error);
      }),
      tap((user) => {
        this.currentUser.set(user);
        this.status.set(user ? 'authenticated' : 'anonymous');
      }),
      finalize(() => {
        if (this.pendingRequest$ === request$) this.pendingRequest$ = null;
      }),
      shareReplay({ bufferSize: 1, refCount: true }),
    );

    this.pendingRequest$ = request$;
    return request$;
  }

  getExternalLoginUrl(provider: 'Google' | 'GitHub'): string {
    return this.authentication.getExternalLoginUrl(provider);
  }

  refreshCurrentUser(): Observable<AuthenticatedUser | null> {
    this.pendingRequest$ = null;
    this.currentUser.set(null);
    this.status.set('unknown');
    return this.ensureLoaded();
  }

  login(request: LoginRequest): Observable<AuthenticatedUser> {
    return this.authentication.login(request).pipe(
      switchMap(() => this.refreshCurrentUser()),
      switchMap((user) => user
        ? of(user)
        : throwError(() => new Error('The login completed without an authenticated session.'))),
    );
  }

  logout(): Observable<void> {
    return this.authentication.logout().pipe(
      tap(() => {
        this.currentUser.set(null);
        this.status.set('anonymous');
      }),
    );
  }
}
