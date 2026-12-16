import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  formatCompactCurrency,
  formatCurrency,
  type CurrencyCode,
} from './currency';
import { useI18n } from './i18n/I18nContext';

interface CurrencyContextValue {
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
  formatMoney: (amountInXof: number, overrideCurrency?: CurrencyCode) => string;
  formatCompactMoney: (
    amountInXof: number,
    overrideCurrency?: CurrencyCode,
  ) => string;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({
  activeCompanyCurrency,
  onChangeCompanyCurrency,
  children,
}: {
  activeCompanyCurrency?: CurrencyCode;
  onChangeCompanyCurrency?: (code: CurrencyCode) => void;
  children: ReactNode;
}) {
  const { lang } = useI18n();
  const [publicCurrency, setPublicCurrency] = useState<CurrencyCode>(() => {
    if (typeof window === 'undefined') return 'XOF';
    const saved = window.localStorage.getItem('maintenax_public_currency');
    if (
      saved === 'GNF' ||
      saved === 'XOF' ||
      saved === 'XAF' ||
      saved === 'USD' ||
      saved === 'EUR' ||
      saved === 'GBP'
    ) {
      return saved;
    }
    return 'XOF';
  });

  const effectiveCurrency = activeCompanyCurrency ?? publicCurrency;

  const setCurrency = useCallback(
    (code: CurrencyCode) => {
      if (onChangeCompanyCurrency) {
        onChangeCompanyCurrency(code);
      } else {
        setPublicCurrency(code);
        if (typeof window !== 'undefined') {
          window.localStorage.setItem('maintenax_public_currency', code);
        }
      }
    },
    [onChangeCompanyCurrency],
  );

  const formatMoney = useCallback(
    (amountInXof: number, overrideCurrency?: CurrencyCode) =>
      formatCurrency(amountInXof, overrideCurrency ?? effectiveCurrency, lang),
    [effectiveCurrency, lang],
  );

  const formatCompactMoney = useCallback(
    (amountInXof: number, overrideCurrency?: CurrencyCode) =>
      formatCompactCurrency(
        amountInXof,
        overrideCurrency ?? effectiveCurrency,
        lang,
      ),
    [effectiveCurrency, lang],
  );

  const value = useMemo<CurrencyContextValue>(
    () => ({
      currency: effectiveCurrency,
      setCurrency,
      formatMoney,
      formatCompactMoney,
    }),
    [effectiveCurrency, setCurrency, formatMoney, formatCompactMoney],
  );

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    throw new Error('useCurrency must be used inside <CurrencyProvider>.');
  }
  return ctx;
}
