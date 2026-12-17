import { Check, Copy, Download, FileText, Mail, Plus, Printer } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useCurrency } from '../../core/CurrencyContext';
import { useI18n } from '../../core/i18n/I18nContext';
import type {
  ScopedClient,
  ScopedContract,
  ScopedEquipment,
  ScopedIntervention,
  ScopedInvoice,
  ScopedQuotation,
  TenantCompanyRecord,
} from '../../core/saas-store';
import type { WorkflowIntervention } from '../../data/interventions-workflow-data';
import {
  buildBrandedEmailHtml,
  buildBrandedInterventionReportHtml,
  buildBrandedInvoiceHtml,
  buildBrandedPdfReportHtml,
  buildBrandedQuotationHtml,
  downloadHtmlFile,
  downloadPdfFromBrandedHtml,
  printHtmlAsPdf,
  type EmailTemplateId,
} from '../../utils/document-generator';
import { MaintenaXLogo } from '../brand/MaintenaXLogo';

interface DocumentCenterViewProps {
  company: TenantCompanyRecord;
  clients: ScopedClient[];
  contracts: ScopedContract[];
  invoices: ScopedInvoice[];
  quotations: ScopedQuotation[];
  interventions: ScopedIntervention[];
  equipments: ScopedEquipment[];
  onCreateQuotation?: (quotation: ScopedQuotation) => void;
}

type DocTab = 'quotations' | 'invoices' | 'reports' | 'emails';

