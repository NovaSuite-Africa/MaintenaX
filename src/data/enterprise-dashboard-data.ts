export type EnterprisePeriod = 'month' | 'quarter' | 'year';

export type DashboardTab =
  | 'overview'
  | 'clients'
  | 'interventions'
  | 'technicians'
  | 'contracts'
  | 'revenue';

export type InterventionStatus =
  | 'Ouverte'
  | 'Planifiée'
  | 'En cours'
  | 'Clôturée'
  | 'En retard';

export type InterventionPriority = 'Urgente' | 'Haute' | 'Normale' | 'Basse';

export type InterventionType =
  | 'Corrective'
  | 'Préventive'
  | 'Inspection'
  | 'Urgence';

export interface EnterpriseIntervention {
  id: string;
  reference: string;
  title: string;
  clientName: string;
  siteCity: string;
  equipmentName: string;
  assetTag: string;
  interventionType: InterventionType;
  priority: InterventionPriority;
  status: InterventionStatus;
  technicianId: string | null;
  technicianName: string;
  slaDeadline: string;
  scheduledSlot: string;
  scheduledDate?: string; // ISO YYYY-MM-DD (e.g. '2026-12-16')
  scheduledHour?: number; // 8, 10, 12, 14, 16
  estimatedDurationHours?: number;
  siteCoordinates?: { lat: number; lng: number; addressLabel?: string };
  estimatedRevenueXof: number;
}

export interface EnterpriseTechnician {
  id: string;
  fullName: string;
  specialty: string;
  zone: string;
  status: 'En intervention' | 'Disponible' | 'En déplacement';
  activeInterventions: number;
  completedThisMonth: number;
  utilizationPct: number;
  slaRatePct: number;
  currentAssignment: string;
  phone?: string;
  skills?: string[];
  currentCoords?: { lat: number; lng: number; updatedAt: string };
}

export interface EnterpriseContract {
  id: string;
  contractNumber: string;
  clientName: string;
  sector: string;
  contractType: 'Full Service' | 'Préventif' | 'SLA 4h' | 'Correctif';
  monthlyValueXof: number;
  slaCompliancePct: number;
  renewalDate: string;
  daysUntilRenewal: number;
  status: 'Actif' | 'À renouveler' | 'Suspendu';
  coveredEquipments: number;
}

export interface RevenuePoint {
  label: string;
  invoicedXof: number;
  collectedXof: number;
  contractsXof: number;
  interventionsXof: number;
  partsXof: number;
}

export interface CompanyTenantOption {
  id: string;
  slug: string;
  name: string;
  country: string;
}

export const TENANT_COMPANIES: CompanyTenantOption[] = [
  {
    id: 'comp-sonacos',
    slug: 'sonacos-maintenance',
    name: 'SONACOS Services Industriels',
    country: 'Sénégal · Dakar',
  },
  {
    id: 'comp-ivoire',
    slug: 'ivoire-energie-tech',
    name: 'Ivoire Énergie & Froid',
    country: 'Côte d’Ivoire · Abidjan',
  },
  {
    id: 'comp-sahel',
    slug: 'sahel-equipements',
    name: 'Sahel Équipements Pro',
    country: 'Mali · Bamako',
  },
];

