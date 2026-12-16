export type CurrencyCode = 'GNF' | 'XOF' | 'XAF' | 'USD' | 'EUR' | 'GBP';

export interface CurrencySpec {
  code: CurrencyCode;
  name: string;
  symbol: string;
  decimals: number;
  /** Multiplier to convert 1 XOF (ledger base) to this currency */
  rateFromXof: number;
}

export const SUPPORTED_CURRENCIES: readonly CurrencySpec[] = [
  {
    code: 'GNF',
    name: 'Franc Guinéen',
    symbol: 'GNF',
    decimals: 0,
    rateFromXof: 14.35,
  },
  {
    code: 'XOF',
    name: 'Franc CFA (BCEAO)',
    symbol: 'XOF',
    decimals: 0,
    rateFromXof: 1,
  },
  {
    code: 'XAF',
    name: 'Franc CFA (BEAC)',
    symbol: 'XAF',
    decimals: 0,
    rateFromXof: 1,
  },
  {
    code: 'USD',
    name: 'US Dollar',
    symbol: '$',
    decimals: 2,
    rateFromXof: 1 / 605,
  },
  {
    code: 'EUR',
    name: 'Euro',
    symbol: '€',
    decimals: 2,
    rateFromXof: 1 / 655.957,
  },
  {
    code: 'GBP',
    name: 'British Pound',
    symbol: '£',
    decimals: 2,
    rateFromXof: 1 / 765,
  },
] as const;

export function getCurrencySpec(code: CurrencyCode): CurrencySpec {
  return (
    SUPPORTED_CURRENCIES.find((c) => c.code === code) ??
    SUPPORTED_CURRENCIES[1]
  );
}

export function isSupportedCurrency(value: string): value is CurrencyCode {
  return SUPPORTED_CURRENCIES.some((c) => c.code === value);
}

export function convertFromXof(
  amountXof: number,
  targetCurrency: CurrencyCode,
): number {
  const spec = getCurrencySpec(targetCurrency);
  return amountXof * spec.rateFromXof;
}

export function convertToXof(
  amountInCurrency: number,
  sourceCurrency: CurrencyCode,
): number {
  const spec = getCurrencySpec(sourceCurrency);
  if (spec.rateFromXof === 0) return amountInCurrency;
  return amountInCurrency / spec.rateFromXof;
}

const INTL_LOCALE_BY_LANG: Record<string, string> = {
  fr: 'fr-FR',
  en: 'en-US',
  ar: 'ar-SA',
  pt: 'pt-PT',
  es: 'es-ES',
};

export function formatCurrency(
  amountInXof: number,
  currency: CurrencyCode = 'XOF',
  lang: string = 'fr',
): string {
  const spec = getCurrencySpec(currency);
  const converted = convertFromXof(amountInXof, currency);
  const intlLocale = INTL_LOCALE_BY_LANG[lang] ?? 'fr-FR';

  if (currency === 'GNF' || currency === 'XOF' || currency === 'XAF') {
    const rounded = Math.round(converted).toLocaleString(intlLocale);
    return `${rounded} ${currency}`;
  }

  return new Intl.NumberFormat(intlLocale, {
    style: 'currency',
    currency,
    minimumFractionDigits: spec.decimals,
    maximumFractionDigits: spec.decimals,
  }).format(converted);
}

export function formatCompactCurrency(
  amountInXof: number,
  currency: CurrencyCode = 'XOF',
  lang: string = 'fr',
): string {
  const converted = convertFromXof(amountInXof, currency);
  const intlLocale = INTL_LOCALE_BY_LANG[lang] ?? 'fr-FR';

  if (Math.abs(converted) >= 1_000_000) {
    const millions = converted / 1_000_000;
    const formatted = millions.toLocaleString(intlLocale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    return `${formatted} M ${currency}`;
  }

  if (Math.abs(converted) >= 1_000) {
    const thousands = converted / 1_000;
    const formatted = thousands.toLocaleString(intlLocale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    });
    return `${formatted} k ${currency}`;
  }

  return formatCurrency(amountInXof, currency, lang);
}
