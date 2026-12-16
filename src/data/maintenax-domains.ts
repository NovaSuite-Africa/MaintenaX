import {
  DomainModuleSpec,
  LayerId,
  ReusableComponentSpec,
  RlsStepSpec,
  TenantRoleSpec,
} from '../types/architecture';

export const LAYER_META: Record<
  LayerId,
  {
    label: string;
    shortLabel: string;
    description: string;
    dependencyRule: string;
  }
> = {
  routing: {
    label: 'App Router & Edge (Next.js 15)',
    shortLabel: 'Routage',
    description:
      'Points d’entrée HTTP, groupes de routes publics/authentifiés, résolution de slug locataire et middleware Edge.',
    dependencyRule: 'Peut importer Core, Modules (via index.ts) et UI. Jamais de requêtes SQL brutes.',
  },
  core: {
    label: 'Noyau SaaS & Multi-Tenancy',
    shortLabel: 'Noyau',
    description:
      'Clients Supabase SSR/Browser, résolveur de tenant par slug, matrice RBAC, gardes serveur et types transverses.',
    dependencyRule: 'Couche socle. Ne doit jamais importer depuis Modules ou Routing.',
  },
  modules: {
    label: 'Modules Domaines Isolés',
    shortLabel: 'Modules',
    description:
      'Frontières strictes par domaine GMAO. Chaque module encapsule ses contrats, requêtes, actions et composants propres.',
    dependencyRule: 'Importation autorisée uniquement depuis Core et UI. Zéro import entre modules frères.',
  },
  ui: {
    label: 'Système UI Réutilisable',
    shortLabel: 'UI Kit',
    description:
      'Primitives Tailwind, shell multi-locataires, tableaux génériques et gardes visuels sans aucune dépendance métier.',
    dependencyRule: 'Composants agnostiques. Ne doivent jamais importer depuis Modules.',
  },
  database: {
    label: 'Socle PostgreSQL & RLS Supabase',
    shortLabel: 'Supabase',
    description:
      'Migrations SQL ordonnées, tables de locataires, politiques Row-Level Security basées sur tenant_id et index composites.',
    dependencyRule: 'Isolation garantie au niveau moteur PostgreSQL indépendamment de la couche applicative.',
  },
  platform: {
    label: 'Configuration & Déploiement Vercel',
    shortLabel: 'Plateforme',
    description:
      'Configuration Next.js 15, région Edge Vercel, règles ESLint de frontières modulaires et variables d’environnement.',
    dependencyRule: 'Gouverne la compilation, la sécurité HTTP et les invariants architecturaux en CI.',
  },
};

