import { TestBed } from '@angular/core/testing';
import { APP_CONFIG, AppConfig, provideAppConfig } from '@core/config/app-config';
import { environment as devEnvironment } from '@env/environment.development';

describe('provideAppConfig and environments', () => {
  const mockConfig: AppConfig = {
    production: false,
    apiBaseUrl: 'https://api.example.test',
    authBaseUrl: 'https://auth.example.test',
    oidc: {
      authority: 'https://auth.example.test/',
      clientId: 'crm-spa',
      redirectUri: 'https://app.example.test/auth/callback',
      postLogoutRedirectUri: 'https://app.example.test/',
      scope: 'openid profile email',
    },
  };

  it('should provide the configured AppConfig via APP_CONFIG token', () => {
    TestBed.configureTestingModule({
      providers: [provideAppConfig(mockConfig)],
    });

    const config = TestBed.inject(APP_CONFIG);

    expect(config).toEqual(mockConfig);
  });

  it('should configure development environment for direct HTTPS backend communication without /api', () => {
    expect(devEnvironment.production).toBe(false);
    expect(devEnvironment.apiBaseUrl).toBe('https://localhost:8080');
    expect(devEnvironment.authBaseUrl).toBe('https://localhost:8080');
    expect(devEnvironment.apiBaseUrl).not.toContain('/api');
    expect(devEnvironment.oidc.authority).toBe('https://localhost:8080/');
    expect(devEnvironment.oidc.clientId).toBe('enterprise-crm-angular');
    expect(devEnvironment.oidc.redirectUri).toBe('https://localhost:4200/auth/callback');
    expect(devEnvironment.oidc.postLogoutRedirectUri).toBe('https://localhost:4200/');

    const scopes = devEnvironment.oidc.scope.split(/\s+/);
    expect(scopes).toEqual(['openid', 'profile', 'email', 'offline_access', 'crm_api']);
  });
});
