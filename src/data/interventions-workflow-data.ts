import {
  EnterpriseIntervention,
  InterventionStatus,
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

  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const nowStr = now.toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return {
    scheduledDate: base.scheduledDate ?? todayIso,
    scheduledHour: base.scheduledHour ?? 14,
    estimatedDurationHours: base.estimatedDurationHours ?? 2,
    ...base,
    stage: defaultStage,
    description: base.title,
    laborHours: 2,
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
        timestamp: nowStr,
        actor: 'Centre Dispatch',
        note: `Création de l’ordre ${base.reference}`,
      },
    ],
    ...overrides,
  };
}
