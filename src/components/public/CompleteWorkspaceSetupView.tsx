import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { SUPPORTED_CURRENCIES, type CurrencyCode } from '../../core/currency';
import { useI18n } from '../../core/i18n/I18nContext';
import {
  LANGUAGE_OPTIONS,
  type SupportedLanguage,
} from '../../core/i18n/types';
import {
  type BillingInterval,
  getDefaultTimezoneForCountry,
  type PlanCode,
  SAAS_PLANS,
  type SaasPlanSpec,
  TIMEZONE_OPTIONS,
} from '../../core/saas-store';
import {
  normalizeTenantSlug,
  type PendingCompanyMetadata,
} from '../../modules/auth/auth-service';
import { MaintenaXLogo } from '../brand/MaintenaXLogo';

interface CompleteWorkspaceSetupViewProps {
  email: string;
  plans?: SaasPlanSpec[];
  initialDraft: PendingCompanyMetadata | null;
  initialError: string | null;
  onCompleteSetup: (draft: PendingCompanyMetadata) => Promise<void>;
  onRefreshSession: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function CompleteWorkspaceSetupView({
  email,
  plans = SAAS_PLANS,
  initialDraft,
  initialError,
  onCompleteSetup,
  onRefreshSession,
  onSignOut,
}: CompleteWorkspaceSetupViewProps) {
  const { t, lang } = useI18n();

  const [companyName, setCompanyName] = useState(
    initialDraft?.companyName ?? '',
  );
  const [slug, setSlug] = useState(initialDraft?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(Boolean(initialDraft?.slug));
  const [country, setCountry] = useState(initialDraft?.country || 'Guinée');
  const [city, setCity] = useState(initialDraft?.city || 'Conakry');
  const [address, setAddress] = useState(initialDraft?.address ?? '');
  const [phone, setPhone] = useState(initialDraft?.phone ?? '');
  const [companyEmail, setCompanyEmail] = useState(
    initialDraft?.companyEmail || email,
  );
  const [website, setWebsite] = useState(initialDraft?.website ?? '');
  const [language, setLanguage] = useState<SupportedLanguage>(
    (initialDraft?.language as SupportedLanguage) || lang || 'fr',
  );
  const [currency, setCurrency] = useState<CurrencyCode>(
    (initialDraft?.currency as CurrencyCode) || 'GNF',
  );
  const [timezone, setTimezone] = useState(
    initialDraft?.timezone || 'Africa/Conakry',
  );
  const [adminName, setAdminName] = useState(initialDraft?.adminName ?? '');
  const [adminTitle, setAdminTitle] = useState(
    initialDraft?.adminTitle || 'Directeur Général',
  );
  const [planCode, setPlanCode] = useState<PlanCode>(
    (initialDraft?.planCode as PlanCode) || 'growth',
  );
  const [billingInterval, setBillingInterval] = useState<BillingInterval>(
    initialDraft?.billingInterval === 'annual' ? 'annual' : 'monthly',
  );

  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);

  useEffect(() => {
    setErrorMsg(initialError);
  }, [initialError]);

  useEffect(() => {
    if (!initialDraft) return;
    setCompanyName((prev) => prev || initialDraft.companyName || '');
    setSlug((prev) => prev || initialDraft.slug || '');
    setSlugEdited(Boolean(initialDraft.slug));
    if (initialDraft.country) setCountry(initialDraft.country);
    if (initialDraft.city) setCity(initialDraft.city);
    if (initialDraft.address) setAddress(initialDraft.address);
    if (initialDraft.phone) setPhone(initialDraft.phone);
    if (initialDraft.companyEmail) setCompanyEmail(initialDraft.companyEmail);
    if (initialDraft.website) setWebsite(initialDraft.website);
    if (initialDraft.language) {
      setLanguage(initialDraft.language as SupportedLanguage);
    }
    if (initialDraft.currency) {
      setCurrency(initialDraft.currency as CurrencyCode);
    }
    if (initialDraft.timezone) setTimezone(initialDraft.timezone);
    if (initialDraft.adminName) setAdminName(initialDraft.adminName);
    if (initialDraft.adminTitle) setAdminTitle(initialDraft.adminTitle);
    if (initialDraft.planCode) setPlanCode(initialDraft.planCode as PlanCode);
    if (initialDraft.billingInterval === 'annual') {
      setBillingInterval('annual');
    }
  }, [initialDraft]);

  const handleNameChange = (val: string) => {
    setCompanyName(val);
    if (!slugEdited) {
      setSlug(normalizeTenantSlug(val));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanName = companyName.trim();
    const cleanSlug = normalizeTenantSlug(slug || cleanName);
    if (cleanName.length < 2) {
      setErrorMsg('Le nom de l’entreprise doit contenir au moins 2 caractères.');
      return;
    }
    if (cleanSlug.length < 3) {
      setErrorMsg(
        'L’identifiant URL (slug) doit contenir au moins 3 caractères alphanumériques.',
      );
      return;
    }
    setSlug(cleanSlug);
    setSubmitting(true);
    try {
      await onCompleteSetup({
        companyName: cleanName,
        slug: cleanSlug,
        address: address.trim(),
        phone: phone.trim(),
        companyEmail: (companyEmail || email).trim().toLowerCase(),
        website: website.trim(),
        country: country.trim() || 'Guinée',
        city: city.trim() || 'Conakry',
        language,
        currency,
        timezone,
        adminName: adminName.trim(),
        adminTitle: adminTitle.trim() || 'Directeur Général',
        planCode,
        billingInterval,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible de finaliser le provisionnement de votre entreprise.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefresh = async () => {
    setErrorMsg(null);
    setRefreshing(true);
    try {
      await onRefreshSession();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible d’actualiser la session.',
      );
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F172A] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-[720px] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <MaintenaXLogo size="lg" />
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={refreshing || submitting}
              onClick={() => void handleRefresh()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
              />
              <span>Actualiser</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void onSignOut()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t('common.signOut')}</span>
            </button>
          </div>
        </div>

        <section className="rounded-lg border border-[#DDE3EA] bg-white p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#FFF7ED] text-[#D95200] border border-[#FED7AA]">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h1 className="font-display text-xl font-bold text-[#0F172A]">
                Finaliser la création de votre entreprise
              </h1>
              <p className="text-xs text-[#475569] leading-relaxed">
                Votre compte Supabase Auth{' '}
                <span className="font-mono font-semibold text-[#0F172A]">
                  {email}
                </span>{' '}
                est actif, mais aucune entreprise ne lui est encore rattachée.
                Complétez ou vérifiez les informations ci-dessous pour créer
                votre espace locataire, votre rôle Administrateur Entreprise et
                votre essai de 14 jours.
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#991B1B]">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Nom de l’entreprise *
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Ex. Guinée Industrie Maintenance"
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Identifiant URL (slug) *
                </label>
                <div
                  dir="ltr"
                  className="flex items-center rounded-md border border-[#CBD5E1] overflow-hidden focus-within:border-[#FF6B00]"
                >
                  <span className="bg-[#F8FAFC] border-e border-[#CBD5E1] px-2.5 py-2 font-mono text-[11px] text-[#64748B]">
                    /app/
                  </span>
                  <input
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => {
                      setSlugEdited(true);
                      setSlug(normalizeTenantSlug(e.target.value));
                    }}
                    placeholder="mon-entreprise"
                    className="flex-1 min-w-0 px-2.5 py-2 font-mono text-xs focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Nom complet de l’administrateur *
                </label>
                <input
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  placeholder="Prénom Nom"
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Fonction
                </label>
                <input
                  type="text"
                  value={adminTitle}
                  onChange={(e) => setAdminTitle(e.target.value)}
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Pays
                </label>
                <select
                  value={country}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCountry(next);
                    setTimezone(getDefaultTimezoneForCountry(next));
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
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Ville
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Téléphone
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Langue
                </label>
                <select
                  value={language}
                  onChange={(e) =>
                    setLanguage(e.target.value as SupportedLanguage)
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
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Devise
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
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
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Fuseau horaire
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Forfait d’essai 14 jours
                </label>
                <select
                  value={planCode}
                  onChange={(e) => setPlanCode(e.target.value as PlanCode)}
                  className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                >
                  {plans.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name} — {p.seatLimit} utilisateurs / {p.equipmentLimit}{' '}
                      équipements
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">
                  Cycle de facturation après essai
                </label>
                <select
                  value={billingInterval}
                  onChange={(e) =>
                    setBillingInterval(e.target.value as BillingInterval)
                  }
                  className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm focus:border-[#FF6B00] focus:outline-none"
                >
                  <option value="monthly">Mensuel</option>
                  <option value="annual">Annuel (-20 %)</option>
                </select>
              </div>
            </div>

            <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs text-[#475569] flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#0F766E] shrink-0" />
              <span>
                Aucune donnée fiscale ou bancaire fictive n’est générée : vous
                pourrez renseigner vos NIF, RCCM et coordonnées Mobile Money
                depuis les paramètres entreprise.
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
              <p className="text-[11px] text-[#64748B]">
                Si vous avez été invité par une entreprise existante, cliquez
                sur « Actualiser » au lieu de créer une nouvelle société.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-md bg-[#FF6B00] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#E05800] disabled:opacity-60"
              >
                <span>
                  {submitting
                    ? 'Création de l’entreprise…'
                    : 'Créer mon espace entreprise'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
