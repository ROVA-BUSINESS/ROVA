import { useCallback, useEffect, useState } from 'react';
import { WifiOff, RefreshCw, CheckCircle2, CloudUpload } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getOfflineQueue,
  subscribeOfflineQueue,
  syncOfflineQueue,
} from '../../lib/offlineQueue';

export default function OfflineSyncBanner() {
  const { user, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState<number>(() =>
    getOfflineQueue(effectiveUserId).length
  );
  const [syncing, setSyncing] = useState(false);
  const [syncedMsg, setSyncedMsg] = useState('');

  const refreshCount = useCallback(() => {
    setPendingCount(getOfflineQueue(effectiveUserId).length);
  }, [effectiveUserId]);

  const runSync = useCallback(async () => {
    if (!effectiveUserId || !navigator.onLine) return;
    const countBefore = getOfflineQueue(effectiveUserId).length;
    if (countBefore === 0) return;
    setSyncing(true);
    try {
      const res = await syncOfflineQueue(effectiveUserId);
      refreshCount();
      if (res.synced > 0) {
        setSyncedMsg(
          `Synced ${res.synced} offline transaction${res.synced === 1 ? '' : 's'} to your books.`
        );
        window.setTimeout(() => setSyncedMsg(''), 4000);
      }
    } finally {
      setSyncing(false);
    }
  }, [effectiveUserId, refreshCount]);

  useEffect(() => {
    refreshCount();
    const unsub = subscribeOfflineQueue(refreshCount);

    const handleOnline = () => {
      setIsOnline(true);
      void runSync();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Auto-sync any leftover queued transactions when opening the app online
    if (typeof navigator !== 'undefined' && navigator.onLine && effectiveUserId) {
      if (getOfflineQueue(effectiveUserId).length > 0) {
        void runSync();
      }
    }

    return () => {
      unsub();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [effectiveUserId, refreshCount, runSync]);

  if (isOnline && pendingCount === 0 && !syncedMsg) {
    return null;
  }

  if (syncedMsg && isOnline && pendingCount === 0) {
    return (
      <div
        style={{
          marginBottom: 14,
          padding: '10px 14px',
          borderRadius: 12,
          background: 'rgba(16, 185, 129, 0.12)',
          border: '1px solid rgba(16, 185, 129, 0.35)',
          color: '#10b981',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          fontSize: 12.5,
          fontWeight: 600,
        }}
      >
        <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
        <span>{syncedMsg}</span>
      </div>
    );
  }

  if (!isOnline) {
    return (
      <div
        style={{
          marginBottom: 14,
          padding: '10px 14px',
          borderRadius: 12,
          background: 'rgba(245, 158, 11, 0.12)',
          border: '1px solid rgba(245, 158, 11, 0.35)',
          color: '#f59e0b',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
          fontSize: 12.5,
          fontWeight: 600,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <WifiOff size={15} style={{ flexShrink: 0 }} />
          <span>
            Offline mode — viewing saved data. New transactions are saved locally and will sync automatically when signal returns.
          </span>
        </div>
        {pendingCount > 0 && (
          <span
            style={{
              padding: '3px 9px',
              borderRadius: 999,
              background: 'rgba(245, 158, 11, 0.2)',
              fontSize: 11.5,
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            {pendingCount} pending sync
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      style={{
        marginBottom: 14,
        padding: '10px 14px',
        borderRadius: 12,
        background: 'rgba(124, 58, 237, 0.12)',
        border: '1px solid rgba(124, 58, 237, 0.35)',
        color: 'var(--text-primary)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        flexWrap: 'wrap',
        fontSize: 12.5,
        fontWeight: 600,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <CloudUpload size={15} color="var(--accent-light)" style={{ flexShrink: 0 }} />
        <span>
          {pendingCount} offline transaction{pendingCount === 1 ? '' : 's'} waiting to sync.
        </span>
      </div>
      <button
        type="button"
        onClick={() => void runSync()}
        disabled={syncing}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          padding: '5px 12px',
          borderRadius: 8,
          background: 'var(--accent-primary)',
          color: '#ffffff',
          border: 'none',
          fontSize: 12,
          fontWeight: 700,
          cursor: syncing ? 'wait' : 'pointer',
          opacity: syncing ? 0.75 : 1,
        }}
      >
        <RefreshCw size={12} style={syncing ? { animation: 'spin 1s linear infinite' } : undefined} />
        {syncing ? 'Syncing...' : 'Sync Now'}
      </button>
    </div>
  );
}
