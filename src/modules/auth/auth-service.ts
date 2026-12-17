import type {
  AuthChangeEvent,
  Session,
  SupabaseClient,
  User,
} from '@supabase/supabase-js';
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
        code: string;
        name: string;
        permissions: Permission[];
        is_system?: boolean;
      }
    | Array<{
        id: string;
        code: string;
        name: string;
        permissions: Permission[];
        is_system?: boolean;
      }>
    | null;
}

interface PendingCompanyMetadata {
  companyName: string;
  slug: string;
  address: string;
  phone: string;
  companyEmail: string;
  website: string;
  country: string;
  city: string;
  language: string;
  currency: string;
  timezone: string;
  adminName: string;
  adminTitle: string;
  planCode: string;
  billingInterval: string;
}

export interface AuthContextResult {
  user: AuthContextUser;
  companyUserId: string;
  jobTitle: string;
  technicianId: string | null;
}

const KNOWN_ROLE_CODES: readonly RoleCode[] = [
  'super_admin',
  'company_admin',
  'technical_manager',
  'technician',
  'client',
];

function resolveRoleCode(rawCode: string, permissions: Permission[]): RoleCode {
  if ((KNOWN_ROLE_CODES as readonly string[]).includes(rawCode)) {
    return rawCode as RoleCode;
  }
  if (permissions.includes('company:manage')) return 'company_admin';
  if (permissions.includes('interventions:assign')) return 'technical_manager';
  if (permissions.includes('interventions:execute')) return 'technician';
  return 'client';
}

export function formatSupabaseAuthError(err: unknown): string {
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message: unknown }).message)
        : String(err ?? '');

  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Adresse e-mail ou mot de passe incorrect.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Votre adresse e-mail n’est pas encore confirmée. Vérifiez votre boîte de réception ou renvoyez le lien de confirmation.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'Cette adresse e-mail est déjà associée à un compte. Connectez-vous ou réinitialisez votre mot de passe.';
  }
  if (lower.includes('companies_slug_key') || lower.includes('slug')) {
    if (lower.includes('duplicate') || lower.includes('unique')) {
      return 'Cet identifiant URL (slug) est déjà utilisé par une autre entreprise.';
    }
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Trop de tentatives effectuées. Patientez quelques instants avant de réessayer.';
  }
  if (lower.includes('password should be at least')) {
    return 'Le mot de passe doit contenir au moins 8 caractères.';
  }
  return message || 'Une erreur inattendue est survenue avec Supabase.';
}

export class MaintenaxAuthService {
  private readonly clientFactory: () => SupabaseClient;

  constructor(clientFactory: () => SupabaseClient = getMaintenaxSupabaseClient) {
    this.clientFactory = clientFactory;
  }

  isConfigured(): boolean {
    return isSupabaseConfigured();
  }

  async getSession(): Promise<Session | null> {
    if (!isSupabaseConfigured()) return null;
    const supabase = this.clientFactory();
    const { data, error } = await supabase.auth.getSession();
    if (error) return null;
    return data.session;
  }

