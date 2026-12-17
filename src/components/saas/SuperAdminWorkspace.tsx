import {
  Building2,
  Check,
  CreditCard,
  Edit3,
  Plus,
  Receipt,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { SUPPORTED_CURRENCIES, type CurrencyCode } from '../../core/currency';
import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';
import {
  LANGUAGE_OPTIONS,
  type SupportedLanguage,
} from '../../core/i18n/types';
import {
  BillingInterval,
  CompanyProfileUpdate,
  PlanCode,
  SaasAccountRecord,
  SaasPaymentMethod,
  SaasPaymentRecord,
  SaasPaymentStatus,
  SaasPlanSpec,
  SubscriptionStatus,
  TenantCompanyRecord,
  TenantSubscriptionUpdate,
  TIMEZONE_OPTIONS,
} from '../../core/saas-store';
import { ROLE_DEFINITIONS } from '../../modules/auth/permissions';
import type { AuthContextUser, RoleCode } from '../../modules/auth/types';
import { CurrencySwitcher } from '../brand/CurrencySwitcher';
import { CompanySettingsView } from './CompanySettingsView';
import { WorkspaceNavItem, WorkspaceShell } from './WorkspaceShell';

interface SuperAdminWorkspaceProps {
  currentPath: string;
  user: AuthContextUser;
  platformCompany: TenantCompanyRecord;
  companies: TenantCompanyRecord[];
  accounts: SaasAccountRecord[];
  plans: SaasPlanSpec[];
  payments: SaasPaymentRecord[];
  onNavigate: (path: string) => void;
  onSignOut: () => void;
  onToggleCompanyStatus: (companyId: string) => void;
  onExtendTrial: (companyId: string, extraDays: number) => void;
  onChangeCompanyPlan: (companyId: string, planCode: PlanCode) => void;
  onChangeCompanyCurrency: (companyId: string, currency: CurrencyCode) => void;
  onCreateCompanyQuick: (
    name: string,
    slug: string,
    country: string,
    planCode: PlanCode,
    currency: CurrencyCode,
  ) => void;
  onUpdateCompanyProfile: (
    companyId: string,
    update: CompanyProfileUpdate,
  ) => void;
  onUpdateTenantSubscription: (
    companyId: string,
    update: TenantSubscriptionUpdate,
  ) => void;
  onUpdateSaasPlan: (planCode: PlanCode, updates: Partial<SaasPlanSpec>) => void;
  onRecordSaasPayment: (
    payment: Omit<SaasPaymentRecord, 'id' | 'reference'>,
  ) => void;
  onUpdateSaasPaymentStatus: (
    paymentId: string,
    status: SaasPaymentStatus,
  ) => void;
}

const PAYMENT_METHODS: SaasPaymentMethod[] = [
  'Orange Money',
  'MTN MoMo',
  'Wave Business',
  'Virement Bancaire',
  'Carte Bancaire',
];

export function SuperAdminWorkspace({
  currentPath,
  user,
  platformCompany,
  companies,
  accounts,
  plans,
  payments,
  onNavigate,
  onSignOut,
  onToggleCompanyStatus,
  onExtendTrial,
  onChangeCompanyPlan,
  onChangeCompanyCurrency,
  onCreateCompanyQuick,
  onUpdateCompanyProfile,
  onUpdateTenantSubscription,
  onUpdateSaasPlan,
  onRecordSaasPayment,
  onUpdateSaasPaymentStatus,
}: SuperAdminWorkspaceProps) {
  const { t, translateValue } = useI18n();
  const { formatMoney, currency: reportingCurrency } = useCurrency();

  const tenantCompanies = companies.filter((c) => c.id !== platformCompany.id);

  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyCountry, setNewCompanyCountry] = useState('Guinée');
  const [newCompanyPlan, setNewCompanyPlan] = useState<PlanCode>('growth');
  const [newCompanyCurrency, setNewCompanyCurrency] =
    useState<CurrencyCode>('GNF');
  const [showNewForm, setShowNewForm] = useState(false);

  // Tenant full info + custom pricing editor modal state
  const [editingCompanyId, setEditingCompanyId] = useState<string | null>(null);
  const [profileDraft, setProfileDraft] =
    useState<CompanyProfileUpdate | null>(null);
  const [subDraft, setSubDraft] = useState<TenantSubscriptionUpdate | null>(
    null,
  );

  // Plans editor drafts
  const [planDrafts, setPlanDrafts] = useState<Record<PlanCode, SaasPlanSpec>>(
    () => {
      const map = {} as Record<PlanCode, SaasPlanSpec>;
      for (const p of plans) {
        map[p.code] = { ...p };
      }
      return map;
    },
  );
  const [savedPlanCode, setSavedPlanCode] = useState<PlanCode | null>(null);

  useEffect(() => {
    setPlanDrafts(() => {
      const map = {} as Record<PlanCode, SaasPlanSpec>;
      for (const p of plans) {
        map[p.code] = { ...p };
      }
      return map;
    });
  }, [plans]);

  // SaaS Payments ledger state
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<
    'all' | SaasPaymentStatus
  >('all');
  const [payCompanyId, setPayCompanyId] = useState<string>(
    tenantCompanies[0]?.id ?? '',
  );
  const [payAmountXof, setPayAmountXof] = useState<number>(
    tenantCompanies[0]?.subscription.monthlyPriceXof ?? 240000,
  );
  const [payMethod, setPayMethod] =
    useState<SaasPaymentMethod>('Orange Money');
  const [payPeriod, setPayPeriod] = useState<string>('Janv. 2027');
  const [payStatus, setPayStatus] = useState<SaasPaymentStatus>('Payé');
  const [payNotes, setPayNotes] = useState<string>('');

  const superNav: WorkspaceNavItem[] = [
    {
      id: 'companies',
      label: t('super.nav.companies'),
      path: '/platform/companies',
      icon: Building2,
    },
    {
      id: 'subscriptions',
      label: t('super.nav.subscriptions'),
      path: '/platform/subscriptions',
      icon: CreditCard,
    },
    {
      id: 'plans',
      label: t('super.nav.plans'),
      path: '/platform/plans',
      icon: SlidersHorizontal,
    },
    {
      id: 'payments',
      label: t('super.nav.payments'),
      path: '/platform/payments',
      icon: Receipt,
    },
    {
      id: 'revenue',
      label: t('super.nav.revenue'),
      path: '/platform/revenue',
      icon: TrendingUp,
    },
    {
      id: 'rbac',
      label: t('super.nav.rbac'),
      path: '/platform/rbac',
      icon: ShieldCheck,
    },
    {
      id: 'settings',
      label: t('super.nav.settings'),
      path: '/platform/settings',
      icon: Settings,
    },
  ];

  const activeNavId = currentPath.includes('/subscriptions')
    ? 'subscriptions'
    : currentPath.includes('/plans')
      ? 'plans'
      : currentPath.includes('/payments')
        ? 'payments'
        : currentPath.includes('/revenue')
          ? 'revenue'
          : currentPath.includes('/rbac')
            ? 'rbac'
            : currentPath.includes('/settings')
              ? 'settings'
              : 'companies';

  const activeCount = tenantCompanies.filter(
    (c) => c.status === 'active',
  ).length;
  const trialCount = tenantCompanies.filter(
    (c) => c.subscription.status === 'trialing',
  ).length;
  const suspendedCount = tenantCompanies.filter(
    (c) => c.status === 'suspended',
  ).length;

  const payingMrrXof = tenantCompanies
    .filter((c) => c.status === 'active' && c.subscription.status === 'active')
    .reduce((acc, c) => acc + c.subscription.monthlyPriceXof, 0);

  const pipelineTrialMrrXof = tenantCompanies
    .filter((c) => c.subscription.status === 'trialing')
    .reduce((acc, c) => acc + c.subscription.monthlyPriceXof, 0);

  const handleQuickCreate = () => {
    const clean = newCompanyName.trim();
    if (clean.length < 3) return;
    const slug = clean
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    onCreateCompanyQuick(
      clean,
      slug,
      newCompanyCountry,
      newCompanyPlan,
      newCompanyCurrency,
    );
    setNewCompanyName('');
    setShowNewForm(false);
  };

  const openTenantEditor = (comp: TenantCompanyRecord) => {
    setEditingCompanyId(comp.id);
    setProfileDraft({
      name: comp.name,
      logoUrl: comp.logoUrl,
      address: comp.address,
      phone: comp.phone,
      email: comp.email,
      website: comp.website,
      country: comp.country,
      city: comp.city,
      taxNumber: comp.taxNumber,
      rccm: comp.rccm,
      language: comp.language,
      currency: comp.currency,
      timezone: comp.timezone,
      mobileMoney: { ...comp.mobileMoney },
      erpSystem: comp.erpSystem ?? 'Aucun',
      erpApiKey: comp.erpApiKey ?? '',
      erpWebhookUrl: comp.erpWebhookUrl ?? '',
    });
    setSubDraft({
      planCode: comp.subscription.planCode,
      status: comp.subscription.status,
      billingInterval: comp.subscription.billingInterval,
      trialDaysRemaining: comp.subscription.trialDaysRemaining,
      trialEndsAt: comp.subscription.trialEndsAt,
      nextBillingDate: comp.subscription.nextBillingDate,
      seatLimit: comp.subscription.seatLimit,
      equipmentLimit: comp.subscription.equipmentLimit,
      monthlyPriceXof: comp.subscription.monthlyPriceXof,
    });
  };

  const handleSaveTenantEditor = (e: FormEvent) => {
    e.preventDefault();
    if (!editingCompanyId || !profileDraft || !subDraft) return;
    onUpdateCompanyProfile(editingCompanyId, profileDraft);
    onUpdateTenantSubscription(editingCompanyId, subDraft);
    setEditingCompanyId(null);
    setProfileDraft(null);
    setSubDraft(null);
  };

  const handleSelectPayCompany = (companyId: string) => {
    setPayCompanyId(companyId);
    const comp = tenantCompanies.find((c) => c.id === companyId);
    if (comp) {
      setPayAmountXof(comp.subscription.monthlyPriceXof);
    }
  };

  const handleCreatePaymentSubmit = (e: FormEvent) => {
    e.preventDefault();
    const comp = tenantCompanies.find((c) => c.id === payCompanyId);
    if (!comp || payAmountXof <= 0) return;
    const todayStr = new Date().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    onRecordSaasPayment({
      companyId: comp.id,
      companyName: comp.name,
      subscriptionId: comp.subscription.id || null,
      invoiceId: null,
      direction: 'saas_subscription',
      planCode: comp.subscription.planCode,
      billingInterval: comp.subscription.billingInterval,
      amountXof: payAmountXof,
      currency: comp.currency,
      method: payMethod,
      status: payStatus,
      paidAt: todayStr,
      periodLabel: payPeriod.trim() || todayStr,
      notes: payNotes.trim() || undefined,
    });
    setPayNotes('');
    setShowPaymentForm(false);
  };

  const collectedPaymentsXof = payments
    .filter((p) => p.status === 'Payé')
    .reduce((acc, p) => acc + p.amountXof, 0);
  const pendingPaymentsXof = payments
    .filter((p) => p.status === 'En attente')
    .reduce((acc, p) => acc + p.amountXof, 0);
  const failedPaymentsXof = payments
    .filter((p) => p.status === 'Échoué')
    .reduce((acc, p) => acc + p.amountXof, 0);

  const visiblePayments =
    paymentStatusFilter === 'all'
      ? payments
      : payments.filter((p) => p.status === paymentStatusFilter);

  const editingCompany = editingCompanyId
    ? tenantCompanies.find((c) => c.id === editingCompanyId) ?? null
    : null;

  return (
    <WorkspaceShell
      workspaceTitle={t('super.title')}
      workspaceSubtitle={t('super.subtitle')}
      navItems={superNav}
      activeNavId={activeNavId}
      currentPath={currentPath}
      user={user}
      company={platformCompany}
      onNavigate={onNavigate}
      onSignOut={onSignOut}
      topRightAction={
        <div className="flex items-center gap-2">
          <CurrencySwitcher />
          <button
            type="button"
            onClick={() => setShowNewForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#FF6B00] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E05800] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t('super.provisionBtn')}</span>
          </button>
        </div>
      }
    >
      {/* Platform KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
          <div className="text-xs text-[#64748B]">
            {t('super.kpiClients')}
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {tenantCompanies.length}
          </div>
          <div className="mt-1 text-xs text-[#0F766E]">
            {activeCount} {t('common.actives')} · {suspendedCount}{' '}
            {t('common.suspended')}
          </div>
        </div>
        <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
          <div className="text-xs text-[#64748B]">{t('super.kpiMrr')}</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatMoney(payingMrrXof, reportingCurrency)}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            {t('super.kpiMrrSub')}
          </div>
        </div>
        <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
          <div className="text-xs text-[#64748B]">{t('super.kpiTrials')}</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {trialCount}
          </div>
          <div className="mt-1 text-xs text-[#D95200]">
            {formatMoney(pipelineTrialMrrXof, reportingCurrency)} /{' '}
            {t('common.month')}
          </div>
        </div>
        <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
          <div className="text-xs text-[#64748B]">{t('super.kpiUsers')}</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {accounts.length}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            {t('super.kpiUsersSub')}
          </div>
        </div>
      </div>

      {showNewForm && (
        <section className="rounded-lg border border-[#FF6B00] bg-[#FFFFFF] p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold text-[#0F172A]">
            {t('super.newTitle')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              value={newCompanyName}
              onChange={(e) => setNewCompanyName(e.target.value)}
              placeholder={t('register.companyPlaceholder')}
              className="rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
            />
            <input
              type="text"
              value={newCompanyCountry}
              onChange={(e) => setNewCompanyCountry(e.target.value)}
              placeholder={t('register.country')}
              className="rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
            />
            <select
              value={newCompanyCurrency}
              onChange={(e) =>
                setNewCompanyCurrency(e.target.value as CurrencyCode)
              }
              className="rounded-md border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-sm focus:border-[#FF6B00] focus:outline-none"
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
            <select
              value={newCompanyPlan}
              onChange={(e) => setNewCompanyPlan(e.target.value as PlanCode)}
              className="rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
            >
              {plans.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name} ({formatMoney(p.monthlyPriceXof, newCompanyCurrency)})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="rounded-md border border-[#CBD5E1] px-3 py-1.5 text-xs font-medium text-[#334155]"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={handleQuickCreate}
              className="rounded-md bg-[#0B1F3A] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#16345E]"
            >
              {t('super.newCreate')}
            </button>
          </div>
        </section>
      )}

      {(activeNavId === 'companies' || activeNavId === 'subscriptions') && (
        <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
          <div className="border-b border-[#DDE3EA] px-5 py-4 flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              {activeNavId === 'companies'
                ? t('super.tableCompanies')
                : t('super.tableSubscriptions')}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <th className="px-4 py-3 font-medium">
                    {t('super.colCompany')}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    {t('super.colSlug')}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    {t('super.colPlan')}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    {t('super.colCurrency')}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    {t('super.colSubStatus')}
                  </th>
                  <th className="px-4 py-3 font-medium text-end">
                    {t('super.colMrr')}
                  </th>
                  <th className="px-4 py-3 font-medium text-end">
                    {t('common.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {tenantCompanies.map((comp) => (
                  <tr key={comp.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        {comp.logoUrl && (
                          <img
                            src={comp.logoUrl}
                            alt={comp.name}
                            className="h-7 w-7 rounded border border-[#DDE3EA] bg-white object-contain p-0.5 shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="font-medium text-[#0F172A]">
                            {comp.name}
                          </div>
                          <div className="text-[11px] text-[#64748B]">
                            {comp.city}, {comp.country} ·{' '}
                            {comp.language.toUpperCase()} · {comp.timezone}
                          </div>
                          {comp.email && (
                            <div
                              dir="ltr"
                              className="font-mono text-[10px] text-[#64748B]"
                            >
                              {comp.email}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td
                      dir="ltr"
                      className="px-4 py-3.5 font-mono text-[#0B1F3A] font-medium"
                    >
                      /app/{comp.slug}
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        aria-label={`${t('super.colPlan')} ${comp.name}`}
                        value={comp.subscription.planCode}
                        onChange={(e) =>
                          onChangeCompanyPlan(
                            comp.id,
                            e.target.value as PlanCode,
                          )
                        }
                        className="rounded border border-[#CBD5E1] bg-white px-2 py-1 text-xs font-medium text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                      >
                        {plans.map((p) => (
                          <option key={p.code} value={p.code}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        aria-label={`${t('super.colCurrency')} ${comp.name}`}
                        value={comp.currency}
                        onChange={(e) =>
                          onChangeCompanyCurrency(
                            comp.id,
                            e.target.value as CurrencyCode,
                          )
                        }
                        className="rounded border border-[#CBD5E1] bg-white px-2 py-1 font-mono text-xs font-semibold text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                      >
                        {SUPPORTED_CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3.5">
                      {comp.status === 'suspended' ? (
                        <span className="font-medium text-[#B91C1C]">
                          {t('common.suspended')}
                        </span>
                      ) : comp.subscription.status === 'trialing' ? (
                        <span className="font-medium text-[#D95200]">
                          {t('login.trialTag')} ·{' '}
                          {comp.subscription.trialDaysRemaining}{' '}
                          {t('common.daysRemaining')}
                        </span>
                      ) : (
                        <span className="font-medium text-[#0F766E]">
                          {t('common.active')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-end font-mono tabular-nums font-medium text-[#0F172A]">
                      {comp.subscription.status === 'trialing'
                        ? formatMoney(0, comp.currency)
                        : formatMoney(
                            comp.subscription.monthlyPriceXof,
                            comp.currency,
                          )}
                    </td>
                    <td className="px-4 py-3.5 text-end space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openTenantEditor(comp)}
                        className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#0B1F3A] hover:border-[#FF6B00] hover:text-[#D95200]"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>{t('super.editTenantBtn')}</span>
                      </button>
                      {comp.subscription.status === 'trialing' && (
                        <button
                          type="button"
                          onClick={() => onExtendTrial(comp.id, 14)}
                          className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#334155] hover:border-[#FF6B00] hover:text-[#D95200]"
                        >
                          {t('super.extend14')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleCompanyStatus(comp.id)}
                        className={`rounded border px-2.5 py-1 text-xs font-medium ${
                          comp.status === 'suspended'
                            ? 'border-[#0F766E] text-[#0F766E] hover:bg-[#F0FDFA]'
                            : 'border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2]'
                        }`}
                      >
                        {comp.status === 'suspended'
                          ? t('super.reactivate')
                          : t('super.suspend')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Plans & Global Pricing Editor Tab */}
      {activeNavId === 'plans' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0F172A]">
                {t('super.plansTitle')}
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                {t('super.plansSubtitle')}
              </p>
            </div>
            {savedPlanCode && (
              <div className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1.5 text-xs font-medium text-[#065F46] flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5" />
                <span>
                  {savedPlanCode.toUpperCase()} · {t('super.planSaved')}
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {plans.map((plan) => {
              const draft = planDrafts[plan.code] ?? plan;
              return (
                <form
                  key={plan.code}
                  onSubmit={(e) => {
                    e.preventDefault();
                    onUpdateSaasPlan(plan.code, {
                      name: draft.name,
                      monthlyPriceXof: Number(draft.monthlyPriceXof) || 0,
                      annualMonthlyPriceXof:
                        Number(draft.annualMonthlyPriceXof) || 0,
                      seatLimit: Number(draft.seatLimit) || 1,
                      equipmentLimit: Number(draft.equipmentLimit) || 1,
                      slaSupport: draft.slaSupport,
                      clientPortalIncluded: draft.clientPortalIncluded,
                      customRbacIncluded: draft.customRbacIncluded,
                    });
                    setSavedPlanCode(plan.code);
                  }}
                  className={`rounded-lg border bg-[#FFFFFF] p-5 space-y-4 ${
                    plan.code === 'growth'
                      ? 'border-[#FF6B00] ring-1 ring-[#FF6B00]'
                      : 'border-[#DDE3EA]'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                    <div>
                      <span className="font-mono text-[11px] uppercase text-[#D95200] font-semibold">
                        {plan.code}
                      </span>
                      <input
                        type="text"
                        value={draft.name}
                        onChange={(e) =>
                          setPlanDrafts((prev) => ({
                            ...prev,
                            [plan.code]: { ...draft, name: e.target.value },
                          }))
                        }
                        className="mt-0.5 block w-full font-display text-base font-bold text-[#0F172A] border-b border-transparent focus:border-[#FF6B00] focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 rounded-md bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#16345E]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{t('common.save')}</span>
                    </button>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block font-medium text-[#334155] mb-1">
                        {t('super.monthlyPriceBase')}
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1000}
                        value={draft.monthlyPriceXof}
                        onChange={(e) =>
                          setPlanDrafts((prev) => ({
                            ...prev,
                            [plan.code]: {
                              ...draft,
                              monthlyPriceXof: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono text-sm font-semibold text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                      />
                      <div className="mt-1 font-mono text-[11px] text-[#D95200]">
                        ≈ {formatMoney(draft.monthlyPriceXof, reportingCurrency)}
                      </div>
                    </div>

                    <div>
                      <label className="block font-medium text-[#334155] mb-1">
                        {t('super.annualPriceBase')}
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1000}
                        value={draft.annualMonthlyPriceXof}
                        onChange={(e) =>
                          setPlanDrafts((prev) => ({
                            ...prev,
                            [plan.code]: {
                              ...draft,
                              annualMonthlyPriceXof: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono text-sm font-semibold text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                      />
                      <div className="mt-1 font-mono text-[11px] text-[#64748B]">
                        ≈{' '}
                        {formatMoney(
                          draft.annualMonthlyPriceXof,
                          reportingCurrency,
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-medium text-[#334155] mb-1">
                          {t('super.customSeats')}
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={draft.seatLimit}
                          onChange={(e) =>
                            setPlanDrafts((prev) => ({
                              ...prev,
                              [plan.code]: {
                                ...draft,
                                seatLimit: Number(e.target.value),
                              },
                            }))
                          }
                          className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-[#334155] mb-1">
                          {t('super.customAssets')}
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={draft.equipmentLimit}
                          onChange={(e) =>
                            setPlanDrafts((prev) => ({
                              ...prev,
                              [plan.code]: {
                                ...draft,
                                equipmentLimit: Number(e.target.value),
                              },
                            }))
                          }
                          className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-medium text-[#334155] mb-1">
                        {t('pricing.rowSla')}
                      </label>
                      <input
                        type="text"
                        value={draft.slaSupport}
                        onChange={(e) =>
                          setPlanDrafts((prev) => ({
                            ...prev,
                            [plan.code]: {
                              ...draft,
                              slaSupport: e.target.value,
                            },
                          }))
                        }
                        className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 text-xs focus:border-[#FF6B00] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.clientPortalIncluded}
                          onChange={(e) =>
                            setPlanDrafts((prev) => ({
                              ...prev,
                              [plan.code]: {
                                ...draft,
                                clientPortalIncluded: e.target.checked,
                              },
                            }))
                          }
                          className="rounded border-[#CBD5E1] text-[#FF6B00] focus:ring-[#FF6B00]"
                        />
                        <span>{t('pricing.rowPortal')}</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.customRbacIncluded}
                          onChange={(e) =>
                            setPlanDrafts((prev) => ({
                              ...prev,
                              [plan.code]: {
                                ...draft,
                                customRbacIncluded: e.target.checked,
                              },
                            }))
                          }
                          className="rounded border-[#CBD5E1] text-[#FF6B00] focus:ring-[#FF6B00]"
                        />
                        <span>{t('pricing.rowRbac')}</span>
                      </label>
                    </div>
                  </div>
                </form>
              );
            })}
          </div>
        </div>
      )}

      {/* SaaS Payments & Collections Tab */}
      {activeNavId === 'payments' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
              <div className="text-xs text-[#64748B]">{t('common.paid')}</div>
              <div className="mt-1 font-mono text-xl font-bold text-[#0F766E] tabular-nums">
                {formatMoney(collectedPaymentsXof, reportingCurrency)}
              </div>
            </div>
            <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
              <div className="text-xs text-[#64748B]">En attente</div>
              <div className="mt-1 font-mono text-xl font-bold text-[#D95200] tabular-nums">
                {formatMoney(pendingPaymentsXof, reportingCurrency)}
              </div>
            </div>
            <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
              <div className="text-xs text-[#64748B]">Échoué / Impayé</div>
              <div className="mt-1 font-mono text-xl font-bold text-[#B91C1C] tabular-nums">
                {formatMoney(failedPaymentsXof, reportingCurrency)}
              </div>
            </div>
          </div>

          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#DDE3EA] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                {t('super.paymentsTitle')}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={paymentStatusFilter}
                  onChange={(e) =>
                    setPaymentStatusFilter(
                      e.target.value as 'all' | SaasPaymentStatus,
                    )
                  }
                  className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs focus:border-[#FF6B00] focus:outline-none"
                >
                  <option value="all">{t('common.all')}</option>
                  <option value="Payé">{t('common.paid')}</option>
                  <option value="En attente">En attente</option>
                  <option value="Échoué">Échoué</option>
                  <option value="Remboursé">Remboursé</option>
                </select>
                <button
                  type="button"
                  onClick={() => setShowPaymentForm((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#16345E]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t('super.recordPaymentBtn')}</span>
                </button>
              </div>
            </div>

            {showPaymentForm && (
              <form
                onSubmit={handleCreatePaymentSubmit}
                className="border-b border-[#DDE3EA] bg-[#FFF7ED]/50 p-5 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#334155] mb-1">
                      {t('super.colCompany')}
                    </label>
                    <select
                      value={payCompanyId}
                      onChange={(e) => handleSelectPayCompany(e.target.value)}
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs focus:border-[#FF6B00] focus:outline-none"
                    >
                      {tenantCompanies.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.currency})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#334155] mb-1">
                      {t('super.paymentAmount')} (XOF)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={payAmountXof}
                      onChange={(e) => setPayAmountXof(Number(e.target.value))}
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#334155] mb-1">
                      {t('super.paymentMethod')}
                    </label>
                    <select
                      value={payMethod}
                      onChange={(e) =>
                        setPayMethod(e.target.value as SaasPaymentMethod)
                      }
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs focus:border-[#FF6B00] focus:outline-none"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#334155] mb-1">
                      {t('super.paymentPeriod')}
                    </label>
                    <input
                      type="text"
                      value={payPeriod}
                      onChange={(e) => setPayPeriod(e.target.value)}
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#334155] mb-1">
                      {t('common.status')}
                    </label>
                    <select
                      value={payStatus}
                      onChange={(e) =>
                        setPayStatus(e.target.value as SaasPaymentStatus)
                      }
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs focus:border-[#FF6B00] focus:outline-none"
                    >
                      <option value="Payé">{t('common.paid')}</option>
                      <option value="En attente">En attente</option>
                      <option value="Échoué">Échoué</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="text"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="Référence transaction Mobile Money / virement..."
                    className="flex-1 min-w-[240px] rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs focus:border-[#FF6B00] focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPaymentForm(false)}
                      className="rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#334155]"
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      type="submit"
                      className="rounded-md bg-[#FF6B00] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#E05800]"
                    >
                      {t('common.save')}
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <th className="px-4 py-3 font-medium">
                      {t('super.paymentRef')}
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {t('super.colCompany')}
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {t('super.paymentMethod')}
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {t('super.paymentPeriod')}
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {t('super.paymentDate')}
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {t('common.status')}
                    </th>
                    <th className="px-4 py-3 font-medium text-end">
                      {t('super.paymentAmount')}
                    </th>
                    <th className="px-4 py-3 font-medium text-end">
                      {t('common.actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {visiblePayments.map((pay) => (
                    <tr key={pay.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3.5 font-mono font-semibold text-[#0B1F3A]">
                        {pay.reference}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-[#0F172A]">
                          {pay.companyName}
                        </div>
                        {pay.notes && (
                          <div className="text-[11px] text-[#64748B]">
                            {pay.notes}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-[#334155]">
                        {pay.method}
                      </td>
                      <td className="px-4 py-3.5 text-[#475569]">
                        {pay.periodLabel}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[#475569]">
                        {pay.paidAt}
                      </td>
                      <td className="px-4 py-3.5 font-medium">
                        <span
                          className={
                            pay.status === 'Payé'
                              ? 'text-[#0F766E]'
                              : pay.status === 'Échoué'
                                ? 'text-[#B91C1C]'
                                : pay.status === 'Remboursé'
                                  ? 'text-[#64748B]'
                                  : 'text-[#D95200]'
                          }
                        >
                          {translateValue(pay.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-end font-mono font-semibold tabular-nums text-[#0F172A]">
                        {formatMoney(pay.amountXof, reportingCurrency)}
                      </td>
                      <td className="px-4 py-3.5 text-end space-x-2 whitespace-nowrap">
                        {pay.status !== 'Payé' && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSaasPaymentStatus(pay.id, 'Payé')
                            }
                            className="rounded border border-[#0F766E] bg-white px-2.5 py-1 text-xs font-medium text-[#0F766E] hover:bg-[#F0FDFA]"
                          >
                            {t('super.markPaymentPaid')}
                          </button>
                        )}
                        {pay.status !== 'Échoué' && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSaasPaymentStatus(pay.id, 'Échoué')
                            }
                            className="rounded border border-[#FECACA] bg-white px-2.5 py-1 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
                          >
                            {t('super.markPaymentFailed')}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {activeNavId === 'revenue' && (
        <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            {t('super.revTitle')}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {plans.map((plan) => {
              const matching = tenantCompanies.filter(
                (c) => c.subscription.planCode === plan.code,
              );
              const activeRevenue = matching
                .filter(
                  (c) =>
                    c.status === 'active' &&
                    c.subscription.status === 'active',
                )
                .reduce((acc, c) => acc + c.subscription.monthlyPriceXof, 0);
              return (
                <div
                  key={plan.code}
                  className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2"
                >
                  <div className="font-display text-sm font-bold text-[#0F172A]">
                    {plan.name}
                  </div>
                  <div className="font-mono text-xl font-bold text-[#D95200] tabular-nums">
                    {formatMoney(activeRevenue, reportingCurrency)}
                  </div>
                  <div className="text-xs text-[#64748B]">
                    {matching.length} · {plan.seatLimit}{' '}
                    {t('pricing.seatsUnit')}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {activeNavId === 'rbac' && (
        <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
          <div className="border-b border-[#DDE3EA] px-5 py-4">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              {t('super.rbacTitle')}
            </h2>
          </div>
          <div className="divide-y divide-[#E2E8F0]">
            {(Object.keys(ROLE_DEFINITIONS) as RoleCode[]).map((code) => {
              const role = ROLE_DEFINITIONS[code];
              return (
                <div key={code} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-display text-sm font-bold text-[#0F172A]">
                      {t(`role.${code}`)}{' '}
                      <span className="font-mono text-xs font-normal text-[#64748B]">
                        ({code})
                      </span>
                    </div>
                    <div dir="ltr" className="font-mono text-xs text-[#D95200]">
                      {role.scope} · {role.defaultHomePath('[tenantSlug]')}
                    </div>
                  </div>
                  <div
                    dir="ltr"
                    className="font-mono text-[11px] text-[#334155] pt-1"
                  >
                    ({role.permissions.length}) :{' '}
                    {role.permissions.join(' · ')}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Platform HQ Identity, Payment Accounts & Localization Tab */}
      {activeNavId === 'settings' && (
        <CompanySettingsView
          company={platformCompany}
          onSaveProfile={onUpdateCompanyProfile}
        />
      )}

      {/* Modal: Edit Tenant Info, Payment Accounts & Custom Pricing */}
      {editingCompany && profileDraft && subDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/50 p-4 overflow-y-auto">
          <div className="w-full max-w-3xl rounded-lg border border-[#DDE3EA] bg-white shadow-xl overflow-hidden my-8">
            <div className="flex items-center justify-between border-b border-[#DDE3EA] bg-[#0B1F3A] px-6 py-4 text-white">
              <div>
                <h3 className="font-display text-base font-bold">
                  {t('super.editTenantTitle')} · {editingCompany.name}
                </h3>
                <p className="font-mono text-[11px] text-[#FFB37A]">
                  /app/{editingCompany.slug}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCompanyId(null)}
                className="rounded p-1 text-white/80 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveTenantEditor}
              className="p-6 space-y-6 max-h-[80vh] overflow-y-auto"
            >
              {/* Section A: Company Info */}
              <div className="space-y-3">
                <h4 className="font-display text-xs font-bold uppercase tracking-wide text-[#D95200]">
                  {t('companySettings.identitySection')} &{' '}
                  {t('companySettings.contactSection')}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('companySettings.name')}
                    </label>
                    <input
                      type="text"
                      required
                      value={profileDraft.name}
                      onChange={(e) =>
                        setProfileDraft({
                          ...profileDraft,
                          name: e.target.value,
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('companySettings.email')}
                    </label>
                    <input
                      type="email"
                      required
                      value={profileDraft.email}
                      onChange={(e) =>
                        setProfileDraft({
                          ...profileDraft,
                          email: e.target.value,
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('companySettings.phone')}
                    </label>
                    <input
                      type="text"
                      value={profileDraft.phone}
                      onChange={(e) =>
                        setProfileDraft({
                          ...profileDraft,
                          phone: e.target.value,
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('companySettings.address')}
                    </label>
                    <input
                      type="text"
                      value={profileDraft.address}
                      onChange={(e) =>
                        setProfileDraft({
                          ...profileDraft,
                          address: e.target.value,
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('companySettings.country')}
                    </label>
                    <input
                      type="text"
                      value={profileDraft.country}
                      onChange={(e) =>
                        setProfileDraft({
                          ...profileDraft,
                          country: e.target.value,
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('companySettings.city')}
                    </label>
                    <input
                      type="text"
                      value={profileDraft.city}
                      onChange={(e) =>
                        setProfileDraft({
                          ...profileDraft,
                          city: e.target.value,
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('companySettings.taxNumber')}
                    </label>
                    <input
                      type="text"
                      value={profileDraft.taxNumber}
                      onChange={(e) =>
                        setProfileDraft({
                          ...profileDraft,
                          taxNumber: e.target.value,
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('companySettings.rccm')}
                    </label>
                    <input
                      type="text"
                      value={profileDraft.rccm}
                      onChange={(e) =>
                        setProfileDraft({
                          ...profileDraft,
                          rccm: e.target.value,
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('companySettings.language')}
                    </label>
                    <select
                      value={profileDraft.language}
                      onChange={(e) =>
                        setProfileDraft({
                          ...profileDraft,
                          language: e.target.value as SupportedLanguage,
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5"
                    >
                      {LANGUAGE_OPTIONS.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.nativeLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('companySettings.currency')}
                    </label>
                    <select
                      value={profileDraft.currency}
                      onChange={(e) =>
                        setProfileDraft({
                          ...profileDraft,
                          currency: e.target.value as CurrencyCode,
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-mono"
                    >
                      {SUPPORTED_CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('companySettings.timezone')}
                    </label>
                    <select
                      value={profileDraft.timezone}
                      onChange={(e) =>
                        setProfileDraft({
                          ...profileDraft,
                          timezone: e.target.value,
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-mono"
                    >
                      {TIMEZONE_OPTIONS.map((tz) => (
                        <option key={tz.id} value={tz.id}>
                          {tz.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Section B: Mobile Money */}
              <div className="border-t border-[#E2E8F0] pt-4 space-y-3">
                <h4 className="font-display text-xs font-bold uppercase tracking-wide text-[#D95200]">
                  {t('companySettings.mobileMoneySection')}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('companySettings.orangeMoney')}
                    </label>
                    <input
                      type="text"
                      value={profileDraft.mobileMoney.orangeMoneyNumber}
                      onChange={(e) =>
                        setProfileDraft({
                          ...profileDraft,
                          mobileMoney: {
                            ...profileDraft.mobileMoney,
                            orangeMoneyNumber: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('companySettings.mtnMomo')}
                    </label>
                    <input
                      type="text"
                      value={profileDraft.mobileMoney.mtnMoMoNumber}
                      onChange={(e) =>
                        setProfileDraft({
                          ...profileDraft,
                          mobileMoney: {
                            ...profileDraft.mobileMoney,
                            mtnMoMoNumber: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('companySettings.waveMerchant')}
                    </label>
                    <input
                      type="text"
                      value={profileDraft.mobileMoney.waveMerchantId}
                      onChange={(e) =>
                        setProfileDraft({
                          ...profileDraft,
                          mobileMoney: {
                            ...profileDraft.mobileMoney,
                            waveMerchantId: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('companySettings.bankTransfer')}
                    </label>
                    <input
                      type="text"
                      value={profileDraft.mobileMoney.bankTransferDetails}
                      onChange={(e) =>
                        setProfileDraft({
                          ...profileDraft,
                          mobileMoney: {
                            ...profileDraft.mobileMoney,
                            bankTransferDetails: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Section C: Custom Subscription Pricing & Quotas */}
              <div className="border-t border-[#E2E8F0] pt-4 space-y-3">
                <h4 className="font-display text-xs font-bold uppercase tracking-wide text-[#D95200]">
                  {t('super.tableSubscriptions')}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('super.colPlan')}
                    </label>
                    <select
                      value={subDraft.planCode}
                      onChange={(e) => {
                        const nextPlanCode = e.target.value as PlanCode;
                        const matched = plans.find(
                          (p) => p.code === nextPlanCode,
                        );
                        setSubDraft({
                          ...subDraft,
                          planCode: nextPlanCode,
                          seatLimit: matched?.seatLimit ?? subDraft.seatLimit,
                          equipmentLimit:
                            matched?.equipmentLimit ?? subDraft.equipmentLimit,
                          monthlyPriceXof: matched
                            ? subDraft.billingInterval === 'annual'
                              ? matched.annualMonthlyPriceXof
                              : matched.monthlyPriceXof
                            : subDraft.monthlyPriceXof,
                        });
                      }}
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5"
                    >
                      {plans.map((p) => (
                        <option key={p.code} value={p.code}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('super.colSubStatus')}
                    </label>
                    <select
                      value={subDraft.status}
                      onChange={(e) =>
                        setSubDraft({
                          ...subDraft,
                          status: e.target.value as SubscriptionStatus,
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5"
                    >
                      <option value="trialing">{t('login.trialTag')}</option>
                      <option value="active">{t('common.active')}</option>
                      <option value="past_due">{t('common.overdue')}</option>
                      <option value="suspended">{t('common.suspended')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      Cycle
                    </label>
                    <select
                      value={subDraft.billingInterval}
                      onChange={(e) =>
                        setSubDraft({
                          ...subDraft,
                          billingInterval: e.target.value as BillingInterval,
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5"
                    >
                      <option value="monthly">{t('pricing.monthly')}</option>
                      <option value="annual">{t('pricing.annual')}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('super.customMonthlyPrice')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={subDraft.monthlyPriceXof}
                      onChange={(e) =>
                        setSubDraft({
                          ...subDraft,
                          monthlyPriceXof: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono font-semibold text-[#0B1F3A] focus:border-[#FF6B00] focus:outline-none"
                    />
                    <div className="mt-1 font-mono text-[10px] text-[#D95200]">
                      ≈{' '}
                      {formatMoney(
                        subDraft.monthlyPriceXof,
                        profileDraft.currency,
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('super.customSeats')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={subDraft.seatLimit}
                      onChange={(e) =>
                        setSubDraft({
                          ...subDraft,
                          seatLimit: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('super.customAssets')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={subDraft.equipmentLimit}
                      onChange={(e) =>
                        setSubDraft({
                          ...subDraft,
                          equipmentLimit: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('super.trialDaysLeft')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={subDraft.trialDaysRemaining}
                      onChange={(e) =>
                        setSubDraft({
                          ...subDraft,
                          trialDaysRemaining: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-medium text-[#334155] mb-1">
                      {t('super.nextBillingDate')}
                    </label>
                    <input
                      type="text"
                      value={subDraft.nextBillingDate}
                      onChange={(e) =>
                        setSubDraft({
                          ...subDraft,
                          nextBillingDate: e.target.value,
                        })
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-1.5 font-mono focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                <button
                  type="button"
                  onClick={() => setEditingCompanyId(null)}
                  className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#334155]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#FF6B00] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E05800]"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{t('common.save')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </WorkspaceShell>
  );
}
