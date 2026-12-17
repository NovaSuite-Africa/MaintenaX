import type { RoleCode } from '../modules/auth/types';
import {
  fetchNotificationsDb,
  insertNotificationDb,
  markAllNotificationsReadDb,
  markNotificationReadDb,
} from '../services/supabase-data';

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

export const NOTIFICATIONS_UPDATED_EVENT = 'maintenax:notifications-updated';

function emitUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT));
  }
}

export async function fetchWorkspaceNotifications(
  companyId: string,
): Promise<WorkspaceNotification[]> {
  return fetchNotificationsDb(companyId);
}

export async function markNotificationRead(id: string): Promise<void> {
  await markNotificationReadDb(id);
  emitUpdated();
}

export async function markAllNotificationsRead(
  companyId: string,
): Promise<void> {
  await markAllNotificationsReadDb(companyId);
  emitUpdated();
}

export async function addNotificationRecord(
  input: Omit<WorkspaceNotification, 'id' | 'createdAt' | 'read'>,
): Promise<WorkspaceNotification | null> {
  const created = await insertNotificationDb({
    companyId: input.companyId,
    recipientRole: input.recipientRole,
    recipientLabel: input.recipientLabel,
    channel: input.channel,
    title: input.title,
    body: input.message,
    deliveryStatus: input.deliveryStatus,
    relatedRef: input.relatedRef,
  });
  emitUpdated();
  return created;
}

export async function dispatchEmailViaResendProxy(params: {
  companyId: string;
  to: string;
  subject: string;
  html: string;
  fromName?: string;
  fromEmail?: string;
  relatedRef?: string;
}): Promise<{
  ok: boolean;
  mode: 'resend_live' | 'resend_ready_preview';
  detail: string;
}> {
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
    await addNotificationRecord({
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
    await addNotificationRecord({
      companyId: params.companyId,
      channel: 'email',
      recipientRole: 'all',
      recipientLabel: params.to,
      title: params.subject,
      message:
        'Notification e-mail en attente (hors-ligne / passerelle Resend indisponible).',
      deliveryStatus: 'queued',
      relatedRef: params.relatedRef,
    });
    return {
      ok: false,
      mode: 'resend_ready_preview',
      detail: 'Passerelle e-mail indisponible pour le moment.',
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
