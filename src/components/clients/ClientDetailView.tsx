import {
  ArrowLeft,
  Check,
  Mail,
  MapPin,
  Phone,
  Plus,
  Printer,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';
import type { TenantCompanyRecord } from '../../core/saas-store';
import {
  ClientEquipmentItem,
  ClientHistoryEntry,
  ClientInvoiceItem,
  EnterpriseClientRecord,
} from '../../data/clients-data';
import { EnterpriseContract } from '../../data/enterprise-dashboard-data';
import {
  buildBrandedInvoiceHtml,
  printHtmlAsPdf,
} from '../../utils/document-generator';

export type ClientDetailTab =
  | 'summary'
  | 'history'
  | 'equipments'
  | 'contracts'
  | 'invoices';

interface ClientDetailViewProps {
  company?: TenantCompanyRecord;
  client: EnterpriseClientRecord;
  allClients: EnterpriseClientRecord[];
  equipments: ClientEquipmentItem[];
  history: ClientHistoryEntry[];
  contracts: EnterpriseContract[];
  invoices: ClientInvoiceItem[];
  onBack: () => void;
  onSelectClient: (clientId: string) => void;
  onUpdateNotes: (clientId: string, notes: string) => void;
  onAddEquipment: (equipment: ClientEquipmentItem) => void;
  onRenewContract: (contractId: string) => void;
  onMarkInvoicePaid: (invoiceId: string) => void;
  onDeleteClient?: (clientId: string) => void;
}

export function ClientDetailView({
  company,
  client,
  allClients,
  equipments,
  history,
  contracts,
  invoices,
  onBack,
  onSelectClient,
  onUpdateNotes,
  onAddEquipment,
  onRenewContract,
  onMarkInvoicePaid,
  onDeleteClient,
}: ClientDetailViewProps) {
  const { t, lang, translateValue } = useI18n();
  const { formatMoney, currency } = useCurrency();

  const [activeTab, setActiveTab] = useState<ClientDetailTab>('summary');
  const [historyFilter, setHistoryFilter] = useState<string>('all');
  const [editingNotes, setEditingNotes] = useState(false);
  const [notesDraft, setNotesDraft] = useState(client.accountNotes);
  const [showAddEquip, setShowAddEquip] = useState(false);
  const [eqName, setEqName] = useState('');
  const [eqCategory, setEqCategory] = useState('Équipement industriel');
  const [eqLocation, setEqLocation] = useState('');

  const handleSaveNotes = () => {
    onUpdateNotes(client.id, notesDraft);
    setEditingNotes(false);
  };

  const handleCreateEquipment = (e: FormEvent) => {
    e.preventDefault();
    if (!eqName.trim()) return;
    const seq = Math.floor(200 + Math.random() * 799);
    const todayStr = new Date().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    onAddEquipment({
      id: `eq-${Date.now()}`,
      clientId: client.id,
      assetTag: `EQ-${client.city.slice(0, 3).toUpperCase()}-0${seq}`,
      name: eqName.trim(),
      category: eqCategory.trim() || 'Industriel',
      location: eqLocation.trim() || 'Site principal',
      criticality: 'Élevée',
      status: 'Opérationnel',
      meterReading: '0 h',
      lastServiceDate: todayStr,
    });
    setEqName('');
    setEqLocation('');
    setShowAddEquip(false);
  };

  const handlePrintInvoice = (inv: ClientInvoiceItem) => {
    const todayStr = new Date().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const companyMeta: TenantCompanyRecord = company ?? {
      id: 'comp-default',
      slug: 'maintenax',
      name: 'MaintenaX Enterprise',
      logoUrl: null,
      address: `${client.city}, ${client.country}`,
      phone: '',
      email: 'billing@maintenax.africa',
      website: '',
      country: client.country,
      city: client.city,
      taxNumber: 'NIF-DEFAULT-001',
      rccm: 'RCCM-DEFAULT-001',
      language: lang,
      currency,
      timezone: 'Africa/Conakry',
      mobileMoney: {
        orangeMoneyNumber: '',
        mtnMoMoNumber: '',
        waveMerchantId: '',
        bankTransferDetails: '',
      },
      status: 'active',
      createdAt: todayStr,
      subscription: {
        id: 'sub-default',
        companyId: 'comp-default',
        planCode: 'enterprise',
        status: 'active',
        billingInterval: 'monthly',
        trialDaysRemaining: 0,
        trialEndsAt: '—',
        nextBillingDate: '—',
        seatLimit: 250,
        equipmentLimit: 10000,
        monthlyPriceXof: 0,
      },
    };
    const html = buildBrandedInvoiceHtml(
      { ...inv, companyId: companyMeta.id },
      client.name,
      companyMeta,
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
      company: companyMeta,
    });
  };

  const filteredHistory =
    historyFilter === 'all'
      ? history
      : history.filter((h) => h.category === historyFilter);

  const tabs: Array<{ id: ClientDetailTab; label: string; count?: number }> = [
    { id: 'summary', label: t('clients.tabSummary') },
    { id: 'history', label: t('clients.tabHistory'), count: history.length },
    { id: 'equipments', label: t('clients.tabEquipments'), count: equipments.length },
    { id: 'contracts', label: t('clients.tabContracts'), count: contracts.length },
    { id: 'invoices', label: t('clients.tabInvoices'), count: invoices.length },
  ];

  return (
    <div className="space-y-6">
      {/* Top Return & Account Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
          <span>{t('clients.backToList')}</span>
        </button>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-[#64748B]">{t('clients.switchClient')}</span>
          <select
            aria-label={t('clients.switchClient')}
            value={client.id}
            onChange={(e) => {
              const next = allClients.find((c) => c.id === e.target.value);
              if (next) {
                setNotesDraft(next.accountNotes);
                setEditingNotes(false);
                onSelectClient(next.id);
              }
            }}
            className="rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
          >
            {allClients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.code})
              </option>
            ))}
          </select>
          {onDeleteClient && (
            <button
              type="button"
              onClick={() => {
                onDeleteClient(client.id);
                onBack();
              }}
              className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]"
            >
              {t('common.delete')}
            </button>
          )}
        </div>
      </div>

      {/* Client Account Header Card */}
      <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
        <div className="p-6 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span className="font-mono font-medium text-[#D95200]">
                {client.code}
              </span>
              <span aria-hidden="true">·</span>
              <span>{client.industry}</span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-medium ${
                  client.status === 'Actif'
                    ? 'text-[#16A34A]'
                    : client.status === 'Sous surveillance'
                      ? 'text-[#D97706]'
                      : 'text-[#64748B]'
                }`}
              >
                {client.status === 'Sous surveillance'
                  ? t('common.underWatch')
                  : client.status === 'Inactif'
                    ? t('common.inactive')
                    : translateValue(client.status)}
              </span>
            </div>

            <h1 className="font-display text-2xl font-semibold text-[#0F172A]">
              {client.name}
            </h1>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#475569] pt-1">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#64748B]" />
                {client.address}, {client.city} ({client.country})
              </span>
              <span className="font-mono text-[#64748B]">{client.taxId}</span>
            </div>
          </div>

          <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4 min-w-[260px] space-y-1.5 text-xs">
            <div className="text-[#64748B]">{t('clients.decisionContact')}</div>
            <div className="font-semibold text-[#0F172A]">
              {client.primaryContact.name} ·{' '}
              <span className="font-normal text-[#475569]">
                {client.primaryContact.role}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[#334155]">
              <Mail className="h-3.5 w-3.5 text-[#64748B]" />
              <span>{client.primaryContact.email}</span>
            </div>
            <div className="flex items-center gap-2 text-[#334155] font-mono tabular-nums">
              <Phone className="h-3.5 w-3.5 text-[#64748B]" />
              <span>{client.primaryContact.phone}</span>
            </div>
          </div>
        </div>

        {/* Account KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-[#DDE3EA] divide-y lg:divide-y-0 sm:divide-x rtl:divide-x-reverse divide-[#DDE3EA]">
          <div className="p-4">
            <div className="text-xs text-[#64748B]">{t('clients.cumulYtd')}</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#0F172A] tabular-nums">
              {formatMoney(client.totalRevenueYtdXof)}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-[#64748B]">
              {t('clients.kpiReceivables')}
            </div>
            <div
              className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                client.openBalanceXof > 0 ? 'text-[#D97706]' : 'text-[#16A34A]'
              }`}
            >
              {formatMoney(client.openBalanceXof)}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-[#64748B]">{t('clients.linkedAssets')}</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#0F172A] tabular-nums">
              {equipments.length}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-[#64748B]">{t('clients.avgSla')}</div>
            <div className="mt-1 font-mono text-lg font-semibold text-[#16A34A] tabular-nums">
              {client.slaScorePct.toFixed(1)} %
            </div>
          </div>
        </div>
      </section>

      {/* Sub-navigation Tabs */}
      <div
        role="tablist"
        aria-label={t('clients.tabSummary')}
        className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#FFFFFF] border border-[#DDE3EA] w-fit"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {tab.label}
              {typeof tab.count === 'number' && (
                <span
                  className={`ms-1.5 font-mono tabular-nums ${
                    active ? 'text-white/80' : 'text-[#94A3B8]'
                  }`}
                >
                  ({tab.count})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1 : SYNTHÈSE */}
      {activeTab === 'summary' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                {t('clients.notesTitle')}
              </h2>
              {!editingNotes ? (
                <button
                  type="button"
                  onClick={() => {
                    setNotesDraft(client.accountNotes);
                    setEditingNotes(true);
                  }}
                  className="text-xs font-medium text-[#D95200] hover:underline"
                >
                  {t('common.edit')}
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingNotes(false)}
                    className="text-xs text-[#64748B] hover:text-[#0F172A]"
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveNotes}
                    className="rounded bg-[#0B1F3A] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#16345E]"
                  >
                    {t('common.save')}
                  </button>
                </div>
              )}
            </div>

            {editingNotes ? (
              <textarea
                rows={4}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] p-3 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
            ) : (
              <p className="text-sm text-[#334155] leading-relaxed">
                {client.accountNotes}
              </p>
            )}

            <div className="pt-4 border-t border-[#E2E8F0] grid grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-[#64748B]">{t('clients.relationStart')}</div>
                <div className="mt-0.5 font-medium text-[#0F172A]">
                  {client.createdAt}
                </div>
              </div>
              <div>
                <div className="text-[#64748B]">{t('clients.taxId')}</div>
                <div className="mt-0.5 font-mono text-[#0F172A]">
                  {client.taxId}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                {t('clients.recentActivity')}
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className="text-xs font-medium text-[#D95200] hover:underline"
              >
                {t('common.viewAll')}
              </button>
            </div>

            {history.length === 0 ? (
              <p className="text-xs text-[#64748B]">{t('clients.noEvents')}</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {history.slice(0, 4).map((entry) => (
                  <div key={entry.id} className="py-3 first:pt-0 last:pb-0 space-y-1 text-xs">
                    <div className="flex items-center justify-between text-[#64748B]">
                      <span className="font-mono text-[#D95200]">
                        {entry.reference}
                      </span>
                      <span className="tabular-nums">{entry.date}</span>
                    </div>
                    <div className="font-medium text-[#0F172A]">
                      {entry.summary}
                    </div>
                    <div className="text-[#475569]">
                      {entry.actor} · {entry.outcome}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2 : HISTORIQUE */}
      {activeTab === 'history' && (
        <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DDE3EA] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                {t('clients.fullHistoryTitle')}
              </h2>
              <p className="text-xs text-[#64748B]">
                {t('clients.fullHistorySub')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#F4F6F9] border border-[#E2E8F0]">
              {['all', 'Intervention', 'Préventif', 'Contrat', 'Facturation'].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setHistoryFilter(cat)}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                      historyFilter === cat
                        ? 'bg-[#FFFFFF] text-[#0F172A] shadow-2xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {cat === 'all' ? t('common.all') : cat}
                  </button>
                ),
              )}
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B]">
              {t('clients.noEvents')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">{t('clients.colDate')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('common.reference')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('clients.colCategory')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('clients.colDesc')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('clients.colActor')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('clients.colOutcome')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredHistory.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-[#64748B] tabular-nums">
                        {item.date}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono font-medium text-[#D95200]">
                        {item.reference}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[#334155]">
                        {item.category}
                      </td>
                      <td className="px-4 py-3 text-[#0F172A] max-w-md">
                        {item.summary}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[#475569]">
                        {item.actor}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-medium text-[#0F172A]">
                        {item.outcome}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 3 : ÉQUIPEMENTS */}
      {activeTab === 'equipments' && (
        <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DDE3EA] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                {t('clients.installedFleet')}
              </h2>
              <p className="text-xs text-[#64748B]">{client.name}</p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddEquip(!showAddEquip)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t('clients.addEquipment')}</span>
            </button>
          </div>

          {showAddEquip && (
            <form
              onSubmit={handleCreateEquipment}
              className="p-4 border-b border-[#DDE3EA] bg-[#F8FAFC] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end text-xs"
            >
              <div className="space-y-1">
                <label className="block font-medium text-[#334155]">
                  {t('clients.eqDesignation')}
                </label>
                <input
                  type="text"
                  required
                  value={eqName}
                  onChange={(e) => setEqName(e.target.value)}
                  placeholder="Ex : Pompe Grundfos CR-45"
                  className="w-full rounded border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-medium text-[#334155]">
                  {t('clients.eqCategory')}
                </label>
                <input
                  type="text"
                  value={eqCategory}
                  onChange={(e) => setEqCategory(e.target.value)}
                  className="w-full rounded border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-medium text-[#334155]">
                  {t('clients.eqLocation')}
                </label>
                <input
                  type="text"
                  value={eqLocation}
                  onChange={(e) => setEqLocation(e.target.value)}
                  placeholder="Ex : Atelier B"
                  className="w-full rounded border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="rounded bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#16345E]"
                >
                  {t('common.save')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddEquip(false)}
                  className="rounded border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#475569]"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          )}

          {equipments.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B]">
              {t('clients.eqNone')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Tag</th>
                    <th className="px-4 py-2.5 font-medium">{t('common.equipment')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('clients.eqLocation')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('common.criticality')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('common.meter')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('client.lastVisit')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('common.status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {equipments.map((eq) => (
                    <tr key={eq.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3 font-mono font-medium text-[#D95200] whitespace-nowrap">
                        {eq.assetTag}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#0F172A]">
                          {eq.name}
                        </div>
                        <div className="text-[#64748B]">{eq.category}</div>
                      </td>
                      <td className="px-4 py-3 text-[#334155] whitespace-nowrap">
                        {eq.location}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-medium text-[#334155]">
                        {eq.criticality}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#0F172A] tabular-nums whitespace-nowrap">
                        {eq.meterReading}
                      </td>
                      <td className="px-4 py-3 text-[#64748B] tabular-nums whitespace-nowrap">
                        {eq.lastServiceDate}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            eq.status === 'Opérationnel'
                              ? 'text-[#16A34A]'
                              : eq.status === 'En maintenance'
                                ? 'text-[#D95200]'
                                : 'text-[#DC2626]'
                          }`}
                        >
                          {translateValue(eq.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 4 : CONTRATS */}
      {activeTab === 'contracts' && (
        <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DDE3EA]">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              {t('clients.contractsTitle')}
            </h2>
          </div>

          {contracts.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B]">
              {t('clients.contractsNone')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">{t('common.reference')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('dash.contractsColType')}</th>
                    <th className="px-4 py-2.5 font-medium text-end">
                      {t('clients.colEquipments')}
                    </th>
                    <th className="px-4 py-2.5 font-medium text-end">
                      {t('dash.contractsColMonthly')}
                    </th>
                    <th className="px-4 py-2.5 font-medium text-end">SLA</th>
                    <th className="px-4 py-2.5 font-medium">{t('admin.colDueAt')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('common.status')}</th>
                    <th className="px-4 py-2.5 font-medium text-end">{t('common.action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {contracts.map((ctr) => (
                    <tr key={ctr.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3 font-mono font-medium text-[#D95200] whitespace-nowrap">
                        {ctr.contractNumber}
                      </td>
                      <td className="px-4 py-3 text-[#0F172A] whitespace-nowrap">
                        {ctr.contractType}
                      </td>
                      <td className="px-4 py-3 text-end font-mono tabular-nums">
                        {ctr.coveredEquipments}
                      </td>
                      <td className="px-4 py-3 text-end font-mono font-medium text-[#0F172A] tabular-nums whitespace-nowrap">
                        {formatMoney(ctr.monthlyValueXof)}
                      </td>
                      <td className="px-4 py-3 text-end font-mono tabular-nums">
                        {ctr.slaCompliancePct.toFixed(1)} %
                      </td>
                      <td className="px-4 py-3 text-[#475569] tabular-nums whitespace-nowrap">
                        {ctr.renewalDate}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            ctr.status === 'Actif'
                              ? 'text-[#16A34A]'
                              : 'text-[#D97706]'
                          }`}
                        >
                          {translateValue(ctr.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-end whitespace-nowrap">
                        {ctr.status === 'À renouveler' ? (
                          <button
                            type="button"
                            onClick={() => onRenewContract(ctr.id)}
                            className="rounded border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#D95200] hover:border-[#FF6B00]"
                          >
                            {t('common.renew')}
                          </button>
                        ) : (
                          <span className="text-[#64748B]">
                            {t('common.inForce')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 5 : FACTURES */}
      {activeTab === 'invoices' && (
        <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DDE3EA] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                {t('clients.invoicesTitle')}
              </h2>
              <p className="text-xs text-[#64748B]">{client.name}</p>
            </div>
            <div className="text-xs font-mono text-[#0F172A] tabular-nums">
              {t('clients.remainingBalance')} {formatMoney(client.openBalanceXof)}
            </div>
          </div>

          {invoices.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B]">
              {t('clients.noEvents')}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">{t('admin.colInvoiceNo')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('admin.colContractRef')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('admin.colIssuedAt')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('admin.colDueAt')}</th>
                    <th className="px-4 py-2.5 font-medium text-end">
                      {t('docs.subtotal')}
                    </th>
                    <th className="px-4 py-2.5 font-medium text-end">
                      {t('docs.totalTtc')}
                    </th>
                    <th className="px-4 py-2.5 font-medium">{t('common.status')}</th>
                    <th className="px-4 py-2.5 font-medium text-end">{t('common.action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3 font-mono font-medium text-[#D95200] whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#64748B] whitespace-nowrap">
                        {inv.contractRef}
                      </td>
                      <td className="px-4 py-3 text-[#475569] tabular-nums whitespace-nowrap">
                        {inv.issuedAt}
                      </td>
                      <td className="px-4 py-3 text-[#475569] tabular-nums whitespace-nowrap">
                        {inv.dueAt}
                      </td>
                      <td className="px-4 py-3 text-end font-mono text-[#475569] tabular-nums whitespace-nowrap">
                        {formatMoney(inv.subtotalXof)}
                      </td>
                      <td className="px-4 py-3 text-end font-mono font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                        {formatMoney(inv.totalXof)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            inv.status === 'Payée'
                              ? 'text-[#16A34A]'
                              : inv.status === 'En retard'
                                ? 'text-[#DC2626]'
                                : 'text-[#D97706]'
                          }`}
                        >
                          {translateValue(inv.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handlePrintInvoice(inv)}
                            className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-[#FFFFFF] px-2 py-1 text-xs font-medium text-[#334155] hover:border-[#FF6B00] hover:text-[#D95200]"
                          >
                            <Printer className="h-3 w-3" />
                            <span>PDF</span>
                          </button>
                          {inv.status !== 'Payée' ? (
                            <button
                              type="button"
                              onClick={() => onMarkInvoicePaid(inv.id)}
                              className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#0F766E] hover:border-[#0F766E]"
                            >
                              <Check className="h-3 w-3" />
                              <span>{t('common.markPaid')}</span>
                            </button>
                          ) : (
                            <span className="text-[#64748B]">
                              {t('common.settled')}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
