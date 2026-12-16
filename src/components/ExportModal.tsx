import { Check, Copy, Download, Terminal, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ARCHITECTURE_NODES, FILE_NODES } from '../data/maintenax-files';
import {
  downloadBootstrapScript,
  downloadFoundationZip,
  generateBootstrapScript,
} from '../utils/export-generator';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
}

export function ExportModal({ open, onClose }: ExportModalProps) {
  const [exportTab, setExportTab] = useState<'zip' | 'cli'>('zip');
  const [downloading, setDownloading] = useState(false);
  const [zipDoneCount, setZipDoneCount] = useState<number | null>(null);
  const [copiedCli, setCopiedCli] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const cliScript = useMemo(
    () => generateBootstrapScript(ARCHITECTURE_NODES),
    [],
  );

  if (!open) return null;

  const handleDownloadZip = async () => {
    setDownloading(true);
    setErrorMessage(null);
    try {
      const count = await downloadFoundationZip(ARCHITECTURE_NODES);
      setZipDoneCount(count);
    } catch {
      setErrorMessage(
        'La génération de l’archive ZIP a échoué dans ce navigateur.',
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyCli = async () => {
    try {
      await navigator.clipboard.writeText(cliScript);
      setCopiedCli(true);
      setTimeout(() => setCopiedCli(false), 1800);
    } catch {
      setErrorMessage('Impossible de copier dans le presse-papiers.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-2xl rounded-lg border border-[#232732] bg-[#111318] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#232732] flex items-center justify-between gap-4">
          <div>
            <h2
              id="export-modal-title"
              className="font-display text-base font-semibold text-[#F4F5F7]"
            >
              Exporter les fondations MaintenaX
            </h2>
            <p className="mt-0.5 text-xs text-[#8B92A5]">
              {FILE_NODES.length} fichiers squelettes Next.js 15, TypeScript,
              Tailwind CSS, Supabase & Vercel
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre d’export"
            className="rounded-md p-1.5 text-[#8B92A5] hover:bg-[#171A21] hover:text-[#F4F5F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Format Switcher */}
          <div className="flex items-center gap-1 p-1 rounded-md bg-[#090A0D] border border-[#232732] w-fit">
            <button
              type="button"
              onClick={() => setExportTab('zip')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                exportTab === 'zip'
                  ? 'bg-[#1F2430] text-[#F4F5F7]'
                  : 'text-[#8B92A5] hover:text-[#F4F5F7]'
              }`}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Archive ZIP complète</span>
            </button>
            <button
              type="button"
              onClick={() => setExportTab('cli')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                exportTab === 'cli'
                  ? 'bg-[#1F2430] text-[#F4F5F7]'
                  : 'text-[#8B92A5] hover:text-[#F4F5F7]'
              }`}
            >
              <Terminal className="h-3.5 w-3.5" />
              <span>Script CLI Bash</span>
            </button>
          </div>

          {errorMessage && (
            <div className="rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-xs text-[#FCA5A5]">
              {errorMessage}
            </div>
          )}

          {exportTab === 'zip' ? (
            <div className="space-y-4">
              <div className="rounded-md border border-[#232732] bg-[#090A0D] p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[#F4F5F7]">
                    maintenax-novasuite-foundation.zip
                  </span>
                  <span className="font-mono text-[#8B92A5] tabular-nums">
                    {FILE_NODES.length} fichiers
                  </span>
                </div>

                <div className="max-h-48 overflow-y-auto border-t border-[#232732] pt-3 space-y-1 font-mono text-[11px] text-[#8B92A5]">
                  {FILE_NODES.map((file) => (
                    <div key={file.id} className="truncate">
                      {file.path}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#8B92A5]">
                  {zipDoneCount !== null ? (
                    <span className="inline-flex items-center gap-1.5 text-[#10B981]">
                      <Check className="h-3.5 w-3.5" />
                      Archive générée ({zipDoneCount} fichiers). Exécutez{' '}
                      <code className="font-mono">npm install</code> après
                      extraction.
                    </span>
                  ) : (
                    <span>
                      Zéro code métier inclus — uniquement l’architecture et les
                      contrats.
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleDownloadZip}
                  disabled={downloading}
                  className="inline-flex items-center gap-2 rounded-md bg-[#3B82F6] px-4 py-2 text-xs font-medium text-white hover:bg-[#2563EB] disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {downloading
                      ? 'Génération en cours...'
                      : 'Télécharger le ZIP'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-md border border-[#232732] bg-[#090A0D] max-h-60 overflow-auto">
                <pre className="p-4 font-mono text-[11px] leading-relaxed text-[#D1D5DB]">
                  <code>{cliScript.slice(0, 2400)}...</code>
                </pre>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#8B92A5]">
                  Exécutez <code className="font-mono">bash init-maintenax.sh</code>{' '}
                  dans votre dossier de travail.
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadBootstrapScript(ARCHITECTURE_NODES)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#232732] bg-[#171A21] px-3.5 py-2 text-xs font-medium text-[#F4F5F7] hover:border-[#3B82F6] whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Télécharger .sh</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyCli}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#3B82F6] px-4 py-2 text-xs font-medium text-white hover:bg-[#2563EB] whitespace-nowrap"
                  >
                    {copiedCli ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Script copié</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copier le script</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
