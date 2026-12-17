import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { maintenaxAuth } from './auth-service';
import { hasAllPermissions, hasAnyPermission, hasPermission } from './rbac';
import { evaluateRouteAccess } from './route-guard';
import type {
  AuthContextUser,
  Permission,
  RoleCode,
  RouteEvaluationResult,
} from './types';

interface AuthContextValue {
  user: AuthContextUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<AuthContextUser | null>;
  signOut: () => Promise<void>;
  can: (permission: Permission) => boolean;
  canAny: (permissions: readonly Permission[]) => boolean;
  canAll: (permissions: readonly Permission[]) => boolean;
  evaluateRoute: (
    pathname: string,
    allowedRoles?: RoleCode[],
    requiredPermissions?: Permission[],
  ) => RouteEvaluationResult;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  initialUser = null,
}: {
  children: ReactNode;
  initialUser?: AuthContextUser | null;
}) {
  const [user, setUser] = useState<AuthContextUser | null>(initialUser);
  const [loading, setLoading] = useState<boolean>(initialUser === null);

  useEffect(() => {
    setUser(initialUser);
    if (initialUser !== null) {
      setLoading(false);
    }
  }, [initialUser]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const ctx = await maintenaxAuth.getCurrentAuthContext();
      setUser(ctx?.user ?? null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      if (initialUser === null) {
        await refresh();
      }
      try {
        const { data } = maintenaxAuth.onAuthStateChange(() => {
          if (active) {
            void refresh();
          }
        });
        unsubscribe = () => data.subscription.unsubscribe();
      } catch {
        // Supabase env non configuré dans l'environnement local d'exploration
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [initialUser, refresh]);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await maintenaxAuth.signInWithPassword(email, password);
    setUser(result.user);
    return result.user;
  }, []);

  const signOut = useCallback(async () => {
    await maintenaxAuth.signOut();
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      refresh,
      signIn,
      signOut,
      can: (permission) => hasPermission(user, permission),
      canAny: (permissions) => hasAnyPermission(user, permissions),
      canAll: (permissions) => hasAllPermissions(user, permissions),
      evaluateRoute: (pathname, allowedRoles, requiredPermissions) =>
        evaluateRouteAccess(pathname, user, {
          allowedRoles,
          requiredPermissions,
        }),
    }),
    [user, loading, refresh, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth doit être utilisé à l’intérieur de <AuthProvider>.');
  }
  return ctx;
}

export function usePermission(permission: Permission): boolean {
  const { can } = useAuth();
  return can(permission);
}

interface PermissionGateProps {
  permission?: Permission;
  anyOf?: readonly Permission[];
  allOf?: readonly Permission[];
  fallback?: ReactNode;
  children: ReactNode;
}

export function PermissionGate({
  permission,
  anyOf,
  allOf,
  fallback = null,
  children,
}: PermissionGateProps) {
  const { can, canAny, canAll } = useAuth();

  if (permission && !can(permission)) {
    return <>{fallback}</>;
  }
  if (anyOf && !canAny(anyOf)) {
    return <>{fallback}</>;
  }
  if (allOf && !canAll(allOf)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

interface ProtectedRouteProps {
  pathname: string;
  allowedRoles?: RoleCode[];
  requiredPermissions?: Permission[];
  loadingFallback?: ReactNode;
  onDenied?: (result: RouteEvaluationResult) => ReactNode;
  children: ReactNode;
}

export function ProtectedRoute({
  pathname,
  allowedRoles,
  requiredPermissions,
  loadingFallback = null,
  onDenied,
  children,
}: ProtectedRouteProps) {
  const { loading, evaluateRoute } = useAuth();

  if (loading) {
    return <>{loadingFallback}</>;
  }

  const evaluation = evaluateRoute(pathname, allowedRoles, requiredPermissions);
  if (!evaluation.allowed) {
    return <>{onDenied ? onDenied(evaluation) : null}</>;
  }

  return <>{children}</>;
}
