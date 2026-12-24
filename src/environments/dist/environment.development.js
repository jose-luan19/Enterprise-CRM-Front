"use strict";
exports.__esModule = true;
exports.environment = void 0;
/**
 * Development environment defaults.
 * Uses relative paths so a dev proxy can keep cookies and antiforgery tokens same-origin.
 * Exact authority, client ID, and scopes must be confirmed against the backend contract.
 */
exports.environment = {
    production: false,
    apiBaseUrl: '/api',
    authBaseUrl: '',
    oidc: {
        authority: 'https://localhost:8080/',
        clientId: 'enterprise-crm-angular',
        redirectUri: 'https://localhost:4200/auth/callback',
        postLogoutRedirectUri: 'https://localhost:4200/',
        scope: 'openid profile email offline_access crm_api'
    }
};
