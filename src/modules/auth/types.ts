export type RoleCode =
  | 'super_admin'
  | 'company_admin'
  | 'technical_manager'
  | 'technician'
  | 'client';

export type RoleScope = 'platform' | 'company' | 'client';

export type Permission =
  // Plateforme NovaSuite Africa
  | 'platform:manage'
  | 'companies:read'
  | 'companies:write'
  | 'companies:suspend'
  | 'subscriptions:read'
  | 'subscriptions:manage'
  // Administration Entreprise & RBAC
  | 'company:manage'
  | 'roles:read'
  | 'roles:manage'
  | 'users:read'
  | 'users:manage'
  // Clients
  | 'clients:read'
  | 'clients:write'
  | 'clients:delete'
  // Équipements
  | 'equipments:read'
  | 'equipments:read_own'
  | 'equipments:write'
  | 'equipments:delete'
  | 'equipments:update_meter'
  // Interventions
  | 'interventions:read'
  | 'interventions:read_own'
  | 'interventions:request'
  | 'interventions:write'
  | 'interventions:assign'
  | 'interventions:execute'
  | 'interventions:close'
  | 'interventions:delete'
  // Contrats SLA
  | 'contracts:read'
  | 'contracts:read_own'
  | 'contracts:write'
  | 'contracts:delete'
  // Stocks & Pièces
  | 'inventory:read'
  | 'inventory:write'
  | 'inventory:consume'
  | 'inventory:delete'
  // Factures & Paiements
  | 'invoices:read'
  | 'invoices:read_own'
  | 'invoices:write'
  | 'invoices:delete'
  | 'payments:read'
  | 'payments:read_own'
  | 'payments:write'
  // Notifications
  | 'notifications:send';

export interface RoleDefinition {
  code: RoleCode;
  label: string;
  scope: RoleScope;
  description: string;
  defaultHomePath: (tenantSlug?: string) => string;
  permissions: readonly Permission[];
}

export interface AuthCompany {
  id: string;
  slug: string;
  name: string;
  status: 'active' | 'suspended' | 'archived';
}

export interface AuthContextUser {
  id: string;
  email: string;
  fullName: string;
  companyId: string;
  company: AuthCompany;
  roleId: string;
  roleCode: RoleCode;
  roleName: string;
  clientId: string | null;
  isActive: boolean;
  permissions: Permission[];
}

export interface RoutePolicy {
  pattern: string;
  description: string;
  allowedRoles?: RoleCode[];
  requiredPermissions?: Permission[];
  requireAllPermissions?: boolean;
  requireActiveCompany?: boolean;
}

export interface RouteEvaluationResult {
  allowed: boolean;
  reason?:
    | 'UNAUTHENTICATED'
    | 'USER_INACTIVE'
    | 'COMPANY_SUSPENDED'
    | 'TENANT_MISMATCH'
    | 'ROLE_FORBIDDEN'
    | 'PERMISSION_DENIED';
  redirectTo?: string;
  missingPermissions?: Permission[];
}
