import { getDefaultRedirectPath, hasAllPermissions, hasAnyPermission } from './rbac';
import type {
  AuthContextUser,
  Permission,
  RouteEvaluationResult,
  RoutePolicy,
} from './types';

export const ROUTE_POLICIES: readonly RoutePolicy[] = [
  {
    pattern: '/platform',
    description: 'Console NovaSuite Super Admin uniquement',
    allowedRoles: ['super_admin'],
    requiredPermissions: ['platform:manage'],
    requireActiveCompany: false,
  },
  {
    pattern: '/app/:tenantSlug/admin',
    description: 'Console Company Admin (Gouvernance, Équipe, Clients, Abonnement)',
    allowedRoles: ['company_admin'],
    requiredPermissions: ['company:manage'],
    requireActiveCompany: true,
  },
  {
    pattern: '/app/:tenantSlug/operations',
    description: 'Console Operations Manager (Dispatch, Workflow, Techniciens, Actifs)',
    allowedRoles: ['technical_manager'],
    requiredPermissions: ['interventions:assign'],
    requireActiveCompany: true,
  },
  {
    pattern: '/app/:tenantSlug/tech',
    description: 'Espace Technicien Terrain (Missions assignées & Pièces)',
    allowedRoles: ['technician'],
    requiredPermissions: ['interventions:execute'],
    requireActiveCompany: true,
  },
  {
    pattern: '/app/:tenantSlug/portal',
    description: 'Portail Client B2B (Parc, Demandes, Contrats & Factures)',
    allowedRoles: ['client'],
    requiredPermissions: ['interventions:read_own'],
    requireActiveCompany: true,
  },
];

function extractTenantSlug(pathname: string): string | null {
  const match = pathname.match(/^\/app\/([a-z0-9-]+)(?:\/|$)/i);
  return match?.[1] ?? null;
}

export function matchRoutePolicy(pathname: string): RoutePolicy | undefined {
  // Match longest/most specific normalized pattern first
  const sorted = [...ROUTE_POLICIES].sort(
    (a, b) => b.pattern.length - a.pattern.length,
  );

  return sorted.find((policy) => {
    const regexStr =
      '^' +
      policy.pattern
        .replace(':tenantSlug', '[a-z0-9-]+')
        .replace(/\//g, '\\/') +
      '(?:\\/|$)';
    return new RegExp(regexStr, 'i').test(pathname);
  });
}

export function evaluateRouteAccess(
  pathname: string,
  user: AuthContextUser | null,
  customPolicy?: Partial<RoutePolicy>,
): RouteEvaluationResult {
  if (!user) {
    return {
      allowed: false,
      reason: 'UNAUTHENTICATED',
      redirectTo: `/login?next=${encodeURIComponent(pathname)}`,
    };
  }

  if (!user.isActive) {
    return {
      allowed: false,
      reason: 'USER_INACTIVE',
      redirectTo: '/login?error=account_disabled',
    };
  }

  const matchedPolicy = matchRoutePolicy(pathname);
  const policy: RoutePolicy | undefined = customPolicy
    ? {
        pattern: pathname,
        description: matchedPolicy?.description ?? 'Route protégée',
        ...matchedPolicy,
        ...customPolicy,
      }
    : matchedPolicy;

  const urlTenantSlug = extractTenantSlug(pathname);
  const requireActiveCompany = policy?.requireActiveCompany ?? Boolean(urlTenantSlug);

  if (requireActiveCompany && user.company.status !== 'active' && user.roleCode !== 'super_admin') {
    return {
      allowed: false,
      reason: 'COMPANY_SUSPENDED',
      redirectTo: '/account-suspended',
    };
  }

  // Isolation multi-tenant stricte sur /app/[tenantSlug]
  if (
    urlTenantSlug &&
    user.roleCode !== 'super_admin' &&
    user.company.slug !== urlTenantSlug
  ) {
    return {
      allowed: false,
      reason: 'TENANT_MISMATCH',
      redirectTo: getDefaultRedirectPath(user.roleCode, user.company.slug),
    };
  }

  if (policy?.allowedRoles && !policy.allowedRoles.includes(user.roleCode)) {
    return {
      allowed: false,
      reason: 'ROLE_FORBIDDEN',
      redirectTo: getDefaultRedirectPath(user.roleCode, user.company.slug),
    };
  }

  const requiredPerms: Permission[] = policy?.requiredPermissions ?? [];
  if (requiredPerms.length > 0) {
    const ok = policy?.requireAllPermissions === false
      ? hasAnyPermission(user, requiredPerms)
      : hasAllPermissions(user, requiredPerms);

    if (!ok) {
      return {
        allowed: false,
        reason: 'PERMISSION_DENIED',
        redirectTo: getDefaultRedirectPath(user.roleCode, user.company.slug),
        missingPermissions: requiredPerms,
      };
    }
  }

  return { allowed: true };
}
