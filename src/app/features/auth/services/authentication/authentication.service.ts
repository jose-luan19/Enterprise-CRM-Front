import { Service, inject } from '@angular/core';
import { ApiClient } from '@core/http/api-client';
import { AntiforgeryService } from '@features/auth/services/security/antiforgery.service';
import type { AuthenticatedUser } from '../../models/authenticated-user';
import { Observable } from 'rxjs';
import type { ConfirmEmailRequest } from '../../models/confirm-email-request';
import type { LoginRequest } from '../../models/login-request';
import type { RegisterRequest } from '../../models/register-request';
import type { ResendEmailConfirmationRequest } from '../../models/resend-email-confirmation-request';

/**
 * Cookie-based authentication HTTP client aligned with the backend
 * `AuthenticationController` contract.
 *
 * - Protected mutations (`login`, `register`, `logout`) obtain an antiforgery
 *   token, send it in `X-CSRF-TOKEN`, and opt into `withCredentials: true` so
 *   the browser manages antiforgery and Identity cookies.
 * - After `login` and `logout` succeed, the cached antiforgery token is cleared
 *   because ASP.NET Core binds antiforgery tokens to the current user identity.
 * - Public confirmation endpoints do not send antiforgery headers. `confirmEmail`
 *   includes credentials because an external-account confirmation can sign the
 *   user in; resend confirmation does not need credentials.
 * - Native Angular HTTP errors propagate unchanged.
 */
@Service()
export class AuthenticationService extends ApiClient {
  protected override readonly apiBaseUrl = this.config.authBaseUrl;
  private readonly antiforgery = inject(AntiforgeryService);

  getCurrentUser(): Observable<AuthenticatedUser> {
    return this.http.get<AuthenticatedUser>(this.buildUrl('/Authentication/me'), {
      withCredentials: true,
    });
  }

  getExternalLoginUrl(provider: 'Google' | 'GitHub'): string {
    const url = new URL(this.buildUrl(`/ExternalAuthentication/${provider}`));
    url.searchParams.set('returnUrl', '/login');
    return url.toString();
  }

  login(request: LoginRequest): Observable<void> {
    return this.antiforgery.postProtected<void>(
      this.buildUrl('/Authentication/login'),
      request,
      { clearTokenOnSuccess: true },
    );
  }

  register(request: RegisterRequest): Observable<void> {
    return this.antiforgery.postProtected<void>(
      this.buildUrl('/Authentication/register'),
      request,
    );
  }

  logout(): Observable<void> {
    return this.antiforgery.postProtected<void>(
      this.buildUrl('/Authentication/logout'),
      null,
      { clearTokenOnSuccess: true },
    );
  }

  confirmEmail(request: ConfirmEmailRequest): Observable<void> {
    return this.http.post<void>(this.buildUrl('/Authentication/confirm-email'), request, {
      withCredentials: true,
    });
  }

  resendEmailConfirmation(request: ResendEmailConfirmationRequest): Observable<void> {
    return this.http.post<void>(
      this.buildUrl('/Authentication/resend-email-confirmation'),
      request,
      { withCredentials: false },
    );
  }
}
