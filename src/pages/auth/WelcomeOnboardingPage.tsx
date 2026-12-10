import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Calculator,
  Check,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Landmark,
  Package,
  Receipt,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

const USE_CASE_OPTIONS = [
  'Retail shop or supermarket',
  'E-commerce & online vendor',
  'Services, agency or consulting',
  'Freelancing & creator business',
  'Personal Income Tax (PIT) tracking',
  'Growing SME or limited company',
  'Food, logistics & hospitality',
  'Accounting or bookkeeping for clients',
  'Personal use / exploring RovaFlow',
];

const GOAL_OPTIONS = [
  { id: 'bank_statements', label: 'AI Bank Statements', icon: FileSpreadsheet, tint: '#ede9fe', color: '#6d28d9' },
  { id: 'invoicing', label: 'Invoices & Receipts', icon: Receipt, tint: '#fef3c7', color: '#d97706' },
  { id: 'expenses', label: 'Expense Tracking', icon: Wallet, tint: '#fee2e2', color: '#dc2626' },
  { id: 'pit_tax', label: 'Personal Income Tax', icon: Landmark, tint: '#dbeafe', color: '#2563eb' },
  { id: 'whatsapp_ai', label: 'WhatsApp AI', icon: Bot, tint: '#dcfce7', color: '#16a34a' },
  { id: 'inventory', label: 'Inventory & Stock', icon: Package, tint: '#ffedd5', color: '#ea580c' },
  { id: 'payroll', label: 'Staff & Payroll', icon: Users, tint: '#f3e8ff', color: '#9333ea' },
  { id: 'statements', label: 'Financial Statements', icon: Calculator, tint: '#e0f2fe', color: '#0284c7' },
  { id: 'payment_links', label: 'Payment Links', icon: CreditCard, tint: '#ecfdf5', color: '#059669' },
  { id: 'tax_filing', label: 'VAT, CIT & WHT', icon: FileText, tint: '#fce7f3', color: '#db2777' },
];

const FEATURE_TIERS = [
  {
    name: 'ROVA Basic',
    badge: null,
    blurb: 'For entrepreneurs & small shops keeping clean daily books.',
    cta: 'Continue to RovaFlow',
    featured: false,
    includesTitle: 'ROVA Basic includes:',
    features: [
      'Income & expense tracking (Money In / Out)',
      'ROVA AI chat bookkeeping & auto-categorisation',
      'Branded PDF invoices & customer receipts',
      'Paystack online payment links',
      'General Ledger, P&L, Balance Sheet & Cash Flow',
      'VAT, WHT, CIT & PIT tax compliance tools',
    ],
  },
  {
    name: 'ROVA Business',
    badge: 'Most Popular',
    blurb: 'For growing businesses running bank statements, stock, payroll & teams.',
    cta: 'Start with RovaFlow',
    featured: true,
    includesTitle: 'Everything in Basic, plus:',
    features: [
      'AI Bank Statement Engine (PDF & CSV + Grouping)',
      'WhatsApp AI bookkeeper & voice note logging',
      'Inventory & stock control with COGS tracking',
      'Automated staff payroll, PAYE & payslips',
      'Role-based staff accounts & accountant access',
      'Staff activity audit logs & priority support',
    ],
  },
  {
    name: 'Tax & Filing',
    badge: null,
    blurb: 'For individuals & companies preparing audit-ready Nigerian tax returns.',
    cta: 'Explore Tax Hub',
    featured: false,
    includesTitle: 'Tax & Filing includes:',
    features: [
      'Personal Income Tax (PIT) Mode & isolated ledger',
      'Auto-separation of loans, transfers & taxable income',
      'Nigeria Tax Act 2025 (NTA 2025) calculators',
      'Managed FIRS / NRS & State IRS filing support',
      'One-click export to Main Accounting Hub',
      'Full audit trail for statements & classifications',
    ],
  },
];