export const INITIAL_TECHNICIANS: EnterpriseTechnician[] = [
  {
    id: 'tech-1',
    fullName: 'Amadou Diallo',
    specialty: 'Froid industriel & HVAC',
    zone: 'Dakar Zone Industrielle',
    status: 'En intervention',
    activeInterventions: 3,
    completedThisMonth: 28,
    utilizationPct: 88,
    slaRatePct: 97.4,
    currentAssignment: 'INT-2026-0412 · Compresseur Sabroe',
    phone: '+221 77 310 42 18',
    skills: ['Froid industriel NH3', 'HVAC', 'Urgence', 'Corrective'],
    currentCoords: { lat: 14.7182, lng: -17.4415, updatedAt: '13:38' },
  },
  {
    id: 'tech-2',
    fullName: 'Fatou Ndiaye',
    specialty: 'Automatismes PLC & TGBT',
    zone: 'Rufisque & Diamniadio',
    status: 'En intervention',
    activeInterventions: 2,
    completedThisMonth: 31,
    utilizationPct: 92,
    slaRatePct: 98.9,
    currentAssignment: 'INT-2026-0415 · Variateur Siemens G120',
    phone: '+221 77 458 19 02',
    skills: ['Automatismes PLC', 'TGBT', 'Variateurs', 'Corrective'],
    currentCoords: { lat: 14.6821, lng: -17.0612, updatedAt: '10:12' },
  },
  {
    id: 'tech-3',
    fullName: 'Kouassi Yao',
    specialty: 'Groupes électrogènes HT',
    zone: 'Abidjan Port & Vridi',
    status: 'En déplacement',
    activeInterventions: 2,
    completedThisMonth: 24,
    utilizationPct: 79,
    slaRatePct: 95.2,
    currentAssignment: 'INT-2026-0418 · Groupe Caterpillar 800kVA',
    phone: '+225 07 52 81 44 10',
    skills: ['Groupes électrogènes', 'Production énergie', 'Préventive'],
    currentCoords: { lat: 5.2914, lng: -4.0041, updatedAt: '08:20' },
  },
  {
    id: 'tech-4',
    fullName: 'Moussa Traoré',
    specialty: 'Hydraulique & Levage',
    zone: 'Dakar Port & Thiès',
    status: 'Disponible',
    activeInterventions: 1,
    completedThisMonth: 22,
    utilizationPct: 68,
    slaRatePct: 96.0,
    currentAssignment: 'Poste prêt · Dakar Port / Thiès',
    phone: '+221 76 620 88 31',
    skills: ['Hydraulique', 'Levage portuaire', 'Urgence', 'Préventive'],
    currentCoords: { lat: 14.7024, lng: -17.4289, updatedAt: '14:15' },
  },
  {
    id: 'tech-5',
    fullName: 'Aïssatou Sow',
    specialty: 'Maintenance préventive & CND',
    zone: 'Dakar & Richard-Toll',
    status: 'En intervention',
    activeInterventions: 3,
    completedThisMonth: 29,
    utilizationPct: 85,
    slaRatePct: 97.1,
    currentAssignment: 'INT-2026-0419 · Analyse vibratoire Ligne 3',
    phone: '+221 78 142 73 90',
    skills: ['Analyse vibratoire', 'Inspection', 'Préventive', 'Extraction'],
    currentCoords: { lat: 16.4598, lng: -15.6982, updatedAt: '13:45' },
  },
  {
    id: 'tech-6',
    fullName: 'Ibrahim Koné',
    specialty: 'Chaudières & Vapeur',
    zone: 'Dakar & Diamniadio',
    status: 'Disponible',
    activeInterventions: 1,
    completedThisMonth: 19,
    utilizationPct: 64,
    slaRatePct: 94.5,
    currentAssignment: 'Astreinte secteur agroalimentaire',
    phone: '+221 77 904 11 65',
    skills: ['Chaudières', 'Vapeur', 'Froid négatif', 'Préventive'],
    currentCoords: { lat: 14.7201, lng: -17.2044, updatedAt: '14:05' },
  },
];

