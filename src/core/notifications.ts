import type { RoleCode } from '../modules/auth/types';

export type NotificationChannel = 'in_app' | 'email' | 'push' | 'whatsapp';
export type NotificationDeliveryStatus =
  | 'sent'
  | 'resend_ready'
  | 'queued'
  | 'future_preview';

export interface WorkspaceNotification {
  id: string;
  companyId: string;
  channel: NotificationChannel;
  recipientRole: RoleCode | 'all';
  recipientLabel: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  deliveryStatus: NotificationDeliveryStatus;
  relatedRef?: string;
}

const NOTIFICATIONS_STORAGE_KEY = 'maintenax_notifications_v1';
export const NOTIFICATIONS_UPDATED_EVENT = 'maintenax:notifications-updated';

const SEED_NOTIFICATIONS: WorkspaceNotification[] = [
  {
    id: 'notif-seed-1',
    companyId: 'comp-sonacos',
    channel: 'in_app',
    recipientRole: 'technical_manager',
    recipientLabel: 'Operations Manager',
    title: 'Urgence SLA · INT-2026-0420',
    message: 'Nouvelle demande urgente DP World Terminal (Portique Liebherr STS-04) en attente de dispatch.',
    createdAt: 'Aujourd’hui · 13:05',
    read: false,
    deliveryStatus: 'sent',
    relatedRef: 'INT-2026-0420',
  },
  {
    id: 'notif-seed-2',
    companyId: 'comp-sonacos',
    channel: 'email',
    recipientRole: 'client',
    recipientLabel: 'c.mbaye@soboa-industrie.sn',
    title: 'Technicien sur site · INT-2026-0412',
    message: 'Amadou Diallo a validé son check-in GPS chez Brasserie SOBOA (14.7182° N, 17.4415° W).',
    createdAt: 'Aujourd’hui · 13:38',
    read: false,
    deliveryStatus: 'resend_ready',
    relatedRef: 'INT-2026-0412',
  },
  {
    id: 'notif-seed-3',
    companyId: 'comp-sonacos',
    channel: 'push',
    recipientRole: 'technician',
    recipientLabel: 'Amadou Diallo',
    title: 'Mission prioritaire assignée',
    message: 'Intervention INT-2026-0412 — Compresseur Sabroe SMC-108 (Dakar Bel-Air).',
    createdAt: 'Aujourd’hui · 12:35',
    read: true,
    deliveryStatus: 'sent',
    relatedRef: 'INT-2026-0412',
  },
  {
    id: 'notif-seed-4',
    companyId: 'comp-sonacos',
    channel: 'whatsapp',
    recipientRole: 'client',
    recipientLabel: '+221 77 412 89 00',
    title: 'Aperçu WhatsApp Business · Facture FAC-2026-0912',
    message: 'Canal WhatsApp Business (préparation v2) : alerte PDF prêt pour AgroAfrique Logistique.',
    createdAt: 'Hier · 16:40',
    read: true,
    deliveryStatus: 'future_preview',
    relatedRef: 'FAC-2026-0912',
  },
];

export function loadNotifications(companyId?: string): WorkspaceNotification[] {
  if (typeof window === 'undefined') return SEED_NOTIFICATIONS;
  try {
    const raw = window.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    const list: WorkspaceNotification[] = raw
      ? (JSON.parse(raw) as WorkspaceNotification[])
      : SEED_NOTIFICATIONS;
    const valid = Array.isArray(list) ? list : SEED_NOTIFICATIONS;
    return companyId
      ? valid.filter((n) => n.companyId === companyId)
      : valid;
  } catch {
    return SEED_NOTIFICATIONS;
  }
}

function persistNotifications(list: WorkspaceNotification[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT));
  } catch {
    // Ignore quota errors
  }
}

export function markNotificationRead(id: string): void {
  const all = loadNotifications();
  persistNotifications(
    all.map((n) => (n.id === id ? { ...n, read: true } : n)),
  );
}

export function markAllNotificationsRead(companyId: string): void {
  const all = loadNotifications();
  persistNotifications(
    all.map((n) =>
      n.companyId === companyId ? { ...n, read: true } : n,
    ),
  );
}

export function addNotificationRecord(
  input: Omit<WorkspaceNotification, 'id' | 'createdAt' | 'read'>,
): WorkspaceNotification {
  const nowStr = new Date().toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const entry: WorkspaceNotification = {
    ...input,
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: `Aujourd’hui · ${nowStr}`,
    read: false,
  };
  const all = loadNotifications();
  persistNotifications([entry, ...all].slice(0, 80));
  return entry;
}

export async function dispatchEmailViaResendProxy(params: {
  companyId: string;
  to: string;
  subject: string;
  html: string;
  fromName?: string;
  fromEmail?: string;
  relatedRef?: string;
}): Promise<{ ok: boolean; mode: 'resend_live' | 'resend_ready_preview'; detail: string }> {
  try {
    const res = await fetch('/api/notifications/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: params.to,
        subject: params.subject,
        html: params.html,
        fromName: params.fromName,
        fromEmail: params.fromEmail,
      }),
    });
    const json = (await res.json()) as {
      ok?: boolean;
      mode?: 'resend_live' | 'resend_ready_preview';
      detail?: string;
    };
    const mode = json.mode ?? 'resend_ready_preview';
    addNotificationRecord({
      companyId: params.companyId,
      channel: 'email',
      recipientRole: 'all',
      recipientLabel: params.to,
      title: params.subject,
      message:
        json.detail ??
        (mode === 'resend_live'
          ? 'Email envoyé via Resend API.'
          : 'Email formaté et prêt pour Resend (mode aperçu).'),
      deliveryStatus: mode === 'resend_live' ? 'sent' : 'resend_ready',
      relatedRef: params.relatedRef,
    });
    return {
      ok: Boolean(res.ok && json.ok !== false),
      mode,
      detail: json.detail ?? 'OK',
    };
  } catch {
    addNotificationRecord({
      companyId: params.companyId,
      channel: 'email',
      recipientRole: 'all',
      recipientLabel: params.to,
      title: params.subject,
      message: 'Notification e-mail mise en file (hors-ligne / passerelle Resend prête).',
      deliveryStatus: 'queued',
      relatedRef: params.relatedRef,
    });
    return {
      ok: false,
      mode: 'resend_ready_preview',
      detail: 'Mise en file locale (hors-ligne ou passerelle indisponible).',
    };
  }
}

export function triggerBrowserPushNotification(
  title: string,
  body: string,
): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: '/assets/aistudio/Logo_horizontal_bf1c54a4.png',
      });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
