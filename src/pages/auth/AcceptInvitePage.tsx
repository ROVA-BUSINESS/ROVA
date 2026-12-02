import { useState, useEffect, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Eye, EyeOff, CheckCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';

export default function AcceptInvitePage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sessionReady, setSessionReady] = useState(false);
  const [sessionEmail, setSessionEmail] = useState('');
  const [isOwnerConflict, setIsOwnerConflict] = useState(false);
  const [done, setDone] = useState(false);

  // Supabase auto-processes the #access_token in the URL hash.
  // Wait for the session to be established before showing the form.
  useEffect(() => {
    async function checkSession(session: any) {
      if (!session?.user) return;
      setSessionEmail(session.user.email || '');
      // Guard: if this logged-in user is already a business owner with their own team, do not demote them
      const { data: ownedTeam } = await supabase
        .from('team_members')
        .select('id')
        .eq('owner_id', session.user.id)
        .limit(1)
        .maybeSingle();
      setIsOwnerConflict(!!ownedTeam);
      setSessionReady(true);
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) void checkSession(session);
    });

    // Also check for an existing session immediately
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) void checkSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleSetPassword(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setError('');
    setLoading(true);

    const { error: updateError } = await supabase.auth.updateUser({ password });

    if (updateError) {
      setLoading(false);
      setError(updateError.message || 'Failed to set password. Please try again.');
      return;
    }

    // Automatically activate staff membership so the dashboard opens directly
    try {
      const { data: rpcData, error: rpcError } = await supabase.rpc('activate_team_member');
      const activated = !rpcError && (rpcData as any)?.success;
      if (!activated) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user?.email) {
          await supabase
            .from('team_members')
            .update({
              status: 'active',
              joined_at: new Date().toISOString(),
              member_id: user.id,
            })
            .neq('owner_id', user.id)
            .or(`member_id.eq.${user.id},invite_email.ilike.${user.email.toLowerCase()}`);
        }
      }
    } catch (_err) {
      // Non-fatal, AppLayout setup modal handles as backup
    }

    setLoading(false);
    setDone(true);
    setTimeout(() => navigate('/app/dashboard'), 2000);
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

      <div style={{ width: '100%', maxWidth: 400, animation: 'fadeIn 0.4s ease' }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{
            width: 68, height: 68, borderRadius: 18, overflow: 'hidden',
            background: '#000000',
            margin: '0 auto 16px', display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 10px 28px rgba(124, 58, 237, 0.25)',
            border: '1px solid rgba(139, 92, 246, 0.25)',
          }}>
            <img
              src="/icons/icon-192x192.png"
              alt="RovaFlow Logo"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </div>
          <h1 style={{ fontSize: 24, marginBottom: 6 }}>
            {done ? 'You\'re all set!' : 'Welcome to the team'}
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
            {done
              ? 'Redirecting you to the dashboard...'
              : 'Set a password to activate your staff account'}
          </p>
        </div>

        <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--bg-border)',
          borderRadius: 'var(--radius-xl)',
          padding: 24,
        }}>
          {done ? (
            <div style={{ textAlign: 'center', padding: '16px 0' }}>
              <CheckCircle size={48} color="var(--success)" style={{ margin: '0 auto 12px' }} />
              <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Password set successfully!</p>
            </div>
          ) : !sessionReady ? (
            <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)', fontSize: 14 }}>
              <div style={{
                width: 32, height: 32,
                border: '3px solid var(--bg-border)',
                borderTopColor: 'var(--accent-primary)',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite',
                margin: '0 auto 12px',
              }} />
              Verifying your invite link...
            </div>
          ) : isOwnerConflict ? (
            <div style={{ textAlign: 'center', padding: '12px 0' }}>
              <p style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600, marginBottom: 8 }}>
                You are currently signed in as an Admin ({sessionEmail})
              </p>
              <p style={{ color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.5, marginBottom: 18 }}>
                Your Admin account is protected and will not be changed to Staff. To activate a staff invite link, open it in an Incognito/Private window or on the staff member's device.
              </p>
              <Button variant="primary" fullWidth onClick={() => navigate('/app/dashboard')}>
                Return to Admin Dashboard
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSetPassword} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {sessionEmail && (
                <div style={{ padding: '8px 12px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', fontSize: 12, color: 'var(--text-secondary)' }}>
                  Activating staff account for <strong>{sessionEmail}</strong>
                </div>
              )}
              <Input
                label="New Password"
                type={showPass ? 'text' : 'password'}
                placeholder="At least 8 characters"
                value={password}
                onChange={e => setPassword(e.target.value)}
                prefix={<Lock size={14} />}
                suffix={
                  <button
                    type="button"
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    onMouseDown={e => e.preventDefault()}
                    onClick={() => setShowPass(prev => !prev)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', padding: 4, zIndex: 5 }}
                  >
                    {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                }
                required
              />
              <Input
                label="Confirm Password"
                type={showPass ? 'text' : 'password'}
                placeholder="Repeat your password"
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                prefix={<Lock size={14} />}
                required
              />

              {error && (
                <div style={{
                  padding: '10px 12px', background: 'var(--error-dim)',
                  border: '1px solid rgba(239,68,68,0.2)', borderRadius: 'var(--radius-md)',
                  color: 'var(--error)', fontSize: 13,
                }}>
                  {error}
                </div>
              )}

              <Button variant="primary" size="lg" loading={loading} style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}>
                Set Password & Enter
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
