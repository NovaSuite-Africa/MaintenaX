export type SupportedLanguage = 'fr' | 'en' | 'ar' | 'pt' | 'es';

export interface LanguageOption {
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { code: 'fr', label: 'Français', nativeLabel: 'Français', dir: 'ltr' },
  { code: 'en', label: 'English', nativeLabel: 'English', dir: 'ltr' },
  { code: 'ar', label: 'العربية', nativeLabel: 'العربية', dir: 'rtl' },
  { code: 'pt', label: 'Português', nativeLabel: 'Português', dir: 'ltr' },
  { code: 'es', label: 'Español', nativeLabel: 'Español', dir: 'ltr' },
] as const;