export const INITIAL_INTERVENTIONS: EnterpriseIntervention[] = [
  {
    id: 'int-1',
    reference: 'INT-2026-0412',
    title: 'Défaut pression haute sur compresseur NH3',
    clientName: 'Brasserie SOBOA',
    siteCity: 'Dakar',
    equipmentName: 'Compresseur Sabroe SMC-108',
    assetTag: 'EQ-DKR-0142',
    interventionType: 'Urgence',
    priority: 'Urgente',
    status: 'En cours',
    technicianId: 'tech-1',
    technicianName: 'Amadou Diallo',
    slaDeadline: 'Aujourd’hui 16:30',
    scheduledSlot: '13:30 – 16:00',
    estimatedRevenueXof: 1850000,
  },
  {
    id: 'int-2',
    reference: 'INT-2026-0415',
    title: 'Remplacement variateur de fréquence convoyeur',
    clientName: 'Ciments du Sahel',
    siteCity: 'Kirene',
    equipmentName: 'Variateur Siemens Sinamics G120',
    assetTag: 'EQ-KIR-0087',
    interventionType: 'Corrective',
    priority: 'Haute',
    status: 'En retard',
    technicianId: 'tech-2',
    technicianName: 'Fatou Ndiaye',
    slaDeadline: 'Dépassé (+45 min)',
    scheduledSlot: '10:00 – 13:00',
    estimatedRevenueXof: 2420000,
  },
  {
    id: 'int-3',
    reference: 'INT-2026-0418',
    title: 'Révision 2 500 h groupe électrogène secours',
    clientName: 'Port Autonome Abidjan',
    siteCity: 'Abidjan',
    equipmentName: 'Groupe Caterpillar C27 800kVA',
    assetTag: 'EQ-ABJ-0311',
    interventionType: 'Préventive',
    priority: 'Normale',
    status: 'Planifiée',
    technicianId: 'tech-3',
    technicianName: 'Kouassi Yao',
    slaDeadline: 'Demain 12:00',
    scheduledSlot: 'Demain 08:30',
    estimatedRevenueXof: 1640000,
  },
  {
    id: 'int-4',
    reference: 'INT-2026-0419',
    title: 'Campagne analyse vibratoire paliers broyeur',
    clientName: 'Compagnie Sucrière CSS',
    siteCity: 'Richard-Toll',
    equipmentName: 'Broyeur Canne B-03',
    assetTag: 'EQ-RTO-0019',
    interventionType: 'Inspection',
    priority: 'Normale',
    status: 'En cours',
    technicianId: 'tech-5',
    technicianName: 'Aïssatou Sow',
    slaDeadline: '17 déc. 18:00',
    scheduledSlot: '14:00 – 17:30',
    estimatedRevenueXof: 980000,
  },
  {
    id: 'int-5',
    reference: 'INT-2026-0420',
    title: 'Fuite vérin principal grue portuaire',
    clientName: 'DP World Terminal',
    siteCity: 'Dakar',
    equipmentName: 'Portique Liebherr STS-04',
    assetTag: 'EQ-DKR-0504',
    interventionType: 'Urgence',
    priority: 'Urgente',
    status: 'Ouverte',
    technicianId: null,
    technicianName: 'Non affecté',
    slaDeadline: 'Aujourd’hui 18:00',
    scheduledSlot: 'À dispatcher',
    estimatedRevenueXof: 3150000,
  },
  {
    id: 'int-6',
    reference: 'INT-2026-0409',
    title: 'Étalonnage capteurs température chambre froide',
    clientName: 'AgroAfrique Logistique',
    siteCity: 'Diamniadio',
    equipmentName: 'Centrale Froid Bitzer CF-02',
    assetTag: 'EQ-DMN-0210',
    interventionType: 'Préventive',
    priority: 'Basse',
    status: 'Clôturée',
    technicianId: 'tech-4',
    technicianName: 'Moussa Traoré',
    slaDeadline: 'Respecté (-2 h)',
    scheduledSlot: 'Hier 09:00 – 11:30',
    estimatedRevenueXof: 740000,
  },
  {
    id: 'int-7',
    reference: 'INT-2026-0406',
    title: 'Maintenance brûleur chaudière vapeur 6T/h',
    clientName: 'Huilerie Lesieur Afrique',
    siteCity: 'Dakar',
    equipmentName: 'Chaudière Babcock Wanson',
    assetTag: 'EQ-DKR-0098',
    interventionType: 'Préventive',
    priority: 'Haute',
    status: 'Clôturée',
    technicianId: 'tech-6',
    technicianName: 'Ibrahim Koné',
    slaDeadline: 'Respecté (-1 h)',
    scheduledSlot: '12 déc. 08:00',
    estimatedRevenueXof: 1290000,
  },
];

export const INITIAL_CONTRACTS: EnterpriseContract[] = [
  {
    id: 'ctr-1',
    contractNumber: 'CTR-2026-001',
    clientName: 'Brasserie SOBOA',
    sector: 'Agroalimentaire & Froid',
    contractType: 'Full Service',
    monthlyValueXof: 8500000,
    slaCompliancePct: 98.2,
    renewalDate: '31 mars 2027',
    daysUntilRenewal: 106,
    status: 'Actif',
    coveredEquipments: 42,
  },
  {
    id: 'ctr-2',
    contractNumber: 'CTR-2025-018',
    clientName: 'Ciments du Sahel',
    sector: 'Cimenterie & Extraction',
    contractType: 'SLA 4h',
    monthlyValueXof: 11200000,
    slaCompliancePct: 94.1,
    renewalDate: '10 janv. 2027',
    daysUntilRenewal: 26,
    status: 'À renouveler',
    coveredEquipments: 68,
  },
  {
    id: 'ctr-3',
    contractNumber: 'CTR-2026-007',
    clientName: 'Port Autonome Abidjan',
    sector: 'Logistique Portuaire',
    contractType: 'Full Service',
    monthlyValueXof: 14800000,
    slaCompliancePct: 97.6,
    renewalDate: '30 juin 2027',
    daysUntilRenewal: 197,
    status: 'Actif',
    coveredEquipments: 54,
  },
  {
    id: 'ctr-4',
    contractNumber: 'CTR-2025-024',
    clientName: 'Compagnie Sucrière CSS',
    sector: 'Industrie Sucrière',
    contractType: 'Préventif',
    monthlyValueXof: 6400000,
    slaCompliancePct: 96.8,
    renewalDate: '04 janv. 2027',
    daysUntilRenewal: 20,
    status: 'À renouveler',
    coveredEquipments: 31,
  },
  {
    id: 'ctr-5',
    contractNumber: 'CTR-2026-011',
    clientName: 'DP World Terminal',
    sector: 'Levage & Conteneurs',
    contractType: 'SLA 4h',
    monthlyValueXof: 9600000,
    slaCompliancePct: 95.4,
    renewalDate: '15 sept. 2027',
    daysUntilRenewal: 274,
    status: 'Actif',
    coveredEquipments: 27,
  },
  {
    id: 'ctr-6',
    contractNumber: 'CTR-2025-031',
    clientName: 'AgroAfrique Logistique',
    sector: 'Chaîne du Froid',
    contractType: 'Correctif',
    monthlyValueXof: 3900000,
    slaCompliancePct: 91.0,
    renewalDate: '28 déc. 2026',
    daysUntilRenewal: 13,
    status: 'À renouveler',
    coveredEquipments: 19,
  },
];

