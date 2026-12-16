import type { AuthChangeEvent, Session, SupabaseClient } from '@supabase/supabase-js';
import { getRolePermissions } from './permissions';
import { assertPermission, AuthorizationError } from './rbac';
import { evaluateRouteAccess } from './route-guard';
import { getMaintenaxSupabaseClient } from './supabase-client';
import type {
  AuthContextUser,
  Permission,
  RoleCode,
  RouteEvaluationResult,
  RoutePolicy,
} from './types';

interface RawUserProfileRow {
  id: string;
  email: string;
  full_name: string;
  company_id: string;
  role_id: string;
  client_id: string | null;
  is_active: boolean;
  companies:
    | {
        id: string;
        slug: string;
        name: string;
        status: 'active' | 'suspended' | 'archived';
      }
    | Array<{
        id: string;
        slug: string;
        name: string;
        status: 'active' | 'suspended' | 'archived';
      }>
    | null;
  roles:
    | {
        id: string;
        code: RoleCode;
        name: string;
        permissions: Permission[];
      }
    | Array<{
        id: string;
        code: RoleCode;
        name: string;
        permissions: Permission[];
      }>
    | null;
}

export class MaintenaxAuthService {
  private readonly clientFactory: () => SupabaseClient;

  constructor(clientFactory: () => SupabaseClient = getMaintenaxSupabaseClient) {
    this.clientFactory = clientFactory;
  }

  async signInWithPassword(email: string, password: string) {
    const supabase = this.clientFactory();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      throw error;
    }

    const context = await this.getCurrentAuthContext();
    return { session: data.session, user: context };
  }

  async signOut(): Promise<void> {
    const supabase = this.clientFactory();
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw error;
    }
  }

  async sendPasswordReset(email: string, redirectTo: string): Promise<void> {
    const supabase = this.clientFactory();
    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      { redirectTo },
    );
    if (error) {
      throw error;
    }
  }

  onAuthStateChange(
    callback: (event: AuthChangeEvent, session: Session | null) => void,
  ) {
    const supabase = this.clientFactory();
    return supabase.auth.onAuthStateChange(callback);
  }

  async getCurrentAuthContext(): Promise<AuthContextUser | null> {
    const supabase = this.clientFactory();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }

    const { data, error } = await supabase
      .from('users')
      .select(
        `
        id,
        email,
        full_name,
        company_id,
        role_id,
        client_id,
        is_active,
        companies:company_id (id, slug, name, status),
        roles:role_id (id, code, name, permissions)
      `,
      )
      .eq('id', user.id)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    const row = data as unknown as RawUserProfileRow;
    const company = Array.isArray(row.companies)
      ? row.companies[0]
      : row.companies;
    const role = Array.isArray(row.roles) ? row.roles[0] : row.roles;

    if (!company || !role) {
      return null;
    }

    const roleCode = role.code;
    const dbPermissions = Array.isArray(role.permissions) ? role.permissions : [];
    const mergedPermissions = Array.from(
      new Set<Permission>([...getRolePermissions(roleCode), ...dbPermissions]),
    );

    return {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      companyId: row.company_id,
      company,
      roleId: row.role_id,
      roleCode,
      roleName: role.name,
      clientId: row.client_id,
      isActive: row.is_active,
      permissions: mergedPermissions,
    };
  }

  async requireAuthContext(requiredPermission?: Permission): Promise<AuthContextUser> {
    const ctx = await this.getCurrentAuthContext();
    if (!ctx) {
      throw new AuthorizationError('Session expirée ou non authentifiée.', 'UNAUTHENTICATED');
    }
    if (requiredPermission) {
      assertPermission(ctx, requiredPermission);
    }
    return ctx;
  }

  async requireRouteAccess(
    pathname: string,
    customPolicy?: Partial<RoutePolicy>,
  ): Promise<RouteEvaluationResult & { user: AuthContextUser | null }> {
    const user = await this.getCurrentAuthContext();
    const evaluation = evaluateRouteAccess(pathname, user, customPolicy);
    return { ...evaluation, user };
  }

  async updateCompanyRolePermissions(
    roleId: string,
    permissions: Permission[],
  ): Promise<void> {
    const ctx = await this.requireAuthContext('roles:manage');
    const supabase = this.clientFactory();

    const { error } = await supabase
      .from('roles')
      .update({ permissions })
      .eq('id', roleId)
      .eq('company_id', ctx.companyId)
      .eq('is_system', false);

    if (error) {
      throw error;
    }
  }

  async assignUserRole(targetUserId: string, roleId: string): Promise<void> {
    const ctx = await this.requireAuthContext('users:manage');
    const supabase = this.clientFactory();

    const { error } = await supabase
      .from('users')
      .update({ role_id: roleId })
      .eq('id', targetUserId)
      .eq('company_id', ctx.companyId);

    if (error) {
      throw error;
    }
  }
}

export const maintenaxAuth = new MaintenaxAuthService();
