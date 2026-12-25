import { AppConfig } from '@core/config/app-config';

/**
 * Development environment configuration.
 * Communicates directly with the ASP.NET Core backend over HTTPS (no dev proxy).
 * Backend controllers use [Route("[controller]")] without an /api prefix.
 */
export const environment: AppConfig = {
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
