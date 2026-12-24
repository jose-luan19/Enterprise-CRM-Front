import { InjectionToken, Provider } from '@angular/core';

export interface OidcConfig {
  readonly authority: string;
  readonly clientId: string;
  readonly redirectUri: string;
  readonly postLogoutRedirectUri: string;
  readonly scope: string;
}

export interface AppConfig {
  readonly production: boolean;
  readonly apiBaseUrl: string;
  readonly authBaseUrl: string;
  readonly oidc: OidcConfig;
}

export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG');

export function provideAppConfig(config: AppConfig): Provider {
  return {
    provide: APP_CONFIG,
    useValue: config,
  };
}
