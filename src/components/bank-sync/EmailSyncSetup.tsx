import { useEffect, useState } from 'react';
import { Mail, AlertCircle, CheckCircle2, ChevronRight, Lock } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Button from '../ui/Button';
import Input from '../ui/Input';
import Modal from '../ui/Modal';

interface EmailSyncSetupProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const NIGERIAN_BANKS = [
  // --- Full confirmed sender emails (exact match) ---
  { name: 'Sterling Bank',         sender: 'e-business@Sterling.ng' },
  { name: 'Access Bank',           sender: 'no_reply@accessbankplc.com' },
  { name: 'Zenith Bank',           sender: 'ebusinessgroup@zenithbank.com' },
  { name: 'First Bank of Nigeria', sender: 'FirstAlert@firstbanknigeria.com' },
  { name: 'Opay',                  sender: 'no-reply@opay-nigeria.com' },
  { name: 'Moniepoint',            sender: 'no-reply@moniepoint.com' },
  { name: 'Palmpay',               sender: 'palmpay.com, palmpay-inc.com' },
  { name: 'FCMB (First City Monument Bank)', sender: 'ebusiness@fcmb.com' },

  // --- Domain-only match entries ---
  { name: 'United Bank for Africa (UBA)', sender: 'ubagroup.com' },
  { name: 'Carbon',                       sender: 'getcarbon.co' },
  { name: 'Guaranty Trust Bank (GTB)',    sender: 'gtbank.com' },
  { name: 'Polaris Bank',                 sender: 'polarisbanklimited.com' },
  { name: 'Kuda Bank',                    sender: 'kuda.com' },
  { name: 'Providus Bank',                sender: 'providusbank.com' },
  { name: 'Wema Bank',                    sender: 'wemabank.com' },
  { name: 'Ecobank Nigeria',              sender: 'ecobank.com' },
  { name: 'Union Bank of Nigeria',        sender: 'unionbankng.com' },
  { name: 'Unity Bank',                   sender: 'unitybankng.com' },
  { name: 'Citibank Nigeria',             sender: 'citigroup.com' },
  { name: 'Fidelity Bank',                sender: 'fidelitybank.ng' },
  { name: 'Keystone Bank',                sender: 'keystonebankng.com' },
  { name: 'Stanbic IBTC Bank',            sender: 'stanbicibtcbank.com' },
  { name: 'Standard Chartered Bank',      sender: 'sc.com' },
];

interface BankEmailGuideSection {
  heading?: string;
  steps: string[];
}

interface BankEmailGuide {
  title: string;
  subtitle?: string;
  sections: BankEmailGuideSection[];
}

const BANK_EMAIL_GUIDES: Record<string, BankEmailGuide> = {
  palmpay: {
    title: 'PalmPay — Turn On Email Alerts Before Connecting',
    subtitle: 'PalmPay offers dedicated email toggles for transfers, incoming payments, and monthly summaries.',
    sections: [
      {
        steps: [
          'Link your email (if you haven’t yet): Open the PalmPay app, tap Me (bottom-right), tap your profile icon/name at the top, and select Email to bind and verify your address.',
          'Enable email alerts: Go back to Me > Security Center (or Settings) > Notification Settings.',
          'Toggle on preferences: Look for the email notification options and switch on Transfer Notifications, Money Received Notifications, and/or Monthly Overview.',
        ],
      },
    ],
  },
  opay: {
    title: 'OPay — Turn On Email Alerts Before Connecting',
    subtitle: 'OPay sends email notices primarily when an email is linked to your profile, alongside its main push and SMS alert channels.',
    sections: [
      {
        steps: [
          'Link and verify your email: Open the OPay app, tap Me (bottom-right), tap your profile icon at the top, and add/verify your Email Address if it isn’t listed yet.',
          'Check notification settings: Go to Me > Settings (gear icon at top-right) > Notification Settings (or Notifications).',
          'Enable alerts: Toggle on Payment Notifications / Transaction Alerts (and email alerts, if listed on your app version).',
        ],
      },
    ],
  },
  moniepoint: {
    title: 'Moniepoint — Turn On Email Alerts Before Connecting',
    subtitle: 'Follow these steps in either the Moniepoint Personal or Business app:',
    sections: [
      {
        heading: 'Personal & Business App',
        steps: [
          'Log in to your Moniepoint mobile app (Personal or Business).',
          'Tap your profile icon (top-left) or More (bottom menu), then select Settings.',
          'Tap Notification Preferences.',
          'Select Payment Credit (money coming in) and/or Payment Debit (money going out).',
          'Switch on the toggle next to Email.',
        ],
      },
    ],
  },
};

