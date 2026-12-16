import { AlertTriangle, ArrowLeft, Lock, ShieldAlert } from 'lucide-react';
import { useI18n } from '../../core/i18n/I18nContext';
import type {
  AuthContextUser,
  RouteEvaluationResult,
} from '../../modules/auth/types';
import { LanguageSwitcher } from '../brand/LanguageSwitcher';
import { MaintenaXLogo } from '../brand/MaintenaXLogo';

interface RouteBlockedViewProps {
  attemptedPath: string;
  evaluation: RouteEvaluationResult;
  user: AuthContextUser | null;
  defaultHomePath: string;
  onNavigate: (path: string) => void;
  onSignOut: () => void;
}

export function RouteBlockedView({
  attemptedPath,
  evaluation,
  user,
  defaultHomePath,
  onNavigate,
  onSignOut,
}: RouteBlockedViewProps) {
  const { t } = useI18n();
  const reason = evaluation.reason ?? 'ROLE_FORBIDDEN';
  const isSuspended = reason === 'COMPANY_SUSPENDED';

  const code = t(`guard.${reason}.code`);
  const title = t(`guard.${reason}.title`);
  const detail = t(`guard.${reason}.detail`);

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-8 space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <MaintenaXLogo size="md" />
          <LanguageSwitcher compact />
        </div>

        <div className="flex items-start gap-4">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md border ${
              isSuspended
                ? 'border-[#FDE68A] bg-[#FEF3C7] text-[#B45309]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            {isSuspended ? (
              <AlertTriangle className="h-5 w-5" />
            ) : (
              <ShieldAlert className="h-5 w-5" />
            )}
          </div>
          <div className="space-y-1">
            <div className="font-mono text-xs font-semibold text-[#B91C1C]">
              {code}
            </div>
            <h1 className="font-display text-xl font-bold text-[#0F172A]">
              {title}
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed">{detail}</p>
          </div>
        </div>

        <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#64748B]">{t('guard.requestedRoute')}</span>
            <span dir="ltr" className="font-mono font-medium text-[#0F172A]">
              {attemptedPath}
            </span>
          </div>
          {user && (
            <>
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#64748B]">
                  {t('guard.connectedUser')}
                </span>
                <span className="font-medium text-[#0F172A]">
                  {user.fullName} · {t(`role.${user.roleCode}`)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#64748B]">
                  {t('guard.tenantCompany')}
                </span>
                <span dir="ltr" className="font-mono text-[#0F172A]">
                  {user.company.slug} ({user.company.status})
                </span>
              </div>
            </>
          )}
          {evaluation.missingPermissions &&
            evaluation.missingPermissions.length > 0 && (
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#64748B]">
                  {t('guard.requiredPerms')}
                </span>
                <span dir="ltr" className="font-mono text-[#B91C1C]">
                  {evaluation.missingPermissions.join(', ')}
                </span>
              </div>
            )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {!isSuspended && user ? (
            <button
              type="button"
              onClick={() => onNavigate(defaultHomePath)}
              className="inline-flex items-center gap-2 rounded-md bg-[#0B1F3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#16345E]"
            >
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              <span>{t('guard.backToHome')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="inline-flex items-center gap-2 rounded-md bg-[#0B1F3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#16345E]"
            >
              <Lock className="h-4 w-4" />
              <span>{t('guard.switchAccount')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSignOut}
            className="rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#334155] hover:bg-[#F8FAFC]"
          >
            {t('common.signOut')}
          </button>
        </div>
      </div>
    </div>
  );
}
