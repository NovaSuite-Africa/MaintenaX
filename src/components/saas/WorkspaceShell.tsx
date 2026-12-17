import {
  Bell,
  Clock,
  KeyRound,
  Lock,
  LogOut,
  Menu,
  ShieldCheck,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useI18n } from '../../core/i18n/I18nContext';
import {
  fetchWorkspaceNotifications,
  NOTIFICATIONS_UPDATED_EVENT,
} from '../../core/notifications';
import type { TenantCompanyRecord } from '../../core/saas-store';
import type { AuthContextUser } from '../../modules/auth/types';
import { LanguageSwitcher } from '../brand/LanguageSwitcher';
import { MaintenaXLogo } from '../brand/MaintenaXLogo';
import { NotificationCenterDrawer } from './NotificationCenterDrawer';

export interface WorkspaceNavItem {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
}

interface WorkspaceShellProps {
  workspaceTitle: string;
  workspaceSubtitle: string;
  navItems: WorkspaceNavItem[];
  activeNavId: string;
  currentPath: string;
  user: AuthContextUser;
  company: TenantCompanyRecord;
  onNavigate: (path: string) => void;
  onSignOut: () => void;
  onActivateSubscriptionPath?: string;
  topRightAction?: ReactNode;
  children: ReactNode;
}

