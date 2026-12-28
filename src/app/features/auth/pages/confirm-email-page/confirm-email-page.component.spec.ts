import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthenticationService } from '../../services/authentication/authentication.service';
import { AuthenticationSessionService } from '../../services/authentication/authentication-session.service';
import { ConfirmEmailPageComponent } from './confirm-email-page.component';
import type { AuthenticatedUser } from '../../models/authenticated-user';

describe('ConfirmEmailPageComponent', () => {
  const user: AuthenticatedUser = {
    id: 'user-1', email: 'user@example.test', name: 'User', roles: [], userType: 'Member',
  };
  let authentication: { confirmEmail: ReturnType<typeof vi.fn> };
  let session: { refreshCurrentUser: ReturnType<typeof vi.fn> };

  async function create(params: Record<string, string> = { userId: 'user-1', token: 'token-value' }) {
    await TestBed.configureTestingModule({
      imports: [ConfirmEmailPageComponent],
      providers: [
        { provide: AuthenticationService, useValue: authentication },
        { provide: AuthenticationSessionService, useValue: session },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(params) } } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(ConfirmEmailPageComponent);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(() => {
    authentication = { confirmEmail: vi.fn(() => of(undefined)) };
    session = { refreshCurrentUser: vi.fn(() => of(null)) };
  });

  it('rejects incomplete confirmation links without sending a request', async () => {
    const fixture = await create({ userId: 'user-1' });
    expect(fixture.nativeElement.textContent).toContain('This confirmation link is incomplete or invalid.');
    expect(authentication.confirmEmail).not.toHaveBeenCalled();
  });

  it('confirms a regular email and shows the successful state', async () => {
    const fixture = await create();
    expect(authentication.confirmEmail).toHaveBeenCalledWith({ userId: 'user-1', token: 'token-value', externalLinkToken: undefined });
    expect(fixture.nativeElement.textContent).toContain('Your email address is confirmed.');
    expect(fixture.nativeElement.querySelector('a[routerLink="/login"]')).not.toBeNull();
  });

  it('confirms external linking and reports an authenticated session', async () => {
    session.refreshCurrentUser.mockReturnValue(of(user));
    const fixture = await create({ userId: 'user-1', token: 'token-value', externalLinkToken: 'link-token' });
    expect(authentication.confirmEmail).toHaveBeenCalledWith({ userId: 'user-1', token: 'token-value', externalLinkToken: 'link-token' });
    expect(fixture.nativeElement.textContent).toContain('the external provider is linked, and you are signed in.');
  });

  it('maps an invalid confirmation token to an actionable error', async () => {
    authentication.confirmEmail.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400 })));
    const fixture = await create();
    expect(fixture.nativeElement.textContent).toContain('This confirmation link is invalid or has expired.');
  });

  it('maps external linking conflicts separately', async () => {
    authentication.confirmEmail.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    const fixture = await create({ userId: 'user-1', token: 'token-value', externalLinkToken: 'link-token' });
    expect(fixture.nativeElement.textContent).toContain('this provider could not be linked.');
  });

  it.each([
    { name: 'non-http error', error: new Error('boom'), message: 'We could not confirm your email address. Please try again.' },
    { name: 'network error', error: new HttpErrorResponse({ status: 0 }), message: 'Unable to reach the server. Check your connection and try again.' },
    { name: 'forbidden external link', error: new HttpErrorResponse({ status: 403 }), message: 'Your email is confirmed, but this account needs another verification step before the provider can be linked.' },
    { name: 'server error', error: new HttpErrorResponse({ status: 500 }), message: 'We could not confirm your email address. Please try again later.' },
  ])('maps confirmation $name to a friendly message', async ({ error, message }) => {
    authentication.confirmEmail.mockReturnValue(throwError(() => error));
    const fixture = await create();
    expect(fixture.nativeElement.textContent).toContain(message);
  });

  it('does not show the external-link conflict message for a regular confirmation conflict', async () => {
    authentication.confirmEmail.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    const fixture = await create();
    expect(fixture.nativeElement.textContent).toContain('We could not confirm your email address. Please try again later.');
  });

  it('treats a failed optional session refresh as confirmed email', async () => {
    session.refreshCurrentUser.mockReturnValue(throwError(() => new Error('session unavailable')));
    const fixture = await create({ userId: 'user-1', token: 'token-value', externalLinkToken: 'link-token' });
    expect(fixture.nativeElement.textContent).toContain('Return to sign in if your session did not start.');
  });
});
