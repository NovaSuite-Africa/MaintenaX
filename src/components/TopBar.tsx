import { Download, Menu, Search } from 'lucide-react';
import { ViewId } from '../types/architecture';

interface TopBarProps {
  activeView: ViewId;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onOpenExport: () => void;
  onOpenMobileNav: () => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
}

const VIEW_LABELS: Record<ViewId, string> = {
  overview: 'Vue Système',
  tree: 'Arborescence & Squelettes',
  modules: 'Modules Domaines Isolés',
  tenancy: 'Architecture Multi-Entreprises & RLS',
  'ui-kit': 'Système UI Réutilisable',
  deployment: 'Topologie Next.js 15 & Vercel',
};

export function TopBar({
  activeView,
  searchQuery,
  onSearchChange,
  onOpenExport,
  onOpenMobileNav,
  searchInputRef,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 bg-[#090A0D]/90 backdrop-blur-sm border-b border-[#232732] px-4 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Ouvrir le menu"
          className="lg:hidden rounded-md p-2 text-[#8B92A5] hover:bg-[#171A21] hover:text-[#F4F5F7] focus-visible:outline-2 focus-visible:outline-[#3B82F6]"
        >
          <Menu className="h-4 w-4" />
        </button>

        <nav
          aria-label="Fil d’Ariane"
          className="flex items-center gap-2 text-sm min-w-0"
        >
          <span className="text-[#8B92A5] whitespace-nowrap hidden sm:inline">
            NovaSuite Africa
          </span>
          <span
            aria-hidden="true"
            className="text-[#4B5263] hidden sm:inline"
          >
            /
          </span>
          <span className="text-[#8B92A5] whitespace-nowrap hidden md:inline">
            MaintenaX
          </span>
          <span
            aria-hidden="true"
            className="text-[#4B5263] hidden md:inline"
          >
            /
          </span>
          <span className="font-medium text-[#F4F5F7] truncate">
            {VIEW_LABELS[activeView]}
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <div className="relative hidden sm:flex items-center">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#60677A]" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filtrer un fichier ou module..."
            aria-label="Filtrer un fichier ou module"
            className="w-56 lg:w-64 rounded-md border border-[#232732] bg-[#111318] py-1.5 pl-8 pr-14 text-xs text-[#F4F5F7] placeholder:text-[#60677A] focus:border-[#3B82F6] focus:outline-none"
          />
          <kbd className="pointer-events-none absolute right-2.5 font-mono text-[10px] text-[#60677A]">
            ⌘K
          </kbd>
        </div>

        <button
          type="button"
          onClick={onOpenExport}
          className="inline-flex items-center gap-2 rounded-md bg-[#3B82F6] px-4 py-2 text-xs font-medium text-white hover:bg-[#2563EB] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B82F6]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Exporter le squelette</span>
        </button>
      </div>
    </header>
  );
}
