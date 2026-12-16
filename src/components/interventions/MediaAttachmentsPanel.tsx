import {
  Camera,
  Download,
  FileText,
  Film,
  Mic,
  Paperclip,
  Square,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useI18n } from '../../core/i18n/I18nContext';
import type { InterventionAttachment } from '../../data/interventions-workflow-data';

interface MediaAttachmentsPanelProps {
  attachments: InterventionAttachment[];
  authorName: string;
  disabled?: boolean;
  onAddAttachment: (att: InterventionAttachment) => void;
  onRemoveAttachment: (id: string) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MediaAttachmentsPanel({
  attachments,
  authorName,
  disabled = false,
  onAddAttachment,
  onRemoveAttachment,
}: MediaAttachmentsPanelProps) {
  const { t } = useI18n();
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [voiceMemoDraft, setVoiceMemoDraft] = useState('');
  const [voiceNoteError, setVoiceNoteError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const recordSecondsRef = useRef(0);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const handleFileChange = (
    e: ChangeEvent<HTMLInputElement>,
    kindHint: 'photo' | 'video' | 'file',
  ) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') return;
        const resolvedKind: InterventionAttachment['kind'] = file.type.startsWith(
          'image/',
        )
          ? 'photo'
          : file.type.startsWith('video/')
            ? 'video'
            : kindHint;
        onAddAttachment({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: resolvedKind,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          sizeLabel: formatFileSize(file.size),
          dataUrl: reader.result,
          capturedAt: new Date().toLocaleTimeString('fr-FR', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          authorName,
        });
      };
      reader.readAsDataURL(file);
    });

    e.target.value = '';
  };

  const handleStartVoiceRecording = async () => {
    setVoiceNoteError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setVoiceNoteError(t('media.micFallbackHint'));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recordSecondsRef.current = 0;
      setRecordSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result !== 'string') return;
          onAddAttachment({
            id: `voice-${Date.now()}`,
            kind: 'voice',
            name: `Note vocale ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`,
            mimeType: blob.type || 'audio/webm',
            sizeLabel: formatFileSize(blob.size),
            dataUrl: reader.result,
            capturedAt: new Date().toLocaleTimeString('fr-FR', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            authorName,
            durationSec: Math.max(1, recordSecondsRef.current),
          });
        };
        reader.readAsDataURL(blob);
        setRecording(false);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
      }, 1000);
    } catch {
      setVoiceNoteError(t('media.micFallbackHint'));
    }
  };

  const handleStopVoiceRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  const handleSaveTextVoiceMemo = () => {
    const clean = voiceMemoDraft.trim();
    if (!clean) return;
    onAddAttachment({
      id: `memo-${Date.now()}`,
      kind: 'voice',
      name: t('media.fieldMemoTitle'),
      mimeType: 'text/plain',
      sizeLabel: `${clean.length} ch`,
      dataUrl: `data:text/plain;charset=utf-8,${encodeURIComponent(clean)}`,
      capturedAt: new Date().toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      authorName,
      note: clean,
    });
    setVoiceMemoDraft('');
    setVoiceNoteError(null);
  };

  return (
    <div className="space-y-4 rounded-lg border border-[#DDE3EA] bg-[#FFFFFF] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
        <div className="flex items-center gap-2">
          <Paperclip className="h-4 w-4 text-[#FF6B00]" />
          <h4 className="font-display text-xs font-bold text-[#0F172A]">
            {t('media.sectionTitle')} ({attachments.length})
          </h4>
        </div>
        <span className="font-mono text-[10px] text-[#64748B]">
          Photo · Video · PDF · Audio
        </span>
      </div>

      {!disabled && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#0B1F3A] hover:border-[#FF6B00] hover:text-[#D95200]">
              <Camera className="h-3.5 w-3.5 text-[#D95200]" />
              <span>{t('media.addPhoto')}</span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => handleFileChange(e, 'photo')}
                className="sr-only"
              />
            </label>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#0B1F3A] hover:border-[#FF6B00] hover:text-[#D95200]">
              <Film className="h-3.5 w-3.5 text-[#0F766E]" />
              <span>{t('media.addVideo')}</span>
              <input
                type="file"
                accept="video/*"
                onChange={(e) => handleFileChange(e, 'video')}
                className="sr-only"
              />
            </label>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#0B1F3A] hover:border-[#FF6B00] hover:text-[#D95200]">
              <FileText className="h-3.5 w-3.5 text-[#334155]" />
              <span>{t('media.addFile')}</span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
                multiple
                onChange={(e) => handleFileChange(e, 'file')}
                className="sr-only"
              />
            </label>

            {!recording ? (
              <button
                type="button"
                onClick={handleStartVoiceRecording}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#16345E]"
              >
                <Mic className="h-3.5 w-3.5 text-[#FF6B00]" />
                <span>{t('media.recordVoice')}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopVoiceRecording}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C]"
              >
                <Square className="h-3 w-3 fill-current" />
                <span className="font-mono tabular-nums">
                  {t('media.stopVoice')} ({recordSeconds}s)
                </span>
              </button>
            )}
          </div>

          {voiceNoteError && (
            <div className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] p-3 space-y-2 text-xs text-[#92400E]">
              <div>{voiceNoteError}</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={voiceMemoDraft}
                  onChange={(e) => setVoiceMemoDraft(e.target.value)}
                  placeholder={t('media.memoPlaceholder')}
                  className="flex-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
                />
                <button
                  type="button"
                  onClick={handleSaveTextVoiceMemo}
                  className="rounded bg-[#0B1F3A] px-3 py-1.5 text-xs font-medium text-white"
                >
                  {t('media.saveMemoBtn')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {attachments.length === 0 ? (
        <div className="rounded-md border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 text-center text-xs text-[#64748B]">
          {t('media.empty')}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="rounded-md border border-[#DDE3EA] bg-[#F8FAFC] p-3 space-y-2"
            >
              <div className="flex items-start justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-mono text-[10px] font-semibold uppercase text-[#D95200]">
                    {att.kind} · {att.sizeLabel} · {att.capturedAt}
                  </div>
                  <div className="font-medium text-[#0F172A] truncate">
                    {att.name}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={att.dataUrl}
                    download={att.name}
                    className="text-[#475569] hover:text-[#0B1F3A]"
                    title={t('common.downloadPdf')}
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => onRemoveAttachment(att.id)}
                      aria-label={t('common.delete')}
                      className="text-[#94A3B8] hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {att.kind === 'photo' && (
                <img
                  src={att.dataUrl}
                  alt={att.name}
                  className="h-32 w-full rounded border border-[#E2E8F0] bg-white object-cover"
                />
              )}

              {att.kind === 'video' && (
                <video
                  src={att.dataUrl}
                  controls
                  className="h-32 w-full rounded border border-[#E2E8F0] bg-black"
                />
              )}

              {att.kind === 'voice' &&
                (att.note ? (
                  <p className="rounded border border-[#E2E8F0] bg-white p-2 text-xs text-[#334155]">
                    {att.note}
                  </p>
                ) : (
                  <audio
                    src={att.dataUrl}
                    controls
                    className="w-full h-8"
                  />
                ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