export const REVENUE_BY_PERIOD: Record<EnterprisePeriod, RevenuePoint[]> = {
  month: [
    {
      label: 'Sem. 47',
      invoicedXof: 18400000,
      collectedXof: 17100000,
      contractsXof: 11200000,
      interventionsXof: 4800000,
      partsXof: 2400000,
    },
    {
      label: 'Sem. 48',
      invoicedXof: 20900000,
      collectedXof: 19200000,
      contractsXof: 12100000,
      interventionsXof: 5600000,
      partsXof: 3200000,
    },
    {
      label: 'Sem. 49',
      invoicedXof: 21500000,
      collectedXof: 19800000,
      contractsXof: 12400000,
      interventionsXof: 5900000,
      partsXof: 3200000,
    },
    {
      label: 'Sem. 50',
      invoicedXof: 23850000,
      collectedXof: 21400000,
      contractsXof: 13500000,
      interventionsXof: 6450000,
      partsXof: 3900000,
    },
  ],
  quarter: [
    {
      label: 'Oct. 2026',
      invoicedXof: 76200000,
      collectedXof: 71400000,
      contractsXof: 47800000,
      interventionsXof: 18600000,
      partsXof: 9800000,
    },
    {
      label: 'Nov. 2026',
      invoicedXof: 81400000,
      collectedXof: 75900000,
      contractsXof: 50200000,
      interventionsXof: 20400000,
      partsXof: 10800000,
    },
    {
      label: 'Déc. 2026',
      invoicedXof: 84650000,
      collectedXof: 77500000,
      contractsXof: 54400000,
      interventionsXof: 19450000,
      partsXof: 10800000,
    },
  ],
  year: [
    {
      label: 'Juil.',
      invoicedXof: 64500000,
      collectedXof: 61200000,
      contractsXof: 41000000,
      interventionsXof: 15200000,
      partsXof: 8300000,
    },
    {
      label: 'Août',
      invoicedXof: 68100000,
      collectedXof: 64500000,
      contractsXof: 42800000,
      interventionsXof: 16400000,
      partsXof: 8900000,
    },
    {
      label: 'Sept.',
      invoicedXof: 72900000,
      collectedXof: 68400000,
      contractsXof: 45200000,
      interventionsXof: 18100000,
      partsXof: 9600000,
    },
    {
      label: 'Oct.',
      invoicedXof: 76200000,
      collectedXof: 71400000,
      contractsXof: 47800000,
      interventionsXof: 18600000,
      partsXof: 9800000,
    },
    {
      label: 'Nov.',
      invoicedXof: 81400000,
      collectedXof: 75900000,
      contractsXof: 50200000,
      interventionsXof: 20400000,
      partsXof: 10800000,
    },
    {
      label: 'Déc.',
      invoicedXof: 84650000,
      collectedXof: 77500000,
      contractsXof: 54400000,
      interventionsXof: 19450000,
      partsXof: 10800000,
    },
  ],
};

export function formatXof(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR')} XOF`;
}

export function formatMillionsXof(amount: number): string {
  return `${(amount / 1_000_000).toFixed(1).replace('.', ',')} M`;
}
