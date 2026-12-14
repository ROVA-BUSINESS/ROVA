import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, AlertCircle, ArrowRight, RefreshCw, Sparkles } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import Button from '../../components/ui/Button';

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
        setActivatedPlan(data.plan === 'business_monthly' ? 'ROVA Business (₦15,000/mo)' : 'ROVA Basic (₦3,000/mo)');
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

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '32px 16px',
      background: 'var(--bg-base, #09090b)',
      color: 'var(--text-primary, #fafafa)',
    }}>
      <div style={{
        width: '100%',
        maxWidth: 480,
        padding: 32,
        borderRadius: 20,
        background: 'var(--bg-card, #111115)',
        border: '1px solid var(--bg-border, #27272a)',
        textAlign: 'center',
      }}>
        <div style={{
          width: 52,
          height: 52,
          borderRadius: 14,
          margin: '0 auto 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(124, 58, 237, 0.14)',
          color: '#a78bfa',
        }}>
          <Sparkles size={26} />
        </div>

        <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>
          Activate Your Selar Subscription
        </h1>
        <p style={{ fontSize: 14, color: 'var(--text-secondary, #a1a1aa)', lineHeight: 1.6, marginBottom: 24 }}>
          Thank you for subscribing to ROVA via Selar. Your 30-day recurring plan activates automatically once linked to your ROVA account.
        </p>

        {authLoading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '20px 0' }}>
            <Loader2 size={20} className="animate-spin" />
            <span style={{ fontSize: 14 }}>Checking your session...</span>
          </div>
        ) : !user ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{
              padding: 14,
              borderRadius: 12,
              background: 'rgba(124, 58, 237, 0.08)',
              border: '1px solid rgba(124, 58, 237, 0.25)',
              fontSize: 13,
              lineHeight: 1.55,
              textAlign: 'left',
              marginBottom: 6,
            }}>
              <strong>Next step:</strong> Create your ROVA account (or sign in) using the <strong>same email address</strong> you paid with on Selar — your plan will unlock automatically.
            </div>
            <Link to="/signup" style={{ textDecoration: 'none' }}>
              <Button variant="primary" style={{ width: '100%', justifyContent: 'center', padding: '12px 16px' }} icon={<ArrowRight size={16} />}>
                Create ROVA Account
              </Button>
            </Link>
            <Link to="/login" style={{ textDecoration: 'none' }}>
              <Button variant="secondary" style={{ width: '100%', justifyContent: 'center', padding: '12px 16px' }}>
                Already have an account? Sign In
              </Button>
            </Link>
          </div>
        ) : activatedPlan ? (
          <div style={{
            padding: 18,
            borderRadius: 14,
            background: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            color: '#10b981',
          }}>
            <CheckCircle2 size={28} style={{ margin: '0 auto 8px' }} />
            <div style={{ fontWeight: 700, fontSize: 16 }}>{activatedPlan} Activated!</div>
            <div style={{ fontSize: 13, marginTop: 4, opacity: 0.9 }}>
              Redirecting you to your ROVA Dashboard...
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {checking && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '12px 0' }}>
                <Loader2 size={18} className="animate-spin" />
                <span style={{ fontSize: 14 }}>Verifying Selar payment for {user.email}...</span>
              </div>
            )}

            {errorMsg && (
              <div style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                padding: 12,
                borderRadius: 10,
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                color: '#f87171',
                fontSize: 13,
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
                style={{ width: '100%', justifyContent: 'center', padding: '11px 16px' }}
                icon={<RefreshCw size={15} />}
              >
                Check &amp; Activate ({user.email})
              </Button>
            )}

            {showManualForm && (
              <div style={{
                marginTop: 8,
                paddingTop: 16,
                borderTop: '1px solid var(--bg-border, #27272a)',
                textAlign: 'left',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>
                  Paid with a different email on Selar?
                </div>
                <input
                  type="email"
                  placeholder="Selar purchase email"
                  value={selarEmail}
                  onChange={(e) => setSelarEmail(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: 10,
                    border: '1px solid var(--bg-border, #27272a)',
                    background: 'var(--bg-base, #09090b)',
                    color: 'var(--text-primary, #fafafa)',
                    fontSize: 13,
                  }}
                />
                <input
                  type="text"
                  placeholder="Selar Order / Reference ID"
                  value={orderRef}
                  onChange={(e) => setOrderRef(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: 10,
                    border: '1px solid var(--bg-border, #27272a)',
                    background: 'var(--bg-base, #09090b)',
                    color: 'var(--text-primary, #fafafa)',
                    fontSize: 13,
                  }}
                />
                <Button
                  variant="secondary"
                  disabled={checking || !orderRef.trim()}
                  onClick={() => redeemSelarOrder(true)}
                  style={{ width: '100%', justifyContent: 'center', padding: '10px 16px' }}
                >
                  Verify Order Reference
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
