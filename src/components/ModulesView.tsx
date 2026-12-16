import { ArrowUpRight, Lock } from 'lucide-react';
import { DOMAIN_MODULES } from '../data/maintenax-domains';
import { ModuleId } from '../types/architecture';

interface ModulesViewProps {
  onOpenModuleInTree: (moduleId: ModuleId) => void;
}

export function ModulesView({ onOpenModuleInTree }: ModulesViewProps) {
  return (
    <div className="space-y-8">
      <div className="space-y-2 max-w-3xl">
        <h1 className="font-display text-2xl font-semibold text-[#F4F5F7]">
          Séparation des 5 modules métiers
        </h1>
        <p className="text-sm text-[#8B92A5] leading-relaxed">
          Chaque domaine GMAO de MaintenaX suit une structure interne identique et
          autonome. Aucun module ne peut importer les internals d’un autre module :
          toute communication passe par la façade publique{' '}
          <span className="font-mono text-[#D1D5DB]">index.ts</span> ou le noyau{' '}
          <span className="font-mono text-[#D1D5DB]">src/core</span>.
        </p>
      </div>

      {/* Standard Module Anatomy */}
      <section className="rounded-lg border border-[#232732] bg-[#111318] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-[#F4F5F7]">
            Anatomie standardisée d’un module MaintenaX
          </h2>
          <span className="font-mono text-xs text-[#8B92A5]">
            src/modules/&lt;domaine&gt;/
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          {[
            { file: 'index.ts', role: 'Façade publique unique' },
            { file: 'types.ts', role: 'Modèles & identifiants' },
            { file: 'contracts.ts', role: 'Interfaces de service' },
            { file: 'queries.ts', role: 'Lectures Supabase RLS' },
            { file: 'actions.ts', role: 'Server Actions gardées' },
            { file: 'components/', role: 'Vues spécifiques isolées' },
          ].map((item) => (
            <div
              key={item.file}
              className="rounded-md border border-[#232732] bg-[#090A0D] p-3 space-y-1"
            >
              <div className="font-mono font-medium text-[#3B82F6]">
                {item.file}
              </div>
              <div className="text-[#8B92A5]">{item.role}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 5 Domain Modules */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {DOMAIN_MODULES.map((mod, index) => (
          <article
            key={mod.id}
            className="rounded-lg border border-[#232732] bg-[#111318] p-6 flex flex-col justify-between gap-5"
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-[#8B92A5]">
                    <span className="font-mono tabular-nums">0{index + 1}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{mod.folderName}</span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#F4F5F7]">
                    {mod.name}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenModuleInTree(mod.id)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#232732] bg-[#171A21] px-3 py-1.5 text-xs font-medium text-[#F4F5F7] hover:border-[#3B82F6] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Inspecter</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#8B92A5]" />
                </button>
              </div>

              <p className="text-xs text-[#8B92A5] leading-relaxed">
                {mod.summary}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#232732] text-xs">
                <div className="space-y-1.5">
                  <div className="text-[#8B92A5]">Table racine & isolation</div>
                  <div className="font-mono text-[#F4F5F7]">
                    {mod.primaryTable}
                  </div>
                  <div className="font-mono text-[11px] text-[#10B981]">
                    Clé obligatoire : {mod.tenantColumn}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[#8B92A5]">Façade exportée</div>
                  <div className="font-mono text-[#D1D5DB] leading-relaxed">
                    {mod.publicExports.join(' · ')}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#232732] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-[#8B92A5]">
                Entités prévues :{' '}
                <span className="text-[#D1D5DB]">
                  {mod.plannedEntities.join(', ')}
                </span>
              </div>
              <div className="inline-flex items-center gap-1 font-mono text-[11px] text-[#EF4444]">
                <Lock className="h-3 w-3" />
                <span>Zéro import croisé</span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
