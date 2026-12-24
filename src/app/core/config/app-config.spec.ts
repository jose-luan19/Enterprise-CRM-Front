import { TestBed } from '@angular/core/testing';
import { APP_CONFIG, AppConfig, provideAppConfig } from '@core/config/app-config';

describe('provideAppConfig', () => {
  const mockConfig: AppConfig = {
    production: false,
    apiBaseUrl: '/api',
    authBaseUrl: '',
    oidc: {
      authority: 'https://auth.example.test',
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
});
