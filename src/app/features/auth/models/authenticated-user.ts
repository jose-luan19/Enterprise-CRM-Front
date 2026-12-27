export type UserType = 'Member' | 'PlatformAdmin';

export interface AuthenticatedUser {
  readonly id: string;
  readonly email: string | null;
  readonly name: string | null;
  readonly roles: readonly string[];
  readonly userType: UserType;
}
