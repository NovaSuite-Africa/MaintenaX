import {
  ArrowRight,
  Bell,
  Building2,
  Compass,
  Download,
  FileSignature,
  Lock,
  ShieldCheck,
  Smartphone,
  Users,
  Wrench,
} from 'lucide-react';
import { useI18n } from '../../core/i18n/I18nContext';
import { MaintenaXLogo } from '../brand/MaintenaXLogo';
import { PublicNavbar } from './PublicNavbar';

interface PresentationPageProps {
  onNavigate: (path: string) => void;
  activeUserName?: string | null;
  activeUserHomePath?: string | null;
}

export function PresentationPage({
  onNavigate,
  activeUserName,
  activeUserHomePath,
}: PresentationPageProps) {
  const { t } = useI18n();

  const pillars = [
    {
      icon: Building2,
      title: t('pres.pillar1Title'),
      desc: t('pres.pillar1Desc'),
    },
    {
      icon: Wrench,
      title: t('pres.pillar2Title'),
      desc: t('pres.pillar2Desc'),
    },
    {
      icon: Compass,
      title: t('pres.pillar3Title'),
      desc: t('pres.pillar3Desc'),
    },
    {
      icon: Smartphone,
      title: t('pres.pillar4Title'),
      desc: t('pres.pillar4Desc'),
    },
    {
      icon: Bell,
      title: t('pres.pillar5Title'),
      desc: t('pres.pillar5Desc'),
    },
    {
      icon: FileSignature,
      title: t('pres.pillar6Title'),
      desc: t('pres.pillar6Desc'),
    },
  ];

  const portals = [
    {
      role: t('role.super_admin'),
      path: '/platform/companies',
      icon: ShieldCheck,
      desc: t('landing.roleSuperAccess'),
    },
    {
      role: t('role.company_admin'),
      path: '/app/[slug]/admin',
      icon: Building2,
      desc: t('landing.roleAdminAccess'),
    },
    {
      role: t('role.technical_manager'),
      path: '/app/[slug]/operations',
      icon: Wrench,
      desc: t('landing.roleOpsAccess'),
    },
    {
      role: t('role.technician'),
      path: '/app/[slug]/tech',
      icon: Users,
      desc: t('landing.roleTechAccess'),
    },
    {
      role: t('role.client'),
      path: '/app/[slug]/portal',
      icon: Lock,
      desc: t('landing.roleClientAccess'),
    },
  ];

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F172A]">
      <PublicNavbar
        currentPath="/presentation"
        onNavigate={onNavigate}
        activeUserName={activeUserName}
        activeUserHomePath={activeUserHomePath}
      />

      {/* Hero Header */}
      <section className="border-b border-[#DDE3EA] bg-[#0B1F3A] text-white">
        <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div className="max-w-3xl space-y-3">
              <div className="font-mono text-xs font-semibold text-[#FF6B00]">
                {t('landing.presentationKicker')} · NovaSuite Africa
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight">
                {t('landing.presentationTitle')}
              </h1>
              <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed">
                {t('landing.presentationSub')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="/src/assets/images/maintenax_architecture_workflow_1797416054386.jpg"
                download="MaintenaX-Presentation-Architecture.jpg"
                className="inline-flex items-center gap-2 rounded-md bg-[#FF6B00] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#D95200]"
              >
                <Download className="h-4 w-4" />
                <span>{t('landing.downloadPresentation')}</span>
              </a>
              <button
                type="button"
                onClick={() => onNavigate('/register')}
                className="inline-flex items-center gap-2 rounded-md border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                <span>{t('landing.startTrial')}</span>
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* High-Resolution Visual Boards */}
      <section className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <article className="rounded-xl border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden shadow-xs">
            <div className="border-b border-[#DDE3EA] px-5 py-3.5 flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">
                {t('pres.board1Title')}
              </h2>
              <a
                href="/src/assets/images/maintenax_architecture_workflow_1797416054386.jpg"
                download="MaintenaX-Architecture-Workflow.jpg"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#D95200] hover:underline"
              >
                <Download className="h-3.5 w-3.5" />
                <span>JPG</span>
              </a>
            </div>
            <div className="p-4 bg-[#F8FAFC]">
              <img
                src="/src/assets/images/maintenax_architecture_workflow_1797416054386.jpg"
                alt={t('pres.board1Title')}
                referrerPolicy="no-referrer"
                className="w-full h-auto rounded-md border border-[#DDE3EA] object-cover"
              />
            </div>
          </article>

          <article className="rounded-xl border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden shadow-xs">
            <div className="border-b border-[#DDE3EA] px-5 py-3.5 flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">
                {t('pres.board2Title')}
              </h2>
              <a
                href="/src/assets/images/maintenax_project_overview_1797416053387.jpg"
                download="MaintenaX-Project-Overview.jpg"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#D95200] hover:underline"
              >
                <Download className="h-3.5 w-3.5" />
                <span>JPG</span>
              </a>
            </div>
            <div className="p-4 bg-[#F8FAFC]">
              <img
                src="/src/assets/images/maintenax_project_overview_1797416053387.jpg"
                alt={t('pres.board2Title')}
                referrerPolicy="no-referrer"
                className="w-full h-auto rounded-md border border-[#DDE3EA] object-cover"
              />
            </div>
          </article>
        </div>

        {/* 6 Enterprise Architecture Pillars */}
        <div className="space-y-4 pt-4">
          <h2 className="font-display text-xl font-bold text-[#0F172A]">
            {t('pres.pillarsTitle')}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {pillars.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 space-y-2.5"
                >
                  <div className="flex items-center gap-2 text-[#0B1F3A]">
                    <Icon className="h-4 w-4 text-[#FF6B00] shrink-0" />
                    <h3 className="font-display text-sm font-bold">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-xs leading-relaxed text-[#475569]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* 5 Isolated Workspaces Summary */}
        <div className="rounded-xl border border-[#DDE3EA] bg-[#FFFFFF] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
            <h2 className="font-display text-lg font-bold text-[#0F172A]">
              {t('landing.rolesTitle')}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#16345E]"
            >
              <span>{t('landing.testRoleLink')}</span>
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {portals.map((p) => {
              const Icon = p.icon;
              return (
                <div
                  key={p.path}
                  className="rounded-md border border-[#DDE3EA] bg-[#F8FAFC] p-4 space-y-2"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B1F3A]">
                    <Icon className="h-3.5 w-3.5 text-[#FF6B00]" />
                    <span>{p.role}</span>
                  </div>
                  <div className="font-mono text-[11px] text-[#D95200]">
                    {p.path}
                  </div>
                  <p className="text-[11px] text-[#475569] leading-relaxed">
                    {p.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="border-t border-[#DDE3EA] bg-[#FFFFFF] py-8 mt-8">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#64748B]">
          <div className="flex items-center gap-3">
            <MaintenaXLogo size="sm" />
            <span>{t('landing.footerBrand')}</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="hover:text-[#0F172A]"
            >
              {t('nav.platform')}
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
