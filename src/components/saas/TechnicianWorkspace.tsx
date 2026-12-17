import {
  CalendarDays,
  Camera,
  CameraOff,
  CheckCircle2,
  ClipboardList,
  CloudOff,
  Compass,
  Download,
  ExternalLink,
  Gauge,
  MapPin,
  Navigation,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Trash2,
  Wifi,
  Wrench,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useCurrency } from '../../core/CurrencyContext';
import {
  buildGoogleMapsDirectionsUrl,
  calculateDistanceKm,
  captureCurrentGpsPosition,
  estimateTravelMinutes,
  formatCoords,
  resolveSiteCoordinates,
} from '../../core/gps';
import { useI18n } from '../../core/i18n/I18nContext';
import { addNotificationRecord } from '../../core/notifications';
import {
  enqueueOfflineAction,
  flushOfflineQueue,
  getSimulatedOfflineMode,
  loadOfflineQueue,
  OFFLINE_SYNC_EVENT,
  setSimulatedOfflineMode,
  type OfflineQueuedAction,
} from '../../core/offline-sync';
import {
  ScopedEquipment,
  ScopedIntervention,
  ScopedInventoryItem,
  TenantCompanyRecord,
} from '../../core/saas-store';
import type { WorkflowIntervention } from '../../data/interventions-workflow-data';
import type { AuthContextUser } from '../../modules/auth/types';
import {
  buildBrandedInterventionReportHtml,
  downloadPdfFromBrandedHtml,
  printHtmlAsPdf,
} from '../../utils/document-generator';
import { MediaAttachmentsPanel } from '../interventions/MediaAttachmentsPanel';
import { SignaturePad } from '../interventions/SignaturePad';
import { OperationsMapPanel } from '../operations/OperationsMapPanel';
import { WorkspaceNavItem, WorkspaceShell } from './WorkspaceShell';

interface TechnicianWorkspaceProps {
  currentPath: string;
  user: AuthContextUser;
  technicianId: string | null;
  company: TenantCompanyRecord;
  interventions: ScopedIntervention[];
  equipments: ScopedEquipment[];
  inventory?: ScopedInventoryItem[];
  onNavigate: (path: string) => void;
  onSignOut: () => void;
  onUpdateWorkflowIntervention: (
    id: string,
    updater: (prev: WorkflowIntervention) => WorkflowIntervention,
  ) => void;
  onUpdateEquipmentMeter: (equipmentId: string, newMeter: string) => void;
  onConsumeInventoryPart?: (sku: string, qty: number) => void;
}

