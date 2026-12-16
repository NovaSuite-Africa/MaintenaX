import {
  Boxes,
  Cloud,
  Component,
  FolderTree,
  Layers,
  ShieldCheck,
  X,
} from 'lucide-react';
import { DOMAIN_MODULES } from '../data/maintenax-domains';
import { ModuleId, ViewId } from '../types/architecture';

interface SidebarProps {
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
  onSelectModuleQuick: (moduleId: ModuleId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: ViewId;
  label: string;
  icon: typeof Layers;
}> = [
  { id: 'overview', label: 'Vue Système', icon: Layers },
  { id: 'tree', label: 'Arborescence', icon: FolderTree },
  { id: 'modules', label: 'Modules Domaines', icon: Boxes },
  { id: 'tenancy', label: 'Multi-Tenancy RLS', icon: ShieldCheck },
  { id: 'ui-kit', label: 'UI Réutilisable', icon: Component },
  { id: 'deployment', label: 'Déploiement Vercel', icon: Cloud },
];

export function Sidebar({
  activeView,
  onSelectView,
  onSelectModuleQuick,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0D0F13] border-r border-[#232732]">
      <div className="flex h-14 items-center justify-between px-5 border-b border-[#232732]">
        <div className="min-w-0">
          <span className="font-display text-base font-semibold tracking-tight text-[#F4F5F7] whitespace-nowrap">
            MaintenaX
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fermer la navigation"
          className="lg:hidden rounded-md p-1.5 text-[#8B92A5] hover:bg-[#171A21] hover:text-[#F4F5F7] focus-visible:outline-2 focus-visible:outline-[#3B82F6]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <nav aria-label="Navigation architecture" className="space-y-1">
          <div className="px-2.5 pb-1.5 text-xs font-medium text-[#8B92A5]">
            Fondations
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#3B82F6] ${
                  isActive
                    ? 'bg-[#171A21] text-[#F4F5F7]'
                    : 'text-[#8B92A5] hover:bg-[#111318] hover:text-[#F4F5F7]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-[#3B82F6]' : 'text-[#8B92A5]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-[#232732] space-y-1">
          <div className="px-2.5 pb-1.5 text-xs font-medium text-[#8B92A5]">
            Modules Isolés
          </div>
          {DOMAIN_MODULES.map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => {
                onSelectModuleQuick(mod.id);
                onCloseMobile();
              }}
              className="w-full flex items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs text-[#8B92A5] hover:bg-[#111318] hover:text-[#F4F5F7] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#3B82F6]"
            >
              <span className="truncate">{mod.name}</span>
              <span className="font-mono text-[11px] text-[#60677A] shrink-0 ml-2">
                {mod.folderName.replace('src/modules/', '')}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="px-5 py-3.5 border-t border-[#232732] text-xs text-[#8B92A5]">
        <div className="font-medium text-[#D1D5DB]">NovaSuite Africa</div>
        <div className="mt-0.5 text-[11px] text-[#60677A]">
          Next.js 15 · Supabase · Vercel
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[260px] shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-[270px] max-w-[85vw] h-full z-10">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