export function DocumentCenterView({
  company,
  clients,
  contracts,
  invoices,
  quotations,
  interventions,
  equipments,
  onCreateQuotation,
}: DocumentCenterViewProps) {
  const { t, lang, translateValue } = useI18n();
  const { formatMoney } = useCurrency();

  const [tab, setTab] = useState<DocTab>('quotations');
  const [selectedEmail, setSelectedEmail] = useState<EmailTemplateId>('welcome');
  const [copied, setCopied] = useState(false);

  const [quoteClientId, setQuoteClientId] = useState(clients[0]?.id ?? '');
  const [quoteTitle, setQuoteTitle] = useState('');
  const [quoteSubtotalXof, setQuoteSubtotalXof] = useState('1500000');

  const handleCreateQuote = (e: FormEvent) => {
    e.preventDefault();
    if (!onCreateQuotation || !quoteTitle.trim()) return;
    const client = clients.find((c) => c.id === quoteClientId) ?? clients[0];
    if (!client) return;
    const subtotal = Math.max(0, Number(quoteSubtotalXof) || 0);
    const tax = Math.round(subtotal * 0.18);
    const total = subtotal + tax;
    const num = Math.floor(100 + Math.random() * 899);
    const now = new Date();
    const valid = new Date(now.getTime() + 30 * 86400000);
    const issuedStr = now.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const validStr = valid.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    onCreateQuotation({
      id: `qt-${Date.now()}`,
      companyId: company.id,
      clientId: client.id,
      clientName: client.name,
      quoteNumber: `DEV-${company.slug.slice(0, 3).toUpperCase()}-${now.getFullYear()}-${num}`,
      title: quoteTitle.trim(),
      issuedAt: issuedStr,
      validUntil: validStr,
      subtotalXof: subtotal,
      taxXof: tax,
      totalXof: total,
      status: 'Envoyé',
    });
    setQuoteTitle('');
  };

  const handlePrintInvoice = (inv: ScopedInvoice) => {
    const client = clients.find((c) => c.id === inv.clientId);
    const html = buildBrandedInvoiceHtml(
      inv,
      client?.name ?? company.name,
      company,
      lang,
      {
        invoiceHeading: t('docs.tabInvoices'),
        clientLabel: t('docs.client'),
        issuedLabel: t('admin.colIssuedAt'),
        dueLabel: t('admin.colDueAt'),
        subtotalLabel: t('docs.subtotal'),
        taxLabel: t('docs.tax'),
        totalLabel: t('docs.totalTtc'),
        statusLabel: t('common.status'),
        contractLabel: t('admin.colContractRef'),
      },
    );
    printHtmlAsPdf(html, {
      title: inv.invoiceNumber,
      filename: inv.invoiceNumber,
      company,
    });
  };

  const handleDownloadInvoicePdf = (inv: ScopedInvoice) => {
    const client = clients.find((c) => c.id === inv.clientId);
    const html = buildBrandedInvoiceHtml(
      inv,
      client?.name ?? company.name,
      company,
      lang,
      {
        invoiceHeading: t('docs.tabInvoices'),
        clientLabel: t('docs.client'),
        issuedLabel: t('admin.colIssuedAt'),
        dueLabel: t('admin.colDueAt'),
        subtotalLabel: t('docs.subtotal'),
        taxLabel: t('docs.tax'),
        totalLabel: t('docs.totalTtc'),
        statusLabel: t('common.status'),
        contractLabel: t('admin.colContractRef'),
      },
    );
    downloadPdfFromBrandedHtml(`${inv.invoiceNumber}.pdf`, html, company);
  };

  const handlePrintQuote = (qt: ScopedQuotation) => {
    const html = buildBrandedQuotationHtml(qt, company, lang, {
      quoteHeading: t('docs.tabQuotations'),
      clientLabel: t('docs.client'),
      validUntilLabel: t('docs.validUntil'),
      subtotalLabel: t('docs.subtotal'),
      taxLabel: t('docs.tax'),
      totalLabel: t('docs.totalTtc'),
    });
    printHtmlAsPdf(html, {
      title: qt.quoteNumber,
      filename: qt.quoteNumber,
      company,
    });
  };

  const handleDownloadQuotePdf = (qt: ScopedQuotation) => {
    const html = buildBrandedQuotationHtml(qt, company, lang, {
      quoteHeading: t('docs.tabQuotations'),
      clientLabel: t('docs.client'),
      validUntilLabel: t('docs.validUntil'),
      subtotalLabel: t('docs.subtotal'),
      taxLabel: t('docs.tax'),
      totalLabel: t('docs.totalTtc'),
    });
    downloadPdfFromBrandedHtml(`${qt.quoteNumber}.pdf`, html, company);
  };

  const handleReportAction = (
    reportType: 'executive' | 'sla' | 'assets',
    title: string,
    mode: 'print' | 'download',
  ) => {
    const html = buildBrandedPdfReportHtml(reportType, title, company, lang, {
      clients,
      contracts,
      invoices,
      interventions,
      equipments,
    });
    if (mode === 'print') {
      printHtmlAsPdf(html, {
        title,
        filename: `maintenax-${company.slug}-${reportType}-report`,
        company,
      });
    } else {
      downloadPdfFromBrandedHtml(
        `maintenax-${company.slug}-${reportType}-report.pdf`,
        html,
        company,
      );
    }
  };

  const handleInterventionReportAction = (
    wo: ScopedIntervention,
    mode: 'print' | 'download',
  ) => {
    const workflowWo = wo as WorkflowIntervention;
    const html = buildBrandedInterventionReportHtml(workflowWo, company, lang, {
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
    });
    const filename = `rapport-${wo.reference.toLowerCase()}`;
    if (mode === 'print') {
      printHtmlAsPdf(html, {
        title: `${t('wf.pdfReportTitle')} · ${wo.reference}`,
        filename,
        company,
      });
    } else {
      downloadPdfFromBrandedHtml(`${filename}.pdf`, html, company);
    }
  };

  const emailPreview = buildBrandedEmailHtml(
    selectedEmail,
    company,
    lang,
    company.subscription.monthlyPriceXof,
  );

  const handleCopyEmailHtml = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(emailPreview.html);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <MaintenaXLogo size="md" />
          <div className="border-s border-[#DDE3EA] ps-4">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              {t('docs.title')}
            </h2>
            <p className="text-xs text-[#64748B]">{t('docs.subtitle')}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-md bg-[#F4F6F9] border border-[#E2E8F0]">
          {(
            [
              { id: 'quotations', label: t('docs.tabQuotations') },
              { id: 'invoices', label: t('docs.tabInvoices') },
              { id: 'reports', label: t('docs.tabReports') },
              { id: 'emails', label: t('docs.tabEmails') },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-[#FFFFFF] text-[#D95200] shadow-2xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {tab === 'quotations' && (
        <div className="space-y-6">
          {onCreateQuotation && (
            <form
              onSubmit={handleCreateQuote}
              className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 space-y-4"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                <Plus className="h-4 w-4 text-[#D95200]" />
                <span>{t('docs.newQuotation')}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <select
                  value={quoteClientId}
                  onChange={(e) => setQuoteClientId(e.target.value)}
                  className="rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-xs"
                >
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={quoteTitle}
                  onChange={(e) => setQuoteTitle(e.target.value)}
                  placeholder={t('docs.quoteTitlePlaceholder')}
                  className="sm:col-span-2 rounded-md border border-[#CBD5E1] px-3 py-2 text-xs"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    value={quoteSubtotalXof}
                    onChange={(e) => setQuoteSubtotalXof(e.target.value)}
                    className="w-full rounded-md border border-[#CBD5E1] px-3 py-2 font-mono text-xs"
                  />
                  <button
                    type="submit"
                    disabled={clients.length === 0}
                    className="rounded-md bg-[#0B1F3A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#16345E] whitespace-nowrap disabled:opacity-50"
                  >
                    {t('docs.createQuoteBtn')}
                  </button>
                </div>
              </div>
              {clients.length === 0 && (
                <p className="text-[11px] text-[#D97706]">
                  Créez d’abord un client avant d’émettre un devis.
                </p>
              )}
            </form>
          )}

          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
            {quotations.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                Aucun devis enregistré pour le moment.
              </div>
            ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <th className="px-4 py-3 font-medium">{t('docs.quotationNo')}</th>
                    <th className="px-4 py-3 font-medium">{t('docs.client')}</th>
                    <th className="px-4 py-3 font-medium">{t('docs.validUntil')}</th>
                    <th className="px-4 py-3 font-medium text-end">{t('docs.totalTtc')}</th>
                    <th className="px-4 py-3 font-medium text-end">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {quotations.map((qt) => (
                    <tr key={qt.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <MaintenaXLogo size="sm" variant="mark" />
                          <div>
                            <div className="font-mono font-semibold text-[#D95200]">
                              {qt.quoteNumber}
                            </div>
                            <div className="text-[#475569] truncate max-w-[260px]">
                              {qt.title}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium text-[#0F172A]">
                        {qt.clientName}
                      </td>
                      <td className="px-4 py-3 text-[#475569]">{qt.validUntil}</td>
                      <td className="px-4 py-3 text-end font-mono font-semibold tabular-nums">
                        {formatMoney(qt.totalXof, company.currency)}
                      </td>
                      <td className="px-4 py-3 text-end space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handlePrintQuote(qt)}
                          className="inline-flex items-center gap-1.5 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:border-[#FF6B00] hover:text-[#D95200]"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>{t('common.printPdf')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadQuotePdf(qt)}
                          className="inline-flex items-center gap-1.5 rounded bg-[#0B1F3A] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#16345E]"
                          title={t('docs.downloadPdf')}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>PDF</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
          </section>
        </div>
      )}

      {tab === 'invoices' && (
        <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs">
              <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <th className="px-4 py-3 font-medium">{t('admin.colInvoiceNo')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.colContractRef')}</th>
                  <th className="px-4 py-3 font-medium">{t('common.status')}</th>
                  <th className="px-4 py-3 font-medium text-end">{t('admin.colTotal')}</th>
                  <th className="px-4 py-3 font-medium text-end">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <MaintenaXLogo size="sm" variant="mark" />
                        <span className="font-mono font-semibold text-[#0F172A]">
                          {inv.invoiceNumber}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[#475569]">
                      {inv.contractRef}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {translateValue(inv.status)}
                    </td>
                    <td className="px-4 py-3 text-end font-mono font-semibold tabular-nums">
                      {formatMoney(inv.totalXof, company.currency)}
                    </td>
                    <td className="px-4 py-3 text-end space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handlePrintInvoice(inv)}
                        className="inline-flex items-center gap-1.5 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:border-[#FF6B00] hover:text-[#D95200]"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>{t('common.printPdf')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadInvoicePdf(inv)}
                        className="inline-flex items-center gap-1.5 rounded bg-[#0B1F3A] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#16345E]"
                        title={t('docs.downloadPdf')}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>PDF</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'reports' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {(
              [
                { type: 'executive', title: t('docs.reportExecTitle') },
                { type: 'sla', title: t('docs.reportSlaTitle') },
                { type: 'assets', title: t('docs.reportAssetsTitle') },
              ] as const
            ).map((rep) => (
              <div
                key={rep.type}
                className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-5 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <MaintenaXLogo size="sm" />
                    <FileText className="h-4 w-4 text-[#D95200]" />
                  </div>
                  <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                    {rep.title}
                  </h3>
                  <div className="font-mono text-xs text-[#64748B]">
                    {company.name} · {company.currency}
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-[#E2E8F0]">
                  <button
                    type="button"
                    onClick={() => handleReportAction(rep.type, rep.title, 'print')}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md bg-[#0B1F3A] px-3 py-2 text-xs font-medium text-white hover:bg-[#16345E]"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>{t('common.printPdf')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleReportAction(rep.type, rep.title, 'download')
                    }
                    className="inline-flex items-center justify-center rounded-md border border-[#CBD5E1] p-2 text-[#334155] hover:border-[#FF6B00]"
                    title={t('docs.downloadPdf')}
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <section className="rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#DDE3EA] px-5 py-4">
              <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                {t('wf.pdfReportTitle')} ({interventions.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-[#DDE3EA] bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">{t('common.reference')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('docs.client')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('common.technician')}</th>
                    <th className="px-4 py-2.5 font-medium">{t('wf.s6Short')}</th>
                    <th className="px-4 py-2.5 font-medium text-end">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {interventions.map((wo) => (
                    <tr key={wo.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3 font-mono font-semibold text-[#D95200]">
                        {wo.reference}
                      </td>
                      <td className="px-4 py-3 text-[#0F172A]">
                        <div className="font-medium">{wo.clientName}</div>
                        <div className="text-[#64748B] truncate max-w-[240px]">
                          {wo.equipmentName}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#334155]">{wo.technicianName}</td>
                      <td className="px-4 py-3 text-xs">
                        {wo.signatureDataUrl ? (
                          <span className="font-medium text-[#0F766E]">
                            {wo.clientSignerName || t('wf.sigCaptured')}
                          </span>
                        ) : (
                          <span className="text-[#64748B]">
                            {t('wf.pendingSignature')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-end space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleInterventionReportAction(wo, 'print')}
                          className="inline-flex items-center gap-1.5 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:border-[#FF6B00] hover:text-[#D95200]"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>{t('common.printPdf')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleInterventionReportAction(wo, 'download')
                          }
                          className="inline-flex items-center gap-1.5 rounded bg-[#0B1F3A] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#16345E]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>PDF</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'emails' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] divide-y divide-[#E2E8F0]">
            {(
              [
                { id: 'welcome', label: t('docs.emailWelcome') },
                { id: 'quotation', label: t('docs.emailQuotation') },
                { id: 'invoice', label: t('docs.emailInvoice') },
                { id: 'intervention', label: t('docs.emailIntervention') },
                { id: 'trial_ending', label: t('docs.emailTrialEnding') },
              ] as const
            ).map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelectedEmail(tpl.id)}
                className={`w-full px-4 py-3 text-start text-xs font-medium flex items-center gap-2.5 transition-colors ${
                  selectedEmail === tpl.id
                    ? 'bg-[#FFF7ED] text-[#D95200]'
                    : 'text-[#334155] hover:bg-[#F8FAFC]'
                }`}
              >
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span>{tpl.label}</span>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] overflow-hidden">
            <div className="border-b border-[#DDE3EA] px-5 py-3 flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC]">
              <div className="text-xs font-medium text-[#0F172A] truncate">
                {emailPreview.subject}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyEmailHtml}
                  className="inline-flex items-center gap-1.5 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#334155] hover:border-[#FF6B00]"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copied ? t('common.copied') : t('common.copyHtml')}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadHtmlFile(
                      `maintenax-email-${selectedEmail}.html`,
                      emailPreview.html,
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#334155] hover:border-[#FF6B00]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t('common.downloadHtml')}</span>
                </button>
              </div>
            </div>
            <div
              className="p-4"
              dangerouslySetInnerHTML={{ __html: emailPreview.html }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
