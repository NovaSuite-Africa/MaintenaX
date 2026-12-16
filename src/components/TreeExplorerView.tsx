import {
  Check,
  Copy,
  FileCode2,
  Folder,
  FolderOpen,
  RotateCcw,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DOMAIN_MODULES, LAYER_META } from '../data/maintenax-domains';
import { ARCHITECTURE_NODES } from '../data/maintenax-files';
import { ArchitectureNode, LayerId, ModuleId } from '../types/architecture';

interface TreeExplorerViewProps {
  selectedNodeId: string;
  onSelectNode: (id: string) => void;
  layerFilter: LayerId | 'all';
  onChangeLayerFilter: (layer: LayerId | 'all') => void;
  moduleFilter: ModuleId | 'all';
  onChangeModuleFilter: (mod: ModuleId | 'all') => void;
  searchQuery: string;
  onResetFilters: () => void;
}

const LAYER_FILTER_OPTIONS: Array<{ id: LayerId | 'all'; label: string }> = [
  { id: 'all', label: 'Tout' },
  { id: 'routing', label: 'Routage' },
  { id: 'modules', label: 'Modules' },
  { id: 'ui', label: 'UI Kit' },
  { id: 'core', label: 'Core' },
  { id: 'database', label: 'Supabase' },
  { id: 'platform', label: 'Vercel' },
];

