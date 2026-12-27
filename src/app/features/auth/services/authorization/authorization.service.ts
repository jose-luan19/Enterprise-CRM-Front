import { Service } from '@angular/core';
import type { AuthenticatedUser, UserType } from '../../models/authenticated-user';

@Service()
export class AuthorizationService {
  canAccessUserType(user: AuthenticatedUser, allowedTypes: readonly UserType[]): boolean {
    return allowedTypes.includes(user.userType);
  }

  hasRole(user: AuthenticatedUser, role: string): boolean {
    return user.roles.includes(role);
  }
}
