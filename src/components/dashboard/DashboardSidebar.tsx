import {
  Banknote,
  Briefcase,
  Building2,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Users,
  X,
} from 'lucide-react';
import {
  CompanyTenantOption,
  DashboardTab,
} from '../../data/enterprise-dashboard-data';

interface DashboardSidebarProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  companies?: CompanyTenantOption[];
  selectedCompany: CompanyTenantOption;
  onSelectCompany: (company: CompanyTenantOption) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: DashboardTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Vue Exécutive', icon: LayoutDashboard },
  { id: 'clients', label: 'Clients', icon: Briefcase },
  { id: 'interventions', label: 'Interventions', icon: ClipboardList },
  { id: 'technicians', label: 'Techniciens', icon: Users },
  { id: 'contracts', label: 'Contrats & SLA', icon: FileText },
  { id: 'revenue', label: 'Revenus & Facturation', icon: Banknote },
];

export function DashboardSidebar({
  activeTab,
  onSelectTab,
  companies = [],
  selectedCompany,
  onSelectCompany,
  mobileOpen,
  onCloseMobile,
}: DashboardSidebarProps) {
  const content = (
    <div className="flex h-full flex-col bg-[#FFFFFF] border-r border-[#DDE3EA]">
      <div className="h-14 px-5 flex items-center justify-between border-b border-[#DDE3EA]">
        <span className="font-display text-base font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
          MaintenaX
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fermer le menu"
          className="lg:hidden rounded p-1.5 text-[#475569] hover:bg-[#F1F5F9]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Multi-tenant company selector */}
      <div className="p-4 border-b border-[#DDE3EA] space-y-1.5">
        <label
          htmlFor="tenant-company-select"
          className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]"
        >
          <Building2 className="h-3.5 w-3.5" />
          <span>Entreprise active</span>
        </label>
        <select
          id="tenant-company-select"
          value={selectedCompany.id}
          onChange={(e) => {
            const found = companies.find((c) => c.id === e.target.value);
            if (found) onSelectCompany(found);
          }}
          className="w-full rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
        >
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="text-[11px] text-[#64748B] truncate">
          {selectedCompany.country}
        </div>
      </div>

      <nav
        aria-label="Navigation principale"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
      >
        <div className="px-2.5 pb-1.5 text-[11px] font-medium text-[#64748B]">
          Pilotage des opérations
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#FFF7ED] text-[#D95200]'
                  : 'text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? 'text-[#D95200]' : 'text-[#64748B]'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="px-5 py-3.5 border-t border-[#DDE3EA] text-xs text-[#64748B]">
        <div className="font-medium text-[#334155]">NovaSuite Africa</div>
        <div className="mt-0.5 text-[11px]">GMAO Multi-Entreprises</div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[250px] shrink-0 h-screen sticky top-0">
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-[260px] max-w-[85vw] h-full z-10">
            {content}
          </div>
        </div>
      )}
    </>
  );
}
