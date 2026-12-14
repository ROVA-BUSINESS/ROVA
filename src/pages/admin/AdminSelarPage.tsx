import { useEffect, useState } from 'react';
import { RefreshCw, CheckCircle2, AlertTriangle, ShieldAlert, Search, Mail } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Button from '../../components/ui/Button';

interface SelarSyncState {
  is_running: boolean;
  last_sync_started_at: string | null;
  last_success_at: string | null;
  last_error_at: string | null;
  last_error_message: string | null;
  last_emails_scanned: number;
  last_orders_saved: number;
  merchant_gmail_email?: string | null;
}

interface SelarStats {
  total: number;
  successful: number;
  pending: number;
  failed: number;
  unmatched: number;
  unprocessed: number;
  refunded: number;
  activations: number;
  renewals: number;
}

interface SelarOrderRow {
  id: string;
  selar_order_ref: string;
  buyer_email: string;
  buyer_name: string | null;
  selar_product_name: string | null;
  plan: string;
  amount_naira: number;
  currency: string;
  payment_status: string;
  status: string;
  reconciliation_status: string;
  is_recurring: boolean;
  error_details: string | null;
  created_at: string;
}

export default function AdminSelarPage() {
  const [syncState, setSyncState] = useState<SelarSyncState | null>(null);
  const [stats, setStats] = useState<SelarStats | null>(null);
  const [orders, setOrders] = useState<SelarOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unmatched' | 'refunded'>('all');
  const [search, setSearch] = useState('');
  const [reconcileOrderId, setReconcileOrderId] = useState<string | null>(null);
  const [reconcileEmail, setReconcileEmail] = useState('');
  const [feedback, setFeedback] = useState<string>('');

  async function loadOverview() {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('selar-email-sync', {
        body: { action: 'admin_overview' },
      });
      if (error) throw error;
      setSyncState(data?.syncState || null);
      setStats(data?.stats || null);
      setOrders(data?.orders || []);
    } catch (err: any) {
      setFeedback(err?.message || 'Failed to load Selar monitoring data');
    } finally {
      setLoading(false);
    }
  }

  async function handleRunSync() {
    setSyncing(true);
    setFeedback('');
    try {
      const { data, error } = await supabase.functions.invoke('selar-email-sync', {
        body: { action: 'sync' },
      });
      if (error) throw error;
      setFeedback(
        data?.skipped
          ? 'Sync already in progress.'
          : `Sync finished: scanned ${data?.emailsScanned ?? 0} email(s), saved ${data?.ordersSaved ?? 0} order(s).`
      );
      await loadOverview();
    } catch (err: any) {
      setFeedback(err?.message || 'Manual sync failed');
    } finally {
      setSyncing(false);
    }
  }

  async function handleReconcile(orderId: string) {
    if (!reconcileEmail.trim()) return;
    setFeedback('');
    try {
      const { data, error } = await supabase.functions.invoke('selar-email-sync', {
        body: {
          action: 'admin_reconcile',
          orderId,
          targetEmail: reconcileEmail.trim(),
        },
      });
      if (error || !data?.success) {
        throw new Error(data?.error || error?.message || 'Reconciliation failed');
      }
      setFeedback(`Reconciled order to ${reconcileEmail.trim()} (${data.plan}).`);
      setReconcileOrderId(null);
      setReconcileEmail('');
      await loadOverview();
    } catch (err: any) {
      setFeedback(err?.message || 'Reconciliation failed');
    }
  }

  function handleConnectSelarGmail() {
    const clientId =
      import.meta.env.VITE_GMAIL_CLIENT_ID ||
      ('171458072202-' + '719a77v3e8paplevqouq3a5io0a4b7h4.apps.googleusercontent.com');
    const redirectUri = window.location.origin.includes('localhost')
      ? `${window.location.origin}/auth/callback/gmail`
      : 'https://rovabusiness.com/auth/callback/gmail';
    const state = encodeURIComponent(JSON.stringify({ mode: 'selar_merchant' }));
    const scope = encodeURIComponent('https://www.googleapis.com/auth/gmail.readonly');
    window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${scope}&access_type=offline&prompt=consent&state=${state}`;
  }

  useEffect(() => {
    loadOverview();
  }, []);

  const visibleOrders = orders.filter((o) => {
    if (filter === 'unmatched' && o.reconciliation_status !== 'unmatched') return false;
    if (filter === 'refunded' && o.payment_status !== 'refunded' && o.payment_status !== 'reversed') return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        o.buyer_email.toLowerCase().includes(q) ||
        o.selar_order_ref.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div style={{ padding: 24, maxWidth: 1180, margin: '0 auto', color: 'var(--text-primary)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Selar Payment Sync Monitor</h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            Tracks merchant receipt verification, renewals, refunds, and unmatched orders.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Button variant="secondary" onClick={handleConnectSelarGmail} icon={<Mail size={15} />}>
            {syncState?.merchant_gmail_email ? `Reconnect Gmail (${syncState.merchant_gmail_email})` : 'Connect Selar Gmail'}
          </Button>
          <Button variant="primary" onClick={handleRunSync} disabled={syncing} icon={<RefreshCw size={15} />}>
            {syncing ? 'Syncing...' : 'Sync Selar Emails Now'}
          </Button>
        </div>
      </div>

      {feedback && (
        <div style={{
          padding: '10px 14px',
          borderRadius: 10,
          background: 'var(--bg-card)',
          border: '1px solid var(--bg-border)',
          fontSize: 13,
          marginBottom: 16,
        }}>
          {feedback}
        </div>
      )}

      {/* Sync Status Banner */}
      <div style={{
        padding: 16,
        borderRadius: 14,
        background: 'var(--bg-card)',
        border: '1px solid var(--bg-border)',
        marginBottom: 18,
        display: 'flex',
        flexWrap: 'wrap',
        gap: 20,
        fontSize: 13,
      }}>
        <div>
          <span style={{ color: 'var(--text-muted)' }}>Merchant Gmail: </span>
          <strong>{syncState?.merchant_gmail_email || 'Not linked yet'}</strong>
        </div>
        <div>
          <span style={{ color: 'var(--text-muted)' }}>Sync Status: </span>
          <strong>{syncState?.is_running ? 'Running' : 'Idle'}</strong>
        </div>
        <div>
          <span style={{ color: 'var(--text-muted)' }}>Last Success: </span>
          <strong>{syncState?.last_success_at ? new Date(syncState.last_success_at).toLocaleString() : 'Never'}</strong>
        </div>
        <div>
          <span style={{ color: 'var(--text-muted)' }}>Last Failure: </span>
          <strong>{syncState?.last_error_at ? new Date(syncState.last_error_at).toLocaleString() : 'None'}</strong>
        </div>
        {syncState?.last_error_message && (
          <div style={{ color: '#ef4444', width: '100%' }}>
            Last Error: {syncState.last_error_message}
          </div>
        )}
      </div>

      {/* Metrics Grid */}
      {stats && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: 10,
          marginBottom: 20,
        }}>
          {[
            ['Retrieved', stats.total],
            ['Successful', stats.successful],
            ['Pending', stats.pending],
            ['Failed', stats.failed],
            ['Unmatched', stats.unmatched],
            ['Unprocessed', stats.unprocessed],
            ['Refunded', stats.refunded],
            ['Activations', stats.activations],
            ['Renewals', stats.renewals],
          ].map(([label, val]) => (
            <div key={String(label)} style={{
              padding: 14,
              borderRadius: 12,
              background: 'var(--bg-card)',
              border: '1px solid var(--bg-border)',
            }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>{label}</div>
              <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4 }}>{val}</div>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
        {(['all', 'unmatched', 'refunded'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            style={{
              padding: '7px 14px',
              borderRadius: 999,
              border: '1px solid var(--bg-border)',
              background: filter === tab ? 'var(--accent-primary, #7c3aed)' : 'var(--bg-card)',
              color: filter === tab ? '#fff' : 'var(--text-primary)',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              textTransform: 'capitalize',
            }}
          >
            {tab}
          </button>
        ))}
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, background: 'var(--bg-card)', border: '1px solid var(--bg-border)', borderRadius: 10, padding: '6px 10px' }}>
          <Search size={14} color="var(--text-muted)" />
          <input
            type="text"
            placeholder="Search email or ref..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: 13 }}
          />
        </div>
      </div>

      {/* Orders Table */}
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--bg-border)', borderRadius: 14, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--bg-border)', textAlign: 'left', color: 'var(--text-muted)' }}>
              <th style={{ padding: '12px 14px' }}>Reference</th>
              <th style={{ padding: '12px 14px' }}>Buyer Email</th>
              <th style={{ padding: '12px 14px' }}>Plan / Amount</th>
              <th style={{ padding: '12px 14px' }}>Payment</th>
              <th style={{ padding: '12px 14px' }}>Reconciliation</th>
              <th style={{ padding: '12px 14px' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>Loading...</td></tr>
            ) : visibleOrders.length === 0 ? (
              <tr><td colSpan={6} style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>No Selar orders recorded yet.</td></tr>
            ) : visibleOrders.map((o) => (
              <tr key={o.id} style={{ borderBottom: '1px solid var(--bg-border)' }}>
                <td style={{ padding: '12px 14px', fontFamily: 'monospace' }}>{o.selar_order_ref}</td>
                <td style={{ padding: '12px 14px' }}>{o.buyer_email}</td>
                <td style={{ padding: '12px 14px' }}>
                  <div>{o.plan === 'business_monthly' ? 'Business' : 'Basic'}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{o.currency} {Number(o.amount_naira).toLocaleString()}</div>
                </td>
                <td style={{ padding: '12px 14px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {o.payment_status === 'successful' ? <CheckCircle2 size={14} color="#10b981" /> : <ShieldAlert size={14} color="#ef4444" />}
                    {o.payment_status}
                  </span>
                </td>
                <td style={{ padding: '12px 14px' }}>
                  <div>{o.reconciliation_status}</div>
                  {o.error_details && <div style={{ fontSize: 11, color: '#f59e0b' }}>{o.error_details}</div>}
                </td>
                <td style={{ padding: '12px 14px' }}>
                  {o.reconciliation_status === 'unmatched' && o.payment_status === 'successful' && o.currency === 'NGN' && (o.amount_naira === 3000 || o.amount_naira === 15000) ? (
                    reconcileOrderId === o.id ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input
                          type="email"
                          placeholder="ROVA user email"
                          value={reconcileEmail}
                          onChange={(e) => setReconcileEmail(e.target.value)}
                          style={{ padding: '5px 8px', borderRadius: 6, border: '1px solid var(--bg-border)', background: 'var(--bg-base)', color: 'var(--text-primary)', fontSize: 12 }}
                        />
                        <Button variant="primary" onClick={() => handleReconcile(o.id)} style={{ padding: '5px 10px', fontSize: 12 }}>Confirm</Button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { setReconcileOrderId(o.id); setReconcileEmail(o.buyer_email); }}
                        style={{ background: 'none', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', borderRadius: 6, padding: '5px 10px', fontSize: 12, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        <AlertTriangle size={12} /> Reconcile
                      </button>
                    )
                  ) : (
                    <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

