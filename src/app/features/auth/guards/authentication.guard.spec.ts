import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom, of, throwError } from 'rxjs';
import { authenticatedGuard, userTypeGuard } from './authentication.guard';
import { AuthenticationSessionService } from '../services/authentication/authentication-session.service';
import { AuthorizationService } from '../services/authorization/authorization.service';
import type { AuthenticatedUser } from '../models/authenticated-user';

describe('authentication guards', () => {
  const user: AuthenticatedUser = {
    id: 'user-1', email: 'user@example.test', name: 'User', roles: ['Member'], userType: 'Member',
  };
  let session: { ensureLoaded: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    session = { ensureLoaded: vi.fn() };
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: AuthenticationSessionService, useValue: session },
      AuthorizationService,
    ] });
  });

  it('allows authenticated routes when a user session exists', async () => {
    session.ensureLoaded.mockReturnValue(of(user));
    const result = TestBed.runInInjectionContext(() => authenticatedGuard({} as never, { url: '/customers' } as never));
    await expect(firstValueFrom(result as import('rxjs').Observable<unknown>)).resolves.toBe(true);
  });

  it('redirects anonymous users to login with the original return URL', async () => {
    session.ensureLoaded.mockReturnValue(of(null));
    const result = TestBed.runInInjectionContext(() => authenticatedGuard({} as never, { url: '/customers' } as never));
    const tree = await firstValueFrom(result as import('rxjs').Observable<import('@angular/router').UrlTree>);

    expect(TestBed.inject(Router).serializeUrl(tree as ReturnType<Router['createUrlTree']>))
      .toContain('returnUrl=%2Fcustomers');
  });

  it('redirects when session lookup fails and marks session as unavailable', async () => {
    session.ensureLoaded.mockReturnValue(throwError(() => new Error('offline')));
    const result = TestBed.runInInjectionContext(() => authenticatedGuard({} as never, { url: '/customers' } as never));
    const tree = await firstValueFrom(result as import('rxjs').Observable<import('@angular/router').UrlTree>);

    expect(TestBed.inject(Router).serializeUrl(tree as ReturnType<Router['createUrlTree']>))
      .toContain('session_unavailable');
  });

  it('allows a user whose type is in route data', async () => {
    session.ensureLoaded.mockReturnValue(of(user));
    const result = TestBed.runInInjectionContext(() => userTypeGuard({ data: { userTypes: ['Member'] } } as never, {} as never));
    await expect(firstValueFrom(result as import('rxjs').Observable<unknown>)).resolves.toBe(true);
  });

  it('redirects anonymous users from user-type routes', async () => {
    session.ensureLoaded.mockReturnValue(of(null));
    const result = TestBed.runInInjectionContext(() => userTypeGuard({ data: { userTypes: ['Member'] } } as never, {} as never));
    const tree = await firstValueFrom(result as import('rxjs').Observable<import('@angular/router').UrlTree>);
    expect(TestBed.inject(Router).serializeUrl(tree as ReturnType<Router['createUrlTree']>)).toContain('/login');
  });

  it('redirects users with a disallowed type', async () => {
    session.ensureLoaded.mockReturnValue(of(user));
    const result = TestBed.runInInjectionContext(() => userTypeGuard({ data: { userTypes: ['PlatformAdmin'] } } as never, {} as never));
    const tree = await firstValueFrom(result as import('rxjs').Observable<import('@angular/router').UrlTree>);
    expect(TestBed.inject(Router).serializeUrl(tree as ReturnType<Router['createUrlTree']>)).toContain('access_denied');
  });

  it('redirects when user-type session lookup fails', async () => {
    session.ensureLoaded.mockReturnValue(throwError(() => new Error('offline')));
    const result = TestBed.runInInjectionContext(() => userTypeGuard({ data: { userTypes: ['Member'] } } as never, {} as never));
    const tree = await firstValueFrom(result as import('rxjs').Observable<import('@angular/router').UrlTree>);
    expect(TestBed.inject(Router).serializeUrl(tree as ReturnType<Router['createUrlTree']>)).toContain('session_unavailable');
  });
});
