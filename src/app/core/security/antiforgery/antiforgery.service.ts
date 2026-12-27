import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { APP_CONFIG } from '@core/config/app-config';
import { resolveApiUrl } from '@core/http/api-url';
import { Observable, finalize, map, of, shareReplay, tap } from 'rxjs';

export const ANTIFORGERY_HEADER_NAME = 'X-CSRF-TOKEN';

const ANTIFORGERY_ENDPOINT = '/Authentication/antiforgery';

interface AntiforgeryTokenResponse {
  readonly requestToken: string;
}

/**
 * Retrieves and caches the ASP.NET Core antiforgery request token strictly in memory.
 *
 * Security notes:
 * - Never persists tokens in `localStorage` or `sessionStorage`.
 * - Always sends `withCredentials: true` so the browser stores and sends the
 *   server-managed antiforgery cookie without reading it from JavaScript.
 * - Deduplicates concurrent token requests and never logs token values.
 */
@Service()
export class AntiforgeryService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(APP_CONFIG);

  private cachedToken: string | null = null;
  private pendingRequest$: Observable<string> | null = null;

  getToken(): Observable<string> {
    if (this.cachedToken !== null) {
      return of(this.cachedToken);
    }

    if (this.pendingRequest$ !== null) {
      return this.pendingRequest$;
    }

    return this.fetchToken();
  }

  refreshToken(): Observable<string> {
    this.cachedToken = null;
    return this.fetchToken();
  }

  clearToken(): void {
    this.cachedToken = null;
  }

  private fetchToken(): Observable<string> {
    const url = resolveApiUrl(this.config.authBaseUrl, ANTIFORGERY_ENDPOINT);

    const request$: Observable<string> = this.http
      .get<AntiforgeryTokenResponse>(url, { withCredentials: true })
      .pipe(
        map((response) => {
          const token = response?.requestToken?.trim();
          if (!token) {
            throw new Error('Antiforgery response is missing a valid requestToken.');
          }

          return token;
        }),
        tap((token) => {
          this.cachedToken = token;
        }),
        finalize(() => {
          if (this.pendingRequest$ === request$) {
            this.pendingRequest$ = null;
          }
        }),
        shareReplay({ bufferSize: 1, refCount: true }),
      );

    this.pendingRequest$ = request$;
    return request$;
  }
}
