import { ArrowRight, Check, X as XIcon } from 'lucide-react';
import { DOMAIN_MODULES, LAYER_META } from '../data/maintenax-domains';
import { FILE_NODES, FOLDER_NODES } from '../data/maintenax-files';
import { LayerId, ViewId } from '../types/architecture';

interface SystemOverviewViewProps {
  onSelectLayerInTree: (layer: LayerId) => void;
  onNavigateView: (view: ViewId) => void;
}

const ORDERED_LAYERS: LayerId[] = [
  'routing',
  'modules',
  'ui',
  'core',
  'database',
  'platform',
];

export function SystemOverviewView({
  onSelectLayerInTree,
  onNavigateView,
}: SystemOverviewViewProps) {
  const layerFileCount = (layer: LayerId) =>
    FILE_NODES.filter((f) => f.layer === layer).length;

  return (
    <div className="space-y-10">
      {/* Hero section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#8B92A5]">
          <span>NovaSuite Africa</span>
          <span aria-hidden="true">·</span>
          <span>Blueprint Architectural SaaS</span>
          <span aria-hidden="true">·</span>
          <span>Fondations sans code métier</span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#F4F5F7] text-balance">
              Architecture modulaire et multi-entreprises de MaintenaX
            </h1>
            <p className="text-sm sm:text-base text-[#8B92A5] leading-relaxed">
              Socle technique prêt pour Next.js 15, TypeScript strict, Tailwind CSS,
              Supabase (RLS par locataire) et Vercel. Conçu pour isoler cinq domaines
              GMAO indépendants autour d’un noyau partagé et d’un système UI
              agnostique.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateView('tree')}
              className="inline-flex items-center gap-2 rounded-md border border-[#232732] bg-[#111318] px-4 py-2 text-xs font-medium text-[#F4F5F7] hover:bg-[#171A21] transition-colors whitespace-nowrap"
            >
              <span>Explorer l’arborescence</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#8B92A5]" />
            </button>
          </div>
        </div>

        {/* Factual structural strip computed from actual blueprint nodes */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#232732] rounded-lg bg-[#111318] divide-y sm:divide-y-0 sm:divide-x divide-[#232732]">
          <div className="p-4">
            <div className="text-xs text-[#8B92A5]">Fichiers squelettes</div>
            <div className="mt-1 font-mono text-xl font-medium text-[#F4F5F7] tabular-nums">
              {FILE_NODES.length}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-[#8B92A5]">Répertoires structurés</div>
            <div className="mt-1 font-mono text-xl font-medium text-[#F4F5F7] tabular-nums">
              {FOLDER_NODES.length}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-[#8B92A5]">Modules domaines isolés</div>
            <div className="mt-1 font-mono text-xl font-medium text-[#F4F5F7] tabular-nums">
              {DOMAIN_MODULES.length}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-[#8B92A5]">Couches architecturales</div>
            <div className="mt-1 font-mono text-xl font-medium text-[#F4F5F7] tabular-nums">
              {ORDERED_LAYERS.length}
            </div>
          </div>
        </div>
      </section>

      {/* 6 Architectural Layers Grid */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-lg font-semibold text-[#F4F5F7]">
            Séparation en couches et règles de dépendance
          </h2>
          <span className="text-xs text-[#8B92A5] hidden sm:inline">
            Cliquez sur une couche pour filtrer ses fichiers
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ORDERED_LAYERS.map((layerId, index) => {
            const meta = LAYER_META[layerId];
            const count = layerFileCount(layerId);
            return (
              <button
                key={layerId}
                type="button"
                onClick={() => onSelectLayerInTree(layerId)}
                className="group text-left rounded-lg border border-[#232732] bg-[#111318] p-5 hover:border-[#3B82F6]/60 hover:bg-[#151820] transition-colors duration-150 flex flex-col justify-between gap-4 focus-visible:outline-2 focus-visible:outline-[#3B82F6]"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#8B92A5]">
                    <span className="font-mono tabular-nums">
                      0{index + 1}. {meta.shortLabel}
                    </span>
                    <span className="font-mono tabular-nums text-[#60677A]">
                      {count} fichiers
                    </span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#F4F5F7] group-hover:text-[#3B82F6] transition-colors">
                    {meta.label}
                  </h3>
                  <p className="text-xs text-[#8B92A5] leading-relaxed">
                    {meta.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#232732] text-xs text-[#A1A8B8] leading-relaxed">
                  {meta.dependencyRule}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Dependency boundary contract */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#F4F5F7]">
          Matrice des frontières d’importation (ESLint & TypeScript)
        </h2>

        <div className="overflow-x-auto rounded-lg border border-[#232732] bg-[#111318]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232732] text-[#8B92A5]">
              <tr>
                <th className="px-4 py-3 font-medium">Couche source</th>
                <th className="px-4 py-3 font-medium">App Router</th>
                <th className="px-4 py-3 font-medium">Modules (index.ts)</th>
                <th className="px-4 py-3 font-medium">Modules (internals)</th>
                <th className="px-4 py-3 font-medium">UI Kit</th>
                <th className="px-4 py-3 font-medium">Noyau Core</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232732] text-[#D1D5DB]">
              <tr>
                <td className="px-4 py-3 font-medium text-[#F4F5F7]">
                  src/app (Routage)
                </td>
                <td className="px-4 py-3 text-[#60677A]">—</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#10B981]">
                    <Check className="h-3.5 w-3.5" /> Autorisé
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#EF4444]">
                    <XIcon className="h-3.5 w-3.5" /> Interdit
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#10B981]">
                    <Check className="h-3.5 w-3.5" /> Autorisé
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#10B981]">
                    <Check className="h-3.5 w-3.5" /> Autorisé
                  </span>
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#F4F5F7]">
                  src/modules/* (Domaines)
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#EF4444]">
                    <XIcon className="h-3.5 w-3.5" /> Interdit
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#F59E0B]">
                    Contrats seuls
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#EF4444]">
                    <XIcon className="h-3.5 w-3.5" /> Interdit
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#10B981]">
                    <Check className="h-3.5 w-3.5" /> Autorisé
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#10B981]">
                    <Check className="h-3.5 w-3.5" /> Autorisé
                  </span>
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#F4F5F7]">
                  src/components (UI Kit)
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#EF4444]">
                    <XIcon className="h-3.5 w-3.5" /> Interdit
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#EF4444]">
                    <XIcon className="h-3.5 w-3.5" /> Interdit
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#EF4444]">
                    <XIcon className="h-3.5 w-3.5" /> Interdit
                  </span>
                </td>
                <td className="px-4 py-3 text-[#60677A]">Interne</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#10B981]">
                    <Check className="h-3.5 w-3.5" /> Types seuls
                  </span>
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium text-[#F4F5F7]">
                  src/core (Noyau SaaS)
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#EF4444]">
                    <XIcon className="h-3.5 w-3.5" /> Interdit
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#EF4444]">
                    <XIcon className="h-3.5 w-3.5" /> Interdit
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#EF4444]">
                    <XIcon className="h-3.5 w-3.5" /> Interdit
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-[#EF4444]">
                    <XIcon className="h-3.5 w-3.5" /> Interdit
                  </span>
                </td>
                <td className="px-4 py-3 text-[#60677A]">Socle</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
