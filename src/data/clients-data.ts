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
  assetTag: string;
  name: string;
  category: string;
  location: string;
  criticality: 'Critique' | 'Élevée' | 'Moyenne' | 'Faible';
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

export const INITIAL_CLIENTS: EnterpriseClientRecord[] = [
  {
    id: 'cli-1',
    code: 'CLI-2024-001',
    name: 'Brasserie SOBOA',
    industry: 'Agroalimentaire & Froid industriel',
    city: 'Dakar',
    country: 'Sénégal',
    address: 'Route de Bel-Air, Zone Industrielle, Dakar',
    taxId: 'NINEA 004192831 · SN-DKR-2018-B',
    status: 'Actif',
    primaryContact: {
      name: 'Cheikh Mbaye',
      role: 'Directeur Technique Usine',
      email: 'c.mbaye@soboa-industrie.sn',
      phone: '+221 77 642 18 90',
    },
    totalRevenueYtdXof: 98400000,
    openBalanceXof: 4250000,
    slaScorePct: 98.2,
    createdAt: '14 janv. 2024',
    accountNotes:
      'Site prioritaire 24/7 sur la chaîne d’embouteillage et les centrales NH3. Accès soumis au badge HSE zone production.',
  },
  {
    id: 'cli-2',
    code: 'CLI-2024-004',
    name: 'Ciments du Sahel',
    industry: 'Cimenterie & Extraction',
    city: 'Kirene',
    country: 'Sénégal',
    address: 'Km 48 Route de Mbour, Kirene',
    taxId: 'NINEA 005832110 · SN-THS-2019-A',
    status: 'Sous surveillance',
    primaryContact: {
      name: 'Mariama Diop',
      role: 'Responsable Fiabilité & Maintenance',
      email: 'm.diop@cimentsdusahel.sn',
      phone: '+221 77 519 44 12',
    },
    totalRevenueYtdXof: 134400000,
    openBalanceXof: 14800000,
    slaScorePct: 94.1,
    createdAt: '03 mars 2024',
    accountNotes:
      'Contrat SLA 4h en cours de renégociation annuelle. Retard ponctuel sur variateur convoyeur traité en priorité.',
  },
  {
    id: 'cli-3',
    code: 'CLI-2024-009',
    name: 'Port Autonome Abidjan',
    industry: 'Logistique Portuaire',
    city: 'Abidjan',
    country: 'Côte d’Ivoire',
    address: 'Boulevard du Port, Treichville, Abidjan',
    taxId: 'CI-ABJ-2020-B-19204',
    status: 'Actif',
    primaryContact: {
      name: 'Jean-Baptiste Kouamé',
      role: 'Chef Service Énergie & Groupes',
      email: 'jb.kouame@paa-logistique.ci',
      phone: '+225 07 49 82 11 03',
    },
    totalRevenueYtdXof: 177600000,
    openBalanceXof: 0,
    slaScorePct: 97.6,
    createdAt: '19 mai 2024',
    accountNotes:
      'Parc de 54 équipements critiques sous contrat Full Service. Visites préventives trimestrielles planifiées.',
  },
  {
    id: 'cli-4',
    code: 'CLI-2025-002',
    name: 'Compagnie Sucrière CSS',
    industry: 'Industrie Sucrière',
    city: 'Richard-Toll',
    country: 'Sénégal',
    address: 'Domaine Industriel CSS, Richard-Toll',
    taxId: 'NINEA 001948275 · SN-STL-2016-B',
    status: 'Actif',
    primaryContact: {
      name: 'Ousmane Ndiaye',
      role: 'Ingénieur Mécanique Senior',
      email: 'o.ndiaye@css-sucre.sn',
      phone: '+221 78 214 90 33',
    },
    totalRevenueYtdXof: 76800000,
    openBalanceXof: 6400000,
    slaScorePct: 96.8,
    createdAt: '11 févr. 2025',
    accountNotes:
      'Campagne annuelle d’analyse vibratoire en cours avant la période de coupe.',
  },
  {
    id: 'cli-5',
    code: 'CLI-2025-007',
    name: 'DP World Terminal',
    industry: 'Levage & Conteneurs',
    city: 'Dakar',
    country: 'Sénégal',
    address: 'Môle 8, Terminal à Conteneurs, Dakar',
    taxId: 'NINEA 007441029 · SN-DKR-2021-C',
    status: 'Actif',
    primaryContact: {
      name: 'Ibrahima Fall',
      role: 'Fleet & Cranes Manager',
      email: 'i.fall@dpworld-dakar.sn',
      phone: '+221 77 880 31 04',
    },
    totalRevenueYtdXof: 115200000,
    openBalanceXof: 9600000,
    slaScorePct: 95.4,
    createdAt: '22 juin 2025',
    accountNotes:
      'Exigence stricte de réponse sous 4h sur les portiques STS et RTG.',
  },
  {
    id: 'cli-6',
    code: 'CLI-2025-014',
    name: 'AgroAfrique Logistique',
    industry: 'Chaîne du Froid',
    city: 'Diamniadio',
    country: 'Sénégal',
    address: 'Parc Industriel de Diamniadio, Lot 14',
    taxId: 'NINEA 008112940 · SN-DKR-2023-B',
    status: 'Sous surveillance',
    primaryContact: {
      name: 'Awa Diagne',
      role: 'Directrice des Opérations',
      email: 'a.diagne@agroafrique.sn',
      phone: '+221 76 390 15 47',
    },
    totalRevenueYtdXof: 46800000,
    openBalanceXof: 7800000,
    slaScorePct: 91.0,
    createdAt: '09 oct. 2025',
    accountNotes:
      'Contrat à renouveler sous 13 jours ; recommandation de passage vers la formule Préventif.',
  },
];

