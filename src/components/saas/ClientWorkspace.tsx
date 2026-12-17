import {
  Cpu,
  FileText,
  Plus,
  Printer,
  Wrench,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';
import {
  ScopedClient,
  ScopedContract,
  ScopedEquipment,
  ScopedIntervention,
  ScopedInvoice,
  TenantCompanyRecord,
} from '../../core/saas-store';
import type { AuthContextUser } from '../../modules/auth/types';
import {
  buildBrandedInvoiceHtml,
  printHtmlAsPdf,
} from '../../utils/document-generator';
import { WorkspaceNavItem, WorkspaceShell } from './WorkspaceShell';

interface ClientWorkspaceProps {
  currentPath: string;
  user: AuthContextUser;
  company: TenantCompanyRecord;
  clientRecord: ScopedClient | null;
  equipments: ScopedEquipment[];
  interventions: ScopedIntervention[];
  contracts: ScopedContract[];
  invoices: ScopedInvoice[];
  onNavigate: (path: string) => void;
  onSignOut: () => void;
  onRequestIntervention: (
    equipment: ScopedEquipment | null,
    title: string,
    priority: 'Normale' | 'Haute' | 'Urgente',
  ) => void;
  onDeclarePayment: (invoice: ScopedInvoice) => void;
}

export function ClientWorkspace({
  currentPath,
  user,
  company,
  clientRecord,
  equipments,
  interventions,
  contracts,
  invoices,
  onNavigate,
  onSignOut,
  onRequestIntervention,
  onDeclarePayment,
}: ClientWorkspaceProps) {
  const { t, lang, translateValue } = useI18n();
  const { formatMoney } = useCurrency();

  const base = `/app/${company.slug}/portal`;
  const navItems: WorkspaceNavItem[] = [
    {
      id: 'equipments',
      label: t('client.nav.equipments'),
      path: base,
      icon: Cpu,
    },
    {
      id: 'interventions',
      label: t('client.nav.interventions'),
      path: `${base}/interventions`,
      icon: Wrench,
    },
    {
      id: 'contracts',
      label: t('client.nav.invoices'),
      path: `${base}/invoices`,
      icon: FileText,
    },
  ];

  const activeNavId = currentPath.includes('/interventions')
    ? 'interventions'
    : currentPath.includes('/invoices')
      ? 'contracts'
      : 'equipments';

  // Strict client isolation
  const myEquipments = equipments.filter(
    (e) => e.clientId === user.clientId,
  );
  const myInterventions = interventions.filter(
    (i) =>
      clientRecord &&
      i.clientName.toLowerCase() === clientRecord.name.toLowerCase(),
  );
  const myContracts = contracts.filter(
    (c) =>
      clientRecord &&
      c.clientName.toLowerCase() === clientRecord.name.toLowerCase(),
  );
  const myInvoices = invoices.filter((inv) => inv.clientId === user.clientId);

  const [requestOpen, setRequestOpen] = useState(false);
  const [selectedEqId, setSelectedEqId] = useState(myEquipments[0]?.id ?? '');
  const [requestTitle, setRequestTitle] = useState('');
  const [requestPriority, setRequestPriority] = useState<
    'Normale' | 'Haute' | 'Urgente'
  >('Haute');
  const [declaredPaymentInvoice, setDeclaredPaymentInvoice] =
    useState<ScopedInvoice | null>(null);

  const handleSubmitRequest = (e: FormEvent) => {
    e.preventDefault();
    const eq =
      myEquipments.find((item) => item.id === selectedEqId) ??
      myEquipments[0] ??
      null;
    if (!requestTitle.trim()) return;
    onRequestIntervention(eq, requestTitle.trim(), requestPriority);
    setRequestTitle('');
    setRequestOpen(false);
    onNavigate(`${base}/interventions`);
  };

  const handlePrintInvoice = (inv: ScopedInvoice) => {
    const html = buildBrandedInvoiceHtml(
      inv,
      clientRecord?.name ?? user.fullName,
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

  const openBalance = myInvoices
    .filter((i) => i.status !== 'Payée')
    .reduce((acc, i) => acc + i.totalXof, 0);

  return (
    <WorkspaceShell
      workspaceTitle={`${t('client.title')} · ${clientRecord?.name ?? user.fullName}`}
      workspaceSubtitle={`${t('client.subtitle')} (${base})`}
      navItems={navItems}
      activeNavId={activeNavId}
      currentPath={currentPath}
      user={user}
      company={company}
      onNavigate={onNavigate}
      onSignOut={onSignOut}
      topRightAction={
        <button
          type="button"
          onClick={() => setRequestOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#16345E] whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t('client.requestBtn')}</span>
        </button>
      }
    >
      {/* Client KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
          <div className="text-xs text-[#64748B]">{t('client.coveredAssets')}</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {myEquipments.length}
          </div>
          <div className="mt-1 text-xs text-[#0F766E]">
            {t('client.underContract')} {company.name}
          </div>
        </div>
        <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
          <div className="text-xs text-[#64748B]">
            {t('client.activeInterventions')}
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#D95200] tabular-nums">
            {myInterventions.filter((i) => i.status !== 'Clôturée').length}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            {myInterventions.length} {t('client.totalCases')}
          </div>
        </div>
        <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
          <div className="text-xs text-[#64748B]">{t('client.openBalance')}</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatMoney(openBalance, company.currency)}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            {myInvoices.length} {t('client.issuedInvoices')}
          </div>
        </div>
      </div>

      {requestOpen && (
        <form
          onSubmit={handleSubmitRequest}
          className="rounded-lg border border-[#FF6B00] bg-[#FFFFFF] p-5 space-y-4"
        >
          <h2 className="font-display text-sm font-semibold text-[#0F172A]">
            {t('client.newRequestWith')} {company.name}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={selectedEqId}
              onChange={(e) => setSelectedEqId(e.target.value)}
              className="rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
            >
              {myEquipments.length === 0 ? (
                <option value="">Demande générale (sans actif dédié)</option>
              ) : (
                myEquipments.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.assetTag} — {eq.name}
                  </option>
                ))
              )}
            </select>
            <input
              type="text"
              value={requestTitle}
              onChange={(e) => setRequestTitle(e.target.value)}
              placeholder={t('client.anomalyPlaceholder')}
              className="rounded-md border border-[#CBD5E1] px-3 py-2 text-xs"
            />
            <select
              value={requestPriority}
              onChange={(e) =>
                setRequestPriority(
                  e.target.value as 'Normale' | 'Haute' | 'Urgente',
                )
              }
              className="rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
            >
              <option value="Normale">{t('client.prioNormal')}</option>
              <option value="Haute">{t('client.prioHigh')}</option>
              <option value="Urgente">{t('client.prioUrgent')}</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRequestOpen(false)}
              className="rounded-md border border-[#CBD5E1] px-3 py-1.5 text-xs font-medium text-[#334155]"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#0B1F3A] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#16345E]"
            >
              {t('client.sendRequest')}
            </button>
          </div>
        </form>
      )}

      {activeNavId === 'equipments' && (
        <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
          <div className="border-b border-[#DDE3EA] px-5 py-4">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              {t('client.fleetOf')} {clientRecord?.name}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <th className="px-4 py-3 font-medium">Tag</th>
                  <th className="px-4 py-3 font-medium">{t('common.equipment')}</th>
                  <th className="px-4 py-3 font-medium">{t('client.siteZone')}</th>
                  <th className="px-4 py-3 font-medium">{t('common.meter')}</th>
                  <th className="px-4 py-3 font-medium">{t('client.lastVisit')}</th>
                  <th className="px-4 py-3 font-medium">{t('common.state')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {myEquipments.map((eq) => (
                  <tr key={eq.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-mono font-medium text-[#D95200]">
                      {eq.assetTag}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#0F172A]">
                      {eq.name}
                    </td>
                    <td className="px-4 py-3 text-[#475569]">{eq.location}</td>
                    <td className="px-4 py-3 font-mono tabular-nums">
                      {eq.meterReading}
                    </td>
                    <td className="px-4 py-3 text-[#475569]">
                      {eq.lastServiceDate}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      <span
                        className={
                          eq.status === 'Opérationnel'
                            ? 'text-[#0F766E]'
                            : eq.status === 'Hors service'
                              ? 'text-[#B91C1C]'
                              : 'text-[#B45309]'
                        }
                      >
                        {translateValue(eq.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeNavId === 'interventions' && (
        <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
          <div className="border-b border-[#DDE3EA] px-5 py-4">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              {t('client.myRequestsTitle')} ({myInterventions.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <th className="px-4 py-3 font-medium">{t('common.reference')}</th>
                  <th className="px-4 py-3 font-medium">{t('client.subjectCol')}</th>
                  <th className="px-4 py-3 font-medium">{t('common.equipment')}</th>
                  <th className="px-4 py-3 font-medium">{t('client.agentCol')}</th>
                  <th className="px-4 py-3 font-medium">{t('common.stage')}</th>
                  <th className="px-4 py-3 font-medium">{t('common.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {myInterventions.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-mono font-medium text-[#D95200]">
                      {item.reference}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#0F172A]">
                      {item.title}
                    </td>
                    <td className="px-4 py-3 text-[#475569]">
                      {item.equipmentName}
                    </td>
                    <td className="px-4 py-3 text-[#334155]">
                      {item.technicianName}
                    </td>
                    <td className="px-4 py-3 uppercase font-mono text-[11px] text-[#475569]">
                      {item.stage}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#0F172A]">
                      {translateValue(item.status)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeNavId === 'contracts' && (
        <div className="space-y-6">
          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#DDE3EA] px-5 py-4">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                {t('client.myContractsTitle')} ({myContracts.length})
              </h2>
            </div>
            <div className="divide-y divide-[#E2E8F0]">
              {myContracts.map((ctr) => (
                <div
                  key={ctr.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
                >
                  <div>
                    <div className="font-mono font-semibold text-[#D95200]">
                      {ctr.contractNumber} · {ctr.contractType}
                    </div>
                    <div className="mt-0.5 text-sm font-medium text-[#0F172A]">
                      {ctr.coveredEquipments} {t('client.coveredEquipmentsUnit')}{' '}
                      {ctr.renewalDate}
                    </div>
                  </div>
                  <div className="text-end font-mono tabular-nums">
                    <div className="font-semibold text-[#0F172A]">
                      {formatMoney(ctr.monthlyValueXof, company.currency)} /{' '}
                      {t('common.month')}
                    </div>
                    <div className="text-[#0F766E]">
                      {t('client.slaAchieved')} {ctr.slaCompliancePct} %
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {declaredPaymentInvoice && (
            <section className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-4 text-xs text-[#166534] space-y-2">
              <div className="font-semibold">
                Instructions de règlement pour la facture{' '}
                {declaredPaymentInvoice.invoiceNumber} (
                {formatMoney(declaredPaymentInvoice.totalXof, company.currency)})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                {company.mobileMoney.orangeMoneyNumber && (
                  <div>
                    Orange Money :{' '}
                    <span className="font-mono font-semibold">
                      {company.mobileMoney.orangeMoneyNumber}
                    </span>
                  </div>
                )}
                {company.mobileMoney.mtnMoMoNumber && (
                  <div>
                    MTN MoMo :{' '}
                    <span className="font-mono font-semibold">
                      {company.mobileMoney.mtnMoMoNumber}
                    </span>
                  </div>
                )}
                {company.mobileMoney.waveMerchantId && (
                  <div>
                    Wave :{' '}
                    <span className="font-mono font-semibold">
                      {company.mobileMoney.waveMerchantId}
                    </span>
                  </div>
                )}
                {company.mobileMoney.bankTransferDetails && (
                  <div className="sm:col-span-2">
                    Virement bancaire : {company.mobileMoney.bankTransferDetails}
                  </div>
                )}
              </div>
              <p className="text-[11px]">
                Votre avis de règlement a été transmis à {company.name}. La
                facture passera au statut Payée après rapprochement bancaire ou
                confirmation de paiement.
              </p>
            </section>
          )}

          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#DDE3EA] px-5 py-4">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                {t('client.myInvoicesTitle')} ({myInvoices.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <th className="px-4 py-3 font-medium">{t('client.invoiceCol')}</th>
                    <th className="px-4 py-3 font-medium">{t('admin.colContractRef')}</th>
                    <th className="px-4 py-3 font-medium">{t('admin.colDueAt')}</th>
                    <th className="px-4 py-3 font-medium">{t('common.status')}</th>
                    <th className="px-4 py-3 font-medium text-end">
                      {t('admin.colTotal')}
                    </th>
                    <th className="px-4 py-3 font-medium text-end">
                      {t('client.paymentCol')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {myInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3 font-mono font-medium text-[#0F172A]">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#475569]">
                        {inv.contractRef}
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
                      <td className="px-4 py-3 text-end">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handlePrintInvoice(inv)}
                            className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] px-2 py-1 text-xs font-medium text-[#334155] hover:border-[#FF6B00] hover:text-[#D95200]"
                          >
                            <Printer className="h-3 w-3" />
                            <span>PDF</span>
                          </button>
                          {inv.status !== 'Payée' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setDeclaredPaymentInvoice(inv);
                                onDeclarePayment(inv);
                              }}
                              className="rounded border border-[#FF6B00] px-2.5 py-1 text-xs font-medium text-[#D95200] hover:bg-[#FFF7ED]"
                            >
                              {t('client.payNow')}
                            </button>
                          ) : (
                            <span className="text-[#0F766E]">
                              {t('common.paid')}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </WorkspaceShell>
  );
}
