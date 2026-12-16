import { ArchitectureNode, ModuleId } from '../types/architecture';

interface ModuleTemplateConfig {
  id: ModuleId;
  folder: string;
  pascalPrefix: string;
  shellName: string;
  title: string;
  subtitle: string;
  tableName: string;
  permissionRead: string;
  permissionWrite: string;
  contractMethods: string[];
}

const MODULE_CONFIGS: ModuleTemplateConfig[] = [
  {
    id: 'assets',
    folder: 'assets',
    pascalPrefix: 'Asset',
    shellName: 'AssetsShell',
    title: 'Actifs & Équipements',
    subtitle: 'Registre technique isolé par entreprise',
    tableName: 'assets',
    permissionRead: 'assets:read',
    permissionWrite: 'assets:write',
    contractMethods: ['listAssets(ctx: TenantContext): Promise<PaginatedResult<AssetRef>>'],
  },
  {
    id: 'work-orders',
    folder: 'work-orders',
    pascalPrefix: 'WorkOrder',
    shellName: 'WorkOrdersShell',
    title: 'Ordres de Travail',
    subtitle: 'Suivi structurel des interventions',
    tableName: 'work_orders',
    permissionRead: 'work_orders:read',
    permissionWrite: 'work_orders:write',
    contractMethods: ['listWorkOrders(ctx: TenantContext): Promise<PaginatedResult<WorkOrderRef>>'],
  },
  {
    id: 'preventive',
    folder: 'preventive',
    pascalPrefix: 'PreventivePlan',
    shellName: 'PreventiveShell',
    title: 'Maintenance Préventive & Capteurs',
    subtitle: 'Planification périodique et télémétrie',
    tableName: 'preventive_plans',
    permissionRead: 'preventive:read',
    permissionWrite: 'preventive:write',
    contractMethods: [
      'listPreventivePlans(ctx: TenantContext): Promise<PaginatedResult<PreventivePlanRef>>',
    ],
  },
  {
    id: 'inventory',
    folder: 'inventory',
    pascalPrefix: 'SparePart',
    shellName: 'InventoryShell',
    title: 'Stocks & Pièces Détachées',
    subtitle: 'Magasins et références de rechange',
    tableName: 'spare_parts',
    permissionRead: 'inventory:read',
    permissionWrite: 'inventory:write',
    contractMethods: ['listSpareParts(ctx: TenantContext): Promise<PaginatedResult<SparePartRef>>'],
  },
  {
    id: 'workforce-billing',
    folder: 'workforce-billing',
    pascalPrefix: 'WorkforceMember',
    shellName: 'WorkforceBillingShell',
    title: 'Techniciens, RBAC & Facturation SaaS',
    subtitle: 'Gouvernance d’équipe et abonnement NovaSuite',
    tableName: 'tenant_subscriptions',
    permissionRead: 'members:manage',
    permissionWrite: 'billing:manage',
    contractMethods: [
      'getTenantWorkspaceSummary(ctx: TenantContext): Promise<ActionResult<WorkforceMemberRef>>',
    ],
  },
];