export const INITIAL_CLIENT_EQUIPMENTS: ClientEquipmentItem[] = [
  {
    id: 'eq-1',
    clientId: 'cli-1',
    assetTag: 'EQ-DKR-0142',
    name: 'Compresseur Sabroe SMC-108',
    category: 'Froid industriel NH3',
    location: 'Salle des machines Nord',
    criticality: 'Critique',
    status: 'En maintenance',
    meterReading: '14 820 h',
    lastServiceDate: '16 déc. 2026',
    manufacturer: 'Johnson Controls / Sabroe',
    model: 'SMC-108S MK4',
    serialNumber: 'SBR-2021-88412',
    installDate: '12 mars 2021',
    warrantyUntil: '12 mars 2027',
    nextPreventiveDate: '15 janv. 2027',
    siteCoords: { lat: 14.7182, lng: -17.4415 },
  },
  {
    id: 'eq-2',
    clientId: 'cli-1',
    assetTag: 'EQ-DKR-0145',
    name: 'Pasteurisateur Krones Flash-12',
    category: 'Ligne embouteillage',
    location: 'Hall Production B',
    criticality: 'Élevée',
    status: 'Opérationnel',
    meterReading: '9 310 h',
    lastServiceDate: '02 déc. 2026',
    manufacturer: 'Krones AG',
    model: 'VarioFlash J-12',
    serialNumber: 'KRN-2022-44109',
    installDate: '08 juin 2022',
    warrantyUntil: '08 juin 2026',
    nextPreventiveDate: '02 févr. 2027',
    siteCoords: { lat: 14.7185, lng: -17.4411 },
  },
  {
    id: 'eq-3',
    clientId: 'cli-1',
    assetTag: 'EQ-DKR-0151',
    name: 'TGBT Principal Schneider Prisma',
    category: 'Distribution électrique',
    location: 'Poste HT/BT 1',
    criticality: 'Critique',
    status: 'Opérationnel',
    meterReading: '22 100 h',
    lastServiceDate: '18 nov. 2026',
    manufacturer: 'Schneider Electric',
    model: 'PrismaSeT P 3200A',
    serialNumber: 'SCH-2020-19204',
    installDate: '14 janv. 2020',
    warrantyUntil: 'Hors garantie · Sous contrat',
    nextPreventiveDate: '17 déc. 2026',
    siteCoords: { lat: 14.7181, lng: -17.4418 },
  },
  {
    id: 'eq-4',
    clientId: 'cli-2',
    assetTag: 'EQ-KIR-0087',
    name: 'Variateur Siemens Sinamics G120',
    category: 'Entraînement & Automatisme',
    location: 'Convoyeur Clinker L2',
    criticality: 'Critique',
    status: 'Dégradé',
    meterReading: '18 450 h',
    lastServiceDate: '16 déc. 2026',
    manufacturer: 'Siemens',
    model: 'SINAMICS G120 PM240-2',
    serialNumber: 'SIE-2021-77102',
    installDate: '20 oct. 2021',
    warrantyUntil: '20 oct. 2026',
    nextPreventiveDate: '30 déc. 2026',
    siteCoords: { lat: 14.6754, lng: -17.0531 },
  },
  {
    id: 'eq-5',
    clientId: 'cli-2',
    assetTag: 'EQ-KIR-0092',
    name: 'Broyeur à boulets Polysius M4',
    category: 'Broyage lourd',
    location: 'Atelier Cru',
    criticality: 'Critique',
    status: 'Opérationnel',
    meterReading: '31 200 h',
    lastServiceDate: '29 nov. 2026',
    manufacturer: 'thyssenkrupp Polysius',
    model: 'Polysius Ball Mill M4',
    serialNumber: 'PLY-2018-09211',
    installDate: '11 avr. 2018',
    warrantyUntil: 'Sous contrat SLA 4h',
    nextPreventiveDate: '28 déc. 2026',
    siteCoords: { lat: 14.6759, lng: -17.0528 },
  },
  {
    id: 'eq-6',
    clientId: 'cli-3',
    assetTag: 'EQ-ABJ-0311',
    name: 'Groupe Caterpillar C27 800kVA',
    category: 'Production énergie',
    location: 'Centrale Secours Quai 4',
    criticality: 'Critique',
    status: 'Opérationnel',
    meterReading: '2 480 h',
    lastServiceDate: '04 déc. 2026',
    manufacturer: 'Caterpillar',
    model: 'CAT C27 ACERT 800kVA',
    serialNumber: 'CAT-2023-31188',
    installDate: '15 mai 2023',
    warrantyUntil: '15 mai 2027',
    nextPreventiveDate: '17 déc. 2026',
    siteCoords: { lat: 5.3097, lng: -4.0127 },
  },
  {
    id: 'eq-7',
    clientId: 'cli-4',
    assetTag: 'EQ-RTO-0019',
    name: 'Broyeur Canne B-03',
    category: 'Extraction sucrière',
    location: 'Moulin Principal',
    criticality: 'Critique',
    status: 'En maintenance',
    meterReading: '11 940 h',
    lastServiceDate: '16 déc. 2026',
    manufacturer: 'Fives Cail',
    model: 'FC-Mill 1250',
    serialNumber: 'FVC-2021-01934',
    installDate: '02 févr. 2021',
    warrantyUntil: 'Sous contrat Préventif',
    nextPreventiveDate: '16 mars 2027',
    siteCoords: { lat: 16.4625, lng: -15.7008 },
  },
  {
    id: 'eq-8',
    clientId: 'cli-5',
    assetTag: 'EQ-DKR-0504',
    name: 'Portique Liebherr STS-04',
    category: 'Levage portuaire',
    location: 'Quai Nord Poste 2',
    criticality: 'Critique',
    status: 'Dégradé',
    meterReading: '16 700 h',
    lastServiceDate: '16 déc. 2026',
    manufacturer: 'Liebherr Container Cranes',
    model: 'STS Super Post-Panamax',
    serialNumber: 'LHB-2022-50411',
    installDate: '19 juil. 2022',
    warrantyUntil: '19 juil. 2027',
    nextPreventiveDate: '22 déc. 2026',
    siteCoords: { lat: 14.6889, lng: -17.4271 },
  },
  {
    id: 'eq-9',
    clientId: 'cli-6',
    assetTag: 'EQ-DMN-0210',
    name: 'Centrale Froid Bitzer CF-02',
    category: 'Froid négatif',
    location: 'Chambre Froide -18°C',
    criticality: 'Élevée',
    status: 'Opérationnel',
    meterReading: '6 120 h',
    lastServiceDate: '15 déc. 2026',
    manufacturer: 'Bitzer',
    model: 'ECOLINE 6GE-34Y Rack',
    serialNumber: 'BTZ-2024-21094',
    installDate: '10 sept. 2024',
    warrantyUntil: '10 sept. 2027',
    nextPreventiveDate: '15 mars 2027',
    siteCoords: { lat: 14.7219, lng: -17.1856 },
  },
];

