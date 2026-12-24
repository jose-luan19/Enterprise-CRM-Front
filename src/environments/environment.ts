import { AppConfig } from '@core/config/app-config';

/**
 * Production environment defaults.
 * Exact URLs, client ID, and scopes must be confirmed against the deployed backend contract.
 */
export const environment: AppConfig = {
  production: true,
  apiBaseUrl: '/api',
  authBaseUrl: '',
  oidc: {
    authority: '',
    clientId: '',
    redirectUri: '/auth/callback',
    postLogoutRedirectUri: '/',
    scope: 'openid profile email',
  },
};
