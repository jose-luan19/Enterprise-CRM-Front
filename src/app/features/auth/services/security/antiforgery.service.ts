import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Service } from '@angular/core';
import { ApiClient } from '@core/http/api-client';
import { Observable, catchError, finalize, map, of, shareReplay, switchMap, tap, throwError } from 'rxjs';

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
 * - Protected POSTs refresh and retry once after an antiforgery-style 400;
 *   validation responses with an `errors` object are not retried.
 */
@Service()
export class AntiforgeryService extends ApiClient {
  protected override readonly apiBaseUrl = this.config.authBaseUrl;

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
    if (this.pendingRequest$ !== null) {
      this.cachedToken = null;
      return this.pendingRequest$;
    }

    this.cachedToken = null;
    return this.fetchToken();
  }

  postProtected<T>(
    url: string,
    body: unknown,
    options: { readonly clearTokenOnSuccess?: boolean } = {},
  ): Observable<T> {
    return this.getToken().pipe(
      switchMap((token) => this.sendProtectedPost<T>(url, body, token, true)),
      tap(() => {
        if (options.clearTokenOnSuccess) this.clearToken();
      }),
    );
  }

  clearToken(): void {
    this.cachedToken = null;
  }

  private sendProtectedPost<T>(
    url: string,
    body: unknown,
    token: string,
    canRefresh: boolean,
  ): Observable<T> {
    return this.http.post<T>(url, body, {
      headers: new HttpHeaders({ [ANTIFORGERY_HEADER_NAME]: token }),
      withCredentials: true,
    }).pipe(
      catchError((error: unknown) => {
        if (!canRefresh || !this.isAntiforgeryRejection(error)) {
          return throwError(() => error);
        }

        return this.refreshToken().pipe(
          switchMap((freshToken) =>
            this.sendProtectedPost<T>(url, body, freshToken, false).pipe(
              catchError((retryError: unknown) => {
                if (this.isAntiforgeryRejection(retryError)) this.clearToken();
                return throwError(() => retryError);
              }),
            ),
          ),
        );
      }),
    );
  }

  private isAntiforgeryRejection(error: unknown): boolean {
    if (!(error instanceof HttpErrorResponse) || error.status !== 400) return false;
    const body = error.error;
    return typeof body !== 'object' || body === null || !('errors' in body);
  }

  private fetchToken(): Observable<string> {
    const url = this.buildUrl(ANTIFORGERY_ENDPOINT);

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
