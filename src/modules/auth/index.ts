export type {
  AuthCompany,
  AuthContextUser,
  Permission,
  RoleCode,
  RoleDefinition,
  RoleScope,
  RouteEvaluationResult,
  RoutePolicy,
} from './types';

export { ALL_PERMISSIONS, getRolePermissions, ROLE_DEFINITIONS } from './permissions';

export {
  assertPermission,
  AuthorizationError,
  getDefaultRedirectPath,
  getEffectivePermissions,
  hasAllPermissions,
  hasAnyPermission,
  hasPermission,
  isCompanyAdmin,
  isPlatformAdmin,
} from './rbac';

export {
  evaluateRouteAccess,
  matchRoutePolicy,
  ROUTE_POLICIES,
} from './route-guard';

export {
  getMaintenaxSupabaseClient,
  SupabaseConfigError,
} from './supabase-client';

export { maintenaxAuth, MaintenaxAuthService } from './auth-service';

export {
  AuthProvider,
  PermissionGate,
  ProtectedRoute,
  useAuth,
  usePermission,
} from './AuthGuard';
