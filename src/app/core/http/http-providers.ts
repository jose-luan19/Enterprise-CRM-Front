import { HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { EnvironmentProviders } from '@angular/core';

/**
 * Registers Angular's `HttpClient` with an optional list of functional interceptors.
 *
 * Uses Angular's default HTTP backend (preserving full support for features such
 * as upload progress events via `reportProgress`). Future authentication phases
 * should register functional interceptors here (e.g., `X-CSRF-TOKEN` header
 * injection for cookie-authenticated mutations, in-memory bearer token
 * attachment for `crm_api`, and unauthorized response handling) without
 * modifying `ApiClient` or feature services.
 */
export function provideHttpFoundation(
  interceptors: readonly HttpInterceptorFn[] = [],
): EnvironmentProviders {
  return provideHttpClient(withInterceptors([...interceptors]));
}
