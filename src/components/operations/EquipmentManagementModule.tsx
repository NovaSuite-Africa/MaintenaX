import {
  ArrowLeft,
  Calendar,
  Cpu,
  Download,
  History,
  MapPin,
  Plus,
  Printer,
  Search,
  Wrench,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { formatCoords, resolveSiteCoordinates } from '../../core/gps';
import { useI18n } from '../../core/i18n/I18nContext';
import type {
  ScopedClient,
  ScopedEquipment,
  ScopedHistory,
  ScopedIntervention,
  TenantCompanyRecord,
} from '../../core/saas-store';
import type { ClientEquipmentItem } from '../../data/clients-data';
import type { WorkflowIntervention } from '../../data/interventions-workflow-data';
import {
  buildBrandedInterventionReportHtml,
  downloadPdfFromBrandedHtml,
  printHtmlAsPdf,
} from '../../utils/document-generator';

interface EquipmentManagementModuleProps {
  company: TenantCompanyRecord;
  clients: ScopedClient[];
  equipments: ScopedEquipment[];
  interventions: ScopedIntervention[];
  history: ScopedHistory[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onAddEquipment?: (eq: Omit<ScopedEquipment, 'companyId'>) => void;
  onUpdateEquipment?: (
    equipmentId: string,
    updates: Partial<
      Pick<
        ClientEquipmentItem,
        'status' | 'meterReading' | 'nextPreventiveDate' | 'location'
      >
    >,
  ) => void;
  onDeleteEquipment?: (equipmentId: string) => void;
  onOpenWorkflow?: (interventionId: string) => void;
}

export function EquipmentManagementModule({
  company,
  clients,
  equipments,
  interventions,
  history,
  searchQuery,
  onSearchChange,
  onAddEquipment,
  onUpdateEquipment,
  onDeleteEquipment,
  onOpenWorkflow,
}: EquipmentManagementModuleProps) {
  const { t, lang, translateValue } = useI18n();

  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string | null>(
    null,
  );
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add equipment form state
  const [clientId, setClientId] = useState<string>(clients[0]?.id ?? '');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Production Énergie');
  const [location, setLocation] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [model, setModel] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [criticality, setCriticality] =
    useState<ClientEquipmentItem['criticality']>('Critique');

  // Passport edit drafts
  const [meterDraft, setMeterDraft] = useState('');
  const [nextPrevDraft, setNextPrevDraft] = useState('');

  const selectedEquipment =
    equipments.find((e) => e.id === selectedEquipmentId) ?? null;

  const filteredEquipments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return equipments.filter((eq) => {
      const statusOk = statusFilter === 'all' || eq.status === statusFilter;
      const queryOk =
        !q ||
        eq.name.toLowerCase().includes(q) ||
        eq.assetTag.toLowerCase().includes(q) ||
        eq.category.toLowerCase().includes(q) ||
        eq.location.toLowerCase().includes(q) ||
        (eq.manufacturer ?? '').toLowerCase().includes(q) ||
        (eq.serialNumber ?? '').toLowerCase().includes(q);
      return statusOk && queryOk;
    });
  }, [equipments, searchQuery, statusFilter]);

  const handleOpenPassport = (eq: ScopedEquipment) => {
    setSelectedEquipmentId(eq.id);
    setMeterDraft(eq.meterReading);
    setNextPrevDraft(eq.nextPreventiveDate ?? '2027-01-15');
  };

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!onAddEquipment || !name.trim()) return;
    const targetClient =
      clients.find((c) => c.id === clientId) ?? clients[0] ?? null;
    const city = targetClient?.city ?? company.city;
    const coords = resolveSiteCoordinates(city);
    const seq = Math.floor(100 + Math.random() * 899);
    const tag = `EQ-${city.slice(0, 3).toUpperCase()}-0${seq}`;

    const now = new Date();
    const todayIso = now.toISOString().slice(0, 10);
    const todayFr = now.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const nextQuarterIso = new Date(now.getTime() + 90 * 86400000)
      .toISOString()
      .slice(0, 10);
    const warrantyIso = `${now.getFullYear() + 2}-${todayIso.slice(5)}`;

    onAddEquipment({
      id: `eq-${Date.now()}`,
      clientId: targetClient?.id ?? '',
      assetTag: tag,
      name: name.trim(),
      category: category.trim() || 'Équipement Industriel',
      location: location.trim() || `${city} · Site Principal`,
      criticality,
      status: 'Opérationnel',
      lastServiceDate: todayFr,
      meterReading: '0 h',
      manufacturer: manufacturer.trim() || 'Atlas / OEM',
      model: model.trim() || 'Serie Pro',
      serialNumber: serialNumber.trim() || `SN-${Date.now().toString().slice(-6)}`,
      installDate: todayIso,
      warrantyUntil: warrantyIso,
      nextPreventiveDate: nextQuarterIso,
      siteCoords: { lat: coords.lat, lng: coords.lng },
    });

    setName('');
    setLocation('');
    setManufacturer('');
    setModel('');
    setSerialNumber('');
    setShowAddForm(false);
  };

  const handleInterventionPdf = (
    wo: ScopedIntervention,
    mode: 'preview' | 'download',
  ) => {
    const html = buildBrandedInterventionReportHtml(
      wo as WorkflowIntervention,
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
    const filename = `rapport-${wo.reference.toLowerCase()}`;
    if (mode === 'preview') {
      printHtmlAsPdf(html, {
        title: `${t('wf.pdfReportTitle')} · ${wo.reference}`,
        filename,
        company,
      });
    } else {
      downloadPdfFromBrandedHtml(`${filename}.pdf`, html, company);
    }
  };

  // Passport & Maintenance History Detail View
  if (selectedEquipment) {
    const linkedClient = clients.find(
      (c) => c.id === selectedEquipment.clientId,
    );
    const linkedInterventions = interventions.filter(
      (wo) =>
        wo.assetTag.toLowerCase() ===
          selectedEquipment.assetTag.toLowerCase() ||
        wo.equipmentName.toLowerCase() === selectedEquipment.name.toLowerCase(),
    );
    const linkedHistory = history.filter(
      (h) =>
        (h.equipmentTag &&
          h.equipmentTag.toLowerCase() ===
            selectedEquipment.assetTag.toLowerCase()) ||
        h.reference.toLowerCase() === selectedEquipment.assetTag.toLowerCase() ||
        h.summary
          .toLowerCase()
          .includes(selectedEquipment.name.toLowerCase().slice(0, 12)),
    );

    const coords =
      selectedEquipment.siteCoords ??
      resolveSiteCoordinates(linkedClient?.city ?? company.city);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedEquipmentId(null)}
            className="inline-flex items-center gap-2 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC]"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{t('equip.backToFleet')}</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-[#64748B]">
            <span className="font-mono font-semibold text-[#D95200]">
              {selectedEquipment.assetTag}
            </span>
            <span>·</span>
            <span className="font-medium text-[#0F172A]">
              {linkedClient?.name ?? company.name}
            </span>
          </div>
        </div>

        <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[#E2E8F0] pb-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-[#D95200]">
                <Cpu className="h-4 w-4" />
                <span>{selectedEquipment.assetTag}</span>
                <span className="text-[#94A3B8]">·</span>
                <span className="text-[#475569]">
                  {selectedEquipment.category}
                </span>
              </div>
              <h2 className="mt-1 font-display text-lg font-bold text-[#0F172A]">
                {selectedEquipment.name}
              </h2>
              <p className="text-xs text-[#64748B] flex items-center gap-1.5 mt-0.5">
                <MapPin className="h-3.5 w-3.5 text-[#0F766E]" />
                <span>
                  {selectedEquipment.location} · {formatCoords(coords)}
                </span>
              </p>
            </div>

            {onUpdateEquipment && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={t('common.state')}
                  value={selectedEquipment.status}
                  onChange={(e) =>
                    onUpdateEquipment(selectedEquipment.id, {
                      status: e.target
                        .value as ClientEquipmentItem['status'],
                    })
                  }
                  className="rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
                >
                  <option value="Opérationnel">
                    {t('common.operational')}
                  </option>
                  <option value="En maintenance">
                    {t('equip.statusMaintenance')}
                  </option>
                  <option value="Hors service">
                    {t('common.outOfService')}
                  </option>
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
            <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="text-[#64748B]">{t('equip.manufacturer')}</div>
              <div className="mt-1 font-medium text-[#0F172A]">
                {selectedEquipment.manufacturer ?? '—'}
              </div>
            </div>
            <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="text-[#64748B]">{t('equip.model')}</div>
              <div className="mt-1 font-mono font-medium text-[#0F172A]">
                {selectedEquipment.model ?? '—'}
              </div>
            </div>
            <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="text-[#64748B]">{t('equip.serialNo')}</div>
              <div className="mt-1 font-mono font-medium text-[#0F172A]">
                {selectedEquipment.serialNumber ?? '—'}
              </div>
            </div>
            <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="text-[#64748B]">{t('equip.installDate')}</div>
              <div className="mt-1 font-mono text-[#0F172A]">
                {selectedEquipment.installDate ?? '—'}
              </div>
            </div>
            <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="text-[#64748B]">{t('equip.warrantyUntil')}</div>
              <div className="mt-1 font-mono text-[#0F172A]">
                {selectedEquipment.warrantyUntil ?? '—'}
              </div>
            </div>
            <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <div className="text-[#64748B]">{t('common.criticality')}</div>
              <div className="mt-1 font-medium text-[#D95200]">
                {selectedEquipment.criticality}
              </div>
            </div>
          </div>

          {onUpdateEquipment && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-[#334155] whitespace-nowrap">
                  {t('common.meter')} :
                </label>
                <input
                  type="text"
                  value={meterDraft}
                  onChange={(e) => setMeterDraft(e.target.value)}
                  className="flex-1 rounded-md border border-[#CBD5E1] px-2.5 py-1.5 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEquipment(selectedEquipment.id, {
                      meterReading: meterDraft,
                    })
                  }
                  className="rounded-md bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#16345E]"
                >
                  {t('common.save')}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-[#334155] whitespace-nowrap flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-[#D95200]" />
                  <span>{t('equip.nextPreventive')} :</span>
                </label>
                <input
                  type="date"
                  value={nextPrevDraft}
                  onChange={(e) => setNextPrevDraft(e.target.value)}
                  className="flex-1 rounded-md border border-[#CBD5E1] px-2.5 py-1.5 font-mono text-xs focus:border-[#FF6B00] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEquipment(selectedEquipment.id, {
                      nextPreventiveDate: nextPrevDraft,
                    })
                  }
                  className="rounded-md bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#16345E]"
                >
                  {t('common.save')}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Linked Work Orders + Signed PDF Reports */}
        <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
          <div className="border-b border-[#DDE3EA] px-5 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-[#D95200]" />
              <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                {t('equip.linkedWorkOrders')} ({linkedInterventions.length})
              </h3>
            </div>
          </div>

          {linkedInterventions.length === 0 ? (
            <div className="p-6 text-xs text-[#64748B]">
              {t('equip.noLinkedWo')}
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {linkedInterventions.map((wo) => (
                <div
                  key={wo.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-[#F8FAFC]"
                >
                  <div className="space-y-0.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-[#D95200]">
                        {wo.reference}
                      </span>
                      <span className="text-[#94A3B8]">·</span>
                      <span className="font-medium text-[#0F172A]">
                        {wo.title}
                      </span>
                      <span className="text-[#94A3B8]">·</span>
                      <span className="text-[#475569]">
                        {translateValue(wo.status)}
                      </span>
                    </div>
                    <div className="text-[#64748B]">
                      {wo.technicianName} · {wo.scheduledSlot}
                      {wo.diagnosisNotes ? ` · ${wo.diagnosisNotes}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleInterventionPdf(wo, 'preview')}
                      className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:border-[#FF6B00]"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>{t('wf.previewPdfBtn')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInterventionPdf(wo, 'download')}
                      className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:border-[#FF6B00]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>PDF</span>
                    </button>
                    {onOpenWorkflow && (
                      <button
                        type="button"
                        onClick={() => onOpenWorkflow(wo.id)}
                        className="rounded bg-[#0B1F3A] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#16345E]"
                      >
                        {t('wf.openBtn')}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Chronological Maintenance History Log */}
        <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
          <div className="border-b border-[#DDE3EA] px-5 py-4 flex items-center gap-2">
            <History className="h-4 w-4 text-[#0F766E]" />
            <h3 className="font-display text-sm font-semibold text-[#0F172A]">
              {t('equip.historyLogTitle')} ({linkedHistory.length})
            </h3>
          </div>
          {linkedHistory.length === 0 ? (
            <div className="p-6 text-xs text-[#64748B]">
              {t('equip.noHistory')}
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {linkedHistory.map((item) => (
                <div
                  key={item.id}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-[#0B1F3A]">
                        {item.reference}
                      </span>
                      <span className="text-[#94A3B8]">·</span>
                      <span className="text-[#D95200] font-medium">
                        {item.category}
                      </span>
                      <span className="text-[#94A3B8]">·</span>
                      <span className="text-[#64748B]">{item.date}</span>
                    </div>
                    <div className="text-[#0F172A]">{item.summary}</div>
                    <div className="text-[#64748B]">{item.actor}</div>
                  </div>
                  <div className="font-medium text-[#0F766E] shrink-0">
                    {item.outcome}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // Fleet Overview & Register
  const operationalCount = equipments.filter(
    (e) => e.status === 'Opérationnel',
  ).length;
  const maintenanceCount = equipments.filter(
    (e) => e.status === 'En maintenance',
  ).length;
  const outOfServiceCount = equipments.filter(
    (e) => e.status === 'Hors service',
  ).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
          <div className="text-xs text-[#64748B]">
            {t('ops.supervisedFleet')}
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
            {equipments.length}
          </div>
        </div>
        <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
          <div className="text-xs text-[#64748B]">{t('common.operational')}</div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0F766E] tabular-nums">
            {operationalCount}
          </div>
        </div>
        <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
          <div className="text-xs text-[#64748B]">
            {t('equip.statusMaintenance')}
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#D97706] tabular-nums">
            {maintenanceCount}
          </div>
        </div>
        <div className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
          <div className="text-xs text-[#64748B]">
            {t('common.outOfService')}
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#B91C1C] tabular-nums">
            {outOfServiceCount}
          </div>
        </div>
      </div>

      {/* Filters & Add button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute start-3 h-3.5 w-3.5 text-[#64748B]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t('ops.searchAssetsPlaceholder')}
              className="w-64 sm:w-80 rounded-md border border-[#CBD5E1] bg-white py-2 ps-8 pe-3 text-xs focus:border-[#FF6B00] focus:outline-none"
            />
          </div>

          <select
            aria-label={t('common.state')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
          >
            <option value="all">{t('common.allFem')}</option>
            <option value="Opérationnel">{t('common.operational')}</option>
            <option value="En maintenance">{t('equip.statusMaintenance')}</option>
            <option value="Hors service">{t('common.outOfService')}</option>
          </select>
        </div>

        {onAddEquipment && (
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1F3A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#16345E]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t('equip.addBtn')}</span>
          </button>
        )}
      </div>

      {showAddForm && onAddEquipment && (
        <form
          onSubmit={handleCreateSubmit}
          className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 space-y-4 text-xs"
        >
          <div className="font-display text-sm font-semibold text-[#0F172A]">
            {t('equip.newTitle')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="rounded-md border border-[#CBD5E1] bg-white px-3 py-2"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('equip.namePlaceholder')}
              className="rounded-md border border-[#CBD5E1] px-3 py-2"
            />
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder={t('equip.categoryPlaceholder')}
              className="rounded-md border border-[#CBD5E1] px-3 py-2"
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={t('equip.locationPlaceholder')}
              className="rounded-md border border-[#CBD5E1] px-3 py-2"
            />
            <input
              type="text"
              value={manufacturer}
              onChange={(e) => setManufacturer(e.target.value)}
              placeholder={t('equip.manufacturer')}
              className="rounded-md border border-[#CBD5E1] px-3 py-2"
            />
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={t('equip.model')}
              className="rounded-md border border-[#CBD5E1] px-3 py-2"
            />
            <input
              type="text"
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
              placeholder={t('equip.serialNo')}
              className="rounded-md border border-[#CBD5E1] px-3 py-2"
            />
            <select
              value={criticality}
              onChange={(e) =>
                setCriticality(
                  e.target.value as ClientEquipmentItem['criticality'],
                )
              }
              className="rounded-md border border-[#CBD5E1] bg-white px-3 py-2"
            >
              <option value="Critique">Critique</option>
              <option value="Haute">Haute</option>
              <option value="Standard">Standard</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-md border border-[#CBD5E1] px-3 py-1.5 text-xs font-medium text-[#334155]"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#FF6B00] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#E05800]"
            >
              {t('common.save')}
            </button>
          </div>
        </form>
      )}

      <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
        <div className="border-b border-[#DDE3EA] px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              {t('ops.supervisedFleet')} ({filteredEquipments.length})
            </h2>
            <p className="text-xs text-[#64748B]">{t('equip.fleetHint')}</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
              <tr>
                <th className="px-4 py-3 font-medium">{t('common.reference')}</th>
                <th className="px-4 py-3 font-medium">{t('common.equipment')}</th>
                <th className="px-4 py-3 font-medium">{t('equip.manufacturer')} / {t('equip.serialNo')}</th>
                <th className="px-4 py-3 font-medium">{t('common.location')}</th>
                <th className="px-4 py-3 font-medium">{t('equip.nextPreventive')}</th>
                <th className="px-4 py-3 font-medium">{t('common.meter')}</th>
                <th className="px-4 py-3 font-medium">{t('common.state')}</th>
                <th className="px-4 py-3 font-medium text-end">{t('common.action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredEquipments.map((eq) => (
                <tr
                  key={eq.id}
                  onClick={() => handleOpenPassport(eq)}
                  className="cursor-pointer hover:bg-[#F8FAFC] transition-colors"
                >
                  <td className="px-4 py-3 font-mono font-medium text-[#D95200] whitespace-nowrap">
                    {eq.assetTag}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#0F172A]">{eq.name}</div>
                    <div className="text-[#64748B]">
                      {eq.category} · {eq.criticality}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-[#0F172A]">
                      {eq.manufacturer ?? '—'} {eq.model ?? ''}
                    </div>
                    <div className="font-mono text-[11px] text-[#64748B]">
                      {eq.serialNumber ?? '—'}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#475569]">{eq.location}</td>
                  <td className="px-4 py-3 font-mono text-[#334155] whitespace-nowrap">
                    {eq.nextPreventiveDate ?? '—'}
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums text-[#334155] whitespace-nowrap">
                    {eq.meterReading}
                  </td>
                  <td className="px-4 py-3 font-medium whitespace-nowrap">
                    <span
                      className={
                        eq.status === 'Opérationnel'
                          ? 'text-[#0F766E]'
                          : eq.status === 'Hors service'
                            ? 'text-[#B91C1C]'
                            : 'text-[#B45309]'
                      }
                    >
                      {translateValue(eq.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-end whitespace-nowrap space-x-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenPassport(eq);
                      }}
                      className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#0B1F3A] hover:border-[#FF6B00] hover:text-[#D95200]"
                    >
                      {t('equip.openPassport')}
                    </button>
                    {onDeleteEquipment && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteEquipment(eq.id);
                        }}
                        className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-1 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]"
                      >
                        {t('common.delete')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
