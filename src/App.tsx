/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AlertTriangle,
  Check,
  Download,
  KeyRound,
  Loader2,
  Printer,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { NewInterventionModal } from './components/dashboard/NewInterventionModal';
import { CompleteWorkspaceSetupView } from './components/public/CompleteWorkspaceSetupView';
import { LandingPage } from './components/public/LandingPage';
import { LoginPage } from './components/public/LoginPage';
import { PresentationPage } from './components/public/PresentationPage';
import { PricingPage } from './components/public/PricingPage';
import {
  RegisterPage,
  type RegistrationPayload,
  type RegistrationResult,
} from './components/public/RegisterPage';
import { ClientWorkspace } from './components/saas/ClientWorkspace';
import { CompanyAdminWorkspace } from './components/saas/CompanyAdminWorkspace';
import { OperationsManagerWorkspace } from './components/saas/OperationsManagerWorkspace';
import { RouteBlockedView } from './components/saas/RouteBlockedView';
import { SuperAdminWorkspace } from './components/saas/SuperAdminWorkspace';
import { TechnicianWorkspace } from './components/saas/TechnicianWorkspace';
import { type CurrencyCode } from './core/currency';
import { CurrencyProvider } from './core/CurrencyContext';
import { I18nProvider, useI18n } from './core/i18n/I18nContext';
import {
  addNotificationRecord,
  dispatchEmailViaResendProxy,
  triggerBrowserPushNotification,
} from './core/notifications';
import {
  BillingInterval,
  CompanyProfileUpdate,
  getDefaultTimezoneForCountry,
  PlanCode,
  SAAS_PLANS,
  SaasAccountRecord,
  SaasPaymentRecord,
  SaasPaymentStatus,
  SaasPlanSpec,
  ScopedAuditLog,
  ScopedClient,
  ScopedContract,
  ScopedEquipment,
  ScopedHistory,
  ScopedIntervention,
  ScopedInventoryItem,
  ScopedInvoice,
  ScopedQuotation,
  ScopedRoleRecord,
  ScopedTechnician,
  TenantCompanyRecord,
  TenantSubscriptionUpdate,
} from './core/saas-store';
import type { ClientEquipmentItem } from './data/clients-data';
import type {
  EnterpriseContract,
  EnterpriseIntervention,
} from './data/enterprise-dashboard-data';
import {
  createWorkflowDefaults,
  stageToDashboardStatus,
  WorkflowIntervention,
} from './data/interventions-workflow-data';
import {
  maintenaxAuth,
  type PendingCompanyMetadata,
} from './modules/auth/auth-service';
import { AuthProvider } from './modules/auth/AuthGuard';
import { ROLE_DEFINITIONS } from './modules/auth/permissions';
import { evaluateRouteAccess } from './modules/auth/route-guard';
import {
  bootstrapSupabaseConfig,
  getSupabaseConfigIssue,
  isSupabaseConfigured,
} from './modules/auth/supabase-client';
import type {
  AuthContextUser,
  Permission,
  RoleCode,
} from './modules/auth/types';
import {
  createClientDb,
  createCompanyBySuperAdminDb,
  createContractDb,
  createCustomRoleDb,
  createEquipmentDb,
  createInterventionDb,
  createInventoryItemDb,
  createInvoiceDb,
  createQuotationDb,
  consumeInventoryBySkuDb,
  deleteClientDb,
  deleteContractDb,
  deleteCustomRoleDb,
  deleteEquipmentDb,
  deleteInventoryItemDb,
  deleteInvoiceDb,
  fetchPublicSaasPlans,
  fetchTenantWorkspaceData,
  insertAuditLogDb,
  inviteCompanyMemberDb,
  payClientInvoiceRpcDb,
  recordSaasPaymentDb,
  renewContractDb,
  toggleCompanyMemberActiveDb,
  updateClientNotesDb,
  updateCompanyCurrencyDb,
  updateCompanyMemberRoleDb,
  updateCompanyProfileDb,
  updateCompanyStatusDb,
  updateCustomRolePermissionsDb,
  updateEquipmentDb,
  updateInterventionDb,
  updateInventoryItemDb,
  updateSaasPaymentStatusDb,
  updateSaasPlanDb,
  updateTenantSubscriptionDb,
} from './services/supabase-data';
import {
  buildBrandedEmailHtml,
  DOC_PREVIEW_EVENT,
  downloadHtmlFile,
  downloadPdfFromBrandedHtml,
  triggerNativeIframePrint,
  type DocumentPreviewEventDetail,
} from './utils/document-generator';

const EMPTY_COMPANY_SHELL: TenantCompanyRecord = {
  id: 'unassigned',
  slug: 'maintenax',
  name: 'MaintenaX',
  logoUrl: null,
  address: '',
  phone: '',
  email: '',
  website: '',
  country: 'Guinée',
  city: 'Conakry',
  taxNumber: '',
  rccm: '',
  language: 'fr',
  currency: 'GNF',
  timezone: 'Africa/Conakry',
  mobileMoney: {
    orangeMoneyNumber: '',
    mtnMoMoNumber: '',
    waveMerchantId: '',
    bankTransferDetails: '',
  },
  status: 'active',
  createdAt: '—',
  subscription: {
    id: 'unassigned',
    companyId: 'unassigned',
    planCode: 'growth',
    status: 'trialing',
    billingInterval: 'monthly',
    trialDaysRemaining: 14,
    trialEndsAt: '—',
    nextBillingDate: '—',
    seatLimit: 40,
    equipmentLimit: 1000,
    monthlyPriceXof: 240000,
  },
};

function formatDateFr(offsetDays = 0, timezone = 'Africa/Conakry'): string {
  const target = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  try {
    return target.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: timezone,
    });
  } catch {
    return target.toISOString().slice(0, 10);
  }
}