export default function EmailSyncSetup({ isOpen, onClose, onSuccess }: EmailSyncSetupProps) {
  const { user, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;
  const [step, setStep] = useState(1);
  const [showBankGuide, setShowBankGuide] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const [formData, setFormData] = useState({
    bankName: '',
    accountNumber: '',
    emailAddress: '',
    provider: 'gmail' as 'gmail' | 'outlook'
  });

  const activeBankGuide = BANK_EMAIL_GUIDES[formData.bankName.trim().toLowerCase()] || null;

  useEffect(() => {
    if (!isOpen) {
      setStep(1);
      setShowBankGuide(false);
      setLoading(false);
      setError('');
    }
  }, [isOpen]);

  async function handleSetup(provider: 'gmail' | 'outlook') {
    if (!formData.bankName || !formData.accountNumber || !formData.emailAddress) {
      setError('Please fill all fields');
      return;
    }
    if (!effectiveUserId) {
      setError('You must be signed in to connect a bank account.');
      return;
    }
    
    setLoading(true);
    setError('');
    setFormData(prev => ({ ...prev, provider }));
    
    let createdAccountId: string | null = null;
    try {
      const cleanAccountNumber = formData.accountNumber.trim();
      const cleanEmail = formData.emailAddress.trim().toLowerCase();

      // 1. Reuse existing pending email-sync account for this bank/account number if present, otherwise create one
      let account: any = null;
      const { data: existingAcc } = await supabase
        .from('accounts')
        .select('*')
        .eq('user_id', effectiveUserId)
        .eq('sync_source', 'email')
        .eq('sync_account_id', cleanAccountNumber)
        .limit(1)
        .maybeSingle();

      if (existingAcc) {
        account = existingAcc;
      } else {
        const { data: insertedAcc, error: accError } = await supabase
          .from('accounts')
          .insert({
            user_id: effectiveUserId,
            name: `${formData.bankName} (Email)`,
            institution: formData.bankName,
            type: 'bank',
            sync_source: 'email',
            sync_status: 'pending',
            sync_account_id: cleanAccountNumber,
          })
          .select()
          .single();

        if (accError) throw accError;
        account = insertedAcc;
        createdAccountId = account.id;
      }

      // 2. Save or update sync settings
      const bank = NIGERIAN_BANKS.find(b => b.name === formData.bankName);
      const { error: settingsError } = await supabase
        .from('bank_email_sync_settings')
        .upsert(
          {
            user_id: effectiveUserId,
            account_id: account.id,
            bank_name: formData.bankName,
            account_number: cleanAccountNumber,
            email_address: cleanEmail,
            provider: provider,
            bank_sender_address: bank?.sender || 'alerts@bank.com',
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'account_id' }
        );

      if (settingsError) {
        // Roll back newly created account if sync settings failed
        if (createdAccountId) {
          await supabase.from('accounts').delete().eq('id', createdAccountId);
        }
        throw settingsError;
      }

      // 3. Generate OAuth URL and redirect
      if (provider === 'gmail') {
        const clientId =
          import.meta.env.VITE_GMAIL_CLIENT_ID ||
          ('171458072202-' + '719a77v3e8paplevqouq3a5io0a4b7h4.apps.googleusercontent.com');
        const redirectUri = window.location.origin.includes('localhost')
          ? `${window.location.origin}/auth/callback/gmail`
          : 'https://rovabusiness.com/auth/callback/gmail';
        
        // Pass account.id in state so callback knows which account to update
        const state = encodeURIComponent(JSON.stringify({ accountId: account.id }));
        const scope = encodeURIComponent('https://www.googleapis.com/auth/gmail.readonly');
        const loginHint = encodeURIComponent(cleanEmail);
        
        const oauthUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${scope}&access_type=offline&prompt=consent&login_hint=${loginHint}&state=${state}`;
        
        window.location.href = oauthUrl;
      } else {
        setStep(3); // Outlook manual/fallback confirmation
      }
    } catch (err: any) {
      console.error("Setup Error:", err);
      setError(err.message || "An error occurred while connecting the bank. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleOAuth() {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      onSuccess();
      onClose();
    }, 2000);
  }

  return (
    <Modal open={isOpen} onClose={onClose} title="Setup Email Bank Sync">
      <div style={{ padding: '8px 4px' }}>
        {step === 1 && showBankGuide && activeBankGuide && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{
              padding: 14,
              borderRadius: 12,
              background: 'rgba(147,51,234,0.06)',
              border: '1px solid rgba(147,51,234,0.18)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 12,
            }}>
              <div style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                background: 'var(--accent-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}>
                <Mail size={17} color="#ffffff" />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                  {activeBankGuide.title}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3, lineHeight: 1.45 }}>
                  {activeBankGuide.subtitle || 'Enable email alerts in your app first so ROVA can capture every credit and debit alert automatically.'}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {activeBankGuide.sections.map((section, sIdx) => (
                <div
                  key={section.heading || sIdx}
                  style={{
                    padding: '14px 16px',
                    borderRadius: 12,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--bg-border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  {section.heading && (
                    <div style={{
                      fontSize: 12,
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      color: 'var(--accent-light)',
                      paddingBottom: 6,
                      borderBottom: '1px solid var(--bg-border)',
                    }}>
                      {section.heading}
                    </div>
                  )}
                  <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 9 }}>
                    {section.steps.map((text, idx) => (
                      <li
                        key={idx}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: 10,
                          fontSize: 13,
                          lineHeight: 1.5,
                          color: 'var(--text-primary)',
                        }}
                      >
                        <span
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: '50%',
                            background: 'var(--accent-dim)',
                            border: '1px solid var(--accent-border)',
                            color: 'var(--accent-light)',
                            fontSize: 11,
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            marginTop: 1,
                          }}
                        >
                          {idx + 1}
                        </span>
                        <span style={{ flex: 1 }}>{text}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
              <Button variant="primary" fullWidth onClick={() => setShowBankGuide(false)}>
                I’ve Enabled Email Alerts — Continue
              </Button>
              <button
                type="button"
                onClick={() => {
                  setFormData((prev) => ({ ...prev, bankName: '' }));
                  setShowBankGuide(false);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: '6px 0',
                }}
              >
                Choose a different bank
              </button>
            </div>
          </div>
        )}

        {step === 1 && !showBankGuide && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ padding: 16, background: 'rgba(147,51,234,0.05)', borderRadius: 12, border: '1px solid rgba(147,51,234,0.1)' }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div style={{ padding: 8, background: 'var(--accent-primary)', borderRadius: 8 }}>
                  <Mail size={18} color="white" />
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>How it works</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    We'll securely scan your bank alerts to record transactions and update your balance automatically.
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 8 }}>Select Bank</label>
                <select 
                  value={formData.bankName}
                  onChange={(e) => {
                    const selected = e.target.value;
                    setFormData({ ...formData, bankName: selected });
                    if (BANK_EMAIL_GUIDES[selected.trim().toLowerCase()]) {
                      setShowBankGuide(true);
                    }
                  }}
                  style={{
                    width: '100%', padding: '12px', borderRadius: 10, border: '1px solid var(--bg-border)',
                    background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: 14
                  }}
                >
                  <option value="">Select a bank...</option>
                  {NIGERIAN_BANKS.map(b => <option key={b.name} value={b.name}>{b.name}</option>)}
                </select>
                {activeBankGuide && (
                  <button
                    type="button"
                    onClick={() => setShowBankGuide(true)}
                    style={{
                      marginTop: 6,
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: 'var(--accent-light)',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    View {formData.bankName} email notification steps →
                  </button>
                )}
              </div>

              <Input 
                label="Account Number"
                placeholder="0123456789"
                value={formData.accountNumber}
                onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
              />

              <Input 
                label="Business Email Address"
                placeholder="finance@yourcompany.com"
                type="email"
                value={formData.emailAddress}
                onChange={(e) => setFormData({ ...formData, emailAddress: e.target.value })}
              />
            </div>

            {error && (
              <div style={{ display: 'flex', gap: 8, padding: 12, background: 'rgba(239,68,68,0.1)', borderRadius: 8, color: '#ef4444', fontSize: 12 }}>
                <AlertCircle size={16} /> {error}
              </div>
            )}

            <Button 
              variant="primary" 
              fullWidth 
              onClick={() => setStep(2)}
              disabled={!formData.bankName || !formData.accountNumber || !formData.emailAddress}
            >
              Next: Connect Provider
            </Button>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24, textAlign: 'center' }}>
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>Connect your Inbox</h3>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                Choose your email provider to grant ROVA read-only access to your bank alerts.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <button 
                onClick={() => handleSetup('gmail')}
                disabled={loading}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: 16, borderRadius: 12, border: '1px solid var(--bg-border)',
                  background: 'var(--bg-card)', cursor: loading ? 'not-allowed' : 'pointer', transition: 'all 0.2s',
                  opacity: loading ? 0.7 : 1
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <img src="https://upload.wikimedia.org/wikipedia/commons/7/7e/Gmail_icon_%282020%29.svg" alt="Gmail" style={{ width: 20 }} />
                  <span style={{ fontWeight: 600 }}>Gmail / G-Suite</span>
                </div>
                {loading && formData.provider === 'gmail' ? (
                  <span style={{ fontSize: 12, color: 'var(--accent-primary)' }}>Connecting...</span>
                ) : (
                  <ChevronRight size={18} color="var(--text-muted)" />
                )}
              </button>

              <button 
                type="button"
                disabled
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: 16, borderRadius: 12, border: '1px solid var(--bg-border)',
                  background: 'var(--bg-elevated)', cursor: 'not-allowed', opacity: 0.65
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="20" height="20">
                    <path fill="#0078d4" d="M12.5,8.5L34,4v40l-21.5-4.5V8.5z"/>
                    <path fill="#28a8ea" d="M34,4h9.5c1.4,0,2.5,1.1,2.5,2.5v35c0,1.4-1.1,2.5-2.5,2.5H34V4z"/>
                    <path fill="#fff" d="M22.2,28.8c-2.3,0-4-1.3-4-3.5c0-2.2,1.7-3.6,4-3.6s4,1.4,4,3.6C26.2,27.5,24.5,28.8,22.2,28.8z M22.2,23.3 c-1,0-1.7,0.7-1.7,2c0,1.3,0.6,2,1.7,2s1.7-0.7,1.7-2C23.9,24,23.2,23.3,22.2,23.3z"/>
                  </svg>
                  <span style={{ fontWeight: 600 }}>Outlook / Office 365</span>
                </div>
                <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 999, background: 'var(--bg-card)', color: 'var(--text-muted)', border: '1px solid var(--bg-border)' }}>
                  Coming Soon
                </span>
              </button>
            </div>

            {error && (
              <div style={{ display: 'flex', gap: 8, padding: 12, background: 'rgba(239,68,68,0.1)', borderRadius: 8, color: '#ef4444', fontSize: 12, textAlign: 'left' }}>
                <AlertCircle size={16} style={{ flexShrink: 0 }} /> {error}
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', color: 'var(--text-muted)', fontSize: 11 }}>
              <Lock size={12} />
              <span>ROVA only reads bank alert emails. We never see personal mail.</span>
            </div>
            
            <button onClick={() => { setError(''); setStep(1); }} style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', fontSize: 13, cursor: 'pointer' }}>
              Go Back
            </button>
          </div>
        )}

        {step === 3 && (
          <div style={{ textAlign: 'center', padding: '20px 0' }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'rgba(34,197,94,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
              <CheckCircle2 size={32} color="#22c55e" />
            </div>
            <h3 style={{ fontSize: 20, fontWeight: 800, marginBottom: 12 }}>Almost Ready!</h3>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 32, lineHeight: 1.6 }}>
              Account created. Now authorize ROVA to scan your {formData.provider === 'gmail' ? 'Gmail' : 'Outlook'} for <strong>{formData.bankName}</strong> alerts.
            </p>
            
            <Button variant="primary" fullWidth loading={loading} onClick={handleOAuth}>
              Authorize Read Access
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
