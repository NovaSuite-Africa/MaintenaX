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
  scheduledDate?: string; // ISO YYYY-MM-DD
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
  contractType: 'Gold 24/7' | 'Silver' | 'Bronze' | 'Full Service' | 'Préventif' | 'SLA 4h' | 'Correctif';
  monthlyValueXof: number;
  slaCompliancePct: number;
  renewalDate: string;
  daysUntilRenewal: number;
  status: 'Actif' | 'À renouveler' | 'Suspendu' | 'En attente';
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
