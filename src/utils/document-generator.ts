import { jsPDF } from 'jspdf';
import {
  getMaintenaXDocumentHeaderSvg,
  MAINTENAX_EMBLEM_SVG,
} from '../components/brand/MaintenaXLogo';
import { formatCurrency } from '../core/currency';
import type { SupportedLanguage } from '../core/i18n/types';
import type { WorkflowIntervention } from '../data/interventions-workflow-data';
import type {
  ScopedClient,
  ScopedContract,
  ScopedEquipment,
  ScopedIntervention,
  ScopedInvoice,
  ScopedQuotation,
  TenantCompanyRecord,
} from '../core/saas-store';

export interface DocumentPreviewEventDetail {
  title: string;
  filename: string;
  htmlContent: string;
  company?: TenantCompanyRecord;
}

export const DOC_PREVIEW_EVENT = 'maintenax:open-doc-preview';

export function triggerNativeIframePrint(htmlContent: string): void {
  if (typeof document === 'undefined') return;
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '-9999px';
  iframe.style.top = '0';
  iframe.style.width = '794px';
  iframe.style.height = '1123px';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  document.body.appendChild(iframe);

  const cleanup = () => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    cleanup();
    return;
  }

  doc.open();
  doc.write(htmlContent);
  doc.close();

  const win = iframe.contentWindow;
  if (win) {
    win.addEventListener('afterprint', cleanup, { once: true });
  }

  setTimeout(() => {
    try {
      win?.focus();
      win?.print();
    } catch {
      // Ignored if host frame restricts print dialog
    }
    setTimeout(cleanup, 60000);
  }, 250);
}

export function printHtmlAsPdf(
  htmlContent: string,
  options?: {
    title?: string;
    filename?: string;
    company?: TenantCompanyRecord;
  },
): void {
  if (typeof window === 'undefined') return;
  const parser = new DOMParser();
  const parsed = parser.parseFromString(htmlContent, 'text/html');
  const parsedTitle =
    options?.title ||
    parsed.querySelector('.doc-title')?.textContent?.trim() ||
    parsed.title ||
    'Document MaintenaX';
  const safeBase = (options?.filename || parsedTitle)
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/gi, '-')
    .replace(/^-+|-+$/g, '');

  const detail: DocumentPreviewEventDetail = {
    title: parsedTitle,
    filename: safeBase || 'maintenax-document',
    htmlContent,
    company: options?.company,
  };

  window.dispatchEvent(new CustomEvent(DOC_PREVIEW_EVENT, { detail }));
}

