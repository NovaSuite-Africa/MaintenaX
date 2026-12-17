import { Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';
import type { TenantCompanyRecord } from '../../core/saas-store';
import {
  ClientEquipmentItem,
  ClientHistoryEntry,
  ClientInvoiceItem,
  ClientStatus,
  EnterpriseClientRecord,
} from '../../data/clients-data';
import { EnterpriseContract } from '../../data/enterprise-dashboard-data';
import { ClientDetailView } from './ClientDetailView';
import { NewClientModal } from './NewClientModal';

interface ClientsModuleProps {
  company?: TenantCompanyRecord;
  clients: EnterpriseClientRecord[];
  equipments: ClientEquipmentItem[];
  history: ClientHistoryEntry[];
  contracts: EnterpriseContract[];
  invoices: ClientInvoiceItem[];
  globalSearchQuery: string;
  onCreateClient: (client: EnterpriseClientRecord) => void;
  onUpdateClientNotes: (clientId: string, notes: string) => void;
  onAddEquipment: (equipment: ClientEquipmentItem) => void;
  onRenewContract: (contractId: string) => void;
  onMarkInvoicePaid: (invoiceId: string) => void;
  onDeleteClient?: (clientId: string) => void;
}

type StatusFilter = 'all' | ClientStatus;

export function ClientsModule({
  company,
  clients,
  equipments,
  history,
  contracts,
  invoices,
  globalSearchQuery,
  onCreateClient,
  onUpdateClientNotes,
  onAddEquipment,
  onRenewContract,
  onMarkInvoicePaid,
  onDeleteClient,
}: ClientsModuleProps) {
  const { t, translateValue } = useI18n();
  const { formatMoney } = useCurrency();

  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [localSearch, setLocalSearch] = useState('');
  const [newModalOpen, setNewModalOpen] = useState(false);

  const combinedQuery = (localSearch || globalSearchQuery).trim().toLowerCase();

  const filteredClients = useMemo(() => {
    return clients.filter((c) => {
      const statusOk = statusFilter === 'all' || c.status === statusFilter;
      const queryOk =
        !combinedQuery ||
        c.name.toLowerCase().includes(combinedQuery) ||
        c.code.toLowerCase().includes(combinedQuery) ||
        c.city.toLowerCase().includes(combinedQuery) ||
        c.industry.toLowerCase().includes(combinedQuery) ||
        c.primaryContact.name.toLowerCase().includes(combinedQuery);
      return statusOk && queryOk;
    });
  }, [clients, statusFilter, combinedQuery]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) ?? null,
    [clients, selectedClientId],
  );

  if (selectedClient) {
    const clientEquipments = equipments.filter(
      (e) => e.clientId === selectedClient.id,
    );
    const clientHistory = history.filter(
      (h) => h.clientId === selectedClient.id,
    );
    const clientContracts = contracts.filter(
      (c) =>
        c.clientName.toLowerCase() === selectedClient.name.toLowerCase(),
    );
    const clientInvoices = invoices.filter(
      (i) => i.clientId === selectedClient.id,
    );

    return (
      <ClientDetailView
        company={company}
        client={selectedClient}
        allClients={clients}
        equipments={clientEquipments}
        history={clientHistory}
        contracts={clientContracts}
        invoices={clientInvoices}
        onBack={() => setSelectedClientId(null)}
        onSelectClient={setSelectedClientId}
        onUpdateNotes={onUpdateClientNotes}
        onAddEquipment={onAddEquipment}
        onRenewContract={onRenewContract}
        onMarkInvoicePaid={onMarkInvoicePaid}
        onDeleteClient={onDeleteClient}
      />
    );
  }

  const totalRevenue = clients.reduce((a, b) => a + b.totalRevenueYtdXof, 0);
  const totalOpenBalance = clients.reduce((a, b) => a + b.openBalanceXof, 0);
  const activeCount = clients.filter((c) => c.status === 'Actif').length;

  return (
    <div className="space-y-6">
      {/* Portfolio KPI Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] divide-y sm:divide-y-0 sm:divide-x rtl:divide-x-reverse divide-[#DDE3EA]">
        <div className="p-4">
          <div className="text-xs text-[#64748B]">{t('clients.kpiAccounts')}</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
            {clients.length}
          </div>
          <div className="mt-1 text-xs text-[#16A34A] tabular-nums">
            {activeCount} {t('clients.kpiActiveUnderContract')}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#64748B]">{t('clients.kpiYtd')}</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
            {formatMoney(totalRevenue)}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            {t('clients.kpiYtdSub')}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#64748B]">{t('clients.kpiReceivables')}</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#D97706] tabular-nums">
            {formatMoney(totalOpenBalance)}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            {t('clients.kpiReceivablesSub')}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#64748B]">{t('clients.kpiEquipments')}</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
            {equipments.length}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">
            {t('clients.kpiSpreadAcross')} {clients.length}{' '}
            {t('clients.kpiAccountsUnit')}
          </div>
        </div>
      </section>

      {/* Client List Table */}
      <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DDE3EA] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#F4F6F9] border border-[#E2E8F0] w-fit">
            {(
              [
                { id: 'all', label: t('common.all') },
                { id: 'Actif', label: t('common.actives') },
                { id: 'Sous surveillance', label: t('common.underWatch') },
                { id: 'Inactif', label: t('common.inactive') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-[#FFFFFF] text-[#0F172A] shadow-2xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute start-3 h-3.5 w-3.5 text-[#64748B]" />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder={t('clients.filterPlaceholder')}
                aria-label={t('clients.filterPlaceholder')}
                className="w-56 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 ps-8 pe-3 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:border-[#FF6B00] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setNewModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 text-[#D95200]" />
              <span>{t('clients.newBtn')}</span>
            </button>
          </div>
        </div>

        {filteredClients.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="text-sm font-medium text-[#0F172A]">
              {t('clients.noneFound')}
            </div>
            <p className="text-xs text-[#64748B]">{t('clients.noneFoundSub')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">
                    {t('clients.colCodeClient')}
                  </th>
                  <th className="px-4 py-2.5 font-medium">
                    {t('clients.colSectorCity')}
                  </th>
                  <th className="px-4 py-2.5 font-medium">
                    {t('clients.colContact')}
                  </th>
                  <th className="px-4 py-2.5 font-medium text-end">
                    {t('clients.colEquipments')}
                  </th>
                  <th className="px-4 py-2.5 font-medium text-end">
                    {t('clients.colAnnualRev')}
                  </th>
                  <th className="px-4 py-2.5 font-medium text-end">
                    {t('clients.colOpenBalance')}
                  </th>
                  <th className="px-4 py-2.5 font-medium">{t('common.status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filteredClients.map((client) => {
                  const eqCount = equipments.filter(
                    (e) => e.clientId === client.id,
                  ).length;

                  return (
                    <tr
                      key={client.id}
                      onClick={() => setSelectedClientId(client.id)}
                      className="cursor-pointer hover:bg-[#F8FAFC] transition-colors"
                    >
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-[#D95200]">
                          {client.name}
                        </div>
                        <div className="font-mono text-[11px] text-[#64748B]">
                          {client.code}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-[#0F172A]">{client.industry}</div>
                        <div className="text-[#64748B]">
                          {client.city} · {client.country}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-[#0F172A]">
                          {client.primaryContact.name}
                        </div>
                        <div className="text-[#64748B]">
                          {client.primaryContact.email}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-end font-mono text-[#0F172A] tabular-nums">
                        {eqCount}
                      </td>
                      <td className="px-4 py-3.5 text-end font-mono font-medium text-[#0F172A] tabular-nums whitespace-nowrap">
                        {formatMoney(client.totalRevenueYtdXof)}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-end font-mono tabular-nums whitespace-nowrap ${
                          client.openBalanceXof > 0
                            ? 'font-medium text-[#D97706]'
                            : 'text-[#64748B]'
                        }`}
                      >
                        {formatMoney(client.openBalanceXof)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <NewClientModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        onCreate={(newCli) => {
          onCreateClient(newCli);
          setSelectedClientId(newCli.id);
        }}
      />
    </div>
  );
}