export function TechnicianWorkspace({
  currentPath,
  user,
  technicianId,
  company,
  interventions,
  equipments,
  inventory = [],
  onNavigate,
  onSignOut,
  onUpdateWorkflowIntervention,
  onUpdateEquipmentMeter,
  onConsumeInventoryPart,
}: TechnicianWorkspaceProps) {
  const { t, lang, translateValue } = useI18n();
  const { formatMoney } = useCurrency();

  const base = `/app/${company.slug}/tech`;
  const navItems: WorkspaceNavItem[] = [
    {
      id: 'missions',
      label: t('tech.nav.missions'),
      path: base,
      icon: ClipboardList,
    },
    {
      id: 'schedule',
      label: t('tech.nav.schedule'),
      path: `${base}/schedule`,
      icon: CalendarDays,
    },
    {
      id: 'execution',
      label: t('tech.nav.execution'),
      path: `${base}/execution`,
      icon: Wrench,
    },
    {
      id: 'gps',
      label: t('tech.nav.gps'),
      path: `${base}/gps`,
      icon: Compass,
    },
    {
      id: 'meters',
      label: t('tech.nav.meters'),
      path: `${base}/meters`,
      icon: Gauge,
    },
    {
      id: 'scanner',
      label: t('tech.nav.scanner'),
      path: `${base}/scanner`,
      icon: QrCode,
    },
  ];

  const activeNavId = currentPath.includes('/schedule')
    ? 'schedule'
    : currentPath.includes('/execution')
      ? 'execution'
      : currentPath.includes('/gps')
        ? 'gps'
        : currentPath.includes('/meters')
          ? 'meters'
          : currentPath.includes('/scanner')
            ? 'scanner'
            : 'missions';

  // Strict scope: only interventions assigned to this technician inside this company
  const myMissions = interventions.filter(
    (item) =>
      item.technicianId === technicianId ||
      item.technicianName.toLowerCase() === user.fullName.toLowerCase(),
  );

  const [selectedMissionId, setSelectedMissionId] = useState<string>(
    myMissions[0]?.id ?? '',
  );
  const [selectedSku, setSelectedSku] = useState<string>(
    inventory[0]?.sku ?? '__custom__',
  );
  const [customPartName, setCustomPartName] = useState('');
  const [meterDrafts, setMeterDrafts] = useState<Record<string, string>>({});

  // Offline Architecture State
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [simOffline, setSimOffline] = useState<boolean>(() =>
    getSimulatedOfflineMode(),
  );
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedAction[]>(() =>
    loadOfflineQueue(company.id),
  );
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const effectiveOnline = browserOnline && !simOffline;

  useEffect(() => {
    const syncQueue = () => {
      setOfflineQueue(loadOfflineQueue(company.id));
      setSimOffline(getSimulatedOfflineMode());
    };
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener(OFFLINE_SYNC_EVENT, syncQueue);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener(OFFLINE_SYNC_EVENT, syncQueue);
    };
  }, [company.id]);

  const recordFieldOfflineIfNeeded = (
    actionType: OfflineQueuedAction['actionType'],
    targetRef: string,
    summary: string,
  ) => {
    if (effectiveOnline) return;
    enqueueOfflineAction({
      companyId: company.id,
      actorName: user.fullName,
      actionType,
      targetRef,
      summary,
    });
  };

  const handleManualSync = () => {
    if (!effectiveOnline) {
      setSimulatedOfflineMode(false);
    }
    const flushed = flushOfflineQueue(company.id);
    if (flushed.length > 0) {
      addNotificationRecord({
        companyId: company.id,
        channel: 'in_app',
        recipientRole: 'technical_manager',
        recipientLabel: user.fullName,
        title: `${t('tech.syncSuccessTitle')} (${flushed.length})`,
        message: flushed.map((f) => `${f.targetRef}: ${f.summary}`).join(' · '),
        deliveryStatus: 'sent',
      });
      setSyncNotice(`${flushed.length} ${t('tech.syncCompleted')}`);
    } else {
      setSyncNotice(t('tech.syncUpToDate'));
    }
  };

  // QR / Barcode scanner state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanCodeInput, setScanCodeInput] = useState('');
  const [matchedEquipmentId, setMatchedEquipmentId] = useState<string | null>(
    null,
  );
  const [scanNotFound, setScanNotFound] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (activeNavId !== 'scanner') {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [activeNavId]);

  const startCamera = async () => {
    setCameraError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Caméra indisponible dans ce navigateur.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setCameraError(
        'Accès caméra refusé ou indisponible. Utilisez la saisie manuelle ou le scan simulé.',
      );
      setCameraActive(false);
    }
  };

  const lookupEquipmentByCode = (rawCode: string) => {
    const clean = rawCode.trim().toLowerCase();
    if (!clean) return;
    const found = equipments.find(
      (eq) =>
        eq.assetTag.toLowerCase() === clean ||
        eq.id.toLowerCase() === clean ||
        eq.assetTag.toLowerCase().includes(clean) ||
        eq.name.toLowerCase().includes(clean),
    );
    if (found) {
      setMatchedEquipmentId(found.id);
      setScanNotFound(false);
      setScanCodeInput(found.assetTag);
    } else {
      setMatchedEquipmentId(null);
      setScanNotFound(true);
    }
  };

  const handleScanLookupSubmit = (e: FormEvent) => {
    e.preventDefault();
    lookupEquipmentByCode(scanCodeInput);
  };

  const activeMission =
    myMissions.find((m) => m.id === selectedMissionId) ?? myMissions[0] ?? null;

  const matchedEquipment = matchedEquipmentId
    ? equipments.find((e) => e.id === matchedEquipmentId) ?? null
    : null;

  const linkedMissionsForMatched = matchedEquipment
    ? myMissions.filter(
        (m) =>
          m.assetTag.toLowerCase() === matchedEquipment.assetTag.toLowerCase(),
      )
    : [];

  const openMission = (id: string) => {
    setSelectedMissionId(id);
    onNavigate(`${base}/execution`);
  };

  const handleAddPart = () => {
    if (!activeMission) return;
    if (selectedSku === '__custom__' || inventory.length === 0) {
      const cleanName = customPartName.trim();
      if (!cleanName) return;
      onUpdateWorkflowIntervention(activeMission.id, (prev) => ({
        ...prev,
        partsUsed: [
          ...prev.partsUsed,
          {
            id: `part-${Date.now()}`,
            sku: `CUS-${Date.now().toString().slice(-4)}`,
            name: cleanName,
            quantity: 1,
            unitPriceXof: 0,
          },
        ],
      }));
      setCustomPartName('');
      return;
    }

    const part = inventory.find((p) => p.sku === selectedSku);
    if (!part) return;
    onUpdateWorkflowIntervention(activeMission.id, (prev) => ({
      ...prev,
      partsUsed: [
        ...prev.partsUsed,
        {
          id: `part-${Date.now()}`,
          sku: part.sku,
          name: part.name,
          quantity: 1,
          unitPriceXof: part.unitCostXof,
        },
      ],
    }));
    onConsumeInventoryPart?.(part.sku, 1);
  };

  const handleRemovePart = (lineId: string) => {
    if (!activeMission) return;
    onUpdateWorkflowIntervention(activeMission.id, (prev) => ({
      ...prev,
      partsUsed: prev.partsUsed.filter((p) => p.id !== lineId),
    }));
  };

  const handleTechGpsStage = async (
    nextStage: 'deplacement' | 'intervention' | 'rapport',
  ) => {
    if (!activeMission) return;
    const gpsStamp = await captureCurrentGpsPosition(activeMission.siteCity);
    const nowTime = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });

    recordFieldOfflineIfNeeded(
      'stage_change',
      activeMission.reference,
      `${nextStage} · GPS ${gpsStamp.lat.toFixed(4)}, ${gpsStamp.lng.toFixed(4)}`,
    );

    onUpdateWorkflowIntervention(activeMission.id, (prev) => ({
      ...prev,
      stage: nextStage,
      status: nextStage === 'deplacement' ? 'Planifiée' : 'En cours',
      travelStartedAt:
        nextStage === 'deplacement' ? nowTime : prev.travelStartedAt,
      arrivedOnSiteAt:
        nextStage === 'intervention' ? nowTime : prev.arrivedOnSiteAt,
      gpsDeparture:
        nextStage === 'deplacement' ? gpsStamp : prev.gpsDeparture,
      gpsArrival: nextStage === 'intervention' ? gpsStamp : prev.gpsArrival,
      auditTrail: [
        ...prev.auditTrail,
        {
          stage: nextStage,
          timestamp: `Aujourd’hui · ${nowTime}`,
          actor: user.fullName,
          note: `${nextStage === 'deplacement' ? 'En route' : nextStage === 'intervention' ? 'Check-in GPS sur site' : 'Rapport terrain prêt'} (${gpsStamp.lat.toFixed(4)}, ${gpsStamp.lng.toFixed(4)})`,
        },
      ],
    }));
  };

  const handleToggleChecklist = (itemId: string) => {
    if (!activeMission) return;
    const nowTime = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    onUpdateWorkflowIntervention(activeMission.id, (prev) => ({
      ...prev,
      checklist: prev.checklist.map((item) =>
        item.id === itemId
          ? {
              ...item,
              completed: !item.completed,
              completedAt: !item.completed ? nowTime : undefined,
            }
          : item,
      ),
    }));
  };

  const handleTechFinishAndSign = async () => {
    if (!activeMission) return;
    const gpsStamp = await captureCurrentGpsPosition(activeMission.siteCity);
    const nowTime = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const sigHash =
      activeMission.signatureHash ??
      `MX-${activeMission.reference.replace(/[^A-Z0-9]/gi, '').slice(-4)}-${Date.now().toString(36).toUpperCase().slice(-5)}`;
    const todayStr = new Date().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    onUpdateWorkflowIntervention(activeMission.id, (prev) => ({
      ...prev,
      stage: 'facturation',
      status: 'Clôturée',
      completedAt: `${todayStr} · ${nowTime}`,
      signedAt: prev.signedAt || nowTime,
      signatureHash: sigHash,
      gpsCompletion: gpsStamp,
      auditTrail: [
        ...prev.auditTrail,
        {
          stage: 'signature',
          timestamp: `${todayStr} · ${nowTime}`,
          actor: prev.clientSignerName || user.fullName,
          note: `Clôture terrain & signature (${sigHash})`,
        },
      ],
    }));
  };

  const handleMissionPdf = (
    mission: ScopedIntervention,
    mode: 'preview' | 'download',
  ) => {
    const html = buildBrandedInterventionReportHtml(
      mission as WorkflowIntervention,
      company,
      lang,
      {
        reportHeading: t('wf.pdfReportTitle'),
        clientLabel: t('docs.client'),
        technicianLabel: t('common.technician'),
        equipmentLabel: t('common.equipment'),
        diagnosisLabel: t('wf.diagnosisReq'),
        actionsLabel: t('wf.actionsReq'),
        recommendationsLabel: t('wf.recommendations'),
        checklistLabel: t('wf.checklistTitle'),
        partsLabel: t('wf.spareParts'),
        laborLabel: t('wf.laborLine'),
        totalLabel: t('wf.colAmount'),
        signatureLabel: t('wf.s6Label'),
        pendingSignatureLabel: t('wf.pendingSignature'),
      },
    );
    const filename = `rapport-${mission.reference.toLowerCase()}`;
    if (mode === 'preview') {
      printHtmlAsPdf(html, {
        title: `${t('wf.pdfReportTitle')} · ${mission.reference}`,
        filename,
        company,
      });
    } else {
      downloadPdfFromBrandedHtml(`${filename}.pdf`, html, company);
    }
  };

  const stageLabel = (stage: WorkflowIntervention['stage']) => {
    const map: Record<WorkflowIntervention['stage'], string> = {
      nouvelle: t('wf.s1Short'),
      assignation: t('wf.s2Short'),
      deplacement: t('wf.s3Short'),
      intervention: t('wf.s4Short'),
      rapport: t('wf.s5Short'),
      signature: t('wf.s6Short'),
      facturation: t('wf.s7Short'),
    };
    return map[stage] ?? stage;
  };

  return (
    <WorkspaceShell
      workspaceTitle={`${t('tech.title')} · ${user.fullName}`}
      workspaceSubtitle={`${t('tech.subtitle')} (${base})`}
      navItems={navItems}
      activeNavId={activeNavId}
      currentPath={currentPath}
      user={user}
      company={company}
      onNavigate={onNavigate}
      onSignOut={onSignOut}
      topRightAction={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !simOffline;
              setSimulatedOfflineMode(next);
              setSimOffline(next);
            }}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              effectiveOnline
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
            }`}
          >
            {effectiveOnline ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <CloudOff className="h-3.5 w-3.5" />
            )}
            <span>
              {effectiveOnline ? t('tech.onlineMode') : t('tech.offlineMode')}
            </span>
          </button>
          {offlineQueue.length > 0 && (
            <button
              type="button"
              onClick={handleManualSync}
              className="inline-flex items-center gap-1 rounded-md bg-[#FF6B00] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#D95200] whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>
                {t('tech.syncBtn')} ({offlineQueue.length})
              </span>
            </button>
          )}
        </div>
      }
    >
      {(!effectiveOnline || offlineQueue.length > 0 || syncNotice) && (
        <div
          className={`rounded-lg border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
            effectiveOnline
              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
              : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
          }`}
        >
          <div className="flex items-center gap-2">
            {effectiveOnline ? (
              <Wifi className="h-4 w-4 shrink-0" />
            ) : (
              <CloudOff className="h-4 w-4 shrink-0" />
            )}
            <span>
              {!effectiveOnline
                ? `${t('tech.offlineBanner')} (${offlineQueue.length} ${t('tech.queuedItems')})`
                : syncNotice || `${offlineQueue.length} ${t('tech.queuedItems')}`}
            </span>
          </div>
          {offlineQueue.length > 0 && (
            <button
              type="button"
              onClick={handleManualSync}
              className="inline-flex items-center gap-1.5 rounded bg-[#0B1F3A] px-3 py-1 text-xs font-medium text-white"
            >
              <RefreshCw className="h-3 w-3" />
              <span>{t('tech.syncNow')}</span>
            </button>
          )}
        </div>
      )}

      {activeNavId === 'missions' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
              <div className="text-xs text-[#64748B]">
                {t('tech.assignedCount')}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
                {myMissions.length}
              </div>
              <div className="mt-1 text-xs text-[#64748B]">
                {t('tech.strictScope')}
              </div>
            </div>
            <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
              <div className="text-xs text-[#64748B]">
                {t('tech.toExecute')}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#D95200] tabular-nums">
                {
                  myMissions.filter(
                    (m) =>
                      m.stage !== 'facturation' && m.status !== 'Clôturée',
                  ).length
                }
              </div>
              <div className="mt-1 text-xs text-[#64748B]">
                {t('tech.onSiteOrTransit')}
              </div>
            </div>
            <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
              <div className="text-xs text-[#64748B]">
                {t('tech.signatures')}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#0F766E] tabular-nums">
                {myMissions.filter((m) => Boolean(m.signatureDataUrl)).length}
              </div>
              <div className="mt-1 text-xs text-[#64748B]">
                {t('tech.validatedWorkOrders')}
              </div>
            </div>
          </div>

          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#DDE3EA] px-5 py-4">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                {t('tech.roadmapTitle')}
              </h2>
            </div>
            <div className="divide-y divide-[#E2E8F0]">
              {myMissions.length === 0 ? (
                <div className="p-6 text-sm text-[#64748B]">
                  {t('tech.noMissions')}
                </div>
              ) : (
                myMissions.map((mission) => (
                  <div
                    key={mission.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:bg-[#F8FAFC]"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#D95200]">
                          {mission.reference}
                        </span>
                        <span className="text-[#94A3B8]">·</span>
                        <span className="font-medium text-[#0F172A]">
                          {mission.clientName} ({mission.siteCity})
                        </span>
                        <span className="text-[#94A3B8]">·</span>
                        <span className="text-[#0B1F3A] font-medium">
                          {t('common.stage')} : {stageLabel(mission.stage)}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#0F172A]">
                        {mission.title}
                      </div>
                      <div className="text-xs text-[#64748B]">
                        {t('tech.assetLabel')} {mission.equipmentName} (
                        {mission.assetTag}) · {t('common.slaDeadline')} :{' '}
                        {mission.slaDeadline}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <a
                        href={buildGoogleMapsDirectionsUrl(
                          mission.siteCoordinates ??
                            resolveSiteCoordinates(mission.siteCity),
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#0B1F3A] hover:border-[#FF6B00] hover:text-[#D95200] whitespace-nowrap"
                      >
                        <Navigation className="h-3.5 w-3.5 text-[#FF6B00]" />
                        <span>{t('map.openGoogleMaps')}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => openMission(mission.id)}
                        className="rounded-md bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#16345E] shrink-0 whitespace-nowrap"
                      >
                        {t('tech.openFieldCard')}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {activeNavId === 'schedule' && (
        <div className="space-y-6">
          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                {t('tech.scheduleTitle')}
              </h2>
              <p className="text-xs text-[#64748B]">{t('tech.scheduleSub')}</p>
            </div>
            <div className="font-mono text-xs text-[#0F766E]">
              {myMissions.length} {t('tech.assignedCount')}
            </div>
          </section>

          {(['2026-12-16', '2026-12-17', '2026-12-18'] as const).map(
            (dayKey) => {
              const dayMissions = myMissions
                .filter((m) => (m.scheduledDate ?? '2026-12-16') === dayKey)
                .sort((a, b) => (a.scheduledHour ?? 14) - (b.scheduledHour ?? 14));
              const techBaseCoords = resolveSiteCoordinates(company.city);

              return (
                <section
                  key={dayKey}
                  className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden"
                >
                  <div className="border-b border-[#DDE3EA] bg-[#F8FAFC] px-5 py-3 flex items-center justify-between">
                    <div className="font-mono text-xs font-semibold text-[#0B1F3A]">
                      {dayKey}
                    </div>
                    <div className="font-mono text-xs text-[#64748B]">
                      {dayMissions.length}
                    </div>
                  </div>
                  {dayMissions.length === 0 ? (
                    <div className="p-5 text-xs text-[#64748B]">
                      {t('tech.noMissionsDay')}
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0]">
                      {dayMissions.map((m) => {
                        const siteCoords =
                          m.siteCoordinates ?? resolveSiteCoordinates(m.siteCity);
                        const distKm = calculateDistanceKm(
                          techBaseCoords,
                          siteCoords,
                        );
                        const etaMin = estimateTravelMinutes(distKm);
                        return (
                          <div
                            key={m.id}
                            className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-[#F8FAFC]"
                          >
                            <div className="flex items-start gap-4">
                              <div className="rounded-md border border-[#DDE3EA] bg-[#F8FAFC] px-3 py-2 text-center shrink-0">
                                <div className="font-mono text-sm font-bold text-[#0B1F3A] tabular-nums">
                                  {String(m.scheduledHour ?? 14).padStart(2, '0')}
                                  :00
                                </div>
                                <div className="font-mono text-[10px] text-[#64748B]">
                                  {m.estimatedDurationHours ?? 2}h
                                </div>
                              </div>
                              <div className="space-y-1 text-xs">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono font-semibold text-[#D95200]">
                                    {m.reference}
                                  </span>
                                  <span className="text-[#94A3B8]">·</span>
                                  <span className="font-medium text-[#0F172A]">
                                    {m.clientName} ({m.siteCity})
                                  </span>
                                  <span className="text-[#94A3B8]">·</span>
                                  <span className="text-[#0F766E] font-mono">
                                    {distKm} km · ~{etaMin} min
                                  </span>
                                </div>
                                <div className="text-sm font-semibold text-[#0F172A]">
                                  {m.title}
                                </div>
                                <div className="text-[#64748B] font-mono text-[11px]">
                                  {m.equipmentName} ({m.assetTag}) ·{' '}
                                  {formatCoords(siteCoords)}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <a
                                href={buildGoogleMapsDirectionsUrl(
                                  siteCoords,
                                  techBaseCoords,
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#0B1F3A] hover:border-[#FF6B00] hover:text-[#D95200]"
                              >
                                <Navigation className="h-3.5 w-3.5 text-[#FF6B00]" />
                                <span>Google Maps</span>
                              </a>
                              <button
                                type="button"
                                onClick={() => openMission(m.id)}
                                className="rounded-md bg-[#0B1F3A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#16345E]"
                              >
                                {t('tech.openFieldCard')}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            },
          )}
        </div>
      )}

      {activeNavId === 'execution' && activeMission && (
        <div className="space-y-6">
          <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#D95200]">
                <span>
                  {activeMission.reference} · {activeMission.clientName}
                </span>
                <span className="text-[#94A3B8]">·</span>
                <span className="inline-flex items-center gap-1 text-[#0F766E]">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>
                    {formatCoords(
                      activeMission.gpsArrival ??
                        activeMission.gpsDeparture ??
                        activeMission.siteCoordinates ??
                        resolveSiteCoordinates(activeMission.siteCity),
                    )}
                  </span>
                </span>
              </div>
              <h2 className="font-display text-lg font-bold text-[#0F172A] mt-0.5">
                {activeMission.title}
              </h2>
              <p className="text-xs text-[#64748B]">
                {activeMission.equipmentName} ({activeMission.assetTag}) ·{' '}
                {t('tech.slotLabel')} {activeMission.scheduledSlot}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={buildGoogleMapsDirectionsUrl(
                  activeMission.siteCoordinates ??
                    resolveSiteCoordinates(activeMission.siteCity),
                  activeMission.gpsDeparture,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#D95200] hover:border-[#FF6B00]"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>Google Maps</span>
              </a>
              <button
                type="button"
                onClick={() => handleMissionPdf(activeMission, 'preview')}
                className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] hover:border-[#FF6B00]"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>{t('wf.previewPdfBtn')}</span>
              </button>
              <button
                type="button"
                onClick={() => handleMissionPdf(activeMission, 'download')}
                className="inline-flex items-center gap-1 rounded-md bg-[#0B1F3A] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#16345E]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>PDF</span>
              </button>
              <select
                aria-label={t('tech.selectMissionAria')}
                value={activeMission.id}
                onChange={(e) => setSelectedMissionId(e.target.value)}
                className="rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium focus:border-[#FF6B00] focus:outline-none"
              >
                {myMissions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.reference} — {m.clientName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-5">
              <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                    {t('tech.stepProgress')}
                  </h3>
                  <span className="font-mono text-[11px] text-[#0F766E]">
                    {stageLabel(activeMission.stage)}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => handleTechGpsStage('deplacement')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2.5 text-xs font-medium ${
                      activeMission.stage === 'deplacement'
                        ? 'border-[#FF6B00] bg-[#FFF7ED] text-[#D95200]'
                        : 'border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>{t('tech.btnTransit')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTechGpsStage('intervention')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2.5 text-xs font-medium ${
                      activeMission.stage === 'intervention'
                        ? 'border-[#FF6B00] bg-[#FFF7ED] text-[#D95200]'
                        : 'border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    <span>{t('tech.btnInProgress')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTechGpsStage('rapport')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2.5 text-xs font-medium ${
                      activeMission.stage === 'rapport'
                        ? 'border-[#FF6B00] bg-[#FFF7ED] text-[#D95200]'
                        : 'border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{t('tech.btnReport')}</span>
                  </button>
                </div>

                {/* Safety Checklist */}
                {activeMission.checklist.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#334155]">
                        {t('wf.checklistTitle')}
                      </span>
                      <span className="font-mono text-[11px] text-[#0F766E]">
                        {activeMission.checklist.filter((c) => c.completed).length}
                        /{activeMission.checklist.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activeMission.checklist.map((chk) => (
                        <label
                          key={chk.id}
                          className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs cursor-pointer ${
                            chk.completed
                              ? 'border-[#BBF7D0] bg-[#F0FDF4]/60 text-[#166534]'
                              : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={chk.completed}
                              onChange={() => handleToggleChecklist(chk.id)}
                              className="h-3.5 w-3.5 accent-[#0F766E]"
                            />
                            <span className="truncate">{chk.label}</span>
                          </span>
                          {chk.completedAt && (
                            <span className="font-mono text-[10px] shrink-0">
                              {chk.completedAt}
                            </span>
                          )}
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      {t('wf.durationHours')}
                    </label>
                    <input
                      type="number"
                      min={0.5}
                      step={0.5}
                      value={activeMission.laborHours}
                      onChange={(e) =>
                        onUpdateWorkflowIntervention(activeMission.id, (prev) => ({
                          ...prev,
                          laborHours: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      {t('wf.finalEquipState')}
                    </label>
                    <select
                      value={activeMission.equipmentFinalState}
                      onChange={(e) =>
                        onUpdateWorkflowIntervention(activeMission.id, (prev) => ({
                          ...prev,
                          equipmentFinalState: e.target
                            .value as WorkflowIntervention['equipmentFinalState'],
                        }))
                      }
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
                    >
                      <option value="Opérationnel">
                        {t('common.operational')}
                      </option>
                      <option value="Sous surveillance">
                        {t('common.underWatch')}
                      </option>
                      <option value="À l’arrêt">
                        {t('common.outOfService')}
                      </option>
                    </select>
                  </div>
                </div>

                <div className="space-y-3 pt-1">
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      {t('tech.diagnosisLabel')}
                    </label>
                    <textarea
                      rows={2}
                      value={activeMission.diagnosisNotes}
                      onChange={(e) =>
                        onUpdateWorkflowIntervention(
                          activeMission.id,
                          (prev) => ({
                            ...prev,
                            diagnosisNotes: e.target.value,
                          }),
                        )
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#334155] mb-1">
                      {t('tech.actionsLabel')}
                    </label>
                    <textarea
                      rows={2}
                      value={activeMission.actionsTaken}
                      onChange={(e) =>
                        onUpdateWorkflowIntervention(
                          activeMission.id,
                          (prev) => ({
                            ...prev,
                            actionsTaken: e.target.value,
                          }),
                        )
                      }
                      className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
                    />
                  </div>
                </div>
              </section>

              <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 space-y-3">
                <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                  {t('tech.partsTitle')}
                </h3>
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <select
                      value={selectedSku}
                      onChange={(e) => setSelectedSku(e.target.value)}
                      className="flex-1 rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
                    >
                      {inventory.map((p) => (
                        <option key={p.id} value={p.sku}>
                          {p.sku} — {p.name} (Stock: {p.quantityOnHand} ·{' '}
                          {formatMoney(p.unitCostXof, company.currency)})
                        </option>
                      ))}
                      <option value="__custom__">
                        + Saisie pièce hors catalogue
                      </option>
                    </select>
                    <button
                      type="button"
                      onClick={handleAddPart}
                      className="rounded-md border border-[#CBD5E1] px-3 py-2 text-xs font-medium text-[#0F172A] hover:border-[#FF6B00] hover:text-[#D95200]"
                    >
                      {t('tech.addPart')}
                    </button>
                  </div>
                  {(selectedSku === '__custom__' || inventory.length === 0) && (
                    <input
                      type="text"
                      value={customPartName}
                      onChange={(e) => setCustomPartName(e.target.value)}
                      placeholder="Désignation de la pièce consommée..."
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
                    />
                  )}
                </div>
                <ul className="divide-y divide-[#E2E8F0] text-xs">
                  {activeMission.partsUsed.map((part, idx) => (
                    <li
                      key={`${part.id}-${idx}`}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{part.name}</span>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono text-[#64748B]">
                          {t('tech.qtyLabel')} {part.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemovePart(part.id)}
                          aria-label={t('common.delete')}
                          className="text-[#94A3B8] hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <MediaAttachmentsPanel
                attachments={activeMission.attachments ?? []}
                authorName={user.fullName}
                onAddAttachment={(att) => {
                  recordFieldOfflineIfNeeded(
                    'attachment_add',
                    activeMission.reference,
                    `${att.kind}: ${att.name}`,
                  );
                  onUpdateWorkflowIntervention(activeMission.id, (prev) => ({
                    ...prev,
                    attachments: [...(prev.attachments ?? []), att],
                  }));
                }}
                onRemoveAttachment={(attId) =>
                  onUpdateWorkflowIntervention(activeMission.id, (prev) => ({
                    ...prev,
                    attachments: (prev.attachments ?? []).filter(
                      (a) => a.id !== attId,
                    ),
                  }))
                }
              />
            </div>

            <div className="lg:col-span-5">
              <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 space-y-4">
                <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                  {t('tech.signatureTitle')}
                </h3>
                <input
                  type="text"
                  value={activeMission.clientSignerName}
                  onChange={(e) =>
                    onUpdateWorkflowIntervention(activeMission.id, (prev) => ({
                      ...prev,
                      clientSignerName: e.target.value,
                    }))
                  }
                  placeholder={t('tech.signerPlaceholder')}
                  className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs focus:border-[#FF6B00] focus:outline-none"
                />
                <SignaturePad
                  value={activeMission.signatureDataUrl}
                  signerName={activeMission.clientSignerName}
                  signedAt={activeMission.signedAt}
                  signatureHash={activeMission.signatureHash}
                  onChange={(dataUrl) => {
                    const sigHash = dataUrl
                      ? `MX-${activeMission.reference.replace(/[^A-Z0-9]/gi, '').slice(-4)}-${Date.now().toString(36).toUpperCase().slice(-5)}`
                      : undefined;
                    onUpdateWorkflowIntervention(activeMission.id, (prev) => ({
                      ...prev,
                      signatureDataUrl: dataUrl,
                      signedAt: dataUrl ? t('tech.signedOnSite') : '',
                      signatureHash: sigHash,
                      stage: dataUrl ? 'signature' : prev.stage,
                    }));
                  }}
                />
                <button
                  type="button"
                  onClick={handleTechFinishAndSign}
                  className="w-full rounded-md bg-[#0F766E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0D9488]"
                >
                  {t('tech.finishTech')}
                </button>
              </section>
            </div>
          </div>
        </div>
      )}

      {activeNavId === 'gps' && (
        <OperationsMapPanel
          interventions={myMissions}
          technicians={[
            {
              id: technicianId || 'tech-self',
              companyId: company.id,
              fullName: user.fullName,
              specialty: 'Technicien terrain certifié',
              zone: company.city,
              status: 'En déplacement',
              activeInterventions: myMissions.filter(
                (m) => m.status !== 'Clôturée',
              ).length,
              completedThisMonth: 18,
              utilizationPct: 82,
              slaRatePct: 97.5,
              currentAssignment: activeMission?.reference || 'Mission active',
              currentCoords: {
                ...resolveSiteCoordinates(company.city),
                updatedAt: 'Live',
              },
            },
          ]}
          focusTechnicianId={technicianId || 'tech-self'}
          onOpenWorkflow={openMission}
        />
      )}

      {activeNavId === 'meters' && (
        <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
          <div className="border-b border-[#DDE3EA] px-5 py-4">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              {t('tech.metersTitle')} ({equipments.length})
            </h2>
          </div>
          <div className="divide-y divide-[#E2E8F0]">
            {equipments.map((eq) => (
              <div
                key={eq.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div>
                  <div className="font-mono text-xs font-semibold text-[#D95200]">
                    {eq.assetTag} · {translateValue(eq.status)}
                  </div>
                  <div className="text-sm font-medium text-[#0F172A]">
                    {eq.name}
                  </div>
                  <div className="text-xs text-[#64748B]">
                    {eq.location} · {t('tech.lastReading')}{' '}
                    <span className="font-mono text-[#0F172A]">
                      {eq.meterReading}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={meterDrafts[eq.id] ?? eq.meterReading}
                    onChange={(e) =>
                      setMeterDrafts((prev) => ({
                        ...prev,
                        [eq.id]: e.target.value,
                      }))
                    }
                    className="w-32 rounded-md border border-[#CBD5E1] px-2.5 py-1.5 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateEquipmentMeter(
                        eq.id,
                        meterDrafts[eq.id] ?? eq.meterReading,
                      )
                    }
                    className="rounded-md bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#16345E]"
                  >
                    {t('tech.updateMeter')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeNavId === 'scanner' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-6 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-6 space-y-5">
            <div>
              <div className="flex items-center gap-2">
                <QrCode className="h-5 w-5 text-[#FF6B00]" />
                <h2 className="font-display text-base font-bold text-[#0F172A]">
                  {t('tech.scannerTitle')}
                </h2>
              </div>
              <p className="text-xs text-[#64748B] mt-1">
                {t('tech.scannerSubtitle')}
              </p>
            </div>

            <div className="rounded-lg border border-[#DDE3EA] bg-[#0B1F3A] overflow-hidden relative aspect-video flex items-center justify-center">
              {cameraActive ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="text-center p-6 space-y-2 text-white/80">
                  <QrCode className="h-10 w-10 mx-auto text-[#FF6B00]" />
                  <div className="text-xs font-medium">
                    {t('tech.scannerTitle')}
                  </div>
                </div>
              )}
              <div className="pointer-events-none absolute inset-6 border-2 border-dashed border-[#FF6B00]/80 rounded-lg" />
            </div>

            {cameraError && (
              <div className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]">
                {cameraError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#FF6B00] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#E05800]"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>{t('tech.startCamera')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#0F172A]"
                >
                  <CameraOff className="h-3.5 w-3.5" />
                  <span>{t('tech.stopCamera')}</span>
                </button>
              )}

              {equipments[0] && (
                <button
                  type="button"
                  onClick={() => lookupEquipmentByCode(equipments[0].assetTag)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1F3A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#16345E]"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>
                    {t('tech.simulateScan')} ({equipments[0].assetTag})
                  </span>
                </button>
              )}
            </div>

            <form
              onSubmit={handleScanLookupSubmit}
              className="flex items-center gap-2 border-t border-[#E2E8F0] pt-4"
            >
              <input
                type="text"
                value={scanCodeInput}
                onChange={(e) => setScanCodeInput(e.target.value)}
                placeholder={t('tech.manualCodePlaceholder')}
                className="flex-1 rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#16345E]"
              >
                <Search className="h-3.5 w-3.5" />
                <span>{t('tech.scanLookupBtn')}</span>
              </button>
            </form>

            {equipments.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {equipments.slice(0, 4).map((eq) => (
                  <button
                    key={eq.id}
                    type="button"
                    onClick={() => lookupEquipmentByCode(eq.assetTag)}
                    className="rounded border border-[#DDE3EA] bg-[#F8FAFC] px-2 py-1 font-mono text-[11px] text-[#334155] hover:border-[#FF6B00] hover:text-[#D95200]"
                  >
                    {eq.assetTag}
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-6 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-6 space-y-5">
            {scanNotFound && (
              <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#B91C1C]">
                {t('tech.scanNotFound')}
              </div>
            )}

            {matchedEquipment ? (
              <div className="space-y-5">
                <div className="border-b border-[#E2E8F0] pb-4">
                  <div className="font-mono text-xs font-semibold text-[#D95200]">
                    {t('tech.scanMatchedTitle')} · {matchedEquipment.assetTag}
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#0F172A] mt-1">
                    {matchedEquipment.name}
                  </h3>
                  <div className="mt-1 text-xs text-[#64748B]">
                    {matchedEquipment.category} · {matchedEquipment.location} ·{' '}
                    <span className="font-medium text-[#0B1F3A]">
                      {translateValue(matchedEquipment.status)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <div className="text-[#64748B]">{t('common.meter')}</div>
                    <div className="mt-1 font-mono text-sm font-bold text-[#0F172A]">
                      {matchedEquipment.meterReading}
                    </div>
                  </div>
                  <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <div className="text-[#64748B]">
                      {t('common.criticality')}
                    </div>
                    <div className="mt-1 font-medium text-[#D95200]">
                      {matchedEquipment.criticality}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={
                      meterDrafts[matchedEquipment.id] ??
                      matchedEquipment.meterReading
                    }
                    onChange={(e) =>
                      setMeterDrafts((prev) => ({
                        ...prev,
                        [matchedEquipment.id]: e.target.value,
                      }))
                    }
                    className="flex-1 rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateEquipmentMeter(
                        matchedEquipment.id,
                        meterDrafts[matchedEquipment.id] ??
                          matchedEquipment.meterReading,
                      )
                    }
                    className="rounded-md bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#16345E]"
                  >
                    {t('tech.updateMeter')}
                  </button>
                </div>

                <div className="border-t border-[#E2E8F0] pt-4 space-y-2">
                  <h4 className="font-display text-xs font-bold uppercase tracking-wide text-[#475569]">
                    {t('tech.linkedMissions')} ({linkedMissionsForMatched.length})
                  </h4>
                  {linkedMissionsForMatched.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      {t('tech.noMissions')}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {linkedMissionsForMatched.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-md border border-[#DDE3EA] p-3 flex items-center justify-between gap-3"
                        >
                          <div>
                            <div className="font-mono text-xs font-semibold text-[#D95200]">
                              {m.reference}
                            </div>
                            <div className="text-xs font-medium text-[#0F172A]">
                              {m.title}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openMission(m.id)}
                            className="rounded-md bg-[#FF6B00] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E05800] shrink-0"
                          >
                            {t('tech.openFieldCard')}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-12 text-center space-y-2 text-xs text-[#64748B]">
                <QrCode className="h-8 w-8 mx-auto text-[#94A3B8]" />
                <div>{t('tech.scannerSubtitle')}</div>
              </div>
            )}
          </section>
        </div>
      )}
    </WorkspaceShell>
  );
}
