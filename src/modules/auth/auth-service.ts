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

export interface PendingCompanyMetadata {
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

export interface ProvisionWorkspaceRpcResult {
  company_id?: string;
  slug?: string;
  subscription_id?: string | null;
  already_provisioned?: boolean;
}

const KNOWN_ROLE_CODES: readonly RoleCode[] = [
  'super_admin',
  'company_admin',
  'technical_manager',
  'technician',
  'client',
];

const MAX_LOGO_DATA_URL_LENGTH = 550_000;

export function normalizeTenantSlug(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function sanitizeLogoUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_LOGO_DATA_URL_LENGTH) return null;
  if (
    /^https?:\/\//i.test(trimmed) ||
    /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed)
  ) {
    return trimmed;
  }
  return null;
}

function resolveRoleCode(rawCode: string, permissions: Permission[]): RoleCode {
  if ((KNOWN_ROLE_CODES as readonly string[]).includes(rawCode)) {
    return rawCode as RoleCode;
  }
  if (permissions.includes('company:manage')) return 'company_admin';
  if (permissions.includes('interventions:assign')) return 'technical_manager';
  if (permissions.includes('interventions:execute')) return 'technician';
  return 'client';
}

function logAuthDiagnostic(context: string, err: unknown): void {
  if (typeof console === 'undefined') return;
  if (err && typeof err === 'object') {
    const e = err as {
      code?: unknown;
      status?: unknown;
      message?: unknown;
      details?: unknown;
      hint?: unknown;
    };
    console.error(`[MaintenaX Auth] ${context}`, {
      code: e.code,
      status: e.status,
      message: e.message,
      details: e.details,
      hint: e.hint,
    });
  } else {
    console.error(`[MaintenaX Auth] ${context}`, err);
  }
}

export function formatSupabaseAuthError(err: unknown): string {
  const rawObj =
    err && typeof err === 'object'
      ? (err as {
          code?: unknown;
          message?: unknown;
          details?: unknown;
          hint?: unknown;
        })
      : null;

  const message =
    err instanceof Error
      ? err.message
      : rawObj && 'message' in rawObj && rawObj.message
        ? String(rawObj.message)
        : String(err ?? '');

  const code = rawObj?.code ? String(rawObj.code) : '';
  const lower = message.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return 'Adresse e-mail ou mot de passe incorrect.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Votre adresse e-mail n’est pas encore confirmée. Vérifiez votre boîte de réception ou renvoyez le lien de confirmation.';
  }
  if (
    lower.includes('user already registered') ||
    lower.includes('already been registered')
  ) {
    return 'Cette adresse e-mail est déjà associée à un compte. Connectez-vous pour finaliser ou accéder à votre espace entreprise.';
  }
  if (
    code === '23505' ||
    lower.includes('companies_slug_key') ||
    (lower.includes('slug') &&
      (lower.includes('duplicate') ||
        lower.includes('unique') ||
        lower.includes('déjà utilisé')))
  ) {
    return 'Cet identifiant URL (slug) est déjà utilisé par une autre entreprise. Veuillez en choisir un autre.';
  }
  if (code === 'PGRST202' || lower.includes('could not find the function')) {
    return 'La fonction de provisionnement Supabase est introuvable ou ses paramètres ne correspondent pas. Vérifiez la migration SQL 002_fix_tenant_provisioning.sql.';
  }
  if (code === '42501' || lower.includes('permission denied')) {
    return 'Autorisation insuffisante pour provisionner l’entreprise. Vérifiez votre session et les privilèges RPC dans Supabase.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Trop de tentatives effectuées. Patientez quelques instants avant de réessayer.';
  }
  if (lower.includes('password should be at least')) {
    return 'Le mot de passe doit contenir au moins 8 caractères.';
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return 'Impossible de joindre Supabase. Vérifiez votre connexion internet et la configuration VITE_SUPABASE_URL.';
  }
  return message || 'Une erreur inattendue est survenue avec Supabase.';
}

export class MaintenaxAuthService {
  private readonly clientFactory: () => SupabaseClient;
  private readonly provisioningLocks = new Map<string, Promise<void>>();
  private registrationInProgress = false;

  constructor(clientFactory: () => SupabaseClient = getMaintenaxSupabaseClient) {
    this.clientFactory = clientFactory;
  }

  isConfigured(): boolean {
    return isSupabaseConfigured();
  }

  isRegistrationInProgress(): boolean {
    return this.registrationInProgress;
  }

  async getSession(): Promise<Session | null> {
    if (!isSupabaseConfigured()) return null;
    const supabase = this.clientFactory();
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      logAuthDiagnostic('getSession', error);
      return null;
    }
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

