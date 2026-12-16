export type OfflineActionType =
  | 'stage_change'
  | 'checklist_toggle'
  | 'meter_update'
  | 'attachment_add'
  | 'signature_capture'
  | 'notes_update';

export interface OfflineQueuedAction {
  id: string;
  companyId: string;
  actorName: string;
  actionType: OfflineActionType;
  targetRef: string;
  summary: string;
  createdAt: string;
}

const QUEUE_KEY = 'maintenax_offline_queue_v1';
const SIMULATED_OFFLINE_KEY = 'maintenax_simulated_offline_v1';
export const OFFLINE_SYNC_EVENT = 'maintenax:offline-queue-updated';

export function loadOfflineQueue(companyId?: string): OfflineQueuedAction[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OfflineQueuedAction[];
    if (!Array.isArray(parsed)) return [];
    return companyId
      ? parsed.filter((item) => item.companyId === companyId)
      : parsed;
  } catch {
    return [];
  }
}

function saveOfflineQueue(items: OfflineQueuedAction[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(OFFLINE_SYNC_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function enqueueOfflineAction(
  action: Omit<OfflineQueuedAction, 'id' | 'createdAt'>,
): OfflineQueuedAction {
  const entry: OfflineQueuedAction = {
    ...action,
    id: `off-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  };
  const current = loadOfflineQueue();
  saveOfflineQueue([entry, ...current]);
  return entry;
}

export function flushOfflineQueue(companyId?: string): OfflineQueuedAction[] {
  const all = loadOfflineQueue();
  const flushed = companyId
    ? all.filter((item) => item.companyId === companyId)
    : all;
  const remaining = companyId
    ? all.filter((item) => item.companyId !== companyId)
    : [];
  saveOfflineQueue(remaining);
  return flushed;
}

export function getSimulatedOfflineMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIMULATED_OFFLINE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSimulatedOfflineMode(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SIMULATED_OFFLINE_KEY,
      enabled ? 'true' : 'false',
    );
    window.dispatchEvent(new CustomEvent(OFFLINE_SYNC_EVENT));
  } catch {
    // Ignore storage errors
  }
}
