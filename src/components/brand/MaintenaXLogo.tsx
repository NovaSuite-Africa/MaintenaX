import React from 'react';

interface MaintenaXLogoProps {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'full' | 'mark';
  tone?: 'dark' | 'light';
  className?: string;
}

const SIZE_MAP = {
  sm: { height: 22, textClass: 'text-sm', gap: 'gap-2' },
  md: { height: 28, textClass: 'text-base', gap: 'gap-2.5' },
  lg: { height: 36, textClass: 'text-xl', gap: 'gap-3' },
};

export const MAINTENAX_EMBLEM_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" fill="none" aria-hidden="true">
  <rect width="36" height="36" rx="6" fill="#0B192C"/>
  <path d="M7.5 25.5V10.5H11.5L15.5 18.2L19.5 10.5H23.5V25.5H20V16.6L16.4 23.3H14.6L11 16.6V25.5H7.5Z" fill="#FFFFFF"/>
  <circle cx="15.5" cy="21.5" r="3" fill="#FF6B00"/>
</svg>`;

export function getMaintenaXLogoDataUri(): string {
  return `/assets/aistudio/Logo_horizontal_bf1c54a4.png`;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function getMaintenaXDocumentHeaderSvg(
  subtitle?: string,
  options?: {
    logoUrl?: string | null;
    companyName?: string;
    contactLine?: string;
  },
): string {
  const logoBlock = options?.logoUrl
    ? `<img src="${escapeHtmlAttr(options.logoUrl)}" alt="${escapeHtmlAttr(options.companyName ?? 'Logo')}" style="height:34px;max-width:110px;object-fit:contain;border:1px solid #DDE3EA;border-radius:4px;padding:2px;background:#FFFFFF;flex-shrink:0;" />`
    : `<img src="/assets/aistudio/Logo_horizontal_bf1c54a4.png" alt="MaintenaX" style="height:32px;max-width:120px;object-fit:contain;flex-shrink:0;" />`;

  const titleLine = options?.companyName
    ? `<div style="font-family:'Plus Jakarta Sans',system-ui,sans-serif;font-weight:700;font-size:15px;color:#0F172A;letter-spacing:-0.01em;">${escapeHtmlAttr(options.companyName)} <span style="font-weight:500;font-size:11px;color:#FF6B00;">· MaintenaX</span></div>`
    : `<div style="font-family:'Plus Jakarta Sans',system-ui,sans-serif;font-weight:700;font-size:15px;color:#0F172A;letter-spacing:-0.01em;">Maintena<span style="color:#FF6B00;">X</span></div>`;

  return `<div style="display:flex;align-items:center;gap:12px;">
    ${logoBlock}
    <div style="line-height:1.25;">
      ${titleLine}
      ${subtitle ? `<div style="font-family:'DM Sans',system-ui,sans-serif;font-size:10px;color:#475569;">${escapeHtmlAttr(subtitle)}</div>` : ''}
      ${options?.contactLine ? `<div style="font-family:'DM Sans',system-ui,sans-serif;font-size:9.5px;color:#64748B;margin-top:2px;">${escapeHtmlAttr(options.contactLine)}</div>` : ''}
    </div>
  </div>`;
}

export function MaintenaXLogo({
  size = 'md',
  variant = 'full',
  tone = 'dark',
  className = '',
}: MaintenaXLogoProps) {
  const spec = SIZE_MAP[size];

  if (variant === 'mark') {
    return (
      <span
        className={`inline-flex items-center shrink-0 select-none ${className}`}
      >
        <svg
          width={spec.height}
          height={spec.height}
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="shrink-0 rounded-md"
        >
          <rect width="36" height="36" rx="6" fill="#0B192C" />
          <path
            d="M7.5 25.5V10.5H11.5L15.5 18.2L19.5 10.5H23.5V25.5H20V16.6L16.4 23.3H14.6L11 16.6V25.5H7.5Z"
            fill="#FFFFFF"
          />
          <circle cx="15.5" cy="21.5" r="3" fill="#FF6B00" />
        </svg>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center ${spec.gap} shrink-0 select-none ${className}`}
    >
      <img
        src="/assets/aistudio/Logo_horizontal_bf1c54a4.png"
        alt="MaintenaX"
        style={{ height: spec.height, maxWidth: spec.height * 3.8, objectFit: 'contain' }}
        className={`shrink-0 ${tone === 'light' ? 'brightness-0 invert' : ''}`}
      />
    </span>
  );
}