export function downloadHtmlFile(filename: string, htmlContent: string): void {
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.html') ? filename : `${filename}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function normalizePdfText(value: string): string {
  return value
    .replace(/[\u202F\u00A0]/g, ' ')
    .replace(/[→]/g, '->')
    .replace(/[·•]/g, ' | ')
    .replace(/[^\x20-\x7E\u00C0-\u024F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function downloadPdfFromBrandedHtml(
  filename: string,
  htmlContent: string,
  company?: TenantCompanyRecord,
): void {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(htmlContent, 'text/html');

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 16;

  // Top Navy + Orange Brand Accent Bars
  doc.setFillColor(11, 31, 58); // #0B1F3A
  doc.rect(0, 0, pageWidth, 4, 'F');
  doc.setFillColor(255, 107, 0); // #FF6B00
  doc.rect(0, 4, pageWidth, 1.5, 'F');

  // Optional Company Logo (PNG / JPEG data URLs)
  let headerTextX = margin;
  if (
    company?.logoUrl &&
    (company.logoUrl.startsWith('data:image/png') ||
      company.logoUrl.startsWith('data:image/jpeg') ||
      company.logoUrl.startsWith('data:image/jpg'))
  ) {
    try {
      const format = company.logoUrl.startsWith('data:image/png')
        ? 'PNG'
        : 'JPEG';
      doc.addImage(company.logoUrl, format, margin, y - 4, 24, 12);
      headerTextX = margin + 28;
    } catch {
      headerTextX = margin;
    }
  } else {
    doc.setFillColor(11, 31, 58);
    doc.roundedRect(margin, y - 3, 10, 10, 1.5, 1.5, 'F');
    doc.setTextColor(255, 107, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('M', margin + 3.2, y + 3.8);
    headerTextX = margin + 14;
  }

  const companyDisplay = normalizePdfText(
    company?.name || 'MaintenaX by NovaSuite Africa',
  );
  doc.setTextColor(11, 31, 58);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(companyDisplay, headerTextX, y + 1);

  const subMeta = normalizePdfText(
    [
      company?.city && company?.country
        ? `${company.city}, ${company.country}`
        : '',
      company?.taxNumber ? `NIF: ${company.taxNumber}` : '',
      company?.rccm ? `RCCM: ${company.rccm}` : '',
    ]
      .filter(Boolean)
      .join(' | '),
  );
  if (subMeta) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(subMeta, headerTextX, y + 6);
  }

  // Right-aligned Document Title & Ref
  const docTitle = normalizePdfText(
    parsed.querySelector('.doc-title')?.textContent || parsed.title || 'Document',
  );
  const rightHeaderBlock = parsed.querySelector('.doc-header > div:last-child');
  const rightLines = Array.from(rightHeaderBlock?.children ?? [])
    .map((el) => normalizePdfText(el.textContent || ''))
    .filter(Boolean);

  doc.setTextColor(11, 31, 58);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(docTitle, pageWidth - margin, y + 1, { align: 'right' });
  if (rightLines[1]) {
    doc.setTextColor(255, 107, 0);
    doc.setFontSize(10);
    doc.text(rightLines[1], pageWidth - margin, y + 6.5, { align: 'right' });
  }
  if (rightLines[2]) {
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(rightLines[2], pageWidth - margin, y + 11, { align: 'right' });
  }

  y += 18;
  doc.setDrawColor(255, 107, 0);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  // Summary Boxes
  const summaryBoxes = Array.from(parsed.querySelectorAll('.summary-box'));
  if (summaryBoxes.length > 0) {
    const colGap = 4;
    const boxWidth =
      (pageWidth - margin * 2 - colGap * (summaryBoxes.length - 1)) /
      summaryBoxes.length;
    summaryBoxes.forEach((box, idx) => {
      const bx = margin + idx * (boxWidth + colGap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(221, 227, 234);
      doc.roundedRect(bx, y, boxWidth, 16, 1.5, 1.5, 'FD');

      const labelEl = box.children[0];
      const valEl = box.children[1];
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        normalizePdfText(labelEl?.textContent || '').slice(0, 32),
        bx + 3,
        y + 5.5,
      );

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(
        normalizePdfText(valEl?.textContent || '').slice(0, 34),
        bx + 3,
        y + 11.5,
      );
    });
    y += 23;
  }

  // Table Headers & Rows
  const tables = Array.from(parsed.querySelectorAll('table'));
  for (const table of tables) {
    const headers = Array.from(table.querySelectorAll('thead th')).map((th) => ({
      text: normalizePdfText(th.textContent || ''),
      alignRight: th.classList.contains('num'),
    }));
    const rows = Array.from(table.querySelectorAll('tbody tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((td) => ({
        text: normalizePdfText(td.textContent || ''),
        alignRight: td.classList.contains('num'),
      })),
    );

    const colCount = Math.max(1, headers.length);
    const usableWidth = pageWidth - margin * 2;
    const colWidth = usableWidth / colCount;

    if (headers.length > 0) {
      doc.setFillColor(11, 31, 58);
      doc.rect(margin, y, usableWidth, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      headers.forEach((h, i) => {
        const x = h.alignRight
          ? margin + (i + 1) * colWidth - 2
          : margin + i * colWidth + 2;
        doc.text(h.text.slice(0, 26), x, y + 5.3, {
          align: h.alignRight ? 'right' : 'left',
        });
      });
      y += 8;
    }

    rows.forEach((row, rIdx) => {
      if (y > 265) {
        doc.addPage();
        y = 18;
      }
      if (rIdx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, usableWidth, 7.5, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 7.5, pageWidth - margin, y + 7.5);

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      row.forEach((cell, i) => {
        const x = cell.alignRight
          ? margin + (i + 1) * colWidth - 2
          : margin + i * colWidth + 2;
        doc.text(cell.text.slice(0, 32), x, y + 5, {
          align: cell.alignRight ? 'right' : 'left',
        });
      });
      y += 7.5;
    });

    y += 8;
  }

  // Report narrative sections (.report-section)
  const reportSections = Array.from(parsed.querySelectorAll('.report-section'));
  for (const section of reportSections) {
    const titleEl = section.querySelector('.report-section-title');
    const bodyEl = section.querySelector('.report-section-body');
    const headingText = normalizePdfText(titleEl?.textContent || '');
    const bodyText = normalizePdfText(bodyEl?.textContent || '');
    const usableWidth = pageWidth - margin * 2;

    if (y > 250) {
      doc.addPage();
      y = 18;
    }

    if (headingText) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(11, 31, 58);
      doc.text(headingText, margin, y);
      y += 4.5;
    }

    if (bodyText) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
      const lines = doc.splitTextToSize(bodyText, usableWidth - 4) as string[];
      const boxHeight = Math.max(8, lines.length * 4.2 + 4);
      if (y + boxHeight > 265) {
        doc.addPage();
        y = 18;
      }
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(221, 227, 234);
      doc.roundedRect(margin, y, usableWidth, boxHeight, 1.5, 1.5, 'FD');
      doc.text(lines, margin + 2.5, y + 4.5);
      y += boxHeight + 4;
    }
  }

  // Customer Electronic Signature Box (img[data-pdf-signature="true"])
  const sigImg = parsed.querySelector(
    'img[data-pdf-signature="true"]',
  ) as HTMLImageElement | null;
  const sigBox = parsed.querySelector('.sig-box');
  if (sigBox) {
    if (y > 228) {
      doc.addPage();
      y = 18;
    }
    const sigTitle = normalizePdfText(
      sigBox.querySelector('.sig-title')?.textContent || 'Customer Signature',
    );
    const sigMeta = normalizePdfText(
      sigBox.querySelector('.sig-meta')?.textContent || '',
    );
    const usableWidth = pageWidth - margin * 2;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, usableWidth, 34, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(11, 31, 58);
    doc.text(sigTitle, margin + 3, y + 5.5);

    if (sigMeta) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(sigMeta.slice(0, 75), margin + 3, y + 10.5);
    }

    const src = sigImg?.getAttribute('src') || '';
    if (src.startsWith('data:image/png') || src.startsWith('data:image/jpeg')) {
      try {
        const format = src.startsWith('data:image/png') ? 'PNG' : 'JPEG';
        doc.addImage(src, format, margin + 3, y + 12.5, 58, 18);
      } catch {
        // Ignore invalid signature bitmap
      }
    }
    y += 38;
  }

  // Company Signature & Official Stamp (img[data-pdf-company-signature], img[data-pdf-company-stamp])
  const compSigSrc =
    parsed
      .querySelector('img[data-pdf-company-signature="true"]')
      ?.getAttribute('src') ||
    company?.signatureDataUrl ||
    '';
  const compStampSrc =
    parsed
      .querySelector('img[data-pdf-company-stamp="true"]')
      ?.getAttribute('src') ||
    company?.stampDataUrl ||
    '';
  if (compSigSrc || compStampSrc) {
    if (y > 235) {
      doc.addPage();
      y = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(11, 31, 58);
    doc.text(
      normalizePdfText(`${companyDisplay} — Authorization & Stamp`),
      margin,
      y + 4,
    );
    if (
      compSigSrc.startsWith('data:image/png') ||
      compSigSrc.startsWith('data:image/jpeg')
    ) {
      try {
        const fmt = compSigSrc.startsWith('data:image/png') ? 'PNG' : 'JPEG';
        doc.addImage(compSigSrc, fmt, margin, y + 6, 46, 16);
      } catch {
        // ignore invalid signature bitmap
      }
    }
    if (
      compStampSrc.startsWith('data:image/png') ||
      compStampSrc.startsWith('data:image/jpeg')
    ) {
      try {
        const fmt = compStampSrc.startsWith('data:image/png') ? 'PNG' : 'JPEG';
        doc.addImage(compStampSrc, fmt, pageWidth - margin - 26, y + 2, 24, 24);
      } catch {
        // ignore invalid stamp bitmap
      }
    }
    y += 28;
  }

  // Footer
  const footerY = 282;
  doc.setDrawColor(221, 227, 234);
  doc.line(margin, footerY - 5, pageWidth - margin, footerY - 5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  const footerText = normalizePdfText(
    parsed.querySelector('.footer')?.textContent ||
      `${companyDisplay} | Powered by NovaSuite Africa`,
  );
  doc.text(footerText.slice(0, 78), margin, footerY);
  doc.text('Powered by NovaSuite Africa', pageWidth - margin, footerY, {
    align: 'right',
  });

  const cleanFile = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  doc.save(cleanFile);
}

function wrapPrintableDocument(
  title: string,
  lang: SupportedLanguage,
  bodyHtml: string,
): string {
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px;
      font-family: 'DM Sans', 'Noto Sans Arabic', system-ui, -apple-system, sans-serif;
      color: #0F172A;
      background: #FFFFFF;
      font-size: 12px;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    @media print {
      body { padding: 0; }
    }
    .doc-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #FF6B00;
      padding-bottom: 16px;
      margin-bottom: 24px;
    }
    .doc-title {
      font-size: 20px;
      font-weight: 700;
      color: #0B1F3A;
      margin: 0;
    }
    .muted { color: #64748B; font-size: 11px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th {
      background: #0B1F3A;
      color: #FFFFFF;
      padding: 8px 10px;
      text-align: start;
      font-size: 11px;
    }
    td {
      border-bottom: 1px solid #E2E8F0;
      padding: 8px 10px;
    }
    .num { text-align: end; font-family: ui-monospace, monospace; font-variant-numeric: tabular-nums; }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin: 16px 0;
    }
    .summary-box {
      border: 1px solid #DDE3EA;
      border-radius: 6px;
      padding: 10px 12px;
      background: #F8FAFC;
    }
    .report-section {
      margin-top: 14px;
    }
    .report-section-title {
      font-size: 11px;
      font-weight: 700;
      color: #0B1F3A;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-bottom: 4px;
    }
    .report-section-body {
      border: 1px solid #DDE3EA;
      border-radius: 6px;
      background: #F8FAFC;
      padding: 10px 12px;
      color: #334155;
      font-size: 11.5px;
      line-height: 1.5;
    }
    .sig-box {
      margin-top: 18px;
      border: 1px solid #CBD5E1;
      border-radius: 6px;
      padding: 12px 14px;
      background: #FFFFFF;
    }
    .sig-title {
      font-size: 11px;
      font-weight: 700;
      color: #0B1F3A;
    }
    .sig-meta {
      font-size: 10.5px;
      color: #64748B;
      margin-top: 2px;
      margin-bottom: 8px;
    }
    .footer {
      margin-top: 32px;
      padding-top: 12px;
      border-top: 1px solid #DDE3EA;
      font-size: 10px;
      color: #64748B;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  ${bodyHtml}
</body>
</html>`;
}

function buildCompanyDocHeader(company: TenantCompanyRecord, extra?: string): string {
  const locationPart = [company.address, `${company.city}, ${company.country}`]
    .filter(Boolean)
    .join(' · ');
  const contactPart = [company.phone, company.email, company.website]
    .filter(Boolean)
    .join(' · ');
  return getMaintenaXDocumentHeaderSvg(
    extra ? `${locationPart} · ${extra}` : locationPart,
    {
      logoUrl: company.logoUrl,
      companyName: company.name,
      contactLine: contactPart,
    },
  );
}

function buildCompanyAuthorizationBlock(company: TenantCompanyRecord): string {
  if (!company.signatureDataUrl && !company.stampDataUrl) return '';
  return `
    <div style="margin-top:20px;display:flex;justify-content:space-between;align-items:flex-end;gap:16px;border-top:1px dashed #CBD5E1;padding-top:12px;">
      <div>
        ${
          company.signatureDataUrl
            ? `<div class="muted" style="margin-bottom:4px;">${company.name} · Direction</div>
               <img data-pdf-company-signature="true" src="${company.signatureDataUrl}" alt="Company Signature" style="height:48px;max-width:170px;object-fit:contain;border:1px solid #E2E8F0;border-radius:4px;background:#FFFFFF;padding:2px;" />`
            : ''
        }
      </div>
      <div style="text-align:end;">
        ${
          company.stampDataUrl
            ? `<img data-pdf-company-stamp="true" src="${company.stampDataUrl}" alt="Company Stamp" style="height:68px;width:68px;object-fit:contain;" />`
            : ''
        }
      </div>
    </div>
  `;
}

export function buildBrandedInvoiceHtml(
  invoice: ScopedInvoice,
  clientName: string,
  company: TenantCompanyRecord,
  lang: SupportedLanguage,
  labels: {
    invoiceHeading: string;
    clientLabel: string;
    issuedLabel: string;
    dueLabel: string;
    subtotalLabel: string;
    taxLabel: string;
    totalLabel: string;
    statusLabel: string;
    contractLabel: string;
  },
): string {
  const cur = company.currency;
  const header = buildCompanyDocHeader(company);
  const body = `
    <div class="doc-header">
      ${header}
      <div style="text-align:end;">
        <h1 class="doc-title">${labels.invoiceHeading}</h1>
        <div class="mono" style="font-weight:700;color:#FF6B00;margin-top:4px;">${invoice.invoiceNumber}</div>
        <div class="muted">${labels.statusLabel}: ${invoice.status}</div>
      </div>
    </div>

    <div class="summary-grid">
      <div class="summary-box">
        <div class="muted">${labels.clientLabel}</div>
        <div style="font-weight:600;margin-top:4px;">${clientName}</div>
      </div>
      <div class="summary-box">
        <div class="muted">${labels.issuedLabel} / ${labels.dueLabel}</div>
        <div class="mono" style="margin-top:4px;">${invoice.issuedAt} · ${invoice.dueAt}</div>
      </div>
      <div class="summary-box">
        <div class="muted">${labels.contractLabel}</div>
        <div class="mono" style="margin-top:4px;">${invoice.contractRef} · ${cur}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>${labels.contractLabel}</th>
          <th class="num">${labels.subtotalLabel}</th>
          <th class="num">${labels.taxLabel}</th>
          <th class="num">${labels.totalLabel}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${invoice.contractRef} — ${company.name}</td>
          <td class="num">${formatCurrency(invoice.subtotalXof, cur, lang)}</td>
          <td class="num">${formatCurrency(invoice.taxXof, cur, lang)}</td>
          <td class="num" style="font-weight:700;">${formatCurrency(invoice.totalXof, cur, lang)}</td>
        </tr>
      </tbody>
    </table>

    ${buildCompanyAuthorizationBlock(company)}

    <div class="footer">
      <span>${company.name} · ${[company.phone, company.email, company.website].filter(Boolean).join(' · ')}</span>
      <span class="mono">Powered by NovaSuite Africa · ${invoice.invoiceNumber}</span>
    </div>
  `;
  return wrapPrintableDocument(invoice.invoiceNumber, lang, body);
}

export function buildBrandedQuotationHtml(
  quote: ScopedQuotation,
  company: TenantCompanyRecord,
  lang: SupportedLanguage,
  labels: {
    quoteHeading: string;
    clientLabel: string;
    validUntilLabel: string;
    subtotalLabel: string;
    taxLabel: string;
    totalLabel: string;
  },
): string {
  const cur = company.currency;
  const header = buildCompanyDocHeader(company);
  const body = `
    <div class="doc-header">
      ${header}
      <div style="text-align:end;">
        <h1 class="doc-title">${labels.quoteHeading}</h1>
        <div class="mono" style="font-weight:700;color:#FF6B00;margin-top:4px;">${quote.quoteNumber}</div>
        <div class="muted">${labels.validUntilLabel}: ${quote.validUntil}</div>
      </div>
    </div>

    <div class="summary-grid">
      <div class="summary-box">
        <div class="muted">${labels.clientLabel}</div>
        <div style="font-weight:600;margin-top:4px;">${quote.clientName}</div>
      </div>
      <div class="summary-box">
        <div class="muted">${labels.validUntilLabel}</div>
        <div class="mono" style="margin-top:4px;">${quote.issuedAt} → ${quote.validUntil}</div>
      </div>
      <div class="summary-box">
        <div class="muted">${cur}</div>
        <div class="mono" style="font-weight:700;margin-top:4px;">${formatCurrency(quote.totalXof, cur, lang)}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>${quote.title}</th>
          <th class="num">${labels.subtotalLabel}</th>
          <th class="num">${labels.taxLabel}</th>
          <th class="num">${labels.totalLabel}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${quote.title}</td>
          <td class="num">${formatCurrency(quote.subtotalXof, cur, lang)}</td>
          <td class="num">${formatCurrency(quote.taxXof, cur, lang)}</td>
          <td class="num" style="font-weight:700;">${formatCurrency(quote.totalXof, cur, lang)}</td>
        </tr>
      </tbody>
    </table>

    ${buildCompanyAuthorizationBlock(company)}

    <div class="footer">
      <span>${company.name} · ${[company.phone, company.email, company.website].filter(Boolean).join(' · ')}</span>
      <span class="mono">Powered by NovaSuite Africa · ${quote.quoteNumber}</span>
    </div>
  `;
  return wrapPrintableDocument(quote.quoteNumber, lang, body);
}

export function buildBrandedPdfReportHtml(
  reportType: 'executive' | 'sla' | 'assets',
  title: string,
  company: TenantCompanyRecord,
  lang: SupportedLanguage,
  data: {
    clients: ScopedClient[];
    contracts: ScopedContract[];
    invoices: ScopedInvoice[];
    interventions: ScopedIntervention[];
    equipments: ScopedEquipment[];
  },
): string {
  const cur = company.currency;
  const header = buildCompanyDocHeader(company, `${cur} · ${company.timezone}`);

  let tableHtml = '';
  if (reportType === 'executive') {
    const totalRev = data.clients.reduce((a, c) => a + c.totalRevenueYtdXof, 0);
    const totalMrr = data.contracts.reduce((a, c) => a + c.monthlyValueXof, 0);
    const openInv = data.invoices
      .filter((i) => i.status !== 'Payée')
      .reduce((a, i) => a + i.totalXof, 0);

    tableHtml = `
      <div class="summary-grid">
        <div class="summary-box"><div class="muted">YTD</div><div class="mono" style="font-weight:700;">${formatCurrency(totalRev, cur, lang)}</div></div>
        <div class="summary-box"><div class="muted">SLA MRR</div><div class="mono" style="font-weight:700;">${formatCurrency(totalMrr, cur, lang)}</div></div>
        <div class="summary-box"><div class="muted">Receivables</div><div class="mono" style="font-weight:700;">${formatCurrency(openInv, cur, lang)}</div></div>
      </div>
      <table>
        <thead><tr><th>Client</th><th>City</th><th class="num">SLA %</th><th class="num">YTD (${cur})</th></tr></thead>
        <tbody>
          ${data.clients
            .map(
              (c) => `<tr><td>${c.name}</td><td>${c.city}</td><td class="num">${c.slaScorePct}%</td><td class="num">${formatCurrency(c.totalRevenueYtdXof, cur, lang)}</td></tr>`,
            )
            .join('')}
        </tbody>
      </table>`;
  } else if (reportType === 'sla') {
    tableHtml = `
      <table>
        <thead><tr><th>Ref</th><th>Client</th><th>Equipment</th><th>Status</th><th class="num">Est. (${cur})</th></tr></thead>
        <tbody>
          ${data.interventions
            .map(
              (w) => `<tr><td class="mono">${w.reference}</td><td>${w.clientName}</td><td>${w.equipmentName}</td><td>${w.status}</td><td class="num">${formatCurrency(w.estimatedRevenueXof, cur, lang)}</td></tr>`,
            )
            .join('')}
        </tbody>
      </table>`;
  } else {
    tableHtml = `
      <table>
        <thead><tr><th>Tag</th><th>Equipment</th><th>Location</th><th>Criticality</th><th>Meter</th><th>Status</th></tr></thead>
        <tbody>
          ${data.equipments
            .map(
              (e) => `<tr><td class="mono">${e.assetTag}</td><td>${e.name}</td><td>${e.location}</td><td>${e.criticality}</td><td class="mono">${e.meterReading}</td><td>${e.status}</td></tr>`,
            )
            .join('')}
        </tbody>
      </table>`;
  }

  const body = `
    <div class="doc-header">
      ${header}
      <div style="text-align:end;">
        <h1 class="doc-title">${title}</h1>
        <div class="muted">${company.name} · ${cur}</div>
      </div>
    </div>
    ${tableHtml}
    ${buildCompanyAuthorizationBlock(company)}
    <div class="footer">
      <span>${company.name} · ${[company.address, company.phone, company.email].filter(Boolean).join(' · ')}</span>
      <span class="mono">Powered by NovaSuite Africa · ${cur}</span>
    </div>
  `;
  return wrapPrintableDocument(title, lang, body);
}

export function buildBrandedInterventionReportHtml(
  intervention: WorkflowIntervention,
  company: TenantCompanyRecord,
  lang: SupportedLanguage,
  labels: {
    reportHeading: string;
    clientLabel: string;
    technicianLabel: string;
    equipmentLabel: string;
    diagnosisLabel: string;
    actionsLabel: string;
    recommendationsLabel: string;
    checklistLabel: string;
    partsLabel: string;
    laborLabel: string;
    totalLabel: string;
    signatureLabel: string;
    pendingSignatureLabel: string;
  },
): string {
  const cur = company.currency;
  const header = buildCompanyDocHeader(company, `${cur} · ${company.timezone}`);
  const laborTotal = Math.round(
    intervention.laborHours * intervention.hourlyRateXof,
  );
  const partsTotal = intervention.partsUsed.reduce(
    (sum, p) => sum + p.quantity * p.unitPriceXof,
    0,
  );
  const subtotal = laborTotal + partsTotal;
  const tax = Math.round(subtotal * 0.18);
  const totalTtc = subtotal + tax;

  const gpsTrailParts = [
    intervention.gpsDeparture
      ? `Departure: ${intervention.gpsDeparture.lat.toFixed(4)}, ${intervention.gpsDeparture.lng.toFixed(4)} (${intervention.gpsDeparture.capturedAt})`
      : null,
    intervention.gpsArrival
      ? `Arrival: ${intervention.gpsArrival.lat.toFixed(4)}, ${intervention.gpsArrival.lng.toFixed(4)} (${intervention.gpsArrival.capturedAt})`
      : null,
    intervention.gpsCompletion
      ? `Completion: ${intervention.gpsCompletion.lat.toFixed(4)}, ${intervention.gpsCompletion.lng.toFixed(4)} (${intervention.gpsCompletion.capturedAt})`
      : null,
    !intervention.gpsDeparture && intervention.siteCoordinates
      ? `Site GPS: ${intervention.siteCoordinates.lat.toFixed(4)}, ${intervention.siteCoordinates.lng.toFixed(4)}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const checklistSummary =
    intervention.checklist.length > 0
      ? intervention.checklist
          .map((item) => `[${item.completed ? 'OK' : 'PENDING'}] ${item.label}`)
          .join(' · ')
      : 'Standard Field Safety Protocol';

  const partsRows =
    intervention.partsUsed.length > 0
      ? intervention.partsUsed
          .map(
            (p) =>
              `<tr><td class="mono">${p.sku}</td><td>${p.name}</td><td class="num">${p.quantity}</td><td class="num">${formatCurrency(p.quantity * p.unitPriceXof, cur, lang)}</td></tr>`,
          )
          .join('')
      : `<tr><td colspan="3" class="muted">${labels.laborLabel} (${intervention.laborHours} h)</td><td class="num">${formatCurrency(laborTotal, cur, lang)}</td></tr>`;

  const signatureBlock = intervention.signatureDataUrl
    ? `<div class="sig-box">
        <div class="sig-title">${labels.signatureLabel}</div>
        <div class="sig-meta">${intervention.clientSignerName || 'Client'}${intervention.clientSignerRole ? ` (${intervention.clientSignerRole})` : ''}${intervention.signedAt ? ` · ${intervention.signedAt}` : ''}${intervention.signatureHash ? ` · Hash: ${intervention.signatureHash}` : ''}</div>
        <img data-pdf-signature="true" src="${intervention.signatureDataUrl}" alt="Customer Signature" style="height:72px;max-width:260px;object-fit:contain;border:1px solid #E2E8F0;border-radius:4px;background:#FFFFFF;" />
      </div>`
    : `<div class="sig-box">
        <div class="sig-title">${labels.signatureLabel}</div>
        <div class="sig-meta">${labels.pendingSignatureLabel}</div>
      </div>`;

  const body = `
    <div class="doc-header">
      ${header}
      <div style="text-align:end;">
        <h1 class="doc-title">${labels.reportHeading}</h1>
        <div class="mono" style="font-weight:700;color:#FF6B00;margin-top:4px;">${intervention.reference}</div>
        <div class="muted">${intervention.status} · ${intervention.equipmentFinalState}</div>
      </div>
    </div>

    <div class="summary-grid">
      <div class="summary-box">
        <div class="muted">${labels.clientLabel}</div>
        <div style="font-weight:600;margin-top:4px;">${intervention.clientName} · ${intervention.siteCity}</div>
      </div>
      <div class="summary-box">
        <div class="muted">${labels.equipmentLabel}</div>
        <div style="font-weight:600;margin-top:4px;">${intervention.equipmentName} (${intervention.assetTag})</div>
      </div>
      <div class="summary-box">
        <div class="muted">${labels.technicianLabel}</div>
        <div style="font-weight:600;margin-top:4px;">${intervention.technicianName} · ${intervention.scheduledSlot}</div>
      </div>
    </div>

    ${
      gpsTrailParts
        ? `<div class="report-section">
            <div class="report-section-title">GPS & Field Timestamps</div>
            <div class="report-section-body mono">${gpsTrailParts}</div>
          </div>`
        : ''
    }

    <div class="report-section">
      <div class="report-section-title">${labels.diagnosisLabel}</div>
      <div class="report-section-body">${intervention.diagnosisNotes || intervention.description || '—'}</div>
    </div>

    <div class="report-section">
      <div class="report-section-title">${labels.actionsLabel}</div>
      <div class="report-section-body">${intervention.actionsTaken || '—'}</div>
    </div>

    <div class="report-section">
      <div class="report-section-title">${labels.recommendationsLabel}</div>
      <div class="report-section-body">${intervention.recommendations || '—'}</div>
    </div>

    <div class="report-section">
      <div class="report-section-title">${labels.checklistLabel}</div>
      <div class="report-section-body">${checklistSummary}</div>
    </div>

    <table>
      <thead>
        <tr>
          <th>SKU</th>
          <th>${labels.partsLabel}</th>
          <th class="num">Qty</th>
          <th class="num">${labels.totalLabel} (${cur})</th>
        </tr>
      </thead>
      <tbody>
        ${partsRows}
        ${
          intervention.partsUsed.length > 0
            ? `<tr><td colspan="3">${labels.laborLabel} (${intervention.laborHours} h)</td><td class="num">${formatCurrency(laborTotal, cur, lang)}</td></tr>`
            : ''
        }
        <tr>
          <td colspan="3" style="font-weight:700;">${labels.totalLabel} (TTC)</td>
          <td class="num" style="font-weight:700;color:#FF6B00;">${formatCurrency(totalTtc, cur, lang)}</td>
        </tr>
      </tbody>
    </table>

    ${
      intervention.attachments && intervention.attachments.length > 0
        ? `<div class="report-section">
            <div class="report-section-title">Media, Files & Voice Notes (${intervention.attachments.length})</div>
            <div class="report-section-body">${intervention.attachments
              .map((a) => `[${a.kind.toUpperCase()}] ${a.name} (${a.capturedAt}${a.durationSec ? ` · ${a.durationSec}s` : ''})`)
              .join(' · ')}</div>
          </div>`
        : ''
    }

    ${signatureBlock}
    ${buildCompanyAuthorizationBlock(company)}

    <div class="footer">
      <span>${company.name} · ${[company.address, company.phone, company.email].filter(Boolean).join(' · ')}</span>
      <span class="mono">Powered by NovaSuite Africa · ${intervention.reference}</span>
    </div>
  `;

  return wrapPrintableDocument(
    `${labels.reportHeading} ${intervention.reference}`,
    lang,
    body,
  );
}