export function TreeExplorerView({
  selectedNodeId,
  onSelectNode,
  layerFilter,
  onChangeLayerFilter,
  moduleFilter,
  onChangeModuleFilter,
  searchQuery,
  onResetFilters,
}: TreeExplorerViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredNodes = useMemo(() => {
    const matches = ARCHITECTURE_NODES.filter((node) => {
      const layerOk = layerFilter === 'all' || node.layer === layerFilter;
      const moduleOk = moduleFilter === 'all' || node.moduleId === moduleFilter;
      const queryOk =
        !normalizedQuery ||
        node.path.toLowerCase().includes(normalizedQuery) ||
        node.responsibility.toLowerCase().includes(normalizedQuery);
      return layerOk && moduleOk && queryOk;
    });

    if (layerFilter === 'all' && moduleFilter === 'all' && !normalizedQuery) {
      return matches.filter((node) => {
        // Respect folder collapse state only in unfiltered tree mode
        const segments = node.path.split('/');
        for (let i = 1; i < segments.length; i++) {
          const ancestorPath = segments.slice(0, i).join('/');
          if (collapsedFolders[ancestorPath]) {
            return false;
          }
        }
        return true;
      });
    }

    return matches;
  }, [layerFilter, moduleFilter, normalizedQuery, collapsedFolders]);

  const selectedNode: ArchitectureNode | undefined = useMemo(() => {
    return (
      ARCHITECTURE_NODES.find((n) => n.id === selectedNodeId) ??
      filteredNodes[0] ??
      ARCHITECTURE_NODES[0]
    );
  }, [selectedNodeId, filteredNodes]);

  const toggleFolder = (path: string) => {
    setCollapsedFolders((prev) => ({
      ...prev,
      [path]: !prev[path],
    }));
  };

  const handleCopyCode = async (node: ArchitectureNode) => {
    if (!node.skeletonCode) return;
    try {
      await navigator.clipboard.writeText(node.skeletonCode);
      setCopiedId(node.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Fallback silent
    }
  };

  const isFiltered =
    layerFilter !== 'all' || moduleFilter !== 'all' || normalizedQuery.length > 0;

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 pb-4 border-b border-[#232732]">
        <div
          role="tablist"
          aria-label="Filtrer par couche"
          className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#111318] border border-[#232732]"
        >
          {LAYER_FILTER_OPTIONS.map((opt) => {
            const active = layerFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeLayerFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#1F2430] text-[#F4F5F7]'
                    : 'text-[#8B92A5] hover:text-[#F4F5F7]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-[#8B92A5]">
            <span className="whitespace-nowrap">Module :</span>
            <select
              value={moduleFilter}
              onChange={(e) =>
                onChangeModuleFilter(e.target.value as ModuleId | 'all')
              }
              className="rounded-md border border-[#232732] bg-[#111318] px-2.5 py-1.5 text-xs text-[#F4F5F7] focus:border-[#3B82F6] focus:outline-none"
            >
              <option value="all">Tous les modules</option>
              {DOMAIN_MODULES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>

          <span className="font-mono text-xs text-[#60677A] tabular-nums whitespace-nowrap">
            {filteredNodes.length} éléments
          </span>

          {isFiltered && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#232732] px-2.5 py-1.5 text-xs text-[#8B92A5] hover:text-[#F4F5F7] hover:bg-[#171A21] whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Réinitialiser</span>
            </button>
          )}
        </div>
      </div>

      {/* Master-Detail Tree & Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Tree Panel */}
        <div className="lg:col-span-5 rounded-lg border border-[#232732] bg-[#111318] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#232732] flex items-center justify-between">
            <span className="text-xs font-medium text-[#F4F5F7]">
              maintenax-foundation/
            </span>
            <span className="font-mono text-[11px] text-[#60677A]">
              Next.js 15 App Router
            </span>
          </div>

          {filteredNodes.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-medium text-[#F4F5F7]">
                Aucun fichier ne correspond à votre filtre
              </p>
              <p className="text-xs text-[#8B92A5]">
                Modifiez la requête ou réinitialisez les filtres de couche et module.
              </p>
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#232732] bg-[#171A21] px-3 py-1.5 text-xs font-medium text-[#F4F5F7] hover:border-[#3B82F6]"
              >
                Afficher toute l’arborescence
              </button>
            </div>
          ) : (
            <div className="max-h-[680px] overflow-y-auto divide-y divide-[#1A1E27]">
              {filteredNodes.map((node) => {
                const depth = isFiltered ? 0 : node.path.split('/').length - 1;
                const isSelected = selectedNode?.id === node.id;
                const isCollapsed = collapsedFolders[node.path];

                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => {
                      onSelectNode(node.id);
                      if (node.kind === 'folder' && !isFiltered) {
                        toggleFolder(node.path);
                      }
                    }}
                    style={{ paddingLeft: `${14 + depth * 14}px` }}
                    className={`w-full pr-3 py-2.5 text-left flex items-center justify-between gap-2 transition-colors duration-100 ${
                      isSelected
                        ? 'bg-[#1B2230] text-[#F4F5F7]'
                        : 'text-[#A1A8B8] hover:bg-[#151820] hover:text-[#F4F5F7]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {node.kind === 'folder' ? (
                        isCollapsed ? (
                          <Folder className="h-3.5 w-3.5 shrink-0 text-[#3B82F6]" />
                        ) : (
                          <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#3B82F6]" />
                        )
                      ) : (
                        <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[#60677A]" />
                      )}
                      <span className="font-mono text-xs truncate">
                        {isFiltered ? node.path : node.name}
                      </span>
                    </div>

                    <span className="text-[11px] text-[#60677A] shrink-0">
                      {LAYER_META[node.layer].shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Node Inspector Panel */}
        {selectedNode && (
          <div className="lg:col-span-7 rounded-lg border border-[#232732] bg-[#111318] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#232732] flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono text-xs text-[#3B82F6] truncate">
                  {selectedNode.path}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#8B92A5]">
                  <span>{LAYER_META[selectedNode.layer].label}</span>
                  {selectedNode.language && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{selectedNode.language}</span>
                    </>
                  )}
                </div>
              </div>

              {selectedNode.skeletonCode && (
                <button
                  type="button"
                  onClick={() => handleCopyCode(selectedNode)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#232732] bg-[#171A21] px-3 py-1.5 text-xs font-medium text-[#F4F5F7] hover:border-[#3B82F6] transition-colors whitespace-nowrap shrink-0"
                >
                  {copiedId === selectedNode.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#10B981]" />
                      <span>Copié</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-[#8B92A5]" />
                      <span>Copier le squelette</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="p-5 space-y-5">
              <div className="space-y-1.5">
                <h3 className="text-xs font-medium text-[#8B92A5]">
                  Responsabilité architecturale
                </h3>
                <p className="text-sm text-[#F4F5F7] leading-relaxed">
                  {selectedNode.responsibility}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#232732]">
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[#10B981]">
                    Dépendances autorisées
                  </div>
                  <ul className="space-y-1 text-xs text-[#A1A8B8] font-mono">
                    {selectedNode.allowedImports.map((rule) => (
                      <li key={rule} className="truncate" title={rule}>
                        + {rule}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-medium text-[#EF4444]">
                    Frontières interdites
                  </div>
                  <ul className="space-y-1 text-xs text-[#A1A8B8] font-mono">
                    {selectedNode.forbiddenImports.map((rule) => (
                      <li key={rule} className="truncate" title={rule}>
                        - {rule}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {selectedNode.skeletonCode ? (
                <div className="space-y-2 pt-3 border-t border-[#232732]">
                  <div className="flex items-center justify-between text-xs text-[#8B92A5]">
                    <span>Squelette de fondation (sans logique métier)</span>
                    <span className="font-mono tabular-nums">
                      {selectedNode.skeletonCode.split('\n').length} lignes
                    </span>
                  </div>
                  <div className="rounded-md border border-[#232732] bg-[#090A0D] overflow-x-auto max-h-[420px]">
                    <pre className="p-4 text-xs leading-relaxed text-[#D1D5DB] font-mono">
                      <code>{selectedNode.skeletonCode}</code>
                    </pre>
                  </div>
                </div>
              ) : (
                <div className="rounded-md border border-dashed border-[#232732] bg-[#090A0D] p-5 text-xs text-[#8B92A5]">
                  Répertoire structurel. Sélectionnez un fichier enfant dans
                  l’arborescence à gauche pour inspecter son squelette TypeScript ou SQL.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
