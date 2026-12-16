import { useState } from 'react';
import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';
import { EnterpriseContract } from '../../data/enterprise-dashboard-data';

interface ContractsPanelProps {
  contracts: EnterpriseContract[];
  searchQuery: string;
  onRenewContract: (id: string) => void;
  onOpenAllContracts?: () => void;
}

type ContractFilter = 'all' | 'Actif' | 'À renouveler';

export function ContractsPanel({
  contracts,
  searchQuery,
  onRenewContract,
  onOpenAllContracts,
}: ContractsPanelProps) {
  const { t, translateValue } = useI18n();
  const { formatMoney } = useCurrency();
  const [filter, setFilter] = useState<ContractFilter>('all');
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

  return (
    <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] flex flex-col">
      <div className="px-5 py-4 border-b border-[#DDE3EA] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            {t('dash.contractsTitle')}
          </h2>
          <p className="text-xs text-[#64748B]">{t('dash.contractsSubtitle')}</p>
        </div>

        <div className="flex items-center gap-3">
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
