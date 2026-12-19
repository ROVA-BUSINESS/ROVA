import { useEffect, useState } from 'react';
import { Check, ExternalLink, FileText, Mic, TrendingUp, X } from 'lucide-react';
import WhatsAppIcon from './ui/WhatsAppIcon';
import { useAuth } from '../contexts/AuthContext';

export const ROVA_WHATSAPP_URL =
  'https://wa.me/2349132957881?text=Hello%20ROVA!%20I%20want%20to%20start%20logging%20my%20transactions.';

interface WhatsAppConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function WhatsAppConnectModal({ isOpen, onClose }: WhatsAppConnectModalProps) {
  const { profile, updateProfile } = useAuth();
  const [phone, setPhone] = useState(profile?.phone || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPhone(profile?.phone || '');
      setErrorMsg(null);
      setConnected(false);
    }
  }, [isOpen, profile?.phone]);

  if (!isOpen) return null;

  async function handleSaveAndOpen(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = phone.trim();
    const digits = cleaned.replace(/\D/g, '');
    if (digits.length < 10) {
      setErrorMsg('Please enter a valid WhatsApp phone number (e.g. 08012345678 or +2348012345678).');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    const { error } = await updateProfile({ phone: cleaned });
    setSaving(false);

    if (error) {
      setErrorMsg(error.message || 'Could not save your phone number. Please try again.');
      return;
    }

    setConnected(true);
    window.open(ROVA_WHATSAPP_URL, '_blank', 'noopener,noreferrer');
    setTimeout(() => onClose(), 800);
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(9, 9, 11, 0.78)',
        backdropFilter: 'blur(8px)',
        zIndex: 1100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--bg-border)',
          borderRadius: 18,
          width: '100%',
          maxWidth: 480,
          overflow: 'hidden',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)',
          animation: 'fadeIn 0.2s ease',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 22px',
            borderBottom: '1px solid var(--bg-border)',
            background: 'linear-gradient(135deg, rgba(37, 211, 102, 0.14) 0%, var(--bg-elevated) 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: '#25D366',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 6px 16px rgba(37, 211, 102, 0.3)',
                flexShrink: 0,
              }}
            >
              <WhatsAppIcon size={22} color="#ffffff" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                Connect ROVA WhatsApp AI
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--text-muted)' }}>
                Link your number once to run your books right from WhatsApp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              background: 'var(--bg-surface)',
              border: '1px solid var(--bg-border)',
              color: 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSaveAndOpen} style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <label
              style={{
                display: 'block',
                fontSize: 12,
                fontWeight: 700,
                color: 'var(--text-secondary)',
                marginBottom: 7,
              }}
            >
              Step 1 · Your WhatsApp Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 08012345678 or +2348012345678"
              autoFocus
              style={{
                width: '100%',
                height: 44,
                padding: '0 14px',
                borderRadius: 10,
                background: 'var(--bg-surface)',
                border: '1px solid var(--bg-border)',
                color: 'var(--text-primary)',
                fontSize: 14.5,
                fontWeight: 600,
                outline: 'none',
              }}
            />
            {errorMsg && (
              <div style={{ marginTop: 7, fontSize: 12, color: 'var(--error)', fontWeight: 500 }}>
                {errorMsg}
              </div>
            )}
          </div>

          {/* What you can do on WhatsApp */}
          <div
            style={{
              padding: '13px 15px',
              borderRadius: 12,
              background: 'var(--bg-surface)',
              border: '1px solid var(--bg-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 9,
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
              Step 2 · Try sending any of these on WhatsApp
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 12.5, color: 'var(--text-secondary)' }}>
              <Mic size={14} color="#25D366" style={{ flexShrink: 0 }} />
              <span>&ldquo;Spent ₦15,000 on fuel today&rdquo; (text, voice note, or receipt photo)</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 12.5, color: 'var(--text-secondary)' }}>
              <FileText size={14} color="#a78bfa" style={{ flexShrink: 0 }} />
              <span>&ldquo;Create an invoice for Adewale Stores for ₦50,000&rdquo; (sends PDF!)</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 12.5, color: 'var(--text-secondary)' }}>
              <TrendingUp size={14} color="#38bdf8" style={{ flexShrink: 0 }} />
              <span>&ldquo;What is my net profit this month?&rdquo; or &ldquo;Who is in my payroll?&rdquo;</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 2 }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '10px 16px',
                borderRadius: 10,
                background: 'var(--bg-surface)',
                border: '1px solid var(--bg-border)',
                color: 'var(--text-secondary)',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Later
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                padding: '10px 20px',
                borderRadius: 10,
                background: connected ? '#16a34a' : '#25D366',
                color: '#ffffff',
                border: 'none',
                fontSize: 13.5,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                boxShadow: '0 4px 14px rgba(37, 211, 102, 0.3)',
              }}
            >
              {saving ? (
                'Linking...'
              ) : connected ? (
                <>
                  <Check size={15} /> Linked · Opening WhatsApp
                </>
              ) : (
                <>
                  Save &amp; Open WhatsApp <ExternalLink size={14} />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
