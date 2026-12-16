import { Globe } from 'lucide-react';
import { useI18n } from '../../core/i18n/I18nContext';
import { LANGUAGE_OPTIONS, type SupportedLanguage } from '../../core/i18n/types';

interface LanguageSwitcherProps {
  compact?: boolean;
}

export function LanguageSwitcher({ compact = false }: LanguageSwitcherProps) {
  const { lang, setLanguage, t } = useI18n();

  return (
    <label className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#334155] hover:border-[#FF6B00] shrink-0">
      <Globe className="h-3.5 w-3.5 text-[#D95200] shrink-0" />
      {!compact && (
        <span className="sr-only">{t('common.language')}</span>
      )}
      <select
        aria-label={t('common.language')}
        value={lang}
        onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
        className="bg-transparent text-xs font-medium text-[#0F172A] focus:outline-none cursor-pointer"
      >
        {LANGUAGE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code}>
            {opt.nativeLabel}
          </option>
        ))}
      </select>
    </label>
  );
}
