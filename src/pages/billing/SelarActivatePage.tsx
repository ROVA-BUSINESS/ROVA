import { useEffect, useRef, useState } from 'react';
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

type VerifyUiState = 'pending' | 'retrying' | 'confirmed' | 'problem';

const MAX_POLL_ATTEMPTS = 22; // ~88 seconds at 4s intervals
const POLL_INTERVAL_MS = 4000;

export default function SelarActivatePage() {
  const { user, loading: authLoading } = useAuth();
  const { refresh } = useSubscription();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [uiState, setUiState] = useState<VerifyUiState>('pending');
  const [activatedPlan, setActivatedPlan] = useState<string | null>(null);
  const [showManualForm, setShowManualForm] = useState(false);
  const [selarEmail, setSelarEmail] = useState(() => searchParams.get('email') || '');
  const [orderRef, setOrderRef] = useState(() => searchParams.get('ref') || searchParams.get('order_id') || '');
  const [manualLoading, setManualLoading] = useState(false);

  const pollTimerRef = useRef<number | null>(null);
  const attemptsRef = useRef(0);
  const stoppedRef = useRef(false);

  function stopPolling() {
    stoppedRef.current = true;
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }

  async function runVerificationCheck(manual = false) {
    if (!user) return;
    if (manual) setManualLoading(true);

    try {
      // 1. Trigger on-demand merchant receipt sync (throttled server-side to prevent API abuse)
      await supabase.functions.invoke('selar-email-sync', {
        body: { action: 'sync' },
      });

      // 2. Attempt atomic redemption for the authenticated user
      const payload = manual
        ? { orderRef: orderRef.trim(), selarEmail: selarEmail.trim() }
        : { silentCheck: true };

      const { data, error } = await supabase.functions.invoke('selar-redeem', {
        body: payload,
      });

      if (!error && data?.success) {
        stopPolling();
        setActivatedPlan(
          data.plan === 'business_monthly' ? 'RovaFlow Business (₦15,000/mo)' : 'RovaFlow Basic (₦3,000/mo)'
        );
        setUiState('confirmed');
        await refresh();
        return;
      }

      if (manual) {
        setUiState('problem');
      } else {
        attemptsRef.current += 1;
        if (attemptsRef.current >= MAX_POLL_ATTEMPTS) {
          stopPolling();
          setUiState('problem');
          setShowManualForm(true);
        } else {
          setUiState('retrying');
          pollTimerRef.current = window.setTimeout(() => {
            if (!stoppedRef.current) runVerificationCheck(false);
          }, POLL_INTERVAL_MS);
        }
      }
    } catch {
      if (manual) {
        setUiState('problem');
      } else {
        attemptsRef.current += 1;
        if (attemptsRef.current >= MAX_POLL_ATTEMPTS) {
          stopPolling();
          setUiState('problem');
          setShowManualForm(true);
        } else {
          setUiState('retrying');
          pollTimerRef.current = window.setTimeout(() => {
            if (!stoppedRef.current) runVerificationCheck(false);
          }, POLL_INTERVAL_MS);
        }
      }
    } finally {
      if (manual) setManualLoading(false);
    }
  }

  function handleRetryPolling() {
    stopPolling();
    stoppedRef.current = false;
    attemptsRef.current = 0;
    setUiState('pending');
    runVerificationCheck(false);
  }

  useEffect(() => {
    if (!authLoading && user && uiState !== 'confirmed') {
      stoppedRef.current = false;
      attemptsRef.current = 0;
      setUiState('pending');
      runVerificationCheck(false);
    }
    return () => stopPolling();
  }, [authLoading, user?.id]);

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
              alt="RovaFlow Logo"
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
            RovaFlow Subscription Activation
          </h1>
          <p style={{ fontSize: 14, color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>
            We verify every Selar payment on our server before unlocking your workspace.
          </p>
        </div>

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
              <span style={{ fontSize: 14, fontWeight: 500 }}>Checking your RovaFlow session...</span>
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
                <strong style={{ color: 'var(--text-primary)' }}>Sign in or create an account</strong> using the{' '}
                <strong style={{ color: 'var(--text-primary)' }}>same email address</strong> you used on Selar so we can verify and activate your subscription.
              </div>

              <Link to="/signup" style={{ textDecoration: 'none' }}>
                <Button
                  variant="primary"
                  style={{ width: '100%', justifyContent: 'center', padding: '12px 16px', fontSize: 14, fontWeight: 700 }}
                  icon={<ArrowRight size={16} />}
                >
                  Create RovaFlow Account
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
          ) : uiState === 'confirmed' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{
                padding: 20,
                borderRadius: 'var(--radius-lg, 14px)',
                background: 'rgba(16, 185, 129, 0.09)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                color: '#10b981',
                textAlign: 'center',
              }}>
                <CheckCircle2 size={34} style={{ margin: '0 auto 10px' }} />
                <div style={{ fontWeight: 800, fontSize: 17 }}>
                  Payment confirmed. Your RovaFlow subscription is now active.
                </div>
                {activatedPlan && (
                  <div style={{ fontSize: 13, marginTop: 6, color: 'var(--text-secondary)', fontWeight: 600 }}>
                    Active Plan: {activatedPlan}
                  </div>
                )}
              </div>

              <Button
                variant="primary"
                onClick={() => navigate('/app/dashboard')}
                style={{ width: '100%', justifyContent: 'center', padding: '12px 16px', fontWeight: 700 }}
                icon={<ArrowRight size={16} />}
              >
                Continue to Dashboard
              </Button>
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
                <span>Account</span>
                <strong style={{ color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {user.email}
                </strong>
              </div>

              {(uiState === 'pending' || uiState === 'retrying') && (
                <div style={{
                  padding: '16px',
                  borderRadius: 'var(--radius-lg, 12px)',
                  background: 'var(--accent-dim, rgba(124, 58, 237, 0.08))',
                  border: '1px solid var(--accent-border, rgba(124, 58, 237, 0.22))',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                  textAlign: 'left',
                }}>
                  <Loader2 size={20} className="animate-spin" style={{ color: 'var(--accent-light, #7c3aed)', flexShrink: 0, marginTop: 2 }} />
                  <div style={{ fontSize: 13.5, lineHeight: 1.55, color: 'var(--text-primary)' }}>
                    {uiState === 'pending'
                      ? 'Your payment is being verified. This usually takes a short time. Please keep this page open.'
                      : "We haven't confirmed your payment yet. Please wait while we check again."}
                  </div>
                </div>
              )}

              {uiState === 'problem' && (
                <>
                  <div style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    padding: '14px',
                    borderRadius: 'var(--radius-md, 10px)',
                    background: 'var(--danger-dim, rgba(239, 68, 68, 0.08))',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                    color: 'var(--danger, #ef4444)',
                    fontSize: 13,
                    lineHeight: 1.55,
                    textAlign: 'left',
                  }}>
                    <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>
                      We&apos;re currently unable to verify your payment. Your payment has not been confirmed in RovaFlow. Please contact support if the issue continues.
                    </span>
                  </div>

                  <Button
                    variant="primary"
                    onClick={handleRetryPolling}
                    style={{ width: '100%', justifyContent: 'center', padding: '12px 16px', fontWeight: 700 }}
                    icon={<RefreshCw size={15} />}
                  >
                    Check Again
                  </Button>
                </>
              )}

              {!showManualForm && (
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
                    disabled={manualLoading || !orderRef.trim()}
                    onClick={() => runVerificationCheck(true)}
                    style={{ width: '100%', justifyContent: 'center', padding: '11px 16px' }}
                  >
                    {manualLoading ? 'Verifying...' : 'Verify Order Reference'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
