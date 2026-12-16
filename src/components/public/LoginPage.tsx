import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useI18n } from '../../core/i18n/I18nContext';
import {
  SaasAccountRecord,
  TenantCompanyRecord,
} from '../../core/saas-store';
import { ROLE_DEFINITIONS } from '../../modules/auth/permissions';
import { MaintenaXLogo } from '../brand/MaintenaXLogo';
import { PublicNavbar } from './PublicNavbar';

interface LoginPageProps {
  accounts: SaasAccountRecord[];
  companies: TenantCompanyRecord[];
  onNavigate: (path: string) => void;
  onLoginAccount: (account: SaasAccountRecord, rememberMe?: boolean) => void;
  onResetPassword: (email: string, newPassword: string) => void;
}

type AuthMode = 'login' | 'forgot_email' | 'forgot_reset';

interface ResetTokenState {
  email: string;
  code: string;
  expiresAt: number;
}

export function LoginPage({
  accounts,
  companies,
  onNavigate,
  onLoginAccount,
  onResetPassword,
}: LoginPageProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('direction@sonacos-maintenance.sn');
  const [password, setPassword] = useState('Sonacos2026!');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Forgot Password / 60-min reset code state
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState<ResetTokenState | null>(null);
  const [enteredCode, setEnteredCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSuccessMsg(null);
    const matched = accounts.find(
      (a) => a.email.toLowerCase() === email.trim().toLowerCase(),
    );
    if (!matched) {
      setErrorMsg(t('login.errNotFound'));
      return;
    }
    if (!matched.isActive) {
      setErrorMsg(t('login.errDisabled'));
      return;
    }
    if (password !== matched.passwordHint) {
      setErrorMsg(t('login.errWrongPassword'));
      return;
    }
    setErrorMsg(null);
    onLoginAccount(matched, rememberMe);
  };

  const handleSendResetCode = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const cleanEmail = resetEmail.trim().toLowerCase();
    const matched = accounts.find((a) => a.email.toLowerCase() === cleanEmail);
    if (!matched) {
      setErrorMsg(t('login.errNotFound'));
      return;
    }
    const generatedCode = String(Math.floor(100000 + Math.random() * 899999));
    setResetToken({
      email: matched.email,
      code: generatedCode,
      expiresAt: Date.now() + 60 * 60 * 1000,
    });
    setEnteredCode('');
    setNewPassword('');
    setConfirmPassword('');
    setMode('forgot_reset');
  };

  const handleCompleteReset = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (
      !resetToken ||
      Date.now() > resetToken.expiresAt ||
      enteredCode.trim() !== resetToken.code
    ) {
      setErrorMsg(t('login.resetErrCode'));
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg(t('login.resetErrPolicy'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg(t('login.resetErrMismatch'));
      return;
    }
    onResetPassword(resetToken.email, newPassword);
    setEmail(resetToken.email);
    setPassword(newPassword);
    setResetToken(null);
    setMode('login');
    setSuccessMsg(t('login.resetSuccess'));
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F172A]">
      <PublicNavbar currentPath="/login" onNavigate={onNavigate} />

      <main className="mx-auto max-w-[1160px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Standard Login + Forgot Password Card */}
          <section className="lg:col-span-5 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-6 sm:p-8 space-y-5">
            <div className="space-y-3">
              <MaintenaXLogo size="lg" />
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 font-mono text-xs font-medium text-[#D95200]">
                  <Lock className="h-3.5 w-3.5" />
                  <span>{t('login.kicker')}</span>
                </div>
                <h1 className="font-display text-2xl font-bold text-[#0F172A]">
                  {mode === 'login' ? t('login.title') : t('login.resetTitle')}
                </h1>
                <p className="text-xs text-[#64748B]">
                  {mode === 'login'
                    ? t('login.subtitle')
                    : mode === 'forgot_email'
                      ? t('login.resetStep1Sub')
                      : t('login.resetStep2Sub')}
                </p>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]">
                {errorMsg}
              </div>
            )}

            {successMsg && (
              <div className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-medium text-[#065F46] flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1.5">
                    {t('login.emailLabel')}
                  </label>
                  <input
                    dir="ltr"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-[#334155]">
                      {t('login.passwordLabel')}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setSuccessMsg(null);
                        setResetEmail(email);
                        setMode('forgot_email');
                      }}
                      className="text-xs font-medium text-[#D95200] hover:text-[#0B1F3A]"
                    >
                      {t('login.forgotLink')}
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      dir="ltr"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 pe-10 text-sm focus:border-[#FF6B00] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute inset-y-0 end-0 px-3 text-[#64748B] hover:text-[#0F172A]"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[#475569] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-[#CBD5E1] text-[#FF6B00] focus:ring-[#FF6B00]"
                  />
                  <span>{t('login.rememberMe')}</span>
                </label>

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#0B1F3A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#16345E]"
                >
                  <span>{t('login.submit')}</span>
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </button>
              </form>
            )}

            {mode === 'forgot_email' && (
              <form onSubmit={handleSendResetCode} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1.5">
                    {t('login.emailLabel')}
                  </label>
                  <input
                    dir="ltr"
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="nom@entreprise.africa"
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#FF6B00] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#E05800]"
                >
                  <Mail className="h-4 w-4" />
                  <span>{t('login.resetSendBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setMode('login');
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0B1F3A]"
                >
                  <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
                  <span>{t('login.resetBackToLogin')}</span>
                </button>
              </form>
            )}

            {mode === 'forgot_reset' && resetToken && (
              <form onSubmit={handleCompleteReset} className="space-y-4">
                {/* Simulated delivered email notification with 60-min code */}
                <div className="rounded-md border border-[#FF6B00]/40 bg-[#FFF7ED] p-3.5 space-y-1 text-xs">
                  <div className="font-medium text-[#9A3412]">
                    {t('login.resetEmailPreview')}{' '}
                    <span dir="ltr" className="font-mono">
                      {resetToken.email}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[#7C2D12]">Code 60 min :</span>
                    <span
                      dir="ltr"
                      className="font-mono text-base font-bold tracking-widest text-[#0B1F3A]"
                    >
                      {resetToken.code}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1.5">
                    {t('login.resetCodeLabel')}
                  </label>
                  <input
                    dir="ltr"
                    type="text"
                    required
                    value={enteredCode}
                    onChange={(e) => setEnteredCode(e.target.value)}
                    placeholder="000000"
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-sm tracking-widest focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1.5">
                    {t('login.resetNewPasswordLabel')}
                  </label>
                  <input
                    dir="ltr"
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1.5">
                    {t('login.resetConfirmPasswordLabel')}
                  </label>
                  <input
                    dir="ltr"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#0B1F3A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#16345E]"
                >
                  <span>{t('login.resetSubmitBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setMode('login');
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0B1F3A]"
                >
                  <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
                  <span>{t('login.resetBackToLogin')}</span>
                </button>
              </form>
            )}

            <div className="border-t border-[#E2E8F0] pt-4 text-xs text-[#64748B] flex items-center justify-between">
              <span>{t('login.newCompanyPrompt')}</span>
              <button
                type="button"
                onClick={() => onNavigate('/register')}
                className="font-medium text-[#D95200] hover:text-[#0B1F3A]"
              >
                {t('login.startTrialLink')}
              </button>
            </div>
          </section>

          {/* Role & Multi-Tenant Account Selector */}
          <section className="lg:col-span-7 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#DDE3EA] px-6 py-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#0F172A]">
                  {t('login.demoTitle')}
                </h2>
                <p className="text-xs text-[#64748B]">
                  {t('login.demoSubtitle')}
                </p>
              </div>
              <KeyRound className="h-4 w-4 text-[#D95200] shrink-0" />
            </div>

            <div className="divide-y divide-[#E2E8F0]">
              {accounts.map((acc) => {
                const company = companies.find((c) => c.id === acc.companyId);
                const roleDef = ROLE_DEFINITIONS[acc.roleCode];
                const homePath = roleDef.defaultHomePath(company?.slug ?? '');
                const isSuspended = company?.status === 'suspended';
                const isTrial = company?.subscription.status === 'trialing';

                return (
                  <div
                    key={acc.id}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-[#F8FAFC]"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#0F172A]">
                        <span>{t(`role.${acc.roleCode}`)}</span>
                        <span className="text-[#94A3B8]">·</span>
                        <span className="font-normal text-[#334155]">
                          {acc.fullName}
                        </span>
                      </div>
                      <div className="text-xs text-[#475569]">
                        {company?.name}{' '}
                        <span className="text-[#94A3B8]">·</span>{' '}
                        <span className="font-mono text-[#D95200]">
                          {company?.currency}
                        </span>{' '}
                        <span className="text-[#94A3B8]">·</span>{' '}
                        <span className="font-mono text-[#D95200]">
                          {homePath}
                        </span>
                        {isTrial && (
                          <span className="ms-2 font-medium text-[#B45309]">
                            · {t('login.trialTag')} (
                            {company?.subscription.trialDaysRemaining})
                          </span>
                        )}
                        {isSuspended && (
                          <span className="ms-2 font-medium text-[#B91C1C]">
                            · {t('login.suspendedTag')}
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-[#64748B]">
                        {acc.email} · {t('login.demoPasswordLabel')}{' '}
                        <span className="text-[#0B1F3A] font-semibold">
                          {acc.passwordHint}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onLoginAccount(acc, rememberMe)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#0F172A] hover:border-[#FF6B00] hover:text-[#D95200] shrink-0 whitespace-nowrap"
                    >
                      <span>{t('login.openWorkspace')}</span>
                      <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
