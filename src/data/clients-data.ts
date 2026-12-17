export type ClientStatus = 'Actif' | 'Sous surveillance' | 'Inactif';

export interface ClientContact {
  name: string;
  role: string;
  email: string;
  phone: string;
}

export interface EnterpriseClientRecord {
  id: string;
  code: string;
  name: string;
  industry: string;
  city: string;
  country: string;
  address: string;
  taxId: string;
  status: ClientStatus;
  primaryContact: ClientContact;
  totalRevenueYtdXof: number;
  openBalanceXof: number;
  slaScorePct: number;
  createdAt: string;
  accountNotes: string;
}

export interface ClientEquipmentItem {
  id: string;
  clientId: string;
  parentEquipmentId?: string;
  assetTag: string;
  name: string;
  category: string;
  location: string;
  criticality: 'Critique' | 'Élevée' | 'Moyenne' | 'Standard' | 'Faible';
  status: 'Opérationnel' | 'En maintenance' | 'Dégradé' | 'Hors service';
  meterReading: string;
  lastServiceDate: string;
  manufacturer?: string;
  model?: string;
  serialNumber?: string;
  installDate?: string;
  warrantyUntil?: string;
  nextPreventiveDate?: string;
  siteCoords?: { lat: number; lng: number };
}

export interface ClientHistoryEntry {
  id: string;
  clientId: string;
  equipmentTag?: string;
  reference: string;
  date: string;
  category: 'Intervention' | 'Préventif' | 'Contrat' | 'Facturation';
  summary: string;
  actor: string;
  outcome: string;
}

export interface ClientInvoiceItem {
  id: string;
  clientId: string;
  invoiceNumber: string;
  contractRef: string;
  issuedAt: string;
  dueAt: string;
  subtotalXof: number;
  taxXof: number;
  totalXof: number;
  status: 'Payée' | 'Émise' | 'En retard' | 'Partiellement payée';
}
