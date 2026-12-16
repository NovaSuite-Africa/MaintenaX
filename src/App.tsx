/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AlertTriangle,
  Check,
  Download,
  KeyRound,
  Printer,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { NewInterventionModal } from './components/dashboard/NewInterventionModal';
import { LandingPage } from './components/public/LandingPage';
import { LoginPage } from './components/public/LoginPage';
import { PresentationPage } from './components/public/PresentationPage';
import { PricingPage } from './components/public/PricingPage';
import {
  RegisterPage,
  type RegistrationPayload,
} from './components/public/RegisterPage';
import { ClientWorkspace } from './components/saas/ClientWorkspace';
import { CompanyAdminWorkspace } from './components/saas/CompanyAdminWorkspace';
import { OperationsManagerWorkspace } from './components/saas/OperationsManagerWorkspace';
import { RouteBlockedView } from './components/saas/RouteBlockedView';
import { SuperAdminWorkspace } from './components/saas/SuperAdminWorkspace';
import { TechnicianWorkspace } from './components/saas/TechnicianWorkspace';
import {
  formatCurrency,
  isSupportedCurrency,
  type CurrencyCode,
} from './core/currency';
import { CurrencyProvider } from './core/CurrencyContext';
import { I18nProvider, useI18n } from './core/i18n/I18nContext';
import {
  addNotificationRecord,
  dispatchEmailViaResendProxy,
  triggerBrowserPushNotification,
} from './core/notifications';
import {
  BillingInterval,
  buildAuthContextUser,
  CompanyProfileUpdate,
  getDefaultTimezoneForCountry,
  INITIAL_ACCOUNTS,
  INITIAL_COMPANIES,
  INITIAL_SAAS_PAYMENTS,
  INITIAL_SCOPED_CLIENTS,
  INITIAL_SCOPED_CONTRACTS,
  INITIAL_SCOPED_EQUIPMENTS,
  INITIAL_SCOPED_HISTORY,
  INITIAL_SCOPED_INTERVENTIONS,
  INITIAL_SCOPED_INVOICES,
  INITIAL_SCOPED_QUOTATIONS,
  INITIAL_SCOPED_TECHNICIANS,
  PlanCode,
  SAAS_PLANS,
  SaasAccountRecord,
  SaasPaymentRecord,
  SaasPaymentStatus,
  SaasPlanSpec,
  ScopedClient,
  ScopedContract,
  ScopedEquipment,
  ScopedHistory,
  ScopedIntervention,
  ScopedInvoice,
  ScopedQuotation,
  ScopedTechnician,
  TenantCompanyRecord,
  TenantSubscriptionUpdate,
} from './core/saas-store';
import type { ClientEquipmentItem } from './data/clients-data';
import type { EnterpriseIntervention } from './data/enterprise-dashboard-data';
import {
  createWorkflowDefaults,
  WorkflowIntervention,
} from './data/interventions-workflow-data';
import { AuthProvider } from './modules/auth/AuthGuard';
import { ROLE_DEFINITIONS } from './modules/auth/permissions';
import { evaluateRouteAccess } from './modules/auth/route-guard';
import type { RoleCode } from './modules/auth/types';
import {
  buildBrandedEmailHtml,
  DOC_PREVIEW_EVENT,
  downloadHtmlFile,
  downloadPdfFromBrandedHtml,
  triggerNativeIframePrint,
  type DocumentPreviewEventDetail,
} from './utils/document-generator';

const COMPANY_CURRENCIES_STORAGE_KEY = 'maintenax_company_currencies';
const COMPANY_PROFILES_STORAGE_KEY = 'maintenax_company_profiles';
const SAAS_PLANS_STORAGE_KEY = 'maintenax_saas_plans';
const SAAS_PAYMENTS_STORAGE_KEY = 'maintenax_saas_payments';
const ACCOUNT_PASSWORDS_STORAGE_KEY = 'maintenax_account_passwords';
const SESSION_ACCOUNT_STORAGE_KEY = 'maintenax_session_account_id';

