import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useCurrency } from '../../core/CurrencyContext';
import { resolveSiteCoordinates } from '../../core/gps';
import { useI18n } from '../../core/i18n/I18nContext';
import type { ScopedClient, ScopedEquipment } from '../../core/saas-store';
import {
  EnterpriseIntervention,
  EnterpriseTechnician,
  InterventionPriority,
  InterventionType,
} from '../../data/enterprise-dashboard-data';

interface NewInterventionModalProps {
  open: boolean;
  technicians: EnterpriseTechnician[];
  clients?: ScopedClient[];
  equipments?: ScopedEquipment[];
  defaultCity?: string;
  onClose: () => void;
  onCreate: (
    item: EnterpriseIntervention & { clientId?: string | null; equipmentId?: string | null },
  ) => void;
}

export function NewInterventionModal({
  open,
  technicians,
  clients = [],
  equipments = [],
  defaultCity = 'Conakry',
  onClose,
  onCreate,
}: NewInterventionModalProps) {
  const { t, translateValue } = useI18n();
  const { currency } = useCurrency();

  const todayIso = new Date().toISOString().slice(0, 10);

  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [clientName, setClientName] = useState('');
  const [siteCity, setSiteCity] = useState(defaultCity);
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string>('');
  const [equipmentName, setEquipmentName] = useState('');
  const [title, setTitle] = useState('');
  const [interventionType, setInterventionType] =
    useState<InterventionType>('Corrective');
  const [priority, setPriority] = useState<InterventionPriority>('Haute');
  const [technicianId, setTechnicianId] = useState<string>('');
  const [scheduledDate, setScheduledDate] = useState<string>(todayIso);
  const [scheduledHour, setScheduledHour] = useState<number>(14);
  const [estimatedRevenueXof, setEstimatedRevenueXof] = useState('0');

  if (!open) return null;

  const handleSelectClient = (cid: string) => {
    setSelectedClientId(cid);
    const cli = clients.find((c) => c.id === cid);
    if (cli) {
      setClientName(cli.name);
      setSiteCity(cli.city || defaultCity);
    }
  };

  const handleSelectEquipment = (eid: string) => {
    setSelectedEquipmentId(eid);
    const eq = equipments.find((e) => e.id === eid);
    if (eq) {
      setEquipmentName(eq.name);
      if (!selectedClientId && eq.clientId) {
        const cli = clients.find((c) => c.id === eq.clientId);
        if (cli) {
          setSelectedClientId(cli.id);
          setClientName(cli.name);
          setSiteCity(cli.city || defaultCity);
        }
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    const assignedTech = technicians.find((tech) => tech.id === technicianId);
    const linkedEq = equipments.find((eq) => eq.id === selectedEquipmentId);
    const yr = new Date().getFullYear();
    const randomNum = Math.floor(100 + Math.random() * 899);
    const revenue = Math.max(0, Number(estimatedRevenueXof) || 0);
    const cityClean = siteCity.trim() || defaultCity;
    const coords = linkedEq?.siteCoords ?? resolveSiteCoordinates(cityClean);

    onCreate({
      id: `int-${Date.now()}`,
      reference: `INT-${yr}-0${randomNum}`,
      title: cleanTitle,
      clientId: selectedClientId || linkedEq?.clientId || null,
      equipmentId: selectedEquipmentId || null,
      clientName: clientName.trim() || 'Client Industriel',
      siteCity: cityClean,
      equipmentName: equipmentName.trim() || 'Équipement principal',
      assetTag:
        linkedEq?.assetTag ||
        `EQ-${cityClean.slice(0, 3).toUpperCase()}-0${randomNum}`,
      interventionType,
      priority,
      status: assignedTech ? 'Planifiée' : 'Ouverte',
      technicianId: assignedTech ? assignedTech.id : null,
      technicianName: assignedTech ? assignedTech.fullName : 'Non affecté',
      slaDeadline:
        priority === 'Urgente' ? `${todayIso} 19:00` : `${scheduledDate} 17:00`,
      scheduledSlot: assignedTech
        ? `${scheduledDate} ${String(scheduledHour).padStart(2, '0')}:00`
        : 'À dispatcher',
      scheduledDate,
      scheduledHour,
      estimatedDurationHours: 2,
      siteCoordinates: {
        lat: coords.lat,
        lng: coords.lng,
        addressLabel: `${clientName.trim() || 'Site'} · ${cityClean}`,
      },
      estimatedRevenueXof: revenue,
    });

    setTitle('');
    onClose();
  };

  const clientEquipments = selectedClientId
    ? equipments.filter((e) => e.clientId === selectedClientId)
    : equipments;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-intervention-title"
    >
      <div
        className="fixed inset-0 bg-[#0F172A]/45"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-lg rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DDE3EA] flex items-center justify-between">
          <div>
            <h2
              id="new-intervention-title"
              className="font-display text-base font-semibold text-[#0F172A]"
            >
              {t('modal.woTitle')}
            </h2>
            <p className="text-xs text-[#64748B]">{t('modal.woSubtitle')}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="rounded p-1.5 text-[#64748B] hover:bg-[#F1F5F9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-4 text-xs max-h-[85vh] overflow-y-auto"
        >
          <div className="space-y-1.5">
            <label
              htmlFor="int-title"
              className="block font-medium text-[#334155]"
            >
              {t('modal.woSubject')}
            </label>
            <input
              id="int-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('modal.woSubjectPlaceholder')}
              className="w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
            />
          </div>

          {clients.length > 0 && (
            <div className="space-y-1.5">
              <label
                htmlFor="int-client-select"
                className="block font-medium text-[#334155]"
              >
                Client enregistré
              </label>
              <select
                id="int-client-select"
                value={selectedClientId}
                onChange={(e) => handleSelectClient(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              >
                <option value="">Saisie libre / Nouveau site</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.city})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="int-client"
                className="block font-medium text-[#334155]"
              >
                {t('docs.client')}
              </label>
              <input
                id="int-client"
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Nom du client"
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="int-city"
                className="block font-medium text-[#334155]"
              >
                {t('modal.woCity')}
              </label>
              <input
                id="int-city"
                type="text"
                value={siteCity}
                onChange={(e) => setSiteCity(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
          </div>

          {clientEquipments.length > 0 && (
            <div className="space-y-1.5">
              <label
                htmlFor="int-equipment-select"
                className="block font-medium text-[#334155]"
              >
                Équipement du parc
              </label>
              <select
                id="int-equipment-select"
                value={selectedEquipmentId}
                onChange={(e) => handleSelectEquipment(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              >
                <option value="">Saisie libre</option>
                {clientEquipments.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.assetTag} · {eq.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="int-equipment"
              className="block font-medium text-[#334155]"
            >
              {t('modal.woEquipment')}
            </label>
            <input
              id="int-equipment"
              type="text"
              required
              value={equipmentName}
              onChange={(e) => setEquipmentName(e.target.value)}
              placeholder="Ex : Groupe électrogène 500 kVA"
              className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="int-type"
                className="block font-medium text-[#334155]"
              >
                {t('modal.woType')}
              </label>
              <select
                id="int-type"
                value={interventionType}
                onChange={(e) =>
                  setInterventionType(e.target.value as InterventionType)
                }
                className="w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              >
                <option value="Corrective">Corrective</option>
                <option value="Préventive">Préventive</option>
                <option value="Inspection">Inspection</option>
                <option value="Urgence">Urgence</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="int-priority"
                className="block font-medium text-[#334155]"
              >
                {t('modal.woSlaPriority')}
              </label>
              <select
                id="int-priority"
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as InterventionPriority)
                }
                className="w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              >
                <option value="Urgente">{t('common.urgent')}</option>
                <option value="Haute">{t('common.high')}</option>
                <option value="Normale">{t('common.normal')}</option>
                <option value="Basse">{t('common.low')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="int-tech"
                className="block font-medium text-[#334155]"
              >
                {t('modal.woAssignedTech')}
              </label>
              <select
                id="int-tech"
                value={technicianId}
                onChange={(e) => setTechnicianId(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              >
                <option value="">{t('modal.woUnassigned')}</option>
                {technicians.map((tech) => (
                  <option key={tech.id} value={tech.id}>
                    {tech.fullName} — {translateValue(tech.status)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="int-amount"
                className="block font-medium text-[#334155]"
              >
                {t('modal.woEstAmount')} ({currency})
              </label>
              <input
                id="int-amount"
                type="number"
                min={0}
                step={1000}
                value={estimatedRevenueXof}
                onChange={(e) => setEstimatedRevenueXof(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="int-date"
                className="block font-medium text-[#334155]"
              >
                {t('plan.dateLabel')}
              </label>
              <input
                id="int-date"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="int-hour"
                className="block font-medium text-[#334155]"
              >
                {t('plan.slotHourLabel')}
              </label>
              <select
                id="int-hour"
                value={scheduledHour}
                onChange={(e) => setScheduledHour(Number(e.target.value))}
                className="w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              >
                <option value={8}>08:00</option>
                <option value={10}>10:00</option>
                <option value={12}>12:00</option>
                <option value={14}>14:00</option>
                <option value={16}>16:00</option>
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-[#DDE3EA] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC]"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#0B1F3A] px-4 py-2 text-xs font-medium text-white hover:bg-[#16345E]"
            >
              {t('modal.woSaveBtn')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
