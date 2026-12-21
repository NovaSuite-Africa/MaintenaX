import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ImagePlus,
  Mail,
} from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { SUPPORTED_CURRENCIES, type CurrencyCode } from '../../core/currency';
import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';
import {
  LANGUAGE_OPTIONS,
  type SupportedLanguage,
} from '../../core/i18n/types';
import {
  BillingInterval,
  getDefaultTimezoneForCountry,
  PlanCode,
  SAAS_PLANS,
  type SaasPlanSpec,
  TIMEZONE_OPTIONS,
} from '../../core/saas-store';
import { normalizeTenantSlug } from '../../modules/auth/auth-service';
import { MaintenaXLogo } from '../brand/MaintenaXLogo';
import { PublicNavbar } from './PublicNavbar';

export interface RegistrationPayload {
  companyName: string;
  slug: string;
  logoUrl: string | null;
  address: string;
  phone: string;
  companyEmail: string;
  website: string;
  country: string;
  city: string;
  language: SupportedLanguage;
  currency: CurrencyCode;
  timezone: string;
  adminName: string;
  adminTitle: string;
  adminEmail: string;
  password: string;
  planCode: PlanCode;
  billingInterval: BillingInterval;
}

export interface RegistrationResult {
  requiresEmailConfirmation: boolean;
  companySlug: string;
  email: string;
}

interface RegisterPageProps {
  plans?: SaasPlanSpec[];
  initialPlan?: PlanCode;
  initialInterval?: BillingInterval;
  onNavigate: (path: string) => void;
  onRegisterTenant: (
    payload: RegistrationPayload,
  ) => Promise<RegistrationResult>;
  onResendConfirmation?: (email: string) => Promise<void>;
}

function slugify(value: string): string {
  return normalizeTenantSlug(value).slice(0, 42);
}

