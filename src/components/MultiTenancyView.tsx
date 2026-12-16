import { ArrowUpRight, Check, Lock, Minus, Shield } from 'lucide-react';
import { useState } from 'react';
import {
  DOMAIN_MODULES,
  RLS_PIPELINE_STEPS,
  TENANT_ROLES,
} from '../data/maintenax-domains';
import { AccessLevel, TenantRoleId } from '../types/architecture';

interface MultiTenancyViewProps {
  onInspectPath: (path: string) => void;
}

const SAMPLE_SLUGS = [
  { slug: 'sonacos-dakar', name: 'SONACOS Industriel Dakar', tier: 'enterprise' },
  { slug: 'ivoire-logistique', name: 'Ivoire Port & Logistique', tier: 'growth' },
  { slug: 'sahel-energie', name: 'Sahel Énergie Solaire', tier: 'starter' },
];

const ACCESS_LABELS: Record<AccessLevel, { label: string; colorClass: string }> = {
  admin: { label: 'Administration', colorClass: 'text-[#3B82F6]' },
  write: { label: 'Lecture & Écriture', colorClass: 'text-[#10B981]' },
  read: { label: 'Lecture seule', colorClass: 'text-[#F59E0B]' },
  none: { label: 'Accès refusé', colorClass: 'text-[#60677A]' },
};

