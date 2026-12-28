import { HttpErrorResponse } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AppConfig, provideAppConfig } from '@core/config/app-config';
import { provideHttpFoundation } from '@core/http/http-providers';
import { AntiforgeryService } from '@features/auth/services/security/antiforgery.service';

describe('AntiforgeryService', () => {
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

  let service: AntiforgeryService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideAppConfig(mockConfig),
        provideHttpFoundation(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(AntiforgeryService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('requests the antiforgery token from authBaseUrl with credentials enabled', () => {
    let receivedToken: string | undefined;

    service.getToken().subscribe((token) => {
      receivedToken = token;
    });

    const req = httpMock.expectOne('https://auth.example.test/Authentication/antiforgery');
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ requestToken: 'csrf-token-1' });

    expect(receivedToken).toBe('csrf-token-1');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('caches the token in memory for subsequent calls', () => {
    let first: string | undefined;
    let second: string | undefined;

    service.getToken().subscribe((token) => (first = token));
    const req = httpMock.expectOne('https://auth.example.test/Authentication/antiforgery');
    req.flush({ requestToken: 'cached-token' });

    service.getToken().subscribe((token) => (second = token));
    httpMock.expectNone('https://auth.example.test/Authentication/antiforgery');

    expect(first).toBe('cached-token');
    expect(second).toBe('cached-token');
  });

  it('refreshes the token explicitly and updates the in-memory cache', () => {
    let refreshed: string | undefined;
    let afterRefresh: string | undefined;

    service.getToken().subscribe();
    httpMock
      .expectOne('https://auth.example.test/Authentication/antiforgery')
      .flush({ requestToken: 'old-token' });

    service.refreshToken().subscribe((token) => (refreshed = token));
    httpMock
      .expectOne('https://auth.example.test/Authentication/antiforgery')
      .flush({ requestToken: 'new-token' });

    service.getToken().subscribe((token) => (afterRefresh = token));
    httpMock.expectNone('https://auth.example.test/Authentication/antiforgery');

    expect(refreshed).toBe('new-token');
    expect(afterRefresh).toBe('new-token');
  });

  it('deduplicates simultaneous concurrent getToken calls', () => {
    const tokens: string[] = [];

    service.getToken().subscribe((token) => tokens.push(token));
    service.getToken().subscribe((token) => tokens.push(token));
    service.getToken().subscribe((token) => tokens.push(token));

    const req = httpMock.expectOne('https://auth.example.test/Authentication/antiforgery');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ requestToken: 'shared-token' });

    expect(tokens).toEqual(['shared-token', 'shared-token', 'shared-token']);
  });

  it('propagates HTTP errors and allows retrying on the next call', () => {
    let receivedError: unknown;
    let retryToken: string | undefined;

    service.getToken().subscribe({
      error: (err) => (receivedError = err),
    });

    const failingReq = httpMock.expectOne('https://auth.example.test/Authentication/antiforgery');
    failingReq.flush('Server Error', { status: 500, statusText: 'Internal Server Error' });

    expect(receivedError).toBeInstanceOf(HttpErrorResponse);
    expect((receivedError as HttpErrorResponse).status).toBe(500);

    service.getToken().subscribe((token) => (retryToken = token));
    const retryReq = httpMock.expectOne('https://auth.example.test/Authentication/antiforgery');
    retryReq.flush({ requestToken: 'recovered-token' });

    expect(retryToken).toBe('recovered-token');
  });

  it('errors when the response is missing a valid requestToken', () => {
    let receivedError: unknown;

    service.getToken().subscribe({
      error: (err) => (receivedError = err),
    });

    const req = httpMock.expectOne('https://auth.example.test/Authentication/antiforgery');
    req.flush({ requestToken: '   ' });

    expect(receivedError).toBeInstanceOf(Error);
  });

  it('clears the cached token when clearToken is called', () => {
    service.getToken().subscribe();
    httpMock
      .expectOne('https://auth.example.test/Authentication/antiforgery')
      .flush({ requestToken: 'token-a' });

    service.clearToken();

    let nextToken: string | undefined;
    service.getToken().subscribe((token) => (nextToken = token));
    httpMock
      .expectOne('https://auth.example.test/Authentication/antiforgery')
      .flush({ requestToken: 'token-b' });

    expect(nextToken).toBe('token-b');
  });

  it('sends protected POSTs with the antiforgery header and credentials', () => {
    let completed = false;
    service.postProtected<void>('https://auth.example.test/Authentication/logout', null).subscribe({
      complete: () => (completed = true),
    });
    httpMock.expectOne('https://auth.example.test/Authentication/antiforgery')
      .flush({ requestToken: 'csrf-post' });
    const post = httpMock.expectOne('https://auth.example.test/Authentication/logout');
    expect(post.request.method).toBe('POST');
    expect(post.request.withCredentials).toBe(true);
    expect(post.request.headers.get('X-CSRF-TOKEN')).toBe('csrf-post');
    post.flush(null, { status: 204, statusText: 'No Content' });
    expect(completed).toBe(true);
  });

  it('refreshes and retries once after an antiforgery rejection', () => {
    service.postProtected<void>('https://auth.example.test/Authentication/logout', null).subscribe();
    httpMock.expectOne('https://auth.example.test/Authentication/antiforgery')
      .flush({ requestToken: 'csrf-old' });
    httpMock.expectOne('https://auth.example.test/Authentication/logout')
      .flush('Bad Request', { status: 400, statusText: 'Bad Request' });
    httpMock.expectOne('https://auth.example.test/Authentication/antiforgery')
      .flush({ requestToken: 'csrf-fresh' });
    const retry = httpMock.expectOne('https://auth.example.test/Authentication/logout');
    expect(retry.request.headers.get('X-CSRF-TOKEN')).toBe('csrf-fresh');
    retry.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('does not retry validation errors that contain an errors object', () => {
    let receivedError: unknown;
    service.postProtected<void>('https://auth.example.test/Authentication/register', {}).subscribe({
      error: (error) => (receivedError = error),
    });
    httpMock.expectOne('https://auth.example.test/Authentication/antiforgery')
      .flush({ requestToken: 'csrf-register' });
    httpMock.expectOne('https://auth.example.test/Authentication/register')
      .flush({ errors: { Email: ['Invalid email.'] } }, { status: 400, statusText: 'Bad Request' });

    expect(httpMock.match('https://auth.example.test/Authentication/antiforgery')).toHaveLength(0);
    expect(receivedError).toBeInstanceOf(HttpErrorResponse);
  });

  it('clears a stale token after the single retry is rejected', () => {
    service.postProtected<void>('https://auth.example.test/Authentication/logout', null).subscribe({ error: () => undefined });
    httpMock.expectOne('https://auth.example.test/Authentication/antiforgery')
      .flush({ requestToken: 'csrf-old' });
    httpMock.expectOne('https://auth.example.test/Authentication/logout')
      .flush('Bad Request', { status: 400, statusText: 'Bad Request' });
    httpMock.expectOne('https://auth.example.test/Authentication/antiforgery')
      .flush({ requestToken: 'csrf-new' });
    httpMock.expectOne('https://auth.example.test/Authentication/logout')
      .flush('Bad Request', { status: 400, statusText: 'Bad Request' });

    let nextToken: string | undefined;
    service.getToken().subscribe((token) => (nextToken = token));
    httpMock.expectOne('https://auth.example.test/Authentication/antiforgery')
      .flush({ requestToken: 'csrf-recovered' });
    expect(nextToken).toBe('csrf-recovered');
  });
});
