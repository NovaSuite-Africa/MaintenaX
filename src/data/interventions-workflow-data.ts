import {
  EnterpriseIntervention,
  InterventionPriority,
  InterventionStatus,
  InterventionType,
} from './enterprise-dashboard-data';

export type WorkflowStageId =
  | 'nouvelle'
  | 'assignation'
  | 'deplacement'
  | 'intervention'
  | 'rapport'
  | 'signature'
  | 'facturation';

export interface WorkflowStageMeta {
  id: WorkflowStageId;
  order: number;
  label: string;
  shortLabel: string;
  description: string;
}

export const WORKFLOW_STAGES: readonly WorkflowStageMeta[] = [
  {
    id: 'nouvelle',
    order: 1,
    label: 'Nouvelle intervention',
    shortLabel: 'Nouvelle',
    description: 'Qualification de la demande, équipement et priorité SLA.',
  },
  {
    id: 'assignation',
    order: 2,
    label: 'Assignation',
    shortLabel: 'Assignation',
    description: 'Sélection du technicien qualifié et planification du créneau.',
  },
  {
    id: 'deplacement',
    order: 3,
    label: 'Déplacement',
    shortLabel: 'Déplacement',
    description: 'Trajet technicien en cours vers le site client.',
  },
  {
    id: 'intervention',
    order: 4,
    label: 'Intervention',
    shortLabel: 'Intervention',
    description: 'Exécution technique sur équipement et consommation pièces.',
  },
  {
    id: 'rapport',
    order: 5,
    label: 'Rapport',
    shortLabel: 'Rapport',
    description: 'Rédaction du diagnostic, travaux réalisés et recommandations.',
  },
  {
    id: 'signature',
    order: 6,
    label: 'Signature',
    shortLabel: 'Signature',
    description: 'Validation et signature manuscrite du représentant client.',
  },
  {
    id: 'facturation',
    order: 7,
    label: 'Facturation',
    shortLabel: 'Facturation',
    description: 'Calcul main-d’œuvre, pièces détachées et émission facture.',
  },
];

export interface ConsumedPartLine {
  id: string;
  sku: string;
  name: string;
  quantity: number;
  unitPriceXof: number;
}

export interface StageAuditEvent {
  stage: WorkflowStageId;
  timestamp: string;
  actor: string;
  note: string;
}

export interface InterventionChecklistItem {
  id: string;
  label: string;
  completed: boolean;
  completedAt?: string;
}

export interface WorkflowGpsStamp {
  lat: number;
  lng: number;
  accuracyMeters?: number;
  capturedAt: string;
  source: 'browser_gps' | 'site_geocoded' | 'manual';
}

export interface InterventionAttachment {
  id: string;
  kind: 'photo' | 'video' | 'file' | 'voice';
  name: string;
  mimeType: string;
  sizeLabel: string;
  dataUrl: string;
  capturedAt: string;
  authorName: string;
  durationSec?: number;
  note?: string;
}

export interface WorkflowIntervention extends EnterpriseIntervention {
  stage: WorkflowStageId;
  description: string;
  travelStartedAt?: string;
  arrivedOnSiteAt?: string;
  completedAt?: string;
  laborHours: number;
  hourlyRateXof: number;
  partsUsed: ConsumedPartLine[];
  checklist: InterventionChecklistItem[];
  attachments?: InterventionAttachment[];
  gpsDeparture?: WorkflowGpsStamp;
  gpsArrival?: WorkflowGpsStamp;
  gpsCompletion?: WorkflowGpsStamp;
  diagnosisNotes: string;
  actionsTaken: string;
  recommendations: string;
  equipmentFinalState: 'Opérationnel' | 'Sous surveillance' | 'À l’arrêt';
  clientSignerName: string;
  clientSignerRole: string;
  signatureDataUrl: string | null;
  signatureHash?: string;
  signedAt?: string;
  invoiceNumber?: string;
  invoicedAt?: string;
  auditTrail: StageAuditEvent[];
}

export interface SparePartCatalogItem {
  sku: string;
  name: string;
  unitPriceXof: number;
}

