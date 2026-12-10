import { useEffect, useState, type FormEvent } from 'react';
import {
  Gift, Copy, Check, Share2, Users, CheckCircle2, Clock, AlertTriangle, Wallet,
  ShieldCheck, RefreshCw, LogOut, ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { fetchReferralDashboard, type ReferralDashboardData } from '../../lib/referralService';
import { formatCurrency, formatDate } from '../../lib/format';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Input from '../../components/ui/Input';
import PayoutBankCard from '../../components/referrals/PayoutBankCard';

/**
 * Standalone ROVA Referral Partner Portal for `refer.rovabusiness.com` (and `/partner`).
 * Allows anyone to join, get a `ROVA-XXXXXX` referral link, track Paystack-verified signups,
 * and verify their Nigerian payout bank account WITHOUT creating a ROVA business workspace
 * or paying for a ROVA subscription.
 */
export default function PartnerPortalPage() {
  const { user, session, profile, loading: authLoading, signIn, signOut } = useAuth();

  // Auth form state for guests
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');

  // Dashboard state for signed-in partners
  const [data, setData] = useState<ReferralDashboardData | null>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [dashError, setDashError] = useState('');
  const [copiedShort, setCopiedShort] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (user?.id && session?.access_token) {
      void loadDashboard();
    } else if (!user?.id) {
      setData(null);
    }
  }, [user?.id, session?.access_token]);

  async function loadDashboard() {
    setDashLoading(true);
    setDashError('');
    try {
      const res = await fetchReferralDashboard();
      setData(res);
    } catch (err: any) {
      setDashError(err?.message || 'Unable to load your partner dashboard right now.');
    } finally {
      setDashLoading(false);
    }
  }

  async function handlePartnerAuth(e: FormEvent) {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    setAuthBusy(true);

    try {
      if (authMode === 'login') {
        const { error } = await signIn(email.trim(), password);
        if (error) throw error;
        return;
      }

      if (password.length < 6) {
        throw new Error('Password must be at least 6 characters.');
      }

      const displayName = fullName.trim() || email.split('@')[0];
      const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/referrals`,
          data: {
            full_name: displayName,
            phone: phone.trim(),
            account_type: 'referral_partner',
          },
        },
      });

      if (signUpErr) throw signUpErr;

      if (signUpData.user) {
        // Mark profile as standalone referral_partner (graceful fallback if account_type column isn't migrated yet)
        const baseProfile: Record<string, any> = {
          id: signUpData.user.id,
          full_name: displayName,
          phone: phone.trim(),
          mode: 'business',
          account_type: 'referral_partner',
          business_profile_completed: true,
        };
        const { error: profErr } = await supabase.from('profiles').upsert(baseProfile, { onConflict: 'id' });
        if (profErr && String(profErr.message || '').toLowerCase().includes('account_type')) {
          const { account_type: _ignored, ...fallbackProfile } = baseProfile;
          await supabase.from('profiles').upsert(fallbackProfile, { onConflict: 'id' });
        }
      }

      if (!signUpData.session) {
        setAuthNotice('Partner account created! Please check your email inbox to confirm your email, then sign in here.');
        setAuthMode('login');
      }
    } catch (err: any) {
      setAuthError(err?.message || 'Authentication failed. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  }

  const shareUrl = data?.shortReferralUrl || data?.referralUrl || '';

  function handleCopyLink() {
    if (!shareUrl) return;
    navigator.clipboard?.writeText(shareUrl);
    setCopiedShort(true);
    setTimeout(() => setCopiedShort(false), 2200);
  }

  function handleCopyCode() {
    if (!data?.referralCode) return;
    navigator.clipboard?.writeText(data.referralCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2200);
  }

  async function handleShare() {
    if (!shareUrl) return;
    const text = `Manage your business finances, invoicing & Nigerian taxes effortlessly with ROVA! Sign up with my partner link: ${shareUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Join ROVA Business', text, url: shareUrl });
        return;
      } catch {
        // fallback to WhatsApp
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
    <div className="pp-root">
      <style>{`
        .pp-root {
          --bg-base: #ffffff;
          --bg-surface: #ffffff;
          --bg-card: #ffffff;
          --bg-elevated: #f4f4f5;
          --bg-hover: #e4e4e7;
          --bg-border: #e4e4e7;
          --text-primary: #111113;
          --text-secondary: #52525b;
          --text-muted: #71717a;
          --text-disabled: #a1a1aa;
          --accent-primary: #111113;
          --accent-light: #6d28d9;
          --accent-dim: #f5f3ff;
          --accent-border: rgba(109, 40, 217, 0.25);
          --success: #059669;
          --success-dim: #ecfdf5;
          --warning: #d97706;
          --warning-dim: #fffbeb;
          --error: #dc2626;
          --error-dim: #fef2f2;
          color-scheme: light;
          min-height: 100vh;
          background: #ffffff;
          color: #111113;
          font-family: 'Geist', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          -webkit-font-smoothing: antialiased;
        }
        .pp-root h1, .pp-root h2, .pp-root h3 {
          font-family: 'Instrument Sans', 'Geist', sans-serif;
          color: #111113;
        }
      `}</style>
      {/* Top Partner Nav */}
      <header style={{
        borderBottom: '1px solid #e4e4e7',
        background: 'rgba(255, 255, 255, 0.96)',
        backdropFilter: 'blur(12px)',
        position: 'sticky',
        top: 0,
        zIndex: 50,
        padding: '14px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img
            src="/rova-logo-transparent.png"
            alt="RovaFlow"
            style={{ width: 28, height: 28, objectFit: 'contain', display: 'block' }}
          />
          <div>
            <div style={{ fontFamily: "'Instrument Sans', 'Geist', sans-serif", fontWeight: 700, fontSize: 16, letterSpacing: '-0.025em', color: '#111113' }}>
              rovaflow <span style={{ color: '#6d28d9', fontWeight: 600 }}>Referral Partners</span>
            </div>
            <div style={{ fontSize: 11.5, color: '#71717a' }}>rovabusiness.com/referrals · Earn ₦1,000 per verified signup</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <a
            href="/"
            style={{ fontSize: 13, fontWeight: 600, color: '#111113', textDecoration: 'none' }}
          >
            Back to RovaFlow ↗
          </a>
          {user && (
            <Button variant="secondary" size="sm" icon={<LogOut size={13} />} onClick={() => void signOut()}>
              Sign Out
            </Button>
          )}
        </div>
      </header>

      <main style={{ maxWidth: 1080, margin: '0 auto', padding: '28px 18px 60px' }}>
        {authLoading ? (
          <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--text-muted)' }}>Loading Partner Portal...</div>
        ) : !user ? (
          /* ── GUEST PARTNER LANDING + FREE SIGNUP (NO ROVA BUSINESS ACCOUNT NEEDED) ── */
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 28, alignItems: 'center', marginTop: 12 }}>
            <div>
              <h1 style={{ fontSize: 32, fontWeight: 900, lineHeight: 1.15, margin: '0 0 14px', letterSpacing: '-0.6px' }}>
                Earn ₦1,000 for Every Successful Referral
              </h1>
              <p style={{ fontSize: 14.5, color: 'var(--text-secondary)', lineHeight: 1.65, margin: '0 0 22px' }}>
                Share your unique referral link with friends and business owners. Every signup is tracked and verified automatically—no Rova business subscription required to earn.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {[
                  {
                    title: '1. Share Your Referral Link',
                    desc: 'Invite friends and business owners to join Rova using your unique referral link.',
                  },
                  {
                    title: '2. They Subscribe to Rova',
                    desc: 'Your referral must sign up and successfully pay for any subscription (₦3,000/month, ₦15,000/month, ₦100/day or ₦500/day).',
                  },
                  {
                    title: '3. Get Paid ₦1,000',
                    desc: 'Earn ₦1,000 for every successful referral.',
                  },
                ].map((step) => (
                  <div key={step.title} style={{ padding: '14px 16px', borderRadius: 12, background: '#fafafa', border: '1px solid #e4e4e7' }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: '#111113' }}>{step.title}</div>
                    <div style={{ fontSize: 12.5, color: '#52525b', marginTop: 3, lineHeight: 1.5 }}>{step.desc}</div>
                  </div>
                ))}

                <div style={{ padding: '14px 16px', borderRadius: 12, background: '#111113', color: '#ffffff' }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#a1a1aa', marginBottom: 8 }}>
                    Payment Timeline
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, lineHeight: 1.55, color: '#e4e4e7' }}>
                    <li>
                      <strong style={{ color: '#ffffff' }}>Monthly subscriptions:</strong> Referral rewards are paid within one week of successful subscription.
                    </li>
                    <li>
                      <strong style={{ color: '#ffffff' }}>Daily subscriptions:</strong> Referral rewards are paid at the end of the month.
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            <Card style={{ padding: 24 }}>
              <div style={{ display: 'flex', gap: 6, marginBottom: 18, background: 'var(--bg-elevated)', padding: 4, borderRadius: 'var(--radius-md)' }}>
                <button
                  type="button"
                  onClick={() => { setAuthMode('signup'); setAuthError(''); }}
                  style={{
                    flex: 1, padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: 'none', cursor: 'pointer',
                    fontWeight: 700, fontSize: 13,
                    background: authMode === 'signup' ? 'var(--accent-primary)' : 'transparent',
                    color: authMode === 'signup' ? '#fff' : 'var(--text-secondary)',
                  }}
                >
                  Join Free as Partner
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('login'); setAuthError(''); }}
                  style={{
                    flex: 1, padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: 'none', cursor: 'pointer',
                    fontWeight: 700, fontSize: 13,
                    background: authMode === 'login' ? 'var(--accent-primary)' : 'transparent',
                    color: authMode === 'login' ? '#fff' : 'var(--text-secondary)',
                  }}
                >
                  Partner Sign In
                </button>
              </div>

              {authError && (
                <div style={{ padding: '10px 12px', marginBottom: 12, borderRadius: 'var(--radius-md)', background: 'var(--error-dim)', color: 'var(--error)', fontSize: 12.5, fontWeight: 600 }}>
                  {authError}
                </div>
              )}
              {authNotice && (
                <div style={{ padding: '10px 12px', marginBottom: 12, borderRadius: 'var(--radius-md)', background: 'var(--success-dim)', color: 'var(--success)', fontSize: 12.5, fontWeight: 600 }}>
                  {authNotice}
                </div>
              )}

              <form onSubmit={handlePartnerAuth} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {authMode === 'signup' && (
                  <>
                    <Input label="Full Name" placeholder="e.g. Chinedu Okafor" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                    <Input label="Phone / WhatsApp (optional)" placeholder="e.g. 08012345678" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </>
                )}
                <Input label="Email Address" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
                <Input label="Password" type="password" placeholder="At least 6 characters" value={password} onChange={(e) => setPassword(e.target.value)} required />
                <Button variant="primary" type="submit" loading={authBusy} icon={<ArrowRight size={15} />} style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}>
                  {authMode === 'signup' ? 'Get My Free Referral Link' : 'Open Partner Dashboard'}
                </Button>
              </form>
            </Card>
          </div>
        ) : (
          /* ── AUTHENTICATED PARTNER DASHBOARD ── */
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
              <div>
                <h1 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 4px', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Gift size={22} color="var(--accent-light)" /> Welcome, {profile?.full_name || user.email?.split('@')[0]}
                </h1>
                <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: 0 }}>
                  Share your partner link and track every Paystack-verified ROVA subscription in real time.
                </p>
              </div>
              <Button variant="secondary" icon={<RefreshCw size={14} />} onClick={() => void loadDashboard()}>
                Refresh Stats
              </Button>
            </div>

            {dashError && (
              <div style={{ padding: '12px 16px', marginBottom: 18, borderRadius: 'var(--radius-md)', background: 'var(--error-dim)', color: 'var(--error)', fontSize: 13, fontWeight: 600 }}>
                {dashError}
              </div>
            )}

            {/* Referral Link Card */}
            <Card style={{ marginBottom: 22, background: '#fafafa', border: '1px solid #e4e4e7' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
                <div style={{ flex: 1, minWidth: 260 }}>
                  <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent-light)', marginBottom: 6 }}>
                    Your Partner Referral Link
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'var(--bg-card)', border: '1px solid var(--bg-border)' }}>
                    <code style={{ fontSize: 13, color: 'var(--text-primary)', flex: 1, wordBreak: 'break-all' }}>
                      {dashLoading ? 'Loading your referral link...' : (shareUrl || 'Unavailable')}
                    </code>
                    <Button variant="primary" icon={copiedShort ? <Check size={14} /> : <Copy size={14} />} onClick={handleCopyLink} disabled={!shareUrl}>
                      {copiedShort ? 'Copied!' : 'Copy Link'}
                    </Button>
                    <Button variant="secondary" icon={<Share2 size={14} />} onClick={handleShare} disabled={!shareUrl}>
                      Share
                    </Button>
                  </div>
                </div>

                <div style={{ padding: '12px 16px', borderRadius: 'var(--radius-md)', background: 'var(--bg-card)', border: '1px solid var(--bg-border)', minWidth: 185 }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Partner Code</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 6 }}>
                    <span style={{ fontSize: 18, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: 'var(--accent-light)' }}>
                      {data?.referralCode || '—'}
                    </span>
                    <button type="button" onClick={handleCopyCode} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: 4 }} title="Copy referral code">
                      {copiedCode ? <Check size={14} color="var(--success)" /> : <Copy size={14} />}
                    </button>
                  </div>
                </div>
              </div>
            </Card>

            {/* Paystack Verified Payout Bank Account */}
            <PayoutBankCard initialAccount={data?.payoutAccount} />

            {/* Overview KPI Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(205px, 1fr))', gap: 14, marginBottom: 24 }}>
              {[
                { label: 'Total Referrals', value: String(ov.totalReferrals), icon: Users, color: 'var(--text-primary)' },
                { label: 'Registered', value: String(ov.registeredReferrals), icon: Users, color: 'var(--text-secondary)' },
                { label: 'Paystack Verified', value: String(ov.paidAndVerifiedReferrals), icon: CheckCircle2, color: 'var(--success)' },
                { label: 'Pending Verification', value: String(ov.pendingPaymentConfirmations), icon: Clock, color: 'var(--warning)' },
                { label: 'Under Review', value: String(ov.underReviewReferrals), icon: AlertTriangle, color: '#f97316' },
                { label: 'Total Earned', value: formatCurrency(ov.totalRewardsEarned), icon: Gift, color: 'var(--accent-light)' },
                { label: 'Awaiting Payout', value: formatCurrency(ov.rewardsAwaitingPayout), icon: Wallet, color: 'var(--warning)' },
                { label: 'Total Paid', value: formatCurrency(ov.totalRewardsPaid), icon: ShieldCheck, color: 'var(--success)' },
              ].map((kpi) => (
                <Card key={kpi.label}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>{kpi.label}</span>
                    <kpi.icon size={15} color={kpi.color} />
                  </div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: kpi.color, fontFamily: 'Space Grotesk, sans-serif' }}>
                    {dashLoading ? '...' : kpi.value}
                  </div>
                </Card>
              ))}
            </div>

            {/* Referral Verification History */}
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--bg-border)' }}>
                <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Paystack Signup Verification History</h3>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '3px 0 0' }}>
                  Each referred signup is automatically verified via Paystack API (Layer 1) and Paystack Webhook (Layer 2).
                </p>
              </div>
              {dashLoading ? (
                <div style={{ padding: 20 }}>
                  {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 48, marginBottom: 8 }} />)}
                </div>
              ) : !data || data.history.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '44px 20px' }}>
                  <Gift size={32} color="var(--text-disabled)" style={{ margin: '0 auto 10px' }} />
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>No referrals yet</div>
                  <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
                    Copy your link above and share it with Nigerian businesses to start earning ₦1,000 per verified subscription.
                  </p>
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--bg-border)', textAlign: 'left', fontSize: 11.5, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                        <th style={{ padding: '11px 16px' }}>Referred Business</th>
                        <th style={{ padding: '11px 16px' }}>Signed Up</th>
                        <th style={{ padding: '11px 16px' }}>Paystack Verification</th>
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
        )}
      </main>
    </div>
  );
}

