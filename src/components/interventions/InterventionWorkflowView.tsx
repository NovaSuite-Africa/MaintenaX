import {
  ArrowLeft,
  Check,
  Download,
  MapPin,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { useCurrency } from '../../core/CurrencyContext';
import {
  buildGoogleMapsDirectionsUrl,
  captureCurrentGpsPosition,
  formatCoords,
  resolveSiteCoordinates,
} from '../../core/gps';
import { useI18n } from '../../core/i18n/I18nContext';
import type {
  ScopedInventoryItem,
  TenantCompanyRecord,
} from '../../core/saas-store';
import { EnterpriseTechnician } from '../../data/enterprise-dashboard-data';
import {
  ConsumedPartLine,
  WORKFLOW_STAGES,
  WorkflowIntervention,
  WorkflowStageId,
} from '../../data/interventions-workflow-data';
import {
  buildBrandedInterventionReportHtml,
  downloadPdfFromBrandedHtml,
  printHtmlAsPdf,
} from '../../utils/document-generator';
import { MediaAttachmentsPanel } from './MediaAttachmentsPanel';
import { SignaturePad } from './SignaturePad';

interface InterventionWorkflowViewProps {
  intervention: WorkflowIntervention;
  technicians: EnterpriseTechnician[];
  inventory?: ScopedInventoryItem[];
  company?: TenantCompanyRecord;
  onBack: () => void;
  onUpdateIntervention: (
    id: string,
    updater: (prev: WorkflowIntervention) => WorkflowIntervention,
  ) => void;
  onEmitInvoice: (
    intervention: WorkflowIntervention,
    invoiceNumber: string,
    subtotalXof: number,
    taxXof: number,
    totalXof: number,
  ) => void;
  onConsumeInventoryPart?: (sku: string, qty: number) => void;
}

export function InterventionWorkflowView({
  intervention,
  technicians,
  inventory = [],
  company,
  onBack,
  onUpdateIntervention,
  onEmitInvoice,
  onConsumeInventoryPart,
}: InterventionWorkflowViewProps) {
  const { t, lang, translateValue } = useI18n();
  const { formatMoney, currency } = useCurrency();

  const [viewedStage, setViewedStage] = useState<WorkflowStageId>(
    intervention.stage,
  );
  const [selectedTechId, setSelectedTechId] = useState<string>(
    intervention.technicianId ?? technicians[0]?.id ?? '',
  );
  const [slotInput, setSlotInput] = useState<string>(
    intervention.scheduledSlot === 'À dispatcher'
      ? 'Aujourd’hui 15:00 – 17:30'
      : intervention.scheduledSlot,
  );
  const [selectedCatalogSku, setSelectedCatalogSku] = useState<string>(
    inventory[0]?.sku ?? '__custom__',
  );
  const [customPartName, setCustomPartName] = useState('');
  const [customPartPrice, setCustomPartPrice] = useState('0');
  const [partQty, setPartQty] = useState<number>(1);
  const [validationError, setValidationError] = useState<string | null>(null);

  const stageI18n: Record<
    WorkflowStageId,
    { short: string; label: string; desc: string }
  > = {
    nouvelle: {
      short: t('wf.s1Short'),
      label: t('wf.s1Label'),
      desc: t('wf.s1Desc'),
    },
    assignation: {
      short: t('wf.s2Short'),
      label: t('wf.s2Label'),
      desc: t('wf.s2Desc'),
    },
    deplacement: {
      short: t('wf.s3Short'),
      label: t('wf.s3Label'),
      desc: t('wf.s3Desc'),
    },
    intervention: {
      short: t('wf.s4Short'),
      label: t('wf.s4Label'),
      desc: t('wf.s4Desc'),
    },
    rapport: {
      short: t('wf.s5Short'),
      label: t('wf.s5Label'),
      desc: t('wf.s5Desc'),
    },
    signature: {
      short: t('wf.s6Short'),
      label: t('wf.s6Label'),
      desc: t('wf.s6Desc'),
    },
    facturation: {
      short: t('wf.s7Short'),
      label: t('wf.s7Label'),
      desc: t('wf.s7Desc'),
    },
  };

  const currentStageMeta =
    WORKFLOW_STAGES.find((s) => s.id === intervention.stage) ?? WORKFLOW_STAGES[0];
  const activeStageMeta =
    WORKFLOW_STAGES.find((s) => s.id === viewedStage) ?? currentStageMeta;

  const laborTotalXof = Math.round(
    intervention.laborHours * intervention.hourlyRateXof,
  );
  const partsTotalXof = intervention.partsUsed.reduce(
    (sum, p) => sum + p.quantity * p.unitPriceXof,
    0,
  );
  const subtotalXof = laborTotalXof + partsTotalXof;
  const taxXof = Math.round(subtotalXof * 0.18);
  const totalTtcXof = subtotalXof + taxXof;

  const advanceToStage = (
    nextStage: WorkflowStageId,
    actor: string,
    note: string,
    extra?: Partial<WorkflowIntervention>,
  ) => {
    setValidationError(null);
    const nowLabel = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });

    onUpdateIntervention(intervention.id, (prev) => ({
      ...prev,
      ...extra,
      stage: nextStage,
      status:
        nextStage === 'facturation'
          ? 'Clôturée'
          : nextStage === 'assignation'
            ? 'Planifiée'
            : 'En cours',
      auditTrail: [
        ...prev.auditTrail,
        {
          stage: nextStage,
          timestamp: `Aujourd’hui · ${nowLabel}`,
          actor,
          note,
        },
      ],
    }));
    setViewedStage(nextStage);
  };

  const handleConfirmQualification = () => {
    advanceToStage(
      'assignation',
      'Centre Dispatch',
      'Demande qualifiée et prête pour affectation technicien',
    );
  };

  const handleConfirmAssignment = async () => {
    const tech = technicians.find((techItem) => techItem.id === selectedTechId);
    if (!tech) {
      setValidationError(t('wf.qualifiedTech'));
      return;
    }
    const gpsStamp = await captureCurrentGpsPosition(intervention.siteCity);
    advanceToStage(
      'deplacement',
      'Operations Manager',
      `${tech.fullName} (${slotInput})`,
      {
        technicianId: tech.id,
        technicianName: tech.fullName,
        scheduledSlot: slotInput,
        travelStartedAt: new Date().toLocaleTimeString('fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        gpsDeparture: gpsStamp,
      },
    );
  };

  const handleConfirmArrival = async () => {
    const nowTime = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const gpsStamp = await captureCurrentGpsPosition(intervention.siteCity);
    advanceToStage(
      'intervention',
      intervention.technicianName,
      `${intervention.siteCity} · GPS ${gpsStamp.lat.toFixed(4)}, ${gpsStamp.lng.toFixed(4)}`,
      { arrivedOnSiteAt: nowTime, gpsArrival: gpsStamp },
    );
  };

  const handleToggleChecklistItem = (itemId: string) => {
    if (intervention.stage !== 'intervention') return;
    const nowTime = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    onUpdateIntervention(intervention.id, (prev) => ({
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

  const effectiveCompany: TenantCompanyRecord = company ?? {
    id: 'comp-default',
    slug: 'maintenax',
    name: 'MaintenaX Operations',
    logoUrl: null,
    address: intervention.siteCity,
    phone: '',
    email: 'ops@maintenax.africa',
    website: '',
    country: 'Afrique de l’Ouest',
    city: intervention.siteCity,
    taxNumber: '',
    rccm: '',
    language: lang,
    currency,
    timezone: 'Africa/Dakar',
    mobileMoney: {
      orangeMoneyNumber: '',
      mtnMoMoNumber: '',
      waveMerchantId: '',
      bankTransferDetails: '',
    },
    status: 'active',
    createdAt: '2026-12-16',
    subscription: {
      id: 'sub-default',
      companyId: 'comp-default',
      planCode: 'enterprise',
      status: 'active',
      billingInterval: 'monthly',
      trialDaysRemaining: 0,
      trialEndsAt: '—',
      nextBillingDate: '—',
      seatLimit: 100,
      equipmentLimit: 1000,
      monthlyPriceXof: 0,
    },
  };

  const handleReportPdf = (mode: 'preview' | 'download') => {
    const html = buildBrandedInterventionReportHtml(
      intervention,
      effectiveCompany,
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
    const filename = `rapport-${intervention.reference.toLowerCase()}`;
    if (mode === 'preview') {
      printHtmlAsPdf(html, {
        title: `${t('wf.pdfReportTitle')} · ${intervention.reference}`,
        filename,
        company: effectiveCompany,
      });
    } else {
      downloadPdfFromBrandedHtml(`${filename}.pdf`, html, effectiveCompany);
    }
  };

  const handleAddPart = () => {
    if (partQty <= 0) return;

    if (selectedCatalogSku === '__custom__' || inventory.length === 0) {
      const cleanName = customPartName.trim();
      if (!cleanName) return;
      const newLine: ConsumedPartLine = {
        id: `part-${Date.now()}`,
        sku: `CUS-${Date.now().toString().slice(-4)}`,
        name: cleanName,
        quantity: partQty,
        unitPriceXof: Math.max(0, Number(customPartPrice) || 0),
      };
      onUpdateIntervention(intervention.id, (prev) => ({
        ...prev,
        partsUsed: [...prev.partsUsed, newLine],
      }));
      setCustomPartName('');
      setCustomPartPrice('0');
      return;
    }

    const item = inventory.find((p) => p.sku === selectedCatalogSku);
    if (!item) return;

    const newLine: ConsumedPartLine = {
      id: `part-${Date.now()}`,
      sku: item.sku,
      name: item.name,
      quantity: partQty,
      unitPriceXof: item.unitCostXof,
    };

    onUpdateIntervention(intervention.id, (prev) => ({
      ...prev,
      partsUsed: [...prev.partsUsed, newLine],
    }));
    onConsumeInventoryPart?.(item.sku, partQty);
  };

  const handleRemovePart = (lineId: string) => {
    onUpdateIntervention(intervention.id, (prev) => ({
      ...prev,
      partsUsed: prev.partsUsed.filter((p) => p.id !== lineId),
    }));
  };

  const handleFinishFieldWork = () => {
    if (intervention.laborHours <= 0) {
      setValidationError(t('wf.durationHours'));
      return;
    }
    advanceToStage(
      'rapport',
      intervention.technicianName,
      `${intervention.laborHours} h · ${intervention.partsUsed.length} ref`,
    );
  };

  const handleValidateReport = () => {
    if (!intervention.diagnosisNotes.trim() || !intervention.actionsTaken.trim()) {
      setValidationError(t('wf.diagnosisReq'));
      return;
    }
    advanceToStage(
      'signature',
      intervention.technicianName,
      `${intervention.equipmentFinalState}`,
    );
  };

  const handleValidateSignature = async () => {
    if (!intervention.clientSignerName.trim()) {
      setValidationError(t('wf.signerNameReq'));
      return;
    }
    if (!intervention.signatureDataUrl) {
      setValidationError(t('wf.sigPadLabel'));
      return;
    }
    const nowTime = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const todayStr = new Date().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const gpsStamp = await captureCurrentGpsPosition(intervention.siteCity);
    const sigHash = `MX-${intervention.reference.replace(/[^A-Z0-9]/gi, '').slice(-4)}-${Date.now().toString(36).toUpperCase().slice(-5)}`;
    advanceToStage(
      'facturation',
      intervention.clientSignerName,
      `${intervention.clientSignerName} (${sigHash})`,
      {
        signedAt: `${nowTime}`,
        signatureHash: sigHash,
        completedAt: `${todayStr} · ${nowTime}`,
        gpsCompletion: gpsStamp,
      },
    );
  };

  const handleGenerateInvoice = () => {
    if (intervention.invoiceNumber) return;
    const yr = new Date().getFullYear();
    const seq = Math.floor(100 + Math.random() * 899);
    const invoiceNum = `FAC-${yr}-0${seq}`;
    const todayStr = new Date().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    onUpdateIntervention(intervention.id, (prev) => ({
      ...prev,
      invoiceNumber: invoiceNum,
      invoicedAt: todayStr,
      estimatedRevenueXof: totalTtcXof,
      status: 'Clôturée',
      auditTrail: [
        ...prev.auditTrail,
        {
          stage: 'facturation',
          timestamp: todayStr,
          actor: 'Billing',
          note: `${invoiceNum} (${formatMoney(totalTtcXof)})`,
        },
      ],
    }));
    onEmitInvoice(intervention, invoiceNum, subtotalXof, taxXof, totalTtcXof);
  };

  return (
    <div className="space-y-6">
      {/* Return Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
          <span>{t('wf.backToList')}</span>
        </button>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
          <span className="font-mono font-semibold text-[#D95200]">
            {intervention.reference}
          </span>
          <span aria-hidden="true">·</span>
          <span>{intervention.clientName}</span>
          <span aria-hidden="true">·</span>
          <span className="font-medium text-[#0F172A]">
            {t('common.stage')} {currentStageMeta.order} / 7 :{' '}
            {stageI18n[currentStageMeta.id].label}
          </span>
          <div className="flex items-center gap-1.5 ms-2">
            <button
              type="button"
              onClick={() => handleReportPdf('preview')}
              className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:border-[#FF6B00] hover:text-[#D95200]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{t('wf.previewPdfBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => handleReportPdf('download')}
              className="inline-flex items-center gap-1 rounded bg-[#0B1F3A] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#16345E]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* 7-Stage Workflow Stepper */}
      <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4 overflow-x-auto">
        <ol className="flex items-center min-w-[780px] gap-2">
          {WORKFLOW_STAGES.map((stage, idx) => {
            const isCompleted =
              stage.order < currentStageMeta.order ||
              (stage.id === 'facturation' && Boolean(intervention.invoiceNumber));
            const isCurrent = stage.id === intervention.stage;
            const isViewed = stage.id === viewedStage;
            const isAccessible = stage.order <= currentStageMeta.order;

            return (
              <li key={stage.id} className="flex-1 flex items-center gap-2">
                <button
                  type="button"
                  disabled={!isAccessible}
                  onClick={() => {
                    setValidationError(null);
                    setViewedStage(stage.id);
                  }}
                  className={`flex-1 flex items-center gap-2 rounded-md border px-2.5 py-2 text-start transition-colors ${
                    isViewed
                      ? 'border-[#FF6B00] bg-[#FFF7ED]'
                      : isCompleted
                        ? 'border-[#BBF7D0] bg-[#F0FDF4]/60 hover:border-[#16A34A]'
                        : isAccessible
                          ? 'border-[#DDE3EA] bg-[#FFFFFF] hover:bg-[#F8FAFC]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] opacity-60 cursor-not-allowed'
                  }`}
                >
                  <span
                    className={`h-5 w-5 rounded-full flex items-center justify-center font-mono text-[11px] font-semibold shrink-0 ${
                      isCompleted
                        ? 'bg-[#16A34A] text-white'
                        : isCurrent
                          ? 'bg-[#0B1F3A] text-white'
                          : 'bg-[#E2E8F0] text-[#475569]'
                    }`}
                  >
                    {isCompleted ? <Check className="h-3 w-3" /> : stage.order}
                  </span>
                  <span className="text-xs font-medium text-[#0F172A] whitespace-nowrap truncate">
                    {stageI18n[stage.id].short}
                  </span>
                </button>

                {idx < WORKFLOW_STAGES.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="text-xs text-[#94A3B8] shrink-0 rtl:rotate-180"
                  >
                    &rarr;
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {/* Main Stage Workspace + Right Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-6 space-y-5">
          <div className="border-b border-[#E2E8F0] pb-4">
            <div className="text-xs font-mono text-[#D95200]">
              {t('common.stage')} 0{activeStageMeta.order} ·{' '}
              {stageI18n[activeStageMeta.id].label}
            </div>
            <h2 className="mt-1 font-display text-lg font-semibold text-[#0F172A]">
              {intervention.title}
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {stageI18n[activeStageMeta.id].desc}
            </p>
          </div>

          {validationError && (
            <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#B91C1C]">
              {validationError}
            </div>
          )}

          {/* STAGE 1 : NOUVELLE INTERVENTION */}
          {viewedStage === 'nouvelle' && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div>
                  <div className="text-[#64748B]">{t('docs.client')}</div>
                  <div className="mt-0.5 font-medium text-[#0F172A]">
                    {intervention.clientName} ({intervention.siteCity})
                  </div>
                </div>
                <div>
                  <div className="text-[#64748B]">{t('common.equipment')}</div>
                  <div className="mt-0.5 font-medium text-[#0F172A]">
                    {intervention.equipmentName} · {intervention.assetTag}
                  </div>
                </div>
                <div>
                  <div className="text-[#64748B]">{t('dash.colTypePrio')}</div>
                  <div className="mt-0.5 font-medium text-[#0F172A]">
                    {intervention.interventionType} ·{' '}
                    {translateValue(intervention.priority)}
                  </div>
                </div>
                <div>
                  <div className="text-[#64748B]">{t('common.slaDeadline')}</div>
                  <div className="mt-0.5 font-mono text-[#0F172A]">
                    {intervention.slaDeadline}
                  </div>
                </div>
              </div>

              {intervention.stage === 'nouvelle' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleConfirmQualification}
                    className="rounded-md bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#16345E]"
                  >
                    {t('wf.btnQualify')}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STAGE 2 : ASSIGNATION */}
          {viewedStage === 'assignation' && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block font-medium text-[#334155]">
                    {t('wf.qualifiedTech')}
                  </label>
                  <select
                    disabled={intervention.stage !== 'assignation'}
                    value={selectedTechId}
                    onChange={(e) => setSelectedTechId(e.target.value)}
                    className="w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0F172A] disabled:bg-[#F8FAFC]"
                  >
                    {technicians.map((techItem) => (
                      <option key={techItem.id} value={techItem.id}>
                        {techItem.fullName} — {techItem.specialty} (
                        {translateValue(techItem.status)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-medium text-[#334155]">
                    {t('wf.plannedSlot')}
                  </label>
                  <input
                    type="text"
                    disabled={intervention.stage !== 'assignation'}
                    value={slotInput}
                    onChange={(e) => setSlotInput(e.target.value)}
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] disabled:bg-[#F8FAFC]"
                  />
                </div>
              </div>

              {intervention.stage === 'assignation' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleConfirmAssignment}
                    className="rounded-md bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#16345E]"
                  >
                    {t('wf.btnAssign')}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STAGE 3 : DÉPLACEMENT */}
          {viewedStage === 'deplacement' && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div>
                  <div className="text-[#64748B]">{t('wf.techEnRoute')}</div>
                  <div className="mt-0.5 font-medium text-[#0F172A]">
                    {intervention.technicianName}
                  </div>
                </div>
                <div>
                  <div className="text-[#64748B]">{t('wf.destination')}</div>
                  <div className="mt-0.5 font-medium text-[#0F172A]">
                    {intervention.clientName} · {intervention.siteCity}
                  </div>
                </div>
                <div>
                  <div className="text-[#64748B]">{t('wf.departureLogged')}</div>
                  <div className="mt-0.5 font-mono text-[#0F172A]">
                    {intervention.travelStartedAt ?? t('common.inProgress')}
                  </div>
                </div>
              </div>

              <div className="rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[#334155] font-medium">
                  <MapPin className="h-3.5 w-3.5 text-[#0F766E]" />
                  <span>{t('wf.gpsSiteTarget')}</span>
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-[11px] text-[#475569] tabular-nums">
                    {formatCoords(
                      intervention.siteCoordinates ??
                        resolveSiteCoordinates(intervention.siteCity),
                    )}
                    {intervention.gpsDeparture
                      ? ` · ${t('wf.gpsChecked')}: ${intervention.gpsDeparture.lat.toFixed(4)}, ${intervention.gpsDeparture.lng.toFixed(4)}`
                      : ''}
                  </span>
                  <a
                    href={buildGoogleMapsDirectionsUrl(
                      intervention.siteCoordinates ??
                        resolveSiteCoordinates(intervention.siteCity),
                      intervention.gpsDeparture,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#D95200] hover:border-[#FF6B00]"
                  >
                    <MapPin className="h-3 w-3" />
                    <span>{t('map.openGoogleMaps')}</span>
                  </a>
                </div>
              </div>

              {intervention.stage === 'deplacement' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleConfirmArrival}
                    className="rounded-md bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#16345E]"
                  >
                    {t('wf.btnArrive')}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STAGE 4 : INTERVENTION */}
          {viewedStage === 'intervention' && (
            <div className="space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block font-medium text-[#334155]">
                    {t('wf.durationHours')}
                  </label>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    disabled={intervention.stage !== 'intervention'}
                    value={intervention.laborHours}
                    onChange={(e) =>
                      onUpdateIntervention(intervention.id, (prev) => ({
                        ...prev,
                        laborHours: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs text-[#0F172A] disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block font-medium text-[#334155]">
                    {t('wf.hourlyRate')} ({currency})
                  </label>
                  <input
                    type="number"
                    disabled={intervention.stage !== 'intervention'}
                    value={intervention.hourlyRateXof}
                    onChange={(e) =>
                      onUpdateIntervention(intervention.id, (prev) => ({
                        ...prev,
                        hourlyRateXof: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs text-[#0F172A] disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <div className="text-[#64748B]">{t('wf.laborCost')}</div>
                  <div className="mt-0.5 font-mono font-semibold text-[#0F172A] tabular-nums">
                    {formatMoney(laborTotalXof)}
                  </div>
                </div>
              </div>

              {/* Spare parts consumed */}
              <div className="space-y-3 pt-3 border-t border-[#E2E8F0]">
                <div className="font-medium text-[#0F172A]">
                  {t('wf.spareParts')}
                </div>

                {intervention.stage === 'intervention' && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={t('wf.spareParts')}
                        value={selectedCatalogSku}
                        onChange={(e) => setSelectedCatalogSku(e.target.value)}
                        className="flex-1 min-w-[220px] rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#0F172A]"
                      >
                        {inventory.map((p) => (
                          <option key={p.id} value={p.sku}>
                            {p.sku} · {p.name} — Stock: {p.quantityOnHand} ({formatMoney(p.unitCostXof)})
                          </option>
                        ))}
                        <option value="__custom__">
                          + Saisie pièce hors catalogue
                        </option>
                      </select>

                      <input
                        type="number"
                        min={1}
                        value={partQty}
                        onChange={(e) =>
                          setPartQty(Math.max(1, Number(e.target.value) || 1))
                        }
                        aria-label={t('common.qty')}
                        className="w-20 rounded-md border border-[#CBD5E1] px-2.5 py-1.5 font-mono text-xs text-[#0F172A]"
                      />

                      <button
                        type="button"
                        onClick={handleAddPart}
                        className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                      >
                        <Plus className="h-3.5 w-3.5 text-[#D95200]" />
                        <span>{t('tech.addPart')}</span>
                      </button>
                    </div>

                    {(selectedCatalogSku === '__custom__' || inventory.length === 0) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={customPartName}
                          onChange={(e) => setCustomPartName(e.target.value)}
                          placeholder="Nom de la pièce utilisée..."
                          className="rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs text-[#0F172A]"
                        />
                        <input
                          type="number"
                          min={0}
                          value={customPartPrice}
                          onChange={(e) => setCustomPartPrice(e.target.value)}
                          placeholder={`Prix unitaire (${currency})`}
                          className="rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 font-mono text-xs text-[#0F172A]"
                        />
                      </div>
                    )}
                  </div>
                )}

                {intervention.partsUsed.length > 0 && (
                  <div className="rounded-md border border-[#E2E8F0] overflow-hidden">
                    <table className="w-full text-start text-xs">
                      <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                        <tr>
                          <th className="px-3 py-2 font-medium">{t('common.reference')}</th>
                          <th className="px-3 py-2 font-medium">{t('common.equipment')}</th>
                          <th className="px-3 py-2 font-medium text-end">{t('common.qty')}</th>
                          <th className="px-3 py-2 font-medium text-end">
                            {t('wf.colAmount')}
                          </th>
                          {intervention.stage === 'intervention' && (
                            <th className="px-3 py-2 font-medium text-end">
                              {t('common.delete')}
                            </th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {intervention.partsUsed.map((line) => (
                          <tr key={line.id}>
                            <td className="px-3 py-2 font-mono text-[#64748B]">
                              {line.sku}
                            </td>
                            <td className="px-3 py-2 text-[#0F172A]">
                              {line.name}
                            </td>
                            <td className="px-3 py-2 text-end font-mono tabular-nums">
                              {line.quantity}
                            </td>
                            <td className="px-3 py-2 text-end font-mono font-medium tabular-nums">
                              {formatMoney(line.quantity * line.unitPriceXof)}
                            </td>
                            {intervention.stage === 'intervention' && (
                              <td className="px-3 py-2 text-end">
                                <button
                                  type="button"
                                  onClick={() => handleRemovePart(line.id)}
                                  aria-label={t('common.delete')}
                                  className="text-[#94A3B8] hover:text-[#DC2626]"
                                >
                                  <Trash2 className="h-3.5 w-3.5 inline" />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Safety & Quality Checklist */}
              {intervention.checklist.length > 0 && (
                <div className="space-y-2.5 pt-3 border-t border-[#E2E8F0]">
                  <div className="flex items-center justify-between">
                    <div className="font-medium text-[#0F172A]">
                      {t('wf.checklistTitle')}
                    </div>
                    <span className="font-mono text-[11px] text-[#0F766E] tabular-nums">
                      {intervention.checklist.filter((c) => c.completed).length}/
                      {intervention.checklist.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {intervention.checklist.map((chk) => (
                      <label
                        key={chk.id}
                        className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs ${
                          chk.completed
                            ? 'border-[#BBF7D0] bg-[#F0FDF4]/60 text-[#166534]'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]'
                        } ${intervention.stage === 'intervention' ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            disabled={intervention.stage !== 'intervention'}
                            checked={chk.completed}
                            onChange={() => handleToggleChecklistItem(chk.id)}
                            className="h-3.5 w-3.5 rounded border-[#CBD5E1] accent-[#0F766E]"
                          />
                          <span className="truncate">{chk.label}</span>
                        </span>
                        {chk.completedAt && (
                          <span className="font-mono text-[10px] text-[#0F766E] shrink-0">
                            {chk.completedAt}
                          </span>
                        )}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <MediaAttachmentsPanel
                attachments={intervention.attachments ?? []}
                authorName={intervention.technicianName || 'Technicien'}
                disabled={intervention.stage !== 'intervention'}
                onAddAttachment={(att) =>
                  onUpdateIntervention(intervention.id, (prev) => ({
                    ...prev,
                    attachments: [...(prev.attachments ?? []), att],
                  }))
                }
                onRemoveAttachment={(attId) =>
                  onUpdateIntervention(intervention.id, (prev) => ({
                    ...prev,
                    attachments: (prev.attachments ?? []).filter(
                      (a) => a.id !== attId,
                    ),
                  }))
                }
              />

              {intervention.stage === 'intervention' && (
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleFinishFieldWork}
                    className="rounded-md bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#16345E]"
                  >
                    {t('wf.btnFinishWork')}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STAGE 5 : RAPPORT */}
          {viewedStage === 'rapport' && (
            <div className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="block font-medium text-[#334155]">
                  {t('wf.diagnosisReq')}
                </label>
                <textarea
                  rows={2}
                  disabled={intervention.stage !== 'rapport'}
                  value={intervention.diagnosisNotes}
                  onChange={(e) =>
                    onUpdateIntervention(intervention.id, (prev) => ({
                      ...prev,
                      diagnosisNotes: e.target.value,
                    }))
                  }
                  className="w-full rounded-md border border-[#CBD5E1] p-2.5 text-xs text-[#0F172A] disabled:bg-[#F8FAFC]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-medium text-[#334155]">
                  {t('wf.actionsReq')}
                </label>
                <textarea
                  rows={3}
                  disabled={intervention.stage !== 'rapport'}
                  value={intervention.actionsTaken}
                  onChange={(e) =>
                    onUpdateIntervention(intervention.id, (prev) => ({
                      ...prev,
                      actionsTaken: e.target.value,
                    }))
                  }
                  className="w-full rounded-md border border-[#CBD5E1] p-2.5 text-xs text-[#0F172A] disabled:bg-[#F8FAFC]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block font-medium text-[#334155]">
                    {t('wf.recommendations')}
                  </label>
                  <input
                    type="text"
                    disabled={intervention.stage !== 'rapport'}
                    value={intervention.recommendations}
                    onChange={(e) =>
                      onUpdateIntervention(intervention.id, (prev) => ({
                        ...prev,
                        recommendations: e.target.value,
                      }))
                    }
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] disabled:bg-[#F8FAFC]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-medium text-[#334155]">
                    {t('wf.finalEquipState')}
                  </label>
                  <select
                    disabled={intervention.stage !== 'rapport'}
                    value={intervention.equipmentFinalState}
                    onChange={(e) =>
                      onUpdateIntervention(intervention.id, (prev) => ({
                        ...prev,
                        equipmentFinalState: e.target
                          .value as WorkflowIntervention['equipmentFinalState'],
                      }))
                    }
                    className="w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0F172A] disabled:bg-[#F8FAFC]"
                  >
                    <option value="Opérationnel">{t('common.operational')}</option>
                    <option value="Sous surveillance">{t('common.underWatch')}</option>
                    <option value="À l’arrêt">{t('common.outOfService')}</option>
                  </select>
                </div>
              </div>

              <MediaAttachmentsPanel
                attachments={intervention.attachments ?? []}
                authorName={intervention.technicianName || 'Technicien'}
                disabled={intervention.stage !== 'rapport'}
                onAddAttachment={(att) =>
                  onUpdateIntervention(intervention.id, (prev) => ({
                    ...prev,
                    attachments: [...(prev.attachments ?? []), att],
                  }))
                }
                onRemoveAttachment={(attId) =>
                  onUpdateIntervention(intervention.id, (prev) => ({
                    ...prev,
                    attachments: (prev.attachments ?? []).filter(
                      (a) => a.id !== attId,
                    ),
                  }))
                }
              />

              {intervention.stage === 'rapport' && (
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleValidateReport}
                    className="rounded-md bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#16345E]"
                  >
                    {t('wf.btnValidateReport')}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STAGE 6 : SIGNATURE */}
          {viewedStage === 'signature' && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block font-medium text-[#334155]">
                    {t('wf.signerNameReq')}
                  </label>
                  <input
                    type="text"
                    disabled={intervention.stage !== 'signature'}
                    value={intervention.clientSignerName}
                    onChange={(e) =>
                      onUpdateIntervention(intervention.id, (prev) => ({
                        ...prev,
                        clientSignerName: e.target.value,
                      }))
                    }
                    placeholder="Ex : Cheikh Mbaye"
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] disabled:bg-[#F8FAFC]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block font-medium text-[#334155]">
                    {t('register.jobTitle')}
                  </label>
                  <input
                    type="text"
                    disabled={intervention.stage !== 'signature'}
                    value={intervention.clientSignerRole}
                    onChange={(e) =>
                      onUpdateIntervention(intervention.id, (prev) => ({
                        ...prev,
                        clientSignerRole: e.target.value,
                      }))
                    }
                    placeholder="Directeur Technique"
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] disabled:bg-[#F8FAFC]"
                  />
                </div>
              </div>

              <SignaturePad
                value={intervention.signatureDataUrl}
                disabled={intervention.stage !== 'signature'}
                signerName={intervention.clientSignerName}
                signedAt={intervention.signedAt}
                signatureHash={intervention.signatureHash}
                onChange={(dataUrl) => {
                  if (intervention.stage !== 'signature') return;
                  onUpdateIntervention(intervention.id, (prev) => ({
                    ...prev,
                    signatureDataUrl: dataUrl,
                  }));
                }}
              />

              {intervention.stage === 'signature' && (
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleValidateSignature}
                    className="rounded-md bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#16345E]"
                  >
                    {t('wf.btnValidateSig')}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STAGE 7 : FACTURATION */}
          {viewedStage === 'facturation' && (
            <div className="space-y-4 text-xs">
              <div className="rounded-md border border-[#E2E8F0] overflow-hidden">
                <table className="w-full text-start text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">{t('wf.billableItem')}</th>
                      <th className="px-4 py-2.5 font-medium">{t('wf.detailCol')}</th>
                      <th className="px-4 py-2.5 font-medium text-end">
                        {t('docs.subtotal')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    <tr>
                      <td className="px-4 py-2.5 font-medium text-[#0F172A]">
                        {t('wf.laborLine')}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#64748B]">
                        {intervention.laborHours} h &times;{' '}
                        {formatMoney(intervention.hourlyRateXof)}
                      </td>
                      <td className="px-4 py-2.5 text-end font-mono tabular-nums">
                        {formatMoney(laborTotalXof)}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-medium text-[#0F172A]">
                        {t('wf.partsLine')}
                      </td>
                      <td className="px-4 py-2.5 text-[#64748B]">
                        {intervention.partsUsed.length}
                      </td>
                      <td className="px-4 py-2.5 text-end font-mono tabular-nums">
                        {formatMoney(partsTotalXof)}
                      </td>
                    </tr>
                    <tr className="bg-[#F8FAFC]">
                      <td className="px-4 py-2.5 text-[#475569]" colSpan={2}>
                        {t('docs.subtotal')}
                      </td>
                      <td className="px-4 py-2.5 text-end font-mono font-medium tabular-nums">
                        {formatMoney(subtotalXof)}
                      </td>
                    </tr>
                    <tr className="bg-[#F8FAFC]">
                      <td className="px-4 py-2.5 text-[#475569]" colSpan={2}>
                        {t('docs.tax')}
                      </td>
                      <td className="px-4 py-2.5 text-end font-mono tabular-nums">
                        {formatMoney(taxXof)}
                      </td>
                    </tr>
                    <tr>
                      <td
                        className="px-4 py-3 font-semibold text-[#0F172A]"
                        colSpan={2}
                      >
                        {t('docs.totalTtc')}
                      </td>
                      <td className="px-4 py-3 text-end font-mono text-sm font-semibold text-[#D95200] tabular-nums">
                        {formatMoney(totalTtcXof)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {intervention.invoiceNumber ? (
                <div className="rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 flex items-center justify-between">
                  <div className="text-[#166534] font-medium">
                    {intervention.invoiceNumber} · {intervention.invoicedAt} ·{' '}
                    {intervention.clientName}
                  </div>
                  <span className="font-mono font-semibold text-[#166534]">
                    {t('common.issued')}
                  </span>
                </div>
              ) : (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleGenerateInvoice}
                    className="rounded-md bg-[#0F766E] px-4 py-2 text-xs font-medium text-white hover:bg-[#0D625B]"
                  >
                    {t('wf.emitInvoiceBtn')} ({formatMoney(totalTtcXof)})
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Summary & Audit Trail */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 space-y-3 text-xs">
            <h3 className="font-display text-sm font-semibold text-[#0F172A]">
              {t('wf.woDetails')}
            </h3>
            <dl className="space-y-2.5 pt-1">
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">{t('common.equipment')}</dt>
                <dd className="font-medium text-[#0F172A] text-end">
                  {intervention.equipmentName}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">Tag</dt>
                <dd className="font-mono text-[#0F172A]">
                  {intervention.assetTag}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">{t('common.technician')}</dt>
                <dd className="font-medium text-[#0F172A]">
                  {intervention.technicianName}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">{t('common.slaDeadline')}</dt>
                <dd className="font-mono text-[#0F172A]">
                  {intervention.slaDeadline}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64748B]">GPS</dt>
                <dd className="font-mono text-[11px] text-[#0F766E] text-end tabular-nums">
                  {formatCoords(
                    intervention.gpsArrival ??
                      intervention.gpsDeparture ??
                      intervention.siteCoordinates ??
                      resolveSiteCoordinates(intervention.siteCity),
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                <dt className="text-[#64748B]">{t('wf.currentTotalTtc')}</dt>
                <dd className="font-mono font-semibold text-[#D95200] tabular-nums">
                  {formatMoney(totalTtcXof)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 space-y-3 text-xs">
            <h3 className="font-display text-sm font-semibold text-[#0F172A]">
              {t('wf.journalTitle')}
            </h3>
            <div className="divide-y divide-[#E2E8F0]">
              {intervention.auditTrail.map((ev, idx) => (
                <div key={`${ev.stage}-${idx}`} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                  <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                    <span className="font-mono text-[#D95200]">
                      {stageI18n[ev.stage]?.short ?? ev.stage}
                    </span>
                    <span className="tabular-nums">{ev.timestamp}</span>
                  </div>
                  <div className="font-medium text-[#0F172A]">{ev.note}</div>
                  <div className="text-[#64748B]">{ev.actor}</div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