export const DOMAIN_MODULES: DomainModuleSpec[] = [
  {
    id: 'assets',
    name: 'Actifs & Équipements',
    folderName: 'src/modules/assets',
    summary:
      'Registre hiérarchique des sites, lignes industrielles, machines, compteurs et documents techniques rattachés à chaque entreprise.',
    primaryTable: 'public.assets',
    tenantColumn: 'tenant_id',
    routes: ['/app/[tenantSlug]/assets'],
    publicExports: ['AssetSummary', 'AssetRepositoryContract', 'AssetsShell'],
    internalFolders: ['types.ts', 'contracts.ts', 'queries.ts', 'actions.ts', 'components/'],
    forbiddenDependencies: ['src/modules/work-orders/*', 'src/modules/inventory/*'],
    plannedEntities: ['Site', 'AssetCategory', 'AssetNode', 'MeterReading'],
  },
  {
    id: 'work-orders',
    name: 'Ordres de Travail & Interventions',
    folderName: 'src/modules/work-orders',
    summary:
      'Cycle de vie des demandes d’intervention, ordres curatifs, affectations et comptes-rendus de clôture.',
    primaryTable: 'public.work_orders',
    tenantColumn: 'tenant_id',
    routes: ['/app/[tenantSlug]/work-orders'],
    publicExports: ['WorkOrderRef', 'WorkOrderContract', 'WorkOrdersShell'],
    internalFolders: ['types.ts', 'contracts.ts', 'queries.ts', 'actions.ts', 'components/'],
    forbiddenDependencies: ['src/modules/assets/*', 'src/modules/preventive/*'],
    plannedEntities: ['WorkRequest', 'WorkOrder', 'InterventionLog', 'ChecklistItem'],
  },
  {
    id: 'preventive',
    name: 'Maintenance Préventive & Capteurs',
    folderName: 'src/modules/preventive',
    summary:
      'Plans de maintenance récurrents, seuils conditionnels et ingestion de télémétrie capteurs / IoT via webhooks sécurisés.',
    primaryTable: 'public.preventive_plans',
    tenantColumn: 'tenant_id',
    routes: ['/app/[tenantSlug]/preventive'],
    publicExports: ['PreventiveScheduleRef', 'SensorIngestionContract', 'PreventiveShell'],
    internalFolders: ['types.ts', 'contracts.ts', 'queries.ts', 'actions.ts', 'components/'],
    forbiddenDependencies: ['src/modules/work-orders/*', 'src/modules/inventory/*'],
    plannedEntities: ['MaintenancePlan', 'TriggerRule', 'SensorEndpoint', 'ScheduledRun'],
  },
  {
    id: 'inventory',
    name: 'Stocks & Pièces Détachées',
    folderName: 'src/modules/inventory',
    summary:
      'Catalogue de pièces de rechange, mouvements d’entrée/sortie par magasin, seuils de réapprovisionnement et fournisseurs.',
    primaryTable: 'public.spare_parts',
    tenantColumn: 'tenant_id',
    routes: ['/app/[tenantSlug]/inventory'],
    publicExports: ['SparePartRef', 'StockReservationContract', 'InventoryShell'],
    internalFolders: ['types.ts', 'contracts.ts', 'queries.ts', 'actions.ts', 'components/'],
    forbiddenDependencies: ['src/modules/assets/*', 'src/modules/workforce-billing/*'],
    plannedEntities: ['Warehouse', 'SparePart', 'StockMovement', 'SupplierRef'],
  },
  {
    id: 'workforce-billing',
    name: 'Techniciens, RBAC & Facturation SaaS',
    folderName: 'src/modules/workforce-billing',
    summary:
      'Annuaire des techniciens, équipes terrain, délégation de rôles RBAC et suivi d’abonnement SaaS NovaSuite Africa.',
    primaryTable: 'public.tenant_subscriptions',
    tenantColumn: 'tenant_id',
    routes: ['/app/[tenantSlug]/team-billing'],
    publicExports: ['MemberInviteContract', 'BillingPlanRef', 'WorkforceBillingShell'],
    internalFolders: ['types.ts', 'contracts.ts', 'queries.ts', 'actions.ts', 'components/'],
    forbiddenDependencies: ['src/modules/assets/*', 'src/modules/preventive/*'],
    plannedEntities: ['TeamProfile', 'ShiftSlot', 'RoleAssignment', 'SubscriptionState'],
  },
];

export const TENANT_ROLES: TenantRoleSpec[] = [
  {
    id: 'super_admin',
    label: 'Super Admin NovaSuite',
    scope: 'platform',
    description:
      'Opérateur SaaS NovaSuite Africa. Gère les entreprises clientes, les rôles globaux et les abonnements sans fuite inter-entreprises.',
    rlsClaim: 'public.is_super_admin() = true (rôle code = "super_admin")',
    moduleAccess: {
      assets: 'none',
      'work-orders': 'none',
      preventive: 'none',
      inventory: 'none',
      'workforce-billing': 'admin',
    },
  },
  {
    id: 'company_admin',
    label: 'Admin Entreprise',
    scope: 'tenant',
    description:
      'Administrateur principal de l’entreprise locataire. Contrôle complet de /app/[tenantSlug], des utilisateurs, rôles RBAC, contrats et facturation.',
    rlsClaim: 'company_id = public.current_company_id() AND role = "company_admin"',
    moduleAccess: {
      assets: 'admin',
      'work-orders': 'admin',
      preventive: 'admin',
      inventory: 'admin',
      'workforce-billing': 'admin',
    },
  },
  {
    id: 'technical_manager',
    label: 'Responsable Technique',
    scope: 'tenant',
    description:
      'Pilote les équipements, affecte les techniciens sur les interventions, supervise le préventif, les contrats SLA et les stocks.',
    rlsClaim: 'company_id = public.current_company_id() AND role = "technical_manager"',
    moduleAccess: {
      assets: 'write',
      'work-orders': 'admin',
      preventive: 'admin',
      inventory: 'write',
      'workforce-billing': 'read',
    },
  },
  {
    id: 'technician',
    label: 'Technicien',
    scope: 'tenant',
    description:
      'Intervenant terrain : consulte les équipements, exécute les interventions, relève les compteurs et consomme les pièces détachées.',
    rlsClaim: 'company_id = public.current_company_id() AND role = "technician"',
    moduleAccess: {
      assets: 'read',
      'work-orders': 'write',
      preventive: 'read',
      inventory: 'write',
      'workforce-billing': 'none',
    },
  },
  {
    id: 'client',
    label: 'Client',
    scope: 'tenant',
    description:
      'Accès portail B2B strictement restreint à son client_id : équipements rattachés, demandes d’intervention, contrats SLA et factures.',
    rlsClaim: 'company_id = current_company_id() AND client_id = current_client_id()',
    moduleAccess: {
      assets: 'read',
      'work-orders': 'read',
      preventive: 'none',
      inventory: 'none',
      'workforce-billing': 'none',
    },
  },
];

