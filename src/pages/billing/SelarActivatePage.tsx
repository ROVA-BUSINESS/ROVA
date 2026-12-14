import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Loader2,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  ShieldCheck,
  Mail,
  Hash,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';

export default function SelarActivatePage() {
  const { user, loading: authLoading } = useAuth();
  const { refresh } = useSubscription();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [checking, setChecking] = useState(false);
  const [activatedPlan, setActivatedPlan] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [showManualForm, setShowManualForm] = useState(false);
  const [selarEmail, setSelarEmail] = useState(() => searchParams.get('email') || '');
  const [orderRef, setOrderRef] = useState(() => searchParams.get('ref') || searchParams.get('order_id') || '');

  async function redeemSelarOrder(manual = false) {
    if (!user) return;
    setChecking(true);
    setErrorMsg('');
    try {
      const payload = manual
        ? { orderRef: orderRef.trim(), selarEmail: selarEmail.trim() }
        : { silentCheck: false };

      const { data, error } = await supabase.functions.invoke('selar-redeem', {
        body: payload,
      });

      if (error) {
        throw new Error(error.message || 'Could not verify Selar purchase');
      }

      if (data?.success) {
        setActivatedPlan(
          data.plan === 'business_monthly' ? 'ROVA Business (₦15,000/mo)' : 'ROVA Basic (₦3,000/mo)'
        );
        await refresh();
        setTimeout(() => navigate('/app/dashboard'), 1600);
      } else {
        setErrorMsg(data?.error || 'No unredeemed Selar payment found yet for your email.');
        if (!manual) setShowManualForm(true);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to verify your Selar purchase right now.');
      if (!manual) setShowManualForm(true);
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    if (!authLoading && user && !activatedPlan) {
      redeemSelarOrder(false);
    }
  }, [authLoading, user?.id]);

  const currentStep = activatedPlan ? 3 : user ? 2 : 2;

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '32px 16px',
      background: 'var(--bg-base)',
      color: 'var(--text-primary)',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Ambient radial glow matching ROVA auth pages */}
      <div style={{
        position: 'absolute',
        top: '-18%',
        left: '50%',
        transform: 'translateX(-50%)',
        width: 640,
        height: 420,
        background: 'radial-gradient(circle, rgba(124, 58, 237, 0.14) 0%, rgba(124, 58, 237, 0) 70%)',
        pointerEvents: 'none',
      }} />

      <div style={{ width: '100%', maxWidth: 460, position: 'relative', zIndex: 1 }}>
        {/* Header with official ROVA Logo */}
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{
            width: 68,
            height: 68,
            borderRadius: 18,
            overflow: 'hidden',
            background: '#000000',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px',
            boxShadow: '0 10px 28px rgba(124, 58, 237, 0.25)',
            border: '1px solid rgba(139, 92, 246, 0.25)',
          }}>
            <img
              src="/icons/icon-192x192.png"
              alt="ROVA Logo"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </div>

          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '4px 12px',
            borderRadius: 999,
            background: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.25)',
            color: '#10b981',
            fontSize: 12,
            fontWeight: 700,
            marginBottom: 12,
          }}>
            <ShieldCheck size={14} />
            Selar Verified Checkout
          </div>

          <h1 style={{ fontSize: 25, fontWeight: 800, marginBottom: 8, color: 'var(--text-primary)' }}>
            Activate Your ROVA Plan
          </h1>
          <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>
            Link your Selar subscription to your ROVA workspace. Monthly renewals extend automatically.
          </p>
        </div>

        {/* 3-Step Progress Bar */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: 8,
          marginBottom: 18,
        }}>
          {[
            { step: 1, label: 'Paid on Selar', done: true },
            { step: 2, label: 'Link Account', done: Boolean(activatedPlan) || Boolean(user), active: currentStep === 2 },
            { step: 3, label: 'Plan Active', done: Boolean(activatedPlan), active: currentStep === 3 },
          ].map((item) => (
            <div key={item.step} style={{
              padding: '8px 10px',
              borderRadius: 'var(--radius-lg, 12px)',
              background: item.done
                ? 'rgba(16, 185, 129, 0.08)'
                : item.active
                  ? 'var(--accent-dim, rgba(124, 58, 237, 0.08))'
                  : 'var(--bg-card)',
              border: item.done
                ? '1px solid rgba(16, 185, 129, 0.28)'
                : item.active
                  ? '1px solid var(--accent-border, rgba(124, 58, 237, 0.3))'
                  : '1px solid var(--bg-border)',
              textAlign: 'center',
              fontSize: 12,
              fontWeight: 600,
              color: item.done ? '#10b981' : item.active ? 'var(--accent-light, #7c3aed)' : 'var(--text-muted)',
            }}>
              {item.done ? '✓ ' : `${item.step}. `}{item.label}
            </div>
          ))}
        </div>

        {/* Main Card */}
        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--bg-border)',
          borderRadius: 'var(--radius-xl, 20px)',
          padding: 26,
          boxShadow: '0 18px 42px rgba(15, 23, 42, 0.08)',
        }}>
          {authLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '24px 0', color: 'var(--text-secondary)' }}>
              <Loader2 size={20} className="animate-spin" />
              <span style={{ fontSize: 14, fontWeight: 500 }}>Checking your ROVA session...</span>
            </div>
          ) : !user ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{
                padding: '14px 16px',
                borderRadius: 'var(--radius-lg, 12px)',
                background: 'var(--accent-dim, rgba(124, 58, 237, 0.08))',
                border: '1px solid var(--accent-border, rgba(124, 58, 237, 0.22))',
                fontSize: 13,
                color: 'var(--text-secondary)',
                lineHeight: 1.6,
                textAlign: 'left',
              }}>
                <strong style={{ color: 'var(--text-primary)' }}>One quick step:</strong> Create your ROVA account (or sign in) using the{' '}
                <strong style={{ color: 'var(--text-primary)' }}>same email address</strong> you paid with on Selar — your 30-day plan unlocks automatically.
              </div>

              <Link to="/signup" style={{ textDecoration: 'none' }}>
                <Button
                  variant="primary"
                  style={{ width: '100%', justifyContent: 'center', padding: '12px 16px', fontSize: 14, fontWeight: 700 }}
                  icon={<ArrowRight size={16} />}
                >
                  Create ROVA Account
                </Button>
              </Link>

              <Link to="/login" style={{ textDecoration: 'none' }}>
                <Button
                  variant="secondary"
                  style={{ width: '100%', justifyContent: 'center', padding: '12px 16px', fontSize: 14 }}
                >
                  Already have an account? Sign In
                </Button>
              </Link>
            </div>
          ) : activatedPlan ? (
            <div style={{
              padding: 20,
              borderRadius: 'var(--radius-lg, 14px)',
              background: 'rgba(16, 185, 129, 0.09)',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              color: '#10b981',
              textAlign: 'center',
            }}>
              <CheckCircle2 size={32} style={{ margin: '0 auto 10px' }} />
              <div style={{ fontWeight: 800, fontSize: 17 }}>{activatedPlan} Activated!</div>
              <div style={{ fontSize: 13, marginTop: 6, color: 'var(--text-secondary)' }}>
                Redirecting you to your ROVA Dashboard...
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{
                padding: '10px 14px',
                borderRadius: 'var(--radius-md, 10px)',
                background: 'var(--bg-base)',
                border: '1px solid var(--bg-border)',
                fontSize: 13,
                color: 'var(--text-secondary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}>
                <span>Signed in as</span>
                <strong style={{ color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {user.email}
                </strong>
              </div>

              {checking && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '12px 0', color: 'var(--text-secondary)' }}>
                  <Loader2 size={18} className="animate-spin" />
                  <span style={{ fontSize: 14 }}>Verifying your Selar payment...</span>
                </div>
              )}

              {errorMsg && (
                <div style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-md, 10px)',
                  background: 'var(--danger-dim, rgba(239, 68, 68, 0.08))',
                  border: '1px solid rgba(239, 68, 68, 0.25)',
                  color: 'var(--danger, #ef4444)',
                  fontSize: 13,
                  lineHeight: 1.5,
                  textAlign: 'left',
                }}>
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{errorMsg}</span>
                </div>
              )}

              {!checking && (
                <Button
                  variant="primary"
                  onClick={() => redeemSelarOrder(false)}
                  style={{ width: '100%', justifyContent: 'center', padding: '12px 16px', fontWeight: 700 }}
                  icon={<RefreshCw size={15} />}
                >
                  Verify &amp; Activate Subscription
                </Button>
              )}

              {!showManualForm && !checking && (
                <button
                  type="button"
                  onClick={() => setShowManualForm(true)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--accent-light, #7c3aed)',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                    textDecoration: 'underline',
                    padding: '4px 0',
                  }}
                >
                  Used a different email on Selar? Enter Order ID
                </button>
              )}

              {showManualForm && (
                <div style={{
                  marginTop: 4,
                  paddingTop: 16,
                  borderTop: '1px solid var(--bg-border)',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                    Paid with a different email on Selar?
                  </div>
                  <Input
                    label="Selar Purchase Email"
                    type="email"
                    placeholder="email-used-on-selar@example.com"
                    value={selarEmail}
                    onChange={(e) => setSelarEmail(e.target.value)}
                    prefix={<Mail size={15} />}
                  />
                  <Input
                    label="Selar Order / Reference ID"
                    type="text"
                    placeholder="e.g. SLR_123456"
                    value={orderRef}
                    onChange={(e) => setOrderRef(e.target.value)}
                    prefix={<Hash size={15} />}
                  />
                  <Button
                    variant="secondary"
                    disabled={checking || !orderRef.trim()}
                    onClick={() => redeemSelarOrder(true)}
                    style={{ width: '100%', justifyContent: 'center', padding: '11px 16px' }}
                  >
                    Verify Order Reference
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)', marginTop: 18 }}>
          Need help? Contact ROVA Support from your dashboard or WhatsApp.
        </p>
      </div>
    </div>
  );
}
