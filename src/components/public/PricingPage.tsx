import { ArrowRight, Check, Minus } from 'lucide-react';
import { useState } from 'react';
import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';
import {
  BillingInterval,
  SAAS_PLANS,
  type SaasPlanSpec,
} from '../../core/saas-store';
import { CurrencySwitcher } from '../brand/CurrencySwitcher';
import { PublicNavbar } from './PublicNavbar';

interface PricingPageProps {
  plans?: SaasPlanSpec[];
  onNavigate: (path: string) => void;
  activeUserName?: string | null;
  activeUserHomePath?: string | null;
}

export function PricingPage({
  plans = SAAS_PLANS,
  onNavigate,
  activeUserName,
  activeUserHomePath,
}: PricingPageProps) {
  const [interval, setInterval] = useState<BillingInterval>('monthly');
  const { t } = useI18n();
  const { formatMoney } = useCurrency();

  const planHighlightsByCode = {
    starter: [
      t('plan.starter.h1'),
      t('plan.starter.h2'),
      t('plan.starter.h3'),
      t('plan.starter.h4'),
    ],
    growth: [
      t('plan.growth.h1'),
      t('plan.growth.h2'),
      t('plan.growth.h3'),
      t('plan.growth.h4'),
    ],
    enterprise: [
      t('plan.enterprise.h1'),
      t('plan.enterprise.h2'),
      t('plan.enterprise.h3'),
      t('plan.enterprise.h4'),
    ],
  } as const;

  const planAudienceByCode = {
    starter: t('plan.starter.audience'),
    growth: t('plan.growth.audience'),
    enterprise: t('plan.enterprise.audience'),
  } as const;

  const starterPlan = plans.find((p) => p.code === 'starter') ?? plans[0];
  const growthPlan = plans.find((p) => p.code === 'growth') ?? plans[1];
  const enterprisePlan = plans.find((p) => p.code === 'enterprise') ?? plans[2];

  const matrixRows = [
    {
      feature: t('pricing.rowTenant'),
      starter: true,
      growth: true,
      enterprise: true,
    },
    {
      feature: t('pricing.rowSeats'),
      starter: `${starterPlan.seatLimit} ${t('pricing.seatsUnit')}`,
      growth: `${growthPlan.seatLimit} ${t('pricing.seatsUnit')}`,
      enterprise: `${enterprisePlan.seatLimit} ${t('pricing.seatsUnit')}`,
    },
    {
      feature: t('pricing.rowAssets'),
      starter: `${starterPlan.equipmentLimit} ${t('pricing.assetsUnit')}`,
      growth: `${growthPlan.equipmentLimit} ${t('pricing.assetsUnit')}`,
      enterprise: `${enterprisePlan.equipmentLimit} ${t('pricing.assetsUnit')}`,
    },
    {
      feature: t('pricing.rowWorkflow'),
      starter: true,
      growth: true,
      enterprise: true,
    },
    {
      feature: t('pricing.rowPortal'),
      starter: starterPlan.clientPortalIncluded,
      growth: growthPlan.clientPortalIncluded,
      enterprise: enterprisePlan.clientPortalIncluded,
    },
    {
      feature: t('pricing.rowRbac'),
      starter: starterPlan.customRbacIncluded,
      growth: growthPlan.customRbacIncluded,
      enterprise: enterprisePlan.customRbacIncluded,
    },
    {
      feature: t('pricing.rowSla'),
      starter: starterPlan.slaSupport || t('plan.starter.sla'),
      growth: growthPlan.slaSupport || t('plan.growth.sla'),
      enterprise: enterprisePlan.slaSupport || t('plan.enterprise.sla'),
    },
  ];

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F172A]">
      <PublicNavbar
        currentPath="/pricing"
        onNavigate={onNavigate}
        activeUserName={activeUserName}
        activeUserHomePath={activeUserHomePath}
      />

      <main className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8 space-y-12">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-xs font-medium text-[#D95200]">
              {t('pricing.kicker')}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0F172A]">
              {t('pricing.title')}
            </h1>
            <p className="text-sm text-[#475569]">{t('pricing.subtitle')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <CurrencySwitcher showName />

            <div
              role="tablist"
              aria-label={t('pricing.kicker')}
              className="inline-flex items-center rounded-md border border-[#DDE3EA] bg-[#FFFFFF] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={interval === 'monthly'}
                onClick={() => setInterval('monthly')}
                className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  interval === 'monthly'
                    ? 'bg-[#0B1F3A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {t('pricing.monthly')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={interval === 'annual'}
                onClick={() => setInterval('annual')}
                className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  interval === 'annual'
                    ? 'bg-[#0B1F3A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {t('pricing.annual')}
              </button>
            </div>
          </div>
        </div>

        {/* Plan cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {plans.map((plan) => {
            const price =
              interval === 'annual'
                ? plan.annualMonthlyPriceXof
                : plan.monthlyPriceXof;

            return (
              <section
                key={plan.code}
                className={`rounded-lg border bg-[#FFFFFF] p-7 flex flex-col justify-between gap-6 ${
                  plan.code === 'growth'
                    ? 'border-[#FF6B00] ring-1 ring-[#FF6B00]'
                    : 'border-[#DDE3EA]'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
                      {plan.name}
                    </h2>
                    {plan.code === 'growth' && (
                      <span className="font-mono text-xs font-semibold text-[#D95200]">
                        {t('pricing.mostChosen')}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B]">
                    {plan.targetAudience || planAudienceByCode[plan.code]}
                  </p>

                  <div className="border-y border-[#E2E8F0] py-4">
                    <div className="font-mono text-3xl font-bold text-[#0B1F3A] tabular-nums">
                      {formatMoney(price)}
                    </div>
                    <div className="mt-1 text-xs text-[#64748B]">
                      {interval === 'annual'
                        ? t('pricing.perMonthAnnual')
                        : t('pricing.perMonthMonthly')}
                    </div>
                  </div>

                  <ul className="space-y-2.5 text-sm text-[#334155]">
                    {planHighlightsByCode[plan.code].map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="h-4 w-4 text-[#0F766E] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      `/register?plan=${plan.code}&interval=${interval}`,
                    )
                  }
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold transition-colors ${
                    plan.code === 'growth'
                      ? 'bg-[#FF6B00] text-white hover:bg-[#E05800]'
                      : 'border border-[#CBD5E1] bg-[#FFFFFF] text-[#0B1F3A] hover:border-[#0B1F3A] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <span>{t('pricing.freeTrialBtn')}</span>
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </button>
              </section>
            );
          })}
        </div>

        {/* Comparison matrix */}
        <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
          <div className="border-b border-[#DDE3EA] px-6 py-4">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              {t('pricing.matrixTitle')}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-xs text-[#475569]">
                <tr>
                  <th className="px-6 py-3 font-medium">{t('pricing.capCol')}</th>
                  <th className="px-6 py-3 font-medium">Starter</th>
                  <th className="px-6 py-3 font-medium">Growth</th>
                  <th className="px-6 py-3 font-medium">Enterprise</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {matrixRows.map((row) => (
                  <tr key={row.feature} className="hover:bg-[#F8FAFC]">
                    <td className="px-6 py-3.5 font-medium text-[#0F172A]">
                      {row.feature}
                    </td>
                    {(['starter', 'growth', 'enterprise'] as const).map(
                      (tier) => {
                        const val = row[tier];
                        return (
                          <td key={tier} className="px-6 py-3.5 text-[#334155]">
                            {typeof val === 'boolean' ? (
                              val ? (
                                <Check className="h-4 w-4 text-[#0F766E]" />
                              ) : (
                                <Minus className="h-4 w-4 text-[#94A3B8]" />
                              )
                            ) : (
                              <span className="font-mono text-xs tabular-nums">
                                {val}
                              </span>
                            )}
                          </td>
                        );
                      },
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
