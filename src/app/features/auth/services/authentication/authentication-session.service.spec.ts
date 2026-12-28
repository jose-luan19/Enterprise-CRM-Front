import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { AuthenticationSessionService } from './authentication-session.service';
import { AuthenticationService } from './authentication.service';
import { firstValueFrom, of, Subject, throwError } from 'rxjs';
import type { AuthenticatedUser } from '../../models/authenticated-user';

describe('AuthenticationSessionService', () => {
  const user: AuthenticatedUser = {
    id: 'user-1', email: 'user@example.test', name: 'Example User', roles: ['Member'], userType: 'Member',
  };
  let authentication: {
    getCurrentUser: ReturnType<typeof vi.fn>;
    getExternalLoginUrl: ReturnType<typeof vi.fn>;
    login: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
  };
  let service: AuthenticationSessionService;

  beforeEach(() => {
    authentication = {
      getCurrentUser: vi.fn(), getExternalLoginUrl: vi.fn(), login: vi.fn(), logout: vi.fn(),
    };
    TestBed.configureTestingModule({ providers: [
      AuthenticationSessionService,
      { provide: AuthenticationService, useValue: authentication },
    ] });
    service = TestBed.inject(AuthenticationSessionService);
  });

  it('loads and caches the current authenticated user', async () => {
    authentication.getCurrentUser.mockReturnValue(of(user));

    await expect(firstValueFrom(service.ensureLoaded())).resolves.toEqual(user);
    await expect(firstValueFrom(service.ensureLoaded())).resolves.toEqual(user);

    expect(service.currentUser()).toEqual(user);
    expect(service.status()).toBe('authenticated');
    expect(authentication.getCurrentUser).toHaveBeenCalledTimes(1);
  });

  it('deduplicates concurrent user-session requests', async () => {
    const request = new Subject<AuthenticatedUser>();
    authentication.getCurrentUser.mockReturnValue(request.asObservable());
    const first = firstValueFrom(service.ensureLoaded());
    const second = firstValueFrom(service.ensureLoaded());

    request.next(user);
    request.complete();

    await expect(first).resolves.toEqual(user);
    await expect(second).resolves.toEqual(user);
    expect(authentication.getCurrentUser).toHaveBeenCalledTimes(1);
  });

  it('treats an unauthorized current-user response as anonymous', async () => {
    authentication.getCurrentUser.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));

    await expect(firstValueFrom(service.ensureLoaded())).resolves.toBeNull();
    expect(service.status()).toBe('anonymous');
    expect(service.currentUser()).toBeNull();
  });

  it('leaves status unknown and propagates non-401 session errors', async () => {
    const error = new HttpErrorResponse({ status: 503 });
    authentication.getCurrentUser.mockReturnValue(throwError(() => error));

    await expect(firstValueFrom(service.ensureLoaded())).rejects.toBe(error);
    expect(service.status()).toBe('unknown');
  });

  it('refreshes the session after successful login and returns the user', async () => {
    authentication.login.mockReturnValue(of(undefined));
    authentication.getCurrentUser.mockReturnValue(of(user));

    await expect(firstValueFrom(service.login({ email: user.email!, password: 'Strong1!' }))).resolves.toEqual(user);
    expect(authentication.login).toHaveBeenCalledOnce();
    expect(service.status()).toBe('authenticated');
  });

  it('reports an error when login does not establish a session', async () => {
    authentication.login.mockReturnValue(of(undefined));
    authentication.getCurrentUser.mockReturnValue(of(null));

    await expect(firstValueFrom(service.login({ email: 'user@example.test', password: 'Strong1!' })))
      .rejects.toThrow('The login completed without an authenticated session.');
  });

  it('clears session state after successful logout', async () => {
    service.currentUser.set(user);
    service.status.set('authenticated');
    authentication.logout.mockReturnValue(of(undefined));

    await firstValueFrom(service.logout());

    expect(service.currentUser()).toBeNull();
    expect(service.status()).toBe('anonymous');
  });

  it('delegates external provider URL generation', () => {
    authentication.getExternalLoginUrl.mockReturnValue('https://auth.example.test/Google');

    expect(service.getExternalLoginUrl('Google')).toBe('https://auth.example.test/Google');
    expect(authentication.getExternalLoginUrl).toHaveBeenCalledWith('Google');
  });
});
