import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, Sparkles } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import {
  computeFinderRecommendations,
  getActiveTaxYearConfig,
  type FinderEntitySetup,
  type FinderPayerTarget,
  type FinderRevenueTier,
  type TaxFinderAnswers,
  type TaxRecommendation,
  type TaxWorkflowCategory,
} from '../../config/taxYearConfig';
import { formatCurrency } from '../../lib/format';

interface TaxFinderModalProps {
  open: boolean;
  onClose: () => void;
  initialAnswers?: TaxFinderAnswers;
  ledgerTurnover: number;
  defaultEntitySetup?: FinderEntitySetup;
  onApplyRecommendations: (
    answers: TaxFinderAnswers,
    recommendations: TaxRecommendation[],
    startCategory?: TaxWorkflowCategory
  ) => void;
}

const ENTITY_OPTIONS: Array<{ id: FinderEntitySetup; label: string; sub: string }> = [
  { id: 'individual', label: 'Individual / Salaried / Freelancer', sub: '9-to-5 salary, freelance, or personal income' },
  { id: 'unregistered', label: 'Unregistered Business / Side Hustle', sub: 'Trading or services without CAC registration' },
  { id: 'bn_partnership', label: 'Registered Business Name (BN) / Partnership', sub: 'CAC Business Name or co-owned partnership' },
  { id: 'ltd_plc', label: 'Registered Limited Company (LTD / PLC)', sub: 'Incorporated company with RC Number' },
  { id: 'ngo_it', label: 'NGO / Incorporated Trustee / Ltd by Guarantee', sub: 'Charitable, religious, or non-profit entity' },
];

const REVENUE_TIERS: Array<{ id: FinderRevenueTier; label: string }> = [
  { id: 'up_to_800k', label: 'Up to ₦800k' },
  { id: '800k_to_100m', label: '₦800k – ₦100M' },
  { id: 'above_100m', label: 'Above ₦100M' },
  { id: 'dormant', label: 'No activity / Dormant' },
];

const PAYER_OPTIONS: Array<{ id: FinderPayerTarget; label: string }> = [
  { id: 'salaried_staff', label: 'Salaried staff' },
  { id: 'founders_directors', label: 'Founders/Directors taking salary or dividends' },
  { id: 'contractors_vendors', label: 'Contractors, vendors, or landlords' },
  { id: 'nobody', label: 'Nobody else' },
];

function inferRevenueTier(turnover: number): FinderRevenueTier {
  if (turnover <= 0) return 'dormant';
  if (turnover <= 800_000) return 'up_to_800k';
  if (turnover <= 100_000_000) return '800k_to_100m';
  return 'above_100m';
}