export function WorkspaceShell({
  workspaceTitle,
  workspaceSubtitle,
  navItems,
  activeNavId,
  currentPath,
  user,
  company,
  onNavigate,
  onSignOut,
  onActivateSubscriptionPath,
  topRightAction,
  children,
}: WorkspaceShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [guardProbeOpen, setGuardProbeOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const { t } = useI18n();

  useEffect(() => {
    let active = true;
    const syncUnread = async () => {
      try {
        const list = await fetchWorkspaceNotifications(company.id);
        if (active) {
          setUnreadCount(list.filter((n) => !n.read).length);
        }
      } catch {
        // Ignore transient notification fetch error
      }
    };
    void syncUnread();
    const handler = () => {
      void syncUnread();
    };
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handler);
    return () => {
      active = false;
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handler);
    };
  }, [company.id]);

  const probeRoutes = [
    { label: 'Super Admin (/platform/companies)', path: '/platform/companies' },
    {
      label: `Company Admin (/app/${company.slug}/admin)`,
      path: `/app/${company.slug}/admin`,
    },
    {
      label: `Operations (/app/${company.slug}/operations)`,
      path: `/app/${company.slug}/operations`,
    },
    {
      label: `Technician (/app/${company.slug}/tech)`,
      path: `/app/${company.slug}/tech`,
    },
    {
      label: `Client Portal (/app/${company.slug}/portal)`,
      path: `/app/${company.slug}/portal`,
    },
  ];

  const isTrialing =
    user.roleCode !== 'super_admin' &&
    company.subscription.status === 'trialing';

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#FFFFFF] border-e border-[#DDE3EA]">
      <div>
        <div className="border-b border-[#DDE3EA] px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="flex items-center text-start"
            >
              <MaintenaXLogo size="md" />
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="lg:hidden rounded p-1 text-[#64748B]"
              aria-label={t('common.close')}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 pt-3 border-t border-[#E2E8F0]">
            <div className="flex items-center gap-2.5">
              {user.roleCode !== 'super_admin' && company.logoUrl && (
                <img
                  src={company.logoUrl}
                  alt={company.name}
                  className="h-7 w-7 rounded border border-[#DDE3EA] bg-white object-contain p-0.5 shrink-0"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[11px] font-semibold text-[#D95200]">
                  {t(`role.${user.roleCode}`)}
                </div>
                <div className="mt-0.5 text-xs font-medium text-[#0F172A] truncate">
                  {user.roleCode === 'super_admin'
                    ? t('shell.platformName')
                    : `${company.name} · ${company.currency}`}
                </div>
                {user.roleCode !== 'super_admin' && (
                  <div className="text-[10px] text-[#64748B] truncate">
                    {company.city}, {company.country} · {company.timezone}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <nav aria-label={t(`role.${user.roleCode}`)} className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeNavId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.path);
                  setMobileOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-start text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#FFF7ED] text-[#D95200]'
                    : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#DDE3EA] p-4 space-y-3">
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-[#0F172A] truncate">
            {user.fullName}
          </div>
          <div className="font-mono text-[11px] text-[#64748B] truncate">
            {user.email}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className="flex-1 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] truncate"
          >
            {t('common.switchRole')}
          </button>
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent('maintenax:open-change-password'),
              )
            }
            title={t('auth.changePwdBtn')}
            className="inline-flex items-center justify-center rounded-md border border-[#CBD5E1] bg-[#FFFFFF] p-1.5 text-[#475569] hover:border-[#FF6B00] hover:text-[#D95200]"
          >
            <KeyRound className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onSignOut}
            title={t('common.signOut')}
            className="inline-flex items-center justify-center rounded-md border border-[#CBD5E1] bg-[#FFFFFF] p-1.5 text-[#475569] hover:bg-[#F8FAFC] hover:text-[#B91C1C]"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F172A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-50 w-64 max-w-full">{sidebarContent}</div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 border-b border-[#DDE3EA] bg-[#FFFFFF]">
          <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden rounded-md border border-[#DDE3EA] p-1.5 text-[#334155]"
                aria-label={t('common.actions')}
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="lg:hidden shrink-0">
                <MaintenaXLogo size="sm" variant="mark" />
              </div>
              <div className="hidden sm:flex items-center gap-2 text-xs text-[#64748B] min-w-0">
                <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E] shrink-0" />
                <span dir="ltr" className="font-mono truncate">
                  {currentPath}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <LanguageSwitcher compact />

              <button
                type="button"
                onClick={() => setNotifOpen(true)}
                aria-label={t('notif.centerTitle')}
                className="relative inline-flex items-center justify-center rounded-md border border-[#CBD5E1] bg-[#F8FAFC] p-1.5 text-[#334155] hover:border-[#FF6B00] hover:text-[#D95200]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -end-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#FF6B00] text-white font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setGuardProbeOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#334155] hover:border-[#FF6B00] hover:text-[#D95200] whitespace-nowrap"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">{t('shell.probeBtn')}</span>
                </button>

                {guardProbeOpen && (
                  <div className="absolute end-0 mt-2 w-80 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-2 shadow-lg z-30">
                    <div className="px-2.5 py-1.5 text-[11px] font-medium text-[#64748B] border-b border-[#E2E8F0]">
                      {t('shell.probeTitle')}
                    </div>
                    <div className="py-1 space-y-0.5">
                      {probeRoutes.map((route) => (
                        <button
                          key={route.path}
                          type="button"
                          onClick={() => {
                            setGuardProbeOpen(false);
                            onNavigate(route.path);
                          }}
                          className="block w-full rounded px-2.5 py-1.5 text-start text-xs text-[#334155] hover:bg-[#F8FAFC] hover:text-[#D95200]"
                        >
                          {route.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {topRightAction}
            </div>
          </div>
        </header>

        {/* Trial Banner */}
        {isTrialing && (
          <div className="border-b border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 text-xs text-[#92400E]">
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {t('shell.trialBannerPrefix')}{' '}
                  <strong className="font-mono tabular-nums">
                    {company.subscription.trialDaysRemaining}{' '}
                    {t('common.daysRemaining')}
                  </strong>{' '}
                  {t('shell.trialBannerPlan')}{' '}
                  <span className="uppercase font-semibold">
                    {company.subscription.planCode}
                  </span>{' '}
                  ({t('shell.trialBannerEnd')} {company.subscription.trialEndsAt}
                  ).
                </span>
              </div>
              {onActivateSubscriptionPath && (
                <button
                  type="button"
                  onClick={() => onNavigate(onActivateSubscriptionPath)}
                  className="font-semibold text-[#D95200] hover:underline whitespace-nowrap"
                >
                  {t('shell.activateSub')}
                </button>
              )}
            </div>
          </div>
        )}

        <main className="flex-1 mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 space-y-6">
          <div className="border-b border-[#DDE3EA] pb-4">
            <h1 className="font-display text-xl font-bold text-[#0F172A]">
              {workspaceTitle}
            </h1>
            <p className="text-xs text-[#64748B] mt-0.5">{workspaceSubtitle}</p>
          </div>
          {children}
        </main>
      </div>

      <NotificationCenterDrawer
        open={notifOpen}
        company={company}
        onClose={() => setNotifOpen(false)}
      />
    </div>
  );
}
