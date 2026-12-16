import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { TRANSLATIONS, type TranslationKey } from './translations';
import { LANGUAGE_OPTIONS, type SupportedLanguage } from './types';

const STORAGE_KEY = 'maintenax_lang';

const DATA_LABEL_KEYS: Record<string, TranslationKey> = {
  Actif: 'common.active',
  Actifs: 'common.actives',
  Suspendu: 'common.suspended',
  Payée: 'common.paid',
  Émise: 'common.issued',
  'En retard': 'common.overdue',
  Opérationnel: 'common.operational',
  'Hors service': 'common.outOfService',
  Dégradé: 'common.degraded',
  'En maintenance': 'common.inMaintenance',
  Disponible: 'common.available',
  'En intervention': 'common.inIntervention',
  'En déplacement': 'common.inTransit',
  Ouverte: 'common.open',
  Planifiée: 'common.planned',
  'En cours': 'common.inProgress',
  Clôturée: 'common.closed',
  Urgente: 'common.urgent',
  Haute: 'common.high',
  Normale: 'common.normal',
  Basse: 'common.low',
  'À renouveler': 'common.toRenew',
};

interface I18nContextValue {
  lang: SupportedLanguage;
  dir: 'ltr' | 'rtl';
  setLanguage: (lang: SupportedLanguage) => void;
  t: (key: TranslationKey) => string;
  translateValue: (rawValue: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function getInitialLanguage(): SupportedLanguage {
  if (typeof window === 'undefined') return 'fr';
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (
    stored === 'fr' ||
    stored === 'en' ||
    stored === 'ar' ||
    stored === 'pt' ||
    stored === 'es'
  ) {
    return stored;
  }
  return 'fr';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<SupportedLanguage>(getInitialLanguage);

  const dir: 'ltr' | 'rtl' =
    LANGUAGE_OPTIONS.find((opt) => opt.code === lang)?.dir ?? 'ltr';

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.documentElement.dir = dir;
    }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, lang);
    }
  }, [lang, dir]);

  const setLanguage = useCallback((nextLang: SupportedLanguage) => {
    setLang(nextLang);
  }, []);

  const t = useCallback(
    (key: TranslationKey): string => {
      return TRANSLATIONS[lang][key] ?? TRANSLATIONS.fr[key] ?? key;
    },
    [lang],
  );

  const translateValue = useCallback(
    (rawValue: string): string => {
      const mappedKey = DATA_LABEL_KEYS[rawValue];
      if (!mappedKey) return rawValue;
      return TRANSLATIONS[lang][mappedKey] ?? rawValue;
    },
    [lang],
  );

  const value = useMemo<I18nContextValue>(
    () => ({ lang, dir, setLanguage, t, translateValue }),
    [lang, dir, setLanguage, t, translateValue],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside <I18nProvider>.');
  }
  return ctx;
}
