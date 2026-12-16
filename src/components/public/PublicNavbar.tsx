import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '../../core/i18n/I18nContext';
import { LanguageSwitcher } from '../brand/LanguageSwitcher';
import { MaintenaXLogo } from '../brand/MaintenaXLogo';

interface PublicNavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onScrollToSection?: (sectionId: string) => void;
  activeUserName?: string | null;
  activeUserHomePath?: string | null;
}

export function PublicNavbar({
  currentPath,
  onNavigate,
  onScrollToSection,
  activeUserName,
  activeUserHomePath,
}: PublicNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t } = useI18n();

  const handleLink = (path: string, sectionId?: string) => {
    setMobileOpen(false);
    if (sectionId && currentPath === '/' && onScrollToSection) {
      onScrollToSection(sectionId);
      return;
    }
    onNavigate(path);
    if (sectionId) {
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#DDE3EA] bg-[#FFFFFF]">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Official MaintenaX Brand Logo */}
        <button
          type="button"
          onClick={() => handleLink('/')}
          className="flex items-center text-start shrink-0"
        >
          <MaintenaXLogo size="md" />
        </button>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav
          aria-label={t('nav.platform')}
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]"
        >
          <button
            type="button"
            onClick={() => handleLink('/', 'plateforme')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#0F172A] ${
              currentPath === '/' ? 'text-[#0F172A]' : ''
            }`}
          >
            {t('nav.platform')}
          </button>
          <button
            type="button"
            onClick={() => handleLink('/pricing')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#0F172A] ${
              currentPath === '/pricing' ? 'text-[#D95200]' : ''
            }`}
          >
            {t('nav.pricing')}
          </button>
          <button
            type="button"
            onClick={() => handleLink('/', 'roles')}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#0F172A]"
          >
            {t('nav.roles')}
          </button>
          <button
            type="button"
            onClick={() => handleLink('/presentation')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#0F172A] ${
              currentPath === '/presentation' ? 'text-[#D95200]' : ''
            }`}
          >
            {t('nav.presentation')}
          </button>
          <button
            type="button"
            onClick={() =>
              handleLink(activeUserHomePath ? activeUserHomePath : '/login')
            }
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#0F172A] ${
              currentPath === '/login' ? 'text-[#D95200]' : ''
            }`}
          >
            {activeUserName ? t('nav.mySpace') : t('nav.login')}
          </button>
        </nav>

        {/* Zone 3: Language switcher + Primary CTA */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <LanguageSwitcher compact />
          <button
            type="button"
            onClick={() => handleLink('/register')}
            className="inline-flex items-center justify-center rounded-md bg-[#FF6B00] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#E05800] whitespace-nowrap shrink-0"
          >
            {t('nav.trialCta')}
          </button>
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          aria-label={t('common.actions')}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden inline-flex items-center justify-center rounded-md border border-[#DDE3EA] p-2 text-[#334155]"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#DDE3EA] bg-[#FFFFFF] px-4 py-4 space-y-2">
          <div className="pb-2">
            <LanguageSwitcher />
          </div>
          <button
            type="button"
            onClick={() => handleLink('/', 'plateforme')}
            className="block w-full text-start py-2 text-sm font-medium text-[#334155]"
          >
            {t('nav.platform')}
          </button>
          <button
            type="button"
            onClick={() => handleLink('/pricing')}
            className="block w-full text-start py-2 text-sm font-medium text-[#334155]"
          >
            {t('nav.pricing')}
          </button>
          <button
            type="button"
            onClick={() => handleLink('/', 'roles')}
            className="block w-full text-start py-2 text-sm font-medium text-[#334155]"
          >
            {t('nav.roles')}
          </button>
          <button
            type="button"
            onClick={() => handleLink('/presentation')}
            className="block w-full text-start py-2 text-sm font-medium text-[#334155]"
          >
            {t('nav.presentation')}
          </button>
          <button
            type="button"
            onClick={() =>
              handleLink(activeUserHomePath ? activeUserHomePath : '/login')
            }
            className="block w-full text-start py-2 text-sm font-medium text-[#334155]"
          >
            {activeUserName ? t('nav.mySpace') : t('nav.login')}
          </button>
          <button
            type="button"
            onClick={() => handleLink('/register')}
            className="mt-2 w-full rounded-md bg-[#0B1F3A] px-4 py-2.5 text-sm font-medium text-white"
          >
            {t('nav.trialCta')}
          </button>
        </div>
      )}
    </header>
  );
}