function buildModuleNodes(cfg: ModuleTemplateConfig): ArchitectureNode[] {
  const base = `src/modules/${cfg.folder}`;
  const refType = `${cfg.pascalPrefix}Ref`;
  const contractName = `${cfg.pascalPrefix}ModuleContract`;

  return [
    {
      id: `dir-mod-${cfg.folder}`,
      path: base,
      name: cfg.folder,
      parentPath: 'src/modules',
      kind: 'folder',
      layer: 'modules',
      moduleId: cfg.id,
      responsibility: `Module autonome « ${cfg.title} ». Encapsule types, contrats, requêtes, actions et UI dédiée.`,
      allowedImports: ['@/core/*', '@/components/*'],
      forbiddenImports: ['Internals de tout autre module @/modules/<autre>/*'],
    },
    {
      id: `mod-${cfg.folder}-index`,
      path: `${base}/index.ts`,
      name: 'index.ts',
      parentPath: base,
      kind: 'file',
      layer: 'modules',
      moduleId: cfg.id,
      language: 'typescript',
      responsibility: `Façade publique unique du module ${cfg.title}. Seul fichier autorisé à être importé par app/ ou d’autres couches.`,
      allowedImports: ['./types', './contracts', './components/module-shell'],
      forbiddenImports: ['Exposition brute de clients SQL ou secrets'],
      skeletonCode: `export type { ${refType} } from './types';
export type { ${contractName} } from './contracts';
export { ${cfg.shellName} } from './components/module-shell';
`,
    },
    {
      id: `mod-${cfg.folder}-types`,
      path: `${base}/types.ts`,
      name: 'types.ts',
      parentPath: base,
      kind: 'file',
      layer: 'modules',
      moduleId: cfg.id,
      language: 'typescript',
      responsibility: `Types structurels de base du module ${cfg.title} avec ancrage obligatoire sur tenantId.`,
      allowedImports: ['Types natifs uniquement'],
      forbiddenImports: ['Logique de calcul métier', 'React'],
      skeletonCode: `export interface ${refType} {
  id: string;
  tenantId: string;
  createdAt: string;
}
`,
    },
    {
      id: `mod-${cfg.folder}-contracts`,
      path: `${base}/contracts.ts`,
      name: 'contracts.ts',
      parentPath: base,
      kind: 'file',
      layer: 'modules',
      moduleId: cfg.id,
      language: 'typescript',
      responsibility: `Interfaces de service découplées permettant l’évolution ou le test isolé du module ${cfg.title}.`,
      allowedImports: ['@/core/tenancy/types', '@/core/types/result', './types'],
      forbiddenImports: ['Implémentations concrètes Supabase'],
      skeletonCode: `import type { TenantContext } from '@/core/tenancy/types';
import type { ActionResult, PaginatedResult } from '@/core/types/result';
import type { ${refType} } from './types';

export interface ${contractName} {
  ${cfg.contractMethods.join('\n  ')}
}

export type { ActionResult, PaginatedResult, ${refType} };
`,
    },
    {
      id: `mod-${cfg.folder}-queries`,
      path: `${base}/queries.ts`,
      name: 'queries.ts',
      parentPath: base,
      kind: 'file',
      layer: 'modules',
      moduleId: cfg.id,
      language: 'typescript',
      responsibility: `Point d’ancrage des lectures serveur Supabase filtrées par tenantId et validées par garde RBAC (${cfg.permissionRead}).`,
      allowedImports: [
        '@/core/tenancy/types',
        '@/core/auth/guard',
        '@/core/supabase/server',
        './types',
      ],
      forbiddenImports: ['Composants UI', 'Modules frères'],
      skeletonCode: `import type { TenantContext } from '@/core/tenancy/types';
import { requireTenantPermission } from '@/core/auth/guard';
import { createSupabaseServerClient } from '@/core/supabase/server';
import type { ${refType} } from './types';

export async function fetchModuleSkeletonRows(
  ctx: TenantContext,
): Promise<${refType}[]> {
  requireTenantPermission(ctx, '${cfg.permissionRead}');
  const supabase = await createSupabaseServerClient();

  const { data } = await supabase
    .from('${cfg.tableName}')
    .select('id, tenant_id, created_at')
    .eq('tenant_id', ctx.tenantId)
    .limit(20);

  return (data ?? []).map((row) => ({
    id: row.id,
    tenantId: row.tenant_id,
    createdAt: row.created_at,
  }));
}`,
    },
    {
      id: `mod-${cfg.folder}-actions`,
      path: `${base}/actions.ts`,
      name: 'actions.ts',
      parentPath: base,
      kind: 'file',
      layer: 'modules',
      moduleId: cfg.id,
      language: 'typescript',
      responsibility: `Enveloppe des Server Actions Next.js 15 pour les mutations du module (garde ${cfg.permissionWrite}).`,
      allowedImports: ['@/core/tenancy/resolve-tenant', '@/core/auth/guard', '@/core/types/result'],
      forbiddenImports: ['Accès direct aux tables d’autres modules'],
      skeletonCode: `'use server';

import { resolveTenantContext } from '@/core/tenancy/resolve-tenant';
import { requireTenantPermission } from '@/core/auth/guard';
import type { ActionResult } from '@/core/types/result';

export async function executeModuleActionPlaceholder(
  tenantSlug: string,
): Promise<ActionResult> {
  const ctx = await resolveTenantContext(tenantSlug);
  if (!ctx) {
    return { ok: false, code: 'TENANT_NOT_FOUND', message: 'Organisation introuvable.' };
  }

  requireTenantPermission(ctx, '${cfg.permissionWrite}');

  return {
    ok: true,
    data: undefined,
  };
}`,
    },
    {
      id: `mod-${cfg.folder}-shell`,
      path: `${base}/components/module-shell.tsx`,
      name: 'components/module-shell.tsx',
      parentPath: base,
      kind: 'file',
      layer: 'modules',
      moduleId: cfg.id,
      language: 'tsx',
      responsibility: `Conteneur UI racine du module ${cfg.title} assemblant les composants réutilisables PageHeader et EmptyState.`,
      allowedImports: ['@/components/ui/page-header', '@/components/ui/empty-state'],
      forbiddenImports: ['Logique SQL directe'],
      skeletonCode: `import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';

interface ModuleShellProps {
  tenantSlug: string;
}

export function ${cfg.shellName}({ tenantSlug }: ModuleShellProps) {
  return (
    <section className="space-y-6">
      <PageHeader
        title="${cfg.title}"
        subtitle={\`${cfg.subtitle} · \${tenantSlug}\`}
      />
      <EmptyState
        title="Fondation du module prête"
        description="Les composants UI et contrats de données sont prêts pour l’implémentation métier."
      />
    </section>
  );
}`,
    },
  ];
}

export const MODULE_NODES: ArchitectureNode[] = [
  {
    id: 'dir-modules',
    path: 'src/modules',
    name: 'modules',
    parentPath: 'src',
    kind: 'folder',
    layer: 'modules',
    responsibility:
      'Conteneur des 5 domaines GMAO de MaintenaX isolés selon le modèle Modular Monolith.',
    allowedImports: ['@/core/*', '@/components/*'],
    forbiddenImports: ['Dépendances circulaires entre sous-modules'],
  },
  ...MODULE_CONFIGS.flatMap(buildModuleNodes),
];