export default function TaxFinderModal({
  open,
  onClose,
  initialAnswers,
  ledgerTurnover,
  defaultEntitySetup = 'bn_partnership',
  onApplyRecommendations,
}: TaxFinderModalProps) {
  const cfg = getActiveTaxYearConfig();
  const [entitySetup, setEntitySetup] = useState<FinderEntitySetup>(
    initialAnswers?.entitySetup || defaultEntitySetup
  );
  const [revenueTier, setRevenueTier] = useState<FinderRevenueTier>(
    initialAnswers?.revenueTier || inferRevenueTier(ledgerTurnover)
  );
  const [isProfessionalServices, setIsProfessionalServices] = useState<boolean>(
    initialAnswers?.isProfessionalServices || false
  );
  const [whoDoYouPay, setWhoDoYouPay] = useState<FinderPayerTarget[]>(
    initialAnswers?.whoDoYouPay?.length ? initialAnswers.whoDoYouPay : ['nobody']
  );
  const [showResults, setShowResults] = useState<boolean>(false);

  useEffect(() => {
    if (open) {
      if (initialAnswers?.completed) {
        setEntitySetup(initialAnswers.entitySetup);
        setRevenueTier(initialAnswers.revenueTier);
        setIsProfessionalServices(initialAnswers.isProfessionalServices);
        setWhoDoYouPay(initialAnswers.whoDoYouPay.length ? initialAnswers.whoDoYouPay : ['nobody']);
      } else {
        setEntitySetup(defaultEntitySetup);
        setRevenueTier(inferRevenueTier(ledgerTurnover));
      }
      setShowResults(false);
    }
  }, [open, initialAnswers, defaultEntitySetup, ledgerTurnover]);

  function togglePayer(target: FinderPayerTarget) {
    if (target === 'nobody') {
      setWhoDoYouPay(['nobody']);
      return;
    }
    setWhoDoYouPay((prev) => {
      const cleaned = prev.filter((p) => p !== 'nobody');
      if (cleaned.includes(target)) {
        const next = cleaned.filter((p) => p !== target);
        return next.length ? next : ['nobody'];
      }
      return [...cleaned, target];
    });
  }

  const currentAnswers: TaxFinderAnswers = {
    entitySetup,
    revenueTier,
    isProfessionalServices,
    whoDoYouPay,
    completed: true,
  };

  const recommendations = computeFinderRecommendations(currentAnswers, cfg);

  function handleShowRecommendations() {
    setShowResults(true);
    onApplyRecommendations(currentAnswers, recommendations);
  }

  function handleStartFirst() {
    const first = recommendations[0]?.category;
    onApplyRecommendations(currentAnswers, recommendations, first);
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Don't Know What to File? - 3-Step Tax Finder"
      size="lg"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {!showResults ? (
          <>
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 10,
                background: 'rgba(124,58,237,0.08)',
                border: '1px solid rgba(124,58,237,0.22)',
                fontSize: 12.5,
                color: 'var(--text-secondary)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Compass size={16} color="var(--accent-light)" style={{ flexShrink: 0 }} />
              <span>
                Answer 3 quick questions under <strong>{cfg.lawReference}</strong> and RovaFlow will highlight your exact filings and pre-fill your setup.
                {ledgerTurnover > 0 && (
                  <> Auto-detected ledger turnover: <strong>{formatCurrency(ledgerTurnover)}</strong>.</>
                )}
              </span>
            </div>

            {/* Q1 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                1. How is your business or income set up?
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8 }}>
                {ENTITY_OPTIONS.map((opt) => {
                  const active = entitySetup === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setEntitySetup(opt.id)}
                      style={{
                        textAlign: 'left',
                        padding: '10px 12px',
                        borderRadius: 10,
                        border: `1.5px solid ${active ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                        background: active ? 'rgba(124,58,237,0.12)' : 'var(--bg-elevated)',
                        cursor: 'pointer',
                        transition: 'all 0.15s',
                      }}
                    >
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>{opt.label}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{opt.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Q2 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                2. Roughly how much did you make in annual revenue / income, and do you provide professional/technical services?
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
                {REVENUE_TIERS.map((tier) => {
                  const active = revenueTier === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => setRevenueTier(tier.id)}
                      style={{
                        padding: '9px 12px',
                        borderRadius: 10,
                        border: `1.5px solid ${active ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                        background: active ? 'rgba(124,58,237,0.12)' : 'var(--bg-elevated)',
                        color: 'var(--text-primary)',
                        fontSize: 12.5,
                        fontWeight: active ? 700 : 500,
                        cursor: 'pointer',
                      }}
                    >
                      {tier.label}
                    </button>
                  );
                })}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--bg-border)',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ fontSize: 12.5, color: 'var(--text-primary)', fontWeight: 600 }}>
                  Do you provide professional or technical services (legal, accounting, consulting, medical, engineering, IT advisory)?
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {([false, true] as const).map((val) => {
                    const active = isProfessionalServices === val;
                    return (
                      <button
                        key={String(val)}
                        type="button"
                        onClick={() => setIsProfessionalServices(val)}
                        style={{
                          padding: '5px 14px',
                          borderRadius: 8,
                          border: `1.5px solid ${active ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                          background: active ? 'var(--accent-primary)' : 'var(--bg-base)',
                          color: active ? '#ffffff' : 'var(--text-secondary)',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {val ? 'Yes' : 'No'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Q3 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                3. Who do you pay? <span style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--text-muted)' }}>(Select all that apply)</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8 }}>
                {PAYER_OPTIONS.map((opt) => {
                  const active = whoDoYouPay.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => togglePayer(opt.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        textAlign: 'left',
                        padding: '9px 12px',
                        borderRadius: 10,
                        border: `1.5px solid ${active ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                        background: active ? 'rgba(124,58,237,0.12)' : 'var(--bg-elevated)',
                        color: 'var(--text-primary)',
                        fontSize: 12.5,
                        fontWeight: active ? 700 : 500,
                        cursor: 'pointer',
                      }}
                    >
                      <span
                        style={{
                          width: 16,
                          height: 16,
                          borderRadius: 4,
                          border: `1.5px solid ${active ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                          background: active ? 'var(--accent-primary)' : 'transparent',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#fff',
                          fontSize: 11,
                          flexShrink: 0,
                        }}
                      >
                        {active ? '✓' : ''}
                      </span>
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 10, borderTop: '1px solid var(--bg-border)' }}>
              <Button variant="secondary" type="button" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="primary" type="button" icon={<Sparkles size={14} />} onClick={handleShowRecommendations}>
                See My Recommended Filings
              </Button>
            </div>
          </>
        ) : (
          <>
            <div
              style={{
                padding: 16,
                borderRadius: 12,
                background: 'rgba(16,185,129,0.08)',
                border: '1px solid rgba(16,185,129,0.3)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 800, color: '#10b981', marginBottom: 6 }}>
                <CheckCircle2 size={17} />
                <span>Your Recommended Filings ({recommendations.length})</span>
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                We've highlighted your recommended sections on the Tax Page as <strong>Recommended for You</strong> and pre-filled your matching answers. Non-applicable sections are dimmed but remain accessible anytime.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {recommendations.map((rec, idx) => (
                <div
                  key={rec.category}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--bg-border)',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                  }}
                >
                  <span
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      background: 'var(--accent-primary)',
                      color: '#fff',
                      fontSize: 11.5,
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: 1,
                    }}
                  >
                    {idx + 1}
                  </span>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>{rec.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3, lineHeight: 1.5 }}>{rec.reason}</div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, paddingTop: 10, borderTop: '1px solid var(--bg-border)' }}>
              <Button variant="secondary" type="button" icon={<ArrowLeft size={13} />} onClick={() => setShowResults(false)}>
                Back to Questions
              </Button>
              <div style={{ display: 'flex', gap: 8 }}>
                <Button variant="secondary" type="button" onClick={onClose}>
                  Close
                </Button>
                <Button variant="primary" type="button" icon={<ArrowRight size={14} />} onClick={handleStartFirst}>
                  Start First Filing
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
