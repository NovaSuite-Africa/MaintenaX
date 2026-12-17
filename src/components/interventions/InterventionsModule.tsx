import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';
import type {
  ScopedInventoryItem,
  TenantCompanyRecord,
} from '../../core/saas-store';
import { EnterpriseTechnician } from '../../data/enterprise-dashboard-data';
import {
  WORKFLOW_STAGES,
  WorkflowIntervention,
  WorkflowStageId,
} from '../../data/interventions-workflow-data';
import { InterventionWorkflowView } from './InterventionWorkflowView';

interface InterventionsModuleProps {
  interventions: WorkflowIntervention[];
  technicians: EnterpriseTechnician[];
  inventory?: ScopedInventoryItem[];
  company?: TenantCompanyRecord;
  initialSelectedId?: string | null;
  globalSearchQuery: string;
  onUpdateIntervention: (
    id: string,
    updater: (prev: WorkflowIntervention) => WorkflowIntervention,
  ) => void;
  onEmitInvoice: (
    intervention: WorkflowIntervention,
    invoiceNumber: string,
    subtotalXof: number,
    taxXof: number,
    totalXof: number,
  ) => void;
  onConsumeInventoryPart?: (sku: string, qty: number) => void;
}

export function InterventionsModule({
  interventions,
  technicians,
  inventory = [],
  company,
  initialSelectedId = null,
  globalSearchQuery,
  onUpdateIntervention,
  onEmitInvoice,
  onConsumeInventoryPart,
}: InterventionsModuleProps) {
  const { t } = useI18n();
  const { formatMoney } = useCurrency();

  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [stageFilter, setStageFilter] = useState<WorkflowStageId | 'all'>('all');
  const [localSearch, setLocalSearch] = useState('');

  useEffect(() => {
    if (initialSelectedId) {
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId]);

  const stageLabelMap: Record<
    WorkflowStageId,
    { short: string; label: string }
  > = {
    nouvelle: { short: t('wf.s1Short'), label: t('wf.s1Label') },
    assignation: { short: t('wf.s2Short'), label: t('wf.s2Label') },
    deplacement: { short: t('wf.s3Short'), label: t('wf.s3Label') },
    intervention: { short: t('wf.s4Short'), label: t('wf.s4Label') },
    rapport: { short: t('wf.s5Short'), label: t('wf.s5Label') },
    signature: { short: t('wf.s6Short'), label: t('wf.s6Label') },
    facturation: { short: t('wf.s7Short'), label: t('wf.s7Label') },
  };

  const q = (localSearch || globalSearchQuery).trim().toLowerCase();

  const filtered = useMemo(() => {
    return interventions.filter((item) => {
      const stageOk = stageFilter === 'all' || item.stage === stageFilter;
      const queryOk =
        !q ||
        item.reference.toLowerCase().includes(q) ||
        item.clientName.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.equipmentName.toLowerCase().includes(q) ||
        item.technicianName.toLowerCase().includes(q);
      return stageOk && queryOk;
    });
  }, [interventions, stageFilter, q]);

  const selectedIntervention =
    interventions.find((i) => i.id === selectedId) ?? null;

  if (selectedIntervention) {
    return (
      <InterventionWorkflowView
        key={selectedIntervention.id}
        intervention={selectedIntervention}
        technicians={technicians}
        inventory={inventory}
        company={company}
        onBack={() => setSelectedId(null)}
        onUpdateIntervention={onUpdateIntervention}
        onEmitInvoice={onEmitInvoice}
        onConsumeInventoryPart={onConsumeInventoryPart}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* 7-Stage Pipeline Overview Strip */}
      <section
        aria-label={t('wf.colStage')}
        className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] divide-y sm:divide-y-0 sm:divide-x rtl:divide-x-reverse divide-[#DDE3EA] overflow-hidden"
      >
        <button
          type="button"
          onClick={() => setStageFilter('all')}
          className={`p-3.5 text-start transition-colors ${
            stageFilter === 'all' ? 'bg-[#FFF7ED]' : 'hover:bg-[#F8FAFC]'
          }`}
        >
          <div className="text-[11px] font-medium text-[#64748B]">
            {t('common.allFem')}
          </div>
          <div className="mt-1 font-mono text-lg font-semibold text-[#0F172A] tabular-nums">
            {interventions.length}
          </div>
        </button>

        {WORKFLOW_STAGES.map((stage) => {
          const count = interventions.filter((i) => i.stage === stage.id).length;
          const active = stageFilter === stage.id;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setStageFilter(stage.id)}
              className={`p-3.5 text-start transition-colors ${
                active ? 'bg-[#FFF7ED]' : 'hover:bg-[#F8FAFC]'
              }`}
            >
              <div className="text-[11px] font-medium text-[#64748B] truncate">
                {stage.order}. {stageLabelMap[stage.id].short}
              </div>
              <div
                className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
                  active ? 'text-[#D95200]' : 'text-[#0F172A]'
                }`}
              >
                {count}
              </div>
            </button>
          );
        })}
      </section>

      {/* Interventions Table */}
      <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DDE3EA] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              {t('wf.queueTitle')}
            </h2>
            <p className="text-xs text-[#64748B]">{t('wf.queueSub')}</p>
          </div>

          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute start-3 h-3.5 w-3.5 text-[#64748B]" />
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder={t('wf.searchPlaceholder')}
              aria-label={t('wf.searchPlaceholder')}
              className="w-64 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 ps-8 pe-3 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:border-[#FF6B00] focus:bg-[#FFFFFF] focus:outline-none"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="text-sm font-medium text-[#0F172A]">
              {t('wf.noneAtStage')}
            </div>
            <p className="text-xs text-[#64748B]">{t('wf.noneAtStageSub')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">{t('common.reference')}</th>
                  <th className="px-4 py-2.5 font-medium">{t('dash.colClientEquip')}</th>
                  <th className="px-4 py-2.5 font-medium">{t('common.technician')}</th>
                  <th className="px-4 py-2.5 font-medium">{t('wf.colStage')}</th>
                  <th className="px-4 py-2.5 font-medium">SLA</th>
                  <th className="px-4 py-2.5 font-medium text-end">
                    {t('wf.colAmount')}
                  </th>
                  <th className="px-4 py-2.5 font-medium text-end">{t('common.action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((item) => {
                  const stageMeta = WORKFLOW_STAGES.find(
                    (s) => s.id === item.stage,
                  );
                  return (
                    <tr
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                      className="cursor-pointer hover:bg-[#F8FAFC] transition-colors"
                    >
                      <td className="px-4 py-3 font-mono font-medium text-[#D95200] whitespace-nowrap">
                        {item.reference}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#0F172A]">
                          {item.clientName} · {item.siteCity}
                        </div>
                        <div className="text-[#64748B] truncate max-w-[280px]">
                          {item.title} ({item.assetTag})
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[#0F172A]">
                        {item.technicianName}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-mono text-[#D95200] font-medium">
                          {stageMeta?.order}/7
                        </span>
                        <span aria-hidden="true" className="mx-1.5 text-[#94A3B8]">
                          ·
                        </span>
                        <span className="font-medium text-[#0F172A]">
                          {stageLabelMap[item.stage].label}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-[#475569] tabular-nums">
                        {item.slaDeadline}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-end font-mono font-medium text-[#0F172A] tabular-nums">
                        {formatMoney(item.estimatedRevenueXof)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-end">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(item.id);
                          }}
                          className="rounded border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#D95200] hover:border-[#FF6B00]"
                        >
                          {t('wf.openBtn')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
