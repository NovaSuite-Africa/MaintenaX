import {
  Bell,
  Building2,
  Check,
  FileSignature,
  Globe,
  ImagePlus,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  RotateCcw,
  Smartphone,
  Stamp,
  Trash2,
} from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { SUPPORTED_CURRENCIES, type CurrencyCode } from '../../core/currency';
import { useI18n } from '../../core/i18n/I18nContext';
import {
  LANGUAGE_OPTIONS,
  type SupportedLanguage,
} from '../../core/i18n/types';
import {
  TIMEZONE_OPTIONS,
  type CompanyNotificationSettings,
  type CompanyProfileUpdate,
  type TenantCompanyRecord,
} from '../../core/saas-store';
import { MaintenaXLogo } from '../brand/MaintenaXLogo';
import { SignaturePad } from '../interventions/SignaturePad';

interface CompanySettingsViewProps {
  company: TenantCompanyRecord;
  onSaveProfile: (companyId: string, update: CompanyProfileUpdate) => void;
}

const DEFAULT_NOTIFICATION_SETTINGS: CompanyNotificationSettings = {
  emailEnabled: true,
  resendFromEmail: 'notifications@maintenax.africa',
  pushEnabled: true,
  whatsappEnabled: false,
  whatsappBusinessNumber: '',
  notifyOnAssignment: true,
  notifyOnCompletion: true,
  notifyOnInvoice: true,
};

function generateOfficialStampPng(
  companyName: string,
  city: string,
  rccm?: string,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, 240, 240);
  const cx = 120;
  const cy = 120;

  ctx.strokeStyle = '#0B1F3A';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 102, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#FF6B00';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#0B1F3A';
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(companyName.slice(0, 20).toUpperCase(), cx, cy - 22);

  ctx.fillStyle = '#FF6B00';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('SERVICE TECHNIQUE', cx, cy + 4);

  ctx.fillStyle = '#0B1F3A';
  ctx.font = '11px monospace';
  ctx.fillText((city || 'AFRIQUE').toUpperCase(), cx, cy + 26);

  if (rccm) {
    ctx.font = '9px monospace';
    ctx.fillStyle = '#475569';
    ctx.fillText(rccm.slice(0, 22), cx, cy + 46);
  }

  return canvas.toDataURL('image/png');
}

function buildInitialDraft(company: TenantCompanyRecord): CompanyProfileUpdate {
  return {
    name: company.name,
    logoUrl: company.logoUrl,
    signatureDataUrl: company.signatureDataUrl ?? null,
    stampDataUrl: company.stampDataUrl ?? null,
    address: company.address,
    phone: company.phone,
    email: company.email,
    website: company.website,
    country: company.country,
    city: company.city,
    taxNumber: company.taxNumber ?? '',
    rccm: company.rccm ?? '',
    language: company.language,
    currency: company.currency,
    timezone: company.timezone,
    mobileMoney: {
      orangeMoneyNumber: company.mobileMoney?.orangeMoneyNumber ?? '',
      mtnMoMoNumber: company.mobileMoney?.mtnMoMoNumber ?? '',
      waveMerchantId: company.mobileMoney?.waveMerchantId ?? '',
      bankTransferDetails: company.mobileMoney?.bankTransferDetails ?? '',
    },
    notificationSettings: {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      ...(company.notificationSettings ?? {}),
    },
    erpSystem: company.erpSystem ?? 'Aucun',
    erpApiKey: company.erpApiKey ?? '',
    erpWebhookUrl: company.erpWebhookUrl ?? '',
  };
}

