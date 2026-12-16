import { useState } from 'react';
import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';
import {
  EnterprisePeriod,
  REVENUE_BY_PERIOD,
} from '../../data/enterprise-dashboard-data';

interface RevenueChartPanelProps {
  period: EnterprisePeriod;
  onOpenFullRevenue?: () => void;
}

export function RevenueChartPanel({
  period,
  onOpenFullRevenue,
}: RevenueChartPanelProps) {
  const { t } = useI18n();
  const { formatMoney, formatCompactMoney } = useCurrency();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const series = REVENUE_BY_PERIOD[period];

  const periodLabels: Record<EnterprisePeriod, string> = {
    month: t('dash.periodMonth'),
    quarter: t('dash.periodQuarter'),
    year: t('dash.periodYear'),
  };

  const maxVal = Math.max(...series.map((s) => s.invoicedXof), 1);
  const totalInvoiced = series.reduce((a, b) => a + b.invoicedXof, 0);
  const totalCollected = series.reduce((a, b) => a + b.collectedXof, 0);
  const totalContracts = series.reduce((a, b) => a + b.contractsXof, 0);
  const totalInterventions = series.reduce((a, b) => a + b.interventionsXof, 0);
  const totalParts = series.reduce((a, b) => a + b.partsXof, 0);
  const pendingReceivables = Math.max(0, totalInvoiced - totalCollected);

  const activePoint =
    hoveredIdx !== null ? series[hoveredIdx] : series[series.length - 1];

  return (
    <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF]">
      <div className="px-5 py-4 border-b border-[#DDE3EA] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            {t('dash.chartTitle')}
          </h2>
          <p className="text-xs text-[#64748B]">
            {periodLabels[period]} · {t('dash.chartSubtitle')}
          </p>
        </div>

        <div className="flex items-center gap-5 text-xs">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#0B1F3A]" />
            <span className="text-[#334155]">{t('dash.chartInvoiced')}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#0F766E]" />
            <span className="text-[#334155]">{t('dash.chartCollected')}</span>
          </div>
          {onOpenFullRevenue && (
            <button
              type="button"
              onClick={onOpenFullRevenue}
              className="text-xs font-medium text-[#D95200] hover:underline whitespace-nowrap"
            >
              {t('dash.chartDetails')}
            </button>
          )}
        </div>
      </div>

      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 flex flex-col justify-between">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-md px-3.5 py-2">
            <span className="font-medium text-[#0F172A]">
              {activePoint.label}
            </span>
            <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
              <span>
                {t('dash.chartInvoiced')} : {formatMoney(activePoint.invoicedXof)}
              </span>
              <span className="text-[#0F766E]">
                {t('dash.chartCollected')} : {formatMoney(activePoint.collectedXof)}
              </span>
            </div>
          </div>

          <div className="relative h-56 pt-4 pb-2 flex items-end gap-3 sm:gap-5 border-b border-[#E2E8F0]">
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between pb-2">
              {[1, 0.75, 0.5, 0.25].map((ratio) => (
                <div
                  key={ratio}
                  className="w-full border-t border-dashed border-[#E2E8F0] relative"
                >
                  <span className="absolute -top-2.5 start-0 font-mono text-[10px] text-[#94A3B8] tabular-nums bg-[#FFFFFF] pe-1">
                    {formatCompactMoney(maxVal * ratio)}
                  </span>
                </div>
              ))}
            </div>

            {series.map((point, idx) => {
              const invPct = Math.round((point.invoicedXof / maxVal) * 100);
              const colPct = Math.round((point.collectedXof / maxVal) * 100);
              const isHighlighted = hoveredIdx === idx;

              return (
                <div
                  key={point.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={`relative z-10 flex-1 h-full flex flex-col justify-end items-center rounded transition-colors px-1 ${
                    isHighlighted ? 'bg-[#F8FAFC]/80' : ''
                  }`}
                >
                  <div className="w-full max-w-[68px] h-full flex items-end justify-center gap-1.5 pb-1">
                    <div
                      style={{ height: `${Math.max(invPct, 6)}%` }}
                      className="w-1/2 rounded-t-xs bg-[#0B1F3A] transition-all duration-150"
                      title={`${t('dash.chartInvoiced')} : ${formatMoney(point.invoicedXof)}`}
                    />
                    <div
                      style={{ height: `${Math.max(colPct, 6)}%` }}
                      className="w-1/2 rounded-t-xs bg-[#0F766E] transition-all duration-150"
                      title={`${t('dash.chartCollected')} : ${formatMoney(point.collectedXof)}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-3 sm:gap-5 pt-2">
            {series.map((point) => (
              <div
                key={point.label}
                className="flex-1 text-center font-mono text-[11px] text-[#64748B]"
              >
                {point.label}
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-s border-[#DDE3EA] pt-5 lg:pt-0 lg:ps-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="text-xs font-medium text-[#475569]">
              {t('dash.chartBreakdown')}
            </div>

            {[
              {
                label: t('dash.chartStreamContracts'),
                amount: totalContracts,
                color: 'bg-[#0B1F3A]',
              },
              {
                label: t('dash.chartStreamInterventions'),
                amount: totalInterventions,
                color: 'bg-[#FF6B00]',
              },
              {
                label: t('dash.chartStreamParts'),
                amount: totalParts,
                color: 'bg-[#64748B]',
              },
            ].map((stream) => {
              const pct =
                totalInvoiced > 0
                  ? Math.round((stream.amount / totalInvoiced) * 100)
                  : 0;
              return (
                <div key={stream.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#334155] truncate pe-2">
                      {stream.label}
                    </span>
                    <span className="font-mono font-medium text-[#0F172A] tabular-nums shrink-0">
                      {pct} %
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full ${stream.color}`}
                    />
                  </div>
                  <div className="font-mono text-[11px] text-[#64748B] tabular-nums">
                    {formatMoney(stream.amount)}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[#DDE3EA] space-y-1">
            <div className="text-xs text-[#64748B]">
              {t('dash.chartPendingReceivables')}
            </div>
            <div className="font-mono text-base font-semibold text-[#D97706] tabular-nums">
              {formatMoney(pendingReceivables)}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
