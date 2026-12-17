import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useI18n } from '../../core/i18n/I18nContext';
import { MaintenaXLogo } from '../brand/MaintenaXLogo';
import { PublicNavbar } from './PublicNavbar';

interface LoginPageProps {
  recoveryMode?: boolean;
  onNavigate: (path: string) => void;
  onSignIn: (
    email: string,
    password: string,
    rememberMe: boolean,
  ) => Promise<void>;
  onSendPasswordReset: (email: string) => Promise<void>;
  onCompletePasswordRecovery: (newPassword: string) => Promise<void>;
  onResendConfirmation: (email: string) => Promise<void>;
}

type AuthMode = 'login' | 'forgot_email' | 'recovery_update';

export function LoginPage({
  recoveryMode = false,
  onNavigate,
  onSignIn,
  onSendPasswordReset,
  onCompletePasswordRecovery,
  onResendConfirmation,
}: LoginPageProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<AuthMode>(
    recoveryMode ? 'recovery_update' : 'login',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [resetEmail, setResetEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    if (recoveryMode) {
      setMode('recovery_update');
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [recoveryMode]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setNeedsEmailConfirm(false);
    setLoading(true);
    try {
      await onSignIn(email, password, rememberMe);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de vous connecter. Vérifiez vos identifiants.';
      setErrorMsg(msg);
      if (msg.toLowerCase().includes('confirmée')) {
        setNeedsEmailConfirm(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirm = async () => {
    if (!email.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await onResendConfirmation(email);
      setSuccessMsg(
        `Un nouvel e-mail de confirmation a été envoyé à ${email.trim().toLowerCase()}.`,
      );
      setNeedsEmailConfirm(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible de renvoyer l’e-mail de confirmation.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSendResetEmail = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      await onSendPasswordReset(resetEmail);
      setSuccessMsg(
        `Un e-mail de réinitialisation vient d’être envoyé à ${resetEmail.trim().toLowerCase()}. Cliquez sur le lien reçu pour définir votre nouveau mot de passe.`,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible d’envoyer l’e-mail de réinitialisation.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteRecovery = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (newPassword.length < 8) {
      setErrorMsg(t('login.resetErrPolicy'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg(t('login.resetErrMismatch'));
      return;
    }
    setLoading(true);
    try {
      await onCompletePasswordRecovery(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setMode('login');
      setSuccessMsg(
        'Votre mot de passe a été mis à jour avec succès. Connectez-vous avec votre nouveau mot de passe.',
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible de mettre à jour le mot de passe.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F172A]">
      <PublicNavbar currentPath="/login" onNavigate={onNavigate} />

      <main className="mx-auto max-w-[1120px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Authentication Card */}
          <section className="lg:col-span-6 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-6 sm:p-8 space-y-5">
            <div className="space-y-3">
              <MaintenaXLogo size="lg" />
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 font-mono text-xs font-medium text-[#D95200]">
                  <Lock className="h-3.5 w-3.5" />
                  <span>{t('login.kicker')} · Supabase Auth</span>
                </div>
                <h1 className="font-display text-2xl font-bold text-[#0F172A]">
                  {mode === 'login' ? t('login.title') : t('login.resetTitle')}
                </h1>
                <p className="text-xs text-[#64748B]">
                  {mode === 'login'
                    ? t('login.subtitle')
                    : mode === 'forgot_email'
                      ? 'Saisissez votre adresse e-mail professionnelle pour recevoir un lien sécurisé de réinitialisation.'
                      : 'Définissez votre nouveau mot de passe sécurisé (minimum 8 caractères).'}
                </p>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B91C1C] space-y-2">
                <div>{errorMsg}</div>
                {needsEmailConfirm && email.trim() && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleResendConfirm()}
                    className="inline-flex items-center gap-1.5 rounded border border-[#FECACA] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C] hover:bg-[#FFF5F5]"
                  >
                    <Mail className="h-3 w-3" />
                    <span>Renvoyer l’e-mail de confirmation</span>
                  </button>
                )}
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
                    autoComplete="email"
                    placeholder="prenom.nom@entreprise.com"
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
                      autoComplete="current-password"
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 pe-10 text-sm focus:border-[#FF6B00] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute inset-y-0 end-0 px-3 text-[#64748B] hover:text-[#0F172A]"
                      aria-label="Afficher ou masquer le mot de passe"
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
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#0B1F3A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#16345E] disabled:opacity-60"
                >
                  <span>{loading ? 'Connexion en cours…' : t('login.submit')}</span>
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </button>
              </form>
            )}

            {mode === 'forgot_email' && (
              <form onSubmit={handleSendResetEmail} className="space-y-4">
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
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#FF6B00] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#E05800] disabled:opacity-60"
                >
                  <Mail className="h-4 w-4" />
                  <span>
                    {loading ? 'Envoi en cours…' : t('login.resetSendBtn')}
                  </span>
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

            {mode === 'recovery_update' && (
              <form onSubmit={handleCompleteRecovery} className="space-y-4">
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
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#0B1F3A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#16345E] disabled:opacity-60"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>
                    {loading
                      ? 'Mise à jour…'
                      : t('login.resetSubmitBtn')}
                  </span>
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

          {/* Security & Multi-Tenant Architecture Panel */}
          <section className="lg:col-span-6 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#DDE3EA] px-6 py-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#0F172A]">
                  Authentification & Cloisonnement Multi-Entreprises
                </h2>
                <p className="text-xs text-[#64748B]">
                  Chaque session est authentifiée via Supabase Auth et vérifiée côté PostgreSQL RLS.
                </p>
              </div>
              <ShieldCheck className="h-5 w-5 text-[#0F766E] shrink-0" />
            </div>

            <div className="p-6 space-y-5 text-xs text-[#334155]">
              <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
                <div className="font-semibold text-[#0F172A] flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[#FF6B00]" />
                  <span>Créer une nouvelle entreprise</span>
                </div>
                <p className="text-[#64748B] leading-relaxed">
                  L’inscription crée votre compte utilisateur Supabase, votre société locataire dans PostgreSQL, votre rôle Administrateur Entreprise et un essai complet de 14 jours.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('/register')}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#D95200] hover:text-[#0B1F3A]"
                >
                  <span>Provisionner mon espace entreprise</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-2.5">
                <div className="font-semibold text-[#0F172A]">
                  Portails disponibles selon votre rôle RBAC :
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    {
                      role: t('role.company_admin'),
                      path: '/app/[slug]/admin',
                      desc: 'Clients, facturation, équipe, rôles et branding.',
                    },
                    {
                      role: t('role.technical_manager'),
                      path: '/app/[slug]/operations',
                      desc: 'Dispatch, planning, carte GPS, stocks et parc.',
                    },
                    {
                      role: t('role.technician'),
                      path: '/app/[slug]/tech',
                      desc: 'Missions assignées, GPS terrain, pièces et signature.',
                    },
                    {
                      role: t('role.client'),
                      path: '/app/[slug]/portal',
                      desc: 'Parc dédié, demandes d’intervention et factures.',
                    },
                  ].map((item) => (
                    <div
                      key={item.role}
                      className="rounded border border-[#E2E8F0] p-3 space-y-1"
                    >
                      <div className="font-semibold text-[#0B1F3A]">
                        {item.role}
                      </div>
                      <div className="font-mono text-[11px] text-[#D95200]">
                        {item.path}
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        {item.desc}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
