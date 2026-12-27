import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthenticationService } from '@features/auth/services/authentication/authentication.service';
import { AuthenticationSessionService } from '@features/auth/services/authentication/authentication-session.service';
import { EMPTY, catchError, of, switchMap, tap } from 'rxjs';

type ConfirmationState = 'checking' | 'confirmed' | 'failed';

@Component({
  imports: [RouterLink],
  selector: 'app-confirm-email-page',
  styleUrl: './confirm-email-page.component.scss',
  templateUrl: './confirm-email-page.component.html',
})
export class ConfirmEmailPageComponent {
  protected readonly state = signal<ConfirmationState>('checking');
  protected readonly message = signal('Confirming your email address…');

  constructor(
    private readonly route: ActivatedRoute,
    private readonly authentication: AuthenticationService,
    private readonly session: AuthenticationSessionService,
    destroyRef: DestroyRef,
  ) {
    const userId = route.snapshot.queryParamMap.get('userId');
    const token = route.snapshot.queryParamMap.get('token');
    const externalLinkToken = route.snapshot.queryParamMap.get('externalLinkToken') ?? undefined;

    if (!userId || !token) {
      this.state.set('failed');
      this.message.set('This confirmation link is incomplete or invalid.');
      return;
    }

    this.authentication.confirmEmail({ userId, token, externalLinkToken }).pipe(
      switchMap(() => this.session.refreshCurrentUser().pipe(catchError(() => of(null)))),
      tap((user) => {
        this.state.set('confirmed');
        this.message.set(externalLinkToken
          ? user
            ? 'Your email is confirmed, the external provider is linked, and you are signed in.'
            : 'Your email is confirmed and the external provider is linked. Return to sign in if your session did not start.'
          : 'Your email address is confirmed. You can now sign in.');
      }),
      catchError((error: unknown) => {
        this.state.set('failed');
        this.message.set(this.getErrorMessage(error, Boolean(externalLinkToken)));
        return EMPTY;
      }),
      takeUntilDestroyed(destroyRef),
    ).subscribe();
  }

  private getErrorMessage(error: unknown, includesExternalLink: boolean): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'We could not confirm your email address. Please try again.';
    }
    if (error.status === 0) return 'Unable to reach the server. Check your connection and try again.';
    if (error.status === 400) return 'This confirmation link is invalid or has expired. Request a new confirmation email.';
    if (error.status === 409 && includesExternalLink) {
      return 'Your email may be confirmed, but this provider could not be linked. Try signing in with the provider again or contact support.';
    }
    if (error.status === 403) {
      return 'Your email is confirmed, but this account needs another verification step before the provider can be linked.';
    }
    return 'We could not confirm your email address. Please try again later.';
  }
}
