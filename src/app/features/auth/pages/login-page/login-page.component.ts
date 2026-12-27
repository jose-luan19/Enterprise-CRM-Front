import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AuthenticationSessionService } from '@features/auth/services/authentication/authentication-session.service';
import { EMPTY, catchError, finalize, tap } from 'rxjs';

@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-login-page',
  styleUrl: './login-page.component.scss',
  templateUrl: './login-page.component.html',
})
export class LoginPageComponent {
  constructor(
    protected readonly session: AuthenticationSessionService,
    private readonly destroyRef: DestroyRef,
    private readonly route: ActivatedRoute,
    formBuilder: FormBuilder,
  ) {
    this.form = formBuilder.nonNullable.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required],
    });
    this.googleLoginUrl = this.session.getExternalLoginUrl('Google');
    this.githubLoginUrl = this.session.getExternalLoginUrl('GitHub');
    this.errorMessage.set(this.getExternalLoginErrorMessage(route.snapshot.queryParamMap.get('error')));

    this.session.ensureLoaded().pipe(
      takeUntilDestroyed(this.destroyRef),
      catchError(() => {
        this.errorMessage.set('Unable to connect to the server. Check your connection and try again.');
        return EMPTY;
      }),
    ).subscribe();
  }

  protected readonly isBusy = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly emailServerError = signal<string | null>(null);
  protected readonly passwordServerError = signal<string | null>(null);
  protected readonly form: FormGroup<{
    email: FormControl<string>;
    password: FormControl<string>;
  }>;
  protected googleLoginUrl = '';
  protected githubLoginUrl = '';

  protected submit(): void {
    if (this.isBusy()) return;

    this.errorMessage.set(null);
    this.clearServerFieldErrors();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isBusy.set(true);
    this.session.login(this.form.getRawValue()).pipe(
      takeUntilDestroyed(this.destroyRef),
      tap(() => this.form.controls.password.setValue('')),
      catchError((error: unknown) => {
        this.errorMessage.set(this.getLoginErrorMessage(error));
        return EMPTY;
      }),
      finalize(() => this.isBusy.set(false)),
    ).subscribe();
  }

  protected logout(): void {
    if (this.isBusy()) return;

    this.errorMessage.set(null);
    this.isBusy.set(true);
    this.session.logout().pipe(
      takeUntilDestroyed(this.destroyRef),
      catchError((error: unknown) => {
        this.errorMessage.set(this.getLogoutErrorMessage(error));
        return EMPTY;
      }),
      finalize(() => this.isBusy.set(false)),
    ).subscribe();
  }

  protected clearServerFieldError(field: 'email' | 'password'): void {
    this.errorMessage.set(null);
    if (field === 'email') this.emailServerError.set(null);
    if (field === 'password') this.passwordServerError.set(null);
  }

  private getLoginErrorMessage(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'Unable to sign in. Please try again.';
    }
    if (error.status === 401) return 'The email or password is incorrect.';
    if (error.status === 400) {
      return this.applyValidationErrors(error.error)
        ? 'Please review the highlighted fields.'
        : 'The security check failed. Refresh the page and try again.';
    }
    if (error.status === 0) return 'Unable to reach the server. Check your connection and try again.';
    if (error.status === 403) return 'Your account is not allowed to sign in.';
    return 'We could not complete sign-in. Please try again later.';
  }

  private getLogoutErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status === 400) {
      return 'The security check failed. Refresh the page and try again.';
    }
    if (error instanceof HttpErrorResponse && error.status === 0) {
      return 'Unable to reach the server to sign out.';
    }
    return 'We could not sign you out. Please try again.';
  }

  private applyValidationErrors(body: unknown): boolean {
    if (typeof body !== 'object' || body === null || !('errors' in body)) return false;
    const errors = (body as { errors?: unknown }).errors;
    if (typeof errors !== 'object' || errors === null || Array.isArray(errors)) return false;

    let found = Object.keys(errors).length > 0;
    for (const [field, messages] of Object.entries(errors)) {
      const message = Array.isArray(messages)
        ? messages.find((item): item is string => typeof item === 'string')
        : typeof messages === 'string' ? messages : undefined;
      if (!message) continue;

      if (field.toLowerCase() === 'email') {
        this.emailServerError.set(this.toEmailValidationMessage(message));
      } else if (field.toLowerCase() === 'password') {
        this.passwordServerError.set(this.toPasswordValidationMessage(message));
      }
    }
    return found;
  }

  private toEmailValidationMessage(message: string): string {
    if (message === 'Email is required.') return 'Enter your email address.';
    if (message === 'Invalid email format.') return 'Enter a valid email address.';
    if (message === 'Email must not exceed 256 characters.') {
      return 'Email must be 256 characters or fewer.';
    }
    return 'Please check your email address.';
  }

  private toPasswordValidationMessage(message: string): string {
    if (message === 'Password is required.') return 'Enter your password.';
    return 'Your password does not meet the required security rules.';
  }

  private getExternalLoginErrorMessage(error: string | null): string | null {
    const messages: Record<string, string> = {
      email_confirmation_required: 'An account already exists with this email, but its address has not been verified. We sent a confirmation email. Confirm it to link this provider to your account.',
      account_already_exists: 'An account already uses this email. Sign in with your email and password; the provider is not linked to that account.',
      account_locked: 'This account is locked. Contact support for help.',
      account_not_allowed: 'This account is not allowed to sign in.',
      external_login_failed: 'The external sign-in could not be completed.',
      external_login_information_unavailable: 'The provider did not return the required account information.',
      external_provider_error: 'The provider could not complete sign-in. Please try again.',
      external_account_link_failed: 'We could not link this provider to your account. Sign in with your email and password or try again.',
      registration_required: 'This provider account is not linked yet. Create an account before signing in with it.',
      session_unavailable: 'Unable to verify your session. Check your connection and try again.',
      two_factor_required: 'This account requires another verification step that is not available in this sign-in flow yet.',
      unsupported_provider: 'This sign-in provider is not supported.',
      verified_email_required: 'The provider must supply a verified email address to continue.',
      access_denied: 'Your account does not have access to this page.',
    };
    return error ? messages[error] ?? 'The external sign-in could not be completed.' : null;
  }

  private clearServerFieldErrors(): void {
    this.emailServerError.set(null);
    this.passwordServerError.set(null);
  }
}
