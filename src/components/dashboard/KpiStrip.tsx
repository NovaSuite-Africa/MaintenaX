import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';
import {
  EnterpriseContract,
  EnterpriseIntervention,
  EnterprisePeriod,
  EnterpriseTechnician,
  REVENUE_BY_PERIOD,
} from '../../data/enterprise-dashboard-data';

interface KpiStripProps {
  period: EnterprisePeriod;
  interventions: EnterpriseIntervention[];
  technicians: EnterpriseTechnician[];
  contracts: EnterpriseContract[];
}

export function KpiStrip({
  period,
  interventions,
  technicians,
  contracts,
}: KpiStripProps) {
  const { t } = useI18n();
  const { formatMoney } = useCurrency();

  const revenueSeries = REVENUE_BY_PERIOD[period];
  const totalInvoiced = revenueSeries.reduce((acc, p) => acc + p.invoicedXof, 0);
  const totalCollected = revenueSeries.reduce(
    (acc, p) => acc + p.collectedXof,
    0,
  );
  const collectionRate =
    totalInvoiced > 0 ? ((totalCollected / totalInvoiced) * 100).toFixed(1) : '0.0';

  const activeInterventions = interventions.filter(
    (i) => i.status !== 'Clôturée',
  ).length;
  const urgentOrLate = interventions.filter(
    (i) => i.priority === 'Urgente' || i.status === 'En retard',
  ).length;

  const avgSla =
    contracts.length > 0
      ? (
          contracts.reduce((acc, c) => acc + c.slaCompliancePct, 0) /
          contracts.length
        ).toFixed(1)
      : '0.0';

  const avgUtilization =
    technicians.length > 0
      ? Math.round(
          technicians.reduce((acc, tech) => acc + tech.utilizationPct, 0) /
            technicians.length,
        )
      : 0;
  const activeTechs = technicians.filter(
    (tech) => tech.status !== 'Disponible',
  ).length;

  const activeContracts = contracts.filter((c) => c.status !== 'Suspendu');
  const monthlyRecurring = activeContracts.reduce(
    (acc, c) => acc + c.monthlyValueXof,
    0,
  );
  const toRenewCount = contracts.filter(
    (c) => c.status === 'À renouveler',
  ).length;

  return (
    <section
      aria-label="KPI"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] divide-y sm:divide-y-0 sm:divide-x rtl:divide-x-reverse divide-[#DDE3EA]"
    >
      <div className="p-4 space-y-1.5">
        <div className="text-xs font-medium text-[#475569]">
          {t('dash.kpiInvoiced')}
        </div>
        <div className="font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
          {formatMoney(totalInvoiced)}
        </div>
        <div className="flex items-center justify-between text-xs text-[#64748B] tabular-nums">
          <span>
            {t('dash.kpiCollected')} {collectionRate} %
          </span>
          <span className="font-medium text-[#16A34A]">+12,4 %</span>
        </div>
      </div>

      <div className="p-4 space-y-1.5">
        <div className="text-xs font-medium text-[#475569]">
          {t('dash.kpiOpenOrders')}
        </div>
        <div className="font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
          {activeInterventions}
        </div>
        <div className="flex items-center justify-between text-xs text-[#64748B] tabular-nums">
          <span>
            {interventions.length} {t('dash.kpiTotalTracked')}
          </span>
          <span
            className={`font-medium ${
              urgentOrLate > 0 ? 'text-[#D97706]' : 'text-[#16A34A]'
            }`}
          >
            {urgentOrLate} {t('dash.kpiPriorityCount')}
          </span>
        </div>
      </div>

      <div className="p-4 space-y-1.5">
        <div className="text-xs font-medium text-[#475569]">
          {t('dash.kpiGlobalSla')}
        </div>
        <div className="font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
          {avgSla} %
        </div>
        <div className="flex items-center justify-between text-xs text-[#64748B] tabular-nums">
          <span>{t('dash.kpiAvgMttr')}</span>
          <span className="font-medium text-[#16A34A]">
            {t('dash.kpiTarget')}
          </span>
        </div>
      </div>

      <div className="p-4 space-y-1.5">
        <div className="text-xs font-medium text-[#475569]">
          {t('dash.kpiTechLoad')}
        </div>
        <div className="font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
          {avgUtilization} %
        </div>
        <div className="flex items-center justify-between text-xs text-[#64748B] tabular-nums">
          <span>
            {activeTechs} / {technicians.length} {t('dash.kpiInMission')}
          </span>
          <span className="font-medium text-[#D95200]">
            {technicians.length - activeTechs} {t('dash.kpiAvailableShort')}
          </span>
        </div>
      </div>

      <div className="p-4 space-y-1.5">
        <div className="text-xs font-medium text-[#475569]">
          {t('dash.kpiContracts')}
        </div>
        <div className="font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
          {formatMoney(monthlyRecurring)}
        </div>
        <div className="flex items-center justify-between text-xs text-[#64748B] tabular-nums">
          <span>
            {activeContracts.length} {t('dash.kpiContractsPerMonth')}
          </span>
          <span
            className={`font-medium ${
              toRenewCount > 0 ? 'text-[#D97706]' : 'text-[#16A34A]'
            }`}
          >
            {toRenewCount} {t('common.toRenew')}
          </span>
        </div>
      </div>
    </section>
  );
}
