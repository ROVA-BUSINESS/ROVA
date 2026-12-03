import React, { useState, useEffect } from 'react';
import {
  Building2,
  ShieldCheck,
  MapPin,
  ArrowRight,
  AlertCircle,
  FileText,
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
  'Retail & E-commerce',
  'Logistics & Freight Services',
  'Food, Catering & Restaurant',
  'Professional & Consulting Services',
  'Technology & Software',
  'Construction & Real Estate',
  'Healthcare & Pharmacy',
  'Fashion & Beauty',
  'General Commerce & Trading',
  'Other',
];

export interface OnboardingData {
  business_name: string;
  registration_type: 'registered' | 'unregistered';
  rc_bn_number: string;
  business_type: string;
  state: string;
  address: string;
}

export default function BusinessOnboardingModal() {
  const { user, profile, updateProfile, refreshAuth } = useAuth();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState<OnboardingData>({
    business_name: profile?.business_name || '',
    registration_type: (profile?.registration_type as 'registered' | 'unregistered') || 'registered',
    rc_bn_number: profile?.rc_bn_number || '',
    business_type: profile?.business_type || 'Retail & E-commerce',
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
          business_name: parsed.business_name ?? prev.business_name,
          registration_type: parsed.registration_type ?? prev.registration_type,
          rc_bn_number: parsed.rc_bn_number ?? prev.rc_bn_number,
          business_type: parsed.business_type ?? prev.business_type,
          state: parsed.state ?? prev.state,
          address: parsed.address ?? prev.address,
        }));
      } catch {
        // Ignore malformed local draft
      }
    } else if (profile) {
      setFormData((prev) => ({
        ...prev,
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
        background: 'rgba(10, 10, 18, 0.72)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '24px 16px',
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
          padding: '28px 28px 30px',
          animation: 'fadeIn 0.25s ease-out',
          margin: 'auto',
        }}
      >
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '5px 12px',
              background: 'var(--accent-dim)',
              border: '1px solid var(--accent-border)',
              borderRadius: 'var(--radius-full)',
              color: 'var(--accent-light)',
              fontSize: 12,
              fontWeight: 700,
              marginBottom: 10,
            }}
          >
            <Building2 size={14} /> Quick Business Setup
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>
            Set up your business
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 13.5, margin: 0 }}>
            Just the essentials for your invoices, receipts, and accounts. You can edit more anytime in Settings.
          </p>
        </div>

        {/* Error Banner */}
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
              marginBottom: 18,
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
              Business Name <span style={{ color: 'var(--error)' }}>*</span>
            </label>
            <Input
              type="text"
              placeholder="e.g. Acme Enterprise"
              value={formData.business_name}
              onChange={(e) => updateFormData({ business_name: e.target.value })}
              prefix={<Building2 size={15} />}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
                Industry
              </label>
              <select
                value={formData.business_type}
                onChange={(e) => updateFormData({ business_type: e.target.value })}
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
                {BUSINESS_INDUSTRIES.map((ind) => (
                  <option key={ind} value={ind}>{ind}</option>
                ))}
              </select>
            </div>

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
                  padding: '11px 12px',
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
                  gap: 7,
                  transition: 'all 0.15s ease',
                }}
              >
                <ShieldCheck size={15} /> Registered
              </button>
              <button
                type="button"
                onClick={() => updateFormData({ registration_type: 'unregistered', rc_bn_number: '' })}
                style={{
                  padding: '11px 12px',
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
                  gap: 7,
                  transition: 'all 0.15s ease',
                }}
              >
                <FileText size={15} /> Unregistered
              </button>
            </div>
          </div>

          {formData.registration_type === 'registered' && (
            <div>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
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

          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 6 }}>
              Business Address <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(optional — shown on invoices)</span>
            </label>
            <Input
              type="text"
              placeholder="e.g. 15 Commercial Avenue, Yaba, Lagos"
              value={formData.address}
              onChange={(e) => updateFormData({ address: e.target.value })}
              prefix={<MapPin size={15} />}
            />
          </div>

          <Button
            variant="primary"
            size="lg"
            type="submit"
            loading={loading}
            style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 6 }}
          >
            Complete Setup <ArrowRight size={16} />
          </Button>
        </form>
      </div>
    </div>
  );
}
