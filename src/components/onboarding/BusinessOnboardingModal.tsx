import React, { useState, useEffect } from 'react';
import {
  Building2,
  ShieldCheck,
  MapPin,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  FileText,
  User,
  Sparkles,
  Check,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import Button from '../ui/Button';
import Input from '../ui/Input';

const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT - Abuja', 'Gombe',
  'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos',
  'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
  'Taraba', 'Yobe', 'Zamfara',
];

const BUSINESS_INDUSTRIES = [
  'Retail & Shop',
  'Trading & Wholesale',
  'Food, Catering & Restaurant',
  'Fashion & Beauty',
  'Professional & Consulting',
  'Technology & Freelance',
  'Logistics & Delivery',
  'Healthcare & Pharmacy',
  'Construction & Real Estate',
  'Other',
];

const ROVA_GOALS = [
  { id: 'bookkeeping', label: 'Track daily sales & expenses' },
  { id: 'invoicing', label: 'Send branded invoices & receipts' },
  { id: 'inventory_team', label: 'Manage inventory & staff' },
  { id: 'accounting_tax', label: 'Accounting & Nigerian tax readiness' },
];

const DISCOVERY_SOURCES = [
  'WhatsApp',
  'Instagram / TikTok',
  'Google Search',
  'Friend / Referral',
  'X (Twitter)',
  'Accountant',
  'Other',
];

export interface OnboardingData {
  full_name: string;
  business_name: string;
  registration_type: 'registered' | 'unregistered';
  rc_bn_number: string;
  business_type: string;
  primary_goal: string;
  heard_from: string;
  state: string;
  address: string;
}

