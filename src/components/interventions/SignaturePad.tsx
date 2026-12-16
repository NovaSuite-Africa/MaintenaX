import { CheckCircle2, RotateCcw, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useI18n } from '../../core/i18n/I18nContext';

interface SignaturePadProps {
  value: string | null;
  onChange: (dataUrl: string | null) => void;
  disabled?: boolean;
  signerName?: string;
  signedAt?: string;
  signatureHash?: string;
}

export function SignaturePad({
  value,
  onChange,
  disabled = false,
  signerName,
  signedAt,
  signatureHash,
}: SignaturePadProps) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (value) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0);
      };
      img.src = value;
    }
  }, [value]);

  const getPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getPoint(e);
    ctx.strokeStyle = '#0B1F3A';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    setDrawing(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (disabled || !drawing) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPoint(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (disabled || !drawing) return;
    setDrawing(false);
    if (canvasRef.current) {
      onChange(canvasRef.current.toDataURL('image/png'));
    }
  };

  const handleClear = () => {
    if (disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    onChange(null);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#334155] flex items-center gap-1.5">
          <span>{t('wf.sigPadLabel')}</span>
          {value && (
            <CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E]" />
          )}
        </span>
        {!disabled && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 text-xs text-[#64748B] hover:text-[#0F172A]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{t('common.clear')}</span>
          </button>
        )}
      </div>

      <div
        className={`rounded-md border overflow-hidden ${
          disabled
            ? 'border-[#DDE3EA] bg-[#F8FAFC]'
            : 'border-[#CBD5E1] bg-[#FFFFFF]'
        }`}
      >
        <canvas
          ref={canvasRef}
          width={520}
          height={150}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`w-full h-[150px] touch-none block ${
            disabled ? 'cursor-default opacity-90' : 'cursor-crosshair'
          }`}
        />
      </div>

      {(value || signatureHash || signedAt) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[11px] text-[#475569]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#0F766E]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>
              {signerName ? `${signerName}` : t('wf.sigCaptured')}
              {signedAt ? ` · ${signedAt}` : ''}
            </span>
          </span>
          {signatureHash && (
            <span className="font-mono text-[10px] text-[#64748B] tabular-nums">
              SHA-VERIFIED · {signatureHash}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
