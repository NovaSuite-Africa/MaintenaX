import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';
import type { ScopedClient, ScopedContract } from '../../core/saas-store';
import type { EnterpriseContract } from '../../data/enterprise-dashboard-data';

interface ContractsPanelProps {
  contracts: EnterpriseContract[];
  clients?: ScopedClient[];
  searchQuery: string;
  onRenewContract: (id: string) => void;
  onCreateContract?: (
    contract: Omit<ScopedContract, 'id' | 'companyId'> & { clientId: string },
  ) => void;
  onDeleteContract?: (id: string) => void;
  onOpenAllContracts?: () => void;
}

type ContractFilter = 'all' | 'Actif' | 'À renouveler';

export function ContractsPanel({
  contracts,
  clients = [],
  searchQuery,
  onRenewContract,
  onCreateContract,
  onDeleteContract,
  onOpenAllContracts,
}: ContractsPanelProps) {
  const { t, translateValue } = useI18n();
  const { formatMoney, currency } = useCurrency();
  const [filter, setFilter] = useState<ContractFilter>('all');
  const [showCreate, setShowCreate] = useState(false);

  const [clientId, setClientId] = useState(clients[0]?.id ?? '');
  const [contractType, setContractType] =
    useState<EnterpriseContract['contractType']>('Gold 24/7');
  const [coveredEquipments, setCoveredEquipments] = useState(5);
  const [monthlyValueXof, setMonthlyValueXof] = useState(350000);
  const [renewalDate, setRenewalDate] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  });

  const q = searchQuery.trim().toLowerCase();

  const filtered = contracts.filter((c) => {
    const statusOk = filter === 'all' || c.status === filter;
    const queryOk =
      !q ||
      c.contractNumber.toLowerCase().includes(q) ||
      c.clientName.toLowerCase().includes(q) ||
      c.sector.toLowerCase().includes(q);
    return statusOk && queryOk;
  });

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!onCreateContract) return;
    const targetClient = clients.find((c) => c.id === clientId) ?? clients[0];
    if (!targetClient) return;
    const yr = new Date().getFullYear();
    const seq = Math.floor(100 + Math.random() * 899);
    onCreateContract({
      clientId: targetClient.id,
      contractNumber: `CTR-${yr}-0${seq}`,
      clientName: targetClient.name,
      sector: targetClient.industry,
      contractType,
      coveredEquipments: Math.max(1, Number(coveredEquipments) || 1),
      monthlyValueXof: Math.max(0, Number(monthlyValueXof) || 0),
      slaCompliancePct: 100,
      renewalDate,
      daysUntilRenewal: 365,
      status: 'Actif',
    });
    setShowCreate(false);
  };

  return (
    <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] flex flex-col">
      <div className="px-5 py-4 border-b border-[#DDE3EA] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            {t('dash.contractsTitle')}
          </h2>
          <p className="text-xs text-[#64748B]">{t('dash.contractsSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-md bg-[#F4F6F9] border border-[#E2E8F0]">
            {(
              [
                { id: 'all', label: t('common.all') },
                { id: 'Actif', label: t('common.actives') },
                { id: 'À renouveler', label: t('common.toRenew') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-[#FFFFFF] text-[#0F172A] shadow-2xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {onCreateContract && (
            <button
              type="button"
              onClick={() => setShowCreate((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-md bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#16345E] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nouveau contrat</span>
            </button>
          )}

          {onOpenAllContracts && (
            <button
              type="button"
              onClick={onOpenAllContracts}
              className="text-xs font-medium text-[#D95200] hover:underline whitespace-nowrap"
            >
              {t('dash.contractsPortfolioLink')}
            </button>
          )}
        </div>
      </div>

      {showCreate && onCreateContract && (
        <form
          onSubmit={handleCreateSubmit}
          className="p-5 bg-[#F8FAFC] border-b border-[#DDE3EA] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs"
        >
          <select
            value={clientId || clients[0]?.id || ''}
            onChange={(e) => setClientId(e.target.value)}
            required
            className="rounded-md border border-[#CBD5E1] bg-white px-3 py-2"
          >
            {clients.length === 0 ? (
              <option value="">Aucun client disponible</option>
            ) : (
              clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))
            )}
          </select>

          <select
            value={contractType}
            onChange={(e) =>
              setContractType(
                e.target.value as EnterpriseContract['contractType'],
              )
            }
            className="rounded-md border border-[#CBD5E1] bg-white px-3 py-2"
          >
            <option value="Gold 24/7">Gold 24/7</option>
            <option value="Silver">Silver</option>
            <option value="Bronze">Bronze</option>
          </select>

          <input
            type="number"
            min={1}
            value={coveredEquipments}
            onChange={(e) => setCoveredEquipments(Number(e.target.value))}
            placeholder="Nb équipements"
            className="rounded-md border border-[#CBD5E1] bg-white px-3 py-2 font-mono"
          />

          <input
            type="number"
            min={0}
            value={monthlyValueXof}
            onChange={(e) => setMonthlyValueXof(Number(e.target.value))}
            placeholder={`Mensualité (${currency})`}
            className="rounded-md border border-[#CBD5E1] bg-white px-3 py-2 font-mono"
          />

          <div className="flex gap-2">
            <input
              type="date"
              value={renewalDate}
              onChange={(e) => setRenewalDate(e.target.value)}
              className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-2 font-mono"
            />
            <button
              type="submit"
              disabled={clients.length === 0}
              className="rounded-md bg-[#FF6B00] px-3.5 py-2 font-semibold text-white hover:bg-[#E05800] whitespace-nowrap disabled:opacity-50"
            >
              Créer
            </button>
          </div>
        </form>
      )}

      {filtered.length === 0 ? (
        <div className="p-8 text-center text-xs text-[#64748B]">
          {t('dash.contractsNone')}
        </div>
      ) : (
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-start text-xs">
            <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-medium">
                  {t('dash.contractsColClient')}
                </th>
                <th className="px-4 py-2.5 font-medium">
                  {t('dash.contractsColType')}
                </th>
                <th className="px-4 py-2.5 font-medium text-end">
                  {t('dash.contractsColMonthly')}
                </th>
                <th className="px-4 py-2.5 font-medium">{t('admin.colDueAt')}</th>
                <th className="px-4 py-2.5 font-medium">{t('common.status')}</th>
                <th className="px-4 py-2.5 font-medium text-end">
                  {t('common.action')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((contract) => (
                <tr key={contract.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#0F172A]">
                      {contract.clientName}
                    </div>
                    <div className="font-mono text-[11px] text-[#64748B]">
                      {contract.contractNumber} · {contract.coveredEquipments}{' '}
                      {t('dash.contractsColAssets')}
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-[#334155]">
                    {contract.contractType}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-end font-mono font-medium text-[#0F172A] tabular-nums">
                    {formatMoney(contract.monthlyValueXof)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-[#475569] tabular-nums">
                    {contract.renewalDate}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`font-medium ${
                        contract.status === 'Actif'
                          ? 'text-[#16A34A]'
                          : contract.status === 'À renouveler'
                            ? 'text-[#D97706]'
                            : 'text-[#64748B]'
                      }`}
                    >
                      {translateValue(contract.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-end">
                    <div className="inline-flex items-center gap-2">
                      {contract.status === 'À renouveler' ? (
                        <button
                          type="button"
                          onClick={() => onRenewContract(contract.id)}
                          className="rounded border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#D95200] hover:border-[#FF6B00]"
                        >
                          {t('common.renew')}
                        </button>
                      ) : (
                        <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                          SLA {contract.slaCompliancePct.toFixed(1)} %
                        </span>
                      )}
                      {onDeleteContract && (
                        <button
                          type="button"
                          title={t('common.delete')}
                          onClick={() => onDeleteContract(contract.id)}
                          className="rounded border border-[#CBD5E1] bg-white p-1 text-[#DC2626] hover:border-[#DC2626]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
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
  );
}