export default function BusinessOnboardingModal() {
  const { user, profile, updateProfile, refreshAuth } = useAuth();

  const [step, setStep] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState<OnboardingData>({
    full_name: profile?.full_name || '',
    business_name: profile?.business_name || '',
    registration_type: (profile?.registration_type as 'registered' | 'unregistered') || 'registered',
    rc_bn_number: profile?.rc_bn_number || '',
    business_type: profile?.business_type || 'Retail & Shop',
    primary_goal: 'bookkeeping',
    heard_from: '',
    state: profile?.state || 'Lagos',
    address: profile?.address || '',
  });

  useEffect(() => {
    if (!user) return;
    const savedKey = `rova_onboarding_data_${user.id}`;
    const savedLocal = localStorage.getItem(savedKey);

    if (savedLocal) {
      try {
        const parsed = JSON.parse(savedLocal);
        setFormData((prev) => ({
          ...prev,
          full_name: parsed.full_name ?? prev.full_name,
          business_name: parsed.business_name ?? prev.business_name,
          registration_type: parsed.registration_type ?? prev.registration_type,
          rc_bn_number: parsed.rc_bn_number ?? prev.rc_bn_number,
          business_type: parsed.business_type ?? prev.business_type,
          primary_goal: parsed.primary_goal ?? prev.primary_goal,
          heard_from: parsed.heard_from ?? prev.heard_from,
          state: parsed.state ?? prev.state,
          address: parsed.address ?? prev.address,
        }));
      } catch {
        // Ignore malformed draft
      }
    } else if (profile) {
      setFormData((prev) => ({
        ...prev,
        full_name: profile.full_name || prev.full_name,
        business_name: profile.business_name || prev.business_name,
        registration_type: (profile.registration_type as 'registered' | 'unregistered') || prev.registration_type,
        rc_bn_number: profile.rc_bn_number || prev.rc_bn_number,
        business_type: profile.business_type || prev.business_type,
        state: profile.state || prev.state,
        address: profile.address || prev.address,
      }));
    }
  }, [user, profile]);

  const updateFormData = (updates: Partial<OnboardingData>) => {
    setFormData((prev) => {
      const next = { ...prev, ...updates };
      if (user) {
        localStorage.setItem(`rova_onboarding_data_${user.id}`, JSON.stringify(next));
      }
      return next;
    });
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!formData.full_name.trim()) {
      setError('Please enter your name.');
      return;
    }
    if (!formData.business_name.trim()) {
      setError('Please enter your business name.');
      return;
    }
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.business_name.trim()) {
      setError('Please enter your business name.');
      return;
    }

    setLoading(true);
    try {
      const { error: dbError } = await updateProfile({
        full_name: formData.full_name.trim() || profile?.full_name || '',
        business_name: formData.business_name.trim(),
        registration_type: formData.registration_type,
        rc_bn_number: formData.registration_type === 'registered' ? formData.rc_bn_number.trim() : '',
        business_type: formData.business_type,
        state: formData.state,
        address: formData.address.trim(),
        country: 'Nigeria',
        business_profile_completed: true,
        onboarding_step: 5,
      });

      if (dbError) {
        setError(dbError.message || 'Failed to save business profile.');
        setLoading(false);
        return;
      }

      if (user) {
        try {
          localStorage.setItem(
            `rova_onboarding_survey_${user.id}`,
            JSON.stringify({
              primary_goal: formData.primary_goal,
              heard_from: formData.heard_from,
              completed_at: new Date().toISOString(),
            })
          );
        } catch {
          // Non-fatal
        }
        localStorage.removeItem(`rova_onboarding_data_${user.id}`);
        localStorage.removeItem(`rova_onboarding_step_${user.id}`);
      }

      await refreshAuth();
      setLoading(false);
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred.');
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(10, 10, 18, 0.76)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '20px 14px',
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          background: 'var(--bg-card)',
          border: '1.5px solid var(--accent-border)',
          borderRadius: 'var(--radius-xl)',
          width: '100%',
          maxWidth: 540,
          boxShadow: '0 25px 60px -12px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(147, 51, 234, 0.18)',
          padding: '26px 24px 28px',
          animation: 'fadeIn 0.25s ease-out',
          margin: 'auto',
        }}
      >
        {/* Header & Step Progress */}
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 12px',
              background: 'var(--accent-dim)',
              border: '1px solid var(--accent-border)',
              borderRadius: 'var(--radius-full)',
              color: 'var(--accent-light)',
              fontSize: 11.5,
              fontWeight: 700,
              marginBottom: 10,
            }}
          >
            <Sparkles size={13} /> Step {step} of 2
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>
            {step === 1 ? 'Welcome to RovaFlow' : 'Personalize your workspace'}
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 13.5, margin: 0 }}>
            {step === 1
              ? 'Tell us your name and the business you run.'
              : 'Just two quick taps so we tailor RovaFlow for you.'}
          </p>
        </div>

        {/* Clean 2-bar progress indicator */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 22 }}>
          <div style={{ height: 4, borderRadius: 99, background: 'var(--accent-primary)' }} />
          <div style={{ height: 4, borderRadius: 99, background: step === 2 ? 'var(--accent-primary)' : 'var(--bg-border)', transition: 'background 0.2s' }} />
        </div>

        {error && (
          <div
            style={{
              padding: '11px 14px',
              background: 'var(--error-dim)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: 'var(--radius-lg)',
              color: 'var(--error)',
              fontSize: 13,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              marginBottom: 16,
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleNextStep} style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
                Your Name <span style={{ color: 'var(--error)' }}>*</span>
              </label>
              <Input
                type="text"
                placeholder="e.g. Chinedu Okafor"
                value={formData.full_name}
                onChange={(e) => updateFormData({ full_name: e.target.value })}
                prefix={<User size={15} />}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
                Business Name <span style={{ color: 'var(--error)' }}>*</span>
              </label>
              <Input
                type="text"
                placeholder="e.g. Kora Foods Enterprise"
                value={formData.business_name}
                onChange={(e) => updateFormData({ business_name: e.target.value })}
                prefix={<Building2 size={15} />}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>
                What business do you run?
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                {BUSINESS_INDUSTRIES.map((ind) => {
                  const active = formData.business_type === ind;
                  return (
                    <button
                      key={ind}
                      type="button"
                      onClick={() => updateFormData({ business_type: ind })}
                      style={{
                        padding: '7px 12px',
                        borderRadius: 999,
                        fontSize: 12.5,
                        fontWeight: active ? 700 : 500,
                        cursor: 'pointer',
                        border: `1px solid ${active ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                        background: active ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                        color: active ? 'var(--accent-light)' : 'var(--text-secondary)',
                        transition: 'all 0.15s',
                      }}
                    >
                      {ind}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
                Registration Status
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => updateFormData({ registration_type: 'registered' })}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-lg)',
                    border: `1.5px solid ${formData.registration_type === 'registered' ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                    background: formData.registration_type === 'registered' ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                    color: formData.registration_type === 'registered' ? 'var(--accent-light)' : 'var(--text-secondary)',
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <ShieldCheck size={15} /> Registered (CAC)
                </button>
                <button
                  type="button"
                  onClick={() => updateFormData({ registration_type: 'unregistered', rc_bn_number: '' })}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-lg)',
                    border: `1.5px solid ${formData.registration_type === 'unregistered' ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                    background: formData.registration_type === 'unregistered' ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                    color: formData.registration_type === 'unregistered' ? 'var(--accent-light)' : 'var(--text-secondary)',
                    fontWeight: 600,
                    fontSize: 13,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <FileText size={15} /> Unregistered
                </button>
              </div>
            </div>

            {formData.registration_type === 'registered' && (
              <div>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
                  RC / BN Number <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(optional)</span>
                </label>
                <Input
                  type="text"
                  placeholder="e.g. RC 1234567 or BN 9876543"
                  value={formData.rc_bn_number}
                  onChange={(e) => updateFormData({ rc_bn_number: e.target.value })}
                  prefix={<FileText size={15} />}
                />
              </div>
            )}

            <Button
              variant="primary"
              size="lg"
              type="submit"
              style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4 }}
            >
              Continue <ArrowRight size={16} />
            </Button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>
                What is your main goal with RovaFlow?
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8 }}>
                {ROVA_GOALS.map((g) => {
                  const active = formData.primary_goal === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => updateFormData({ primary_goal: g.id })}
                      style={{
                        padding: '11px 14px',
                        borderRadius: 'var(--radius-md)',
                        border: `1.5px solid ${active ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                        background: active ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                        color: active ? 'var(--accent-light)' : 'var(--text-primary)',
                        fontSize: 13,
                        fontWeight: active ? 700 : 500,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        textAlign: 'left',
                      }}
                    >
                      <span>{g.label}</span>
                      {active && <Check size={15} />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>
                How did you hear about us?
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                {DISCOVERY_SOURCES.map((src) => {
                  const active = formData.heard_from === src;
                  return (
                    <button
                      key={src}
                      type="button"
                      onClick={() => updateFormData({ heard_from: src })}
                      style={{
                        padding: '7px 12px',
                        borderRadius: 999,
                        fontSize: 12.5,
                        fontWeight: active ? 700 : 500,
                        cursor: 'pointer',
                        border: `1px solid ${active ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                        background: active ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                        color: active ? 'var(--accent-light)' : 'var(--text-secondary)',
                      }}
                    >
                      {src}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
                  State
                </label>
                <select
                  value={formData.state}
                  onChange={(e) => updateFormData({ state: e.target.value })}
                  style={{
                    width: '100%',
                    height: 42,
                    borderRadius: 'var(--radius-lg)',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--bg-border)',
                    color: 'var(--text-primary)',
                    padding: '0 12px',
                    fontSize: 13.5,
                    outline: 'none',
                  }}
                >
                  {NIGERIAN_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
                  Address <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(optional)</span>
                </label>
                <Input
                  type="text"
                  placeholder="Shown on invoices"
                  value={formData.address}
                  onChange={(e) => updateFormData({ address: e.target.value })}
                  prefix={<MapPin size={15} />}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <Button
                variant="secondary"
                size="lg"
                type="button"
                onClick={() => setStep(1)}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <ArrowLeft size={15} /> Back
              </Button>
              <Button
                variant="primary"
                size="lg"
                type="submit"
                loading={loading}
                style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
              >
                Launch RovaFlow <ArrowRight size={16} />
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