export const SPARE_PARTS_CATALOG: SparePartCatalogItem[] = [
  { sku: 'PRT-NH3-402', name: 'Pressostat HP Danfoss KP5', unitPriceXof: 145000 },
  { sku: 'PRT-ELC-118', name: 'Carte de commande Sinamics PM240', unitPriceXof: 680000 },
  { sku: 'PRT-FIL-089', name: 'Kit filtres huile & gasoil CAT C27', unitPriceXof: 210000 },
  { sku: 'PRT-HYD-310', name: 'Jeu de joints vérin haute pression', unitPriceXof: 320000 },
  { sku: 'PRT-RLM-054', name: 'Roulement palier SKF 22220', unitPriceXof: 195000 },
];

export function stageToDashboardStatus(stage: WorkflowStageId): InterventionStatus {
  switch (stage) {
    case 'nouvelle':
      return 'Ouverte';
    case 'assignation':
      return 'Planifiée';
    case 'deplacement':
    case 'intervention':
    case 'rapport':
    case 'signature':
      return 'En cours';
    case 'facturation':
      return 'Clôturée';
  }
}

export function createDefaultChecklist(): InterventionChecklistItem[] {
  return [
    {
      id: 'chk-loto',
      label: 'Consignation électrique / mécanique (LOTO) & EPI vérifiés',
      completed: false,
    },
    {
      id: 'chk-diag',
      label: 'Relevé des paramètres et diagnostic défaut',
      completed: false,
    },
    {
      id: 'chk-test',
      label: 'Essais fonctionnels en charge & contrôle sécurité',
      completed: false,
    },
    {
      id: 'chk-clean',
      label: 'Nettoyage zone et remise en exploitation client',
      completed: false,
    },
  ];
}

export function createWorkflowDefaults(
  base: EnterpriseIntervention,
  overrides?: Partial<WorkflowIntervention>,
): WorkflowIntervention {
  const defaultStage: WorkflowStageId =
    base.status === 'Ouverte'
      ? 'nouvelle'
      : base.status === 'Planifiée'
        ? 'assignation'
        : base.status === 'Clôturée'
          ? 'facturation'
          : 'intervention';

  return {
    scheduledDate: base.scheduledDate ?? '2026-12-16',
    scheduledHour: base.scheduledHour ?? 14,
    estimatedDurationHours: base.estimatedDurationHours ?? 2,
    ...base,
    stage: defaultStage,
    description: base.title,
    laborHours: 3.5,
    hourlyRateXof: 45000,
    partsUsed: [],
    checklist: createDefaultChecklist(),
    attachments: [],
    diagnosisNotes: '',
    actionsTaken: '',
    recommendations: '',
    equipmentFinalState: 'Opérationnel',
    clientSignerName: '',
    clientSignerRole: '',
    signatureDataUrl: null,
    auditTrail: [
      {
        stage: 'nouvelle',
        timestamp: '16 déc. 2026 · 08:45',
        actor: 'Centre Dispatch',
        note: `Création de l’ordre ${base.reference}`,
      },
    ],
    ...overrides,
  };
}

