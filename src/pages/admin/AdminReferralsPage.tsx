import { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck, Search, Download, CheckCircle2, XCircle, AlertTriangle, Wallet, RefreshCw, FileText
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { isDeveloperEmail } from '../../config/developers';
import { fetchAdminReferralConsole, runAdminReferralAction } from '../../lib/referralService';
import { formatCurrency, formatDate } from '../../lib/format';
import { downloadCSV } from '../../lib/export';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';

type AdminTab = 'referrals' | 'flagged' | 'payouts' | 'reconciliation' | 'audit';

export default function AdminReferralsPage() {
  const { user } = useAuth();
  const isAuthorized = isDeveloperEmail(user?.email);

  const [tab, setTab] = useState<AdminTab>('referrals');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [referrals, setReferrals] = useState<any[]>([]);
  const [payoutBalances, setPayoutBalances] = useState<any[]>([]);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [reconReport, setReconReport] = useState<any>(null);
  const [runningRecon, setRunningRecon] = useState(false);

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState<{ ref: any; mode: 'approve' | 'reject' } | null>(null);
  const [reviewReason, setReviewReason] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  // Payout modal state
  const [payoutTarget, setPayoutTarget] = useState<any | null>(null);
  const [payoutRef, setPayoutRef] = useState('');
  const [payoutNotes, setPayoutNotes] = useState('');

  useEffect(() => {
    if (isAuthorized) void loadConsole();
    else setLoading(false);
  }, [isAuthorized]);

  async function loadConsole() {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAdminReferralConsole();
      setReferrals(data.referrals || []);
      setPayoutBalances(data.payoutBalances || []);
      setPayouts(data.payouts || []);
      setAuditLogs(data.auditLogs || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load admin referral console.');
    } finally {
      setLoading(false);
    }
  }

  async function handleReviewSubmit() {
    if (!reviewTarget || reviewReason.trim().length < 5) {
      alert('Please enter a clear reason (at least 5 characters) for the audit trail.');
      return;
    }
    setSubmittingAction(true);
    try {
      await runAdminReferralAction({
        action: reviewTarget.mode === 'approve' ? 'approve_referral' : 'reject_referral',
        referralId: reviewTarget.ref.id,
        reason: reviewReason.trim(),
      });
      setReviewTarget(null);
      setReviewReason('');
      await loadConsole();
    } catch (err: any) {
      alert(err?.message || 'Action failed.');
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleRecordPayout() {
    if (!payoutTarget || !payoutRef.trim()) {
      alert('Payout reference is required.');
      return;
    }
    setSubmittingAction(true);
    try {
      await runAdminReferralAction({
        action: 'record_payout',
        referrerUserId: payoutTarget.referrer_user_id,
        rewardIds: payoutTarget.approvedRewardIds,
        payoutReference: payoutRef.trim(),
        payoutMethod: 'bank_transfer',
        notes: payoutNotes.trim(),
        confirmPaid: true,
      });
      setPayoutTarget(null);
      setPayoutRef('');
      setPayoutNotes('');
      await loadConsole();
    } catch (err: any) {
      alert(err?.message || 'Failed to record payout.');
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleRunReconciliation() {
    setRunningRecon(true);
    try {
      const res = await runAdminReferralAction({ action: 'run_reconciliation' });
      setReconReport(res.report);
      await loadConsole();
    } catch (err: any) {
      alert(err?.message || 'Reconciliation failed.');
    } finally {
      setRunningRecon(false);
    }
  }

  function handleExportCSV() {
    const rows = filteredReferrals.map((r) => [
      r.referral_code,
      r.referrerName,
      r.referredBusiness,
      formatDate(r.created_at),
      r.status,
      r.paystack_reference || '—',
      r.layer1_verified ? 'Yes' : 'No',
      r.layer2_verified ? 'Yes' : 'No',
      r.reward?.status || 'none',
      r.reward?.amount_naira || 0,
      r.fraud_score || 0,
    ]);
    downloadCSV(
      `rova-referrals-admin-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Code', 'Referrer', 'Referred Business', 'Date', 'Status', 'Paystack Ref', 'Layer 1', 'Layer 2', 'Reward Status', 'Reward (NGN)', 'Fraud Score'],
      rows
    );
  }

  const filteredReferrals = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = tab === 'flagged'
      ? referrals.filter((r) => r.status === 'under_review' || (r.flags && r.flags.some((f: any) => f.status === 'open')))
      : referrals;
    if (!q) return base;
    return base.filter((r) =>
      [r.referral_code, r.referrerName, r.referrerEmail, r.referredBusiness, r.referredEmail, r.paystack_reference]
        .some((v) => String(v || '').toLowerCase().includes(q))
    );
  }, [referrals, search, tab]);

  if (!isAuthorized) {
    return (
      <div style={{ padding: 40, textAlign: 'center', maxWidth: 460, margin: '60px auto' }}>
        <ShieldCheck size={42} color="var(--error)" style={{ margin: '0 auto 12px' }} />
        <h2 style={{ fontSize: 20, fontWeight: 800 }}>Access Denied</h2>
        <p style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>
          Platform administrator privileges are required to view the Referral Administration Console.
        </p>
      </div>
    );
  }

  return (
    <div className="mobile-p-4" style={{ padding: 24, maxWidth: 1240, margin: '0 auto', animation: 'fadeIn 0.25s ease' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 4px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={22} color="var(--accent-light)" /> Referral Administration &amp; Verification
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
            Inspect dual-layer Paystack evidence, review fraud flags, confirm payouts, and audit every action.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="secondary" icon={<Download size={14} />} onClick={handleExportCSV}>Export CSV</Button>
          <Button variant="secondary" icon={<RefreshCw size={14} />} onClick={() => void loadConsole()}>Refresh</Button>
        </div>
      </div>

      {error && (
        <div style={{ padding: '12px 16px', marginBottom: 16, borderRadius: 'var(--radius-md)', background: 'var(--error-dim)', color: 'var(--error)', fontSize: 13, fontWeight: 600 }}>
          {error}
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'inline-flex', padding: 4, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-lg)', marginBottom: 20, gap: 4, flexWrap: 'wrap' }}>
        {([
          { id: 'referrals', label: `All Referrals (${referrals.length})` },
          { id: 'flagged', label: `Flagged / Review (${referrals.filter((r) => r.status === 'under_review').length})` },
          { id: 'payouts', label: `Payouts (${payoutBalances.filter((p) => p.approvedAmount > 0).length})` },
          { id: 'reconciliation', label: 'Reconciliation' },
          { id: 'audit', label: `Audit Logs (${auditLogs.length})` },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            style={{
              padding: '7px 14px', borderRadius: 'var(--radius-md)', border: 'none', cursor: 'pointer',
              fontSize: 12.5, fontWeight: 600,
              background: tab === t.id ? 'var(--accent-primary)' : 'transparent',
              color: tab === t.id ? '#fff' : 'var(--text-secondary)',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <Card><div className="skeleton" style={{ height: 180 }} /></Card>
      ) : (tab === 'referrals' || tab === 'flagged') ? (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--bg-border)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Search size={15} color="var(--text-muted)" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by referral code, referrer, referred business, or Paystack ref..."
              style={{ flex: 1, border: 'none', background: 'transparent', color: 'var(--text-primary)', fontSize: 13, outline: 'none' }}
            />
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead>
                <tr style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--bg-border)', textAlign: 'left', fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  <th style={{ padding: '10px 14px' }}>Code</th>
                  <th style={{ padding: '10px 14px' }}>Referrer</th>
                  <th style={{ padding: '10px 14px' }}>Referred Business</th>
                  <th style={{ padding: '10px 14px' }}>Paystack Ref &amp; Verification</th>
                  <th style={{ padding: '10px 14px' }}>Status</th>
                  <th style={{ padding: '10px 14px' }}>Reward</th>
                  <th style={{ padding: '10px 14px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredReferrals.length === 0 ? (
                  <tr><td colSpan={7} style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>No matching referral records.</td></tr>
                ) : filteredReferrals.map((r) => (
                  <tr key={r.id} style={{ borderBottom: '1px solid var(--bg-border)' }}>
                    <td style={{ padding: '11px 14px', fontWeight: 700, color: 'var(--accent-light)' }}>{r.referral_code}</td>
                    <td style={{ padding: '11px 14px' }}>
                      <div style={{ fontWeight: 600 }}>{r.referrerName}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.referrerEmail}</div>
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <div style={{ fontWeight: 600 }}>{r.referredBusiness}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{formatDate(r.created_at)}</div>
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <div style={{ fontFamily: 'monospace', fontSize: 11.5 }}>{r.paystack_reference || 'No payment yet'}</div>
                      <div style={{ display: 'flex', gap: 5, marginTop: 4 }}>
                        <Badge variant={r.layer1_verified ? 'success' : 'default'}>L1: {r.layer1_verified ? 'Verified' : 'No'}</Badge>
                        <Badge variant={r.layer2_verified ? 'success' : 'default'}>L2: {r.layer2_verified ? 'Verified' : 'No'}</Badge>
                        {r.fraud_score > 0 && <Badge variant="error">Risk {r.fraud_score}</Badge>}
                      </div>
                    </td>
                    <td style={{ padding: '11px 14px' }}><Badge variant={r.status === 'paid' ? 'success' : r.status === 'under_review' ? 'warning' : r.status === 'rejected' || r.status === 'reversed' ? 'error' : 'info'}>{r.status}</Badge></td>
                    <td style={{ padding: '11px 14px', fontWeight: 700 }}>
                      {r.reward ? `${formatCurrency(r.reward.amount_naira)} (${r.reward.status})` : '₦0'}
                    </td>
                    <td style={{ padding: '11px 14px', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        {(r.layer1_verified || r.layer2_verified) && r.status !== 'paid' && r.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => { setReviewTarget({ ref: r, mode: 'approve' }); setReviewReason(''); }}
                            style={{ padding: '5px 10px', borderRadius: 6, background: 'var(--success-dim)', color: 'var(--success)', border: 'none', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                          >
                            <CheckCircle2 size={12} /> Approve
                          </button>
                        )}
                        {r.status !== 'paid' && r.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => { setReviewTarget({ ref: r, mode: 'reject' }); setReviewReason(''); }}
                            style={{ padding: '5px 10px', borderRadius: 6, background: 'var(--error-dim)', color: 'var(--error)', border: 'none', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                          >
                            <XCircle size={12} /> Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : tab === 'payouts' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--bg-border)', fontWeight: 700, fontSize: 14 }}>
              Referrer Balances (Separate Pending, Approved &amp; Paid)
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--bg-border)', textAlign: 'left', fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    <th style={{ padding: '10px 14px' }}>Referrer</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Pending</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Approved (Eligible)</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Paid Total</th>
                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Payout</th>
                  </tr>
                </thead>
                <tbody>
                  {payoutBalances.length === 0 ? (
                    <tr><td colSpan={5} style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>No reward balances yet.</td></tr>
                  ) : payoutBalances.map((b) => (
                    <tr key={b.referrer_user_id} style={{ borderBottom: '1px solid var(--bg-border)' }}>
                      <td style={{ padding: '11px 14px' }}>
                        <div style={{ fontWeight: 600 }}>{b.referrerName}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{b.referrerEmail}</div>
                      </td>
                      <td style={{ padding: '11px 14px', textAlign: 'right', color: 'var(--warning)' }}>{formatCurrency(b.pendingAmount)}</td>
                      <td style={{ padding: '11px 14px', textAlign: 'right', fontWeight: 800, color: 'var(--accent-light)' }}>{formatCurrency(b.approvedAmount)}</td>
                      <td style={{ padding: '11px 14px', textAlign: 'right', color: 'var(--success)', fontWeight: 700 }}>{formatCurrency(b.paidAmount)}</td>
                      <td style={{ padding: '11px 14px', textAlign: 'right' }}>
                        <Button
                          variant="primary"
                          icon={<Wallet size={13} />}
                          disabled={b.approvedAmount <= 0}
                          onClick={() => { setPayoutTarget(b); setPayoutRef(`PAYOUT-${Date.now()}`); setPayoutNotes(''); }}
                        >
                          Record Payout
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--bg-border)', fontWeight: 700, fontSize: 14 }}>
              Completed &amp; Initiated Payouts ({payouts.length})
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                <thead>
                  <tr style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--bg-border)', textAlign: 'left', fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    <th style={{ padding: '10px 14px' }}>Payout Ref</th>
                    <th style={{ padding: '10px 14px' }}>Amount</th>
                    <th style={{ padding: '10px 14px' }}>Status</th>
                    <th style={{ padding: '10px 14px' }}>Date</th>
                    <th style={{ padding: '10px 14px' }}>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {payouts.length === 0 ? (
                    <tr><td colSpan={5} style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>No payouts recorded yet.</td></tr>
                  ) : payouts.map((p) => (
                    <tr key={p.id} style={{ borderBottom: '1px solid var(--bg-border)' }}>
                      <td style={{ padding: '10px 14px', fontFamily: 'monospace', fontWeight: 600 }}>{p.payout_reference}</td>
                      <td style={{ padding: '10px 14px', fontWeight: 700 }}>{formatCurrency(p.amount_naira)}</td>
                      <td style={{ padding: '10px 14px' }}><Badge variant={p.status === 'confirmed' ? 'success' : 'warning'}>{p.status}</Badge></td>
                      <td style={{ padding: '10px 14px' }}>{formatDate(p.confirmed_at || p.created_at)}</td>
                      <td style={{ padding: '10px 14px', color: 'var(--text-secondary)' }}>{p.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : tab === 'reconciliation' ? (
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            <div>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Paystack ↔ Rova Payment Reconciliation</h3>
              <p style={{ fontSize: 12.5, color: 'var(--text-muted)', margin: '3px 0 0' }}>
                Compares Rova subscription_payments, live Paystack verifications, and referral_rewards to catch mismatches or refunds.
              </p>
            </div>
            <Button variant="primary" loading={runningRecon} icon={<RefreshCw size={14} />} onClick={handleRunReconciliation}>
              Run Live Reconciliation
            </Button>
          </div>
          {reconReport ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
                <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Rova Payments</div>
                  <div style={{ fontSize: 18, fontWeight: 800 }}>{reconReport.totals.rovaPayments}</div>
                </div>
                <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Paystack Verified</div>
                  <div style={{ fontSize: 18, fontWeight: 800 }}>{reconReport.totals.paystackTransactions}</div>
                </div>
                <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Rewards Checked</div>
                  <div style={{ fontSize: 18, fontWeight: 800 }}>{reconReport.totals.referralRewards}</div>
                </div>
                <div style={{ padding: 12, borderRadius: 10, background: reconReport.totals.issueCount > 0 ? 'var(--error-dim)' : 'var(--success-dim)' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Flagged Issues</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: reconReport.totals.issueCount > 0 ? 'var(--error)' : 'var(--success)' }}>
                    {reconReport.totals.issueCount}
                  </div>
                </div>
              </div>
              {reconReport.issues.length === 0 ? (
                <div style={{ padding: 20, textAlign: 'center', color: 'var(--success)', fontWeight: 600 }}>
                  All checked payments and referral rewards reconcile cleanly!
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {reconReport.issues.map((iss: any, idx: number) => (
                    <div key={idx} style={{ padding: '10px 14px', borderRadius: 8, background: 'var(--error-dim)', border: '1px solid rgba(239,68,68,0.25)', fontSize: 12.5 }}>
                      <strong><AlertTriangle size={13} style={{ verticalAlign: 'middle' }} /> {iss.type}</strong> — <code>{iss.payment_reference}</code>: {iss.details}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div style={{ padding: '28px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              Click <strong>Run Live Reconciliation</strong> to verify Rova payments against Paystack.
            </div>
          )}
        </Card>
      ) : (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--bg-border)', fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileText size={15} /> Immutable Referral Audit Trail
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--bg-border)', textAlign: 'left', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  <th style={{ padding: '9px 14px' }}>Timestamp</th>
                  <th style={{ padding: '9px 14px' }}>Role</th>
                  <th style={{ padding: '9px 14px' }}>Action</th>
                  <th style={{ padding: '9px 14px' }}>Entity</th>
                  <th style={{ padding: '9px 14px' }}>Reason</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id} style={{ borderBottom: '1px solid var(--bg-border)' }}>
                    <td style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}>{new Date(log.created_at).toLocaleString()}</td>
                    <td style={{ padding: '9px 14px' }}><Badge variant="default">{log.actor_role}</Badge></td>
                    <td style={{ padding: '9px 14px', fontWeight: 600 }}>{log.action}</td>
                    <td style={{ padding: '9px 14px', fontFamily: 'monospace' }}>{log.entity_type}:{String(log.entity_id).slice(0, 12)}</td>
                    <td style={{ padding: '9px 14px', color: 'var(--text-secondary)' }}>{log.reason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Approve / Reject Modal */}
      <Modal
        open={!!reviewTarget}
        onClose={() => setReviewTarget(null)}
        title={reviewTarget?.mode === 'approve' ? 'Approve Referral Reward' : 'Reject Referral'}
        size="sm"
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setReviewTarget(null)}>Cancel</Button>
            <Button variant="primary" loading={submittingAction} onClick={handleReviewSubmit}>
              Confirm {reviewTarget?.mode === 'approve' ? 'Approval' : 'Rejection'}
            </Button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>
            Every administrative decision requires a clear reason and is permanently recorded in the immutable audit log.
          </p>
          <Input
            label="Audit Reason *"
            placeholder="e.g. Verified Paystack receipt and cleared shared-office IP flag"
            value={reviewReason}
            onChange={(e) => setReviewReason(e.target.value)}
            required
          />
        </div>
      </Modal>

      {/* Record Payout Modal */}
      <Modal
        open={!!payoutTarget}
        onClose={() => setPayoutTarget(null)}
        title="Confirm Referral Payout"
        size="sm"
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setPayoutTarget(null)}>Cancel</Button>
            <Button variant="primary" loading={submittingAction} onClick={handleRecordPayout}>
              Confirm Paid ({formatCurrency(payoutTarget?.approvedAmount || 0)})
            </Button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 13 }}>
            Paying <strong>{payoutTarget?.referrerName}</strong> — <strong>{formatCurrency(payoutTarget?.approvedAmount || 0)}</strong> ({payoutTarget?.approvedRewardIds?.length || 0} approved rewards).
          </div>
          <Input
            label="Bank Transfer / Payout Reference *"
            value={payoutRef}
            onChange={(e) => setPayoutRef(e.target.value)}
            required
          />
          <Input
            label="Payout Notes (Optional)"
            placeholder="Bank name, batch ref, confirmation details..."
            value={payoutNotes}
            onChange={(e) => setPayoutNotes(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
