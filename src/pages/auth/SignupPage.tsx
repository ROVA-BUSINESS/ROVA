import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, Lock, Phone, User, Gift } from 'lucide-react';
import { LEGAL_POLICY_VERSION, PENDING_LEGAL_CONSENT_KEY, useAuth } from '../../contexts/AuthContext';
import {
  captureReferralCodeFromUrl,
  getPendingReferralCapture,
  submitPendingReferralAttribution,
} from '../../lib/referralService';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';

export default function SignupPage() {
  const { signUp, signInWithGoogle, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    const fromUrl = captureReferralCodeFromUrl(location.search);
    if (fromUrl) {
      setReferralCode(fromUrl);
    } else {
      const existing = getPendingReferralCapture();
      if (existing?.code) setReferralCode(existing.code);
    }
  }, [location.search]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!agreedToTerms) {
      setError('Please accept the Terms of Service, Privacy Policy, and EULA to create your account.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    const displayName = fullName.trim() || email.split('@')[0];
    const acceptedAt = new Date().toISOString();
    const { error: signUpError, needsEmailConfirmation } = await signUp(email, password, displayName, phone, acceptedAt);

    if (signUpError) {
      setLoading(false);
      setError(signUpError.message || 'Failed to create account. Please try again.');
      return;
    }

    if (needsEmailConfirmation) {
      if (referralCode.trim()) {
        captureReferralCodeFromUrl(`?ref=${encodeURIComponent(referralCode.trim())}`);
      }
      setLoading(false);
      setSuccessMsg('Account created successfully! Please check your email to confirm your account.');
    } else {
      // Automatically log user in and redirect to ROVA app/dashboard
      const { error: loginErr } = await signIn(email, password);
      if (!loginErr) {
        if (referralCode.trim()) {
          await submitPendingReferralAttribution(referralCode.trim());
        } else {
          await submitPendingReferralAttribution();
        }
        setLoading(false);
        navigate('/onboarding');
      } else {
        setLoading(false);
        navigate('/login');
      }
    }
  }

  return (
    <div style={{
      minHeight: '100vh', background: 'var(--bg-base)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 16,
    }}>
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
        background: 'radial-gradient(ellipse 80% 60% at 50% -20%, rgba(147,51,234,0.15) 0%, transparent 60%)',
        pointerEvents: 'none',
      }} />

      <div style={{ width: '100%', maxWidth: 420, animation: 'fadeIn 0.4s ease' }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{
            width: 68, height: 68, borderRadius: 18, overflow: 'hidden',
            background: '#000000',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 18px',
            boxShadow: '0 10px 28px rgba(124, 58, 237, 0.25)',
            border: '1px solid rgba(139, 92, 246, 0.25)',
          }}>
            <img
              src="/icons/icon-192x192.png"
              alt="RovaFlow Logo"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 6, color: 'var(--text-primary)' }}>Create your ROVA account</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
            Get started managing your business finances with ROVA
          </p>
        </div>

        {/* Staff onboarding restriction notice */}
        <div style={{
          padding: '11px 14px',
          marginBottom: 20,
          background: 'var(--info-dim)',
          border: '1px solid rgba(59,130,246,0.25)',
          borderRadius: 'var(--radius-lg)',
          fontSize: 12,
          color: 'var(--info)',
          lineHeight: 1.5,
          textAlign: 'left',
        }}>
          <strong>Staff Account Notice:</strong> Staff members cannot create standalone accounts here. If you are a staff member, your Administrator must onboard you from their Team settings and send an invitation link to your email.
        </div>

        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--bg-border)',
          borderRadius: 'var(--radius-xl)',
          padding: 24,
        }}>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Input
              label="Full Name"
              type="text"
              placeholder="e.g. John Doe"
              value={fullName}
              onChange={e => setFullName(e.target.value)}
              prefix={<User size={14} />}
              required
            />
            <Input
              label="Business Email"
              type="email"
              placeholder="you@company.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              prefix={<Mail size={14} />}
              required
            />
            <Input
              label="Business Phone Number"
              type="tel"
              placeholder="Enter phone number"
              value={phone}
              onChange={e => setPhone(e.target.value.replace(/\D/g, ''))}
              prefix={<Phone size={14} />}
              inputMode="numeric"
              pattern="[0-9]*"
            />
            <Input
              label="Password"
              type="password"
              placeholder="Minimum 6 characters"
              value={password}
              onChange={e => setPassword(e.target.value)}
              prefix={<Lock size={14} />}
              required
            />
            <Input
              label="Referral Code (Optional)"
              type="text"
              placeholder="e.g. ROVA-A82K91"
              value={referralCode}
              onChange={e => setReferralCode(e.target.value.toUpperCase())}
              prefix={<Gift size={14} />}
            />

            {error && (
              <div style={{
                padding: '10px 12px', background: 'var(--error-dim)',
                border: '1px solid rgba(239,68,68,0.2)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--error)', fontSize: 13,
              }}>
                {error}
              </div>
            )}

            {successMsg && (
              <div style={{
                padding: '10px 12px', background: 'var(--success-dim)',
                border: '1px solid rgba(34,197,94,0.2)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--success)', fontSize: 13,
              }}>
                {successMsg}
              </div>
            )}

            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                fontSize: 12.5,
                lineHeight: 1.5,
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                marginTop: 2,
                userSelect: 'none',
              }}
            >
              <input
                type="checkbox"
                checked={agreedToTerms}
                onChange={(e) => setAgreedToTerms(e.target.checked)}
                style={{
                  marginTop: 3,
                  width: 15,
                  height: 15,
                  accentColor: '#6d28d9',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              />
              <span>
                I agree to ROVA SOFTWARE LIMITED&apos;s{' '}
                <Link to="/terms" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--text-primary)', fontWeight: 600, textDecoration: 'underline' }}>
                  Terms of Service
                </Link>
                ,{' '}
                <Link to="/privacy" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--text-primary)', fontWeight: 600, textDecoration: 'underline' }}>
                  Privacy Policy
                </Link>
                , and{' '}
                <Link to="/eula" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--text-primary)', fontWeight: 600, textDecoration: 'underline' }}>
                  EULA
                </Link>
                .
              </span>
            </label>

            <Button
              variant="primary"
              size="lg"
              loading={loading}
              style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}
            >
              Create Account
            </Button>
          </form>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0' }}>
            <div style={{ flex: 1, height: 1, background: 'var(--bg-border)' }} />
            <span style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase' }}>or</span>
            <div style={{ flex: 1, height: 1, background: 'var(--bg-border)' }} />
          </div>

          <button
            type="button"
            onClick={async () => {
              setError('');
              if (!agreedToTerms) {
                setError('Please accept the Terms of Service, Privacy Policy, and EULA before continuing with Google.');
                return;
              }
              try {
                sessionStorage.setItem('rova_just_signed_up', '1');
                localStorage.setItem(
                  PENDING_LEGAL_CONSENT_KEY,
                  JSON.stringify({ acceptedAt: new Date().toISOString(), version: LEGAL_POLICY_VERSION })
                );
              } catch {}
              const { error } = await signInWithGoogle();
              if (error) setError(error.message || 'Google sign-up failed.');
            }}
            style={{
              width: '100%', height: 44, borderRadius: 'var(--radius-md)',
              background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
              color: 'var(--text-primary)', fontSize: 14, fontWeight: 600,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
              cursor: 'pointer', transition: 'all 0.15s ease',
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'var(--bg-elevated)'; }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
            </svg>
            Continue with Google
          </button>
        </div>

        <p style={{
          textAlign: 'center',
          marginTop: 20,
          color: 'var(--text-muted)',
          fontSize: 13
        }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: 'var(--accent-light)', fontWeight: 500 }}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}