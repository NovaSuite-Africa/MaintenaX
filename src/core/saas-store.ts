import type {
  ClientEquipmentItem,
  ClientHistoryEntry,
  ClientInvoiceItem,
  EnterpriseClientRecord,
} from '../data/clients-data';
import type {
  EnterpriseContract,
  EnterpriseTechnician,
} from '../data/enterprise-dashboard-data';
import type { WorkflowIntervention } from '../data/interventions-workflow-data';
import type { Permission, RoleCode } from '../modules/auth/types';
import type { CurrencyCode } from './currency';
import type { SupportedLanguage } from './i18n/types';

export type PlanCode = 'starter' | 'growth' | 'enterprise';
export type SubscriptionStatus =
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'suspended'
  | 'canceled';
export type BillingInterval = 'monthly' | 'annual';

export interface TimezoneOption {
  id: string;
  label: string;
  offset: string;
}

export const TIMEZONE_OPTIONS: readonly TimezoneOption[] = [
  { id: 'Africa/Conakry', label: 'Africa/Conakry', offset: 'UTC+00:00' },
  { id: 'Africa/Dakar', label: 'Africa/Dakar', offset: 'UTC+00:00' },
  { id: 'Africa/Abidjan', label: 'Africa/Abidjan', offset: 'UTC+00:00' },
  { id: 'Africa/Bamako', label: 'Africa/Bamako', offset: 'UTC+00:00' },
  { id: 'Africa/Douala', label: 'Africa/Douala', offset: 'UTC+01:00' },
  { id: 'Africa/Casablanca', label: 'Africa/Casablanca', offset: 'UTC+01:00' },
  { id: 'Europe/Paris', label: 'Europe/Paris', offset: 'UTC+01:00' },
  { id: 'Europe/London', label: 'Europe/London', offset: 'UTC+00:00' },
  { id: 'America/New_York', label: 'America/New_York', offset: 'UTC-05:00' },
  { id: 'UTC', label: 'UTC', offset: 'UTC+00:00' },
] as const;

export function getDefaultTimezoneForCountry(country: string): string {
  switch (country) {
    case 'Guinée':
      return 'Africa/Conakry';
    case 'Côte d’Ivoire':
      return 'Africa/Abidjan';
    case 'Mali':
      return 'Africa/Bamako';
    case 'Cameroun':
      return 'Africa/Douala';
    case 'Sénégal':
      return 'Africa/Dakar';
    case 'France':
      return 'Europe/Paris';
    case 'United Kingdom':
      return 'Europe/London';
    case 'United States':
      return 'America/New_York';
    default:
      return 'Africa/Conakry';
  }
}

export interface SaasPlanSpec {
  code: PlanCode;
  name: string;
  targetAudience: string;
  monthlyPriceXof: number;
  annualMonthlyPriceXof: number;
  seatLimit: number;
  equipmentLimit: number;
  clientPortalIncluded: boolean;
  customRbacIncluded: boolean;
  slaSupport: string;
  highlights: string[];
}