export const INITIAL_CLIENT_HISTORY: ClientHistoryEntry[] = [
  {
    id: 'hist-1',
    clientId: 'cli-1',
    equipmentTag: 'EQ-DKR-0142',
    reference: 'INT-2026-0412',
    date: '16 déc. 2026 · 13:30',
    category: 'Intervention',
    summary: 'Intervention urgente sur défaut pression haute compresseur Sabroe SMC-108',
    actor: 'Amadou Diallo',
    outcome: 'En cours sur site',
  },
  {
    id: 'hist-2',
    clientId: 'cli-1',
    reference: 'FAC-2026-0891',
    date: '05 déc. 2026 · 09:15',
    category: 'Facturation',
    summary: 'Émission facture mensuelle contrat Full Service décembre 2026',
    actor: 'Service Facturation',
    outcome: 'Émise (4 250 000 XOF)',
  },
  {
    id: 'hist-3',
    clientId: 'cli-1',
    equipmentTag: 'EQ-DKR-0145',
    reference: 'INT-2026-0388',
    date: '02 déc. 2026 · 16:40',
    category: 'Préventif',
    summary: 'Contrôle étanchéité et nettoyage échangeurs Pasteurisateur Krones',
    actor: 'Fatou Ndiaye',
    outcome: 'Clôturée · SLA respecté',
  },
  {
    id: 'hist-4',
    clientId: 'cli-2',
    equipmentTag: 'EQ-KIR-0087',
    reference: 'INT-2026-0415',
    date: '16 déc. 2026 · 10:00',
    category: 'Intervention',
    summary: 'Remplacement variateur Siemens Sinamics G120 sur convoyeur Clinker',
    actor: 'Fatou Ndiaye',
    outcome: 'Dépassement SLA (+45 min)',
  },
  {
    id: 'hist-5',
    clientId: 'cli-2',
    reference: 'CTR-2025-018',
    date: '01 déc. 2026 · 11:00',
    category: 'Contrat',
    summary: 'Notification échéance renouvellement contrat SLA 4h à J-40',
    actor: 'Direction Commerciale',
    outcome: 'Proposition transmise',
  },
  {
    id: 'hist-6',
    clientId: 'cli-3',
    equipmentTag: 'EQ-ABJ-0311',
    reference: 'INT-2026-0418',
    date: '16 déc. 2026 · 08:30',
    category: 'Préventif',
    summary: 'Planification révision 2 500 h groupe Caterpillar C27 800kVA',
    actor: 'Kouassi Yao',
    outcome: 'Planifiée demain 08:00',
  },
  {
    id: 'hist-7',
    clientId: 'cli-4',
    equipmentTag: 'EQ-RTO-0019',
    reference: 'INT-2026-0419',
    date: '16 déc. 2026 · 14:00',
    category: 'Préventif',
    summary: 'Campagne analyse vibratoire paliers broyeur Canne B-03',
    actor: 'Aïssatou Sow',
    outcome: 'En cours sur site',
  },
  {
    id: 'hist-8',
    clientId: 'cli-5',
    equipmentTag: 'EQ-DKR-0504',
    reference: 'INT-2026-0420',
    date: '16 déc. 2026 · 14:45',
    category: 'Intervention',
    summary: 'Signalement fuite vérin principal portique Liebherr STS-04',
    actor: 'DP World Portail',
    outcome: 'Ouverte · À dispatcher',
  },
  {
    id: 'hist-9',
    clientId: 'cli-6',
    equipmentTag: 'EQ-DMN-0210',
    reference: 'INT-2026-0409',
    date: '15 déc. 2026 · 11:30',
    category: 'Préventif',
    summary: 'Étalonnage sondes température chambre froide -18°C',
    actor: 'Moussa Traoré',
    outcome: 'Clôturée · SLA respecté',
  },
];

