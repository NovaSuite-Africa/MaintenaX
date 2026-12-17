import type { AuthChangeEvent, Session, SupabaseClient } from '@supabase/supabase-js';
import type { RegistrationPayload } from '../../components/public/RegisterPage';
import { getRolePermissions } from './permissions';
import { assertPermission, AuthorizationError } from './rbac';
import { evaluateRouteAccess } from './route-guard';
import {
  getMaintenaxSupabaseClient,
  isSupabaseConfigured,
} from './supabase-client';
import type {
  AuthContextUser,
  Permission,
  RoleCode,
  RouteEvaluationResult,
  RoutePolicy,
} from './types';

interface RawCompanyUserRow {
  id: string;
  user_id: string | null;
  email: string;
  full_name: string;
  job_title: string;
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

  isConfigured(): boolean {
    return isSupabaseConfigured();
  }

  async signInWithPassword(
    email: string,
    password: string,
    rememberMe = true,
  ): Promise<{ session: Session | null; user: AuthContextUser | null }> {
    const supabase = this.clientFactory();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      throw error;
    }

    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          'maintenax_remember_session',
          rememberMe ? 'true' : 'false',
        );
      } catch {
        // Ignore storage errors
      }
    }

    const context = await this.getCurrentAuthContext();
    return {
      session: data.session,
      user: context?.user ?? null,
    };
  }

  async registerTenantWithAuth(payload: RegistrationPayload): Promise<{
    requiresEmailConfirmation: boolean;
    companySlug: string;
    user: AuthContextUser | null;
  }> {
    const supabase = this.clientFactory();
    const { data: signUpData, error: signUpError } =
      await supabase.auth.signUp({
        email: payload.adminEmail.trim().toLowerCase(),
        password: payload.password,
        options: {
          data: {
            full_name: payload.adminName.trim(),
            job_title: payload.adminTitle.trim(),
          },
          emailRedirectTo:
            typeof window !== 'undefined'
              ? `${window.location.origin}/login`
              : undefined,
        },
      });

    if (signUpError) {
      throw signUpError;
    }

    // If email confirmation is required by Supabase project settings, signUpData.session is null
    if (!signUpData.session) {
      return {
        requiresEmailConfirmation: true,
        companySlug: payload.slug,
        user: null,
      };
    }

    const { error: rpcError } = await supabase.rpc(
      'provision_tenant_workspace',
      {
        p_company_name: payload.companyName,
        p_slug: payload.slug,
        p_logo_url: payload.logoUrl,
        p_address: payload.address,
        p_phone: payload.phone,
        p_company_email: payload.companyEmail,
        p_website: payload.website,
        p_country: payload.country,
        p_city: payload.city,
        p_language: payload.language,
        p_currency: payload.currency,
        p_timezone: payload.timezone,
        p_admin_name: payload.adminName,
        p_admin_title: payload.adminTitle,
        p_plan_code: payload.planCode,
        p_billing_interval: payload.billingInterval,
      },
    );

    if (rpcError) {
      throw rpcError;
    }

    const context = await this.getCurrentAuthContext();
    return {
      requiresEmailConfirmation: false,
      companySlug: payload.slug,
      user: context?.user ?? null,
    };
  }

  async signOut(): Promise<void> {
    if (!isSupabaseConfigured()) return;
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

  async updatePassword(newPassword: string): Promise<void> {
    const supabase = this.clientFactory();
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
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

  async getAccessToken(): Promise<string | null> {
    if (!isSupabaseConfigured()) return null;
    const supabase = this.clientFactory();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token ?? null;
  }

  async getCurrentAuthContext(): Promise<{
    user: AuthContextUser;
    companyUserId: string;
  } | null> {
    if (!isSupabaseConfigured()) return null;
    const supabase = this.clientFactory();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }

    const { data, error } = await supabase
      .from('company_users')
      .select(
        `
        id,
        user_id,
        email,
        full_name,
        job_title,
        company_id,
        role_id,
        client_id,
        is_active,
        companies:company_id (id, slug, name, status),
        roles:role_id (id, code, name, permissions)
      `,
      )
      .eq('user_id', user.id)
      .eq('is_active', true)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    const row = data as unknown as RawCompanyUserRow;
    const company = Array.isArray(row.companies)
      ? row.companies[0]
      : row.companies;
    const role = Array.isArray(row.roles) ? row.roles[0] : row.roles;

    if (!company || !role) {
      return null;
    }

    const roleCode = role.code;
    const dbPermissions = Array.isArray(role.permissions)
      ? role.permissions
      : [];
    const mergedPermissions = Array.from(
      new Set<Permission>([...getRolePermissions(roleCode), ...dbPermissions]),
    );

    return {
      companyUserId: row.id,
      user: {
        id: user.id,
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
      },
    };
  }

  async requireAuthContext(
    requiredPermission?: Permission,
  ): Promise<AuthContextUser> {
    const res = await this.getCurrentAuthContext();
    if (!res) {
      throw new AuthorizationError(
        'Session expirée ou non authentifiée.',
        'UNAUTHENTICATED',
      );
    }
    if (requiredPermission) {
      assertPermission(res.user, requiredPermission);
    }
    return res.user;
  }

  async requireRouteAccess(
    pathname: string,
    customPolicy?: Partial<RoutePolicy>,
  ): Promise<RouteEvaluationResult & { user: AuthContextUser | null }> {
    const res = await this.getCurrentAuthContext();
    const user = res?.user ?? null;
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
}

export const maintenaxAuth = new MaintenaxAuthService();