export const INITIAL_WORKFLOW_INTERVENTIONS: WorkflowIntervention[] = [
  createWorkflowDefaults(
    {
      id: 'int-1',
      reference: 'INT-2026-0412',
      title: 'Défaut pression haute sur compresseur NH3',
      clientName: 'Brasserie SOBOA',
      siteCity: 'Dakar',
      equipmentName: 'Compresseur Sabroe SMC-108',
      assetTag: 'EQ-DKR-0142',
      interventionType: 'Urgence' as InterventionType,
      priority: 'Urgente' as InterventionPriority,
      status: 'En cours',
      technicianId: 'tech-1',
      technicianName: 'Amadou Diallo',
      slaDeadline: 'Aujourd’hui 16:30',
      scheduledSlot: '13:30 – 16:00',
      scheduledDate: '2026-12-16',
      scheduledHour: 14,
      estimatedDurationHours: 2,
      siteCoordinates: {
        lat: 14.7182,
        lng: -17.4415,
        addressLabel: 'Route de Bel-Air, ZI Dakar',
      },
      estimatedRevenueXof: 1850000,
    },
    {
      stage: 'intervention',
      travelStartedAt: '13:10',
      arrivedOnSiteAt: '13:38',
      gpsDeparture: {
        lat: 14.6937,
        lng: -17.4441,
        accuracyMeters: 15,
        capturedAt: '13:10:12',
        source: 'site_geocoded',
      },
      gpsArrival: {
        lat: 14.7182,
        lng: -17.4415,
        accuracyMeters: 9,
        capturedAt: '13:38:04',
        source: 'browser_gps',
      },
      laborHours: 2.5,
      checklist: [
        {
          id: 'chk-loto',
          label: 'Consignation électrique / mécanique (LOTO) & EPI vérifiés',
          completed: true,
          completedAt: '13:42',
        },
        {
          id: 'chk-diag',
          label: 'Relevé des paramètres et diagnostic défaut',
          completed: true,
          completedAt: '14:05',
        },
        {
          id: 'chk-test',
          label: 'Essais fonctionnels en charge & contrôle sécurité',
          completed: false,
        },
        {
          id: 'chk-clean',
          label: 'Nettoyage zone et remise en exploitation client',
          completed: false,
        },
      ],
      partsUsed: [
        {
          id: 'pl-1',
          sku: 'PRT-NH3-402',
          name: 'Pressostat HP Danfoss KP5',
          quantity: 1,
          unitPriceXof: 145000,
        },
      ],
      diagnosisNotes:
        'Dérive du pressostat haute pression et encrassement partiel du condenseur évaporatif.',
      auditTrail: [
        {
          stage: 'nouvelle',
          timestamp: '16 déc. 2026 · 12:20',
          actor: 'Cheikh Mbaye (SOBOA)',
          note: 'Déclaration panne compresseur NH3',
        },
        {
          stage: 'assignation',
          timestamp: '16 déc. 2026 · 12:35',
          actor: 'Dispatch Dakar',
          note: 'Assigné à Amadou Diallo (14:00)',
        },
        {
          stage: 'deplacement',
          timestamp: '16 déc. 2026 · 13:10',
          actor: 'Amadou Diallo',
          note: 'Départ atelier vers Zone Industrielle Bel-Air · GPS validé',
        },
        {
          stage: 'intervention',
          timestamp: '16 déc. 2026 · 13:38',
          actor: 'Amadou Diallo',
          note: 'Arrivée sur site (14.7182° N, 17.4415° W) et consignation LOTO',
        },
      ],
    },
  ),
  createWorkflowDefaults(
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
      scheduledDate: '2026-12-16',
      scheduledHour: 10,
      estimatedDurationHours: 3,
      siteCoordinates: {
        lat: 14.6754,
        lng: -17.0531,
        addressLabel: 'Km 48 Route de Mbour, Kirene',
      },
      estimatedRevenueXof: 2420000,
    },
    {
      stage: 'rapport',
      travelStartedAt: '09:15',
      arrivedOnSiteAt: '10:12',
      gpsArrival: {
        lat: 14.6754,
        lng: -17.0531,
        accuracyMeters: 14,
        capturedAt: '10:12:40',
        source: 'site_geocoded',
      },
      laborHours: 4.0,
      checklist: createDefaultChecklist().map((c) => ({
        ...c,
        completed: true,
        completedAt: '13:40',
      })),
      partsUsed: [
        {
          id: 'pl-2',
          sku: 'PRT-ELC-118',
          name: 'Carte de commande Sinamics PM240',
          quantity: 1,
          unitPriceXof: 680000,
        },
      ],
      diagnosisNotes:
        'Surtension transitoire ayant endommagé l’étage de puissance PM240.',
      actionsTaken:
        'Remplacement du module de commande, rechargement des paramètres variateur et essais en charge.',
      recommendations: 'Installer un parafoudre Type 2 en tête d’armoire.',
    },
  ),
  createWorkflowDefaults(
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
      scheduledSlot: 'Demain 08:00',
      scheduledDate: '2026-12-17',
      scheduledHour: 8,
      estimatedDurationHours: 4,
      siteCoordinates: {
        lat: 5.3097,
        lng: -4.0127,
        addressLabel: 'Boulevard du Port, Treichville, Abidjan',
      },
      estimatedRevenueXof: 1640000,
    },
    {
      stage: 'deplacement',
      travelStartedAt: '08:05',
    },
  ),
  createWorkflowDefaults(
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
      scheduledDate: '2026-12-16',
      scheduledHour: 14,
      estimatedDurationHours: 3,
      siteCoordinates: {
        lat: 16.4625,
        lng: -15.7008,
        addressLabel: 'Domaine Industriel CSS, Richard-Toll',
      },
      estimatedRevenueXof: 980000,
    },
    {
      stage: 'signature',
      travelStartedAt: '12:50',
      arrivedOnSiteAt: '13:45',
      laborHours: 3.0,
      checklist: createDefaultChecklist().map((c) => ({
        ...c,
        completed: true,
        completedAt: '16:15',
      })),
      diagnosisNotes: 'Spectre vibratoire nominal sur palier côté accouplement.',
      actionsTaken:
        'Relevés tri-axiaux 10-1000 Hz et contrôle alignement laser.',
      recommendations: 'Prochain contrôle vibratoire dans 90 jours.',
      clientSignerName: 'Ousmane Ndiaye',
      clientSignerRole: 'Ingénieur Mécanique Senior',
    },
  ),
  createWorkflowDefaults(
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
      scheduledDate: '2026-12-16',
      scheduledHour: 16,
      estimatedDurationHours: 2,
      siteCoordinates: {
        lat: 14.6889,
        lng: -17.4271,
        addressLabel: 'Môle 8, Terminal à Conteneurs, Dakar',
      },
      estimatedRevenueXof: 3150000,
    },
    { stage: 'nouvelle' },
  ),
  createWorkflowDefaults(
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
      scheduledSlot: '08:00 – 10:30',
      scheduledDate: '2026-12-16',
      scheduledHour: 8,
      estimatedDurationHours: 2,
      siteCoordinates: {
        lat: 14.7219,
        lng: -17.1856,
        addressLabel: 'Parc Industriel Diamniadio, Lot 14',
      },
      estimatedRevenueXof: 740000,
    },
    {
      stage: 'facturation',
      laborHours: 2.5,
      completedAt: '11:25',
      checklist: createDefaultChecklist().map((c) => ({
        ...c,
        completed: true,
        completedAt: '11:10',
      })),
      diagnosisNotes: 'Écart de lecture +0,8 °C sur sonde évaporateur N°2.',
      actionsTaken: 'Étalonnage 2 points et génération certificat métrologie.',
      clientSignerName: 'Awa Diagne',
      clientSignerRole: 'Directrice des Opérations',
      signatureHash: 'SIG-MX-409-88B2',
      signedAt: '15 déc. 2026 · 11:25',
      invoiceNumber: 'FAC-2026-0912',
      invoicedAt: '15 déc. 2026',
    },
  ),
  createWorkflowDefaults(
    {
      id: 'int-7',
      reference: 'INT-2026-0421',
      title: 'Inspection préventive TGBT Principal & thermographie IR',
      clientName: 'Brasserie SOBOA',
      siteCity: 'Dakar',
      equipmentName: 'TGBT Principal Schneider Prisma',
      assetTag: 'EQ-DKR-0151',
      interventionType: 'Préventive',
      priority: 'Normale',
      status: 'Ouverte',
      technicianId: null,
      technicianName: 'Non affecté',
      slaDeadline: 'Demain 17:00',
      scheduledSlot: 'À dispatcher',
      scheduledDate: '2026-12-17',
      scheduledHour: 10,
      estimatedDurationHours: 2,
      siteCoordinates: {
        lat: 14.7182,
        lng: -17.4415,
        addressLabel: 'Poste HT/BT 1, Route de Bel-Air, Dakar',
      },
      estimatedRevenueXof: 890000,
    },
    { stage: 'nouvelle' },
  ),
];