export function MultiTenancyView({ onInspectPath }: MultiTenancyViewProps) {
  const [selectedRoleId, setSelectedRoleId] =
    useState<TenantRoleId>('company_admin');
  const [selectedTenantIdx, setSelectedTenantIdx] = useState(0);

  const selectedRole =
    TENANT_ROLES.find((r) => r.id === selectedRoleId) ?? TENANT_ROLES[0];
  const sampleTenant = SAMPLE_SLUGS[selectedTenantIdx] ?? SAMPLE_SLUGS[0];

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="space-y-2 max-w-3xl">
        <h1 className="font-display text-2xl font-semibold text-[#F4F5F7]">
          Architecture Multi-Entreprises : Routage par Slug & RLS Supabase
        </h1>
        <p className="text-sm text-[#8B92A5] leading-relaxed">
          Chaque organisation cliente de NovaSuite Africa dispose d’un espace
          canonique <span className="font-mono text-[#D1D5DB]">/app/[tenantSlug]</span>.
          L’isolation des données repose sur une double barrière : validation
          applicative côté Next.js 15 Server Components et politiques Row-Level
          Security (RLS) exécutées directement dans PostgreSQL.
        </p>
      </div>

      {/* Interactive Slug Resolution Preview */}
      <section className="rounded-lg border border-[#232732] bg-[#111318] p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#F4F5F7]">
              Simulation de résolution d’URL locataire
            </h2>
            <p className="mt-1 text-xs text-[#8B92A5]">
              Basculez entre des organisations fictives pour observer le contexte
              serveur résolu avant le rendu des modules.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#090A0D] border border-[#232732]">
            {SAMPLE_SLUGS.map((t, idx) => (
              <button
                key={t.slug}
                type="button"
                onClick={() => setSelectedTenantIdx(idx)}
                className={`px-3 py-1.5 rounded text-xs font-mono transition-colors whitespace-nowrap ${
                  selectedTenantIdx === idx
                    ? 'bg-[#1F2430] text-[#F4F5F7]'
                    : 'text-[#8B92A5] hover:text-[#F4F5F7]'
                }`}
              >
                {t.slug}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
          <div className="rounded-md border border-[#232732] bg-[#090A0D] p-4 space-y-1.5">
            <div className="text-[#8B92A5]">URL entrante Next.js 15</div>
            <div className="font-mono text-sm text-[#3B82F6] break-all">
              /app/{sampleTenant.slug}/work-orders
            </div>
            <div className="text-[#60677A]">
              Segment dynamique capturé par [tenantSlug]/layout.tsx
            </div>
          </div>

          <div className="rounded-md border border-[#232732] bg-[#090A0D] p-4 space-y-1.5">
            <div className="text-[#8B92A5]">TenantContext serveur résolu</div>
            <div className="font-mono text-[#F4F5F7]">
              {sampleTenant.name}
            </div>
            <div className="font-mono text-[#10B981]">
              tier: &quot;{sampleTenant.tier}&quot; · role: &quot;{selectedRole.id}&quot;
            </div>
          </div>

          <div className="rounded-md border border-[#232732] bg-[#090A0D] p-4 space-y-1.5">
            <div className="text-[#8B92A5]">Clause PostgreSQL appliquée</div>
            <div className="font-mono text-[#D1D5DB] break-all">
              public.is_tenant_member(tenant_id)
            </div>
            <div className="text-[#60677A]">
              Vérifiée sur auth.uid() dans tenant_memberships
            </div>
          </div>
        </div>
      </section>

      {/* 4-Step Pipeline */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#F4F5F7]">
          Cycle de sécurisation d’une requête
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {RLS_PIPELINE_STEPS.map((step) => (
            <div
              key={step.step}
              className="rounded-lg border border-[#232732] bg-[#111318] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-[#8B92A5]">
                  <span className="font-mono tabular-nums">
                    Étape 0{step.step}
                  </span>
                  <button
                    type="button"
                    onClick={() => onInspectPath(step.artifactPath)}
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-[#3B82F6] hover:underline"
                  >
                    <span>Voir fichier</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                </div>
                <h3 className="font-display text-sm font-semibold text-[#F4F5F7]">
                  {step.title}
                </h3>
                <p className="text-xs text-[#8B92A5] leading-relaxed">
                  {step.mechanism}
                </p>
              </div>

              <div className="pt-3 border-t border-[#232732] text-xs text-[#10B981]">
                {step.guarantee}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive RBAC Matrix */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F4F5F7]">
              Matrice RBAC & Simulation par Rôle
            </h2>
            <p className="text-xs text-[#8B92A5]">
              Sélectionnez un rôle pour inspecter son claim RLS et ses droits sur
              chaque module.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 rounded-lg bg-[#111318] border border-[#232732]">
          {TENANT_ROLES.map((role) => {
            const active = role.id === selectedRoleId;
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => setSelectedRoleId(role.id)}
                className={`px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#1F2430] text-[#F4F5F7]'
                    : 'text-[#8B92A5] hover:text-[#F4F5F7]'
                }`}
              >
                {role.label}
              </button>
            );
          })}
        </div>

        <div className="rounded-lg border border-[#232732] bg-[#111318] overflow-hidden">
          <div className="p-5 border-b border-[#232732] flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-[#8B92A5]">
                <Shield className="h-3.5 w-3.5 text-[#3B82F6]" />
                <span>
                  Portée :{' '}
                  {selectedRole.scope === 'platform'
                    ? 'Plateforme NovaSuite'
                    : 'Entreprise (Tenant)'}
                </span>
              </div>
              <h3 className="font-display text-base font-semibold text-[#F4F5F7]">
                {selectedRole.label}
              </h3>
              <p className="text-xs text-[#8B92A5] max-w-2xl">
                {selectedRole.description}
              </p>
            </div>

            <div className="rounded-md border border-[#232732] bg-[#090A0D] px-3.5 py-2.5 text-xs">
              <div className="text-[#8B92A5] mb-1">Expression RLS / JWT</div>
              <code className="font-mono text-[#3B82F6]">
                {selectedRole.rlsClaim}
              </code>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#232732] text-[#8B92A5]">
                <tr>
                  <th className="px-5 py-3 font-medium">Module MaintenaX</th>
                  <th className="px-5 py-3 font-medium">Table PostgreSQL</th>
                  <th className="px-5 py-3 font-medium">Niveau d’accès</th>
                  <th className="px-5 py-3 font-medium">Isolation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232732]">
                {DOMAIN_MODULES.map((mod) => {
                  const level = selectedRole.moduleAccess[mod.id];
                  const meta = ACCESS_LABELS[level];
                  return (
                    <tr key={mod.id} className="hover:bg-[#151820]">
                      <td className="px-5 py-3.5 font-medium text-[#F4F5F7]">
                        {mod.name}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[#8B92A5]">
                        {mod.primaryTable}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium ${meta.colorClass}`}
                        >
                          {level === 'none' ? (
                            <Minus className="h-3.5 w-3.5" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          <span>{meta.label}</span>
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[#8B92A5]">
                        <span className="inline-flex items-center gap-1.5">
                          <Lock className="h-3 w-3 text-[#60677A]" />
                          tenant_id + RLS
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
