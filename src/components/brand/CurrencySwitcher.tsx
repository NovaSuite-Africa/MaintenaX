import { Coins } from 'lucide-react';
import { SUPPORTED_CURRENCIES, type CurrencyCode } from '../../core/currency';
import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';

interface CurrencySwitcherProps {
  value?: CurrencyCode;
  onChange?: (code: CurrencyCode) => void;
  showName?: boolean;
}

export function CurrencySwitcher({
  value,
  onChange,
  showName = false,
}: CurrencySwitcherProps) {
  const { currency, setCurrency } = useCurrency();
  const { t } = useI18n();
  const activeValue = value ?? currency;

  return (
    <label className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#334155] hover:border-[#FF6B00] shrink-0">
      <Coins className="h-3.5 w-3.5 text-[#D95200] shrink-0" />
      <select
        aria-label={t('common.currency')}
        value={activeValue}
        onChange={(e) => {
          const next = e.target.value as CurrencyCode;
          if (onChange) {
            onChange(next);
          } else {
            setCurrency(next);
          }
        }}
        className="bg-transparent font-mono text-xs font-semibold text-[#0F172A] focus:outline-none cursor-pointer"
      >
        {SUPPORTED_CURRENCIES.map((c) => (
          <option key={c.code} value={c.code}>
            {showName ? `${c.code} — ${c.name}` : c.code}
          </option>
        ))}
      </select>
    </label>
  );
}