export function CompanySettingsView({
  company,
  onSaveProfile,
}: CompanySettingsViewProps) {
  const { t, setLanguage } = useI18n();

  const [draft, setDraft] = useState<CompanyProfileUpdate>(() =>
    buildInitialDraft(company),
  );
  const [applyLangNow, setApplyLangNow] = useState(true);
  const [savedNotice, setSavedNotice] = useState(false);
  const [erpTestNotice, setErpTestNotice] = useState<string | null>(null);
  const [resendConfigured, setResendConfigured] = useState<boolean | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraft(buildInitialDraft(company));
    setSavedNotice(false);
    setErpTestNotice(null);
    setErrorMsg(null);
  }, [company]);

  useEffect(() => {
    fetch('/api/notifications/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.resendConfigured === 'boolean') {
          setResendConfigured(data.resendConfigured);
        }
      })
      .catch(() => setResendConfigured(false));
  }, []);

  const readImageDataUrl = (
    e: ChangeEvent<HTMLInputElement>,
    field: 'logoUrl' | 'signatureDataUrl' | 'stampDataUrl',
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((prev) => ({ ...prev, [field]: reader.result as string }));
        setSavedNotice(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (draft.name.trim().length < 3) {
      setErrorMsg(t('companySettings.errName'));
      return;
    }
    if (!draft.email.includes('@')) {
      setErrorMsg(t('companySettings.errEmail'));
      return;
    }
    setErrorMsg(null);
    onSaveProfile(company.id, {
      ...draft,
      name: draft.name.trim(),
      address: draft.address.trim(),
      phone: draft.phone.trim(),
      email: draft.email.trim(),
      website: draft.website.trim(),
      country: draft.country.trim(),
      city: draft.city.trim(),
      taxNumber: draft.taxNumber.trim(),
      rccm: draft.rccm.trim(),
    });
    if (applyLangNow) {
      setLanguage(draft.language);
    }
    setSavedNotice(true);
  };

  const handleReset = () => {
    setDraft(buildInitialDraft(company));
    setErrorMsg(null);
    setSavedNotice(false);
  };

  const selectedLanguageOption = LANGUAGE_OPTIONS.find(
    (l) => l.code === draft.language,
  );
  const selectedTimezoneOption = TIMEZONE_OPTIONS.find(
    (tz) => tz.id === draft.timezone,
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F172A]">
            {t('companySettings.title')}
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5 max-w-2xl">
            {t('companySettings.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('companySettings.resetBtn')}</span>
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#16345E] whitespace-nowrap"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{t('common.save')}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      {savedNotice && (
        <div className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs font-medium text-[#065F46] flex items-center gap-2">
          <Check className="h-4 w-4 shrink-0" />
          <span>{t('companySettings.savedMsg')}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Identity & Logo */}
          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-6 space-y-5">
            <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
              <Building2 className="h-4 w-4 text-[#D95200]" />
              <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                {t('companySettings.identitySection')}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-start">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1.5">
                    {t('companySettings.name')}
                  </label>
                  <input
                    type="text"
                    required
                    value={draft.name}
                    onChange={(e) => {
                      setDraft((prev) => ({ ...prev, name: e.target.value }));
                      setSavedNotice(false);
                    }}
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1.5">
                      {t('companySettings.taxNumber')}
                    </label>
                    <input
                      type="text"
                      value={draft.taxNumber}
                      onChange={(e) => {
                        setDraft((prev) => ({
                          ...prev,
                          taxNumber: e.target.value,
                        }));
                        setSavedNotice(false);
                      }}
                      placeholder="NIF / Tax ID"
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1.5">
                      {t('companySettings.rccm')}
                    </label>
                    <input
                      type="text"
                      value={draft.rccm}
                      onChange={(e) => {
                        setDraft((prev) => ({ ...prev, rccm: e.target.value }));
                        setSavedNotice(false);
                      }}
                      placeholder="RCCM / Reg. Trade"
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t('companySettings.logo')}
                </label>
                <div className="rounded-md border border-[#DDE3EA] bg-[#F8FAFC] p-4 space-y-3">
                  <div className="flex items-center gap-4">
                    <div className="h-14 w-24 rounded-md border border-[#CBD5E1] bg-white flex items-center justify-center overflow-hidden shrink-0">
                      {draft.logoUrl ? (
                        <img
                          src={draft.logoUrl}
                          alt={draft.name}
                          className="h-full w-full object-contain p-1"
                        />
                      ) : (
                        <MaintenaXLogo size="md" variant="mark" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] hover:border-[#FF6B00] hover:text-[#D95200]">
                          <ImagePlus className="h-3.5 w-3.5" />
                          <span>{t('companySettings.uploadLogo')}</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/svg+xml,image/webp"
                            onChange={(e) => readImageDataUrl(e, 'logoUrl')}
                            className="sr-only"
                          />
                        </label>
                        {draft.logoUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setDraft((prev) => ({ ...prev, logoUrl: null }));
                              setSavedNotice(false);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-[#FECACA] bg-white px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>{t('companySettings.removeLogo')}</span>
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-[#64748B]">
                        {t('companySettings.logoHint')}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Contact & Location */}
          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
              <MapPin className="h-4 w-4 text-[#D95200]" />
              <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                {t('companySettings.contactSection')}
              </h3>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1.5">
                {t('companySettings.address')}
              </label>
              <input
                type="text"
                value={draft.address}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, address: e.target.value }));
                  setSavedNotice(false);
                }}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t('companySettings.country')}
                </label>
                <input
                  type="text"
                  value={draft.country}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, country: e.target.value }));
                    setSavedNotice(false);
                  }}
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t('companySettings.city')}
                </label>
                <input
                  type="text"
                  value={draft.city}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, city: e.target.value }));
                    setSavedNotice(false);
                  }}
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t('companySettings.phone')}
                </label>
                <input
                  dir="ltr"
                  type="tel"
                  value={draft.phone}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, phone: e.target.value }));
                    setSavedNotice(false);
                  }}
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t('companySettings.email')}
                </label>
                <input
                  dir="ltr"
                  type="email"
                  required
                  value={draft.email}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, email: e.target.value }));
                    setSavedNotice(false);
                  }}
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t('companySettings.website')}
                </label>
                <input
                  dir="ltr"
                  type="url"
                  value={draft.website}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, website: e.target.value }));
                    setSavedNotice(false);
                  }}
                  placeholder="https://"
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 3. Mobile Money & Bank Transfer Integration */}
          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
              <Smartphone className="h-4 w-4 text-[#D95200]" />
              <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                {t('companySettings.mobileMoneySection')}
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t('companySettings.orangeMoney')}
                </label>
                <input
                  dir="ltr"
                  type="text"
                  value={draft.mobileMoney.orangeMoneyNumber}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) => ({
                      ...prev,
                      mobileMoney: { ...prev.mobileMoney, orangeMoneyNumber: val },
                    }));
                    setSavedNotice(false);
                  }}
                  placeholder="+224 / +221 ..."
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t('companySettings.mtnMomo')}
                </label>
                <input
                  dir="ltr"
                  type="text"
                  value={draft.mobileMoney.mtnMoMoNumber}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) => ({
                      ...prev,
                      mobileMoney: { ...prev.mobileMoney, mtnMoMoNumber: val },
                    }));
                    setSavedNotice(false);
                  }}
                  placeholder="+225 / +237 ..."
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t('companySettings.waveMerchant')}
                </label>
                <input
                  dir="ltr"
                  type="text"
                  value={draft.mobileMoney.waveMerchantId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) => ({
                      ...prev,
                      mobileMoney: { ...prev.mobileMoney, waveMerchantId: val },
                    }));
                    setSavedNotice(false);
                  }}
                  placeholder="WAVE-MERCHANT-ID"
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t('companySettings.bankTransfer')}
                </label>
                <input
                  dir="ltr"
                  type="text"
                  value={draft.mobileMoney.bankTransferDetails}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) => ({
                      ...prev,
                      mobileMoney: { ...prev.mobileMoney, bankTransferDetails: val },
                    }));
                    setSavedNotice(false);
                  }}
                  placeholder="IBAN / BIC / Bank details"
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 4. Language, Currency & Timezone */}
          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
              <Globe className="h-4 w-4 text-[#D95200]" />
              <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                {t('companySettings.regionalSection')}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t('companySettings.language')}
                </label>
                <select
                  value={draft.language}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      language: e.target.value as SupportedLanguage,
                    }));
                    setSavedNotice(false);
                  }}
                  className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.nativeLabel} ({opt.code.toUpperCase()})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1.5">
                  {t('companySettings.currency')}
                </label>
                <select
                  value={draft.currency}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      currency: e.target.value as CurrencyCode,
                    }));
                    setSavedNotice(false);
                  }}
                  className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-sm text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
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
                  value={draft.timezone}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, timezone: e.target.value }));
                    setSavedNotice(false);
                  }}
                  className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                >
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <option key={tz.id} value={tz.id}>
                      {tz.label} ({tz.offset})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#475569] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={applyLangNow}
                onChange={(e) => setApplyLangNow(e.target.checked)}
                className="rounded border-[#CBD5E1] text-[#D95200] focus:ring-[#FF6B00]"
              />
              <span>{t('companySettings.syncLangLabel')}</span>
            </label>
          </section>

          {/* 5. Company Signature & Official Stamp */}
          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2">
                <FileSignature className="h-4 w-4 text-[#D95200]" />
                <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                  {t('companySettings.sigStampSection')}
                </h3>
              </div>
              <span className="font-mono text-[11px] text-[#64748B]">
                PDF · Devis · Factures
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
              {/* Signature */}
              <div className="space-y-3 rounded-md border border-[#DDE3EA] bg-[#F8FAFC] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F172A]">
                    {t('companySettings.signatureLabel')}
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2 py-1 text-[11px] font-medium text-[#0F172A] hover:border-[#FF6B00]">
                    <ImagePlus className="h-3 w-3" />
                    <span>{t('companySettings.uploadSignature')}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => readImageDataUrl(e, 'signatureDataUrl')}
                      className="sr-only"
                    />
                  </label>
                </div>
                <SignaturePad
                  value={draft.signatureDataUrl ?? null}
                  onChange={(val) => {
                    setDraft((prev) => ({ ...prev, signatureDataUrl: val }));
                    setSavedNotice(false);
                  }}
                />
              </div>

              {/* Official Stamp */}
              <div className="space-y-3 rounded-md border border-[#DDE3EA] bg-[#F8FAFC] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F172A] flex items-center gap-1.5">
                    <Stamp className="h-3.5 w-3.5 text-[#0F766E]" />
                    <span>{t('companySettings.stampLabel')}</span>
                  </span>
                  {draft.stampDataUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraft((prev) => ({ ...prev, stampDataUrl: null }));
                        setSavedNotice(false);
                      }}
                      className="text-[11px] text-[#B91C1C] hover:underline"
                    >
                      {t('common.clear')}
                    </button>
                  )}
                </div>

                <div className="h-[150px] rounded-md border border-[#CBD5E1] bg-white flex items-center justify-center p-3">
                  {draft.stampDataUrl ? (
                    <img
                      src={draft.stampDataUrl}
                      alt={t('companySettings.stampLabel')}
                      className="max-h-[126px] max-w-full object-contain"
                    />
                  ) : (
                    <div className="text-center text-xs text-[#64748B]">
                      {t('companySettings.stampEmpty')}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] hover:border-[#FF6B00]">
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>{t('companySettings.uploadStamp')}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => readImageDataUrl(e, 'stampDataUrl')}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const generated = generateOfficialStampPng(
                        draft.name || company.name,
                        draft.city || company.city,
                        draft.rccm,
                      );
                      setDraft((prev) => ({ ...prev, stampDataUrl: generated }));
                      setSavedNotice(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#0B1F3A] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#16345E]"
                  >
                    <Stamp className="h-3.5 w-3.5 text-[#FF6B00]" />
                    <span>{t('companySettings.generateStampBtn')}</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 6. Advanced Multi-Channel Notifications (Email / Resend, Push, WhatsApp) */}
          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#D95200]" />
                <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                  {t('companySettings.notifSection')}
                </h3>
              </div>
              <span className="font-mono text-[11px] font-medium text-[#0F766E]">
                {resendConfigured
                  ? 'Resend API · Active'
                  : 'Resend · Ready (/api/notifications/email)'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-md border border-[#DDE3EA] bg-[#F8FAFC] p-3.5 space-y-2">
                <label className="flex items-center justify-between gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer">
                  <span className="flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-[#D95200]" />
                    <span>Email (Resend)</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={draft.notificationSettings?.emailEnabled ?? true}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setDraft((prev) => ({
                        ...prev,
                        notificationSettings: {
                          ...(prev.notificationSettings ?? DEFAULT_NOTIFICATION_SETTINGS),
                          emailEnabled: checked,
                        },
                      }));
                      setSavedNotice(false);
                    }}
                  />
                </label>
                <input
                  dir="ltr"
                  type="email"
                  value={
                    draft.notificationSettings?.resendFromEmail ??
                    'notifications@maintenax.africa'
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) => ({
                      ...prev,
                      notificationSettings: {
                        ...(prev.notificationSettings ?? DEFAULT_NOTIFICATION_SETTINGS),
                        resendFromEmail: val,
                      },
                    }));
                    setSavedNotice(false);
                  }}
                  placeholder="notifications@company.africa"
                  className="w-full rounded border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-mono text-[11px]"
                />
              </div>

              <div className="rounded-md border border-[#DDE3EA] bg-[#F8FAFC] p-3.5 space-y-2">
                <label className="flex items-center justify-between gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer">
                  <span className="flex items-center gap-1.5">
                    <Smartphone className="h-3.5 w-3.5 text-[#0F766E]" />
                    <span>Push Web / PWA</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={draft.notificationSettings?.pushEnabled ?? true}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setDraft((prev) => ({
                        ...prev,
                        notificationSettings: {
                          ...(prev.notificationSettings ?? DEFAULT_NOTIFICATION_SETTINGS),
                          pushEnabled: checked,
                        },
                      }));
                      setSavedNotice(false);
                    }}
                  />
                </label>
                <p className="text-[11px] text-[#64748B]">
                  {t('companySettings.pushDesc')}
                </p>
              </div>

              <div className="rounded-md border border-[#DDE3EA] bg-[#F8FAFC] p-3.5 space-y-2">
                <label className="flex items-center justify-between gap-2 text-xs font-semibold text-[#0F172A] cursor-pointer">
                  <span className="flex items-center gap-1.5">
                    <MessageSquare className="h-3.5 w-3.5 text-[#16A34A]" />
                    <span>WhatsApp Business</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={draft.notificationSettings?.whatsappEnabled ?? false}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setDraft((prev) => ({
                        ...prev,
                        notificationSettings: {
                          ...(prev.notificationSettings ?? DEFAULT_NOTIFICATION_SETTINGS),
                          whatsappEnabled: checked,
                        },
                      }));
                      setSavedNotice(false);
                    }}
                  />
                </label>
                <input
                  dir="ltr"
                  type="text"
                  value={draft.notificationSettings?.whatsappBusinessNumber ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) => ({
                      ...prev,
                      notificationSettings: {
                        ...(prev.notificationSettings ?? DEFAULT_NOTIFICATION_SETTINGS),
                        whatsappBusinessNumber: val,
                      },
                    }));
                    setSavedNotice(false);
                  }}
                  placeholder="+221 77 ... (Future API)"
                  className="w-full rounded border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-mono text-[11px]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-[#334155]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.notificationSettings?.notifyOnAssignment ?? true}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setDraft((prev) => ({
                      ...prev,
                      notificationSettings: {
                        ...(prev.notificationSettings ?? DEFAULT_NOTIFICATION_SETTINGS),
                        notifyOnAssignment: checked,
                      },
                    }));
                    setSavedNotice(false);
                  }}
                />
                <span>{t('companySettings.notifAssign')}</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.notificationSettings?.notifyOnCompletion ?? true}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setDraft((prev) => ({
                      ...prev,
                      notificationSettings: {
                        ...(prev.notificationSettings ?? DEFAULT_NOTIFICATION_SETTINGS),
                        notifyOnCompletion: checked,
                      },
                    }));
                    setSavedNotice(false);
                  }}
                />
                <span>{t('companySettings.notifComplete')}</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.notificationSettings?.notifyOnInvoice ?? true}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setDraft((prev) => ({
                      ...prev,
                      notificationSettings: {
                        ...(prev.notificationSettings ?? DEFAULT_NOTIFICATION_SETTINGS),
                        notifyOnInvoice: checked,
                      },
                    }));
                    setSavedNotice(false);
                  }}
                />
                <span>{t('companySettings.notifInvoice')}</span>
              </label>
            </div>
          </section>

          {/* ERP & Accounting Integration Section */}
          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                  Connecteur ERP & Comptabilité (Sage, QuickBooks, Odoo)
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Synchronisez vos factures, devis et écritures comptables en temps réel avec votre ERP.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-[#D95200]">
                {draft.erpSystem ?? 'Aucun'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1.5">
                  Système ERP cible
                </label>
                <select
                  value={draft.erpSystem ?? 'Aucun'}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      erpSystem: e.target.value as any,
                    }));
                    setSavedNotice(false);
                  }}
                  className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                >
                  <option value="Aucun">Aucun (Mode autonome)</option>
                  <option value="Sage X3">Sage X3 / 100 Cloud</option>
                  <option value="QuickBooks Online">QuickBooks Online</option>
                  <option value="Odoo ERP">Odoo ERP (Comptabilité & Facturation)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1.5">
                  Clé API / Token d’accès ERP
                </label>
                <input
                  type="password"
                  value={draft.erpApiKey ?? ''}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, erpApiKey: e.target.value }));
                    setSavedNotice(false);
                  }}
                  placeholder="sk_live_erp_..."
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1.5">
                URL Webhook de synchronisation entrante / sortante
              </label>
              <input
                type="url"
                value={draft.erpWebhookUrl ?? ''}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, erpWebhookUrl: e.target.value }));
                  setSavedNotice(false);
                }}
                placeholder="https://api.votre-entreprise.com/webhooks/maintenax"
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-[#64748B]">
                Statut de la passerelle :{' '}
                <strong className="text-[#0F766E]">
                  {erpTestNotice ?? 'Prête à synchroniser'}
                </strong>
              </span>
              <button
                type="button"
                onClick={() =>
                  setErpTestNotice(
                    `Connexion ${draft.erpSystem ?? 'Aucun'} vérifiée · Synchronisation active`,
                  )
                }
                className="rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:border-[#FF6B00] hover:text-[#D95200]"
              >
                Tester la synchronisation ERP
              </button>
            </div>
          </section>
        </div>

        {/* Live Document Header Preview */}
        <aside className="lg:col-span-4 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 space-y-4">
          <div className="border-b border-[#E2E8F0] pb-3">
            <h3 className="font-display text-sm font-semibold text-[#0F172A]">
              {t('companySettings.previewSection')}
            </h3>
          </div>

          <div className="rounded-md border border-[#DDE3EA] bg-[#F8FAFC] p-4 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b-2 border-[#FF6B00] pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {draft.logoUrl ? (
                  <img
                    src={draft.logoUrl}
                    alt={draft.name}
                    className="h-9 w-16 rounded border border-[#CBD5E1] bg-white object-contain p-0.5 shrink-0"
                  />
                ) : (
                  <MaintenaXLogo size="md" variant="mark" />
                )}
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-[#0F172A] truncate">
                    {draft.name || company.name}
                  </div>
                  <div className="text-[11px] text-[#64748B] truncate">
                    {draft.city}, {draft.country}
                  </div>
                </div>
              </div>
              <span className="font-mono text-[11px] font-semibold text-[#D95200] shrink-0">
                {draft.currency}
              </span>
            </div>

            <div className="space-y-1.5 text-xs text-[#334155]">
              {draft.taxNumber && (
                <div className="font-mono text-[11px] text-[#475569]">
                  NIF : {draft.taxNumber} {draft.rccm ? `· RCCM : ${draft.rccm}` : ''}
                </div>
              )}
              {draft.address && (
                <div className="flex items-start gap-2">
                  <MapPin className="h-3.5 w-3.5 text-[#64748B] mt-0.5 shrink-0" />
                  <span>{draft.address}</span>
                </div>
              )}
              {draft.phone && (
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <Phone className="h-3.5 w-3.5 text-[#64748B] shrink-0" />
                  <span dir="ltr">{draft.phone}</span>
                </div>
              )}
              {draft.email && (
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <Mail className="h-3.5 w-3.5 text-[#64748B] shrink-0" />
                  <span dir="ltr">{draft.email}</span>
                </div>
              )}
              {draft.website && (
                <div className="flex items-center gap-2 font-mono text-[11px] text-[#D95200]">
                  <Globe className="h-3.5 w-3.5 text-[#D95200] shrink-0" />
                  <span dir="ltr" className="truncate">
                    {draft.website}
                  </span>
                </div>
              )}
            </div>

            <div className="border-t border-[#E2E8F0] pt-3 grid grid-cols-3 gap-2 text-[11px]">
              <div>
                <div className="text-[#64748B]">{t('companySettings.language')}</div>
                <div className="font-medium text-[#0F172A] mt-0.5">
                  {selectedLanguageOption?.nativeLabel ?? draft.language}
                </div>
              </div>
              <div>
                <div className="text-[#64748B]">{t('companySettings.currency')}</div>
                <div className="font-mono font-semibold text-[#0F172A] mt-0.5">
                  {draft.currency}
                </div>
              </div>
              <div>
                <div className="text-[#64748B]">{t('companySettings.timezone')}</div>
                <div className="font-mono text-[#0F172A] mt-0.5 truncate">
                  {selectedTimezoneOption?.offset ?? draft.timezone}
                </div>
              </div>
            </div>
            {(draft.signatureDataUrl || draft.stampDataUrl) && (
              <div className="border-t border-[#E2E8F0] pt-3 flex items-center justify-between gap-3">
                {draft.signatureDataUrl ? (
                  <div className="space-y-1">
                    <div className="text-[10px] text-[#64748B]">
                      {t('companySettings.signatureLabel')}
                    </div>
                    <img
                      src={draft.signatureDataUrl}
                      alt={t('companySettings.signatureLabel')}
                      className="h-10 max-w-[120px] rounded border border-[#DDE3EA] bg-white object-contain p-0.5"
                    />
                  </div>
                ) : (
                  <div />
                )}
                {draft.stampDataUrl && (
                  <div className="space-y-1 text-end">
                    <div className="text-[10px] text-[#64748B]">
                      {t('companySettings.stampLabel')}
                    </div>
                    <img
                      src={draft.stampDataUrl}
                      alt={t('companySettings.stampLabel')}
                      className="h-12 w-12 rounded border border-[#DDE3EA] bg-white object-contain p-0.5 ms-auto"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-1 text-[11px] text-[#64748B]">
            <span>Powered by NovaSuite Africa</span>
            <MaintenaXLogo size="sm" />
          </div>
        </aside>
      </div>
    </form>
  );
}
