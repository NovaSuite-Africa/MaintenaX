import { Menu, Plus, Search } from 'lucide-react';
import { DashboardTab } from '../../data/enterprise-dashboard-data';

interface DashboardTopBarProps {
  activeTab: DashboardTab;
  companyName: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onOpenNewIntervention: () => void;
  onOpenMobileNav: () => void;
}

const TAB_TITLES: Record<DashboardTab, string> = {
  overview: 'Tableau de bord exécutif',
  clients: 'Clients & Comptes B2B',
  interventions: 'Interventions & Dispatch',
  technicians: 'Techniciens & Charge terrain',
  contracts: 'Contrats clients & SLA',
  revenue: 'Revenus & Encaissements',
};

export function DashboardTopBar({
  activeTab,
  companyName,
  searchQuery,
  onSearchChange,
  onOpenNewIntervention,
  onOpenMobileNav,
}: DashboardTopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 bg-[#FFFFFF] border-b border-[#DDE3EA] px-4 lg:px-8 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Ouvrir la navigation"
          className="lg:hidden rounded p-2 text-[#475569] hover:bg-[#F1F5F9]"
        >
          <Menu className="h-4 w-4" />
        </button>

        <nav
          aria-label="Fil d’Ariane"
          className="flex items-center gap-2 text-sm min-w-0"
        >
          <span className="text-[#64748B] whitespace-nowrap hidden sm:inline truncate max-w-[180px]">
            {companyName}
          </span>
          <span
            aria-hidden="true"
            className="text-[#CBD5E1] hidden sm:inline"
          >
            /
          </span>
          <span className="font-semibold text-[#0F172A] truncate">
            {TAB_TITLES[activeTab]}
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <div className="relative hidden md:flex items-center">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#64748B]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Rechercher client, OT, contrat..."
            aria-label="Rechercher client, intervention ou contrat"
            className="w-60 lg:w-72 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:border-[#FF6B00] focus:bg-[#FFFFFF] focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={onOpenNewIntervention}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#16345E] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF6B00]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Nouvelle intervention</span>
        </button>
      </div>
    </header>
  );
}
