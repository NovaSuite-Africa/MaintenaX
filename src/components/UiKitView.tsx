import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { REUSABLE_COMPONENTS } from '../data/maintenax-domains';

interface UiKitViewProps {
  onInspectPath: (path: string) => void;
}

type CategoryFilter = 'all' | 'layout' | 'data' | 'security' | 'primitive';

const CATEGORY_TABS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'Tous les composants' },
  { id: 'layout', label: 'Layout & Shell' },
  { id: 'data', label: 'Données' },
  { id: 'security', label: 'Gardes RBAC' },
  { id: 'primitive', label: 'Primitives' },
];

export function UiKitView({ onInspectPath }: UiKitViewProps) {
  const [category, setCategory] = useState<CategoryFilter>('all');

  const items =
    category === 'all'
      ? REUSABLE_COMPONENTS
      : REUSABLE_COMPONENTS.filter((c) => c.category === category);

  return (
    <div className="space-y-8">
      <div className="space-y-2 max-w-3xl">
        <h1 className="font-display text-2xl font-semibold text-[#F4F5F7]">
          Système de composants réutilisables
        </h1>
        <p className="text-sm text-[#8B92A5] leading-relaxed">
          La couche <span className="font-mono text-[#D1D5DB]">src/components</span>{' '}
          fournit des briques d’interface agnostiques partagées entre les 5 modules
          MaintenaX. Ces composants reçoivent leurs données exclusivement via des
          props typées et n’importent jamais aucun module métier.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#111318] border border-[#232732] w-fit">
        {CATEGORY_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCategory(tab.id)}
            className={`px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
              category === tab.id
                ? 'bg-[#1F2430] text-[#F4F5F7]'
                : 'text-[#8B92A5] hover:text-[#F4F5F7]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {items.map((comp) => (
          <article
            key={comp.id}
            className="rounded-lg border border-[#232732] bg-[#111318] p-6 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-mono text-base font-medium text-[#F4F5F7]">
                    {comp.name}
                  </h2>
                  <div className="mt-1 font-mono text-xs text-[#60677A]">
                    {comp.path}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onInspectPath(comp.path)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#232732] bg-[#171A21] px-3 py-1.5 text-xs font-medium text-[#F4F5F7] hover:border-[#3B82F6] whitespace-nowrap shrink-0"
                >
                  <span>Code TSX</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#8B92A5]" />
                </button>
              </div>

              <p className="text-xs text-[#8B92A5] leading-relaxed">
                {comp.purpose}
              </p>

              <div className="space-y-1.5 pt-2 border-t border-[#232732]">
                <div className="text-xs text-[#8B92A5]">Contrat de Props</div>
                <div className="rounded-md bg-[#090A0D] border border-[#232732] p-3 font-mono text-xs text-[#D1D5DB] space-y-1">
                  {comp.propsSummary.map((prop) => (
                    <div key={prop}>{prop}</div>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-xs text-[#10B981]">
              Règle d’isolation : {comp.decouplingRule}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
