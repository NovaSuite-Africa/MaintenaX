export type ViewId =
  | 'overview'
  | 'tree'
  | 'modules'
  | 'tenancy'
  | 'ui-kit'
  | 'deployment';

export type LayerId =
  | 'routing'
  | 'core'
  | 'modules'
  | 'ui'
  | 'database'
  | 'platform';

export type ModuleId =
  | 'assets'
  | 'work-orders'
  | 'preventive'
  | 'inventory'
  | 'workforce-billing';

export type CodeLanguage =
  | 'typescript'
  | 'tsx'
  | 'sql'
  | 'json'
  | 'css'
  | 'markdown'
  | 'env';

export interface ArchitectureNode {
  id: string;
  path: string;
  name: string;
  parentPath: string | null;
  kind: 'folder' | 'file';
  layer: LayerId;
  moduleId?: ModuleId;
  language?: CodeLanguage;
  responsibility: string;
  allowedImports: string[];
  forbiddenImports: string[];
  skeletonCode?: string;
}

export interface DomainModuleSpec {
  id: ModuleId;
  name: string;
  folderName: string;
  summary: string;
  primaryTable: string;
  tenantColumn: string;
  routes: string[];
  publicExports: string[];
  internalFolders: string[];
  forbiddenDependencies: string[];
  plannedEntities: string[];
}

export type TenantRoleId =
  | 'super_admin'
  | 'company_admin'
  | 'technical_manager'
  | 'technician'
  | 'client';

export type AccessLevel = 'admin' | 'write' | 'read' | 'none';

export interface TenantRoleSpec {
  id: TenantRoleId;
  label: string;
  scope: 'platform' | 'tenant';
  description: string;
  rlsClaim: string;
  moduleAccess: Record<ModuleId, AccessLevel>;
}

export interface RlsStepSpec {
  step: number;
  title: string;
  layer: LayerId;
  mechanism: string;
  artifactPath: string;
  guarantee: string;
}

export interface ReusableComponentSpec {
  id: string;
  name: string;
  category: 'primitive' | 'layout' | 'data' | 'security';
  path: string;
  purpose: string;
  propsSummary: string[];
  decouplingRule: string;
}
