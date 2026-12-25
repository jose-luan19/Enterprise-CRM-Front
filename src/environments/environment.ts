import { AppConfig } from '@core/config/app-config';

/**
 * Production environment defaults.
 * Replace empty values with the deployed HTTPS URLs, client ID, and scopes
 * matching the backend contract. Do not use local development values here.
 */
export const environment: AppConfig = {
  production: true,
  apiBaseUrl: '',
  authBaseUrl: '',
  oidc: {
    authority: '',
    clientId: '',
    redirectUri: '/auth/callback',
    postLogoutRedirectUri: '/',
    scope: 'openid profile email',
  },
};