// Reference catalog specifications used while public plans load from saas_plans table
export const SAAS_PLANS: SaasPlanSpec[] = [
  {
    code: 'starter',
    name: 'Starter',
    targetAudience: 'Pour les PME techniques et équipes terrain',
    monthlyPriceXof: 95000,
    annualMonthlyPriceXof: 76000,
    seatLimit: 10,
    equipmentLimit: 150,
    clientPortalIncluded: false,
    customRbacIncluded: false,
    slaSupport: 'Email 24h ouvrées',
    highlights: [
      'Jusqu’à 10 utilisateurs & techniciens',
      '150 équipements industriels suivis',
      'Workflow intervention en 7 étapes & signature',
      'Facturation client et export CSV',
    ],
  },
  {
    code: 'growth',
    name: 'Growth',
    targetAudience: 'Pour les sociétés multi-sites & prestataires B2B',
    monthlyPriceXof: 240000,
    annualMonthlyPriceXof: 192000,
    seatLimit: 40,
    equipmentLimit: 1000,
    clientPortalIncluded: true,
    customRbacIncluded: true,
    slaSupport: 'Support prioritaire 4h + WhatsApp Ops',
    highlights: [
      'Jusqu’à 40 utilisateurs multi-rôles',
      '1 000 équipements & contrats SLA',
      'Portail Client B2B isolé inclus',
      'Matrice RBAC & gestion des pièces détachées',
    ],
  },
  {
    code: 'enterprise',
    name: 'Enterprise',
    targetAudience: 'Pour les groupes industriels & filiales multi-pays',
    monthlyPriceXof: 590000,
    annualMonthlyPriceXof: 472000,
    seatLimit: 250,
    equipmentLimit: 10000,
    clientPortalIncluded: true,
    customRbacIncluded: true,
    slaSupport: 'Ingénieur dédié SLA 99,9 %',
    highlights: [
      '250+ utilisateurs & rôles personnalisés',
      '10 000 équipements & télémétrie IoT',
      'Isolation multi-entreprises RLS dédiée',
      'Accompagnement déploiement & audit sécurité',
    ],
  },
];

export interface TenantSubscription {
  id: string;
  companyId: string;
  planCode: PlanCode;
  status: SubscriptionStatus;
  billingInterval: BillingInterval;
  trialDaysRemaining: number;
  trialEndsAt: string;
  nextBillingDate: string;
  seatLimit: number;
  equipmentLimit: number;
  monthlyPriceXof: number;
}

export interface AfricanCountrySpec {
  name: string;
  defaultCurrency: CurrencyCode;
  defaultTimezone: string;
  phonePrefix: string;
  defaultCity: string;
}

export const AFRICAN_COUNTRIES: readonly AfricanCountrySpec[] = [
  { name: 'Guinée', defaultCurrency: 'GNF', defaultTimezone: 'Africa/Conakry', phonePrefix: '+224', defaultCity: 'Conakry' },
  { name: 'Sénégal', defaultCurrency: 'XOF', defaultTimezone: 'Africa/Dakar', phonePrefix: '+221', defaultCity: 'Dakar' },
  { name: 'Mali', defaultCurrency: 'XOF', defaultTimezone: 'Africa/Bamako', phonePrefix: '+223', defaultCity: 'Bamako' },
  { name: 'Côte d’Ivoire', defaultCurrency: 'XOF', defaultTimezone: 'Africa/Abidjan', phonePrefix: '+225', defaultCity: 'Abidjan' },
  { name: 'Bénin', defaultCurrency: 'XOF', defaultTimezone: 'Africa/Porto-Novo', phonePrefix: '+229', defaultCity: 'Cotonou' },
  { name: 'Burkina Faso', defaultCurrency: 'XOF', defaultTimezone: 'Africa/Ouagadougou', phonePrefix: '+226', defaultCity: 'Ouagadougou' },
  { name: 'Cameroun', defaultCurrency: 'XAF', defaultTimezone: 'Africa/Douala', phonePrefix: '+237', defaultCity: 'Douala' },
  { name: 'Gabon', defaultCurrency: 'XAF', defaultTimezone: 'Africa/Libreville', phonePrefix: '+241', defaultCity: 'Libreville' },
] as const;

export interface MobileMoneyConfig {
  orangeMoneyNumber: string;
  mtnMoMoNumber: string;
  waveMerchantId: string;
  bankTransferDetails: string;
}

export interface CompanyNotificationSettings {
  emailEnabled: boolean;
  resendFromEmail: string;
  pushEnabled: boolean;
  whatsappEnabled: boolean;
  whatsappBusinessNumber: string;
  notifyOnAssignment: boolean;
  notifyOnCompletion: boolean;
  notifyOnInvoice: boolean;
}

export interface CompanyProfileUpdate {
  name: string;
  logoUrl: string | null;
  signatureDataUrl?: string | null;
  stampDataUrl?: string | null;
  address: string;
  phone: string;
  email: string;
  website: string;
  country: string;
  city: string;
  taxNumber: string;
  rccm: string;
  language: SupportedLanguage;
  currency: CurrencyCode;
  timezone: string;
  mobileMoney: MobileMoneyConfig;
  notificationSettings?: CompanyNotificationSettings;
  erpSystem?: 'Sage X3' | 'QuickBooks Online' | 'Odoo ERP' | 'Aucun';
  erpApiKey?: string;
  erpWebhookUrl?: string;
}

