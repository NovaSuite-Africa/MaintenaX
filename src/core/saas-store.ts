import {
  ClientEquipmentItem,
  ClientHistoryEntry,
  ClientInvoiceItem,
  EnterpriseClientRecord,
  INITIAL_CLIENT_EQUIPMENTS,
  INITIAL_CLIENT_HISTORY,
  INITIAL_CLIENT_INVOICES,
  INITIAL_CLIENTS,
} from '../data/clients-data';
import {
  EnterpriseContract,
  EnterpriseTechnician,
  INITIAL_CONTRACTS,
  INITIAL_TECHNICIANS,
} from '../data/enterprise-dashboard-data';
import {
  createWorkflowDefaults,
  INITIAL_WORKFLOW_INTERVENTIONS,
  WorkflowIntervention,
} from '../data/interventions-workflow-data';
import { getRolePermissions } from '../modules/auth/permissions';
import type { AuthContextUser, RoleCode } from '../modules/auth/types';
import type { CurrencyCode } from './currency';
import type { SupportedLanguage } from './i18n/types';

export type PlanCode = 'starter' | 'growth' | 'enterprise';
export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'suspended';
export type BillingInterval = 'monthly' | 'annual';

export interface TimezoneOption {
  id: string;
  label: string;
  offset: string;
}

