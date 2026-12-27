import { HttpHeaders } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { ApiClient } from '@core/http/api-client';
import {
  ANTIFORGERY_HEADER_NAME,
  AntiforgeryService,
} from '@core/security/antiforgery/antiforgery.service';
import { Observable, switchMap, tap } from 'rxjs';
import { ConfirmEmailRequest } from '../models/confirm-email-request';
import { LoginRequest } from '../models/login-request';
import { RegisterRequest } from '../models/register-request';
import { ResendEmailConfirmationRequest } from '../models/resend-email-confirmation-request';

/**
 * Cookie-based authentication HTTP client aligned with the backend
 * `AuthenticationController` contract.
 *
 * - Protected mutations (`login`, `register`, `logout`) obtain an antiforgery
 *   token, send it in `X-CSRF-TOKEN`, and opt into `withCredentials: true` so
 *   the browser manages antiforgery and Identity cookies.
 * - After `login` and `logout` succeed, the cached antiforgery token is cleared
 *   because ASP.NET Core binds antiforgery tokens to the current user identity.
 * - Public confirmation endpoints (`confirmEmail`, `resendEmailConfirmation`)
 *   do not send antiforgery headers or credentials.
 * - Native Angular HTTP errors propagate unchanged.
 */
@Service()
export class AuthenticationService extends ApiClient {
  protected override readonly apiBaseUrl = this.config.authBaseUrl;
  private readonly antiforgery = inject(AntiforgeryService);

  login(request: LoginRequest): Observable<void> {
    return this.antiforgery.getToken().pipe(
      switchMap((token) =>
        this.http.post<void>(this.buildUrl('/Authentication/login'), request, {
          headers: this.createAntiforgeryHeaders(token),
          withCredentials: true,
        }),
      ),
      tap(() => this.antiforgery.clearToken()),
    );
  }

  register(request: RegisterRequest): Observable<void> {
    return this.antiforgery.getToken().pipe(
      switchMap((token) =>
        this.http.post<void>(this.buildUrl('/Authentication/register'), request, {
          headers: this.createAntiforgeryHeaders(token),
          withCredentials: true,
        }),
      ),
    );
  }

  logout(): Observable<void> {
    return this.antiforgery.getToken().pipe(
      switchMap((token) =>
        this.http.post<void>(this.buildUrl('/Authentication/logout'), null, {
          headers: this.createAntiforgeryHeaders(token),
          withCredentials: true,
        }),
      ),
      tap(() => this.antiforgery.clearToken()),
    );
  }

  confirmEmail(request: ConfirmEmailRequest): Observable<void> {
    return this.http.post<void>(this.buildUrl('/Authentication/confirm-email'), request, {
      withCredentials: false,
    });
  }

  resendEmailConfirmation(request: ResendEmailConfirmationRequest): Observable<void> {
    return this.http.post<void>(
      this.buildUrl('/Authentication/resend-email-confirmation'),
      request,
      { withCredentials: false },
    );
  }

  private createAntiforgeryHeaders(token: string): HttpHeaders {
    return new HttpHeaders({
      [ANTIFORGERY_HEADER_NAME]: token,
    });
  }
}
