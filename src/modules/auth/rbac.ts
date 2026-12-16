import { ROLE_DEFINITIONS } from './permissions';
import type { AuthContextUser, Permission, RoleCode } from './types';

export class AuthorizationError extends Error {
  readonly code: 'UNAUTHENTICATED' | 'FORBIDDEN';
  readonly missingPermissions: Permission[];

  constructor(
    message: string,
    code: 'UNAUTHENTICATED' | 'FORBIDDEN' = 'FORBIDDEN',
    missingPermissions: Permission[] = [],
  ) {
    super(message);
    this.name = 'AuthorizationError';
    this.code = code;
    this.missingPermissions = missingPermissions;
  }
}

export function getEffectivePermissions(
  user: Pick<AuthContextUser, 'roleCode' | 'permissions'>,
): Set<Permission> {
  const basePermissions = ROLE_DEFINITIONS[user.roleCode]?.permissions ?? [];
  return new Set<Permission>([...basePermissions, ...user.permissions]);
}

export function isPlatformAdmin(
  user: Pick<AuthContextUser, 'roleCode'> | null | undefined,
): boolean {
  return user?.roleCode === 'super_admin';
}

export function isCompanyAdmin(
  user: Pick<AuthContextUser, 'roleCode'> | null | undefined,
): boolean {
  return user?.roleCode === 'company_admin';
}

export function hasPermission(
  user: Pick<AuthContextUser, 'roleCode' | 'permissions' | 'isActive'> | null | undefined,
  permission: Permission,
): boolean {
  if (!user || !user.isActive) return false;
  if (user.roleCode === 'super_admin' && permission.startsWith('platform:')) {
    return true;
  }
  return getEffectivePermissions(user).has(permission);
}

export function hasAnyPermission(
  user: Pick<AuthContextUser, 'roleCode' | 'permissions' | 'isActive'> | null | undefined,
  permissions: readonly Permission[],
): boolean {
  if (permissions.length === 0) return true;
  return permissions.some((perm) => hasPermission(user, perm));
}

export function hasAllPermissions(
  user: Pick<AuthContextUser, 'roleCode' | 'permissions' | 'isActive'> | null | undefined,
  permissions: readonly Permission[],
): boolean {
  if (permissions.length === 0) return true;
  return permissions.every((perm) => hasPermission(user, perm));
}

export function assertPermission(
  user: AuthContextUser | null | undefined,
  permission: Permission,
): asserts user is AuthContextUser {
  if (!user) {
    throw new AuthorizationError('Authentification requise.', 'UNAUTHENTICATED');
  }
  if (!user.isActive) {
    throw new AuthorizationError('Compte utilisateur désactivé.', 'FORBIDDEN');
  }
  if (!hasPermission(user, permission)) {
    throw new AuthorizationError(
      `Permission insuffisante : ${permission}`,
      'FORBIDDEN',
      [permission],
    );
  }
}

export function getDefaultRedirectPath(
  roleCode: RoleCode,
  companySlug?: string,
): string {
  const def = ROLE_DEFINITIONS[roleCode];
  return def ? def.defaultHomePath(companySlug) : '/login';
}
