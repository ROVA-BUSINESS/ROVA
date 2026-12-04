import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Gift, Copy, Check, Share2, Users, CheckCircle2, Clock, AlertTriangle, Wallet, ShieldCheck, RefreshCw
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { isDeveloperEmail } from '../config/developers';
import { fetchReferralDashboard, type ReferralDashboardData } from '../lib/referralService';
import { queryClient } from '../lib/queryClient';
import { formatCurrency, formatDate } from '../lib/format';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import PayoutBankCard from '../components/referrals/PayoutBankCard';

export default function ReferralsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isPlatformAdmin = isDeveloperEmail(user?.email);

  const [data, setData] = useState<ReferralDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    void loadDashboard(false);
  }, [user?.id]);

  async function loadDashboard(forceRefresh = true) {
    const cacheKey = ['referrals', user?.id || 'me', 'dashboard'] as const;
    const cached = queryClient.getQueryData<ReferralDashboardData>(cacheKey);
    if (cached && !forceRefresh) {
      setData(cached);
      setLoading(false);
    } else if (!cached) {
      setLoading(true);
    }
    setError('');
    try {
      if (forceRefresh) {
        await queryClient.invalidateQueries({ queryKey: cacheKey });
      }
      const res = await queryClient.fetchQuery({
        queryKey: cacheKey,
        staleTime: 2 * 60 * 1000,
        gcTime: 15 * 60 * 1000,
        queryFn: () => fetchReferralDashboard(),
      });
      setData(res);
    } catch (err: any) {
      if (!cached) {
        setError(err?.message || 'Unable to load referral data right now.');
      }
    } finally {
      setLoading(false);
    }
  }

  const displayShareUrl = data?.shortReferralUrl || data?.referralUrl || '';

  function handleCopyUrl() {
    if (!displayShareUrl) return;
    navigator.clipboard?.writeText(displayShareUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2200);
  }

  function handleCopyCode() {
    if (!data?.referralCode) return;
    navigator.clipboard?.writeText(data.referralCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2200);
  }

  async function handleShare() {
    if (!displayShareUrl) return;
    const text = `Manage your business finances, invoicing, and taxes with RovaFlow! Sign up with my referral link: ${displayShareUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Join RovaFlow', text, url: displayShareUrl });
        return;
      } catch {
        // user cancelled or fallback to WhatsApp
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  }

  const ov = data?.overview || {
    totalReferrals: 0,
    registeredReferrals: 0,
    paidAndVerifiedReferrals: 0,
    pendingPaymentConfirmations: 0,
    underReviewReferrals: 0,
    totalRewardsEarned: 0,
    rewardsAwaitingPayout: 0,
    totalRewardsPaid: 0,
  };

  return (
    <div className="mobile-p-4" style={{ padding: 24, maxWidth: 1120, margin: '0 auto', animation: 'fadeIn 0.25s ease' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 22 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 4px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Gift size={22} color="var(--accent-light)" /> Refer &amp; Earn ₦1,000
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: 0 }}>
            Invite Nigerian businesses to RovaFlow and earn ₦1,000 for every independently verified ₦3,000 Basic or ₦15,000 Business subscription.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="secondary" icon={<RefreshCw size={14} />} onClick={() => void loadDashboard()}>
            Refresh
          </Button>
          {isPlatformAdmin && (
            <Button variant="primary" icon={<ShieldCheck size={14} />} onClick={() => navigate('/app/admin/referrals')}>
              Admin Referral Console
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div style={{
          padding: '12px 16px', marginBottom: 18, borderRadius: 'var(--radius-md)',
          background: 'var(--error-dim)', border: '1px solid rgba(239,68,68,0.3)',
          color: 'var(--error)', fontSize: 13, fontWeight: 600,
        }}>
          {error}
        </div>
      )}

      {/* Referral Link Card */}
      <Card style={{
        marginBottom: 22,
        background: 'linear-gradient(135deg, rgba(124,58,237,0.12), rgba(16,185,129,0.06))',
        border: '1px solid var(--accent-border)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ flex: 1, minWidth: 260 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent-light)', marginBottom: 6 }}>
              Your Unique Referral Link
            </div>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
              padding: '10px 14px', borderRadius: 'var(--radius-md)',
              background: 'var(--bg-card)', border: '1px solid var(--bg-border)',
            }}>
              <code style={{ fontSize: 13, color: 'var(--text-primary)', flex: 1, wordBreak: 'break-all' }}>
                {loading ? 'Generating your unique referral link...' : (displayShareUrl || 'Unavailable')}
              </code>
              <Button variant="primary" icon={copiedUrl ? <Check size={14} /> : <Copy size={14} />} onClick={handleCopyUrl} disabled={!displayShareUrl}>
                {copiedUrl ? 'Copied!' : 'Copy Link'}
              </Button>
              <Button variant="secondary" icon={<Share2 size={14} />} onClick={handleShare} disabled={!displayShareUrl}>
                Share
              </Button>
            </div>
          </div>

          <div style={{
            padding: '12px 16px', borderRadius: 'var(--radius-md)',
            background: 'var(--bg-card)', border: '1px solid var(--bg-border)', minWidth: 185,
          }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Referral Code</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 6 }}>
              <span style={{ fontSize: 18, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: 'var(--accent-light)' }}>
                {data?.referralCode || '—'}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 4 }}
                title="Copy referral code"
              >
                {copiedCode ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Paystack Verified Payout Bank Account */}
      <PayoutBankCard initialAccount={data?.payoutAccount} />

      {/* Overview KPI Grid (All 8 Required Metrics) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14, marginBottom: 24 }}>
        {[
          { label: 'Total Referrals', value: String(ov.totalReferrals), icon: Users, color: 'var(--text-primary)' },
          { label: 'Registered Referrals', value: String(ov.registeredReferrals), icon: Users, color: 'var(--text-secondary)' },
          { label: 'Paid & Verified', value: String(ov.paidAndVerifiedReferrals), icon: CheckCircle2, color: 'var(--success)' },
          { label: 'Pending Confirmations', value: String(ov.pendingPaymentConfirmations), icon: Clock, color: 'var(--warning)' },
          { label: 'Under Review', value: String(ov.underReviewReferrals), icon: AlertTriangle, color: '#f97316' },
          { label: 'Total Rewards Earned', value: formatCurrency(ov.totalRewardsEarned), icon: Gift, color: 'var(--accent-light)' },
          { label: 'Awaiting Payout', value: formatCurrency(ov.rewardsAwaitingPayout), icon: Wallet, color: 'var(--warning)' },
          { label: 'Total Rewards Paid', value: formatCurrency(ov.totalRewardsPaid), icon: CheckCircle2, color: 'var(--success)' },
        ].map((kpi) => (
          <Card key={kpi.label}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>{kpi.label}</span>
              <kpi.icon size={15} color={kpi.color} />
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: kpi.color, fontFamily: 'Space Grotesk, sans-serif' }}>
              {loading ? '...' : kpi.value}
            </div>
          </Card>
        ))}
      </div>

      {/* Referral History Table */}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--bg-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Referral History</h3>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '3px 0 0' }}>
              Rewards are awarded strictly after independent Paystack subscription verification.
            </p>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 20 }}>
            {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 48, marginBottom: 8 }} />)}
          </div>
        ) : !data || data.history.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '44px 20px' }}>
            <Gift size={32} color="var(--text-disabled)" style={{ margin: '0 auto 10px' }} />
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>No referrals yet</div>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
              Share your unique link above to invite businesses and earn ₦1,000 per verified subscription.
            </p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--bg-border)', textAlign: 'left', fontSize: 11.5, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  <th style={{ padding: '11px 16px' }}>Referred Business</th>
                  <th style={{ padding: '11px 16px' }}>Registration Date</th>
                  <th style={{ padding: '11px 16px' }}>Payment Status</th>
                  <th style={{ padding: '11px 16px' }}>Reward Status</th>
                  <th style={{ padding: '11px 16px', textAlign: 'right' }}>Reward</th>
                </tr>
              </thead>
              <tbody>
                {data.history.map((row) => (
                  <tr key={row.id} style={{ borderBottom: '1px solid var(--bg-border)' }}>
                    <td style={{ padding: '12px 16px', fontWeight: 600 }}>{row.referredBusiness}</td>
                    <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>{formatDate(row.registrationDate)}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Badge variant={row.paymentStatus === 'Verified' ? 'success' : row.paymentStatus === 'Under Review' ? 'warning' : row.paymentStatus === 'Reversed' || row.paymentStatus === 'Rejected' ? 'error' : 'default'}>
                          {row.paymentStatus}
                        </Badge>
                        {row.layer1Verified && <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--success)' }}>API ✓</span>}
                        {row.layer2Verified && <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--success)' }}>Webhook ✓</span>}
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <Badge variant={row.rewardStatus === 'Paid' ? 'success' : row.rewardStatus === 'Approved' ? 'purple' : row.rewardStatus === 'Pending' ? 'warning' : row.rewardStatus === 'Reversed' || row.rewardStatus === 'Rejected' ? 'error' : 'default'}>
                        {row.rewardStatus}
                      </Badge>
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: row.rewardAmount > 0 ? 'var(--success)' : 'var(--text-muted)' }}>
                      {formatCurrency(row.rewardAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