  async getAuthenticatedAuthUser(): Promise<User | null> {
    if (!isSupabaseConfigured()) return null;
    const supabase = this.clientFactory();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) return null;
    return user;
  }

  async signInWithPassword(
    email: string,
    password: string,
    rememberMe = true,
  ): Promise<{ session: Session | null; user: AuthContextUser | null; authUserId: string | null }> {
    const supabase = this.clientFactory();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) {
      throw new Error(formatSupabaseAuthError(error));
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
      authUserId: data.user?.id ?? null,
    };
  }

  async registerTenantWithAuth(payload: RegistrationPayload): Promise<{
    requiresEmailConfirmation: boolean;
    companySlug: string;
    email: string;
    user: AuthContextUser | null;
  }> {
    const supabase = this.clientFactory();
    const cleanEmail = payload.adminEmail.trim().toLowerCase();
    const cleanSlug = payload.slug.trim().toLowerCase();

    const pendingCompany: PendingCompanyMetadata = {
      companyName: payload.companyName.trim(),
      slug: cleanSlug,
      address: payload.address.trim(),
      phone: payload.phone.trim(),
      companyEmail: (payload.companyEmail || cleanEmail).trim().toLowerCase(),
      website: payload.website.trim(),
      country: payload.country.trim() || 'Guinée',
      city: payload.city.trim() || 'Conakry',
      language: payload.language || 'fr',
      currency: payload.currency || 'GNF',
      timezone: payload.timezone || 'Africa/Conakry',
      adminName: payload.adminName.trim(),
      adminTitle: payload.adminTitle.trim() || 'Directeur Général',
      planCode: payload.planCode || 'growth',
      billingInterval: payload.billingInterval || 'monthly',
    };

    const { data: signUpData, error: signUpError } =
      await supabase.auth.signUp({
        email: cleanEmail,
        password: payload.password,
        options: {
          data: {
            full_name: pendingCompany.adminName,
            job_title: pendingCompany.adminTitle,
            pending_company: pendingCompany,
          },
          emailRedirectTo:
            typeof window !== 'undefined'
              ? `${window.location.origin}/login`
              : undefined,
        },
      });

    if (signUpError) {
      throw new Error(formatSupabaseAuthError(signUpError));
    }

    // Supabase returns empty identities when email already exists and confirmation is enabled
    if (
      signUpData.user &&
      Array.isArray(signUpData.user.identities) &&
      signUpData.user.identities.length === 0
    ) {
      throw new Error(
        'Cette adresse e-mail est déjà associée à un compte existant. Veuillez vous connecter ou réinitialiser votre mot de passe.',
      );
    }

    // Email confirmation required -> no session yet; provisioning will finish automatically on first confirmed login
    if (!signUpData.session) {
      return {
        requiresEmailConfirmation: true,
        companySlug: cleanSlug,
        email: cleanEmail,
        user: null,
      };
    }

    const { error: rpcError } = await supabase.rpc(
      'provision_tenant_workspace',
      {
        p_company_name: pendingCompany.companyName,
        p_slug: pendingCompany.slug,
        p_logo_url: payload.logoUrl,
        p_address: pendingCompany.address,
        p_phone: pendingCompany.phone,
        p_company_email: pendingCompany.companyEmail,
        p_website: pendingCompany.website,
        p_country: pendingCompany.country,
        p_city: pendingCompany.city,
        p_language: pendingCompany.language,
        p_currency: pendingCompany.currency,
        p_timezone: pendingCompany.timezone,
        p_admin_name: pendingCompany.adminName,
        p_admin_title: pendingCompany.adminTitle,
        p_plan_code: pendingCompany.planCode,
        p_billing_interval: pendingCompany.billingInterval,
      },
    );

    if (rpcError) {
      throw new Error(formatSupabaseAuthError(rpcError));
    }

    // Clear pending_company metadata now that tenant workspace is provisioned
    await supabase.auth.updateUser({
      data: { pending_company: null },
    });

    const context = await this.getCurrentAuthContext();
    if (!context) {
      throw new Error(
        'L’entreprise a été créée mais le contexte utilisateur n’a pas pu être rechargé. Veuillez vous reconnecter.',
      );
    }

    return {
      requiresEmailConfirmation: false,
      companySlug: cleanSlug,
      email: cleanEmail,
      user: context.user,
    };
  }

  async resendConfirmationEmail(email: string): Promise<void> {
    const supabase = this.clientFactory();
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo:
          typeof window !== 'undefined'
            ? `${window.location.origin}/login`
            : undefined,
      },
    });
    if (error) {
      throw new Error(formatSupabaseAuthError(error));
    }
  }

  async signOut(): Promise<void> {
    if (!isSupabaseConfigured()) return;
    const supabase = this.clientFactory();
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(formatSupabaseAuthError(error));
    }
  }

  async sendPasswordReset(email: string, redirectTo: string): Promise<void> {
    const supabase = this.clientFactory();
    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      { redirectTo },
    );
    if (error) {
      throw new Error(formatSupabaseAuthError(error));
    }
  }

  async updatePassword(newPassword: string): Promise<void> {
    const supabase = this.clientFactory();
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) {
      throw new Error(formatSupabaseAuthError(error));
    }
  }

  async verifyAndChangePassword(
    email: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const supabase = this.clientFactory();
    const { error: verifyErr } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password: currentPassword,
    });
    if (verifyErr) {
      throw new Error('Le mot de passe actuel est incorrect.');
    }
    await this.updatePassword(newPassword);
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

  private async completePendingWorkspaceIfNeeded(
    supabase: SupabaseClient,
    user: User,
  ): Promise<void> {
    const pending = user.user_metadata?.pending_company as
      | PendingCompanyMetadata
      | undefined
      | null;
    if (!pending || !pending.companyName || !pending.slug) {
      return;
    }

    const { error } = await supabase.rpc('provision_tenant_workspace', {
      p_company_name: pending.companyName,
      p_slug: pending.slug,
      p_logo_url: null,
      p_address: pending.address ?? '',
      p_phone: pending.phone ?? '',
      p_company_email: pending.companyEmail ?? user.email ?? '',
      p_website: pending.website ?? '',
      p_country: pending.country ?? 'Guinée',
      p_city: pending.city ?? 'Conakry',
      p_language: pending.language ?? 'fr',
      p_currency: pending.currency ?? 'GNF',
      p_timezone: pending.timezone ?? 'Africa/Conakry',
      p_admin_name: pending.adminName ?? '',
      p_admin_title: pending.adminTitle ?? 'Admin Entreprise',
      p_plan_code: pending.planCode ?? 'growth',
      p_billing_interval: pending.billingInterval ?? 'monthly',
    });

    if (!error) {
      await supabase.auth.updateUser({
        data: { pending_company: null },
      });
    } else {
      throw new Error(formatSupabaseAuthError(error));
    }
  }

  async getCurrentAuthContext(): Promise<AuthContextResult | null> {
    if (!isSupabaseConfigured()) return null;
    const supabase = this.clientFactory();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }

    const selectMembership = async () =>
      supabase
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
          roles:role_id (id, code, name, permissions, is_system)
        `,
        )
        .eq('user_id', user.id)
        .eq('is_active', true)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

    let { data, error } = await selectMembership();

    // If user just confirmed their email and had pending_company metadata, provision now
    if (!error && !data && user.user_metadata?.pending_company) {
      await this.completePendingWorkspaceIfNeeded(supabase, user);
      const retry = await selectMembership();
      data = retry.data;
      error = retry.error;
    }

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

    const dbPermissions = Array.isArray(role.permissions)
      ? role.permissions
      : [];
    const roleCode = resolveRoleCode(role.code, dbPermissions);
    const mergedPermissions = role.is_system
      ? Array.from(
          new Set<Permission>([...getRolePermissions(roleCode), ...dbPermissions]),
        )
      : dbPermissions;

    return {
      companyUserId: row.id,
      jobTitle: row.job_title || role.name,
      technicianId: roleCode === 'technician' ? row.id : null,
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
      throw new Error(formatSupabaseAuthError(error));
    }
  }
}

export const maintenaxAuth = new MaintenaxAuthService();
