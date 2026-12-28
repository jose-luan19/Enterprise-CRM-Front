import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { AuthenticationSessionService } from '../../services/authentication/authentication-session.service';
import { LoginPageComponent } from './login-page.component';

describe('LoginPageComponent', () => {
  const currentUser = signal<{ id: string; email: string; name: string; roles: string[]; userType: 'Member' } | null>(null);
  const status = signal<'unknown' | 'loading' | 'anonymous' | 'authenticated'>('anonymous');
  let session: {
    currentUser: typeof currentUser;
    status: typeof status;
    ensureLoaded: ReturnType<typeof vi.fn>;
    getExternalLoginUrl: ReturnType<typeof vi.fn>;
    login: ReturnType<typeof vi.fn>;
    logout: ReturnType<typeof vi.fn>;
  };

  async function create(error: string | null = null) {
    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [
        { provide: AuthenticationSessionService, useValue: session },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(error ? { error } : {}) } } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(LoginPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(() => {
    currentUser.set(null);
    status.set('anonymous');
    session = {
      currentUser, status,
      ensureLoaded: vi.fn(() => of(null)),
      getExternalLoginUrl: vi.fn((provider: string) => `https://auth.example.test/${provider}`),
      login: vi.fn(() => of({ id: 'user-1', email: 'user@example.test', name: 'User', roles: [], userType: 'Member' })),
      logout: vi.fn(() => of(undefined)),
    };
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('renders external provider links and the login form', async () => {
    const fixture = await create();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('#email')).not.toBeNull();
    expect(element.querySelector('a[aria-label="Continue with Google"]')?.getAttribute('href')).toContain('/Google');
    expect(element.querySelector('a[aria-label="Continue with GitHub"]')?.getAttribute('href')).toContain('/GitHub');
  });

  it('shows a loading state while the session is being checked', async () => {
    status.set('loading');
    const fixture = await create();
    expect(fixture.nativeElement.textContent).toContain('Checking your session…');
  });

  it('shows a field error when submitting an incomplete form', async () => {
    const fixture = await create();
    fixture.nativeElement.querySelector('form')?.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Enter your email address.');
    expect(session.login).not.toHaveBeenCalled();
  });

  it('submits valid credentials, shows busy state, and clears the password after success', async () => {
    const pending = new Subject<{ id: string; email: string; name: string; roles: string[]; userType: 'Member' }>();
    session.login.mockReturnValue(pending.asObservable());
    const fixture = await create();
    const email = fixture.nativeElement.querySelector('#email') as HTMLInputElement;
    const password = fixture.nativeElement.querySelector('#password') as HTMLInputElement;
    email.value = 'user@example.test';
    email.dispatchEvent(new Event('input'));
    password.value = 'Strong1!';
    password.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    fixture.nativeElement.querySelector('form')?.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(session.login).toHaveBeenCalledWith({ email: 'user@example.test', password: 'Strong1!' });
    expect(fixture.nativeElement.textContent).toContain('Signing in…');
    expect((fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBe(true);

    fixture.nativeElement.querySelector('form')?.dispatchEvent(new Event('submit'));
    expect(session.login).toHaveBeenCalledTimes(1);

    pending.next({ id: 'user-1', email: 'user@example.test', name: 'User', roles: [], userType: 'Member' });
    pending.complete();
    fixture.detectChanges();

    expect(password.value).toBe('');
    expect(fixture.nativeElement.textContent).toContain('Sign in');
  });

  it('shows a client-side email format error', async () => {
    const fixture = await create();
    const email = fixture.nativeElement.querySelector('#email') as HTMLInputElement;
    const password = fixture.nativeElement.querySelector('#password') as HTMLInputElement;
    email.value = 'not-an-email'; email.dispatchEvent(new Event('input'));
    password.value = 'Strong1!'; password.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.nativeElement.querySelector('form')?.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Enter a valid email address.');
    expect(session.login).not.toHaveBeenCalled();
  });

  it('maps invalid credentials to the English error message', async () => {
    session.login.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    const fixture = await create();
    const email = fixture.nativeElement.querySelector('#email') as HTMLInputElement;
    const password = fixture.nativeElement.querySelector('#password') as HTMLInputElement;
    email.value = 'user@example.test'; email.dispatchEvent(new Event('input'));
    password.value = 'Wrong1!'; password.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.nativeElement.querySelector('form')?.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent)
      .toContain('The email or password is incorrect.');
  });

  it.each([
    { name: 'non-http error', error: new Error('boom'), message: 'Unable to sign in. Please try again.' },
    { name: 'network error', error: new HttpErrorResponse({ status: 0 }), message: 'Unable to reach the server. Check your connection and try again.' },
    { name: 'forbidden', error: new HttpErrorResponse({ status: 403 }), message: 'Your account is not allowed to sign in.' },
    { name: 'server error', error: new HttpErrorResponse({ status: 500 }), message: 'We could not complete sign-in. Please try again later.' },
  ])('maps login $name to a friendly message', async ({ error, message }) => {
    session.login.mockReturnValue(throwError(() => error));
    const fixture = await create();
    const email = fixture.nativeElement.querySelector('#email') as HTMLInputElement;
    const password = fixture.nativeElement.querySelector('#password') as HTMLInputElement;
    email.value = 'user@example.test'; email.dispatchEvent(new Event('input'));
    password.value = 'Strong1!'; password.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.nativeElement.querySelector('form')?.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain(message);
  });

  it('maps backend validation fields to friendly inline messages', async () => {
    session.login.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 400, error: { errors: { Email: ['Invalid email format.'], Password: ['Password is required.'] } },
    })));
    const fixture = await create();
    const email = fixture.nativeElement.querySelector('#email') as HTMLInputElement;
    const password = fixture.nativeElement.querySelector('#password') as HTMLInputElement;
    email.value = 'user@example.test'; email.dispatchEvent(new Event('input'));
    password.value = 'Wrong1!'; password.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.nativeElement.querySelector('form')?.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Enter a valid email address.');
    expect(fixture.nativeElement.textContent).toContain('Enter your password.');
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Please review the highlighted fields.');
  });

  it('maps email validation variants and password rule failures to friendly messages', async () => {
    session.login.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 400,
      error: {
        errors: {
          Email: ['Email must not exceed 256 characters.'],
          Password: ['Password must contain an uppercase letter.'],
        },
      },
    })));
    const fixture = await create();
    const email = fixture.nativeElement.querySelector('#email') as HTMLInputElement;
    const password = fixture.nativeElement.querySelector('#password') as HTMLInputElement;
    email.value = 'user@example.test'; email.dispatchEvent(new Event('input'));
    password.value = 'Strong1!'; password.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.nativeElement.querySelector('form')?.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Email must be 256 characters or fewer.');
    expect(fixture.nativeElement.textContent).toContain('Your password does not meet the required security rules.');
  });

  it('shows a security error for a non-validation antiforgery response', async () => {
    session.login.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: 'Bad Request' })));
    const fixture = await create();
    const email = fixture.nativeElement.querySelector('#email') as HTMLInputElement;
    const password = fixture.nativeElement.querySelector('#password') as HTMLInputElement;
    email.value = 'user@example.test'; email.dispatchEvent(new Event('input'));
    password.value = 'Strong1!'; password.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.nativeElement.querySelector('form')?.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('The security check failed.');
  });

  it('shows an error when initial session lookup fails', async () => {
    session.ensureLoaded.mockReturnValue(throwError(() => new Error('offline')));
    const fixture = await create();
    expect(fixture.nativeElement.textContent).toContain('Unable to connect to the server.');
  });

  it('maps external provider errors from the route', async () => {
    const fixture = await create('account_already_exists');
    expect(fixture.nativeElement.textContent).toContain('An account already uses this email.');
  });

  it('renders authenticated state and submits logout', async () => {
    currentUser.set({ id: 'user-1', email: 'user@example.test', name: 'User', roles: [], userType: 'Member' });
    status.set('authenticated');
    const fixture = await create();
    expect(fixture.nativeElement.textContent).toContain('Signed in');
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(session.logout).toHaveBeenCalledOnce();
  });

  it('ignores logout clicks while a request is already in flight', async () => {
    currentUser.set({ id: 'user-1', email: 'user@example.test', name: 'User', roles: [], userType: 'Member' });
    status.set('authenticated');
    const pending = new Subject<void>();
    session.logout.mockReturnValue(pending.asObservable());
    const fixture = await create();
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

    button.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Signing out…');
    expect(button.disabled).toBe(true);

    button.click();
    expect(session.logout).toHaveBeenCalledTimes(1);

    pending.complete();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Sign out');
  });

  it('shows an English sign-out failure message', async () => {
    currentUser.set({ id: 'user-1', email: 'user@example.test', name: 'User', roles: [], userType: 'Member' });
    status.set('authenticated');
    session.logout.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    const fixture = await create();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent)
      .toContain('Unable to reach the server to sign out.');
  });

  it.each([
    { name: 'antiforgery failure', error: new HttpErrorResponse({ status: 400 }), message: 'The security check failed. Refresh the page and try again.' },
    { name: 'generic failure', error: new Error('boom'), message: 'We could not sign you out. Please try again.' },
  ])('maps logout $name to a friendly message', async ({ error, message }) => {
    currentUser.set({ id: 'user-1', email: 'user@example.test', name: 'User', roles: [], userType: 'Member' });
    status.set('authenticated');
    session.logout.mockReturnValue(throwError(() => error));
    const fixture = await create();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain(message);
  });
});