  async getPendingCompanyMetadata(): Promise<PendingCompanyMetadata | null> {
    const user = await this.getAuthenticatedAuthUser();
    const pending = user?.user_metadata?.pending_company as
      | Partial<PendingCompanyMetadata>
      | undefined
      | null;
    if (!pending) return null;
    return {
      companyName: String(pending.companyName ?? ''),
      slug: normalizeTenantSlug(String(pending.slug ?? pending.companyName ?? '')),
      address: String(pending.address ?? ''),
      phone: String(pending.phone ?? ''),
      companyEmail: String(pending.companyEmail ?? user?.email ?? ''),
      website: String(pending.website ?? ''),
      country: String(pending.country ?? 'Guinée'),
      city: String(pending.city ?? 'Conakry'),
      language: String(pending.language ?? 'fr'),
      currency: String(pending.currency ?? 'GNF'),
      timezone: String(pending.timezone ?? 'Africa/Conakry'),
      adminName: String(
        pending.adminName ?? user?.user_metadata?.full_name ?? '',
      ),
      adminTitle: String(
        pending.adminTitle ??
          user?.user_metadata?.job_title ??
          'Directeur Général',
      ),
      planCode: String(pending.planCode ?? 'growth'),
      billingInterval: String(pending.billingInterval ?? 'monthly'),
    };
  }