export const RLS_PIPELINE_STEPS: RlsStepSpec[] = [
  {
    step: 1,
    title: 'Capture du Slug & Session Edge',
    layer: 'routing',
    mechanism:
      'Le middleware Next.js intercepte /app/[tenantSlug]/*, rafraîchit le cookie JWT Supabase SSR et valide la syntaxe du slug.',
    artifactPath: 'src/middleware.ts',
    guarantee: 'Aucune requête non authentifiée n’atteint les layouts protégés.',
  },
  {
    step: 2,
    title: 'Résolution Serveur du Locataire',
    layer: 'core',
    mechanism:
      'Le layout serveur [tenantSlug]/layout.tsx résout l’UUID tenant_id et le rôle exact de l’utilisateur via Supabase SSR.',
    artifactPath: 'src/core/tenancy/resolve-tenant.ts',
    guarantee: 'Rejette tout accès à un slug inconnu ou non rattaché par un 404/403 serveur.',
  },
  {
    step: 3,
    title: 'Garde RBAC Applicative',
    layer: 'core',
    mechanism:
      'Chaque Server Action ou Query appelle requireTenantPermission(ctx, permission) avant d’exécuter le contrat module.',
    artifactPath: 'src/core/auth/guard.ts',
    guarantee: 'Contrôle fin par capacité avant même la sollicitation des écritures SQL.',
  },
  {
    step: 4,
    title: 'Isolation PostgreSQL RLS',
    layer: 'database',
    mechanism:
      'PostgreSQL applique automatiquement les politiques USING/WITH CHECK vérifiant auth.uid() dans tenant_memberships pour le tenant_id cible.',
    artifactPath: 'supabase/migrations/0002_domain_tables_skeleton.sql',
    guarantee: 'Zéro fuite inter-entreprises même en cas d’oubli applicatif.',
  },
];

export const REUSABLE_COMPONENTS: ReusableComponentSpec[] = [
  {
    id: 'tenant-shell',
    name: 'TenantShell',
    category: 'layout',
    path: 'src/components/layout/tenant-shell.tsx',
    purpose:
      'Cadre applicatif multi-entreprises (barre latérale modulaire, sélecteur d’entreprise, fil d’Ariane).',
    propsSummary: ['tenant: TenantContext', 'navigation: NavItem[]', 'children: ReactNode'],
    decouplingRule: 'Reçoit les données par props ; n’importe aucun module métier.',
  },
  {
    id: 'page-header',
    name: 'PageHeader',
    category: 'layout',
    path: 'src/components/ui/page-header.tsx',
    purpose:
      'En-tête standardisé pour chaque écran module avec titre, contexte textuel et zone d’action primaire.',
    propsSummary: ['title: string', 'subtitle?: string', 'actions?: ReactNode'],
    decouplingRule: 'Agencement pur sans logique de route ou de permission directe.',
  },
  {
    id: 'data-table',
    name: 'DataTable<TData>',
    category: 'data',
    path: 'src/components/ui/data-table.tsx',
    purpose:
      'Tableau générique fortement typé supportant colonnes configurables, état vide et chargement squelette.',
    propsSummary: ['columns: ColumnDef<TData>[]', 'data: TData[]', 'emptyState?: ReactNode'],
    decouplingRule: 'Générique TypeScript ; ne connaît ni Asset ni WorkOrder.',
  },
  {
    id: 'permission-gate',
    name: 'PermissionGate',
    category: 'security',
    path: 'src/components/guards/permission-gate.tsx',
    purpose:
      'Garde visuelle masquant ou remplaçant une action selon la matrice RBAC du rôle courant.',
    propsSummary: ['role: TenantRole', 'permission: PermissionKey', 'fallback?: ReactNode'],
    decouplingRule: 'Lit uniquement src/core/auth/rbac.ts (couche Core).',
  },
  {
    id: 'empty-state',
    name: 'EmptyState',
    category: 'primitive',
    path: 'src/components/ui/empty-state.tsx',
    purpose:
      'Gabarit uniforme d’état initial ou de recherche sans résultat pour tous les modules.',
    propsSummary: ['title: string', 'description: string', 'action?: ReactNode'],
    decouplingRule: 'Composant de présentation pur, zéro état global.',
  },
  {
    id: 'button',
    name: 'Button',
    category: 'primitive',
    path: 'src/components/ui/button.tsx',
    purpose:
      'Bouton de base respectant les contrastes, états focus-visible et variantes primaires/secondaires.',
    propsSummary: ['variant: "primary" | "secondary" | "ghost"', 'size: "sm" | "md"'],
    decouplingRule: 'Primitive UI pure sans dépendance externe lourde.',
  },
];