export interface TenantCompanyRecord extends CompanyProfileUpdate {
  id: string;
  slug: string;
  status: 'active' | 'suspended' | 'archived';
  createdAt: string;
  subscription: TenantSubscription;
}

export type SaasPaymentMethod =
  | 'Orange Money'
  | 'MTN MoMo'
  | 'Wave Business'
  | 'Virement Bancaire'
  | 'Carte Bancaire';

export type SaasPaymentStatus = 'Payé' | 'En attente' | 'Échoué' | 'Remboursé';

export interface SaasPaymentRecord {
  id: string;
  reference: string;
  companyId: string;
  companyName: string;
  subscriptionId: string | null;
  invoiceId: string | null;
  direction: 'inbound_client' | 'saas_subscription';
  planCode: PlanCode;
  billingInterval: BillingInterval;
  amountXof: number;
  currency: CurrencyCode;
  method: SaasPaymentMethod;
  status: SaasPaymentStatus;
  paidAt: string;
  periodLabel: string;
  notes?: string;
}

export interface TenantSubscriptionUpdate {
  planCode: PlanCode;
  status: SubscriptionStatus;
  billingInterval: BillingInterval;
  trialDaysRemaining: number;
  trialEndsAt: string;
  nextBillingDate: string;
  seatLimit: number;
  equipmentLimit: number;
  monthlyPriceXof: number;
}

export interface SaasAccountRecord {
  id: string; // company_users.id
  userId: string | null; // profiles.id (auth.users.id) once confirmed
  email: string;
  fullName: string;
  jobTitle: string;
  companyId: string;
  roleId: string;
  roleCode: RoleCode;
  roleName: string;
  clientId: string | null;
  technicianId: string | null;
  isActive: boolean;
}

export interface ScopedRoleRecord {
  id: string;
  companyId: string | null;
  code: string;
  name: string;
  description: string;
  permissions: Permission[];
  isSystem: boolean;
}

export interface ScopedInventoryItem {
  id: string;
  companyId: string;
  compatibleEquipmentId: string | null;
  sku: string;
  name: string;
  category: string;
  warehouseLocation: string;
  unit: string;
  quantityOnHand: number;
  minimumThreshold: number;
  unitCostXof: number;
  currency: CurrencyCode;
  supplierName: string;
  lastRestockedAt: string | null;
}

export interface ScopedAuditLog {
  id: string;
  companyId: string;
  clientId: string | null;
  actorUserId: string | null;
  actorName: string;
  category:
    | 'Intervention'
    | 'Facturation'
    | 'Contrat'
    | 'Préventif'
    | 'Sécurité'
    | 'Système';
  action: string;
  entityType: string;
  entityId: string | null;
  reference: string;
  equipmentTag: string | null;
  summary: string;
  outcome: string;
  createdAt: string;
}

// Tenant-scoped operational records
export type ScopedClient = EnterpriseClientRecord & { companyId: string };
export type ScopedEquipment = ClientEquipmentItem & { companyId: string };
export type ScopedHistory = ClientHistoryEntry & { companyId: string };
export type ScopedInvoice = ClientInvoiceItem & { companyId: string };
export type ScopedContract = EnterpriseContract & { companyId: string };
export type ScopedTechnician = EnterpriseTechnician & { companyId: string };
export type ScopedIntervention = WorkflowIntervention & { companyId: string };

export interface ScopedQuotation {
  id: string;
  companyId: string;
  clientId: string;
  clientName: string;
  quoteNumber: string;
  title: string;
  issuedAt: string;
  validUntil: string;
  subtotalXof: number;
  taxXof: number;
  totalXof: number;
  status: 'Brouillon' | 'Envoyé' | 'Accepté';
}