  async signInWithPassword(
    email: string,
    password: string,
    rememberMe = true,
  ): Promise<{
    session: Session | null;
    user: AuthContextUser | null;
    authUserId: string | null;
    provisioningError: string | null;
  }> {
    const supabase = this.clientFactory();
    let provisioningError: string | null = null;
    let context: AuthContextResult | null = null;
    this.registrationInProgress = true;
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        logAuthDiagnostic('signInWithPassword', error);
        throw new Error(formatSupabaseAuthError(error));
      }

      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            'maintenax_remember_session',
            rememberMe ? 'true' : 'false',
          );
        } catch {
          // Ignore storage quota errors
        }
      }

      try {
        context = await this.getCurrentAuthContext();
      } catch (provErr) {
        provisioningError = formatSupabaseAuthError(provErr);
      }

      return {
        session: data.session,
        user: context?.user ?? null,
        authUserId: data.user?.id ?? null,
        provisioningError,
      };
    } finally {
      this.registrationInProgress = false;
    }
  }

  async registerTenantWithAuth(payload: RegistrationPayload): Promise<{
    requiresEmailConfirmation: boolean;
    companySlug: string;
    email: string;
    user: AuthContextUser | null;
  }> {
    const supabase = this.clientFactory();
    const cleanEmail = payload.adminEmail.trim().toLowerCase();
    const cleanSlug = normalizeTenantSlug(payload.slug || payload.companyName);
    const cleanCompanyName = payload.companyName.trim();

    if (cleanCompanyName.length < 2) {
      throw new Error('Le nom de l’entreprise doit contenir au moins 2 caractères.');
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug) || cleanSlug.length < 3) {
      throw new Error(
        'L’identifiant URL (slug) est invalide. Utilisez au moins 3 lettres minuscules, chiffres ou tirets.',
      );
    }

    const safeLogo = sanitizeLogoUrl(payload.logoUrl);

    const pendingCompany: PendingCompanyMetadata = {
      companyName: cleanCompanyName,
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

    // Guard against App.tsx onAuthStateChange racing with provision_tenant_workspace
    this.registrationInProgress = true;
    try {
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
        logAuthDiagnostic('signUp', signUpError);
        throw new Error(formatSupabaseAuthError(signUpError));
      }

      // Supabase returns empty identities when email already exists and confirmation is enabled
      if (
        signUpData.user &&
        Array.isArray(signUpData.user.identities) &&
        signUpData.user.identities.length === 0
      ) {
        throw new Error(
          'Cette adresse e-mail est déjà associée à un compte existant. Connectez-vous pour accéder à votre espace ou finaliser la création de votre entreprise.',
        );
      }

      // Email confirmation required -> no authenticated session yet; never call RPC without session
      if (!signUpData.session || !signUpData.session.access_token) {
        return {
          requiresEmailConfirmation: true,
          companySlug: cleanSlug,
          email: cleanEmail,
          user: null,
        };
      }

      // Ensure the client holds the active session JWT before invoking RPC
      await supabase.auth.setSession({
        access_token: signUpData.session.access_token,
        refresh_token: signUpData.session.refresh_token,
      });

      const verifiedUser = signUpData.user;
      if (!verifiedUser?.id) {
        throw new Error(
          'La session Supabase n’a pas pu être confirmée après la création du compte.',
        );
      }

      await this.runProvisionWorkspaceRpcLocked(
        supabase,
        verifiedUser.id,
        pendingCompany,
        safeLogo,
      );

      const context = await this.loadMembershipContext(supabase, verifiedUser.id);
      if (!context) {
        throw new Error(
          'L’entreprise a été créée mais votre rattachement administrateur n’a pas pu être relu. Connectez-vous pour finaliser l’accès.',
        );
      }

      return {
        requiresEmailConfirmation: false,
        companySlug: context.user.company.slug,
        email: cleanEmail,
        user: context.user,
      };
    } finally {
      this.registrationInProgress = false;
    }
  }

  async provisionWorkspaceForCurrentUser(
    input: PendingCompanyMetadata,
    logoUrl?: string | null,
  ): Promise<AuthContextResult> {
    const supabase = this.clientFactory();
    const {
      data: { session },
      error: sessionErr,
    } = await supabase.auth.getSession();

    if (sessionErr || !session?.access_token) {
      throw new Error(
        'Aucune session authentifiée valide. Reconnectez-vous avant de créer votre entreprise.',
      );
    }

    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();

    if (userErr || !user) {
      throw new Error(
        'Impossible de vérifier votre identité auprès de Supabase Auth.',
      );
    }

    const cleanSlug = normalizeTenantSlug(input.slug || input.companyName);
    const normalizedInput: PendingCompanyMetadata = {
      ...input,
      companyName: input.companyName.trim(),
      slug: cleanSlug,
      companyEmail: (input.companyEmail || user.email || '').trim().toLowerCase(),
      country: input.country.trim() || 'Guinée',
      city: input.city.trim() || 'Conakry',
      language: input.language || 'fr',
      currency: input.currency || 'GNF',
      timezone: input.timezone || 'Africa/Conakry',
      adminName:
        input.adminName.trim() ||
        String(user.user_metadata?.full_name ?? '') ||
        (user.email ? user.email.split('@')[0] : 'Admin'),
      adminTitle: input.adminTitle.trim() || 'Directeur Général',
      planCode: input.planCode || 'growth',
      billingInterval: input.billingInterval === 'annual' ? 'annual' : 'monthly',
    };

    if (normalizedInput.companyName.length < 2) {
      throw new Error('Le nom de l’entreprise doit contenir au moins 2 caractères.');
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug) || cleanSlug.length < 3) {
      throw new Error(
        'L’identifiant URL (slug) est invalide. Utilisez au moins 3 lettres minuscules, chiffres ou tirets.',
      );
    }

    this.registrationInProgress = true;
    try {
      await this.runProvisionWorkspaceRpcLocked(
        supabase,
        user.id,
        normalizedInput,
        sanitizeLogoUrl(logoUrl),
      );

      const context = await this.loadMembershipContext(supabase, user.id);
      if (!context) {
        throw new Error(
          'Provisionnement exécuté, mais le rattachement entreprise est introuvable. Actualisez la page ou vérifiez les politiques RLS.',
        );
      }
      return context;
    } finally {
      this.registrationInProgress = false;
    }
  }

  private async runProvisionWorkspaceRpcLocked(
    supabase: SupabaseClient,
    userId: string,
    pending: PendingCompanyMetadata,
    logoUrl: string | null,
  ): Promise<void> {
    const existingLock = this.provisioningLocks.get(userId);
    if (existingLock) {
      return existingLock;
    }

    const task = (async () => {
      const { data: rpcData, error: rpcError } = await supabase.rpc(
        'provision_tenant_workspace',
        {
          p_company_name: pending.companyName,
          p_slug: pending.slug,
          p_logo_url: logoUrl,
          p_address: pending.address ?? '',
          p_phone: pending.phone ?? '',
          p_company_email: pending.companyEmail ?? '',
          p_website: pending.website ?? '',
          p_country: pending.country ?? 'Guinée',
          p_city: pending.city ?? 'Conakry',
          p_language: pending.language ?? 'fr',
          p_currency: (pending.currency || 'GNF').trim().toUpperCase().slice(0, 3),
          p_timezone: pending.timezone ?? 'Africa/Conakry',
          p_admin_name: pending.adminName ?? '',
          p_admin_title: pending.adminTitle ?? 'Admin Entreprise',
          p_plan_code: pending.planCode ?? 'growth',
          p_billing_interval:
            pending.billingInterval === 'annual' ? 'annual' : 'monthly',
        },
      );

      if (rpcError) {
        logAuthDiagnostic('rpc:provision_tenant_workspace', rpcError);
        throw new Error(formatSupabaseAuthError(rpcError));
      }

      const result = rpcData as ProvisionWorkspaceRpcResult | null;
      if (!result?.company_id || !result?.slug) {
        logAuthDiagnostic('rpc:provision_tenant_workspace:empty_result', rpcData);
        throw new Error(
          'Réponse incomplète de Supabase lors de la création de l’entreprise. Veuillez réessayer.',
        );
      }

      // Verify subscription creation actually persisted for the provisioned company
      const { data: subRow, error: subErr } = await supabase
        .from('subscriptions')
        .select('id, status, plan_code')
        .eq('company_id', result.company_id)
        .maybeSingle();

      if (subErr || !subRow) {
        logAuthDiagnostic('verify:subscriptions_after_provision', subErr ?? 'missing_row');
        throw new Error(
          'L’entreprise a été créée mais l’abonnement d’essai n’a pas pu être vérifié. Contactez le support NovaSuite Africa.',
        );
      }

      // Clear pending_company metadata once workspace & subscription are verified
      const { error: metaErr } = await supabase.auth.updateUser({
        data: { pending_company: null },
      });
      if (metaErr) {
        logAuthDiagnostic('clear_pending_company_metadata', metaErr);
      }
    })();

    this.provisioningLocks.set(userId, task);
    try {
      await task;
    } finally {
      this.provisioningLocks.delete(userId);
    }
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
      logAuthDiagnostic('resendConfirmationEmail', error);
      throw new Error(formatSupabaseAuthError(error));
    }
  }

  async signOut(): Promise<void> {
    if (!isSupabaseConfigured()) return;
    const supabase = this.clientFactory();
    const { error } = await supabase.auth.signOut();
    if (error) {
      logAuthDiagnostic('signOut', error);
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
      logAuthDiagnostic('sendPasswordReset', error);
      throw new Error(formatSupabaseAuthError(error));
    }
  }

  async updatePassword(newPassword: string): Promise<void> {
    const supabase = this.clientFactory();
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) {
      logAuthDiagnostic('updatePassword', error);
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

  private async loadMembershipContext(
    supabase: SupabaseClient,
    userId: string,
  ): Promise<AuthContextResult | null> {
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
        roles:role_id (id, code, name, permissions, is_system)
      `,
      )
      .eq('user_id', userId)
      .eq('is_active', true)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) {
      logAuthDiagnostic('loadMembershipContext', error);
      return null;
    }

    if (!data) {
      return null;
    }

    const row = data as unknown as RawCompanyUserRow;
    const company = Array.isArray(row.companies)
      ? row.companies[0]
      : row.companies;
    const role = Array.isArray(row.roles) ? row.roles[0] : row.roles;

    if (!company || !role) {
      logAuthDiagnostic('loadMembershipContext:missing_relation', {
        companyPresent: Boolean(company),
        rolePresent: Boolean(role),
        companyId: row.company_id,
        roleId: row.role_id,
      });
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
        id: userId,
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

    let ctx = await this.loadMembershipContext(supabase, user.id);

    // Wait for any in-flight provisioning for this user before deciding whether to trigger recovery
    const pendingLock = this.provisioningLocks.get(user.id);
    if (!ctx && pendingLock) {
      await pendingLock;
      ctx = await this.loadMembershipContext(supabase, user.id);
    }

    // If user confirmed their email and has pending_company metadata, auto-provision atomically
    if (!ctx && !this.registrationInProgress && user.user_metadata?.pending_company) {
      const pending = user.user_metadata
        .pending_company as Partial<PendingCompanyMetadata>;
      if (pending.companyName && pending.slug) {
        await this.runProvisionWorkspaceRpcLocked(
          supabase,
          user.id,
          {
            companyName: String(pending.companyName).trim(),
            slug: normalizeTenantSlug(String(pending.slug)),
            address: String(pending.address ?? ''),
            phone: String(pending.phone ?? ''),
            companyEmail: String(pending.companyEmail ?? user.email ?? ''),
            website: String(pending.website ?? ''),
            country: String(pending.country ?? 'Guinée'),
            city: String(pending.city ?? 'Conakry'),
            language: String(pending.language ?? 'fr'),
            currency: String(pending.currency ?? 'GNF'),
            timezone: String(pending.timezone ?? 'Africa/Conakry'),
            adminName: String(
              pending.adminName ?? user.user_metadata?.full_name ?? '',
            ),
            adminTitle: String(
              pending.adminTitle ??
                user.user_metadata?.job_title ??
                'Admin Entreprise',
            ),
            planCode: String(pending.planCode ?? 'growth'),
            billingInterval: String(pending.billingInterval ?? 'monthly'),
          },
          null,
        );
        ctx = await this.loadMembershipContext(supabase, user.id);
      }
    }

    return ctx;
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
      logAuthDiagnostic('updateCompanyRolePermissions', error);
      throw new Error(formatSupabaseAuthError(error));
    }
  }
}

export const maintenaxAuth = new MaintenaxAuthService();