export type EmailTemplateId =
  | 'welcome'
  | 'quotation'
  | 'invoice'
  | 'intervention'
  | 'trial_ending';

export function buildBrandedEmailHtml(
  templateId: EmailTemplateId,
  company: TenantCompanyRecord,
  lang: SupportedLanguage,
  sampleAmountXof: number,
): { subject: string; html: string } {
  const cur = company.currency;
  const formattedSample = formatCurrency(sampleAmountXof, cur, lang);
  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  const copyByTemplate: Record<
    EmailTemplateId,
    Record<SupportedLanguage, { subject: string; heading: string; intro: string; cta: string }>
  > = {
    welcome: {
      fr: {
        subject: `Bienvenue sur MaintenaX — Essai 14 jours activé pour ${company.name}`,
        heading: `Votre espace ${company.name} est prêt`,
        intro: `Votre environnement isolé (/app/${company.slug}) et votre essai complet de 14 jours ont été activés avec la devise ${cur}.`,
        cta: 'Accéder à la console Admin',
      },
      en: {
        subject: `Welcome to MaintenaX — 14-day trial activated for ${company.name}`,
        heading: `Your ${company.name} workspace is live`,
        intro: `Your isolated tenant (/app/${company.slug}) and full 14-day trial are ready with billing currency ${cur}.`,
        cta: 'Open Admin Console',
      },
      ar: {
        subject: `مرحباً بك في MaintenaX — تفعيل تجربة 14 يوماً لشركة ${company.name}`,
        heading: `مساحة ${company.name} جاهزة الآن`,
        intro: `تم تجهيز بيئتك المعزولة (/app/${company.slug}) والفترة التجريبية بعملة ${cur}.`,
        cta: 'فتح لوحة الإدارة',
      },
      pt: {
        subject: `Bem-vindo à MaintenaX — Teste de 14 dias ativo para ${company.name}`,
        heading: `O espaço de ${company.name} está pronto`,
        intro: `O seu ambiente isolado (/app/${company.slug}) e o teste de 14 dias estão ativos na moeda ${cur}.`,
        cta: 'Aceder à consola Admin',
      },
      es: {
        subject: `Bienvenido a MaintenaX — Prueba 14 días activada para ${company.name}`,
        heading: `Su espacio ${company.name} está listo`,
        intro: `Su entorno aislado (/app/${company.slug}) y la prueba de 14 días están listos en moneda ${cur}.`,
        cta: 'Abrir consola Admin',
      },
    },
    quotation: {
      fr: {
        subject: `Devis de maintenance ${company.name} — ${formattedSample}`,
        heading: 'Nouveau devis disponible pour validation',
        intro: `Veuillez trouver ci-joint la proposition commerciale d’un montant total de ${formattedSample} (${cur}).`,
        cta: 'Consulter le devis en ligne',
      },
      en: {
        subject: `Maintenance Quotation from ${company.name} — ${formattedSample}`,
        heading: 'New quotation ready for approval',
        intro: `Please review your maintenance quotation totaling ${formattedSample} (${cur}).`,
        cta: 'Review Quotation Online',
      },
      ar: {
        subject: `عرض سعر صيانة من ${company.name} — ${formattedSample}`,
        heading: 'عرض سعر جديد بانتظار الموافقة',
        intro: `يرجى مراجعة عرض السعر المرفق بقيمة إجمالية قدرها ${formattedSample} (${cur}).`,
        cta: 'مراجعة عرض السعر',
      },
      pt: {
        subject: `Orçamento de manutenção ${company.name} — ${formattedSample}`,
        heading: 'Novo orçamento disponível para aprovação',
        intro: `Consulte a proposta comercial no valor total de ${formattedSample} (${cur}).`,
        cta: 'Ver orçamento online',
      },
      es: {
        subject: `Presupuesto de mantenimiento ${company.name} — ${formattedSample}`,
        heading: 'Nuevo presupuesto listo para aprobación',
        intro: `Adjuntamos nuestra propuesta comercial por un importe total de ${formattedSample} (${cur}).`,
        cta: 'Revisar presupuesto',
      },
    },
    invoice: {
      fr: {
        subject: `Facture émise · ${company.name} — ${formattedSample}`,
        heading: 'Notification de facturation',
        intro: `Une nouvelle facture d’un montant de ${formattedSample} (${cur}) a été émise sur votre portail client MaintenaX.`,
        cta: 'Télécharger la facture PDF',
      },
      en: {
        subject: `Invoice Issued · ${company.name} — ${formattedSample}`,
        heading: 'Billing notification',
        intro: `A new invoice of ${formattedSample} (${cur}) has been issued to your MaintenaX Client Portal.`,
        cta: 'Download PDF Invoice',
      },
      ar: {
        subject: `إصدار فاتورة جديدة · ${company.name} — ${formattedSample}`,
        heading: 'إشعار الفوترة',
        intro: `تم إصدار فاتورة جديدة بمبلغ ${formattedSample} (${cur}) في بوابة العميل.`,
        cta: 'تنزيل الفاتورة PDF',
      },
      pt: {
        subject: `Fatura emitida · ${company.name} — ${formattedSample}`,
        heading: 'Notificação de faturação',
        intro: `Uma nova fatura de ${formattedSample} (${cur}) foi emitida no portal de cliente MaintenaX.`,
        cta: 'Descarregar fatura PDF',
      },
      es: {
        subject: `Factura emitida · ${company.name} — ${formattedSample}`,
        heading: 'Notificación de facturación',
        intro: `Se ha emitido una nueva factura por ${formattedSample} (${cur}) en su portal de cliente MaintenaX.`,
        cta: 'Descargar factura PDF',
      },
    },
    intervention: {
      fr: {
        subject: `Intervention technique planifiée · ${company.name}`,
        heading: 'Confirmation de passage technicien',
        intro: `Un technicien certifié ${company.name} est assigné à votre équipement selon votre contrat SLA.`,
        cta: 'Suivre l’intervention',
      },
      en: {
        subject: `Scheduled Maintenance Intervention · ${company.name}`,
        heading: 'Technician dispatch confirmed',
        intro: `A certified ${company.name} technician has been assigned to your equipment under your SLA agreement.`,
        cta: 'Track Work Order',
      },
      ar: {
        subject: `تأكيد جدولة تدخل صيانة · ${company.name}`,
        heading: 'تأكيد إرسال الفني المختص',
        intro: `تم تعيين فني معتمد من ${company.name} لمباشرة الصيانة وفق اتفاقية SLA.`,
        cta: 'متابعة التدخل',
      },
      pt: {
        subject: `Intervenção técnica agendada · ${company.name}`,
        heading: 'Deslocação de técnico confirmada',
        intro: `Um técnico certificado da ${company.name} foi atribuído ao seu equipamento ao abrigo do SLA.`,
        cta: 'Acompanhar intervenção',
      },
      es: {
        subject: `Intervención técnica programada · ${company.name}`,
        heading: 'Confirmación de visita técnica',
        intro: `Un técnico certificado de ${company.name} ha sido asignado a su equipo bajo su acuerdo SLA.`,
        cta: 'Seguir intervención',
      },
    },
    trial_ending: {
      fr: {
        subject: `Votre essai MaintenaX arrive à échéance (${company.name})`,
        heading: 'Activez votre abonnement sans interruption',
        intro: `Votre période d’essai se termine bientôt. Activez votre forfait (${formattedSample}/mois) pour conserver vos accès.`,
        cta: 'Activer l’abonnement',
      },
      en: {
        subject: `Your MaintenaX trial is ending soon (${company.name})`,
        heading: 'Keep your workspace active without interruption',
        intro: `Your 14-day trial ends soon. Activate your subscription (${formattedSample}/mo) to retain full team access.`,
        cta: 'Activate Subscription',
      },
      ar: {
        subject: `توشك فترة تجربة MaintenaX على الانتهاء (${company.name})`,
        heading: 'حافظ على استمرارية مساحتك دون انقطاع',
        intro: `تنتهي الفترة التجريبية قريباً. فعّل اشتراكك (${formattedSample}/شهر) للحفاظ على وصول فريقك.`,
        cta: 'تفعيل الاشتراك',
      },
      pt: {
        subject: `O seu teste MaintenaX está a terminar (${company.name})`,
        heading: 'Mantenha a sua operação sem interrupções',
        intro: `O teste de 14 dias termina em breve. Ative o seu plano (${formattedSample}/mês) para manter todos os acessos.`,
        cta: 'Ativar subscrição',
      },
      es: {
        subject: `Su prueba de MaintenaX finaliza pronto (${company.name})`,
        heading: 'Mantenga su operación sin interrupciones',
        intro: `Su prueba de 14 días termina pronto. Active su plan (${formattedSample}/mes) para conservar todos los accesos.`,
        cta: 'Activar suscripción',
      },
    },
  };

  const c = copyByTemplate[templateId][lang];

  const emailLogoHtml = company.logoUrl
    ? `<img src="${company.logoUrl}" alt="${company.name}" style="height:28px;max-width:84px;object-fit:contain;border-radius:4px;" />`
    : `<div style="width:28px;height:28px;">${MAINTENAX_EMBLEM_SVG}</div>`;

  const contactFooterLine = [
    company.name,
    company.address,
    `${company.city}, ${company.country}`,
    company.phone,
    company.email,
    company.website,
  ]
    .filter(Boolean)
    .join(' · ');

  const html = `<div dir="${dir}" style="background:#F4F6F9;padding:24px;font-family:'DM Sans','Noto Sans Arabic',system-ui,sans-serif;color:#0F172A;">
  <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #DDE3EA;border-radius:8px;overflow:hidden;">
    <div style="padding:18px 24px;border-bottom:1px solid #DDE3EA;display:flex;align-items:center;justify-content:space-between;">
      <div style="display:flex;align-items:center;gap:10px;">
        ${emailLogoHtml}
        <span style="font-family:'Plus Jakarta Sans',system-ui,sans-serif;font-weight:700;font-size:16px;color:#0F172A;">Maintena<span style="color:#FF6B00;">X</span></span>
      </div>
      <span style="font-size:11px;color:#64748B;">${company.name}</span>
    </div>
    <div style="padding:24px;">
      <h2 style="margin:0 0 10px 0;font-size:18px;color:#0F172A;">${c.heading}</h2>
      <p style="margin:0 0 20px 0;font-size:13px;line-height:1.6;color:#475569;">${c.intro}</p>
      <a href="#" style="display:inline-block;background:#FF6B00;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;padding:10px 18px;border-radius:6px;">${c.cta}</a>
    </div>
    <div style="padding:14px 24px;background:#F8FAFC;border-top:1px solid #DDE3EA;font-size:11px;color:#64748B;">
      <div>${contactFooterLine}</div>
      <div style="margin-top:4px;font-family:monospace;">Powered by NovaSuite Africa · ${cur} · ${company.timezone}</div>
    </div>
  </div>
</div>`;

  return { subject: c.subject, html };
}
