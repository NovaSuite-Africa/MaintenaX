import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useI18n } from '../../core/i18n/I18nContext';
import {
  ClientStatus,
  EnterpriseClientRecord,
} from '../../data/clients-data';

interface NewClientModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (client: EnterpriseClientRecord) => void;
}

export function NewClientModal({
  open,
  onClose,
  onCreate,
}: NewClientModalProps) {
  const { t } = useI18n();

  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('Industrie & Énergie');
  const [city, setCity] = useState('Conakry');
  const [country, setCountry] = useState('Guinée');
  const [address, setAddress] = useState('');
  const [taxId, setTaxId] = useState('');
  const [status, setStatus] = useState<ClientStatus>('Actif');
  const [contactName, setContactName] = useState('');
  const [contactRole, setContactRole] = useState('Directeur Technique');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [accountNotes, setAccountNotes] = useState('');

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;

    const seq = Math.floor(100 + Math.random() * 899);
    const yr = new Date().getFullYear();
    const todayStr = new Date().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    onCreate({
      id: `cli-${Date.now()}`,
      code: `CLI-${yr}-${seq}`,
      name: cleanName,
      industry: industry.trim() || 'Industrie',
      city: city.trim() || 'Conakry',
      country: country.trim() || 'Guinée',
      address: address.trim() || 'Zone Industrielle',
      taxId: taxId.trim() || `NIF-${seq}410`,
      status,
      primaryContact: {
        name: contactName.trim() || 'Contact Principal',
        role: contactRole.trim() || 'Responsable Technique',
        email: contactEmail.trim() || '',
        phone: contactPhone.trim() || '+224',
      },
      totalRevenueYtdXof: 0,
      openBalanceXof: 0,
      slaScorePct: 100,
      createdAt: todayStr,
      accountNotes:
        accountNotes.trim() ||
        'Compte client B2B enregistré dans MaintenaX.',
    });

    setName('');
    setAddress('');
    setTaxId('');
    setContactName('');
    setContactEmail('');
    setContactPhone('');
    setAccountNotes('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-client-modal-title"
    >
      <div
        className="fixed inset-0 bg-[#0F172A]/45"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-xl rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DDE3EA] flex items-center justify-between">
          <div>
            <h2
              id="new-client-modal-title"
              className="font-display text-base font-semibold text-[#0F172A]"
            >
              {t('clients.newModalTitle')}
            </h2>
            <p className="text-xs text-[#64748B]">{t('clients.newModalSub')}</p>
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="cli-name" className="block font-medium text-[#334155]">
                {t('clients.newModalName')}
              </label>
              <input
                id="cli-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex : SENELEC Production"
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cli-industry" className="block font-medium text-[#334155]">
                {t('clients.newModalSector')}
              </label>
              <input
                id="cli-industry"
                type="text"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="cli-city" className="block font-medium text-[#334155]">
                {t('register.city')}
              </label>
              <input
                id="cli-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cli-country" className="block font-medium text-[#334155]">
                {t('register.country')}
              </label>
              <input
                id="cli-country"
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cli-status" className="block font-medium text-[#334155]">
                {t('common.status')}
              </label>
              <select
                id="cli-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ClientStatus)}
                className="w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              >
                <option value="Actif">{t('common.active')}</option>
                <option value="Sous surveillance">{t('common.underWatch')}</option>
                <option value="Inactif">{t('common.inactive')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="cli-address" className="block font-medium text-[#334155]">
                {t('clients.newModalAddress')}
              </label>
              <input
                id="cli-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Zone Industrielle..."
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cli-tax" className="block font-medium text-[#334155]">
                {t('clients.taxId')}
              </label>
              <input
                id="cli-tax"
                type="text"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                placeholder="NINEA ..."
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] space-y-3">
            <div className="font-medium text-[#0F172A]">
              {t('clients.colContact')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder={t('register.adminName')}
                aria-label={t('register.adminName')}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
              <input
                type="text"
                value={contactRole}
                onChange={(e) => setContactRole(e.target.value)}
                placeholder={t('register.jobTitle')}
                aria-label={t('register.jobTitle')}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder={t('register.email')}
                aria-label={t('register.email')}
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+221 77 000 00 00"
                aria-label="Phone"
                className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="cli-notes" className="block font-medium text-[#334155]">
              {t('clients.newModalNotes')}
            </label>
            <textarea
              id="cli-notes"
              rows={2}
              value={accountNotes}
              onChange={(e) => setAccountNotes(e.target.value)}
              className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#FF6B00] focus:outline-none"
            />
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
              {t('clients.newModalSubmit')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
