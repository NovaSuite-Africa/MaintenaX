import { AlertTriangle, CheckCircle2, Clock, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';
import {
  EnterpriseIntervention,
  EnterpriseTechnician,
  InterventionStatus,
} from '../../data/enterprise-dashboard-data';

interface InterventionsTablePanelProps {
  interventions: EnterpriseIntervention[];
  technicians: EnterpriseTechnician[];
  searchQuery: string;
  compact?: boolean;
  onUpdateStatus: (id: string, nextStatus: InterventionStatus) => void;
  onAssignTechnician: (id: string, technicianId: string) => void;
  onOpenAllInterventions?: () => void;
  onOpenWorkflow?: (id: string) => void;
}

type StatusFilter = 'all' | 'urgent' | 'En cours' | 'Planifiée' | 'Clôturée';

export function InterventionsTablePanel({
  interventions,
  technicians,
  searchQuery,
  compact = false,
  onUpdateStatus,
  onAssignTechnician,
  onOpenAllInterventions,
  onOpenWorkflow,
}: InterventionsTablePanelProps) {
  const { t, translateValue } = useI18n();
  const { formatMoney } = useCurrency();

  const [filter, setFilter] = useState<StatusFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filterTabs: Array<{ id: StatusFilter; label: string }> = [
    { id: 'all', label: t('common.allFem') },
    { id: 'urgent', label: t('dash.urgentAndLate') },
    { id: 'En cours', label: t('common.inProgress') },
    { id: 'Planifiée', label: t('dash.plannedPlural') },
    { id: 'Clôturée', label: t('dash.closedPlural') },
  ];

  const renderStatusText = (status: InterventionStatus) => {
    switch (status) {
      case 'En retard':
        return (
          <span className="inline-flex items-center gap-1.5 font-medium text-[#DC2626]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{translateValue(status)}</span>
          </span>
        );
      case 'En cours':
        return (
          <span className="inline-flex items-center gap-1.5 font-medium text-[#D95200]">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>{translateValue(status)}</span>
          </span>
        );
      case 'Clôturée':
        return (
          <span className="inline-flex items-center gap-1.5 font-medium text-[#16A34A]">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>{translateValue(status)}</span>
          </span>
        );
      case 'Ouverte':
        return (
          <span className="font-medium text-[#D97706]">
            {translateValue(status)}
          </span>
        );
      default:
        return (
          <span className="font-medium text-[#475569]">
            {translateValue(status)}
          </span>
        );
    }
  };

  const q = searchQuery.trim().toLowerCase();

  const filtered = useMemo(() => {
    const list = interventions.filter((item) => {
      const statusMatch =
        filter === 'all'
          ? true
          : filter === 'urgent'
            ? item.priority === 'Urgente' || item.status === 'En retard'
            : item.status === filter;

      const queryMatch =
        !q ||
        item.reference.toLowerCase().includes(q) ||
        item.clientName.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.technicianName.toLowerCase().includes(q) ||
        item.assetTag.toLowerCase().includes(q);

      return statusMatch && queryMatch;
    });

    return compact ? list.slice(0, 6) : list;
  }, [interventions, filter, q, compact]);

  const selectedItem =
    interventions.find((i) => i.id === selectedId) ?? null;

  return (
    <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF]">
      <div className="px-5 py-4 border-b border-[#DDE3EA] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            {t('dash.tableTitle')}
          </h2>
          <p className="text-xs text-[#64748B]">{t('dash.tableSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-md bg-[#F4F6F9] border border-[#E2E8F0]">
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-[#FFFFFF] text-[#0F172A] shadow-2xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {onOpenAllInterventions && (
            <button
              type="button"
              onClick={onOpenAllInterventions}
              className="text-xs font-medium text-[#D95200] hover:underline whitespace-nowrap shrink-0"
            >
              {t('common.showAll')}
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 text-center space-y-2">
          <div className="text-sm font-medium text-[#0F172A]">
            {t('dash.noMatchTitle')}
          </div>
          <p className="text-xs text-[#64748B]">{t('dash.noMatchSub')}</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-medium">{t('common.reference')}</th>
                <th className="px-4 py-2.5 font-medium">{t('dash.colClientEquip')}</th>
                <th className="px-4 py-2.5 font-medium">{t('dash.colTypePrio')}</th>
                <th className="px-4 py-2.5 font-medium">{t('common.technician')}</th>
                <th className="px-4 py-2.5 font-medium">{t('common.slaDeadline')}</th>
                <th className="px-4 py-2.5 font-medium">{t('common.status')}</th>
                <th className="px-4 py-2.5 font-medium text-end">
                  {t('dash.colEstimatedAmount')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((item) => {
                const isSelected = selectedId === item.id;
                return (
                  <tr
                    key={item.id}
                    onClick={() =>
                      setSelectedId(isSelected ? null : item.id)
                    }
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#FFF7ED]/60' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <td className="px-4 py-3 font-mono font-medium text-[#D95200] whitespace-nowrap">
                      {item.reference}
                    </td>
                    <td className="px-4 py-3 min-w-[220px]">
                      <div className="font-medium text-[#0F172A]">
                        {item.clientName} · {item.siteCity}
                      </div>
                      <div className="text-[#64748B] truncate max-w-[280px]">
                        {item.title} ({item.assetTag})
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#334155]">
                      <span>{item.interventionType}</span>
                      <span aria-hidden="true" className="mx-1.5 text-[#94A3B8]">
                        ·
                      </span>
                      <span
                        className={
                          item.priority === 'Urgente'
                            ? 'font-semibold text-[#DC2626]'
                            : item.priority === 'Haute'
                              ? 'font-medium text-[#D97706]'
                              : 'text-[#475569]'
                        }
                      >
                        {translateValue(item.priority)}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#0F172A]">
                      {item.technicianName}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-[#475569] tabular-nums">
                      {item.slaDeadline}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {renderStatusText(item.status)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-end font-mono font-medium text-[#0F172A] tabular-nums">
                      {formatMoney(item.estimatedRevenueXof)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selectedItem && (
        <div className="px-5 py-4 border-t border-[#DDE3EA] bg-[#F8FAFC] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono font-semibold text-[#D95200]">
                {selectedItem.reference}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#0F172A]">
                {selectedItem.equipmentName}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#64748B]">
                {t('tech.slotLabel')} {selectedItem.scheduledSlot}
              </span>
            </div>
            <div className="text-xs text-[#475569]">{selectedItem.title}</div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <select
              aria-label={t('dash.assignTechOption')}
              value={selectedItem.technicianId ?? ''}
              onChange={(e) =>
                onAssignTechnician(selectedItem.id, e.target.value)
              }
              className="rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
            >
              <option value="">{t('dash.assignTechOption')}</option>
              {technicians.map((tech) => (
                <option key={tech.id} value={tech.id}>
                  {tech.fullName} ({translateValue(tech.status)})
                </option>
              ))}
            </select>

            {selectedItem.status !== 'En cours' &&
              selectedItem.status !== 'Clôturée' && (
                <button
                  type="button"
                  onClick={() => onUpdateStatus(selectedItem.id, 'En cours')}
                  className="rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] whitespace-nowrap"
                >
                  {t('dash.btnStart')}
                </button>
              )}

            {selectedItem.status !== 'Clôturée' && (
              <button
                type="button"
                onClick={() => onUpdateStatus(selectedItem.id, 'Clôturée')}
                className="rounded-md bg-[#0F766E] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0D625B] whitespace-nowrap"
              >
                {t('dash.btnCloseWo')}
              </button>
            )}

            {onOpenWorkflow && (
              <button
                type="button"
                onClick={() => onOpenWorkflow(selectedItem.id)}
                className="rounded-md bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#16345E] whitespace-nowrap"
              >
                {t('wf.openBtn')}
              </button>
            )}

            <button
              type="button"
              onClick={() => setSelectedId(null)}
              aria-label={t('common.close')}
              className="rounded p-1.5 text-[#64748B] hover:bg-[#E2E8F0]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
