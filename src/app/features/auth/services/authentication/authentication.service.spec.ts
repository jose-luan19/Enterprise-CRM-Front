import { HttpErrorResponse } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AppConfig, provideAppConfig } from '@core/config/app-config';
import { provideHttpFoundation } from '@core/http/http-providers';
import { ANTIFORGERY_HEADER_NAME } from '@features/auth/services/security/antiforgery.service';
import { ConfirmEmailRequest } from '@features/auth/models/confirm-email-request';
import { LoginRequest } from '@features/auth/models/login-request';
import { RegisterRequest } from '@features/auth/models/register-request';
import { ResendEmailConfirmationRequest } from '@features/auth/models/resend-email-confirmation-request';
import { AuthenticationService } from '@features/auth/services/authentication/authentication.service';

describe('AuthenticationService', () => {
  const mockConfig: AppConfig = {
    production: false,
    apiBaseUrl: 'https://api.example.test',
    authBaseUrl: 'https://auth.example.test',
    oidc: {
      authority: 'https://auth.example.test/',
      clientId: 'enterprise-crm-angular',
      redirectUri: 'https://app.example.test/auth/callback',
      postLogoutRedirectUri: 'https://app.example.test/',
      scope: 'openid profile email offline_access crm_api',
    },
  };

  let service: AuthenticationService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideAppConfig(mockConfig),
        provideHttpFoundation(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(AuthenticationService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  function flushAntiforgery(token: string) {
    const csrfReq = httpMock.expectOne('https://auth.example.test/Authentication/antiforgery');
    expect(csrfReq.request.method).toBe('GET');
    expect(csrfReq.request.withCredentials).toBe(true);
    csrfReq.flush({ requestToken: token });
  }

  it('logs in with antiforgery header, credentials, and exact payload on 204', () => {
    const payload: LoginRequest = {
      email: 'user@example.test',
      password: 'Password!1',
    };
    let completed = false;

    service.login(payload).subscribe({
      next: (value) => expect(value).toBeNull(),
      complete: () => (completed = true),
    });

    flushAntiforgery('csrf-login');

    const req = httpMock.expectOne('https://auth.example.test/Authentication/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.headers.get(ANTIFORGERY_HEADER_NAME)).toBe('csrf-login');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('propagates 401 errors on login without turning them into success', () => {
    let receivedError: unknown;

    service.login({ email: 'bad@example.test', password: 'wrong' }).subscribe({
      error: (err) => (receivedError = err),
    });

    flushAntiforgery('csrf-login');

    const req = httpMock.expectOne('https://auth.example.test/Authentication/login');
    req.flush(
      { message: 'Invalid email or password.' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(receivedError).toBeInstanceOf(HttpErrorResponse);
    expect((receivedError as HttpErrorResponse).status).toBe(401);
  });

  it('gets the current user with credentials', () => {
    let receivedUser: unknown;

    service.getCurrentUser().subscribe({
      next: (user) => (receivedUser = user),
    });

    const req = httpMock.expectOne('https://auth.example.test/Authentication/me');
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBe(true);
    req.flush({
      id: 'user-1',
      email: 'user@example.test',
      name: 'User',
      roles: [],
      userType: 'Member',
    });

    expect(receivedUser).toEqual({
      id: 'user-1',
      email: 'user@example.test',
      name: 'User',
      roles: [],
      userType: 'Member',
    });
  });

  it('builds external login URLs with the login return path', () => {
    expect(service.getExternalLoginUrl('Google')).toBe(
      'https://auth.example.test/ExternalAuthentication/Google?returnUrl=%2Flogin',
    );
    expect(service.getExternalLoginUrl('GitHub')).toBe(
      'https://auth.example.test/ExternalAuthentication/GitHub?returnUrl=%2Flogin',
    );
  });

  it('registers with antiforgery header, credentials, and exact payload on 204', () => {
    const payload: RegisterRequest = {
      firstName: 'Luan',
      lastName: 'Costa',
      email: 'luan@example.test',
      password: 'Password!1',
      organizationName: 'LuanCRM',
      document: '12345678000199',
    };
    let completed = false;

    service.register(payload).subscribe({
      complete: () => (completed = true),
    });

    flushAntiforgery('csrf-register');

    const req = httpMock.expectOne('https://auth.example.test/Authentication/register');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.headers.get(ANTIFORGERY_HEADER_NAME)).toBe('csrf-register');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('logs out with antiforgery header and credentials, and fetches a fresh token after login', () => {
    service.login({ email: 'user@example.test', password: 'Password!1' }).subscribe();
    flushAntiforgery('csrf-anon');
    httpMock
      .expectOne('https://auth.example.test/Authentication/login')
      .flush(null, { status: 204, statusText: 'No Content' });

    let loggedOut = false;
    service.logout().subscribe({
      complete: () => (loggedOut = true),
    });

    // After login succeeded, cached token must have been cleared so logout gets a fresh token
    flushAntiforgery('csrf-auth');

    const logoutReq = httpMock.expectOne('https://auth.example.test/Authentication/logout');
    expect(logoutReq.request.method).toBe('POST');
    expect(logoutReq.request.body).toBeNull();
    expect(logoutReq.request.withCredentials).toBe(true);
    expect(logoutReq.request.headers.get(ANTIFORGERY_HEADER_NAME)).toBe('csrf-auth');
    logoutReq.flush(null, { status: 204, statusText: 'No Content' });

    expect(loggedOut).toBe(true);
  });

  it('confirms email without antiforgery and includes credentials for a possible sign-in cookie', () => {
    const payload: ConfirmEmailRequest = {
      userId: '11111111-1111-1111-1111-111111111111',
      token: 'confirmation-token',
    };
    let completed = false;

    service.confirmEmail(payload).subscribe({
      complete: () => (completed = true),
    });

    httpMock.expectNone('https://auth.example.test/Authentication/antiforgery');

    const req = httpMock.expectOne('https://auth.example.test/Authentication/confirm-email');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.headers.has(ANTIFORGERY_HEADER_NAME)).toBe(false);
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('resends email confirmation without antiforgery header or credentials', () => {
    const payload: ResendEmailConfirmationRequest = {
      email: 'user@example.test',
    };
    let completed = false;

    service.resendEmailConfirmation(payload).subscribe({
      complete: () => (completed = true),
    });

    httpMock.expectNone('https://auth.example.test/Authentication/antiforgery');

    const req = httpMock.expectOne(
      'https://auth.example.test/Authentication/resend-email-confirmation',
    );
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    expect(req.request.withCredentials).toBe(false);
    expect(req.request.headers.has(ANTIFORGERY_HEADER_NAME)).toBe(false);
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('propagates HTTP errors on register, logout, confirmEmail, and resendEmailConfirmation', () => {
    const errors: HttpErrorResponse[] = [];

    service
      .register({
        firstName: 'A',
        lastName: 'B',
        email: 'a@b.test',
        password: 'Password!1',
        organizationName: 'Org',
        document: '123',
      })
      .subscribe({ error: (err: HttpErrorResponse) => errors.push(err) });
    flushAntiforgery('csrf-1');
    httpMock
      .expectOne('https://auth.example.test/Authentication/register')
      .flush('Conflict', { status: 409, statusText: 'Conflict' });

    service.logout().subscribe({ error: (err: HttpErrorResponse) => errors.push(err) });
    httpMock
      .expectOne('https://auth.example.test/Authentication/logout')
      .flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    service
      .confirmEmail({ userId: 'u1', token: 't1' })
      .subscribe({ error: (err: HttpErrorResponse) => errors.push(err) });
    httpMock
      .expectOne('https://auth.example.test/Authentication/confirm-email')
      .flush('Bad Request', { status: 400, statusText: 'Bad Request' });

    service
      .resendEmailConfirmation({ email: 'a@b.test' })
      .subscribe({ error: (err: HttpErrorResponse) => errors.push(err) });
    httpMock
      .expectOne('https://auth.example.test/Authentication/resend-email-confirmation')
      .flush('Server Error', { status: 500, statusText: 'Internal Server Error' });

    expect(errors.map((e) => e.status)).toEqual([409, 401, 400, 500]);
  });
});