export default function WelcomeOnboardingPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [selectedUseCase, setSelectedUseCase] = useState<string>('');
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  function toggleGoal(id: string) {
    setSelectedGoals((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function completeOnboarding(destination = '/app/dashboard') {
    setSaving(true);
    try {
      if (user?.id) {
        localStorage.setItem(`rova_onboarding_done_${user.id}`, '1');
        sessionStorage.removeItem('rova_just_signed_up');
        await supabase.auth.updateUser({
          data: {
            rova_onboarding_completed: true,
            rova_use_case: selectedUseCase || null,
            rova_goals: selectedGoals,
          },
        });
      }
    } catch {
      // Never block the user from entering the app
    } finally {
      setSaving(false);
      navigate(destination, { replace: true });
    }
  }

  return (
    <div className="ob-root">
      <style>{`
        .ob-root {
          min-height: 100vh;
          background: #ffffff;
          color: #111113;
          font-family: 'Instrument Sans', 'Geist', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: 28px 24px 32px;
        }
        .ob-top {
          max-width: 1080px;
          width: 100%;
          margin: 0 auto;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .ob-brand {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 19px;
          font-weight: 700;
          letter-spacing: -0.03em;
          color: #111113;
        }
        .ob-main {
          max-width: 1020px;
          width: 100%;
          margin: 0 auto;
          padding: 36px 0;
          flex: 1;
          display: flex;
          align-items: center;
        }
        .ob-split {
          width: 100%;
          display: grid;
          grid-template-columns: minmax(260px, 0.95fr) minmax(300px, 1.05fr);
          gap: 56px;
          align-items: start;
        }
        .ob-kicker {
          font-size: clamp(24px, 3vw, 32px);
          font-weight: 500;
          color: #868994;
          letter-spacing: -0.025em;
          line-height: 1.2;
          margin: 0 0 6px;
        }
        .ob-heading {
          font-size: clamp(26px, 3.2vw, 34px);
          font-weight: 600;
          color: #111113;
          letter-spacing: -0.03em;
          line-height: 1.18;
          margin: 0;
        }
        .ob-sub {
          font-size: 13.5px;
          font-weight: 500;
          color: #71717a;
          margin: 0 0 18px;
        }
        .ob-radio-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .ob-radio-row {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 8px 10px;
          margin-left: -10px;
          border-radius: 10px;
          background: transparent;
          border: none;
          text-align: left;
          cursor: pointer;
          font-size: 15px;
          font-weight: 500;
          color: #18181b;
          transition: background 0.15s ease;
        }
        .ob-radio-row:hover {
          background: #f4f4f5;
        }
        .ob-radio-circle {
          width: 19px;
          height: 19px;
          border-radius: 50%;
          border: 1.5px solid #d4d4d8;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          transition: all 0.15s ease;
        }
        .ob-radio-row.selected .ob-radio-circle {
          border-color: #111113;
          background: #111113;
        }
        .ob-goal-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }
        .ob-goal-card {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 13px 14px;
          border-radius: 14px;
          background: #ffffff;
          border: 1px solid #e4e4e7;
          cursor: pointer;
          text-align: left;
          transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
        }
        .ob-goal-card:hover {
          border-color: #a1a1aa;
        }
        .ob-goal-card.selected {
          border-color: #6d28d9;
          background: #faf5ff;
          box-shadow: 0 0 0 1px rgba(109, 40, 217, 0.25);
        }
        .ob-goal-left {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .ob-goal-icon {
          width: 34px;
          height: 34px;
          border-radius: 10px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .ob-goal-label {
          font-size: 13.5px;
          font-weight: 600;
          color: #111113;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .ob-actions {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-top: 26px;
        }
        .ob-btn-ghost {
          padding: 10px 18px;
          border-radius: 10px;
          background: #ffffff;
          border: 1px solid #e4e4e7;
          color: #18181b;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
        }
        .ob-btn-ghost:hover {
          background: #f4f4f5;
        }
        .ob-btn-black {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 10px 22px;
          border-radius: 10px;
          background: #111113;
          border: none;
          color: #ffffff;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
        }
        .ob-btn-black:hover {
          background: #27272a;
        }
        .ob-tiers-wrap {
          width: 100%;
        }
        .ob-tiers-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 20px;
          margin-top: 28px;
        }
        .ob-tier-card {
          position: relative;
          border-radius: 18px;
          border: 1px solid #e4e4e7;
          background: #ffffff;
          padding: 26px 22px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 20px;
        }
        .ob-tier-card.featured {
          border-color: rgba(124, 58, 237, 0.45);
          box-shadow: 0 12px 36px rgba(124, 58, 237, 0.12);
        }
        .ob-popular-pill {
          position: absolute;
          top: -12px;
          left: 50%;
          transform: translateX(-50%);
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 12px;
          border-radius: 999px;
          background: #ffffff;
          border: 1px solid #e4e4e7;
          font-size: 12px;
          font-weight: 600;
          color: #18181b;
          white-space: nowrap;
        }
        .ob-footer {
          max-width: 1080px;
          width: 100%;
          margin: 0 auto;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding-top: 16px;
        }
        .ob-back-btn {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          border: 1px solid transparent;
          background: transparent;
          color: #18181b;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
        .ob-back-btn:hover {
          background: #f4f4f5;
        }
        .ob-dots {
          display: flex;
          align-items: center;
          gap: 7px;
        }
        .ob-dot {
          width: 7px;
          height: 7px;
          border-radius: 999px;
          background: #d4d4d8;
          transition: all 0.2s ease;
        }
        .ob-dot.active {
          width: 22px;
          background: #111113;
        }
        @media (max-width: 860px) {
          .ob-split {
            grid-template-columns: 1fr;
            gap: 28px;
          }
          .ob-tiers-grid {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 520px) {
          .ob-goal-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* Top minimal header */}
      <div className="ob-top">
        <div className="ob-brand">
          <img
            src="/rova-logo-transparent.png"
            alt=""
            style={{ width: 24, height: 24, objectFit: 'contain', display: 'block' }}
          />
          <span>
            rova<span style={{ fontWeight: 400, color: '#6b6f7a' }}>flow</span>
          </span>
        </div>
        <button
          type="button"
          className="ob-btn-ghost"
          onClick={() => void completeOnboarding('/app/dashboard')}
          disabled={saving}
        >
          Skip setup
        </button>
      </div>

      {/* Main Step Content */}
      <div className="ob-main">
        {step === 0 && (
          <div className="ob-split">
            <div>
              <p className="ob-kicker">Let&apos;s tailor the experience.</p>
              <h1 className="ob-heading">What would you like to use RovaFlow for?</h1>
            </div>

            <div>
              <p className="ob-sub">Select one</p>
              <div className="ob-radio-list">
                {USE_CASE_OPTIONS.map((opt) => {
                  const selected = selectedUseCase === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      className={`ob-radio-row ${selected ? 'selected' : ''}`}
                      onClick={() => setSelectedUseCase(opt)}
                    >
                      <span className="ob-radio-circle">
                        {selected && <Check size={11} color="#ffffff" strokeWidth={3} />}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              <div className="ob-actions">
                <button
                  type="button"
                  className="ob-btn-ghost"
                  onClick={() => setStep(1)}
                >
                  Skip
                </button>
                {selectedUseCase && (
                  <button
                    type="button"
                    className="ob-btn-black"
                    onClick={() => setStep(1)}
                  >
                    Continue <ArrowRight size={15} />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="ob-split">
            <div>
              <p className="ob-kicker">Let&apos;s tailor the experience.</p>
              <h1 className="ob-heading">What would you like to do with RovaFlow?</h1>
            </div>

            <div>
              <p className="ob-sub">Select all that apply</p>
              <div className="ob-goal-grid">
                {GOAL_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const selected = selectedGoals.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`ob-goal-card ${selected ? 'selected' : ''}`}
                      onClick={() => toggleGoal(opt.id)}
                    >
                      <span className="ob-goal-left">
                        <span
                          className="ob-goal-icon"
                          style={{ background: opt.tint, color: opt.color }}
                        >
                          <Icon size={17} />
                        </span>
                        <span className="ob-goal-label">{opt.label}</span>
                      </span>
                      <span
                        className="ob-radio-circle"
                        style={
                          selected
                            ? { borderColor: '#6d28d9', background: '#6d28d9' }
                            : undefined
                        }
                      >
                        {selected && <Check size={11} color="#ffffff" strokeWidth={3} />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="ob-actions">
                <button
                  type="button"
                  className="ob-btn-ghost"
                  onClick={() => setStep(2)}
                >
                  Skip
                </button>
                {selectedGoals.length > 0 && (
                  <button
                    type="button"
                    className="ob-btn-black"
                    onClick={() => setStep(2)}
                  >
                    Continue <ArrowRight size={15} />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="ob-tiers-wrap">
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <p className="ob-kicker" style={{ fontSize: 18, marginBottom: 4 }}>
                  You&apos;re all set.
                </p>
                <h1 className="ob-heading">Explore everything RovaFlow unlocks for you</h1>
              </div>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#6d28d9', fontWeight: 600 }}>
                <Sparkles size={15} /> Built for Nigerian businesses &amp; earners
              </span>
            </div>

            <div className="ob-tiers-grid">
              {FEATURE_TIERS.map((tier) => (
                <div
                  key={tier.name}
                  className={`ob-tier-card ${tier.featured ? 'featured' : ''}`}
                >
                  {tier.badge && (
                    <span className="ob-popular-pill">
                      <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#7c3aed' }} />
                      {tier.badge}
                    </span>
                  )}

                  <div>
                    <h2 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 8px', color: '#111113', letterSpacing: '-0.02em' }}>
                      {tier.name}
                    </h2>
                    <p style={{ fontSize: 13.5, color: '#6b7280', lineHeight: 1.55, margin: '0 0 18px', minHeight: 42 }}>
                      {tier.blurb}
                    </p>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        void completeOnboarding(
                          tier.name === 'Tax & Filing' ? '/app/tax' : '/app/dashboard'
                        )
                      }
                      style={{
                        width: '100%',
                        padding: '11px 16px',
                        borderRadius: 10,
                        fontSize: 14,
                        fontWeight: 600,
                        cursor: 'pointer',
                        border: tier.featured ? 'none' : '1px solid #e4e4e7',
                        background: tier.featured ? '#111113' : '#ffffff',
                        color: tier.featured ? '#ffffff' : '#111113',
                        marginBottom: 20,
                      }}
                    >
                      {saving ? 'Opening RovaFlow...' : tier.cta}
                    </button>

                    <div style={{ fontSize: 12.5, fontWeight: 600, color: '#52525b', marginBottom: 12 }}>
                      {tier.includesTitle}
                    </div>
                    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {tier.features.map((feat) => (
                        <li
                          key={feat}
                          style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13.5, color: '#27272a', lineHeight: 1.45 }}
                        >
                          <Check size={15} color="#6d28d9" style={{ flexShrink: 0, marginTop: 2 }} />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Navigation & Progress Dots */}
      <div className="ob-footer">
        <button
          type="button"
          className="ob-back-btn"
          aria-label="Previous step"
          style={{ visibility: step > 0 ? 'visible' : 'hidden' }}
          onClick={() => setStep((s) => (s > 0 ? ((s - 1) as 0 | 1 | 2) : 0))}
        >
          <ArrowLeft size={18} />
        </button>

        <div className="ob-dots" aria-label={`Step ${step + 1} of 3`}>
          {[0, 1, 2].map((idx) => (
            <span key={idx} className={`ob-dot ${step === idx ? 'active' : ''}`} />
          ))}
        </div>

        <div style={{ width: 36 }} />
      </div>
    </div>
  );
}
