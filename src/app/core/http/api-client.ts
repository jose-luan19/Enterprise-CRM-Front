import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { APP_CONFIG } from '@core/config/app-config';
import { resolveApiUrl } from './api-url';

/**
 * Optional abstract base class for services that share centralized API URL
 * resolution and access to Angular's native `HttpClient`.
 *
 * Exposes `HttpClient` directly so subclasses retain full access to
 * `HttpParams`, `HttpHeaders`, `HttpContext`, `observe`, `responseType`,
 * `reportProgress`, uploads, downloads, and explicit `withCredentials`
 * handling (defaulting to `false` unless requested per call).
 *
 * Services that do not need this shared base may inject `HttpClient` directly.
 * Authentication, antiforgery, and global error handling belong in functional
 * interceptors registered via `provideHttpFoundation()`.
 */
@Injectable()
export abstract class ApiClient {
  protected readonly http = inject(HttpClient);
  protected readonly config = inject(APP_CONFIG);
  protected readonly apiBaseUrl = this.config.apiBaseUrl;

  protected buildUrl(path: string): string {
    return resolveApiUrl(this.apiBaseUrl, path);
  }
}
