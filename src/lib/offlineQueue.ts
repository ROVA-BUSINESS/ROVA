import { supabase } from './supabase';
import { invalidateOnTransactionMutation } from './queryClient';

const QUEUE_KEY_PREFIX = 'rova_offline_tx_queue_v1_';
export const OFFLINE_QUEUE_EVENT = 'rova-offline-queue-changed';
export const OFFLINE_SYNC_DONE_EVENT = 'rova-offline-sync-done';

export interface OfflineTransactionItem {
  offlineId: string;
  userId: string;
  actorId: string;
  payload: Record<string, any>;
  queuedAt: string;
  retries: number;
  lastError?: string;
}

const syncingUsers = new Set<string>();

export function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('load failed') ||
    msg.includes('internet_disconnected') ||
    msg.includes('fetch failed') ||
    msg.includes('timeout')
  );
}

function queueStorageKey(userId: string): string {
  return `${QUEUE_KEY_PREFIX}${userId}`;
}

export function getOfflineQueue(userId?: string | null): OfflineTransactionItem[] {
  if (!userId || typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(queueStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(userId: string, items: OfflineTransactionItem[]) {
  if (typeof window === 'undefined') return;
  try {
    if (items.length === 0) {
      localStorage.removeItem(queueStorageKey(userId));
    } else {
      localStorage.setItem(queueStorageKey(userId), JSON.stringify(items));
    }
    window.dispatchEvent(new CustomEvent(OFFLINE_QUEUE_EVENT, { detail: { userId, count: items.length } }));
  } catch {
    // Ignore storage quota errors
  }
}

export function enqueueOfflineTransaction(
  userId: string,
  actorId: string,
  payload: Record<string, any>
): OfflineTransactionItem {
  const item: OfflineTransactionItem = {
    offlineId: `offline-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    userId,
    actorId,
    payload,
    queuedAt: new Date().toISOString(),
    retries: 0,
  };
  const current = getOfflineQueue(userId);
  saveOfflineQueue(userId, [item, ...current]);
  return item;
}

export function removeOfflineQueueItem(userId: string, offlineId: string): void {
  const current = getOfflineQueue(userId);
  saveOfflineQueue(
    userId,
    current.filter((item) => item.offlineId !== offlineId)
  );
}

export function subscribeOfflineQueue(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback();
  window.addEventListener(OFFLINE_QUEUE_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(OFFLINE_QUEUE_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export async function syncOfflineQueue(
  userId: string
): Promise<{ synced: number; failed: number; remaining: number }> {
  if (!userId) return { synced: 0, failed: 0, remaining: 0 };
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { synced: 0, failed: 0, remaining: getOfflineQueue(userId).length };
  }
  if (syncingUsers.has(userId)) {
    return { synced: 0, failed: 0, remaining: getOfflineQueue(userId).length };
  }

  const queue = getOfflineQueue(userId);
  if (queue.length === 0) return { synced: 0, failed: 0, remaining: 0 };

  syncingUsers.add(userId);
  let synced = 0;
  let failed = 0;
  const remainingItems: OfflineTransactionItem[] = [];

  try {
    // Sync oldest-first so chronological order is preserved
    const ordered = [...queue].reverse();
    for (const item of ordered) {
      try {
        let { data: inserted, error } = await supabase
          .from('transactions')
          .insert(item.payload)
          .select('id');

        if (
          error &&
          (error.code === '42703' ||
            error.code === 'PGRST204' ||
            /classification_type/i.test(error.message || ''))
        ) {
          const { classification_type: _omit, ...withoutClass } = item.payload;
          const retry = await supabase.from('transactions').insert(withoutClass).select('id');
          inserted = retry.data;
          error = retry.error;
        }

        if (error && item.payload.account_id && /deleted_at/i.test(error.message || '')) {
          const retry = await supabase
            .from('transactions')
            .insert({ ...item.payload, account_id: null })
            .select('id');
          inserted = retry.data;
          error = retry.error;
        }

        if (error) {
          failed++;
          remainingItems.push({
            ...item,
            retries: item.retries + 1,
            lastError: error.message,
          });
        } else {
          synced++;
          const insertedId = inserted?.[0]?.id;
          if (insertedId) {
            try {
              await supabase.from('activity_logs').insert({
                owner_id: userId,
                user_id: item.actorId || userId,
                action: 'created',
                entity_type: 'transaction',
                entity_id: insertedId,
                entity_label: `${item.payload.description || 'Transaction'} — Price: ₦${Number(item.payload.amount || 0).toLocaleString()} (Offline Sync)`,
                metadata: {
                  amount: Number(item.payload.amount || 0),
                  type: item.payload.type,
                  source: 'offline_sync',
                },
              });
            } catch {
              // Non-fatal
            }
          }
        }
      } catch (err: any) {
        failed++;
        remainingItems.push({
          ...item,
          retries: item.retries + 1,
          lastError: err?.message || 'Network error',
        });
      }
    }

    saveOfflineQueue(userId, remainingItems.reverse());

    if (synced > 0) {
      invalidateOnTransactionMutation(userId);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(OFFLINE_SYNC_DONE_EVENT, { detail: { userId, synced } }));
      }
    }

    return { synced, failed, remaining: remainingItems.length };
  } finally {
    syncingUsers.delete(userId);
  }
}
