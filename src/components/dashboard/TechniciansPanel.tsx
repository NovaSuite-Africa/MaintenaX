import { useState } from 'react';
import { useI18n } from '../../core/i18n/I18nContext';
import { EnterpriseTechnician } from '../../data/enterprise-dashboard-data';

interface TechniciansPanelProps {
  technicians: EnterpriseTechnician[];
  onOpenAllTechnicians?: () => void;
}

type TechStatusFilter =
  | 'all'
  | 'En intervention'
  | 'Disponible'
  | 'En déplacement';

export function TechniciansPanel({
  technicians,
  onOpenAllTechnicians,
}: TechniciansPanelProps) {
  const { t, translateValue } = useI18n();
  const [statusFilter, setStatusFilter] = useState<TechStatusFilter>('all');

  const filtered =
    statusFilter === 'all'
      ? technicians
      : technicians.filter((tech) => tech.status === statusFilter);

  return (
    <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] flex flex-col">
      <div className="px-5 py-4 border-b border-[#DDE3EA] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            {t('dash.techTitle')}
          </h2>
          <p className="text-xs text-[#64748B]">{t('dash.techSubtitle')}</p>
        </div>

        <div className="flex items-center gap-3">
          <select
            aria-label={t('dash.techAllStatuses')}
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as TechStatusFilter)
            }
            className="rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
          >
            <option value="all">{t('dash.techAllStatuses')}</option>
            <option value="En intervention">{t('common.inIntervention')}</option>
            <option value="Disponible">{t('common.available')}</option>
            <option value="En déplacement">{t('common.inTransit')}</option>
          </select>

          {onOpenAllTechnicians && (
            <button
              type="button"
              onClick={onOpenAllTechnicians}
              className="text-xs font-medium text-[#D95200] hover:underline whitespace-nowrap"
            >
              {t('dash.techTeamsLink')}
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto flex-1">
        <table className="w-full text-start text-xs">
          <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
            <tr>
              <th className="px-4 py-2.5 font-medium">{t('common.technician')}</th>
              <th className="px-4 py-2.5 font-medium">{t('common.status')}</th>
              <th className="px-4 py-2.5 font-medium text-end">
                {t('dash.techActiveCol')}
              </th>
              <th className="px-4 py-2.5 font-medium">{t('dash.techLoadCol')}</th>
              <th className="px-4 py-2.5 font-medium text-end">SLA</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {filtered.map((tech) => (
              <tr key={tech.id} className="hover:bg-[#F8FAFC]">
                <td className="px-4 py-3">
                  <div className="font-medium text-[#0F172A]">
                    {tech.fullName}
                  </div>
                  <div className="text-[#64748B] truncate max-w-[210px]">
                    {tech.specialty} · {tech.zone}
                  </div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <span
                    className={`font-medium ${
                      tech.status === 'Disponible'
                        ? 'text-[#16A34A]'
                        : tech.status === 'En intervention'
                          ? 'text-[#D95200]'
                          : 'text-[#D97706]'
                    }`}
                  >
                    {translateValue(tech.status)}
                  </span>
                </td>
                <td className="px-4 py-3 text-end font-mono text-[#0F172A] tabular-nums">
                  {tech.activeInterventions}
                </td>
                <td className="px-4 py-3 min-w-[110px]">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 rounded-full bg-[#E2E8F0] overflow-hidden">
                      <div
                        style={{ width: `${tech.utilizationPct}%` }}
                        className={`h-full ${
                          tech.utilizationPct >= 85
                            ? 'bg-[#D97706]'
                            : 'bg-[#0B1F3A]'
                        }`}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-[#334155] tabular-nums w-8 text-end">
                      {tech.utilizationPct}%
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-end font-mono text-[#334155] tabular-nums">
                  {tech.slaRatePct.toFixed(1)} %
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