function loadStoredAccountPasswords(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(ACCOUNT_PASSWORDS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveAccountPassword(accountId: string, password: string) {
  if (typeof window === 'undefined') return;
  try {
    const map = loadStoredAccountPasswords();
    map[accountId] = password;
    window.localStorage.setItem(
      ACCOUNT_PASSWORDS_STORAGE_KEY,
      JSON.stringify(map),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function loadStoredSessionAccountId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return (
      window.localStorage.getItem(SESSION_ACCOUNT_STORAGE_KEY) ||
      window.sessionStorage.getItem(SESSION_ACCOUNT_STORAGE_KEY) ||
      null
    );
  } catch {
    return null;
  }
}

function loadStoredCompanyCurrencies(): Record<string, CurrencyCode> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(COMPANY_CURRENCIES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const result: Record<string, CurrencyCode> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && isSupportedCurrency(v)) {
        result[k] = v;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function saveCompanyCurrency(companyId: string, currency: CurrencyCode) {
  if (typeof window === 'undefined') return;
  try {
    const current = loadStoredCompanyCurrencies();
    current[companyId] = currency;
    window.localStorage.setItem(
      COMPANY_CURRENCIES_STORAGE_KEY,
      JSON.stringify(current),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function loadStoredCompanyProfiles(): Record<
  string,
  Partial<CompanyProfileUpdate>
> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(COMPANY_PROFILES_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, Partial<CompanyProfileUpdate>>;
  } catch {
    return {};
  }
}

function saveCompanyProfile(companyId: string, profile: CompanyProfileUpdate) {
  if (typeof window === 'undefined') return;
  try {
    const current = loadStoredCompanyProfiles();
    current[companyId] = profile;
    window.localStorage.setItem(
      COMPANY_PROFILES_STORAGE_KEY,
      JSON.stringify(current),
    );
    saveCompanyCurrency(companyId, profile.currency);
  } catch {
    // Ignore storage quota errors
  }
}

function loadStoredSaasPlans(): SaasPlanSpec[] {
  if (typeof window === 'undefined') return SAAS_PLANS;
  try {
    const raw = window.localStorage.getItem(SAAS_PLANS_STORAGE_KEY);
    if (!raw) return SAAS_PLANS;
    const parsed = JSON.parse(raw) as SaasPlanSpec[];
    return Array.isArray(parsed) && parsed.length === SAAS_PLANS.length
      ? parsed
      : SAAS_PLANS;
  } catch {
    return SAAS_PLANS;
  }
}

function loadStoredSaasPayments(): SaasPaymentRecord[] {
  if (typeof window === 'undefined') return INITIAL_SAAS_PAYMENTS;
  try {
    const raw = window.localStorage.getItem(SAAS_PAYMENTS_STORAGE_KEY);
    if (!raw) return INITIAL_SAAS_PAYMENTS;
    const parsed = JSON.parse(raw) as SaasPaymentRecord[];
    return Array.isArray(parsed) ? parsed : INITIAL_SAAS_PAYMENTS;
  } catch {
    return INITIAL_SAAS_PAYMENTS;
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

function AppContent() {
  const { lang } = useI18n();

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

  // Multi-tenant SaaS core state (with persisted per-company profile & currency overrides)
  const [companies, setCompanies] = useState<TenantCompanyRecord[]>(() => {
    const storedCurrencies = loadStoredCompanyCurrencies();
    const storedProfiles = loadStoredCompanyProfiles();
    return INITIAL_COMPANIES.map((comp) => ({
      ...comp,
      ...(storedProfiles[comp.id] ?? {}),
      currency:
        storedProfiles[comp.id]?.currency ??
        storedCurrencies[comp.id] ??
        comp.currency,
    }));
  });
  const [plans, setPlans] = useState<SaasPlanSpec[]>(loadStoredSaasPlans);
  const [payments, setPayments] = useState<SaasPaymentRecord[]>(
    loadStoredSaasPayments,
  );
  const [accounts, setAccounts] = useState<SaasAccountRecord[]>(() => {
    const overrides = loadStoredAccountPasswords();
    return INITIAL_ACCOUNTS.map((acc) => ({
      ...acc,
      passwordHint: overrides[acc.id] ?? acc.passwordHint,
    }));
  });
  const [activeAccountId, setActiveAccountId] = useState<string | null>(
    loadStoredSessionAccountId,
  );
  const [docPreview, setDocPreview] =
    useState<DocumentPreviewEventDetail | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [changePwdOpen, setChangePwdOpen] = useState(false);
  const [pwdCurrent, setPwdCurrent] = useState('');
  const [pwdNew, setPwdNew] = useState('');
  const [pwdConfirm, setPwdConfirm] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState(false);

  // Tenant-scoped operational datasets
  const [clients, setClients] = useState<ScopedClient[]>(
    INITIAL_SCOPED_CLIENTS,
  );
  const [equipments, setEquipments] = useState<ScopedEquipment[]>(
    INITIAL_SCOPED_EQUIPMENTS,
  );
  const [history, setHistory] = useState<ScopedHistory[]>(
    INITIAL_SCOPED_HISTORY,
  );
  const [invoices, setInvoices] = useState<ScopedInvoice[]>(
    INITIAL_SCOPED_INVOICES,
  );
  const [quotations, setQuotations] = useState<ScopedQuotation[]>(
    INITIAL_SCOPED_QUOTATIONS,
  );
  const [contracts, setContracts] = useState<ScopedContract[]>(
    INITIAL_SCOPED_CONTRACTS,
  );
  const [technicians, setTechnicians] = useState<ScopedTechnician[]>(
    INITIAL_SCOPED_TECHNICIANS,
  );
  const [interventions, setInterventions] = useState<ScopedIntervention[]>(
    INITIAL_SCOPED_INTERVENTIONS,
  );

  const [newInterventionModalOpen, setNewInterventionModalOpen] =
    useState(false);

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === activeAccountId) ?? null,
    [accounts, activeAccountId],
  );

  const authUser = useMemo(
    () =>
      activeAccount ? buildAuthContextUser(activeAccount, companies) : null,
    [activeAccount, companies],
  );

  const activeCompany = useMemo(
    () =>
      activeAccount
        ? companies.find((c) => c.id === activeAccount.companyId) ??
          companies[0]
        : companies[0],
    [activeAccount, companies],
  );

  const currentPath = normalizePath(fullUrl);
  const registerQuery = parseQueryParams(fullUrl);

  const activeHomePath = authUser
    ? ROLE_DEFINITIONS[authUser.roleCode].defaultHomePath(authUser.company.slug)
    : null;

  const handleChangeCompanyCurrency = useCallback(
    (companyId: string, currency: CurrencyCode) => {
      saveCompanyCurrency(companyId, currency);
      setCompanies((prev) =>
        prev.map((c) => (c.id === companyId ? { ...c, currency } : c)),
      );
    },
    [],
  );

  const handleUpdateCompanyProfile = useCallback(
    (companyId: string, update: CompanyProfileUpdate) => {
      saveCompanyProfile(companyId, update);
      setCompanies((prev) =>
        prev.map((c) => (c.id === companyId ? { ...c, ...update } : c)),
      );
    },
    [],
  );

  const { t } = useI18n();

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

  // Auth actions
  const handleLoginAccount = (
    account: SaasAccountRecord,
    rememberMe = true,
  ) => {
    setActiveAccountId(account.id);
    if (typeof window !== 'undefined') {
      try {
        if (rememberMe) {
          window.localStorage.setItem(SESSION_ACCOUNT_STORAGE_KEY, account.id);
          window.sessionStorage.removeItem(SESSION_ACCOUNT_STORAGE_KEY);
        } else {
          window.sessionStorage.setItem(
            SESSION_ACCOUNT_STORAGE_KEY,
            account.id,
          );
          window.localStorage.removeItem(SESSION_ACCOUNT_STORAGE_KEY);
        }
      } catch {
        // Ignore storage errors
      }
    }
    const comp = companies.find((c) => c.id === account.companyId);
    const home = ROLE_DEFINITIONS[account.roleCode].defaultHomePath(
      comp?.slug ?? '',
    );
    navigate(home);
  };

  const handleSignOut = () => {
    setActiveAccountId(null);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(SESSION_ACCOUNT_STORAGE_KEY);
        window.sessionStorage.removeItem(SESSION_ACCOUNT_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    navigate('/login');
  };

  const handleResetPassword = (email: string, newPassword: string) => {
    const target = accounts.find(
      (a) => a.email.toLowerCase() === email.trim().toLowerCase(),
    );
    if (!target) return;
    saveAccountPassword(target.id, newPassword);
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === target.id ? { ...a, passwordHint: newPassword } : a,
      ),
    );
  };

  const handleChangePasswordSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activeAccount) return;
    setPwdError(null);
    if (pwdCurrent !== activeAccount.passwordHint) {
      setPwdError(t('auth.errCurrentPwd'));
      return;
    }
    if (pwdNew.length < 8) {
      setPwdError(t('login.resetErrPolicy'));
      return;
    }
    if (pwdNew !== pwdConfirm) {
      setPwdError(t('login.resetErrMismatch'));
      return;
    }
    saveAccountPassword(activeAccount.id, pwdNew);
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === activeAccount.id ? { ...a, passwordHint: pwdNew } : a,
      ),
    );
    setPwdSuccess(true);
    setPwdCurrent('');
    setPwdNew('');
    setPwdConfirm('');
  };

  // Registration Flow: Creates new isolated tenant company + 14-day trial + Company Admin + seed client/tech
  const handleRegisterTenant = (payload: RegistrationPayload) => {
    const planSpec =
      plans.find((p) => p.code === payload.planCode) ?? plans[1];
    const monthlyPrice =
      payload.billingInterval === 'annual'
        ? planSpec.annualMonthlyPriceXof
        : planSpec.monthlyPriceXof;

    const newCompanyId = `comp-${Date.now()}`;
    const newProfile: CompanyProfileUpdate = {
      name: payload.companyName,
      logoUrl: payload.logoUrl,
      address: payload.address,
      phone: payload.phone,
      email: payload.companyEmail,
      website: payload.website,
      country: payload.country,
      city: payload.city,
      taxNumber: `${payload.country.slice(0, 2).toUpperCase()}-NIF-${Math.floor(100000 + Math.random() * 899999)}`,
      rccm: `${payload.country.slice(0, 2).toUpperCase()}-${payload.city.slice(0, 3).toUpperCase()}-2026-B-${Math.floor(1000 + Math.random() * 8999)}`,
      language: payload.language,
      currency: payload.currency,
      timezone: payload.timezone,
      mobileMoney: {
        orangeMoneyNumber: payload.phone || '+224 600 00 00 00',
        mtnMoMoNumber: payload.phone || '+224 620 00 00 00',
        waveMerchantId: `WAVE-${payload.slug.toUpperCase()}`,
        bankTransferDetails: 'Banque Principale · Compte Entreprise B2B',
      },
    };
    saveCompanyProfile(newCompanyId, newProfile);

    const newCompany: TenantCompanyRecord = {
      id: newCompanyId,
      slug: payload.slug,
      ...newProfile,
      status: 'active',
      createdAt: '15 déc. 2026',
      subscription: {
        id: `sub-${Date.now()}`,
        companyId: newCompanyId,
        planCode: payload.planCode,
        status: 'trialing',
        billingInterval: payload.billingInterval,
        trialDaysRemaining: 14,
        trialEndsAt: '29 déc. 2026',
        nextBillingDate: '29 déc. 2026',
        seatLimit: planSpec.seatLimit,
        equipmentLimit: planSpec.equipmentLimit,
        monthlyPriceXof: monthlyPrice,
      },
    };

    const adminId = `usr-${Date.now()}`;
    const newAdmin: SaasAccountRecord = {
      id: adminId,
      email: payload.adminEmail,
      passwordHint: payload.password,
      fullName: payload.adminName,
      jobTitle: payload.adminTitle,
      companyId: newCompanyId,
      roleCode: 'company_admin',
      roleName: 'Company Admin',
      clientId: null,
      technicianId: null,
      isActive: true,
    };

    const techId = `tech-${Date.now()}`;
    const seedTech: ScopedTechnician = {
      id: techId,
      companyId: newCompanyId,
      fullName: 'Équipe Terrain Initiale',
      specialty: 'Maintenance Multitechnique',
      zone: payload.city,
      status: 'Disponible',
      activeInterventions: 0,
      completedThisMonth: 0,
      utilizationPct: 0,
      slaRatePct: 100,
      currentAssignment: `Prêt à opérer · ${payload.city}`,
    };

    setCompanies((prev) => [newCompany, ...prev]);
    setAccounts((prev) => [newAdmin, ...prev]);
    setTechnicians((prev) => [seedTech, ...prev]);
    setActiveAccountId(adminId);
    navigate(`/app/${payload.slug}/admin`);
  };

  // Super Admin actions
  const handleToggleCompanyStatus = (companyId: string) => {
    setCompanies((prev) =>
      prev.map((c) => {
        if (c.id !== companyId) return c;
        const nextStatus = c.status === 'suspended' ? 'active' : 'suspended';
        return {
          ...c,
          status: nextStatus,
          subscription: {
            ...c.subscription,
            status:
              nextStatus === 'suspended'
                ? 'suspended'
                : c.subscription.trialDaysRemaining > 0
                  ? 'trialing'
                  : 'active',
          },
        };
      }),
    );
  };

  const handleExtendTrial = (companyId: string, extraDays: number) => {
    setCompanies((prev) =>
      prev.map((c) =>
        c.id === companyId
          ? {
              ...c,
              subscription: {
                ...c.subscription,
                status: 'trialing',
                trialDaysRemaining:
                  c.subscription.trialDaysRemaining + extraDays,
                trialEndsAt: 'Prolongé (+14j)',
              },
            }
          : c,
      ),
    );
  };

  const handleChangeCompanyPlan = (companyId: string, planCode: PlanCode) => {
    const spec = plans.find((p) => p.code === planCode) ?? plans[1];
    setCompanies((prev) =>
      prev.map((c) => {
        if (c.id !== companyId) return c;
        const price =
          c.subscription.billingInterval === 'annual'
            ? spec.annualMonthlyPriceXof
            : spec.monthlyPriceXof;
        return {
          ...c,
          subscription: {
            ...c.subscription,
            planCode,
            seatLimit: spec.seatLimit,
            equipmentLimit: spec.equipmentLimit,
            monthlyPriceXof: price,
          },
        };
      }),
    );
  };

  const handleUpdateSaasPlan = (
    planCode: PlanCode,
    updates: Partial<SaasPlanSpec>,
  ) => {
    setPlans((prev) => {
      const next = prev.map((p) =>
        p.code === planCode ? { ...p, ...updates } : p,
      );
      try {
        window.localStorage.setItem(
          SAAS_PLANS_STORAGE_KEY,
          JSON.stringify(next),
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleUpdateTenantSubscription = (
    companyId: string,
    update: TenantSubscriptionUpdate,
  ) => {
    setCompanies((prev) =>
      prev.map((c) =>
        c.id === companyId
          ? {
              ...c,
              status: update.status === 'suspended' ? 'suspended' : 'active',
              subscription: {
                ...c.subscription,
                ...update,
              },
            }
          : c,
      ),
    );
  };

  const handleRecordSaasPayment = (
    payment: Omit<SaasPaymentRecord, 'id' | 'reference'>,
  ) => {
    const record: SaasPaymentRecord = {
      ...payment,
      id: `pay-saas-${Date.now()}`,
      reference: `NS-PAY-2026-${Math.floor(1000 + Math.random() * 8999)}`,
    };
    setPayments((prev) => {
      const next = [record, ...prev];
      try {
        window.localStorage.setItem(
          SAAS_PAYMENTS_STORAGE_KEY,
          JSON.stringify(next),
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    if (record.status === 'Payé') {
      setCompanies((prev) =>
        prev.map((c) =>
          c.id === record.companyId
            ? {
                ...c,
                status: 'active',
                subscription: {
                  ...c.subscription,
                  status: 'active',
                  trialDaysRemaining: 0,
                  trialEndsAt: '—',
                },
              }
            : c,
        ),
      );
    }
  };

  const handleUpdateSaasPaymentStatus = (
    paymentId: string,
    status: SaasPaymentStatus,
  ) => {
    let targetCompanyId: string | null = null;
    setPayments((prev) => {
      const next = prev.map((p) => {
        if (p.id !== paymentId) return p;
        targetCompanyId = p.companyId;
        return { ...p, status };
      });
      try {
        window.localStorage.setItem(
          SAAS_PAYMENTS_STORAGE_KEY,
          JSON.stringify(next),
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    if (status === 'Payé' && targetCompanyId) {
      setCompanies((prev) =>
        prev.map((c) =>
          c.id === targetCompanyId
            ? {
                ...c,
                status: 'active',
                subscription: {
                  ...c.subscription,
                  status: 'active',
                  trialDaysRemaining: 0,
                  trialEndsAt: '—',
                },
              }
            : c,
        ),
      );
    }
  };

  const handleCreateCompanyQuick = (
    name: string,
    slug: string,
    country: string,
    planCode: PlanCode,
    currency: CurrencyCode,
  ) => {
    const spec = plans.find((p) => p.code === planCode) ?? plans[1];
    const companyId = `comp-${Date.now()}`;
    const city =
      country === 'Cameroun'
        ? 'Douala'
        : country === 'Guinée'
          ? 'Conakry'
          : 'Dakar';
    saveCompanyCurrency(companyId, currency);
    const newComp: TenantCompanyRecord = {
      id: companyId,
      slug,
      name,
      logoUrl: null,
      address: `${city}, ${country}`,
      phone: '',
      email: `admin@${slug}.africa`,
      website: '',
      country,
      city,
      taxNumber: `${country.slice(0, 2).toUpperCase()}-NIF-${Math.floor(100000 + Math.random() * 899999)}`,
      rccm: `${country.slice(0, 2).toUpperCase()}-${city.slice(0, 3).toUpperCase()}-2026-B-${Math.floor(1000 + Math.random() * 8999)}`,
      language: lang,
      currency,
      timezone: getDefaultTimezoneForCountry(country),
      mobileMoney: {
        orangeMoneyNumber: '+221 77 000 00 00',
        mtnMoMoNumber: '+221 76 000 00 00',
        waveMerchantId: `WAVE-${slug.toUpperCase()}`,
        bankTransferDetails: 'Banque Principale · Compte Entreprise B2B',
      },
      status: 'active',
      createdAt: '15 déc. 2026',
      subscription: {
        id: `sub-${Date.now()}`,
        companyId,
        planCode,
        status: 'trialing',
        billingInterval: 'monthly',
        trialDaysRemaining: 14,
        trialEndsAt: '29 déc. 2026',
        nextBillingDate: '29 déc. 2026',
        seatLimit: spec.seatLimit,
        equipmentLimit: spec.equipmentLimit,
        monthlyPriceXof: spec.monthlyPriceXof,
      },
    };
    const adminAcc: SaasAccountRecord = {
      id: `usr-${Date.now()}`,
      email: `admin@${slug}.africa`,
      passwordHint: 'Demo2026!',
      fullName: `Admin ${name}`,
      jobTitle: 'Company Admin',
      companyId,
      roleCode: 'company_admin',
      roleName: 'Company Admin',
      clientId: null,
      technicianId: null,
      isActive: true,
    };
    setCompanies((prev) => [newComp, ...prev]);
    setAccounts((prev) => [adminAcc, ...prev]);
  };

  // Company Admin subscription & RBAC team actions
  const handleUpdateCompanySubscription = (
    companyId: string,
    planCode: PlanCode,
    interval: BillingInterval,
    activatePaidNow: boolean,
  ) => {
    const spec = plans.find((p) => p.code === planCode) ?? plans[1];
    const price =
      interval === 'annual' ? spec.annualMonthlyPriceXof : spec.monthlyPriceXof;
    setCompanies((prev) =>
      prev.map((c) =>
        c.id === companyId
          ? {
              ...c,
              subscription: {
                ...c.subscription,
                planCode,
                billingInterval: interval,
                seatLimit: spec.seatLimit,
                equipmentLimit: spec.equipmentLimit,
                monthlyPriceXof: price,
                status: activatePaidNow ? 'active' : c.subscription.status,
                trialDaysRemaining: activatePaidNow
                  ? 0
                  : c.subscription.trialDaysRemaining,
                trialEndsAt: activatePaidNow ? '—' : c.subscription.trialEndsAt,
                nextBillingDate: activatePaidNow
                  ? '15 janv. 2027'
                  : c.subscription.nextBillingDate,
              },
            }
          : c,
      ),
    );
  };

  const handleUpdateMemberRole = (accountId: string, roleCode: RoleCode) => {
    const labelMap: Record<RoleCode, string> = {
      super_admin: 'NovaSuite Super Admin',
      company_admin: 'Company Admin',
      technical_manager: 'Operations Manager',
      technician: 'Technician',
      client: 'Client',
    };
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === accountId
          ? { ...a, roleCode, roleName: labelMap[roleCode] }
          : a,
      ),
    );
  };

  const handleToggleMemberActive = (accountId: string) => {
    setAccounts((prev) =>
      prev.map((a) => (a.id === accountId ? { ...a, isActive: !a.isActive } : a)),
    );
  };

  const handleInviteMember = (
    fullName: string,
    email: string,
    jobTitle: string,
    roleCode: RoleCode,
  ) => {
    if (!activeAccount) return;
    const labelMap: Record<RoleCode, string> = {
      super_admin: 'NovaSuite Super Admin',
      company_admin: 'Company Admin',
      technical_manager: 'Operations Manager',
      technician: 'Technician',
      client: 'Client',
    };
    const newTechId =
      roleCode === 'technician' ? `tech-${Date.now()}` : null;

    if (newTechId) {
      setTechnicians((prev) => [
        {
          id: newTechId,
          companyId: activeAccount.companyId,
          fullName,
          specialty: jobTitle,
          zone: activeCompany.city,
          status: 'Disponible',
          activeInterventions: 0,
          completedThisMonth: 0,
          utilizationPct: 0,
          slaRatePct: 100,
          currentAssignment: 'Poste prêt',
        },
        ...prev,
      ]);
    }

    setAccounts((prev) => [
      {
        id: `usr-${Date.now()}`,
        email,
        passwordHint: 'MaintenaX2026!',
        fullName,
        jobTitle,
        companyId: activeAccount.companyId,
        roleCode,
        roleName: labelMap[roleCode],
        clientId:
          roleCode === 'client'
            ? clients.find((c) => c.companyId === activeAccount.companyId)?.id ??
              null
            : null,
        technicianId: newTechId,
        isActive: true,
      },
      ...prev,
    ]);
  };

  // Tenant-scoped operational datasets
  const scopedClients = useMemo(
    () => clients.filter((c) => c.companyId === activeCompany.id),
    [clients, activeCompany.id],
  );
  const scopedEquipments = useMemo(
    () => equipments.filter((e) => e.companyId === activeCompany.id),
    [equipments, activeCompany.id],
  );
  const scopedHistory = useMemo(
    () => history.filter((h) => h.companyId === activeCompany.id),
    [history, activeCompany.id],
  );
  const scopedInvoices = useMemo(
    () => invoices.filter((i) => i.companyId === activeCompany.id),
    [invoices, activeCompany.id],
  );
  const scopedQuotations = useMemo(
    () => quotations.filter((q) => q.companyId === activeCompany.id),
    [quotations, activeCompany.id],
  );
  const scopedContracts = useMemo(
    () => contracts.filter((c) => c.companyId === activeCompany.id),
    [contracts, activeCompany.id],
  );
  const scopedTechnicians = useMemo(
    () => technicians.filter((t) => t.companyId === activeCompany.id),
    [technicians, activeCompany.id],
  );
  const scopedInterventions = useMemo(
    () => interventions.filter((w) => w.companyId === activeCompany.id),
    [interventions, activeCompany.id],
  );
  const scopedAccounts = useMemo(
    () => accounts.filter((a) => a.companyId === activeCompany.id),
    [accounts, activeCompany.id],
  );

  const handleCreateClient = (newClient: Omit<ScopedClient, 'companyId'>) => {
    setClients((prev) => [
      { ...newClient, companyId: activeCompany.id },
      ...prev,
    ]);
  };

  const handleUpdateClientNotes = (clientId: string, notes: string) => {
    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId && c.companyId === activeCompany.id
          ? { ...c, accountNotes: notes }
          : c,
      ),
    );
  };

  const handleAddEquipment = (eq: Omit<ScopedEquipment, 'companyId'>) => {
    setEquipments((prev) => [{ ...eq, companyId: activeCompany.id }, ...prev]);
    setHistory((prev) => [
      {
        id: `hist-${Date.now()}`,
        companyId: activeCompany.id,
        clientId: eq.clientId,
        reference: eq.assetTag,
        date: '15 déc. 2026',
        category: 'Intervention',
        summary: eq.name,
        actor: activeAccount?.fullName ?? 'Admin',
        outcome: eq.status,
      },
      ...prev,
    ]);
  };

  const handleRenewContract = (id: string) => {
    setContracts((prev) =>
      prev.map((c) =>
        c.id === id && c.companyId === activeCompany.id
          ? {
              ...c,
              status: 'Actif',
              renewalDate: '31 déc. 2027',
              daysUntilRenewal: 365,
            }
          : c,
      ),
    );
  };

  const handleCreateQuotation = (quotation: ScopedQuotation) => {
    setQuotations((prev) => [quotation, ...prev]);
  };

  const handleMarkInvoicePaid = (invoiceId: string) => {
    const target = invoices.find(
      (inv) => inv.id === invoiceId && inv.companyId === activeCompany.id,
    );
    if (!target || target.status === 'Payée') return;

    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoiceId ? { ...inv, status: 'Payée' } : inv,
      ),
    );
    setClients((prev) =>
      prev.map((c) =>
        c.id === target.clientId
          ? {
              ...c,
              openBalanceXof: Math.max(0, c.openBalanceXof - target.totalXof),
            }
          : c,
      ),
    );
    setHistory((prev) => [
      {
        id: `hist-${Date.now()}`,
        companyId: activeCompany.id,
        clientId: target.clientId,
        reference: target.invoiceNumber,
        date: '15 déc. 2026',
        category: 'Facturation',
        summary: target.invoiceNumber,
        actor: activeAccount?.fullName ?? 'Billing',
        outcome: formatCurrency(target.totalXof, activeCompany.currency, lang),
      },
      ...prev,
    ]);
  };

  const handleUpdateInterventionStatus = (
    id: string,
    nextStatus: EnterpriseIntervention['status'],
  ) => {
    setInterventions((prev) =>
      prev.map((item) =>
        item.id === id && item.companyId === activeCompany.id
          ? {
              ...item,
              status: nextStatus,
              stage:
                nextStatus === 'Clôturée'
                  ? 'facturation'
                  : nextStatus === 'En cours'
                    ? 'intervention'
                    : item.stage,
              slaDeadline:
                nextStatus === 'Clôturée'
                  ? 'Clôturé à l’heure'
                  : item.slaDeadline,
            }
          : item,
      ),
    );
  };

  const handleAssignTechnician = (id: string, technicianId: string) => {
    const tech = scopedTechnicians.find((t) => t.id === technicianId);
    setInterventions((prev) =>
      prev.map((item) =>
        item.id === id && item.companyId === activeCompany.id
          ? {
              ...item,
              technicianId: tech ? tech.id : null,
              technicianName: tech ? tech.fullName : 'Non affecté',
              stage:
                item.stage === 'nouvelle' && tech ? 'assignation' : item.stage,
              status:
                item.status === 'Ouverte' && tech ? 'Planifiée' : item.status,
            }
          : item,
      ),
    );
  };

  const handleScheduleIntervention = (
    interventionId: string,
    technicianId: string | null,
    scheduledDate: string,
    scheduledHour: number,
    durationHours: number,
  ) => {
    const tech = technicianId
      ? scopedTechnicians.find((tItem) => tItem.id === technicianId) ?? null
      : null;
    const dayLabel =
      scheduledDate === '2026-12-16'
        ? 'Aujourd’hui'
        : scheduledDate === '2026-12-17'
          ? 'Demain'
          : scheduledDate;
    const formattedSlot = tech
      ? `${dayLabel} ${String(scheduledHour).padStart(2, '0')}:00`
      : 'À dispatcher';
    const nowTime = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });

    setInterventions((prev) =>
      prev.map((item) => {
        if (item.id !== interventionId || item.companyId !== activeCompany.id) {
          return item;
        }
        return {
          ...item,
          technicianId: tech ? tech.id : null,
          technicianName: tech ? tech.fullName : 'Non affecté',
          scheduledDate,
          scheduledHour,
          estimatedDurationHours: durationHours,
          scheduledSlot: formattedSlot,
          stage:
            item.stage === 'nouvelle' && tech
              ? 'assignation'
              : !tech
                ? 'nouvelle'
                : item.stage,
          status:
            item.status === 'Clôturée'
              ? 'Clôturée'
              : tech
                ? 'Planifiée'
                : 'Ouverte',
          auditTrail: [
            ...item.auditTrail,
            {
              stage: tech ? 'assignation' : 'nouvelle',
              timestamp: `Aujourd’hui · ${nowTime}`,
              actor: activeAccount?.fullName ?? 'Dispatch',
              note: tech
                ? `${tech.fullName} · ${formattedSlot} (${durationHours}h)`
                : 'Remis en file d’attente dispatch',
            },
          ],
        };
      }),
    );

    if (tech) {
      setTechnicians((prev) =>
        prev.map((tItem) =>
          tItem.id === tech.id
            ? {
                ...tItem,
                currentAssignment: `${formattedSlot} (${durationHours}h)`,
                status:
                  tItem.status === 'Disponible' ? 'En intervention' : tItem.status,
              }
            : tItem,
        ),
      );

      if (activeCompany.notificationSettings?.notifyOnAssignment !== false) {
        addNotificationRecord({
          companyId: activeCompany.id,
          channel: 'in_app',
          recipientRole: 'technician',
          recipientLabel: tech.fullName,
          title: `Mission planifiée · ${formattedSlot}`,
          message: `Intervention affectée à ${tech.fullName} (${durationHours}h)`,
          deliveryStatus: 'sent',
        });
        if (activeCompany.notificationSettings?.pushEnabled !== false) {
          triggerBrowserPushNotification(
            `${activeCompany.name} · Dispatch`,
            `${tech.fullName} planifié (${formattedSlot})`,
          );
        }
      }
    }
  };

  const handleUpdateEquipment = (
    equipmentId: string,
    updates: Partial<
      Pick<
        ClientEquipmentItem,
        'status' | 'meterReading' | 'nextPreventiveDate' | 'location'
      >
    >,
  ) => {
    const targetEq = equipments.find(
      (eq) => eq.id === equipmentId && eq.companyId === activeCompany.id,
    );
    setEquipments((prev) =>
      prev.map((eq) =>
        eq.id === equipmentId && eq.companyId === activeCompany.id
          ? {
              ...eq,
              ...updates,
              lastServiceDate: '16 déc. 2026',
            }
          : eq,
      ),
    );
    if (targetEq && (updates.status || updates.nextPreventiveDate)) {
      setHistory((prev) => [
        {
          id: `hist-${Date.now()}`,
          companyId: activeCompany.id,
          clientId: targetEq.clientId,
          equipmentTag: targetEq.assetTag,
          reference: targetEq.assetTag,
          date: '16 déc. 2026',
          category: 'Préventif',
          summary: `${targetEq.name}${updates.nextPreventiveDate ? ` · Prév. ${updates.nextPreventiveDate}` : ''}`,
          actor: activeAccount?.fullName ?? 'Operations',
          outcome: updates.status ?? targetEq.status,
        },
        ...prev,
      ]);
    }
  };

  const handleUpdateWorkflowIntervention = (
    id: string,
    updater: (prev: WorkflowIntervention) => WorkflowIntervention,
  ) => {
    let completedUpdate: WorkflowIntervention | null = null;
    setInterventions((prev) =>
      prev.map((item) => {
        if (item.id !== id || item.companyId !== activeCompany.id) return item;
        const updated = updater(item);
        const becameClosed =
          (updated.status === 'Clôturée' || updated.stage === 'facturation') &&
          item.status !== 'Clôturée';
        if (becameClosed) {
          completedUpdate = updated;
        }
        return { ...updated, companyId: item.companyId };
      }),
    );

    if (completedUpdate) {
      const doneWo: WorkflowIntervention = completedUpdate;
      const mappedEqStatus: ClientEquipmentItem['status'] =
        doneWo.equipmentFinalState === 'À l’arrêt'
          ? 'Hors service'
          : doneWo.equipmentFinalState === 'Sous surveillance'
            ? 'En maintenance'
            : 'Opérationnel';

      setEquipments((prev) =>
        prev.map((eq) =>
          eq.companyId === activeCompany.id &&
          eq.assetTag.toLowerCase() === doneWo.assetTag.toLowerCase()
            ? {
                ...eq,
                status: mappedEqStatus,
                lastServiceDate: '16 déc. 2026',
              }
            : eq,
        ),
      );

      const matchedClient = scopedClients.find(
        (c) => c.name.toLowerCase() === doneWo.clientName.toLowerCase(),
      );
      setHistory((prev) => {
        const alreadyLogged = prev.some(
          (h) =>
            h.companyId === activeCompany.id &&
            h.reference === doneWo.reference,
        );
        if (alreadyLogged) return prev;
        return [
          {
            id: `hist-${Date.now()}`,
            companyId: activeCompany.id,
            clientId: matchedClient?.id ?? scopedClients[0]?.id ?? 'cli-1',
            equipmentTag: doneWo.assetTag,
            reference: doneWo.reference,
            date: '16 déc. 2026',
            category: 'Intervention',
            summary: `${doneWo.title}${doneWo.actionsTaken ? ` — ${doneWo.actionsTaken}` : ''}`,
            actor: doneWo.technicianName,
            outcome: `${doneWo.equipmentFinalState}${doneWo.signatureHash ? ` · Signé (${doneWo.signatureHash})` : ''}`,
          },
          ...prev,
        ];
      });

      if (activeCompany.notificationSettings?.notifyOnCompletion !== false) {
        addNotificationRecord({
          companyId: activeCompany.id,
          channel: 'in_app',
          recipientRole: 'client',
          recipientLabel: doneWo.clientName,
          title: `Intervention clôturée · ${doneWo.reference}`,
          message: `${doneWo.equipmentName} · ${doneWo.equipmentFinalState}`,
          deliveryStatus: 'sent',
          relatedRef: doneWo.reference,
        });
      }
    }
  };

  const handleEmitWorkflowInvoice = (
    intervention: WorkflowIntervention,
    invoiceNumber: string,
    subtotalXof: number,
    taxXof: number,
    totalXof: number,
  ) => {
    const matchedClient = scopedClients.find(
      (c) => c.name.toLowerCase() === intervention.clientName.toLowerCase(),
    );
    if (!matchedClient) return;

    setInvoices((prev) => [
      {
        id: `inv-${Date.now()}`,
        companyId: activeCompany.id,
        clientId: matchedClient.id,
        invoiceNumber,
        contractRef: intervention.reference,
        issuedAt: '15 déc. 2026',
        dueAt: '14 janv. 2027',
        subtotalXof,
        taxXof,
        totalXof,
        status: 'Émise',
      },
      ...prev,
    ]);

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
  };

  const handleCreateIntervention = (item: EnterpriseIntervention) => {
    const workflowItem = createWorkflowDefaults(item, {
      stage: item.technicianId ? 'assignation' : 'nouvelle',
    });
    setInterventions((prev) => [
      { ...workflowItem, companyId: activeCompany.id },
      ...prev,
    ]);
  };

  const handleUpdateEquipmentMeter = (
    equipmentId: string,
    newMeter: string,
  ) => {
    setEquipments((prev) =>
      prev.map((eq) =>
        eq.id === equipmentId && eq.companyId === activeCompany.id
          ? { ...eq, meterReading: newMeter, lastServiceDate: '15 déc. 2026' }
          : eq,
      ),
    );
  };

  const handleClientRequestIntervention = (
    eq: ScopedEquipment,
    title: string,
    priority: 'Normale' | 'Haute' | 'Urgente',
  ) => {
    const clientRec = scopedClients.find(
      (c) => c.id === activeAccount?.clientId,
    );
    const refNum = Math.floor(500 + Math.random() * 400);
    const baseItem = createWorkflowDefaults(
      {
        id: `int-${Date.now()}`,
        reference: `INT-DEM-${refNum}`,
        title,
        clientName: clientRec?.name ?? activeAccount?.fullName ?? 'Client B2B',
        siteCity: clientRec?.city ?? activeCompany.city,
        equipmentName: eq.name,
        assetTag: eq.assetTag,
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
    setInterventions((prev) => [
      { ...baseItem, companyId: activeCompany.id },
      ...prev,
    ]);
  };

  const isAuthenticatedWorkspace =
    Boolean(authUser) &&
    currentPath !== '/' &&
    currentPath !== '' &&
    currentPath !== '/pricing' &&
    currentPath !== '/presentation' &&
    currentPath !== '/register' &&
    currentPath !== '/login';

  const renderCurrentView = () => {
    // Public Pages Routing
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
      return (
        <RegisterPage
          existingCompanies={companies}
          plans={plans}
          initialPlan={registerQuery.plan}
          initialInterval={registerQuery.interval}
          onNavigate={navigate}
          onRegisterTenant={handleRegisterTenant}
        />
      );
    }

    if (currentPath === '/login') {
      return (
        <LoginPage
          accounts={accounts}
          companies={companies}
          onNavigate={navigate}
          onLoginAccount={handleLoginAccount}
          onResetPassword={handleResetPassword}
        />
      );
    }

    // Protected Multi-Tenant Routes Evaluation (/platform/* and /app/:tenantSlug/*)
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

    // Strict Role-Based Workspace Rendering (never shared dashboard)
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
          clients={scopedClients}
          equipments={scopedEquipments}
          history={scopedHistory}
          contracts={scopedContracts}
          invoices={scopedInvoices}
          quotations={scopedQuotations}
          interventions={scopedInterventions}
          onNavigate={navigate}
          onSignOut={handleSignOut}
          onCreateClient={handleCreateClient}
          onUpdateClientNotes={handleUpdateClientNotes}
          onAddEquipment={handleAddEquipment}
          onRenewContract={handleRenewContract}
          onMarkInvoicePaid={handleMarkInvoicePaid}
          onCreateQuotation={handleCreateQuotation}
          onChangeCompanyCurrency={handleChangeCompanyCurrency}
          onUpdateCompanyProfile={handleUpdateCompanyProfile}
          onUpdateCompanySubscription={handleUpdateCompanySubscription}
          onUpdateMemberRole={handleUpdateMemberRole}
          onToggleMemberActive={handleToggleMemberActive}
          onInviteMember={handleInviteMember}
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
            onRenewContract={handleRenewContract}
          />
          <NewInterventionModal
            open={newInterventionModalOpen}
            technicians={scopedTechnicians}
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
          technicianId={activeAccount?.technicianId ?? null}
          company={activeCompany}
          interventions={scopedInterventions}
          equipments={scopedEquipments}
          onNavigate={navigate}
          onSignOut={handleSignOut}
          onUpdateWorkflowIntervention={handleUpdateWorkflowIntervention}
          onUpdateEquipmentMeter={handleUpdateEquipmentMeter}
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
          onPayInvoice={handleMarkInvoicePaid}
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

      {/* Authenticated Change Password Modal */}
      {changePwdOpen && activeAccount && (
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
                  className="rounded-md bg-[#FF6B00] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E05800]"
                >
                  {t('common.save')}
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
