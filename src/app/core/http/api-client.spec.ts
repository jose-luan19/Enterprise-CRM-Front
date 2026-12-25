import {
  HttpClient,
  HttpContext,
  HttpContextToken,
  HttpHeaders,
  HttpInterceptorFn,
  HttpParams,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Injectable, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppConfig, provideAppConfig } from '@core/config/app-config';
import { ApiClient } from '@core/http/api-client';
import { provideHttpFoundation } from '@core/http/http-providers';

const SAMPLE_TOKEN = new HttpContextToken<boolean>(() => false);

@Injectable()
class TestCustomersService extends ApiClient {
  getAll(params?: HttpParams, headers?: HttpHeaders, context?: HttpContext) {
    return this.http.get<string[]>(this.buildUrl('/Customers'), {
      params,
      headers,
      context,
      observe: 'response',
    });
  }

  getExport() {
    return this.http.get(this.buildUrl('/Customers/export'), {
      responseType: 'text',
      reportProgress: true,
    });
  }

  postWithCredentials(body: unknown) {
    return this.http.post(this.buildUrl('/Authentication/login'), body, {
      withCredentials: true,
    });
  }

  getResolvedBaseUrl() {
    return this.apiBaseUrl;
  }

  getConfig() {
    return this.config;
  }
}

@Injectable()
class DirectHttpService {
  private readonly http = inject(HttpClient);

  ping(url: string) {
    return this.http.get<{ ok: boolean }>(url);
  }
}

describe('ApiClient abstract base and direct HttpClient usage', () => {
  const mockConfig: AppConfig = {
    production: false,
    apiBaseUrl: 'https://localhost:8080',
    authBaseUrl: 'https://localhost:8080',
    oidc: {
      authority: 'https://localhost:8080/',
      clientId: 'enterprise-crm-angular',
      redirectUri: 'https://localhost:4200/auth/callback',
      postLogoutRedirectUri: 'https://localhost:4200/',
      scope: 'openid profile email offline_access crm_api',
    },
  };

  function setup(interceptors: readonly HttpInterceptorFn[] = []) {
    TestBed.configureTestingModule({
      providers: [
        provideAppConfig(mockConfig),
        provideHttpFoundation(interceptors),
        provideHttpClientTesting(),
        TestCustomersService,
        DirectHttpService,
      ],
    });

    return {
      customers: TestBed.inject(TestCustomersService),
      direct: TestBed.inject(DirectHttpService),
      httpMock: TestBed.inject(HttpTestingController),
    };
  }

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it('exposes APP_CONFIG, apiBaseUrl, and native HttpClient options to subclasses', () => {
    const { customers, httpMock } = setup();
    const params = new HttpParams().set('page', 2);
    const headers = new HttpHeaders({ 'X-Custom': 'value' });
    const context = new HttpContext().set(SAMPLE_TOKEN, true);

    expect(customers.getResolvedBaseUrl()).toBe('https://localhost:8080');
    expect(customers.getConfig()).toEqual(mockConfig);

    customers.getAll(params, headers, context).subscribe((response) => {
      expect(response.status).toBe(200);
      expect(response.body).toEqual(['Acme']);
    });

    const req = httpMock.expectOne('https://localhost:8080/Customers?page=2');
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBe(false);
    expect(req.request.headers.get('X-Custom')).toBe('value');
    expect(req.request.headers.has('Authorization')).toBe(false);
    expect(req.request.headers.has('X-CSRF-TOKEN')).toBe(false);
    expect(req.request.context.get(SAMPLE_TOKEN)).toBe(true);
    req.flush(['Acme']);
  });

  it('preserves native responseType and reportProgress options in subclasses', () => {
    const { customers, httpMock } = setup();

    customers.getExport().subscribe((text) => {
      expect(text).toBe('id,name');
    });

    const req = httpMock.expectOne('https://localhost:8080/Customers/export');
    expect(req.request.responseType).toBe('text');
    expect(req.request.reportProgress).toBe(true);
    req.flush('id,name');
  });

  it('allows subclasses to opt into withCredentials: true explicitly', () => {
    const { customers, httpMock } = setup();

    customers.postWithCredentials({ email: 'a@b.test' }).subscribe();

    const req = httpMock.expectOne('https://localhost:8080/Authentication/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.body).toEqual({ email: 'a@b.test' });
    req.flush(null);
  });

  it('allows services to inject HttpClient directly without extending ApiClient', () => {
    const customInterceptor: HttpInterceptorFn = (req, next) =>
      next(req.clone({ setHeaders: { 'X-Test-Header': 'foundation' } }));

    const { direct, httpMock } = setup([customInterceptor]);

    direct.ping('https://localhost:8080/health').subscribe((res) => {
      expect(res.ok).toBe(true);
    });

    const req = httpMock.expectOne('https://localhost:8080/health');
    expect(req.request.withCredentials).toBe(false);
    expect(req.request.headers.get('X-Test-Header')).toBe('foundation');
    req.flush({ ok: true });
  });
});
