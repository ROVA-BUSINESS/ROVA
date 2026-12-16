import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, CheckCircle2, FileText, Lock, ShieldCheck } from 'lucide-react';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { TAX_FILING_AMOUNT } from '../../lib/paystack';
import { formatCurrency } from '../../lib/format';
import TaxFilingPaymentModal from '../../components/payment/TaxFilingPaymentModal';

const BASIC_PERKS = [
  'Daily income & expense tracking',
  'ROVA AI chat bookkeeping & auto-categorisation',
  'Branded PDF invoices, receipts & Paystack links',
  'General Ledger, P&L, Balance Sheet & Cash Flow',
  'Nigerian VAT, WHT, CIT & PIT tax tools',
];

const BUSINESS_PERKS = [
  'Everything in ROVA Basic',
  'AI Bank Statement Engine (PDF & CSV + Grouping)',
  'WhatsApp AI bookkeeper & voice notes',
  'Inventory & stock control + staff payroll',
  'Multi-staff accounts with role permissions',
];

export default function NoSubscriptionPage() {
  const navigate = useNavigate();
  const { activateByReference, hasTaxFilingPayment } = useSubscription();
  const [refInput, setRefInput] = useState('');
  const [showRefInput, setShowRefInput] = useState(false);
  const [activating, setActivating] = useState(false);
  const [refError, setRefError] = useState('');
  const [refSuccess, setRefSuccess] = useState(false);
  const [showTaxFilingModal, setShowTaxFilingModal] = useState(false);
  const [taxPaidNotice, setTaxPaidNotice] = useState<string | null>(null);

  async function handleActivateRef() {
    if (!refInput.trim()) return;
    setActivating(true);
    setRefError('');
    const res = await activateByReference(refInput.trim());
    setActivating(false);
    if (res.success) {
      setRefSuccess(true);
      setTimeout(() => navigate('/app/dashboard'), 1200);
    } else {
      setRefError(res.error || 'Invalid reference');
    }
  }

  return (
    <div className="ns-root">
      <style>{`
        .ns-root {
          min-height: 100%;
          background: #f8fafc;
          color: #111113;
          font-family: 'Geist', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          padding: 40px 20px 72px;
          display: flex;
          align-items: center;
          justify-content: center;
          -webkit-font-smoothing: antialiased;
        }
        .ns-shell {
          width: 100%;
          max-width: 820px;
          background: #ffffff;
          border: 1px solid #e4e4e7;
          border-radius: 18px;
          box-shadow: 0 18px 46px rgba(15, 23, 42, 0.06);
          overflow: hidden;
        }
        .ns-head {
          padding: 36px 36px 28px;
          border-bottom: 1px solid #eef0f4;
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 16px;
        }
        .ns-title {
          font-family: 'Instrument Sans', 'Geist', sans-serif;
          font-size: clamp(24px, 3vw, 32px);
          font-weight: 600;
          letter-spacing: -0.03em;
          color: #111113;
          margin: 0 0 8px;
          line-height: 1.15;
        }
        .ns-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          border-bottom: 1px solid #eef0f4;
        }
        .ns-plan {
          padding: 30px 32px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 22px;
        }
        .ns-plan:first-child {
          border-right: 1px solid #eef0f4;
        }
        .ns-plan.featured {
          background: #fafafa;
        }
        .ns-price {
          font-family: 'Space Grotesk', 'Geist', sans-serif;
          font-size: 32px;
          font-weight: 700;
          letter-spacing: -0.03em;
          color: #111113;
          line-height: 1.1;
        }
        .ns-btn-black {
          width: 100%;
          height: 44px;
          border-radius: 9px;
          background: #111113;
          color: #ffffff;
          border: none;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }
        .ns-btn-black:hover { background: #27272a; }
        .ns-btn-outline {
          width: 100%;
          height: 44px;
          border-radius: 9px;
          background: #ffffff;
          color: #111113;
          border: 1px solid #d4d4d8;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }
        .ns-btn-outline:hover { background: #f4f4f5; }
        .ns-foot {
          padding: 20px 36px 26px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
          background: #ffffff;
        }
        @media (max-width: 720px) {
          .ns-head { padding: 26px 22px 22px; }
          .ns-grid { grid-template-columns: 1fr; }
          .ns-plan:first-child { border-right: none; border-bottom: 1px solid #eef0f4; }
          .ns-plan { padding: 24px 22px; }
          .ns-foot { padding: 18px 22px 24px; }
        }
      `}</style>

      <div className="ns-shell">
        {/* Top Header */}
        <div className="ns-head">
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#6d28d9', marginBottom: 8 }}>
              Workspace Ready
            </div>
            <h1 className="ns-title">Activate your RovaFlow plan</h1>
            <p style={{ fontSize: 14, color: '#52525b', margin: 0, maxWidth: '50ch', lineHeight: 1.55 }}>
              Choose Basic or Business to unlock your accounting ledger, AI bookkeeping, invoicing, and Nigerian tax tools.
            </p>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: '#52525b' }}>
            <ShieldCheck size={15} color="#111113" /> Secured by Paystack
          </div>
        </div>

        {/* Two Clean Monochrome Plan Columns */}
        <div className="ns-grid">
          {/* Basic */}
          <div className="ns-plan">
            <div>
              <span style={{ display: 'inline-block', padding: '4px 11px', borderRadius: 999, background: '#f4f4f5', color: '#3f3f46', fontSize: 12, fontWeight: 600, marginBottom: 14 }}>
                Basic · Entrepreneurs
              </span>
              <div className="ns-price">
                ₦3,000<span style={{ fontSize: 14, fontWeight: 500, color: '#71717a' }}> / month</span>
              </div>
              <div style={{ fontSize: 12.5, color: '#71717a', marginTop: 4, marginBottom: 20 }}>
                or ₦100/day recurring · Cancel anytime
              </div>

              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {BASIC_PERKS.map((item) => (
                  <li key={item} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13.5, color: '#27272a', lineHeight: 1.45 }}>
                    <Check size={15} color="#111113" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button type="button" className="ns-btn-outline" onClick={() => navigate('/app/billing')}>
              Choose Basic <ArrowRight size={14} />
            </button>
          </div>

          {/* Business */}
          <div className="ns-plan featured">
            <div>
              <span style={{ display: 'inline-block', padding: '4px 11px', borderRadius: 999, background: '#ede9fe', color: '#6d28d9', fontSize: 12, fontWeight: 600, marginBottom: 14 }}>
                Business · Most Popular
              </span>
              <div className="ns-price">
                ₦15,000<span style={{ fontSize: 14, fontWeight: 500, color: '#71717a' }}> / month</span>
              </div>
              <div style={{ fontSize: 12.5, color: '#71717a', marginTop: 4, marginBottom: 20 }}>
                or ₦500/day recurring · Includes staff seats
              </div>

              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {BUSINESS_PERKS.map((item) => (
                  <li key={item} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13.5, color: '#111113', lineHeight: 1.45 }}>
                    <Check size={15} color="#6d28d9" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button type="button" className="ns-btn-black" onClick={() => navigate('/app/billing')}>
              View Plans &amp; Subscribe <ArrowRight size={14} />
            </button>
          </div>
        </div>

        {/* One-Time Tax Filing Payment Option */}
        <div
          style={{
            padding: '24px 32px',
            borderBottom: '1px solid #eef0f4',
            background: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 20,
          }}
        >
          <div style={{ flex: '1 1 380px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 11px',
                  borderRadius: 999,
                  background: '#fef3c7',
                  color: '#b45309',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                <FileText size={12} /> Managed Tax Filing · One-Time
              </span>
              {(hasTaxFilingPayment || taxPaidNotice) && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '4px 10px',
                    borderRadius: 999,
                    background: '#ecfdf5',
                    color: '#059669',
                    fontSize: 11.5,
                    fontWeight: 700,
                  }}
                >
                  <CheckCircle2 size={12} /> Tax Filing Unlocked
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
              <span style={{ fontSize: 17, fontWeight: 700, color: '#111113' }}>
                Taxes &amp; Filing Payment
              </span>
              <span style={{ fontFamily: "'Space Grotesk', 'Geist', sans-serif", fontSize: 22, fontWeight: 700, color: '#111113' }}>
                {formatCurrency(TAX_FILING_AMOUNT)}
                <span style={{ fontSize: 13, fontWeight: 500, color: '#71717a' }}> / filing (no plan required)</span>
              </span>
            </div>

            <p style={{ fontSize: 13, color: '#52525b', margin: '0 0 10px', lineHeight: 1.55 }}>
              Only need tax filing? Pay one-time for CIT, PIT, VAT, PAYE, WHT, or Annual Returns preparation and immediately unlock Personal Income Tax (PIT) Bank Statement Mode.
            </p>

            {taxPaidNotice && (
              <div
                style={{
                  marginTop: 8,
                  padding: '8px 12px',
                  borderRadius: 8,
                  background: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  color: '#065f46',
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                {taxPaidNotice}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 230 }}>
            <button
              type="button"
              className="ns-btn-outline"
              style={{ borderColor: '#111113', paddingInline: 18 }}
              onClick={() => setShowTaxFilingModal(true)}
            >
              Pay {formatCurrency(TAX_FILING_AMOUNT)} for Tax Filing <ArrowRight size={14} />
            </button>
            {(hasTaxFilingPayment || taxPaidNotice) && (
              <button
                type="button"
                className="ns-btn-black"
                style={{ paddingInline: 18 }}
                onClick={() => navigate('/app/tax/statement-ledger?tab=import')}
              >
                Open PIT Statement Hub <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Footer: Restore Payment / Reference */}
        <div className="ns-foot">
          {!showRefInput ? (
            <button
              type="button"
              onClick={() => setShowRefInput(true)}
              style={{ background: 'none', border: 'none', color: '#6d28d9', fontSize: 13, fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }}
            >
              Already paid via Bank Transfer? Restore payment
            </button>
          ) : (
            <div style={{ width: '100%', maxWidth: 440, padding: 16, borderRadius: 12, background: '#fafafa', border: '1px solid #e4e4e7' }}>
              {refSuccess ? (
                <div style={{ color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 14, fontWeight: 600 }}>
                  <CheckCircle2 size={17} /> Subscription Activated! Redirecting...
                </div>
              ) : (
                <>
                  <div style={{ fontSize: 12.5, color: '#3f3f46', marginBottom: 10, fontWeight: 600 }}>
                    Enter Paystack reference or activation code:
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      type="text"
                      placeholder="e.g. ROVA_SUB_... or DEV_BYPASS_2026 / DEV_BYPASS_3K"
                      value={refInput}
                      onChange={(e) => setRefInput(e.target.value)}
                      style={{
                        flex: 1,
                        padding: '9px 12px',
                        borderRadius: 8,
                        border: '1px solid #d4d4d8',
                        background: '#ffffff',
                        color: '#111113',
                        fontSize: 13,
                      }}
                    />
                    <button
                      type="button"
                      disabled={activating || !refInput.trim()}
                      onClick={handleActivateRef}
                      style={{
                        padding: '0 16px',
                        borderRadius: 8,
                        border: 'none',
                        background: '#111113',
                        color: '#ffffff',
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: activating || !refInput.trim() ? 'not-allowed' : 'pointer',
                        opacity: activating || !refInput.trim() ? 0.5 : 1,
                      }}
                    >
                      {activating ? 'Activating...' : 'Activate'}
                    </button>
                  </div>
                  {refError && (
                    <div style={{ color: '#dc2626', fontSize: 12, marginTop: 8 }}>
                      {refError}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#71717a' }}>
            <Lock size={12} /> Cancel anytime · Instant activation
          </div>
        </div>
      </div>

      <TaxFilingPaymentModal
        open={showTaxFilingModal}
        onClose={() => setShowTaxFilingModal(false)}
        onSuccess={({ reference, taxYear, filingType }) => {
          setTaxPaidNotice(
            `Confirmed for ${taxYear} ${filingType} (Ref: ${reference}). You can open the PIT Statement Hub or Tax Hub now.`
          );
        }}
      />
    </div>
  );
}
