import { AuthorizationService } from './authorization.service';
import type { AuthenticatedUser } from '../../models/authenticated-user';

describe('AuthorizationService', () => {
  const service = new AuthorizationService();
  const user: AuthenticatedUser = {
    id: 'user-1', email: null, name: 'User', roles: ['Member', 'Owner'], userType: 'Member',
  };

  it('allows a user type included in the permitted types', () => {
    expect(service.canAccessUserType(user, ['Member', 'PlatformAdmin'])).toBe(true);
  });

  it('rejects a user type outside the permitted types', () => {
    expect(service.canAccessUserType(user, ['PlatformAdmin'])).toBe(false);
  });

  it('checks roles by exact match', () => {
    expect(service.hasRole(user, 'Owner')).toBe(true);
    expect(service.hasRole(user, 'owner')).toBe(false);
  });
});
