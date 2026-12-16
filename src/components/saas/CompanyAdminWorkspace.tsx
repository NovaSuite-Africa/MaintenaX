import {
  Building,
  CreditCard,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Printer,
  Settings,
  Shield,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import type { CurrencyCode } from '../../core/currency';
import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';
import {
  BillingInterval,
  CompanyProfileUpdate,
  PlanCode,
  SAAS_PLANS,
  type SaasPlanSpec,
  SaasAccountRecord,
  ScopedClient,
  ScopedContract,
  ScopedEquipment,
  ScopedHistory,
  ScopedIntervention,
  ScopedInvoice,
  ScopedQuotation,
  TenantCompanyRecord,
} from '../../core/saas-store';
import type { AuthContextUser, RoleCode } from '../../modules/auth/types';
import {
  buildBrandedInvoiceHtml,
  printHtmlAsPdf,
} from '../../utils/document-generator';
import { CurrencySwitcher } from '../brand/CurrencySwitcher';
import { ClientsModule } from '../clients/ClientsModule';
import { ContractsPanel } from '../dashboard/ContractsPanel';
import { RevenueChartPanel } from '../dashboard/RevenueChartPanel';
import { CompanySettingsView } from './CompanySettingsView';
import { DocumentCenterView } from './DocumentCenterView';
import { WorkspaceNavItem, WorkspaceShell } from './WorkspaceShell';

interface CompanyAdminWorkspaceProps {
  currentPath: string;
  user: AuthContextUser;
  company: TenantCompanyRecord;
  plans?: SaasPlanSpec[];
  companyAccounts: SaasAccountRecord[];
  clients: ScopedClient[];
  equipments: ScopedEquipment[];
  history: ScopedHistory[];
  contracts: ScopedContract[];
  invoices: ScopedInvoice[];
  quotations: ScopedQuotation[];
  interventions: ScopedIntervention[];
  onNavigate: (path: string) => void;
  onSignOut: () => void;
  onCreateClient: (client: Omit<ScopedClient, 'companyId'>) => void;
  onUpdateClientNotes: (clientId: string, notes: string) => void;
  onAddEquipment: (equipment: Omit<ScopedEquipment, 'companyId'>) => void;
  onRenewContract: (contractId: string) => void;
  onMarkInvoicePaid: (invoiceId: string) => void;
  onCreateQuotation: (quotation: ScopedQuotation) => void;
  onChangeCompanyCurrency: (companyId: string, currency: CurrencyCode) => void;
  onUpdateCompanyProfile: (
    companyId: string,
    update: CompanyProfileUpdate,
  ) => void;
  onUpdateCompanySubscription: (
    companyId: string,
    planCode: PlanCode,
    interval: BillingInterval,
    activatePaidNow: boolean,
  ) => void;
  onUpdateMemberRole: (accountId: string, roleCode: RoleCode) => void;
  onToggleMemberActive: (accountId: string) => void;
  onInviteMember: (
    fullName: string,
    email: string,
    jobTitle: string,
    roleCode: RoleCode,
  ) => void;
}

export function CompanyAdminWorkspace({
  currentPath,
  user,
  company,
  plans = SAAS_PLANS,
  companyAccounts,
  clients,
  equipments,
  history,
  contracts,
  invoices,
  quotations,
  interventions,
  onNavigate,
  onSignOut,
  onCreateClient,
  onUpdateClientNotes,
  onAddEquipment,
  onRenewContract,
  onMarkInvoicePaid,
  onCreateQuotation,
  onChangeCompanyCurrency,
  onUpdateCompanyProfile,
  onUpdateCompanySubscription,
  onUpdateMemberRole,
  onToggleMemberActive,
  onInviteMember,
}: CompanyAdminWorkspaceProps) {
  const { t, lang, translateValue } = useI18n();
  const { formatMoney } = useCurrency();

  const base = `/app/${company.slug}/admin`;
  const navItems: WorkspaceNavItem[] = [
    {
      id: 'overview',
      label: t('admin.nav.overview'),
      path: base,
      icon: LayoutDashboard,
    },
    {
      id: 'clients',
      label: t('admin.nav.clients'),
      path: `${base}/clients`,
      icon: Building,
    },
    {
      id: 'billing',
      label: t('admin.nav.billing'),
      path: `${base}/billing`,
      icon: FileText,
    },
    {
      id: 'documents',
      label: t('admin.nav.documents'),
      path: `${base}/documents`,
      icon: FileSpreadsheet,
    },
    {
      id: 'team',
      label: t('admin.nav.team'),
      path: `${base}/team`,
      icon: Users,
    },
    {
      id: 'subscription',
      label: t('admin.nav.subscription'),
      path: `${base}/subscription`,
      icon: CreditCard,
    },
    {
      id: 'settings',
      label: t('admin.nav.settings'),
      path: `${base}/settings`,
      icon: Settings,
    },
  ];

  const activeNavId = currentPath.includes('/clients')
    ? 'clients'
    : currentPath.includes('/billing')
      ? 'billing'
      : currentPath.includes('/documents')
        ? 'documents'
        : currentPath.includes('/team')
          ? 'team'
          : currentPath.includes('/subscription')
            ? 'subscription'
            : currentPath.includes('/settings')
              ? 'settings'
              : 'overview';

  const [searchQuery, setSearchQuery] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteJob, setInviteJob] = useState('');
  const [inviteRole, setInviteRole] = useState<RoleCode>('technical_manager');

  const totalYtdRevenue = clients.reduce(
    (acc, c) => acc + c.totalRevenueYtdXof,
    0,
  );
  const openReceivables = clients.reduce((acc, c) => acc + c.openBalanceXof, 0);
  const monthlyContractMrr = contracts.reduce(
    (acc, c) => acc + c.monthlyValueXof,
    0,
  );

  const handleInviteSubmit = () => {
    if (!inviteName.trim() || !inviteEmail.includes('@')) return;
    onInviteMember(
      inviteName.trim(),
      inviteEmail.trim().toLowerCase(),
      inviteJob.trim() || t(`role.${inviteRole}`),
      inviteRole,
    );
    setInviteName('');
    setInviteEmail('');
    setInviteJob('');
  };

  const handlePrintInvoice = (inv: ScopedInvoice) => {
    const cli = clients.find((c) => c.id === inv.clientId);
    const html = buildBrandedInvoiceHtml(
      inv,
      cli?.name ?? company.name,
      company,
      lang,
      {
        invoiceHeading: t('docs.tabInvoices'),
        clientLabel: t('docs.client'),
        issuedLabel: t('admin.colIssuedAt'),
        dueLabel: t('admin.colDueAt'),
        subtotalLabel: t('docs.subtotal'),
        taxLabel: t('docs.tax'),
        totalLabel: t('docs.totalTtc'),
        statusLabel: t('common.status'),
        contractLabel: t('admin.colContractRef'),
      },
    );
    printHtmlAsPdf(html, {
      title: inv.invoiceNumber,
      filename: inv.invoiceNumber,
      company,
    });
  };

  return (
    <WorkspaceShell
      workspaceTitle={`${t('admin.title')} · ${company.name}`}
      workspaceSubtitle={t('admin.subtitle')}
      navItems={navItems}
      activeNavId={activeNavId}
      currentPath={currentPath}
      user={user}
      company={company}
      onNavigate={onNavigate}
      onSignOut={onSignOut}
      onActivateSubscriptionPath={`${base}/subscription`}
      topRightAction={
        <CurrencySwitcher
          value={company.currency}
          onChange={(next) => onChangeCompanyCurrency(company.id, next)}
        />
      }
    >
      {activeNavId === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
              <div className="text-xs text-[#64748B]">
                {t('admin.kpiRevenue')}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
                {formatMoney(totalYtdRevenue, company.currency)}
              </div>
              <div className="mt-1 text-xs text-[#0F766E]">
                {clients.length} {t('admin.nav.clients')}
              </div>
            </div>
            <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
              <div className="text-xs text-[#64748B]">
                {t('admin.kpiContracts')}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
                {formatMoney(monthlyContractMrr, company.currency)}
              </div>
              <div className="mt-1 text-xs text-[#64748B]">
                {contracts.length}
              </div>
            </div>
            <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
              <div className="text-xs text-[#64748B]">
                {t('admin.kpiReceivables')}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
                {formatMoney(openReceivables, company.currency)}
              </div>
              <div className="mt-1 text-xs text-[#64748B]">
                {invoices.filter((i) => i.status !== 'Payée').length}
              </div>
            </div>
            <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
              <div className="text-xs text-[#64748B]">
                {t('admin.kpiQuotas')}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
                {companyAccounts.length} / {company.subscription.seatLimit}
              </div>
              <div className="mt-1 text-xs text-[#D95200]">
                {equipments.length} / {company.subscription.equipmentLimit}{' '}
                {t('pricing.assetsUnit')}
              </div>
            </div>
          </div>

          <RevenueChartPanel
            period="quarter"
            onOpenFullRevenue={() => onNavigate(`${base}/billing`)}
          />

          <ContractsPanel
            contracts={contracts}
            searchQuery={searchQuery}
            onRenewContract={onRenewContract}
            onOpenAllContracts={() => onNavigate(`${base}/billing`)}
          />
        </div>
      )}

      {activeNavId === 'clients' && (
        <ClientsModule
          company={company}
          clients={clients}
          equipments={equipments}
          history={history}
          contracts={contracts}
          invoices={invoices}
          globalSearchQuery={searchQuery}
          onCreateClient={onCreateClient}
          onUpdateClientNotes={onUpdateClientNotes}
          onAddEquipment={onAddEquipment}
          onRenewContract={onRenewContract}
          onMarkInvoicePaid={onMarkInvoicePaid}
        />
      )}

      {activeNavId === 'billing' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-4">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`${t('common.search')}…`}
              className="w-full max-w-sm rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
            />
          </div>

          <ContractsPanel
            contracts={contracts}
            searchQuery={searchQuery}
            onRenewContract={onRenewContract}
          />

          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#DDE3EA] px-5 py-4">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                {t('admin.invoicesRegistry')} ({invoices.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <th className="px-4 py-3 font-medium">
                      {t('admin.colInvoiceNo')}
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {t('admin.colContractRef')}
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {t('admin.colIssuedAt')}
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {t('admin.colDueAt')}
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {t('common.status')}
                    </th>
                    <th className="px-4 py-3 font-medium text-end">
                      {t('admin.colTotal')}
                    </th>
                    <th className="px-4 py-3 font-medium text-end">
                      {t('common.action')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3 font-mono font-medium text-[#0F172A]">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#475569]">
                        {inv.contractRef}
                      </td>
                      <td className="px-4 py-3 text-[#475569]">
                        {inv.issuedAt}
                      </td>
                      <td className="px-4 py-3 text-[#475569]">{inv.dueAt}</td>
                      <td className="px-4 py-3 font-medium">
                        <span
                          className={
                            inv.status === 'Payée'
                              ? 'text-[#0F766E]'
                              : inv.status === 'En retard'
                                ? 'text-[#B91C1C]'
                                : 'text-[#D95200]'
                          }
                        >
                          {translateValue(inv.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-end font-mono font-medium tabular-nums">
                        {formatMoney(inv.totalXof, company.currency)}
                      </td>
                      <td className="px-4 py-3 text-end space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handlePrintInvoice(inv)}
                          className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2 py-1 text-xs text-[#334155] hover:border-[#FF6B00] hover:text-[#D95200]"
                          title={t('common.printPdf')}
                        >
                          <Printer className="h-3 w-3" />
                          <span>PDF</span>
                        </button>
                        {inv.status !== 'Payée' ? (
                          <button
                            type="button"
                            onClick={() => onMarkInvoicePaid(inv.id)}
                            className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:border-[#0F766E] hover:text-[#0F766E]"
                          >
                            {t('common.markPaid')}
                          </button>
                        ) : (
                          <span className="text-[#94A3B8]">
                            {t('common.settled')}
                          </span>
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

      {activeNavId === 'documents' && (
        <DocumentCenterView
          company={company}
          clients={clients}
          contracts={contracts}
          invoices={invoices}
          quotations={quotations}
          interventions={interventions}
          equipments={equipments}
          onCreateQuotation={onCreateQuotation}
        />
      )}

      {activeNavId === 'team' && (
        <div className="space-y-6">
          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#D95200]" />
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                {t('admin.inviteTitle')} ({companyAccounts.length} /{' '}
                {company.subscription.seatLimit})
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                type="text"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder={t('register.adminName')}
                className="rounded-md border border-[#CBD5E1] px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
              />
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder={t('register.email')}
                className="rounded-md border border-[#CBD5E1] px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
              />
              <input
                type="text"
                value={inviteJob}
                onChange={(e) => setInviteJob(e.target.value)}
                placeholder={t('admin.colJob')}
                className="rounded-md border border-[#CBD5E1] px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as RoleCode)}
                className="rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
              >
                <option value="company_admin">{t('role.company_admin')}</option>
                <option value="technical_manager">
                  {t('role.technical_manager')}
                </option>
                <option value="technician">{t('role.technician')}</option>
                <option value="client">{t('role.client')}</option>
              </select>
              <button
                type="button"
                onClick={handleInviteSubmit}
                disabled={
                  companyAccounts.length >= company.subscription.seatLimit
                }
                className="rounded-md bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#16345E] disabled:opacity-50"
              >
                {t('admin.addToTenant')}
              </button>
            </div>
          </section>

          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#DDE3EA] px-5 py-4">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                {t('admin.usersTitle')} · {company.name}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <th className="px-4 py-3 font-medium">
                      {t('admin.colUser')}
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {t('admin.colJob')}
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {t('admin.colRole')}
                    </th>
                    <th className="px-4 py-3 font-medium">
                      {t('common.status')}
                    </th>
                    <th className="px-4 py-3 font-medium text-end">
                      {t('admin.colAccess')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {companyAccounts.map((acc) => (
                    <tr key={acc.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#0F172A]">
                          {acc.fullName}
                        </div>
                        <div className="font-mono text-[11px] text-[#64748B]">
                          {acc.email}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#475569]">
                        {acc.jobTitle}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`${t('admin.colRole')} ${acc.fullName}`}
                          value={acc.roleCode}
                          disabled={acc.id === user.id}
                          onChange={(e) =>
                            onUpdateMemberRole(
                              acc.id,
                              e.target.value as RoleCode,
                            )
                          }
                          className="rounded border border-[#CBD5E1] bg-white px-2 py-1 text-xs font-medium text-[#0F172A] disabled:opacity-60"
                        >
                          <option value="company_admin">
                            {t('role.company_admin')}
                          </option>
                          <option value="technical_manager">
                            {t('role.technical_manager')}
                          </option>
                          <option value="technician">
                            {t('role.technician')}
                          </option>
                          <option value="client">{t('role.client')}</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            acc.isActive
                              ? 'font-medium text-[#0F766E]'
                              : 'font-medium text-[#B91C1C]'
                          }
                        >
                          {acc.isActive
                            ? t('common.active')
                            : t('common.suspended')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-end">
                        {acc.id !== user.id ? (
                          <button
                            type="button"
                            onClick={() => onToggleMemberActive(acc.id)}
                            className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC]"
                          >
                            {acc.isActive
                              ? t('super.suspend')
                              : t('super.reactivate')}
                          </button>
                        ) : (
                          <span className="text-[#94A3B8]">
                            {t('common.active')}
                          </span>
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

      {activeNavId === 'subscription' && (
        <div className="space-y-6">
          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-mono text-xs text-[#D95200]">
                  {t('admin.activeSubTitle')}
                </div>
                <h2 className="font-display text-xl font-bold text-[#0F172A] mt-0.5">
                  {
                    plans.find(
                      (p) => p.code === company.subscription.planCode,
                    )?.name
                  }{' '}
                  ·{' '}
                  {company.subscription.status === 'trialing'
                    ? `${t('login.trialTag')} (${company.subscription.trialDaysRemaining} ${t('common.daysRemaining')})`
                    : t('common.active')}
                </h2>
              </div>
              {company.subscription.status === 'trialing' && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCompanySubscription(
                      company.id,
                      company.subscription.planCode,
                      company.subscription.billingInterval,
                      true,
                    )
                  }
                  className="rounded-md bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#16345E]"
                >
                  {t('admin.convertTrial')}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] pt-4">
              <div className="text-xs font-medium text-[#334155]">
                {t('admin.companyCurrencyLabel')}
              </div>
              <CurrencySwitcher
                showName
                value={company.currency}
                onChange={(next) => onChangeCompanyCurrency(company.id, next)}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-[#E2E8F0] pt-4 text-xs">
              <div>
                <div className="text-[#64748B]">{t('admin.seatsUsed')}</div>
                <div className="mt-1 font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                  {companyAccounts.length} / {company.subscription.seatLimit}
                </div>
              </div>
              <div>
                <div className="text-[#64748B]">{t('admin.assetsUsed')}</div>
                <div className="mt-1 font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                  {equipments.length} / {company.subscription.equipmentLimit}
                </div>
              </div>
              <div>
                <div className="text-[#64748B]">{t('admin.nextBilling')}</div>
                <div className="mt-1 font-mono text-base font-semibold text-[#0F172A]">
                  {company.subscription.nextBillingDate}
                </div>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {plans.map((plan) => {
              const isCurrent = company.subscription.planCode === plan.code;
              return (
                <div
                  key={plan.code}
                  className={`rounded-lg border bg-[#FFFFFF] p-5 flex flex-col justify-between gap-4 ${
                    isCurrent
                      ? 'border-[#FF6B00] ring-1 ring-[#FF6B00]'
                      : 'border-[#DDE3EA]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-base font-bold text-[#0F172A]">
                        {plan.name}
                      </h3>
                      {isCurrent && (
                        <span className="font-mono text-xs font-semibold text-[#D95200]">
                          {t('admin.currentPlan')}
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-xl font-bold text-[#0F172A] tabular-nums">
                      {formatMoney(plan.monthlyPriceXof, company.currency)}
                      <span className="text-xs font-normal text-[#64748B]">
                        {' '}
                        / {t('common.month')}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B]">
                      {plan.seatLimit} {t('pricing.seatsUnit')} ·{' '}
                      {plan.equipmentLimit} {t('pricing.assetsUnit')}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isCurrent}
                    onClick={() =>
                      onUpdateCompanySubscription(
                        company.id,
                        plan.code,
                        company.subscription.billingInterval,
                        company.subscription.status === 'active',
                      )
                    }
                    className={`rounded-md px-3 py-2 text-xs font-medium ${
                      isCurrent
                        ? 'bg-[#F1F5F9] text-[#64748B] cursor-default'
                        : 'border border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#FF6B00] hover:text-[#D95200]'
                    }`}
                  >
                    {isCurrent
                      ? t('admin.selectedPlan')
                      : `${t('admin.switchPlan')} ${plan.name}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeNavId === 'settings' && (
        <CompanySettingsView
          company={company}
          onSaveProfile={onUpdateCompanyProfile}
        />
      )}
    </WorkspaceShell>
  );
}