export const INITIAL_CLIENT_INVOICES: ClientInvoiceItem[] = [
  {
    id: 'inv-1',
    clientId: 'cli-1',
    invoiceNumber: 'FAC-2026-0891',
    contractRef: 'CTR-2026-001',
    issuedAt: '05 déc. 2026',
    dueAt: '04 janv. 2027',
    subtotalXof: 3601695,
    taxXof: 648305,
    totalXof: 4250000,
    status: 'Émise',
  },
  {
    id: 'inv-2',
    clientId: 'cli-1',
    invoiceNumber: 'FAC-2026-0794',
    contractRef: 'CTR-2026-001',
    issuedAt: '05 nov. 2026',
    dueAt: '05 déc. 2026',
    subtotalXof: 7203390,
    taxXof: 1296610,
    totalXof: 8500000,
    status: 'Payée',
  },
  {
    id: 'inv-3',
    clientId: 'cli-2',
    invoiceNumber: 'FAC-2026-0842',
    contractRef: 'CTR-2025-018',
    issuedAt: '12 nov. 2026',
    dueAt: '12 déc. 2026',
    subtotalXof: 9491525,
    taxXof: 1708475,
    totalXof: 11200000,
    status: 'En retard',
  },
  {
    id: 'inv-4',
    clientId: 'cli-2',
    invoiceNumber: 'FAC-2026-0901',
    contractRef: 'CTR-2025-018',
    issuedAt: '10 déc. 2026',
    dueAt: '09 janv. 2027',
    subtotalXof: 3050847,
    taxXof: 549153,
    totalXof: 3600000,
    status: 'Émise',
  },
  {
    id: 'inv-5',
    clientId: 'cli-3',
    invoiceNumber: 'FAC-2026-0877',
    contractRef: 'CTR-2026-007',
    issuedAt: '01 déc. 2026',
    dueAt: '31 déc. 2026',
    subtotalXof: 12542373,
    taxXof: 2257627,
    totalXof: 14800000,
    status: 'Payée',
  },
  {
    id: 'inv-6',
    clientId: 'cli-4',
    invoiceNumber: 'FAC-2026-0885',
    contractRef: 'CTR-2025-024',
    issuedAt: '03 déc. 2026',
    dueAt: '02 janv. 2027',
    subtotalXof: 5423729,
    taxXof: 976271,
    totalXof: 6400000,
    status: 'Émise',
  },
  {
    id: 'inv-7',
    clientId: 'cli-5',
    invoiceNumber: 'FAC-2026-0898',
    contractRef: 'CTR-2026-011',
    issuedAt: '08 déc. 2026',
    dueAt: '07 janv. 2027',
    subtotalXof: 8135593,
    taxXof: 1464407,
    totalXof: 9600000,
    status: 'Émise',
  },
  {
    id: 'inv-8',
    clientId: 'cli-6',
    invoiceNumber: 'FAC-2026-0811',
    contractRef: 'CTR-2025-031',
    issuedAt: '08 nov. 2026',
    dueAt: '08 déc. 2026',
    subtotalXof: 3305085,
    taxXof: 594915,
    totalXof: 3900000,
    status: 'En retard',
  },
  {
    id: 'inv-9',
    clientId: 'cli-6',
    invoiceNumber: 'FAC-2026-0905',
    contractRef: 'CTR-2025-031',
    issuedAt: '08 déc. 2026',
    dueAt: '07 janv. 2027',
    subtotalXof: 3305085,
    taxXof: 594915,
    totalXof: 3900000,
    status: 'Émise',
  },
];
