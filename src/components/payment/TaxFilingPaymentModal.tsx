import { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, FileText, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import {
  TAX_FILING_AMOUNT,
  generatePaymentRef,
  openPaystackPopup,
  verifyPaymentOnServer,
} from '../../lib/paystack';
import { formatCurrency } from '../../lib/format';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

export const TAX_FILING_TYPE_OPTIONS = [
  'Company Income Tax (CIT)',
  'Personal Income Tax (PIT)',
  'VAT Return',
  'PAYE / PIT Return',
  'Withholding Tax (WHT)',
  'CAC Annual Return',
  'Annual Filing',
  'Other',
] as const;

interface TaxFilingPaymentModalProps {
  open: boolean;
  initialTaxYear?: number;
  initialFilingType?: string;
  onClose: () => void;
  onSuccess?: (result: { reference: string; taxYear: number; filingType: string }) => void;
}

export default function TaxFilingPaymentModal({
  open,
  initialTaxYear,
  initialFilingType,
  onClose,
  onSuccess,
}: TaxFilingPaymentModalProps) {
  const { user } = useAuth();
  const { refresh } = useSubscription();
  const currentYear = new Date().getFullYear();

  const [taxYear, setTaxYear] = useState<number>(initialTaxYear || currentYear);
  const [filingType, setFilingType] = useState<string>(initialFilingType || TAX_FILING_TYPE_OPTIONS[0]);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTaxYear(initialTaxYear || currentYear);
      setFilingType(initialFilingType || TAX_FILING_TYPE_OPTIONS[0]);
      setError('');
      setPaying(false);
    }
  }, [open, initialTaxYear, initialFilingType, currentYear]);

  async function handlePayWithPaystack() {
    if (!user?.email) {
      setError('A verified account email is required to complete Paystack checkout.');
      return;
    }

    setPaying(true);
    setError('');
    const ref = generatePaymentRef('TAX');

    try {
      localStorage.setItem(
        'rova_pending_payment',
        JSON.stringify({
          reference: ref,
          userId: user.id,
          type: 'tax_filing',
          taxYear,
          filingType,
          amount: TAX_FILING_AMOUNT,
          timestamp: Date.now(),
        })
      );
    } catch {
      // Ignore storage errors
    }

    try {
      await openPaystackPopup({
        email: user.email,
        amountNaira: TAX_FILING_AMOUNT,
        reference: ref,
        metadata: {
          type: 'tax_filing',
          payment_type: 'tax_filing',
          taxYear,
          filingType,
          userId: user.id,
          user_id: user.id,
          email: user.email,
          source: 'payment_page_tax_filing',
        },
        onSuccess: async (reference) => {
          try {
            const verifyResult = await verifyPaymentOnServer({
              reference,
              serviceType: 'tax_filing',
              taxYear,
              filingType,
            });

            if (!verifyResult.success) {
              throw new Error(verifyResult.error || 'Server payment verification failed.');
            }

            try {
              localStorage.removeItem('rova_pending_payment');
            } catch {
              // Ignore storage errors
            }

            await refresh();
            onSuccess?.({ reference, taxYear, filingType });
            onClose();
          } catch (err: any) {
            setError(
              `Payment was completed, but server verification returned: ${err?.message || 'Error recording payment'}. Reference: ${reference}`
            );
          } finally {
            setPaying(false);
          }
        },
        onClose: () => {
          setPaying(false);
        },
      });
    } catch (err: any) {
      setError(err?.message || 'Unable to launch Paystack checkout. Please try again.');
      setPaying(false);
    }
  }

  return (
    <Modal open={open} onClose={() => !paying && onClose()} title="Pay for Tax Filing Service" size="md">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div
          style={{
            padding: '16px 18px',
            borderRadius: 'var(--radius-lg)',
            background: 'var(--bg-card)',
            border: '1px solid var(--bg-border)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'var(--accent-primary)',
              }}
            >
              <FileText size={13} /> ROVA Tax Filing Service
            </span>
            <span
              style={{
                fontSize: 10,
                fontWeight: 800,
                textTransform: 'uppercase',
                padding: '3px 9px',
                borderRadius: 100,
                background: 'rgba(16, 185, 129, 0.12)',
                color: 'var(--success)',
                border: '1px solid rgba(16, 185, 129, 0.28)',
              }}
            >
              One-Time Fee
            </span>
          </div>

          <div style={{ fontSize: 28, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: 'var(--text-primary)' }}>
            {formatCurrency(TAX_FILING_AMOUNT)}
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-muted)' }}> per filing</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10, fontSize: 12, color: 'var(--text-secondary)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <CheckCircle2 size={13} style={{ color: 'var(--success)', flexShrink: 0 }} />
              <span>FIRS / NRS &amp; State IRS tax return preparation &amp; filing support</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <CheckCircle2 size={13} style={{ color: 'var(--success)', flexShrink: 0 }} />
              <span>Unlocks Personal Income Tax (PIT) Bank Statement Mode &amp; PIT Statement Ledger</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Tax Year</label>
            <select
              value={taxYear}
              onChange={(e) => setTaxYear(Number(e.target.value))}
              disabled={paying}
              style={{
                padding: '9px 12px',
                background: 'var(--bg-card)',
                border: '1px solid var(--bg-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text-primary)',
                fontSize: 13,
                outline: 'none',
              }}
            >
              {[currentYear, currentYear - 1, currentYear - 2, currentYear - 3].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Filing Type</label>
            <select
              value={filingType}
              onChange={(e) => setFilingType(e.target.value)}
              disabled={paying}
              style={{
                padding: '9px 12px',
                background: 'var(--bg-card)',
                border: '1px solid var(--bg-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text-primary)',
                fontSize: 13,
                outline: 'none',
              }}
            >
              {TAX_FILING_TYPE_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div
            style={{
              padding: '10px 14px',
              background: 'var(--error-dim)',
              border: '1px solid rgba(239,68,68,0.25)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--error)',
              fontSize: 12.5,
              lineHeight: 1.5,
            }}
          >
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, paddingTop: 4 }}>
          <Button variant="secondary" style={{ flex: 1, justifyContent: 'center' }} onClick={onClose} disabled={paying}>
            Cancel
          </Button>
          <Button
            variant="primary"
            style={{
              flex: 2,
              justifyContent: 'center',
              background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
              borderColor: 'var(--accent-primary)',
              color: '#ffffff',
              fontWeight: 700,
            }}
            loading={paying}
            disabled={paying}
            icon={<CreditCard size={15} />}
            onClick={handlePayWithPaystack}
          >
            Pay {formatCurrency(TAX_FILING_AMOUNT)} with Paystack
          </Button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 11, color: 'var(--text-muted)' }}>
          <ShieldCheck size={13} style={{ color: 'var(--success)' }} />
          <span>Secured by Paystack · Instant verification · Official statutory fee not included</span>
        </div>
      </div>
    </Modal>
  );
}
