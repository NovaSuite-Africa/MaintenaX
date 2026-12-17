import {
  Bell,
  CheckCheck,
  Mail,
  MessageSquare,
  Send,
  Smartphone,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../../core/i18n/I18nContext';
import {
  addNotificationRecord,
  dispatchEmailViaResendProxy,
  fetchWorkspaceNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  NOTIFICATIONS_UPDATED_EVENT,
  triggerBrowserPushNotification,
  type NotificationChannel,
  type WorkspaceNotification,
} from '../../core/notifications';
import type { TenantCompanyRecord } from '../../core/saas-store';
import { buildBrandedEmailHtml } from '../../utils/document-generator';

interface NotificationCenterDrawerProps {
  open: boolean;
  company: TenantCompanyRecord;
  onClose: () => void;
}

export function NotificationCenterDrawer({
  open,
  company,
  onClose,
}: NotificationCenterDrawerProps) {
  const { t, lang } = useI18n();
  const [items, setItems] = useState<WorkspaceNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [channelFilter, setChannelFilter] = useState<
    NotificationChannel | 'all'
  >('all');
  const [pushStatus, setPushStatus] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported',
  );
  const [dispatchStatus, setDispatchStatus] = useState<string | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchWorkspaceNotifications(company.id);
      setItems(list);
    } finally {
      setLoading(false);
    }
  }, [company.id]);

  useEffect(() => {
    void reload();
    const handler = () => {
      void reload();
    };
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handler);
    return () =>
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handler);
  }, [reload]);

  if (!open) return null;

  const filtered =
    channelFilter === 'all'
      ? items
      : items.filter((n) => n.channel === channelFilter);

  const unreadCount = items.filter((n) => !n.read).length;

  const handleEnableBrowserPush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushStatus('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setPushStatus(perm);
    if (perm === 'granted') {
      triggerBrowserPushNotification(
        `${company.name} · MaintenaX`,
        t('notif.pushTestBody'),
      );
      await addNotificationRecord({
        companyId: company.id,
        channel: 'push',
        recipientRole: 'all',
        recipientLabel: 'Navigateur actif',
        title: t('notif.pushTestTitle'),
        message: t('notif.pushTestBody'),
        deliveryStatus: 'sent',
      });
    }
  };

  const handleTestResendEmail = async () => {
    setSendingEmail(true);
    const { subject, html } = buildBrandedEmailHtml(
      'intervention',
      company,
      lang,
      1450000,
    );
    const res = await dispatchEmailViaResendProxy({
      companyId: company.id,
      to: company.email || 'operations@maintenax.africa',
      subject,
      html,
      fromName: company.name,
      fromEmail: company.notificationSettings?.resendFromEmail,
      relatedRef: 'RESEND-TEST',
    });
    setDispatchStatus(res.detail);
    setSendingEmail(false);
  };

  const handlePreviewWhatsApp = async () => {
    await addNotificationRecord({
      companyId: company.id,
      channel: 'whatsapp',
      recipientRole: 'client',
      recipientLabel:
        company.notificationSettings?.whatsappBusinessNumber ||
        company.phone ||
        '+224 622 00 00 00',
      title: t('notif.whatsappPreviewTitle'),
      message: t('notif.whatsappPreviewBody'),
      deliveryStatus: 'future_preview',
      relatedRef: 'WA-BETA',
    });
    setDispatchStatus(t('notif.whatsappPreviewLogged'));
  };

  const channelLabel = (channel: NotificationChannel) => {
    switch (channel) {
      case 'email':
        return 'Email · Resend';
      case 'push':
        return 'Push';
      case 'whatsapp':
        return 'WhatsApp (Bientôt)';
      default:
        return 'In-App';
    }
  };

  const statusLabel = (st: WorkspaceNotification['deliveryStatus']) => {
    switch (st) {
      case 'sent':
        return t('notif.statusSent');
      case 'resend_ready':
        return t('notif.statusResendReady');
      case 'future_preview':
        return t('notif.statusFuture');
      default:
        return t('notif.statusQueued');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-[#0F172A]/40" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#FFFFFF] border-s border-[#DDE3EA] shadow-xl">
        <div className="border-b border-[#DDE3EA] px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Bell className="h-4 w-4 text-[#FF6B00] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold text-[#0F172A] truncate">
                {t('notif.centerTitle')}
              </h2>
              <p className="text-[11px] text-[#64748B] font-mono tabular-nums">
                {unreadCount} {t('notif.unreadLabel')} · {items.length} total
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllNotificationsRead(company.id)}
                className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] px-2 py-1 text-[11px] font-medium text-[#334155] hover:border-[#FF6B00] hover:text-[#D95200]"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>{t('notif.markAllRead')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close')}
              className="rounded border border-[#DDE3EA] p-1 text-[#64748B] hover:text-[#0F172A]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="border-b border-[#DDE3EA] bg-[#F8FAFC] px-5 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'in_app', 'email', 'push', 'whatsapp'] as const).map(
              (ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannelFilter(ch)}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    channelFilter === ch
                      ? 'bg-[#0B1F3A] text-white'
                      : 'border border-[#DDE3EA] bg-white text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {ch === 'all'
                    ? t('common.allFem')
                    : ch === 'in_app'
                      ? 'In-App'
                      : ch === 'email'
                        ? 'Email'
                        : ch === 'push'
                          ? 'Push'
                          : 'WhatsApp'}
                </button>
              ),
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={sendingEmail}
              onClick={() => void handleTestResendEmail()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#0B1F3A] hover:border-[#FF6B00] hover:text-[#D95200] disabled:opacity-50"
            >
              <Mail className="h-3.5 w-3.5 text-[#D95200]" />
              <span>{t('notif.testResendBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleEnableBrowserPush()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#0B1F3A] hover:border-[#0F766E] hover:text-[#0F766E]"
            >
              <Smartphone className="h-3.5 w-3.5 text-[#0F766E]" />
              <span>
                {pushStatus === 'granted'
                  ? t('notif.pushTestBtn')
                  : t('notif.enablePushBtn')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void handlePreviewWhatsApp()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#475569] hover:border-[#0F766E]"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[#16A34A]" />
              <span>{t('notif.whatsappBtn')}</span>
            </button>
          </div>

          {dispatchStatus && (
            <div className="rounded border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-1.5 text-[11px] text-[#166534] flex items-center gap-1.5">
              <Send className="h-3 w-3 shrink-0" />
              <span>{dispatchStatus}</span>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#E2E8F0]">
          {loading && items.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B]">
              Chargement des notifications…
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B]">
              {t('notif.empty')}
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                onClick={() => {
                  if (!item.read) void markNotificationRead(item.id);
                }}
                className={`p-4 space-y-1.5 cursor-pointer transition-colors ${
                  item.read ? 'bg-[#FFFFFF]' : 'bg-[#FFF7ED]/40'
                } hover:bg-[#F8FAFC]`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono font-semibold text-[#D95200]">
                    {channelLabel(item.channel)}
                    {item.relatedRef ? ` · ${item.relatedRef}` : ''}
                  </span>
                  <span className="font-mono text-[#64748B]">
                    {item.createdAt}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#0F172A]">
                    {item.title}
                  </div>
                  {!item.read && (
                    <span className="text-[10px] font-mono font-semibold text-[#D95200] shrink-0">
                      • {t('notif.newFlag')}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#475569] leading-relaxed">
                  {item.message}
                </p>
                <div className="flex items-center justify-between text-[11px] text-[#64748B] pt-1">
                  <span className="truncate font-mono">
                    {item.recipientLabel}
                  </span>
                  <span className="font-medium text-[#0F766E] shrink-0">
                    {statusLabel(item.deliveryStatus)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