function formatIsoDate(offsetDays = 0): string {
  return new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

function formatMonthYearFr(timezone = 'Africa/Conakry'): string {
  try {
    return new Date().toLocaleDateString('fr-FR', {
      month: 'long',
      year: 'numeric',
      timeZone: timezone,
    });
  } catch {
    return new Date().toISOString().slice(0, 7);
  }
}

function normalizePath(rawPath: string): string {
  const path = rawPath.split('?')[0] || '/';
  return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
}

function parseQueryParams(rawPath: string): {
  plan?: PlanCode;
  interval?: BillingInterval;
} {
  const idx = rawPath.indexOf('?');
  if (idx === -1) return {};
  const params = new URLSearchParams(rawPath.slice(idx + 1));
  const plan = params.get('plan');
  const interval = params.get('interval');
  return {
    plan:
      plan === 'starter' || plan === 'growth' || plan === 'enterprise'
        ? plan
        : undefined,
    interval:
      interval === 'monthly' || interval === 'annual' ? interval : undefined,
  };
}

function isPublicRoute(path: string): boolean {
  return (
    path === '/' ||
    path === '' ||
    path === '/pricing' ||
    path === '/presentation' ||
    path === '/register' ||
    path === '/login' ||
    path === '/reset-password'
  );
}

function AppContent() {
  const { lang, t } = useI18n();
  const [supabaseReady, setSupabaseReady] = useState<boolean>(() =>
    isSupabaseConfigured(),
  );
  const [retryingConfig, setRetryingConfig] = useState(false);

  const [fullUrl, setFullUrl] = useState<string>(() =>
    typeof window !== 'undefined'
      ? window.location.pathname + window.location.search
      : '/',
  );

  const navigate = useCallback((targetUrl: string) => {
    setFullUrl(targetUrl);
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', targetUrl);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setFullUrl(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Auth & Workspace Bootstrap State (100% Supabase backed)
  const [authBooting, setAuthBooting] = useState<boolean>(supabaseReady);
  const [workspaceLoading, setWorkspaceLoading] = useState<boolean>(false);
  const [authUser, setAuthUser] = useState<AuthContextUser | null>(null);
  const [hasSupabaseSession, setHasSupabaseSession] = useState<boolean>(false);
  const [authEmailUnlinked, setAuthEmailUnlinked] = useState<string | null>(
    null,
  );
  const [provisioningError, setProvisioningError] = useState<string | null>(
    null,
  );
  const [pendingCompanyDraft, setPendingCompanyDraft] =
    useState<PendingCompanyMetadata | null>(null);
  const [recoveryMode, setRecoveryMode] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? normalizePath(window.location.pathname) === '/reset-password'
      : false,
  );

  // Core SaaS & Tenant Operational State (strictly fetched from Supabase)
  const [companies, setCompanies] = useState<TenantCompanyRecord[]>([]);
  const [plans, setPlans] = useState<SaasPlanSpec[]>(SAAS_PLANS);
  const [payments, setPayments] = useState<SaasPaymentRecord[]>([]);
  const [accounts, setAccounts] = useState<SaasAccountRecord[]>([]);
  const [roles, setRoles] = useState<ScopedRoleRecord[]>([]);
  const [clients, setClients] = useState<ScopedClient[]>([]);
  const [equipments, setEquipments] = useState<ScopedEquipment[]>([]);
  const [history, setHistory] = useState<ScopedHistory[]>([]);
  const [auditLogs, setAuditLogs] = useState<ScopedAuditLog[]>([]);
  const [invoices, setInvoices] = useState<ScopedInvoice[]>([]);
  const [quotations, setQuotations] = useState<ScopedQuotation[]>([]);
  const [contracts, setContracts] = useState<ScopedContract[]>([]);
  const [technicians, setTechnicians] = useState<ScopedTechnician[]>([]);
  const [interventions, setInterventions] = useState<ScopedIntervention[]>([]);
  const [inventory, setInventory] = useState<ScopedInventoryItem[]>([]);

  // Global UI state
  const [docPreview, setDocPreview] =
    useState<DocumentPreviewEventDetail | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [changePwdOpen, setChangePwdOpen] = useState(false);
  const [pwdCurrent, setPwdCurrent] = useState('');
  const [pwdNew, setPwdNew] = useState('');
  const [pwdConfirm, setPwdConfirm] = useState('');
  const [pwdSubmitting, setPwdSubmitting] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState(false);
  const [newInterventionModalOpen, setNewInterventionModalOpen] =
    useState(false);

  const showToast = useCallback(
    (type: 'success' | 'error', message: string) => {
      setActionFeedback({ type, message });
    },
    [],
  );

  useEffect(() => {
    if (!actionFeedback) return;
    const timer = window.setTimeout(() => setActionFeedback(null), 5500);
    return () => window.clearTimeout(timer);
  }, [actionFeedback]);

  const clearWorkspaceState = useCallback(() => {
    setAuthUser(null);
    setCompanies([]);
    setPayments([]);
    setAccounts([]);
    setRoles([]);
    setClients([]);
    setEquipments([]);
    setHistory([]);
    setAuditLogs([]);
    setInvoices([]);
    setQuotations([]);
    setContracts([]);
    setTechnicians([]);
    setInterventions([]);
    setInventory([]);
  }, []);

  const loadWorkspaceForUser = useCallback(
    async (userCtx: AuthContextUser) => {
      setWorkspaceLoading(true);
      try {
        const dataset = await fetchTenantWorkspaceData(userCtx);
        setCompanies(dataset.companies);
        if (dataset.plans.length > 0) setPlans(dataset.plans);
        setPayments(dataset.payments);
        setAccounts(dataset.accounts);
        setRoles(dataset.roles);
        setClients(dataset.clients);
        setEquipments(dataset.equipments);
        setHistory(dataset.history);
        setAuditLogs(dataset.auditLogs);
        setContracts(dataset.contracts);
        setTechnicians(dataset.technicians);
        setInterventions(dataset.interventions);
        setInventory(dataset.inventory);
        setInvoices(dataset.invoices);
        setQuotations(dataset.quotations);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Erreur lors du chargement des données Supabase.';
        showToast('error', msg);
      } finally {
        setWorkspaceLoading(false);
      }
    },
    [showToast],
  );

  const reloadWorkspaceData = useCallback(async () => {
    if (!authUser) return;
    await loadWorkspaceForUser(authUser);
  }, [authUser, loadWorkspaceForUser]);

  // Initial Supabase session boot + auth event subscription
  useEffect(() => {
    if (!supabaseReady) {
      setAuthBooting(false);
      return;
    }

    let mounted = true;

    const syncUnlinkedState = async (
      email: string | undefined,
      errMsg: string | null,
      preserveExistingError = false,
    ) => {
      setAuthEmailUnlinked(email ?? 'Compte authentifié');
      if (errMsg !== null) {
        setProvisioningError(errMsg);
      } else if (!preserveExistingError) {
        setProvisioningError(null);
      }
      const draft = await maintenaxAuth.getPendingCompanyMetadata().catch(() => null);
      if (mounted) {
        setPendingCompanyDraft(draft);
      }
    };

    const redirectFromAuthPageIfNeeded = (roleCode: AuthContextUser['roleCode'], slug: string) => {
      if (typeof window === 'undefined') return;
      const p = normalizePath(window.location.pathname);
      if (p === '/login' || p === '/register' || p === '/reset-password') {
        navigate(ROLE_DEFINITIONS[roleCode].defaultHomePath(slug));
      }
    };

    const bootstrap = async () => {
      try {
        const publicPlans = await fetchPublicSaasPlans();
        if (mounted && publicPlans.length > 0) {
          setPlans(publicPlans);
        }

        const session = await maintenaxAuth.getSession();
        if (!mounted) return;

        if (!session) {
          setHasSupabaseSession(false);
          setAuthEmailUnlinked(null);
          setProvisioningError(null);
          setPendingCompanyDraft(null);
          clearWorkspaceState();
          return;
        }

        setHasSupabaseSession(true);
        try {
          const ctx = await maintenaxAuth.getCurrentAuthContext();
          if (!mounted) return;

          if (ctx) {
            setAuthEmailUnlinked(null);
            setProvisioningError(null);
            setPendingCompanyDraft(null);
            setAuthUser(ctx.user);
            await loadWorkspaceForUser(ctx.user);
            redirectFromAuthPageIfNeeded(ctx.user.roleCode, ctx.user.company.slug);
          } else {
            clearWorkspaceState();
            await syncUnlinkedState(session.user.email, null);
          }
        } catch (ctxErr) {
          if (!mounted) return;
          const msg =
            ctxErr instanceof Error
              ? ctxErr.message
              : 'Impossible de finaliser le provisionnement de votre entreprise.';
          clearWorkspaceState();
          await syncUnlinkedState(session.user.email, msg);
          showToast('error', msg);
        }
      } catch (err) {
        if (mounted) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Impossible d’initialiser la session Supabase.';
          showToast('error', msg);
        }
      } finally {
        if (mounted) setAuthBooting(false);
      }
    };

    void bootstrap();

    const { data: listener } = maintenaxAuth.onAuthStateChange(
      async (event, session) => {
        if (!mounted) return;

        if (event === 'PASSWORD_RECOVERY') {
          setRecoveryMode(true);
          navigate('/reset-password');
          return;
        }

        if (event === 'SIGNED_OUT' || !session) {
          setHasSupabaseSession(false);
          setAuthEmailUnlinked(null);
          setProvisioningError(null);
          setPendingCompanyDraft(null);
          clearWorkspaceState();
          return;
        }

        // Ignore SIGNED_IN fired synchronously during registerTenantWithAuth()
        // so it never races with the primary provision_tenant_workspace RPC call.
        if (maintenaxAuth.isRegistrationInProgress()) {
          setHasSupabaseSession(true);
          return;
        }

        if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
          setHasSupabaseSession(true);
          try {
            const ctx = await maintenaxAuth.getCurrentAuthContext();
            if (!mounted) return;
            if (ctx) {
              setAuthEmailUnlinked(null);
              setProvisioningError(null);
              setPendingCompanyDraft(null);
              setAuthUser(ctx.user);
              await loadWorkspaceForUser(ctx.user);
              if (event === 'SIGNED_IN') {
                redirectFromAuthPageIfNeeded(
                  ctx.user.roleCode,
                  ctx.user.company.slug,
                );
              }
            } else {
              await syncUnlinkedState(session.user.email, null, true);
            }
          } catch (err) {
            if (mounted) {
              const msg =
                err instanceof Error
                  ? err.message
                  : 'Erreur de synchronisation de session.';
              await syncUnlinkedState(session.user.email, msg);
              showToast('error', msg);
            }
          }
        }
      },
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [
    supabaseReady,
    clearWorkspaceState,
    loadWorkspaceForUser,
    navigate,
    showToast,
  ]);

  // Global document preview, change password & Google Maps error listeners
  useEffect(() => {
    const onDocPreview = (e: Event) => {
      const custom = e as CustomEvent<DocumentPreviewEventDetail>;
      if (custom.detail) {
        setDocPreview(custom.detail);
      }
    };
    const onOpenChangePwd = () => {
      setPwdCurrent('');
      setPwdNew('');
      setPwdConfirm('');
      setPwdError(null);
      setPwdSuccess(false);
      setChangePwdOpen(true);
    };
    const onGmpQuotaExceeded = () => {
      setGmpQuotaExceeded(true);
    };
    window.addEventListener(DOC_PREVIEW_EVENT, onDocPreview);
    window.addEventListener('maintenax:open-change-password', onOpenChangePwd);
    window.addEventListener('gmp-quota-exceeded', onGmpQuotaExceeded);
    return () => {
      window.removeEventListener(DOC_PREVIEW_EVENT, onDocPreview);
      window.removeEventListener(
        'maintenax:open-change-password',
        onOpenChangePwd,
      );
      window.removeEventListener('gmp-quota-exceeded', onGmpQuotaExceeded);
    };
  }, []);

  const activeAccount = useMemo(
    () =>
      authUser
        ? accounts.find(
            (a) =>
              a.userId === authUser.id ||
              (a.companyId === authUser.companyId &&
                a.email.toLowerCase() === authUser.email.toLowerCase()),
          ) ?? null
        : null,
    [accounts, authUser],
  );

  const activeCompany = useMemo(() => {
    if (!authUser) return EMPTY_COMPANY_SHELL;
    return (
      companies.find((c) => c.id === authUser.companyId) ??
      companies[0] ?? {
        ...EMPTY_COMPANY_SHELL,
        id: authUser.company.id,
        slug: authUser.company.slug,
        name: authUser.company.name,
        status: authUser.company.status,
      }
    );
  }, [companies, authUser]);

  const currentPath = normalizePath(fullUrl);
  const registerQuery = parseQueryParams(fullUrl);

  const activeHomePath = authUser
    ? ROLE_DEFINITIONS[authUser.roleCode].defaultHomePath(authUser.company.slug)
    : null;

  // Tenant-isolated slices (defense in depth on top of PostgreSQL RLS)
  const scopedAccounts = useMemo(
    () =>
      authUser ? accounts.filter((a) => a.companyId === activeCompany.id) : [],
    [accounts, activeCompany.id, authUser],
  );
  const scopedRoles = useMemo(
    () =>
      authUser
        ? roles.filter(
            (r) => r.companyId === null || r.companyId === activeCompany.id,
          )
        : [],
    [roles, activeCompany.id, authUser],
  );
  const scopedClients = useMemo(
    () =>
      authUser ? clients.filter((c) => c.companyId === activeCompany.id) : [],
    [clients, activeCompany.id, authUser],
  );
  const scopedEquipments = useMemo(
    () =>
      authUser
        ? equipments.filter((e) => e.companyId === activeCompany.id)
        : [],
    [equipments, activeCompany.id, authUser],
  );
  const scopedHistory = useMemo(
    () =>
      authUser ? history.filter((h) => h.companyId === activeCompany.id) : [],
    [history, activeCompany.id, authUser],
  );
  const scopedAuditLogs = useMemo(
    () =>
      authUser
        ? auditLogs.filter((l) => l.companyId === activeCompany.id)
        : [],
    [auditLogs, activeCompany.id, authUser],
  );
  const scopedInvoices = useMemo(
    () =>
      authUser
        ? invoices.filter((inv) => inv.companyId === activeCompany.id)
        : [],
    [invoices, activeCompany.id, authUser],
  );
  const scopedQuotations = useMemo(
    () =>
      authUser
        ? quotations.filter((q) => q.companyId === activeCompany.id)
        : [],
    [quotations, activeCompany.id, authUser],
  );
  const scopedContracts = useMemo(
    () =>
      authUser
        ? contracts.filter((c) => c.companyId === activeCompany.id)
        : [],
    [contracts, activeCompany.id, authUser],
  );
  const scopedTechnicians = useMemo(
    () =>
      authUser
        ? technicians.filter((tech) => tech.companyId === activeCompany.id)
        : [],
    [technicians, activeCompany.id, authUser],
  );
  const scopedInterventions = useMemo(
    () =>
      authUser
        ? interventions.filter((i) => i.companyId === activeCompany.id)
        : [],
    [interventions, activeCompany.id, authUser],
  );
  const scopedInventory = useMemo(
    () =>
      authUser
        ? inventory.filter((item) => item.companyId === activeCompany.id)
        : [],
    [inventory, activeCompany.id, authUser],
  );

  // =========================================================================
  // AUTHENTICATION HANDLERS (100% SUPABASE AUTH)
  // =========================================================================

  const handleSignIn = async (
    email: string,
    password: string,
    rememberMe: boolean,
  ) => {
    const res = await maintenaxAuth.signInWithPassword(
      email,
      password,
      rememberMe,
    );
    if (!res.user) {
      setHasSupabaseSession(Boolean(res.session));
      setAuthEmailUnlinked(email.trim().toLowerCase());
      setProvisioningError(res.provisioningError);
      const draft = await maintenaxAuth.getPendingCompanyMetadata().catch(() => null);
      setPendingCompanyDraft(draft);
      if (res.session) {
        // Move authenticated unlinked account directly to workspace completion/recovery screen
        navigate('/complete-setup');
        return;
      }
      throw new Error(
        res.provisioningError ??
          'Votre compte est authentifié mais n’est rattaché à aucune entreprise active dans MaintenaX.',
      );
    }
    setHasSupabaseSession(true);
    setAuthEmailUnlinked(null);
    setProvisioningError(null);
    setPendingCompanyDraft(null);
    setAuthUser(res.user);
    await loadWorkspaceForUser(res.user);
    const home = ROLE_DEFINITIONS[res.user.roleCode].defaultHomePath(
      res.user.company.slug,
    );
    navigate(home);
  };

  const handleRegisterTenant = async (
    payload: RegistrationPayload,
  ): Promise<RegistrationResult> => {
    const res = await maintenaxAuth.registerTenantWithAuth(payload);
    if (!res.requiresEmailConfirmation && res.user) {
      setHasSupabaseSession(true);
      setAuthEmailUnlinked(null);
      setProvisioningError(null);
      setPendingCompanyDraft(null);
      setAuthUser(res.user);
      await loadWorkspaceForUser(res.user);
      navigate(`/app/${res.companySlug}/admin`);
    }
    return {
      requiresEmailConfirmation: res.requiresEmailConfirmation,
      companySlug: res.companySlug,
      email: res.email,
    };
  };

  const handleCompleteWorkspaceSetup = async (draft: PendingCompanyMetadata) => {
    const ctx = await maintenaxAuth.provisionWorkspaceForCurrentUser(draft);
    setHasSupabaseSession(true);
    setAuthEmailUnlinked(null);
    setProvisioningError(null);
    setPendingCompanyDraft(null);
    setAuthUser(ctx.user);
    await loadWorkspaceForUser(ctx.user);
    const home = ROLE_DEFINITIONS[ctx.user.roleCode].defaultHomePath(
      ctx.user.company.slug,
    );
    showToast(
      'success',
      `Espace entreprise ${ctx.user.company.name} créé avec succès.`,
    );
    navigate(home);
  };

  const handleRefreshUnlinkedSession = async () => {
    const ctx = await maintenaxAuth.getCurrentAuthContext();
    if (ctx) {
      setAuthEmailUnlinked(null);
      setProvisioningError(null);
      setPendingCompanyDraft(null);
      setAuthUser(ctx.user);
      await loadWorkspaceForUser(ctx.user);
      navigate(
        ROLE_DEFINITIONS[ctx.user.roleCode].defaultHomePath(
          ctx.user.company.slug,
        ),
      );
      return;
    }
    const draft = await maintenaxAuth.getPendingCompanyMetadata().catch(() => null);
    setPendingCompanyDraft(draft);
    setProvisioningError(
      'Aucun rattachement actif trouvé pour le moment. Vous pouvez créer votre entreprise ci-dessous.',
    );
  };

  const handleSignOut = async () => {
    try {
      await maintenaxAuth.signOut();
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Erreur lors de la déconnexion.',
      );
    } finally {
      setHasSupabaseSession(false);
      setAuthEmailUnlinked(null);
      setProvisioningError(null);
      setPendingCompanyDraft(null);
      clearWorkspaceState();
      const publicPlans = await fetchPublicSaasPlans();
      if (publicPlans.length > 0) setPlans(publicPlans);
      navigate('/login');
    }
  };

  const handleSendPasswordReset = async (email: string) => {
    const redirectTo =
      typeof window !== 'undefined'
        ? `${window.location.origin}/reset-password`
        : '/reset-password';
    await maintenaxAuth.sendPasswordReset(email, redirectTo);
  };

  const handleCompletePasswordRecovery = async (newPassword: string) => {
    await maintenaxAuth.updatePassword(newPassword);
    setRecoveryMode(false);
    const ctx = await maintenaxAuth.getCurrentAuthContext();
    if (ctx) {
      setHasSupabaseSession(true);
      setAuthEmailUnlinked(null);
      setAuthUser(ctx.user);
      await loadWorkspaceForUser(ctx.user);
      navigate(
        ROLE_DEFINITIONS[ctx.user.roleCode].defaultHomePath(
          ctx.user.company.slug,
        ),
      );
    } else {
      navigate('/login');
    }
  };

  const handleChangePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!authUser) return;
    setPwdError(null);
    if (pwdNew.length < 8) {
      setPwdError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (pwdNew !== pwdConfirm) {
      setPwdError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setPwdSubmitting(true);
    try {
      await maintenaxAuth.verifyAndChangePassword(
        authUser.email,
        pwdCurrent,
        pwdNew,
      );
      setPwdSuccess(true);
      setPwdCurrent('');
      setPwdNew('');
      setPwdConfirm('');
    } catch (err) {
      setPwdError(
        err instanceof Error
          ? err.message
          : 'Impossible de modifier le mot de passe.',
      );
    } finally {
      setPwdSubmitting(false);
    }
  };

  // =========================================================================
  // COMPANY PROFILE & SUPER ADMIN PLATFORM HANDLERS
  // =========================================================================

  const handleChangeCompanyCurrency = useCallback(
    async (companyId: string, currency: CurrencyCode) => {
      try {
        await updateCompanyCurrencyDb(companyId, currency);
        setCompanies((prev) =>
          prev.map((c) => (c.id === companyId ? { ...c, currency } : c)),
        );
        showToast('success', `Devise mise à jour (${currency}).`);
      } catch (err) {
        showToast(
          'error',
          err instanceof Error
            ? err.message
            : 'Erreur de mise à jour de la devise.',
        );
      }
    },
    [showToast],
  );

  const handleUpdateCompanyProfile = useCallback(
    async (companyId: string, update: CompanyProfileUpdate) => {
      try {
        await updateCompanyProfileDb(companyId, update);
        setCompanies((prev) =>
          prev.map((c) => (c.id === companyId ? { ...c, ...update } : c)),
        );
        if (authUser) {
          void insertAuditLogDb({
            companyId,
            actorUserId: authUser.id,
            actorName: authUser.fullName,
            category: 'Système',
            action: 'company_profile_updated',
            entityType: 'company',
            entityId: companyId,
            reference: update.name,
            summary: 'Mise à jour du profil et identité visuelle de l’entreprise',
            outcome: 'Enregistré',
          });
        }
        showToast('success', 'Paramètres entreprise enregistrés dans Supabase.');
      } catch (err) {
        showToast(
          'error',
          err instanceof Error
            ? err.message
            : 'Erreur lors de la sauvegarde des paramètres.',
        );
      }
    },
    [authUser, showToast],
  );

  const handleToggleCompanyStatus = async (companyId: string) => {
    const target = companies.find((c) => c.id === companyId);
    if (!target) return;
    const nextStatus = target.status === 'active' ? 'suspended' : 'active';
    try {
      await updateCompanyStatusDb(companyId, nextStatus);
      setCompanies((prev) =>
        prev.map((c) =>
          c.id === companyId ? { ...c, status: nextStatus } : c,
        ),
      );
      showToast(
        'success',
        `Statut de ${target.name} passé à ${nextStatus === 'active' ? 'Actif' : 'Suspendu'}.`,
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Impossible de modifier le statut de l’entreprise.',
      );
    }
  };

  const handleExtendTrial = async (companyId: string, extraDays: number) => {
    const target = companies.find((c) => c.id === companyId);
    if (!target) return;
    const nextDays = target.subscription.trialDaysRemaining + extraDays;
    try {
      await updateTenantSubscriptionDb(companyId, {
        ...target.subscription,
        trialDaysRemaining: nextDays,
        trialEndsAt: formatDateFr(nextDays, target.timezone),
      });
      await reloadWorkspaceData();
      showToast(
        'success',
        `Période d’essai prolongée de ${extraDays} jours pour ${target.name}.`,
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur lors de la prolongation de l’essai.',
      );
    }
  };

  const handleChangeCompanyPlan = async (
    companyId: string,
    planCode: PlanCode,
  ) => {
    const target = companies.find((c) => c.id === companyId);
    const planSpec = plans.find((p) => p.code === planCode);
    if (!target || !planSpec) return;
    try {
      await updateTenantSubscriptionDb(companyId, {
        ...target.subscription,
        planCode,
        seatLimit: planSpec.seatLimit,
        equipmentLimit: planSpec.equipmentLimit,
        monthlyPriceXof:
          target.subscription.billingInterval === 'annual'
            ? planSpec.annualMonthlyPriceXof
            : planSpec.monthlyPriceXof,
      });
      await reloadWorkspaceData();
      showToast('success', `Plan ${planSpec.name} attribué à ${target.name}.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Erreur lors du changement de plan.',
      );
    }
  };

  const handleCreateCompanyQuick = async (
    name: string,
    slug: string,
    country: string,
    planCode: PlanCode,
    currency: CurrencyCode,
  ) => {
    try {
      const tz = getDefaultTimezoneForCountry(country);
      const city = country === 'Guinée' ? 'Conakry' : 'Siège';
      await createCompanyBySuperAdminDb({
        name,
        slug,
        country,
        city,
        planCode,
        currency,
        timezone: tz,
        plans,
      });
      await reloadWorkspaceData();
      showToast('success', `Entreprise ${name} créée dans Supabase.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur lors de la création de l’entreprise.',
      );
    }
  };

  const handleUpdateTenantSubscription = async (
    companyId: string,
    update: TenantSubscriptionUpdate,
  ) => {
    try {
      await updateTenantSubscriptionDb(companyId, update);
      await reloadWorkspaceData();
      showToast('success', 'Abonnement mis à jour.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Impossible de mettre à jour l’abonnement.',
      );
    }
  };

  const handleUpdateSaasPlan = async (
    planCode: PlanCode,
    updates: Partial<SaasPlanSpec>,
  ) => {
    try {
      await updateSaasPlanDb(planCode, updates);
      setPlans((prev) =>
        prev.map((p) => (p.code === planCode ? { ...p, ...updates } : p)),
      );
      showToast('success', `Offre ${planCode} mise à jour dans Supabase.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Erreur de mise à jour du plan.',
      );
    }
  };

  const handleRecordSaasPayment = async (
    payment: Omit<SaasPaymentRecord, 'id' | 'reference'>,
  ) => {
    if (!authUser) return;
    const comp = companies.find((c) => c.id === payment.companyId);
    if (!comp) return;
    try {
      await recordSaasPaymentDb({
        company: comp,
        amountXof: payment.amountXof,
        method: payment.method,
        status: payment.status,
        periodLabel: payment.periodLabel,
        notes: payment.notes,
        actorUserId: authUser.id,
      });
      await reloadWorkspaceData();
      showToast('success', `Paiement enregistré (${payment.status}).`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur lors de l’enregistrement du paiement.',
      );
    }
  };

  const handleUpdateSaasPaymentStatus = async (
    paymentId: string,
    nextStatus: SaasPaymentStatus,
  ) => {
    if (!authUser) return;
    const target = payments.find((p) => p.id === paymentId);
    if (!target) return;
    try {
      await updateSaasPaymentStatusDb(target, nextStatus, authUser.id);
      await reloadWorkspaceData();
      showToast('success', `Statut du paiement mis à jour : ${nextStatus}.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur lors de la validation du paiement.',
      );
    }
  };

  const handleRequestPlanChange = async (
    companyId: string,
    planCode: PlanCode,
    interval: BillingInterval,
  ) => {
    const planSpec = plans.find((p) => p.code === planCode);
    await addNotificationRecord({
      companyId,
      channel: 'in_app',
      recipientRole: 'super_admin',
      recipientLabel: 'NovaSuite Africa Billing',
      title: `Demande d’évolution vers ${planSpec?.name ?? planCode}`,
      message: `L’entreprise ${activeCompany.name} souhaite passer au plan ${planSpec?.name ?? planCode} (${interval === 'annual' ? 'Annuel' : 'Mensuel'}).`,
      deliveryStatus: 'sent',
      relatedRef: planCode.toUpperCase(),
    });
    if (authUser) {
      await insertAuditLogDb({
        companyId,
        actorUserId: authUser.id,
        actorName: authUser.fullName,
        category: 'Facturation',
        action: 'subscription_upgrade_requested',
        entityType: 'subscription',
        reference: planCode.toUpperCase(),
        summary: `Demande de passage au plan ${planSpec?.name ?? planCode} (${interval})`,
        outcome: 'En attente de validation plateforme',
      });
    }
    showToast(
      'success',
      `Demande de passage au plan ${planSpec?.name ?? planCode} envoyée à NovaSuite Africa.`,
    );
  };

  // =========================================================================
  // TEAM MEMBERS & RBAC ROLES HANDLERS
  // =========================================================================

  const handleUpdateMemberRole = async (
    accountId: string,
    roleCode: RoleCode,
    roleId?: string,
  ) => {
    const resolvedRole = roleId
      ? scopedRoles.find((r) => r.id === roleId)
      : scopedRoles.find((r) => r.companyId === activeCompany.id && r.code === roleCode) ??
        scopedRoles.find((r) => r.code === roleCode);

    if (!resolvedRole) {
      showToast('error', `Rôle introuvable pour ${roleCode}.`);
      return;
    }

    try {
      await updateCompanyMemberRoleDb(accountId, resolvedRole.id);
      await reloadWorkspaceData();
      showToast('success', 'Rôle du collaborateur mis à jour.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Impossible de modifier le rôle.',
      );
    }
  };

  const handleToggleMemberActive = async (accountId: string) => {
    const target = scopedAccounts.find((a) => a.id === accountId);
    if (!target) return;
    try {
      await toggleCompanyMemberActiveDb(accountId, !target.isActive);
      await reloadWorkspaceData();
      showToast(
        'success',
        `${target.fullName} ${target.isActive ? 'désactivé' : 'réactivé'}.`,
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Impossible de modifier le statut du collaborateur.',
      );
    }
  };

  const handleInviteMember = async (
    fullName: string,
    email: string,
    jobTitle: string,
    roleCode: RoleCode,
    roleId?: string,
    clientId?: string | null,
  ) => {
    const resolvedRole = roleId
      ? scopedRoles.find((r) => r.id === roleId)
      : scopedRoles.find((r) => r.companyId === activeCompany.id && r.code === roleCode) ??
        scopedRoles.find((r) => r.code === roleCode);

    if (!resolvedRole) {
      showToast('error', 'Aucun rôle valide trouvé dans cette entreprise.');
      return;
    }

    try {
      await inviteCompanyMemberDb({
        companyId: activeCompany.id,
        fullName,
        email,
        jobTitle,
        roleId: resolvedRole.id,
        clientId: roleCode === 'client' ? clientId ?? null : null,
        city: activeCompany.city,
      });

      if (authUser) {
        await insertAuditLogDb({
          companyId: activeCompany.id,
          actorUserId: authUser.id,
          actorName: authUser.fullName,
          category: 'Sécurité',
          action: 'member_invited',
          entityType: 'company_user',
          reference: email.trim().toLowerCase(),
          summary: `Membre invité : ${fullName} (${resolvedRole.name})`,
          outcome: 'En attente de création de compte Auth',
        });
      }

      await reloadWorkspaceData();
      showToast(
        'success',
        `Collaborateur ${fullName} enregistré. Il pourra activer son accès lors de son inscription avec ${email}.`,
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur lors de l’ajout du collaborateur.',
      );
    }
  };

  const handleCreateCustomRole = async (
    name: string,
    description: string,
    permissions: Permission[],
  ) => {
    const slugPart = name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 20);
    const code = `role_${slugPart || 'custom'}_${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      await createCustomRoleDb({
        companyId: activeCompany.id,
        code,
        name,
        description,
        permissions,
      });
      await reloadWorkspaceData();
      showToast('success', `Rôle personnalisé « ${name} » créé.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Impossible de créer le rôle personnalisé.',
      );
    }
  };

  const handleUpdateCustomRolePermissions = async (
    roleId: string,
    permissions: Permission[],
  ) => {
    try {
      await updateCustomRolePermissionsDb(roleId, permissions);
      await reloadWorkspaceData();
      showToast('success', 'Permissions du rôle mises à jour.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur lors de la modification des permissions.',
      );
    }
  };

  const handleDeleteCustomRole = async (roleId: string) => {
    try {
      await deleteCustomRoleDb(roleId);
      await reloadWorkspaceData();
      showToast('success', 'Rôle personnalisé supprimé.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Impossible de supprimer ce rôle (vérifiez qu’aucun membre ne l’utilise).',
      );
    }
  };

  // =========================================================================
  // CLIENTS, EQUIPMENT, CONTRACTS, INVENTORY, INVOICES & QUOTATIONS
  // =========================================================================

  const handleCreateClient = async (
    newClient: Omit<ScopedClient, 'companyId'>,
  ) => {
    try {
      const created = await createClientDb(activeCompany.id, newClient);
      setClients((prev) => [created, ...prev]);
      if (authUser) {
        await insertAuditLogDb({
          companyId: activeCompany.id,
          clientId: created.id,
          actorUserId: authUser.id,
          actorName: authUser.fullName,
          category: 'Système',
          action: 'client_created',
          entityType: 'client',
          entityId: created.id,
          reference: created.code,
          summary: `Création du compte client ${created.name} (${created.city})`,
          outcome: 'Actif',
        });
      }
      showToast('success', `Client ${created.name} enregistré.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur lors de la création du client.',
      );
    }
  };

  const handleUpdateClientNotes = async (clientId: string, notes: string) => {
    try {
      await updateClientNotesDb(clientId, notes);
      setClients((prev) =>
        prev.map((c) =>
          c.id === clientId && c.companyId === activeCompany.id
            ? { ...c, accountNotes: notes }
            : c,
        ),
      );
      showToast('success', 'Notes client enregistrées.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur de mise à jour des notes client.',
      );
    }
  };

  const handleDeleteClient = async (clientId: string) => {
    try {
      await deleteClientDb(clientId);
      setClients((prev) => prev.filter((c) => c.id !== clientId));
      showToast('success', 'Client supprimé.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Impossible de supprimer ce client (données associées existantes).',
      );
    }
  };

  const handleAddEquipment = async (
    newEq: Omit<ScopedEquipment, 'companyId'>,
  ) => {
    try {
      const created = await createEquipmentDb(activeCompany.id, newEq);
      setEquipments((prev) => [created, ...prev]);
      if (authUser) {
        await insertAuditLogDb({
          companyId: activeCompany.id,
          clientId: created.clientId || null,
          actorUserId: authUser.id,
          actorName: authUser.fullName,
          category: 'Préventif',
          action: 'equipment_registered',
          entityType: 'equipment',
          entityId: created.id,
          reference: created.assetTag,
          equipmentTag: created.assetTag,
          summary: `Mise en inventaire de ${created.name} (${created.location})`,
          outcome: created.status,
        });
      }
      await reloadWorkspaceData();
      showToast('success', `Équipement ${created.assetTag} ajouté.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur lors de la création de l’équipement.',
      );
    }
  };

  const handleUpdateEquipment = async (
    equipmentId: string,
    updates: Partial<
      Pick<
        ClientEquipmentItem,
        'status' | 'meterReading' | 'nextPreventiveDate' | 'location'
      >
    >,
  ) => {
    const targetEq = scopedEquipments.find((eq) => eq.id === equipmentId);
    const serviceDate = formatDateFr(0, activeCompany.timezone);
    try {
      await updateEquipmentDb(equipmentId, {
        ...updates,
        lastServiceDate: serviceDate,
      });
      setEquipments((prev) =>
        prev.map((eq) =>
          eq.id === equipmentId && eq.companyId === activeCompany.id
            ? { ...eq, ...updates, lastServiceDate: serviceDate }
            : eq,
        ),
      );
      if (targetEq && (updates.status || updates.nextPreventiveDate)) {
        if (authUser) {
          await insertAuditLogDb({
            companyId: activeCompany.id,
            clientId: targetEq.clientId || null,
            actorUserId: authUser.id,
            actorName: authUser.fullName,
            category: 'Préventif',
            action: 'equipment_updated',
            entityType: 'equipment',
            entityId: targetEq.id,
            reference: targetEq.assetTag,
            equipmentTag: targetEq.assetTag,
            summary: `${targetEq.name}${updates.nextPreventiveDate ? ` · Prév. ${updates.nextPreventiveDate}` : ''}`,
            outcome: updates.status ?? targetEq.status,
          });
        }
        await reloadWorkspaceData();
      }
      showToast('success', 'Fiche équipement mise à jour.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur lors de la mise à jour de l’équipement.',
      );
    }
  };

  const handleDeleteEquipment = async (equipmentId: string) => {
    try {
      await deleteEquipmentDb(equipmentId);
      setEquipments((prev) => prev.filter((e) => e.id !== equipmentId));
      showToast('success', 'Équipement supprimé.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur lors de la suppression de l’équipement.',
      );
    }
  };

  const handleUpdateEquipmentMeter = async (
    equipmentId: string,
    newMeter: string,
  ) => {
    const serviceDate = formatDateFr(0, activeCompany.timezone);
    try {
      await updateEquipmentDb(equipmentId, {
        meterReading: newMeter,
        lastServiceDate: serviceDate,
      });
      setEquipments((prev) =>
        prev.map((eq) =>
          eq.id === equipmentId && eq.companyId === activeCompany.id
            ? { ...eq, meterReading: newMeter, lastServiceDate: serviceDate }
            : eq,
        ),
      );
      showToast('success', `Compteur relevé : ${newMeter}.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Impossible de mettre à jour le compteur.',
      );
    }
  };

  const handleCreateContract = async (
    contract: Omit<ScopedContract, 'id' | 'companyId'> & { clientId: string },
  ) => {
    try {
      await createContractDb({
        companyId: activeCompany.id,
        clientId: contract.clientId || null,
        clientName: contract.clientName,
        contractNumber: contract.contractNumber,
        sector: contract.sector,
        contractType: contract.contractType,
        monthlyValueXof: contract.monthlyValueXof,
        renewalDate: contract.renewalDate,
      });
      if (authUser) {
        await insertAuditLogDb({
          companyId: activeCompany.id,
          clientId: contract.clientId || null,
          actorUserId: authUser.id,
          actorName: authUser.fullName,
          category: 'Contrat',
          action: 'contract_created',
          entityType: 'contract',
          reference: contract.contractNumber,
          summary: `Nouveau contrat ${contract.contractType} · ${contract.clientName}`,
          outcome: 'Actif',
        });
      }
      await reloadWorkspaceData();
      showToast('success', `Contrat ${contract.contractNumber} créé.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur lors de la création du contrat.',
      );
    }
  };

  const handleRenewContract = async (contractId: string) => {
    try {
      await renewContractDb(contractId);
      await reloadWorkspaceData();
      showToast('success', 'Contrat renouvelé pour 12 mois.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur lors du renouvellement du contrat.',
      );
    }
  };

  const handleDeleteContract = async (contractId: string) => {
    try {
      await deleteContractDb(contractId);
      setContracts((prev) => prev.filter((c) => c.id !== contractId));
      showToast('success', 'Contrat supprimé.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur lors de la suppression du contrat.',
      );
    }
  };

  const handleCreateInventoryItem = async (
    item: Omit<ScopedInventoryItem, 'id' | 'companyId' | 'lastRestockedAt'>,
  ) => {
    try {
      const created = await createInventoryItemDb(activeCompany.id, item);
      setInventory((prev) => [created, ...prev]);
      showToast('success', `Article ${created.sku} ajouté au stock.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur lors de la création de l’article.',
      );
    }
  };

  const handleUpdateInventoryItem = async (
    itemId: string,
    updates: Partial<
      Pick<
        ScopedInventoryItem,
        'quantityOnHand' | 'minimumThreshold' | 'unitCostXof' | 'warehouseLocation'
      >
    >,
  ) => {
    try {
      await updateInventoryItemDb(itemId, updates);
      setInventory((prev) =>
        prev.map((item) =>
          item.id === itemId && item.companyId === activeCompany.id
            ? { ...item, ...updates }
            : item,
        ),
      );
      showToast('success', 'Stock mis à jour.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Erreur de mise à jour du stock.',
      );
    }
  };

  const handleDeleteInventoryItem = async (itemId: string) => {
    try {
      await deleteInventoryItemDb(itemId);
      setInventory((prev) => prev.filter((i) => i.id !== itemId));
      showToast('success', 'Article retiré du stock.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Impossible de supprimer cet article.',
      );
    }
  };

  const handleConsumeInventoryPart = async (sku: string, qty: number) => {
    const match = scopedInventory.find(
      (item) => item.sku.toUpperCase() === sku.trim().toUpperCase(),
    );
    if (!match) return;
    try {
      await consumeInventoryBySkuDb(
        activeCompany.id,
        match.sku,
        qty,
        match.quantityOnHand,
      );
      const nextQty = Math.max(0, match.quantityOnHand - qty);
      setInventory((prev) =>
        prev.map((i) =>
          i.id === match.id ? { ...i, quantityOnHand: nextQty } : i,
        ),
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Impossible de décrémenter le stock.',
      );
    }
  };

  const handleMarkInvoicePaid = async (invoiceId: string) => {
    try {
      await payClientInvoiceRpcDb(invoiceId, 'Virement / Mobile Money');
      await reloadWorkspaceData();
      showToast('success', 'Paiement validé et facture marquée Payée.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Impossible de valider le paiement de cette facture.',
      );
    }
  };

  const handleDeleteInvoice = async (invoiceId: string) => {
    try {
      await deleteInvoiceDb(invoiceId);
      await reloadWorkspaceData();
      showToast('success', 'Facture supprimée.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Impossible de supprimer cette facture.',
      );
    }
  };

  const handleCreateQuotation = async (quotation: ScopedQuotation) => {
    try {
      const created = await createQuotationDb({
        companyId: activeCompany.id,
        clientId: quotation.clientId,
        clientName: quotation.clientName,
        quoteNumber: quotation.quoteNumber,
        title: quotation.title,
        issuedAt: quotation.issuedAt,
        validUntil: quotation.validUntil,
        subtotalXof: quotation.subtotalXof,
        taxXof: quotation.taxXof,
        totalXof: quotation.totalXof,
        status: quotation.status,
      });
      setQuotations((prev) => [created, ...prev]);
      showToast('success', `Devis ${created.quoteNumber} enregistré.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Erreur lors de la création du devis.',
      );
    }
  };

  // =========================================================================
  // INTERVENTION WORKFLOW & DISPATCH HANDLERS (SUPABASE + NOTIFICATIONS)
  // =========================================================================

  const handleCreateIntervention = async (
    item: EnterpriseIntervention & {
      clientId?: string | null;
      equipmentId?: string | null;
    },
  ) => {
    const workflowItem = createWorkflowDefaults(item, {
      stage: item.technicianId ? 'assignation' : 'nouvelle',
    });
    const matchedClient =
      item.clientId ||
      scopedClients.find(
        (c) => c.name.toLowerCase() === item.clientName.toLowerCase(),
      )?.id ||
      null;
    const matchedEquipment =
      item.equipmentId ||
      scopedEquipments.find(
        (e) => e.assetTag.toLowerCase() === item.assetTag.toLowerCase(),
      )?.id ||
      null;

    try {
      const created = await createInterventionDb({
        companyId: activeCompany.id,
        item: workflowItem,
        clientId: matchedClient,
        equipmentId: matchedEquipment,
        createdByUserId: authUser?.id ?? null,
      });
      setInterventions((prev) => [created, ...prev]);
      if (authUser) {
        await insertAuditLogDb({
          companyId: activeCompany.id,
          clientId: matchedClient,
          actorUserId: authUser.id,
          actorName: authUser.fullName,
          category: 'Intervention',
          action: 'intervention_created',
          entityType: 'intervention',
          entityId: created.id,
          reference: created.reference,
          equipmentTag: created.assetTag,
          summary: `${created.title} (${created.clientName})`,
          outcome: created.status,
        });
      }
      showToast('success', `Intervention ${created.reference} créée.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur lors de la création de l’intervention.',
      );
    }
  };

  const handleUpdateInterventionStatus = async (
    id: string,
    nextStatus: EnterpriseIntervention['status'],
  ) => {
    const target = scopedInterventions.find((item) => item.id === id);
    if (!target) return;

    const updated: ScopedIntervention = {
      ...target,
      status: nextStatus,
      stage:
        nextStatus === 'Clôturée'
          ? 'facturation'
          : nextStatus === 'En cours'
            ? 'intervention'
            : nextStatus === 'Planifiée'
              ? 'assignation'
              : target.stage,
      auditTrail: [
        ...target.auditTrail,
        {
          stage: target.stage,
          timestamp: new Date().toISOString(),
          actor: authUser?.fullName ?? 'Superviseur',
          note: `Statut basculé vers ${nextStatus}`,
        },
      ],
    };

    try {
      await updateInterventionDb(updated);
      setInterventions((prev) =>
        prev.map((item) => (item.id === id ? updated : item)),
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Impossible de mettre à jour le statut.',
      );
    }
  };

  const handleAssignTechnician = async (
    id: string,
    technicianId: string,
  ) => {
    const target = scopedInterventions.find((item) => item.id === id);
    const tech = scopedTechnicians.find((tItem) => tItem.id === technicianId);
    if (!target) return;

    const nextStage =
      target.stage === 'nouvelle' ? 'assignation' : target.stage;
    const updated: ScopedIntervention = {
      ...target,
      technicianId: tech ? tech.id : null,
      technicianName: tech ? tech.fullName : 'À dispatcher',
      stage: nextStage,
      status:
        target.status === 'Ouverte'
          ? stageToDashboardStatus(nextStage)
          : target.status,
      auditTrail: [
        ...target.auditTrail,
        {
          stage: nextStage,
          timestamp: new Date().toISOString(),
          actor: authUser?.fullName ?? 'Dispatch',
          note: tech
            ? `Technicien affecté : ${tech.fullName}`
            : 'Technicien désaffecté',
        },
      ],
    };

    try {
      await updateInterventionDb(updated);
      setInterventions((prev) =>
        prev.map((item) => (item.id === id ? updated : item)),
      );

      if (tech && activeCompany.notificationSettings?.notifyOnAssignment !== false) {
        await addNotificationRecord({
          companyId: activeCompany.id,
          channel: 'in_app',
          recipientRole: 'technician',
          recipientLabel: tech.fullName,
          title: `Nouvelle affectation · ${updated.reference}`,
          message: `${updated.title} · ${updated.clientName} (${updated.siteCity})`,
          deliveryStatus: 'sent',
          relatedRef: updated.reference,
        });
        if (activeCompany.notificationSettings?.pushEnabled !== false) {
          triggerBrowserPushNotification(
            `${activeCompany.name} · Affectation`,
            `${updated.reference} assignée à ${tech.fullName}`,
          );
        }
      }
      showToast(
        'success',
        tech
          ? `${tech.fullName} affecté à ${updated.reference}.`
          : 'Affectation mise à jour.',
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Erreur d’affectation.',
      );
    }
  };

  const handleScheduleIntervention = async (
    interventionId: string,
    technicianId: string | null,
    scheduledDate: string,
    scheduledHour: number,
    durationHours: number,
  ) => {
    const target = scopedInterventions.find(
      (item) => item.id === interventionId,
    );
    if (!target) return;

    const tech = technicianId
      ? scopedTechnicians.find((tItem) => tItem.id === technicianId)
      : null;

    const formattedSlot = (() => {
      const hourStr = `${String(scheduledHour).padStart(2, '0')}h00`;
      const todayIso = formatIsoDate(0);
      const tomorrowIso = formatIsoDate(1);
      if (scheduledDate === todayIso) return `Aujourd’hui, ${hourStr}`;
      if (scheduledDate === tomorrowIso) return `Demain, ${hourStr}`;
      return `${scheduledDate} · ${hourStr}`;
    })();

    const nextStage =
      tech && target.stage === 'nouvelle' ? 'assignation' : target.stage;
    const updated: ScopedIntervention = {
      ...target,
      technicianId: tech ? tech.id : null,
      technicianName: tech ? tech.fullName : 'À dispatcher',
      scheduledDate,
      scheduledHour,
      estimatedDurationHours: durationHours,
      scheduledSlot: tech ? formattedSlot : 'À dispatcher',
      stage: nextStage,
      status: tech ? 'Planifiée' : 'Ouverte',
      auditTrail: [
        ...target.auditTrail,
        {
          stage: nextStage,
          timestamp: new Date().toISOString(),
          actor: authUser?.fullName ?? 'Planning',
          note: tech
            ? `Planifié pour ${tech.fullName} le ${formattedSlot} (${durationHours}h)`
            : 'Remis en file d’attente dispatch',
        },
      ],
    };

    try {
      await updateInterventionDb(updated);
      setInterventions((prev) =>
        prev.map((item) => (item.id === interventionId ? updated : item)),
      );

      if (tech) {
        setTechnicians((prev) =>
          prev.map((tItem) =>
            tItem.id === tech.id
              ? {
                  ...tItem,
                  currentAssignment: `${formattedSlot} (${durationHours}h)`,
                  status:
                    tItem.status === 'Disponible'
                      ? 'En intervention'
                      : tItem.status,
                }
              : tItem,
          ),
        );

        if (activeCompany.notificationSettings?.notifyOnAssignment !== false) {
          await addNotificationRecord({
            companyId: activeCompany.id,
            channel: 'in_app',
            recipientRole: 'technician',
            recipientLabel: tech.fullName,
            title: `Mission planifiée · ${formattedSlot}`,
            message: `Intervention affectée à ${tech.fullName} (${durationHours}h)`,
            deliveryStatus: 'sent',
            relatedRef: updated.reference,
          });
          if (activeCompany.notificationSettings?.pushEnabled !== false) {
            triggerBrowserPushNotification(
              `${activeCompany.name} · Dispatch`,
              `${tech.fullName} planifié (${formattedSlot})`,
            );
          }
        }
      }
      showToast('success', 'Planning mis à jour dans Supabase.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur de planification dans Supabase.',
      );
    }
  };

  const handleUpdateWorkflowIntervention = async (
    id: string,
    updater: (prev: WorkflowIntervention) => WorkflowIntervention,
  ) => {
    const existing = scopedInterventions.find((item) => item.id === id);
    if (!existing) return;

    const updated = {
      ...updater(existing),
      companyId: existing.companyId,
    };
    const becameClosed =
      (updated.status === 'Clôturée' || updated.stage === 'facturation') &&
      existing.status !== 'Clôturée';

    setInterventions((prev) =>
      prev.map((item) => (item.id === id ? updated : item)),
    );

    try {
      await updateInterventionDb(updated);

      if (becameClosed) {
        const mappedEqStatus: ClientEquipmentItem['status'] =
          updated.equipmentFinalState === 'À l’arrêt'
            ? 'Hors service'
            : updated.equipmentFinalState === 'Sous surveillance'
              ? 'En maintenance'
              : 'Opérationnel';

        const matchedEq = scopedEquipments.find(
          (eq) => eq.assetTag.toLowerCase() === updated.assetTag.toLowerCase(),
        );
        const todayFr = formatDateFr(0, activeCompany.timezone);

        if (matchedEq) {
          await updateEquipmentDb(matchedEq.id, {
            status: mappedEqStatus,
            lastServiceDate: todayFr,
          });
          setEquipments((prev) =>
            prev.map((eq) =>
              eq.id === matchedEq.id
                ? { ...eq, status: mappedEqStatus, lastServiceDate: todayFr }
                : eq,
            ),
          );
        }

        const matchedClient = scopedClients.find(
          (c) => c.name.toLowerCase() === updated.clientName.toLowerCase(),
        );
        if (authUser) {
          await insertAuditLogDb({
            companyId: activeCompany.id,
            clientId: matchedClient?.id ?? null,
            actorUserId: authUser.id,
            actorName: updated.technicianName || authUser.fullName,
            category: 'Intervention',
            action: 'intervention_closed',
            entityType: 'intervention',
            entityId: updated.id,
            reference: updated.reference,
            equipmentTag: updated.assetTag,
            summary: `${updated.title}${updated.actionsTaken ? ` — ${updated.actionsTaken}` : ''}`,
            outcome: `${updated.equipmentFinalState}${updated.signatureHash ? ` · Signé (${updated.signatureHash})` : ''}`,
          });
        }

        if (activeCompany.notificationSettings?.notifyOnCompletion !== false) {
          await addNotificationRecord({
            companyId: activeCompany.id,
            channel: 'in_app',
            recipientRole: 'client',
            recipientLabel: updated.clientName,
            title: `Intervention clôturée · ${updated.reference}`,
            message: `${updated.equipmentName} · ${updated.equipmentFinalState}`,
            deliveryStatus: 'sent',
            relatedRef: updated.reference,
          });
        }
        await reloadWorkspaceData();
      }
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur de sauvegarde du workflow intervention.',
      );
    }
  };

  const handleEmitWorkflowInvoice = async (
    intervention: WorkflowIntervention,
    invoiceNumber: string,
    subtotalXof: number,
    taxXof: number,
    totalXof: number,
  ) => {
    const matchedClient = scopedClients.find(
      (c) => c.name.toLowerCase() === intervention.clientName.toLowerCase(),
    );
    if (!matchedClient) {
      showToast(
        'error',
        `Client « ${intervention.clientName} » introuvable pour émettre la facture.`,
      );
      return;
    }

    const issuedAt = formatDateFr(0, activeCompany.timezone);
    const dueAt = formatDateFr(30, activeCompany.timezone);

    try {
      const created = await createInvoiceDb({
        companyId: activeCompany.id,
        clientId: matchedClient.id,
        interventionId: intervention.id,
        invoiceNumber,
        contractRef: intervention.reference,
        issuedAt,
        dueAt,
        subtotalXof,
        taxXof,
        totalXof,
        currency: activeCompany.currency,
      });
      setInvoices((prev) => [created, ...prev]);

      if (authUser) {
        await insertAuditLogDb({
          companyId: activeCompany.id,
          clientId: matchedClient.id,
          actorUserId: authUser.id,
          actorName: authUser.fullName,
          category: 'Facturation',
          action: 'invoice_issued',
          entityType: 'invoice',
          entityId: created.id,
          reference: invoiceNumber,
          summary: `Facture émise suite à ${intervention.reference}`,
          outcome: 'Émise',
        });
      }

      if (
        activeCompany.notificationSettings?.notifyOnInvoice !== false &&
        activeCompany.notificationSettings?.emailEnabled !== false
      ) {
        const { subject, html } = buildBrandedEmailHtml(
          'invoice',
          activeCompany,
          lang,
          totalXof,
        );
        void dispatchEmailViaResendProxy({
          companyId: activeCompany.id,
          to: matchedClient.primaryContact.email || activeCompany.email,
          subject,
          html,
          fromName: activeCompany.name,
          fromEmail: activeCompany.notificationSettings?.resendFromEmail,
          relatedRef: invoiceNumber,
        });
      }
      await reloadWorkspaceData();
      showToast('success', `Facture ${invoiceNumber} enregistrée.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Erreur lors de la création de la facture.',
      );
    }
  };

  const handleClientRequestIntervention = async (
    eq: ScopedEquipment | null,
    title: string,
    priority: 'Normale' | 'Haute' | 'Urgente',
  ) => {
    const clientRec = scopedClients.find((c) => c.id === authUser?.clientId);
    const refNum = Math.floor(1000 + Math.random() * 8999);
    const baseItem = createWorkflowDefaults(
      {
        id: `pending-${Date.now()}`,
        reference: `INT-DEM-${refNum}`,
        title,
        clientName: clientRec?.name ?? authUser?.fullName ?? 'Client B2B',
        siteCity: clientRec?.city ?? activeCompany.city,
        equipmentName: eq?.name ?? 'Demande générale site',
        assetTag: eq?.assetTag ?? 'SITE-GEN',
        interventionType: 'Corrective',
        priority,
        status: 'Ouverte',
        technicianId: null,
        technicianName: 'À dispatcher',
        slaDeadline: priority === 'Urgente' ? 'Sous 4h' : 'Sous 24h',
        scheduledSlot: 'À dispatcher',
        estimatedRevenueXof: 0,
      },
      { stage: 'nouvelle' },
    );

    try {
      const created = await createInterventionDb({
        companyId: activeCompany.id,
        item: baseItem,
        clientId: clientRec?.id ?? authUser?.clientId ?? null,
        equipmentId: eq?.id ?? null,
        createdByUserId: authUser?.id ?? null,
      });
      setInterventions((prev) => [created, ...prev]);
      showToast(
        'success',
        `Demande d’intervention ${created.reference} transmise au dispatch.`,
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer votre demande d’intervention.',
      );
    }
  };

  const handleClientDeclarePayment = async (invoice: ScopedInvoice) => {
    await addNotificationRecord({
      companyId: activeCompany.id,
      channel: 'in_app',
      recipientRole: 'company_admin',
      recipientLabel: activeCompany.name,
      title: `Avis de règlement · ${invoice.invoiceNumber}`,
      message: `Le client ${authUser?.fullName ?? 'B2B'} déclare avoir effectué le règlement de la facture ${invoice.invoiceNumber}. Veuillez vérifier et valider l’encaissement.`,
      deliveryStatus: 'sent',
      relatedRef: invoice.invoiceNumber,
    });
    showToast(
      'success',
      `Avis de paiement transmis à ${activeCompany.name} pour vérification.`,
    );
  };

  // =========================================================================
  // ROUTE RENDERING
  // =========================================================================

  const isAuthenticatedWorkspace =
    Boolean(authUser) && !isPublicRoute(currentPath);

  const renderCurrentView = () => {
    if (!supabaseReady) {
      const configIssue = getSupabaseConfigIssue();
      const handleRetryConfig = async () => {
        setRetryingConfig(true);
        try {
          const ok = await bootstrapSupabaseConfig();
          setSupabaseReady(ok);
          if (ok) {
            setAuthBooting(true);
          }
        } finally {
          setRetryingConfig(false);
        }
      };

      return (
        <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-6">
          <div className="w-full max-w-lg rounded-lg border border-[#FECACA] bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-3 text-[#B91C1C]">
              <ShieldAlert className="h-6 w-6 shrink-0" />
              <h1 className="font-display text-lg font-bold">
                {configIssue === 'service_role_rejected'
                  ? 'Clé Supabase privilégiée refusée'
                  : configIssue === 'invalid_url'
                    ? 'URL Supabase invalide'
                    : 'Configuration Supabase manquante'}
              </h1>
            </div>
            <p className="text-sm text-[#475569] leading-relaxed">
              {configIssue === 'service_role_rejected' ? (
                <>
                  Pour la sécurité de MaintenaX, une clé privée (
                  <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-xs">
                    service_role
                  </code>{' '}
                  ou{' '}
                  <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-xs">
                    sb_secret_...
                  </code>
                  ) ne doit jamais être utilisée dans le navigateur. Remplacez{' '}
                  <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-xs">
                    VITE_SUPABASE_ANON_KEY
                  </code>{' '}
                  par votre clé publique (anon ou publishable).
                </>
              ) : configIssue === 'invalid_url' ? (
                <>
                  La variable{' '}
                  <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-xs">
                    VITE_SUPABASE_URL
                  </code>{' '}
                  n’est pas une URL HTTP(S) valide.
                </>
              ) : (
                <>
                  MaintenaX fonctionne exclusivement avec une base de données et
                  une authentification Supabase réelles. Les variables publiques{' '}
                  <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-xs">
                    VITE_SUPABASE_URL
                  </code>{' '}
                  et{' '}
                  <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-xs">
                    VITE_SUPABASE_ANON_KEY
                  </code>{' '}
                  doivent être définies dans votre environnement (aucune clé{' '}
                  <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-xs">
                    service_role
                  </code>{' '}
                  n’est requise pour l’inscription ou la connexion).
                </>
              )}
            </p>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleRetryConfig}
                disabled={retryingConfig}
                className="inline-flex items-center rounded-md bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#132E52] disabled:opacity-60"
              >
                {retryingConfig ? 'Vérification…' : 'Vérifier à nouveau'}
              </button>
            </div>
          </div>
        </div>
      );
    }

    // Public routes
    if (currentPath === '/' || currentPath === '') {
      return (
        <LandingPage
          plans={plans}
          onNavigate={navigate}
          activeUserName={authUser?.fullName ?? null}
          activeUserHomePath={activeHomePath}
        />
      );
    }

    if (currentPath === '/presentation') {
      return (
        <PresentationPage
          onNavigate={navigate}
          activeUserName={authUser?.fullName ?? null}
          activeUserHomePath={activeHomePath}
        />
      );
    }

    if (currentPath === '/pricing') {
      return (
        <PricingPage
          plans={plans}
          onNavigate={navigate}
          activeUserName={authUser?.fullName ?? null}
          activeUserHomePath={activeHomePath}
        />
      );
    }

    if (currentPath === '/register') {
      if (hasSupabaseSession && !authUser && !authBooting) {
        return (
          <CompleteWorkspaceSetupView
            email={authEmailUnlinked ?? ''}
            plans={plans}
            initialDraft={pendingCompanyDraft}
            initialError={provisioningError}
            onCompleteSetup={handleCompleteWorkspaceSetup}
            onRefreshSession={handleRefreshUnlinkedSession}
            onSignOut={handleSignOut}
          />
        );
      }
      return (
        <RegisterPage
          plans={plans}
          initialPlan={registerQuery.plan}
          initialInterval={registerQuery.interval}
          onNavigate={navigate}
          onRegisterTenant={handleRegisterTenant}
          onResendConfirmation={(email) =>
            maintenaxAuth.resendConfirmationEmail(email)
          }
        />
      );
    }

    if (currentPath === '/login' || currentPath === '/reset-password') {
      if (
        hasSupabaseSession &&
        !authUser &&
        !authBooting &&
        !recoveryMode &&
        currentPath !== '/reset-password'
      ) {
        return (
          <CompleteWorkspaceSetupView
            email={authEmailUnlinked ?? ''}
            plans={plans}
            initialDraft={pendingCompanyDraft}
            initialError={provisioningError}
            onCompleteSetup={handleCompleteWorkspaceSetup}
            onRefreshSession={handleRefreshUnlinkedSession}
            onSignOut={handleSignOut}
          />
        );
      }
      return (
        <LoginPage
          recoveryMode={recoveryMode || currentPath === '/reset-password'}
          onNavigate={navigate}
          onSignIn={handleSignIn}
          onSendPasswordReset={handleSendPasswordReset}
          onCompletePasswordRecovery={handleCompletePasswordRecovery}
          onResendConfirmation={(email) =>
            maintenaxAuth.resendConfirmationEmail(email)
          }
        />
      );
    }

    // Protected route boot loading indicator
    if (authBooting || (hasSupabaseSession && workspaceLoading && !authUser)) {
      return (
        <div className="min-h-screen bg-[#F4F6F9] flex flex-col items-center justify-center p-6 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#FF6B00] mb-3" />
          <div className="font-display text-sm font-semibold text-[#0B1F3A]">
            Vérification de votre session Supabase…
          </div>
          <p className="text-xs text-[#64748B] mt-1">
            Chargement sécurisé de votre environnement multi-tenant MaintenaX.
          </p>
        </div>
      );
    }

    // Authenticated in Supabase Auth, but no active company_users binding yet
    if (hasSupabaseSession && !authUser) {
      return (
        <CompleteWorkspaceSetupView
          email={authEmailUnlinked ?? ''}
          plans={plans}
          initialDraft={pendingCompanyDraft}
          initialError={provisioningError}
          onCompleteSetup={handleCompleteWorkspaceSetup}
          onRefreshSession={handleRefreshUnlinkedSession}
          onSignOut={handleSignOut}
        />
      );
    }

    // Strict Route Guard Evaluation (/platform/* and /app/:tenantSlug/*)
    const evaluation = evaluateRouteAccess(currentPath, authUser);

    if (!evaluation.allowed || !authUser) {
      return (
        <RouteBlockedView
          attemptedPath={currentPath}
          evaluation={evaluation}
          user={authUser}
          defaultHomePath={activeHomePath ?? '/login'}
          onNavigate={navigate}
          onSignOut={handleSignOut}
        />
      );
    }

    let workspaceContent = null;

    if (
      authUser.roleCode === 'super_admin' &&
      currentPath.startsWith('/platform')
    ) {
      workspaceContent = (
        <SuperAdminWorkspace
          currentPath={currentPath}
          user={authUser}
          platformCompany={activeCompany}
          companies={companies}
          accounts={accounts}
          plans={plans}
          payments={payments}
          onNavigate={navigate}
          onSignOut={handleSignOut}
          onToggleCompanyStatus={handleToggleCompanyStatus}
          onExtendTrial={handleExtendTrial}
          onChangeCompanyPlan={handleChangeCompanyPlan}
          onChangeCompanyCurrency={handleChangeCompanyCurrency}
          onCreateCompanyQuick={handleCreateCompanyQuick}
          onUpdateCompanyProfile={handleUpdateCompanyProfile}
          onUpdateTenantSubscription={handleUpdateTenantSubscription}
          onUpdateSaasPlan={handleUpdateSaasPlan}
          onRecordSaasPayment={handleRecordSaasPayment}
          onUpdateSaasPaymentStatus={handleUpdateSaasPaymentStatus}
        />
      );
    } else if (
      authUser.roleCode === 'company_admin' &&
      currentPath.startsWith(`/app/${authUser.company.slug}/admin`)
    ) {
      workspaceContent = (
        <CompanyAdminWorkspace
          currentPath={currentPath}
          user={authUser}
          company={activeCompany}
          plans={plans}
          companyAccounts={scopedAccounts}
          roles={scopedRoles}
          clients={scopedClients}
          equipments={scopedEquipments}
          history={scopedHistory}
          contracts={scopedContracts}
          inventory={scopedInventory}
          invoices={scopedInvoices}
          quotations={scopedQuotations}
          interventions={scopedInterventions}
          auditLogs={scopedAuditLogs}
          onNavigate={navigate}
          onSignOut={handleSignOut}
          onCreateClient={handleCreateClient}
          onUpdateClientNotes={handleUpdateClientNotes}
          onDeleteClient={handleDeleteClient}
          onAddEquipment={handleAddEquipment}
          onCreateContract={handleCreateContract}
          onRenewContract={handleRenewContract}
          onDeleteContract={handleDeleteContract}
          onMarkInvoicePaid={handleMarkInvoicePaid}
          onDeleteInvoice={handleDeleteInvoice}
          onCreateQuotation={handleCreateQuotation}
          onCreateInventoryItem={handleCreateInventoryItem}
          onUpdateInventoryItem={handleUpdateInventoryItem}
          onDeleteInventoryItem={handleDeleteInventoryItem}
          onChangeCompanyCurrency={handleChangeCompanyCurrency}
          onUpdateCompanyProfile={handleUpdateCompanyProfile}
          onRequestPlanChange={handleRequestPlanChange}
          onUpdateMemberRole={handleUpdateMemberRole}
          onToggleMemberActive={handleToggleMemberActive}
          onInviteMember={handleInviteMember}
          onCreateCustomRole={handleCreateCustomRole}
          onUpdateCustomRolePermissions={handleUpdateCustomRolePermissions}
          onDeleteCustomRole={handleDeleteCustomRole}
        />
      );
    } else if (
      authUser.roleCode === 'technical_manager' &&
      currentPath.startsWith(`/app/${authUser.company.slug}/operations`)
    ) {
      workspaceContent = (
        <>
          <OperationsManagerWorkspace
            currentPath={currentPath}
            user={authUser}
            company={activeCompany}
            clients={scopedClients}
            invoices={scopedInvoices}
            quotations={scopedQuotations}
            interventions={scopedInterventions}
            technicians={scopedTechnicians}
            equipments={scopedEquipments}
            contracts={scopedContracts}
            inventory={scopedInventory}
            history={scopedHistory}
            onNavigate={navigate}
            onSignOut={handleSignOut}
            onOpenNewIntervention={() => setNewInterventionModalOpen(true)}
            onCreateQuotation={handleCreateQuotation}
            onUpdateStatus={handleUpdateInterventionStatus}
            onAssignTechnician={handleAssignTechnician}
            onScheduleIntervention={handleScheduleIntervention}
            onUpdateWorkflowIntervention={handleUpdateWorkflowIntervention}
            onEmitWorkflowInvoice={handleEmitWorkflowInvoice}
            onAddEquipment={handleAddEquipment}
            onUpdateEquipment={handleUpdateEquipment}
            onDeleteEquipment={handleDeleteEquipment}
            onCreateContract={handleCreateContract}
            onRenewContract={handleRenewContract}
            onDeleteContract={handleDeleteContract}
            onCreateInventoryItem={handleCreateInventoryItem}
            onUpdateInventoryItem={handleUpdateInventoryItem}
            onConsumeInventoryPart={handleConsumeInventoryPart}
          />
          <NewInterventionModal
            open={newInterventionModalOpen}
            technicians={scopedTechnicians}
            clients={scopedClients}
            equipments={scopedEquipments}
            defaultCity={activeCompany.city}
            onClose={() => setNewInterventionModalOpen(false)}
            onCreate={handleCreateIntervention}
          />
        </>
      );
    } else if (
      authUser.roleCode === 'technician' &&
      currentPath.startsWith(`/app/${authUser.company.slug}/tech`)
    ) {
      workspaceContent = (
        <TechnicianWorkspace
          currentPath={currentPath}
          user={authUser}
          technicianId={activeAccount?.technicianId ?? activeAccount?.id ?? null}
          company={activeCompany}
          interventions={scopedInterventions}
          equipments={scopedEquipments}
          inventory={scopedInventory}
          onNavigate={navigate}
          onSignOut={handleSignOut}
          onUpdateWorkflowIntervention={handleUpdateWorkflowIntervention}
          onUpdateEquipmentMeter={handleUpdateEquipmentMeter}
          onConsumeInventoryPart={handleConsumeInventoryPart}
        />
      );
    } else if (
      authUser.roleCode === 'client' &&
      currentPath.startsWith(`/app/${authUser.company.slug}/portal`)
    ) {
      const clientRec =
        scopedClients.find((c) => c.id === authUser.clientId) ?? null;
      workspaceContent = (
        <ClientWorkspace
          currentPath={currentPath}
          user={authUser}
          company={activeCompany}
          clientRecord={clientRec}
          equipments={scopedEquipments}
          interventions={scopedInterventions}
          contracts={scopedContracts}
          invoices={scopedInvoices}
          onNavigate={navigate}
          onSignOut={handleSignOut}
          onRequestIntervention={handleClientRequestIntervention}
          onDeclarePayment={handleClientDeclarePayment}
        />
      );
    } else {
      workspaceContent = (
        <RouteBlockedView
          attemptedPath={currentPath}
          evaluation={{
            allowed: false,
            reason: 'ROLE_FORBIDDEN',
            redirectTo: activeHomePath ?? '/login',
          }}
          user={authUser}
          defaultHomePath={activeHomePath ?? '/login'}
          onNavigate={navigate}
          onSignOut={handleSignOut}
        />
      );
    }

    return <AuthProvider initialUser={authUser}>{workspaceContent}</AuthProvider>;
  };

  return (
    <CurrencyProvider
      activeCompanyCurrency={
        isAuthenticatedWorkspace ? activeCompany.currency : undefined
      }
      onChangeCompanyCurrency={
        isAuthenticatedWorkspace
          ? (code) => handleChangeCompanyCurrency(activeCompany.id, code)
          : undefined
      }
    >
      {gmpQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 border-b border-[#F59E0B] bg-[#FFFBEB] px-4 py-2.5 text-xs text-[#92400E]"
        >
          <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" />
              <span>
                Google Maps API quota/key notice — Tactical Offline Map remains active.{' '}
                <a
                  href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline hover:text-[#78350F]"
                >
                  Resolve Google Maps Quota
                </a>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setGmpQuotaExceeded(false)}
              className="rounded p-1 hover:bg-[#FEF3C7]"
              aria-label={t('common.close')}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {actionFeedback && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-50 flex max-w-md items-start gap-2.5 rounded-lg border px-4 py-3 text-xs shadow-lg ${
            actionFeedback.type === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
          }`}
        >
          {actionFeedback.type === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          ) : (
            <Check className="h-4 w-4 shrink-0 mt-0.5" />
          )}
          <span className="flex-1 font-medium leading-relaxed">
            {actionFeedback.message}
          </span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="rounded p-0.5 opacity-70 hover:opacity-100"
            aria-label={t('common.close')}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {renderCurrentView()}

      {/* Global Branded Document Preview & PDF Export Modal */}
      {docPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/60 p-4">
          <div className="w-full max-w-4xl h-[88vh] rounded-lg border border-[#DDE3EA] bg-white shadow-2xl flex flex-col overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDE3EA] bg-[#0B1F3A] px-5 py-3 text-white">
              <div className="min-w-0">
                <div className="font-display text-sm font-bold truncate">
                  {docPreview.title}
                </div>
                <div className="text-[11px] text-[#FFB37A]">
                  {t('docs.previewTitle')}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadPdfFromBrandedHtml(
                      `${docPreview.filename}.pdf`,
                      docPreview.htmlContent,
                      docPreview.company ?? activeCompany,
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#FF6B00] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E05800]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t('docs.downloadPdf')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerNativeIframePrint(docPreview.htmlContent)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>{t('docs.printNow')}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadHtmlFile(
                      `${docPreview.filename}.html`,
                      docPreview.htmlContent,
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>HTML</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDocPreview(null)}
                  className="rounded p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
                  aria-label={t('common.close')}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-[#F4F6F9] p-4 overflow-hidden">
              <iframe
                title={docPreview.title}
                srcDoc={docPreview.htmlContent}
                className="h-full w-full rounded border border-[#DDE3EA] bg-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* Authenticated Change Password Modal (Supabase Auth) */}
      {changePwdOpen && authUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/55 p-4">
          <div className="w-full max-w-md rounded-lg border border-[#DDE3EA] bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#DDE3EA] bg-[#0B1F3A] px-5 py-3.5 text-white">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#FF6B00]" />
                <h3 className="font-display text-sm font-bold">
                  {t('auth.changePwdTitle')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setChangePwdOpen(false)}
                className="rounded p-1 text-white/80 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleChangePasswordSubmit} className="p-5 space-y-4">
              {pwdError && (
                <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]">
                  {pwdError}
                </div>
              )}
              {pwdSuccess && (
                <div className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-xs font-medium text-[#065F46] flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{t('auth.pwdChanged')}</span>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  {t('auth.currentPwd')}
                </label>
                <input
                  dir="ltr"
                  type="password"
                  required
                  value={pwdCurrent}
                  onChange={(e) => setPwdCurrent(e.target.value)}
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  {t('auth.newPwd')}
                </label>
                <input
                  dir="ltr"
                  type="password"
                  required
                  minLength={8}
                  value={pwdNew}
                  onChange={(e) => setPwdNew(e.target.value)}
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  {t('auth.confirmPwd')}
                </label>
                <input
                  dir="ltr"
                  type="password"
                  required
                  minLength={8}
                  value={pwdConfirm}
                  onChange={(e) => setPwdConfirm(e.target.value)}
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setChangePwdOpen(false)}
                  className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#334155]"
                >
                  {t('common.close')}
                </button>
                <button
                  type="submit"
                  disabled={pwdSubmitting}
                  className="rounded-md bg-[#FF6B00] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E05800] disabled:opacity-60"
                >
                  {pwdSubmitting ? 'Validation…' : t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </CurrencyProvider>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AppContent />
    </I18nProvider>
  );
}
