import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';
import { resolveSiteCoordinates } from '../../core/gps';
import {
  EnterpriseIntervention,
  EnterpriseTechnician,
  InterventionPriority,
  InterventionType,
} from '../../data/enterprise-dashboard-data';

interface NewInterventionModalProps {
  open: boolean;
  technicians: EnterpriseTechnician[];
  onClose: () => void;
  onCreate: (item: EnterpriseIntervention) => void;
}

export function NewInterventionModal({
  open,
  technicians,
  onClose,
  onCreate,
}: NewInterventionModalProps) {
  const { t, translateValue } = useI18n();
  const { currency } = useCurrency();

  const [clientName, setClientName] = useState('Brasserie SOBOA');
  const [siteCity, setSiteCity] = useState('Dakar');
  const [equipmentName, setEquipmentName] = useState('Groupe Froid Carrier 30XA');
  const [title, setTitle] = useState('');
  const [interventionType, setInterventionType] =
    useState<InterventionType>('Corrective');
  const [priority, setPriority] = useState<InterventionPriority>('Haute');
  const [technicianId, setTechnicianId] = useState<string>('tech-4');
  const [scheduledDate, setScheduledDate] = useState<string>('2026-12-16');
  const [scheduledHour, setScheduledHour] = useState<number>(14);
  const [estimatedRevenueXof, setEstimatedRevenueXof] = useState('1250000');

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    const assignedTech = technicians.find((tech) => tech.id === technicianId);
    const randomNum = Math.floor(421 + Math.random() * 500);
    const revenue = Math.max(0, Number(estimatedRevenueXof) || 0);
    const cityClean = siteCity.trim() || 'Dakar';
    const coords = resolveSiteCoordinates(cityClean);
    const dayLabel =
      scheduledDate === '2026-12-16'
        ? 'Aujourd’hui'
        : scheduledDate === '2026-12-17'
          ? 'Demain'
          : scheduledDate;

    onCreate({
      id: `int-${Date.now()}`,
      reference: `INT-2026-0${randomNum}`,
      title: cleanTitle,
      clientName: clientName.trim() || 'Client Industriel',
      siteCity: cityClean,
      equipmentName: equipmentName.trim() || 'Équipement principal',
      assetTag: `EQ-${cityClean.slice(0, 3).toUpperCase()}-0${randomNum}`,
      interventionType,
      priority,
      status: assignedTech ? 'Planifiée' : 'Ouverte',
      technicianId: assignedTech ? assignedTech.id : null,
      technicianName: assignedTech ? assignedTech.fullName : 'Non affecté',
      slaDeadline: priority === 'Urgente' ? 'Aujourd’hui 19:00' : 'Demain 17:00',
      scheduledSlot: assignedTech
        ? `${dayLabel} ${String(scheduledHour).padStart(2, '0')}:00`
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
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
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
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
              value={equipmentName}
              onChange={(e) => setEquipmentName(e.target.value)}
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
                step={10000}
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
              <select
                id="int-date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              >
                <option value="2026-12-16">2026-12-16</option>
                <option value="2026-12-17">2026-12-17</option>
                <option value="2026-12-18">2026-12-18</option>
              </select>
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