export const TIMEZONE_OPTIONS: readonly TimezoneOption[] = [
  { id: 'Africa/Dakar', label: 'Africa/Dakar', offset: 'UTC+00:00' },
  { id: 'Africa/Conakry', label: 'Africa/Conakry', offset: 'UTC+00:00' },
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
    case 'France':
      return 'Europe/Paris';
    case 'United Kingdom':
      return 'Europe/London';
    case 'United States':
      return 'America/New_York';
    default:
      return 'Africa/Dakar';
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
  id: string;
  email: string;
  passwordHint: string;
  fullName: string;
  jobTitle: string;
  companyId: string;
  roleCode: RoleCode;
  roleName: string;
  clientId: string | null;
  technicianId: string | null;
  isActive: boolean;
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

export const INITIAL_SAAS_PAYMENTS: SaasPaymentRecord[] = [
  {
    id: 'pay-saas-1',
    reference: 'NS-PAY-2026-0891',
    companyId: 'comp-sonacos',
    companyName: 'SONACOS Services Industriels',
    planCode: 'growth',
    billingInterval: 'monthly',
    amountXof: 240000,
    currency: 'XOF',
    method: 'Wave Business',
    status: 'Payé',
    paidAt: '14 déc. 2026',
    periodLabel: 'Déc. 2026',
    notes: 'Règlement mensuel automatique validé',
  },
  {
    id: 'pay-saas-2',
    reference: 'NS-PAY-2026-0892',
    companyId: 'comp-ivoire',
    companyName: 'Ivoire Énergie & Froid',
    planCode: 'growth',
    billingInterval: 'monthly',
    amountXof: 240000,
    currency: 'XOF',
    method: 'Orange Money',
    status: 'En attente',
    paidAt: '20 déc. 2026',
    periodLabel: 'Déc. 2026 (Fin essai)',
    notes: 'Activation prévue à la fin des 14 jours d’essai',
  },
  {
    id: 'pay-saas-3',
    reference: 'NS-PAY-2026-0840',
    companyId: 'comp-sahel',
    companyName: 'Sahel Équipements Pro',
    planCode: 'starter',
    billingInterval: 'monthly',
    amountXof: 95000,
    currency: 'XOF',
    method: 'Virement Bancaire',
    status: 'Échoué',
    paidAt: '02 oct. 2025',
    periodLabel: 'Oct. 2025',
    notes: 'Virement rejeté · locataire suspendu en attente de régularisation',
  },
];

export const INITIAL_COMPANIES: TenantCompanyRecord[] = [
  {
    id: 'comp-novasuite',
    slug: 'novasuite-hq',
    name: 'NovaSuite Africa HQ',
    logoUrl: null,
    address: 'Immeuble Horizon, Rue Carnot x Salva, Plateau',
    phone: '+221 33 889 42 00',
    email: 'contact@novasuite.africa',
    website: 'https://novasuite.africa',
    country: 'Sénégal',
    city: 'Dakar',
    taxNumber: 'SN-DKR-998201-A',
    rccm: 'SN-DKR-2024-B-1290',
    language: 'fr',
    currency: 'XOF',
    timezone: 'Africa/Dakar',
    mobileMoney: {
      orangeMoneyNumber: '+221 77 000 00 00',
      mtnMoMoNumber: '+221 76 000 00 00',
      waveMerchantId: 'WAVE-NOVASUITE-HQ',
      bankTransferDetails: 'BICIS Sénégal SN012 01020 02938475621 89',
    },
    status: 'active',
    createdAt: '01 janv. 2024',
    subscription: {
      id: 'sub-hq',
      companyId: 'comp-novasuite',
      planCode: 'enterprise',
      status: 'active',
      billingInterval: 'annual',
      trialDaysRemaining: 0,
      trialEndsAt: '—',
      nextBillingDate: '01 janv. 2027',
      seatLimit: 250,
      equipmentLimit: 10000,
      monthlyPriceXof: 472000,
    },
  },
  {
    id: 'comp-sonacos',
    slug: 'sonacos-maintenance',
    name: 'SONACOS Services Industriels',
    logoUrl: null,
    address: 'Zone Industrielle Bel-Air, Km 3,5 Route de Rufisque',
    phone: '+221 33 849 18 50',
    email: 'contact@sonacos-maintenance.sn',
    website: 'https://sonacos-maintenance.sn',
    country: 'Sénégal',
    city: 'Dakar',
    taxNumber: 'SN-DKR-441209-B',
    rccm: 'SN-DKR-2018-B-4410',
    language: 'fr',
    currency: 'XOF',
    timezone: 'Africa/Dakar',
    mobileMoney: {
      orangeMoneyNumber: '+221 77 412 89 00',
      mtnMoMoNumber: '+221 76 555 12 34',
      waveMerchantId: 'WAVE-SONACOS-IND',
      bankTransferDetails: 'SGBS Sénégal SN008 03020 09876543210 44',
    },
    status: 'active',
    createdAt: '14 janv. 2024',
    subscription: {
      id: 'sub-sonacos',
      companyId: 'comp-sonacos',
      planCode: 'growth',
      status: 'active',
      billingInterval: 'monthly',
      trialDaysRemaining: 0,
      trialEndsAt: '—',
      nextBillingDate: '14 janv. 2027',
      seatLimit: 40,
      equipmentLimit: 1000,
      monthlyPriceXof: 240000,
    },
  },
  {
    id: 'comp-ivoire',
    slug: 'ivoire-energie-tech',
    name: 'Ivoire Énergie & Froid',
    logoUrl: null,
    address: 'Boulevard de Marseille, Zone 4C, Marcory',
    phone: '+225 27 21 35 64 80',
    email: 'support@ivoire-energie.ci',
    website: 'https://ivoire-energie.ci',
    country: 'Côte d’Ivoire',
    city: 'Abidjan',
    taxNumber: 'CI-ABJ-2022-B-9912',
    rccm: 'CI-ABJ-03-2021-M-11029',
    language: 'fr',
    currency: 'XOF',
    timezone: 'Africa/Abidjan',
    mobileMoney: {
      orangeMoneyNumber: '+225 07 00 11 22 33',
      mtnMoMoNumber: '+225 05 44 55 66 77',
      waveMerchantId: 'WAVE-IVOIRE-FROID',
      bankTransferDetails: 'ECOBANK CI031 01020 88291029384 12',
    },
    status: 'active',
    createdAt: '06 déc. 2026',
    subscription: {
      id: 'sub-ivoire',
      companyId: 'comp-ivoire',
      planCode: 'growth',
      status: 'trialing',
      billingInterval: 'monthly',
      trialDaysRemaining: 5,
      trialEndsAt: '20 déc. 2026',
      nextBillingDate: '20 déc. 2026',
      seatLimit: 40,
      equipmentLimit: 1000,
      monthlyPriceXof: 240000,
    },
  },
  {
    id: 'comp-sahel',
    slug: 'sahel-equipements',
    name: 'Sahel Équipements Pro',
    logoUrl: null,
    address: 'Avenue de l’OUA, Zone Industrielle Sotuba',
    phone: '+223 20 21 74 10',
    email: 'direction@sahel-equipements.ml',
    website: 'https://sahel-equipements.ml',
    country: 'Mali',
    city: 'Bamako',
    taxNumber: 'ML-BKO-2020-T-8812',
    rccm: 'ML-BKO-2020-B-3310',
    language: 'fr',
    currency: 'XOF',
    timezone: 'Africa/Bamako',
    mobileMoney: {
      orangeMoneyNumber: '+223 70 00 11 22',
      mtnMoMoNumber: '+223 75 44 33 22',
      waveMerchantId: 'WAVE-SAHEL-PRO',
      bankTransferDetails: 'BDM Mali ML052 01020 33445566778 90',
    },
    status: 'suspended',
    createdAt: '18 sept. 2025',
    subscription: {
      id: 'sub-sahel',
      companyId: 'comp-sahel',
      planCode: 'starter',
      status: 'suspended',
      billingInterval: 'monthly',
      trialDaysRemaining: 0,
      trialEndsAt: '02 oct. 2025',
      nextBillingDate: 'Impayé',
      seatLimit: 10,
      equipmentLimit: 150,
      monthlyPriceXof: 95000,
    },
  },
];

export const INITIAL_ACCOUNTS: SaasAccountRecord[] = [
  {
    id: 'usr-super',
    email: 'superadmin@novasuite.africa',
    passwordHint: 'NovaSuite2026!',
    fullName: 'Seydou Ba',
    jobTitle: 'Platform Architect · NovaSuite',
    companyId: 'comp-novasuite',
    roleCode: 'super_admin',
    roleName: 'NovaSuite Super Admin',
    clientId: null,
    technicianId: null,
    isActive: true,
  },
  {
    id: 'usr-sonacos-admin',
    email: 'direction@sonacos-maintenance.sn',
    passwordHint: 'Sonacos2026!',
    fullName: 'Ndeye Fatou Diagne',
    jobTitle: 'Directrice Générale',
    companyId: 'comp-sonacos',
    roleCode: 'company_admin',
    roleName: 'Company Admin',
    clientId: null,
    technicianId: null,
    isActive: true,
  },
  {
    id: 'usr-sonacos-ops',
    email: 'operations@sonacos-maintenance.sn',
    passwordHint: 'Ops2026!',
    fullName: 'Mamadou Lamine Faye',
    jobTitle: 'Operations Manager',
    companyId: 'comp-sonacos',
    roleCode: 'technical_manager',
    roleName: 'Operations Manager',
    clientId: null,
    technicianId: null,
    isActive: true,
  },
  {
    id: 'usr-sonacos-tech',
    email: 'amadou.diallo@sonacos-maintenance.sn',
    passwordHint: 'Tech2026!',
    fullName: 'Amadou Diallo',
    jobTitle: 'Technicien Froid Industriel',
    companyId: 'comp-sonacos',
    roleCode: 'technician',
    roleName: 'Technician',
    clientId: null,
    technicianId: 'tech-1',
    isActive: true,
  },
  {
    id: 'usr-sonacos-client',
    email: 'c.mbaye@soboa-industrie.sn',
    passwordHint: 'Client2026!',
    fullName: 'Cheikh Mbaye (Brasserie SOBOA)',
    jobTitle: 'Directeur Technique Client',
    companyId: 'comp-sonacos',
    roleCode: 'client',
    roleName: 'Client',
    clientId: 'cli-1',
    technicianId: null,
    isActive: true,
  },
  {
    id: 'usr-ivoire-admin',
    email: 'admin@ivoire-energie.ci',
    passwordHint: 'Ivoire2026!',
    fullName: 'Koffi Serge Brou',
    jobTitle: 'Directeur Associé',
    companyId: 'comp-ivoire',
    roleCode: 'company_admin',
    roleName: 'Company Admin',
    clientId: null,
    technicianId: null,
    isActive: true,
  },
  {
    id: 'usr-sahel-admin',
    email: 'admin@sahel-equipements.ml',
    passwordHint: 'Sahel2026!',
    fullName: 'Bakary Coulibaly',
    jobTitle: 'Gérant',
    companyId: 'comp-sahel',
    roleCode: 'company_admin',
    roleName: 'Company Admin',
    clientId: null,
    technicianId: null,
    isActive: true,
  },
];

export function buildAuthContextUser(
  account: SaasAccountRecord,
  companies: TenantCompanyRecord[],
): AuthContextUser {
  const company =
    companies.find((c) => c.id === account.companyId) ?? companies[0];

  return {
    id: account.id,
    email: account.email,
    fullName: account.fullName,
    companyId: company.id,
    company: {
      id: company.id,
      slug: company.slug,
      name: company.name,
      status: company.status,
    },
    roleId: `role-${account.roleCode}`,
    roleCode: account.roleCode,
    roleName: account.roleName,
    clientId: account.clientId,
    isActive: account.isActive,
    permissions: [...getRolePermissions(account.roleCode)],
  };
}

// Seed tenant-scoped operational datasets (SONACOS + isolated Ivoire Énergie records)
export const INITIAL_SCOPED_CLIENTS: ScopedClient[] = [
  ...INITIAL_CLIENTS.map((c) => ({ ...c, companyId: 'comp-sonacos' })),
  {
    id: 'cli-ivoire-1',
    companyId: 'comp-ivoire',
    code: 'CLI-ABJ-001',
    name: 'SOLIBRA Abidjan',
    industry: 'Boissons & Embouteillage',
    city: 'Abidjan',
    country: 'Côte d’Ivoire',
    address: 'Zone 3 Treichville, Abidjan',
    taxId: 'CI-ABJ-2019-B-4401',
    status: 'Actif',
    primaryContact: {
      name: 'Adjoua Konan',
      role: 'Responsable Utilités',
      email: 'a.konan@solibra-ci.com',
      phone: '+225 07 12 45 90 11',
    },
    totalRevenueYtdXof: 42600000,
    openBalanceXof: 3800000,
    slaScorePct: 97.2,
    createdAt: '06 déc. 2026',
    accountNotes: 'Installation groupes froids industriels sur site Zone 3.',
  },
];

export const INITIAL_SCOPED_EQUIPMENTS: ScopedEquipment[] = [
  ...INITIAL_CLIENT_EQUIPMENTS.map((e) => ({ ...e, companyId: 'comp-sonacos' })),
  {
    id: 'eq-ivoire-1',
    companyId: 'comp-ivoire',
    clientId: 'cli-ivoire-1',
    assetTag: 'EQ-IVR-0012',
    name: 'Centrale Frigorifique Mycom N6WB',
    category: 'Froid industriel',
    location: 'Ligne Embouteillage 1',
    criticality: 'Critique',
    status: 'Opérationnel',
    meterReading: '5 420 h',
    lastServiceDate: '12 déc. 2026',
  },
];

export const INITIAL_SCOPED_HISTORY: ScopedHistory[] = [
  ...INITIAL_CLIENT_HISTORY.map((h) => ({ ...h, companyId: 'comp-sonacos' })),
  {
    id: 'hist-ivoire-1',
    companyId: 'comp-ivoire',
    clientId: 'cli-ivoire-1',
    reference: 'INT-ABJ-0102',
    date: '12 déc. 2026 · 10:15',
    category: 'Préventif',
    summary: 'Inspection mensuelle centrale Mycom N6WB',
    actor: 'Kouassi Yao',
    outcome: 'Clôturée · SLA respecté',
  },
];

export const INITIAL_SCOPED_INVOICES: ScopedInvoice[] = [
  ...INITIAL_CLIENT_INVOICES.map((i) => ({ ...i, companyId: 'comp-sonacos' })),
  {
    id: 'inv-ivoire-1',
    companyId: 'comp-ivoire',
    clientId: 'cli-ivoire-1',
    invoiceNumber: 'FAC-ABJ-0104',
    contractRef: 'CTR-ABJ-001',
    issuedAt: '08 déc. 2026',
    dueAt: '07 janv. 2027',
    subtotalXof: 3220339,
    taxXof: 579661,
    totalXof: 3800000,
    status: 'Émise',
  },
];

export const INITIAL_SCOPED_CONTRACTS: ScopedContract[] = [
  ...INITIAL_CONTRACTS.map((c) => ({ ...c, companyId: 'comp-sonacos' })),
  {
    id: 'ctr-ivoire-1',
    companyId: 'comp-ivoire',
    contractNumber: 'CTR-ABJ-001',
    clientName: 'SOLIBRA Abidjan',
    sector: 'Agroalimentaire',
    contractType: 'Full Service',
    monthlyValueXof: 3800000,
    slaCompliancePct: 97.2,
    renewalDate: '06 déc. 2027',
    daysUntilRenewal: 356,
    status: 'Actif',
    coveredEquipments: 14,
  },
];

export const INITIAL_SCOPED_TECHNICIANS: ScopedTechnician[] = [
  ...INITIAL_TECHNICIANS.map((t) => ({ ...t, companyId: 'comp-sonacos' })),
  {
    id: 'tech-ivoire-1',
    companyId: 'comp-ivoire',
    fullName: 'Kouamé N’Guessan',
    specialty: 'Froid & Énergie HT',
    zone: 'Abidjan Zone 3 & Vridi',
    status: 'Disponible',
    activeInterventions: 1,
    completedThisMonth: 11,
    utilizationPct: 72,
    slaRatePct: 97.5,
    currentAssignment: 'Poste prêt · Zone 3 Abidjan',
  },
];

export const INITIAL_SCOPED_INTERVENTIONS: ScopedIntervention[] = [
  ...INITIAL_WORKFLOW_INTERVENTIONS.map((w) => ({
    ...w,
    companyId: 'comp-sonacos',
  })),
  {
    ...createWorkflowDefaults({
      id: 'int-ivoire-1',
      reference: 'INT-ABJ-0108',
      title: 'Contrôle pression condenseur centrale Mycom',
      clientName: 'SOLIBRA Abidjan',
      siteCity: 'Abidjan',
      equipmentName: 'Centrale Frigorifique Mycom N6WB',
      assetTag: 'EQ-IVR-0012',
      interventionType: 'Préventive',
      priority: 'Haute',
      status: 'Planifiée',
      technicianId: 'tech-ivoire-1',
      technicianName: 'Kouamé N’Guessan',
      slaDeadline: 'Demain 14:00',
      scheduledSlot: 'Demain 09:00',
      estimatedRevenueXof: 1150000,
    }),
    companyId: 'comp-ivoire',
    stage: 'assignation',
  },
];

export const INITIAL_SCOPED_QUOTATIONS: ScopedQuotation[] = [
  {
    id: 'qt-sonacos-1',
    companyId: 'comp-sonacos',
    clientId: 'cli-1',
    clientName: 'Brasserie SOBOA',
    quoteNumber: 'DEV-DKR-2026-041',
    title: 'Révision complète groupe froid Carrier 30XA & remplacement pressostat',
    issuedAt: '10 déc. 2026',
    validUntil: '09 janv. 2027',
    subtotalXof: 2450000,
    taxXof: 441000,
    totalXof: 2891000,
    status: 'Envoyé',
  },
  {
    id: 'qt-sonacos-2',
    companyId: 'comp-sonacos',
    clientId: 'cli-2',
    clientName: 'Port Autonome de Dakar',
    quoteNumber: 'DEV-DKR-2026-042',
    title: 'Contrat annuel maintenance préventive groupes électrogènes CAT C27',
    issuedAt: '12 déc. 2026',
    validUntil: '11 janv. 2027',
    subtotalXof: 6800000,
    taxXof: 1224000,
    totalXof: 8024000,
    status: 'Accepté',
  },
  {
    id: 'qt-ivoire-1',
    companyId: 'comp-ivoire',
    clientId: 'cli-ivoire-1',
    clientName: 'SOLIBRA Abidjan',
    quoteNumber: 'DEV-ABJ-2026-014',
    title: 'Audit vibratoire et étalonnage capteurs centrale Mycom N6WB',
    issuedAt: '11 déc. 2026',
    validUntil: '10 janv. 2027',
    subtotalXof: 1850000,
    taxXof: 333000,
    totalXof: 2183000,
    status: 'Envoyé',
  },
];