export function RegisterPage({
  plans = SAAS_PLANS,
  initialPlan = 'growth',
  initialInterval = 'monthly',
  onNavigate,
  onRegisterTenant,
  onResendConfirmation,
}: RegisterPageProps) {
  const { t, lang } = useI18n();
  const { formatMoney } = useCurrency();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [companyName, setCompanyName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [country, setCountry] = useState('Guinée');
  const [city, setCity] = useState('Conakry');
  const [companyLanguage, setCompanyLanguage] =
    useState<SupportedLanguage>(lang);
  const [companyCurrency, setCompanyCurrency] = useState<CurrencyCode>('GNF');
  const [timezone, setTimezone] = useState('Africa/Conakry');

  const [adminName, setAdminName] = useState('');
  const [adminTitle, setAdminTitle] = useState('Directeur Général');
  const [adminEmail, setAdminEmail] = useState('');
  const [password, setPassword] = useState('');

  const [planCode, setPlanCode] = useState<PlanCode>(initialPlan);
  const [billingInterval, setBillingInterval] =
    useState<BillingInterval>(initialInterval);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmationPending, setConfirmationPending] =
    useState<RegistrationResult | null>(null);
  const [resendInfo, setResendInfo] = useState<string | null>(null);

  const handleCompanyNameChange = (val: string) => {
    setCompanyName(val);
    if (!slugEdited) {
      setSlug(slugify(val));
    }
  };

  const handleLogoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setErrorMsg('Format de logo non supporté. Utilisez PNG, JPEG ou WebP.');
      e.target.value = '';
      return;
    }
    if (file.size > 400 * 1024) {
      setErrorMsg('Le logo ne doit pas dépasser 400 Ko.');
      e.target.value = '';
      return;
    }
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleNextStep1 = () => {
    const cleanName = companyName.trim();
    const cleanSlug = slugify(slug);
    if (cleanName.length < 3) {
      setErrorMsg(t('register.errCompany'));
      return;
    }
    if (cleanSlug.length < 3) {
      setErrorMsg(t('register.errSlugLen'));
      return;
    }
    setSlug(cleanSlug);
    setErrorMsg(null);
    setStep(2);
  };

  const handleNextStep2 = () => {
    if (adminName.trim().length < 3) {
      setErrorMsg(t('register.errAdminName'));
      return;
    }
    if (!adminEmail.includes('@') || !adminEmail.includes('.')) {
      setErrorMsg(t('register.errEmail'));
      return;
    }
    if (password.length < 8) {
      setErrorMsg(t('register.errPassword'));
      return;
    }
    setErrorMsg(null);
    setStep(3);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const result = await onRegisterTenant({
        companyName: companyName.trim(),
        slug: slugify(slug),
        logoUrl,
        address: address.trim(),
        phone: phone.trim(),
        companyEmail:
          companyEmail.trim().toLowerCase() || adminEmail.trim().toLowerCase(),
        website: website.trim(),
        country: country.trim(),
        city: city.trim(),
        language: companyLanguage,
        currency: companyCurrency,
        timezone,
        adminName: adminName.trim(),
        adminTitle: adminTitle.trim() || t('role.company_admin'),
        adminEmail: adminEmail.trim().toLowerCase(),
        password,
        planCode,
        billingInterval,
      });
      if (result.requiresEmailConfirmation) {
        setConfirmationPending(result);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible de créer le compte entreprise sur Supabase.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!confirmationPending || !onResendConfirmation) return;
    setResendInfo(null);
    setErrorMsg(null);
    try {
      await onResendConfirmation(confirmationPending.email);
      setResendInfo(
        `Lien de confirmation renvoyé à ${confirmationPending.email}.`,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erreur lors du renvoi.',
      );
    }
  };

  const selectedPlan =
    plans.find((p) => p.code === planCode) ?? plans[1] ?? SAAS_PLANS[1];
  const monthlyPrice =
    billingInterval === 'annual'
      ? selectedPlan.annualMonthlyPriceXof
      : selectedPlan.monthlyPriceXof;

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F172A]">
      <PublicNavbar currentPath="/register" onNavigate={onNavigate} />

      <main className="mx-auto max-w-[780px] px-4 py-10 sm:px-6 space-y-6">
        <div className="space-y-3">
          <MaintenaXLogo size="lg" />
          <div>
            <p className="font-mono text-xs font-medium text-[#D95200]">
              {t('register.kicker')}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
              {t('register.title')}
            </h1>
            <p className="text-sm text-[#475569] mt-1">
              {t('register.subtitle')}
            </p>
          </div>
        </div>

        {confirmationPending ? (
          <section className="rounded-lg border border-[#A7F3D0] bg-[#FFFFFF] p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-6 w-6 text-[#0F766E] shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  Confirmez votre adresse e-mail pour finaliser la création
                </h2>
                <p className="text-xs text-[#475569] leading-relaxed">
                  Un compte Supabase Auth a été créé pour{' '}
                  <span className="font-mono font-semibold text-[#0F172A]">
                    {confirmationPending.email}
                  </span>
                  . Cliquez sur le lien de confirmation envoyé dans votre boîte
                  de réception, puis connectez-vous : votre entreprise{' '}
                  <span className="font-mono font-semibold text-[#D95200]">
                    /app/{confirmationPending.companySlug}
                  </span>{' '}
                  sera provisionnée automatiquement dès l’ouverture de votre
                  première session confirmée.
                </p>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs font-medium text-[#B91C1C]">
                {errorMsg}
              </div>
            )}

            {resendInfo && (
              <div className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-xs font-medium text-[#065F46]">
                {resendInfo}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/login')}
                className="inline-flex items-center gap-2 rounded-md bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#16345E]"
              >
                <span>Aller à la connexion</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              {onResendConfirmation && (
                <button
                  type="button"
                  onClick={() => void handleResend()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-medium text-[#334155] hover:border-[#FF6B00] hover:text-[#D95200]"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Renvoyer l’e-mail de confirmation</span>
                </button>
              )}
            </div>
          </section>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3">
              {[
                { num: 1, label: t('register.step1') },
                { num: 2, label: t('register.step2') },
                { num: 3, label: t('register.step3') },
              ].map((item) => (
                <div
                  key={item.num}
                  className={`rounded-md border px-3 py-2.5 text-xs font-medium ${
                    step === item.num
                      ? 'border-[#FF6B00] bg-[#FFF7ED] text-[#D95200]'
                      : step > item.num
                        ? 'border-[#DDE3EA] bg-[#FFFFFF] text-[#0F766E]'
                        : 'border-[#DDE3EA] bg-[#FFFFFF] text-[#64748B]'
                  }`}
                >
                  {item.label}
                </div>
              ))}
            </div>

            <form
              onSubmit={handleSubmit}
              className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-6 sm:p-8 space-y-6"
            >
              {errorMsg && (
                <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#B91C1C]">
                  {errorMsg}
                </div>
              )}

              {step === 1 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#334155] mb-1.5">
                        {t('companySettings.name')}
                      </label>
                      <input
                        type="text"
                        value={companyName}
                        onChange={(e) =>
                          handleCompanyNameChange(e.target.value)
                        }
                        placeholder={t('register.companyPlaceholder')}
                        className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1.5">
                        {t('companySettings.logo')}
                      </label>
                      <div className="flex items-center gap-2">
                        {logoUrl && (
                          <img
                            src={logoUrl}
                            alt={companyName || 'Logo'}
                            className="h-9 w-9 rounded border border-[#CBD5E1] bg-white object-contain p-0.5 shrink-0"
                          />
                        )}
                        <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#334155] hover:border-[#FF6B00] hover:text-[#D95200]">
                          <ImagePlus className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            {t('companySettings.uploadLogo')}
                          </span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleLogoUpload}
                            className="sr-only"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1.5">
                      {t('register.slugLabel')}
                    </label>
                    <div
                      dir="ltr"
                      className="flex items-center rounded-md border border-[#CBD5E1] overflow-hidden focus-within:border-[#FF6B00]"
                    >
                      <span className="bg-[#F8FAFC] border-e border-[#CBD5E1] px-3 py-2 font-mono text-xs text-[#64748B]">
                        /app/
                      </span>
                      <input
                        type="text"
                        value={slug}
                        onChange={(e) => {
                          setSlugEdited(true);
                          setSlug(slugify(e.target.value));
                        }}
                        placeholder="mon-entreprise"
                        className="flex-1 px-3 py-2 font-mono text-sm focus:outline-none"
                      />
                      <span className="bg-[#F8FAFC] border-s border-[#CBD5E1] px-3 py-2 font-mono text-xs text-[#64748B]">
                        /admin
                      </span>
                    </div>
                    {slug && (
                      <p className="mt-1.5 text-xs text-[#0F766E]">
                        URL d’entreprise : /app/{slug}/admin
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1.5">
                      {t('companySettings.address')}
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Zone Industrielle, Avenue…"
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1.5">
                        {t('companySettings.phone')}
                      </label>
                      <input
                        dir="ltr"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+224 622 00 00 00"
                        className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1.5">
                        {t('companySettings.email')}
                      </label>
                      <input
                        dir="ltr"
                        type="email"
                        value={companyEmail}
                        onChange={(e) => setCompanyEmail(e.target.value)}
                        placeholder="contact@entreprise.com"
                        className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1.5">
                        {t('companySettings.website')}
                      </label>
                      <input
                        dir="ltr"
                        type="url"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        placeholder="https://entreprise.com"
                        className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1.5">
                        {t('companySettings.country')}
                      </label>
                      <select
                        value={country}
                        onChange={(e) => {
                          const nextCountry = e.target.value;
                          setCountry(nextCountry);
                          setTimezone(getDefaultTimezoneForCountry(nextCountry));
                        }}
                        className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                      >
                        <option value="Guinée">Guinée</option>
                        <option value="Sénégal">Sénégal</option>
                        <option value="Côte d’Ivoire">Côte d’Ivoire</option>
                        <option value="Cameroun">Cameroun</option>
                        <option value="Mali">Mali</option>
                        <option value="France">France</option>
                        <option value="United Kingdom">United Kingdom</option>
                        <option value="United States">United States</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1.5">
                        {t('companySettings.city')}
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1.5">
                        {t('companySettings.language')}
                      </label>
                      <select
                        value={companyLanguage}
                        onChange={(e) =>
                          setCompanyLanguage(
                            e.target.value as SupportedLanguage,
                          )
                        }
                        className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                      >
                        {LANGUAGE_OPTIONS.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.nativeLabel}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1.5">
                        {t('companySettings.currency')}
                      </label>
                      <select
                        value={companyCurrency}
                        onChange={(e) =>
                          setCompanyCurrency(e.target.value as CurrencyCode)
                        }
                        className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-sm focus:border-[#FF6B00] focus:outline-none"
                      >
                        {SUPPORTED_CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code} — {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1.5">
                        {t('companySettings.timezone')}
                      </label>
                      <select
                        value={timezone}
                        onChange={(e) => setTimezone(e.target.value)}
                        className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
                      >
                        {TIMEZONE_OPTIONS.map((tz) => (
                          <option key={tz.id} value={tz.id}>
                            {tz.label} ({tz.offset})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={handleNextStep1}
                      className="inline-flex items-center gap-2 rounded-md bg-[#0B1F3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#16345E]"
                    >
                      <span>{t('common.continue')}</span>
                      <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                    </button>
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1.5">
                        {t('register.adminName')}
                      </label>
                      <input
                        type="text"
                        value={adminName}
                        onChange={(e) => setAdminName(e.target.value)}
                        placeholder={t('register.adminPlaceholder')}
                        className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1.5">
                        {t('register.jobTitle')}
                      </label>
                      <input
                        type="text"
                        value={adminTitle}
                        onChange={(e) => setAdminTitle(e.target.value)}
                        className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1.5">
                      {t('register.email')}
                    </label>
                    <input
                      dir="ltr"
                      type="email"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="admin@entreprise.com"
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1.5">
                      {t('register.password')}
                    </label>
                    <input
                      dir="ltr"
                      type="password"
                      minLength={8}
                      placeholder="Minimum 8 caractères"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] px-4 py-2 text-sm font-medium text-[#334155] hover:bg-[#F8FAFC]"
                    >
                      <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
                      <span>{t('common.back')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleNextStep2}
                      className="inline-flex items-center gap-2 rounded-md bg-[#0B1F3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#16345E]"
                    >
                      <span>{t('register.choosePlan')}</span>
                      <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                    </button>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#334155]">
                      {t('register.postTrialCycle')}
                    </span>
                    <div className="inline-flex rounded-md border border-[#DDE3EA] p-0.5">
                      <button
                        type="button"
                        onClick={() => setBillingInterval('monthly')}
                        className={`rounded px-3 py-1 text-xs font-medium ${
                          billingInterval === 'monthly'
                            ? 'bg-[#0B1F3A] text-white'
                            : 'text-[#475569]'
                        }`}
                      >
                        {t('pricing.monthly')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setBillingInterval('annual')}
                        className={`rounded px-3 py-1 text-xs font-medium ${
                          billingInterval === 'annual'
                            ? 'bg-[#0B1F3A] text-white'
                            : 'text-[#475569]'
                        }`}
                      >
                        {t('pricing.annual')}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {plans.map((plan) => {
                      const p =
                        billingInterval === 'annual'
                          ? plan.annualMonthlyPriceXof
                          : plan.monthlyPriceXof;
                      const active = planCode === plan.code;
                      return (
                        <button
                          key={plan.code}
                          type="button"
                          onClick={() => setPlanCode(plan.code)}
                          className={`rounded-md border p-4 text-start transition-colors ${
                            active
                              ? 'border-[#FF6B00] bg-[#FFF7ED]'
                              : 'border-[#DDE3EA] bg-[#FFFFFF] hover:bg-[#F8FAFC]'
                          }`}
                        >
                          <div className="font-display text-sm font-bold text-[#0F172A]">
                            {plan.name}
                          </div>
                          <div className="mt-1 font-mono text-base font-semibold text-[#D95200] tabular-nums">
                            {formatMoney(p, companyCurrency)} /{' '}
                            {t('common.month')}
                          </div>
                          <div className="mt-2 text-xs text-[#64748B]">
                            {plan.seatLimit} {t('register.seats')} ·{' '}
                            {plan.equipmentLimit} {t('register.assets')}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-md border border-[#DDE3EA] bg-[#F8FAFC] p-4 space-y-1.5 text-xs text-[#334155]">
                    <div className="flex items-center gap-2 font-medium text-[#0F172A]">
                      <Check className="h-4 w-4 text-[#0F766E]" />
                      <span>{t('register.trialNoteTitle')}</span>
                    </div>
                    <p className="text-[#64748B] ps-6">
                      {t('register.tenantLabel')}{' '}
                      <span className="font-mono text-[#0F172A]">
                        /app/{slug}
                      </span>{' '}
                      ({companyCurrency}) · {t('register.postTrialRate')}{' '}
                      {formatMoney(monthlyPrice, companyCurrency)} /{' '}
                      {t('common.month')}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setStep(2)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] px-4 py-2 text-sm font-medium text-[#334155] hover:bg-[#F8FAFC]"
                    >
                      <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
                      <span>{t('common.back')}</span>
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 rounded-md bg-[#FF6B00] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#E05800] disabled:opacity-60"
                    >
                      <span>
                        {submitting
                          ? 'Création sur Supabase en cours…'
                          : t('register.provisionSubmit')}
                      </span>
                      <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                    </button>
                  </div>
                </div>
              )}
            </form>
          </>
        )}
      </main>
    </div>
  );
}
