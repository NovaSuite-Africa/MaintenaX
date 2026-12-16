import {
  ArrowRight,
  Building2,
  Check,
  Lock,
  ShieldCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { useState } from 'react';
import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';
import { SAAS_PLANS, type SaasPlanSpec } from '../../core/saas-store';
import { CurrencySwitcher } from '../brand/CurrencySwitcher';
import { MaintenaXLogo } from '../brand/MaintenaXLogo';
import { PublicNavbar } from './PublicNavbar';

interface LandingPageProps {
  plans?: SaasPlanSpec[];
  onNavigate: (path: string) => void;
  activeUserName?: string | null;
  activeUserHomePath?: string | null;
}

export function LandingPage({
  plans = SAAS_PLANS,
  onNavigate,
  activeUserName,
  activeUserHomePath,
}: LandingPageProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const { t } = useI18n();
  const { formatMoney } = useCurrency();

  const scrollToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
  };

  const capabilities = [
    {
      num: '01.',
      title: t('landing.cap1Title'),
      description: t('landing.cap1Desc'),
    },
    {
      num: '02.',
      title: t('landing.cap2Title'),
      description: t('landing.cap2Desc'),
    },
    {
      num: '03.',
      title: t('landing.cap3Title'),
      description: t('landing.cap3Desc'),
    },
    {
      num: '04.',
      title: t('landing.cap4Title'),
      description: t('landing.cap4Desc'),
    },
  ];

  const roleSpecs = [
    {
      role: t('role.super_admin'),
      route: '/platform/companies',
      icon: ShieldCheck,
      audience: t('landing.roleSuperAudience'),
      access: t('landing.roleSuperAccess'),
      excluded: t('landing.roleSuperExcluded'),
    },
    {
      role: t('role.company_admin'),
      route: '/app/[slug]/admin',
      icon: Building2,
      audience: t('landing.roleAdminAudience'),
      access: t('landing.roleAdminAccess'),
      excluded: t('landing.roleAdminExcluded'),
    },
    {
      role: t('role.technical_manager'),
      route: '/app/[slug]/operations',
      icon: Wrench,
      audience: t('landing.roleOpsAudience'),
      access: t('landing.roleOpsAccess'),
      excluded: t('landing.roleOpsExcluded'),
    },
    {
      role: t('role.technician'),
      route: '/app/[slug]/tech',
      icon: Users,
      audience: t('landing.roleTechAudience'),
      access: t('landing.roleTechAccess'),
      excluded: t('landing.roleTechExcluded'),
    },
    {
      role: t('role.client'),
      route: '/app/[slug]/portal',
      icon: Lock,
      audience: t('landing.roleClientAudience'),
      access: t('landing.roleClientAccess'),
      excluded: t('landing.roleClientExcluded'),
    },
  ];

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

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F172A]">
      <PublicNavbar
        currentPath="/"
        onNavigate={onNavigate}
        onScrollToSection={scrollToSection}
        activeUserName={activeUserName}
        activeUserHomePath={activeUserHomePath}
      />

      {/* Hero Section */}
      <section className="border-b border-[#DDE3EA] bg-[#FFFFFF]">
        <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6 space-y-6">
              <p className="font-mono text-xs font-medium text-[#D95200]">
                {t('landing.kicker')}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold leading-[1.12] tracking-tight text-[#0F172A]">
                {t('landing.heroTitle')}
              </h1>
              <p className="text-base leading-relaxed text-[#475569] max-w-xl">
                {t('landing.heroDesc')}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('/register')}
                  className="inline-flex items-center gap-2 rounded-md bg-[#FF6B00] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#E05800] whitespace-nowrap"
                >
                  <span>{t('landing.startTrial')}</span>
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/login')}
                  className="inline-flex items-center gap-2 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-5 py-3 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] whitespace-nowrap"
                >
                  <span>{t('landing.exploreRoles')}</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-6 border-t border-[#E2E8F0] pt-6">
                <div>
                  <div className="font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
                    420+
                  </div>
                  <div className="text-xs text-[#64748B]">
                    {t('landing.statSites')}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
                    98.4%
                  </div>
                  <div className="text-xs text-[#64748B]">
                    {t('landing.statSla')}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
                    5
                  </div>
                  <div className="text-xs text-[#64748B]">
                    {t('landing.statRoles')}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-lg border border-[#DDE3EA] bg-[#0F172A]">
                {!heroImgError ? (
                  <img
                    src="/src/assets/images/hero_industrial_facility_1797334697536.jpg"
                    alt={t('landing.heroTitle')}
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="aspect-video w-full object-cover"
                  />
                ) : (
                  <div className="aspect-video w-full bg-gradient-to-br from-[#0B1F3A] via-[#132F54] to-[#FF6B00]/30 p-8 flex flex-col justify-between text-white">
                    <div className="font-mono text-xs text-[#FFB37A]">
                      {t('landing.heroFallbackKicker')}
                    </div>
                    <div>
                      <div className="font-display text-2xl font-semibold">
                        {t('landing.heroFallbackTitle')}
                      </div>
                      <p className="mt-2 text-sm text-[#CBD5E1]">
                        Dakar · Abidjan · Conakry · Douala
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Section */}
      <section
        id="plateforme"
        className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="max-w-2xl space-y-2 mb-10">
          <p className="font-mono text-xs font-medium text-[#D95200]">
            {t('landing.capKicker')}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            {t('landing.capTitle')}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {capabilities.map((cap) => (
            <article
              key={cap.num}
              className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-6 space-y-3"
            >
              <div className="font-mono text-sm font-semibold text-[#D95200]">
                {cap.num}
              </div>
              <h3 className="font-display text-base font-semibold text-[#0F172A]">
                {cap.title}
              </h3>
              <p className="text-sm leading-relaxed text-[#475569]">
                {cap.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Strict 5-Role Isolation Matrix */}
      <section
        id="roles"
        className="border-y border-[#DDE3EA] bg-[#FFFFFF] py-16"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-10">
            <div className="max-w-2xl space-y-2">
              <p className="font-mono text-xs font-medium text-[#D95200]">
                {t('landing.rolesKicker')}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
                {t('landing.rolesTitle')}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D95200] hover:text-[#0B1F3A] whitespace-nowrap"
            >
              <span>{t('landing.testRoleLink')}</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {roleSpecs.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.route}
                  className="rounded-lg border border-[#DDE3EA] bg-[#F8FAFC] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-display text-base font-semibold text-[#0F172A]">
                        <Icon className="h-4 w-4 text-[#D95200]" />
                        {item.role}
                      </span>
                    </div>
                    <div className="font-mono text-xs text-[#D95200]">
                      {item.route}
                    </div>
                    <p className="text-xs font-medium text-[#334155]">
                      {item.audience}
                    </p>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      {item.access}
                    </p>
                  </div>
                  <div className="border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B]">
                    {t('landing.restrictionPrefix')} {item.excluded}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing Summary Strip */}
      <section className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-10">
          <div className="space-y-2">
            <p className="font-mono text-xs font-medium text-[#D95200]">
              {t('landing.pricingKicker')}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
              {t('landing.pricingTitle')}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <CurrencySwitcher />
            <button
              type="button"
              onClick={() => onNavigate('/pricing')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D95200] hover:text-[#0B1F3A] whitespace-nowrap"
            >
              <span>{t('landing.compareDetails')}</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <div
              key={plan.code}
              className={`rounded-lg border bg-[#FFFFFF] p-6 flex flex-col justify-between gap-6 ${
                plan.code === 'growth'
                  ? 'border-[#FF6B00] ring-1 ring-[#FF6B00]'
                  : 'border-[#DDE3EA]'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold text-[#0B1F3A]">
                    {plan.name}
                  </h3>
                  {plan.code === 'growth' && (
                    <span className="font-mono text-xs font-semibold text-[#D95200]">
                      {t('landing.recommended')}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#64748B]">
                  {plan.targetAudience || planAudienceByCode[plan.code]}
                </p>
                <div className="pt-1">
                  <span className="font-mono text-2xl font-bold text-[#0B1F3A] tabular-nums">
                    {formatMoney(plan.monthlyPriceXof)}
                  </span>
                  <span className="text-xs text-[#64748B]">
                    {' '}
                    / {t('common.month')}
                  </span>
                </div>
                <ul className="space-y-2 border-t border-[#E2E8F0] pt-4 text-xs text-[#334155]">
                  {planHighlightsByCode[plan.code].map((h) => (
                    <li key={h} className="flex items-start gap-2">
                      <Check className="h-3.5 w-3.5 text-[#0F766E] shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onNavigate(`/register?plan=${plan.code}`)}
                className={`w-full rounded-md px-4 py-2.5 text-sm font-semibold transition-colors ${
                  plan.code === 'growth'
                    ? 'bg-[#FF6B00] text-white hover:bg-[#E05800]'
                    : 'border border-[#CBD5E1] bg-[#FFFFFF] text-[#0B1F3A] hover:border-[#0B1F3A] hover:bg-[#F8FAFC]'
                }`}
              >
                {t('landing.tryPlan')} · {plan.name}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Dedicated Presentation Entry */}
      <section className="mx-auto max-w-[1280px] px-4 pb-16 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-[#DDE3EA] bg-[#FFFFFF] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-xs font-medium text-[#D95200]">
              {t('landing.presentationKicker')}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
              {t('landing.presentationTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-[#475569]">
              {t('landing.presentationSub')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/presentation')}
              className="inline-flex items-center gap-2 rounded-md bg-[#0B1F3A] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#16345E]"
            >
              <span>{t('landing.viewPresentationBtn')}</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#DDE3EA] bg-[#FFFFFF] py-8">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#64748B]">
          <div className="flex items-center gap-3">
            <MaintenaXLogo size="sm" />
            <span>{t('landing.footerBrand')}</span>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => onNavigate('/presentation')}
              className="hover:text-[#0F172A]"
            >
              {t('nav.presentation')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/pricing')}
              className="hover:text-[#0F172A]"
            >
              {t('nav.pricing')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/register')}
              className="hover:text-[#0F172A]"
            >
              {t('nav.trialCta')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="hover:text-[#0F172A]"
            >
              {t('nav.login')}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
