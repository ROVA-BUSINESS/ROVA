import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  FileText,
  Landmark,
  ShieldCheck,
} from 'lucide-react';
import { useSubscription } from '../../contexts/SubscriptionContext';
import { TAX_FILING_AMOUNT } from '../../lib/paystack';
import { formatCurrency, formatDate } from '../../lib/format';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import { TAX_FILING_TYPE_OPTIONS } from './TaxFilingPaymentModal';

interface TaxFilingPaymentSectionProps {
  onPayClick: (taxYear?: number, filingType?: string) => void;
}

export default function TaxFilingPaymentSection({ onPayClick }: TaxFilingPaymentSectionProps) {
  const navigate = useNavigate();
  const { servicePayments } = useSubscription();
  const currentYear = new Date().getFullYear();

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectedType, setSelectedType] = useState<string>(TAX_FILING_TYPE_OPTIONS[0]);
  const [copiedRef, setCopiedRef] = useState<string | null>(null);

  const taxPayments = useMemo(
    () =>
      servicePayments.filter((sp) => {
        const st = String(sp.service_type || '').toLowerCase();
        return !st || st.includes('tax') || st === 'tax_filing';
      }),
    [servicePayments]
  );

  const totalPaidAmount = useMemo(
    () =>
      taxPayments
        .filter((sp) => sp.payment_status === 'paid' || sp.payment_status === 'filed' || sp.payment_status === 'processing')
        .reduce((sum, sp) => sum + (Number(sp.amount) || 0), 0),
    [taxPayments]
  );

  const paidCount = useMemo(
    () => taxPayments.filter((sp) => sp.payment_status !== 'unpaid').length,
    [taxPayments]
  );

  function handleCopyRef(ref: string) {
    navigator.clipboard.writeText(ref);
    setCopiedRef(ref);
    setTimeout(() => setCopiedRef(null), 2000);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Hero Purchase Card */}
      <Card
        style={{
          padding: 24,
          border: '1px solid var(--accent-border)',
          background: 'linear-gradient(135deg, rgba(124, 58, 237, 0.08), rgba(16, 185, 129, 0.03))',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 20,
          }}
        >
          <div style={{ flex: '1 1 360px', maxWidth: 640 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
              <Badge variant="purple">Managed Tax Service</Badge>
              <Badge variant="success">{formatCurrency(TAX_FILING_AMOUNT)} One-Time</Badge>
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 800, margin: '0 0 8px', color: 'var(--text-primary)' }}>
              FIRS / NRS &amp; State IRS Tax Filing Payment
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '0 0 14px', lineHeight: 1.6 }}>
              Pay the one-time {formatCurrency(TAX_FILING_AMOUNT)} tax filing fee via Paystack so ROVA can prepare your CIT, PIT, VAT, PAYE, WHT, or Annual Return — and immediately unlock Personal Income Tax (PIT) Bank Statement Mode.
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 12, color: 'var(--text-secondary)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <CheckCircle2 size={14} style={{ color: 'var(--success)' }} /> Covers CIT, PIT, VAT, PAYE, WHT &amp; CAC
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={14} style={{ color: 'var(--accent-primary)' }} /> Server-verified Paystack checkout
              </span>
            </div>
          </div>

          <div
            style={{
              flex: '1 1 280px',
              maxWidth: 400,
              padding: 18,
              borderRadius: 'var(--radius-lg)',
              background: 'var(--bg-card)',
              border: '1px solid var(--bg-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 10 }}>
              <div>
                <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                  Tax Year
                </label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    fontSize: 12.5,
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--bg-border)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {[currentYear, currentYear - 1, currentYear - 2, currentYear - 3].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                  Filing Type
                </label>
                <select
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    fontSize: 12.5,
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--bg-border)',
                    color: 'var(--text-primary)',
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

            <Button
              variant="primary"
              size="md"
              icon={<CreditCard size={15} />}
              onClick={() => onPayClick(selectedYear, selectedType)}
              style={{
                width: '100%',
                justifyContent: 'center',
                background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
                borderColor: 'var(--accent-primary)',
                color: '#ffffff',
                fontWeight: 700,
              }}
            >
              Pay {formatCurrency(TAX_FILING_AMOUNT)} Tax Filing Fee
            </Button>
          </div>
        </div>
      </Card>

      {/* Summary Metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <Card style={{ padding: 18 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Tax Filings Paid
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, marginTop: 6, fontFamily: 'Space Grotesk, sans-serif' }}>
            {paidCount}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            Completed Paystack filing payments
          </div>
        </Card>

        <Card style={{ padding: 18 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Total Tax Filing Fees Paid
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, marginTop: 6, fontFamily: 'Space Grotesk, sans-serif' }}>
            {formatCurrency(totalPaidAmount)}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            Verified via ROVA service ledger
          </div>
        </Card>

        <Card style={{ padding: 18, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Tax Workspace Shortcuts
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 6 }}>
              Prepare your figures in the Tax Hub or import a statement for PIT/CIT filing.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="outline" size="sm" icon={<Landmark size={13} />} onClick={() => navigate('/app/tax')}>
              Tax Hub
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<ArrowUpRight size={13} />}
              onClick={() => navigate('/app/tax/statement-ledger?tab=import')}
            >
              PIT Statement Ledger
            </Button>
          </div>
        </Card>
      </div>

      {/* Tax Filing Payment History Table */}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--bg-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div>
            <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Tax Filing Payment History</h3>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '3px 0 0' }}>
              Every Paystack tax filing payment is logged here and synced with your Billing history.
            </p>
          </div>
          <Button variant="primary" size="sm" icon={<FileText size={13} />} onClick={() => onPayClick(selectedYear, selectedType)}>
            New Tax Filing Payment
          </Button>
        </div>

        {taxPayments.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
            <FileText size={32} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
              No tax filing payments yet
            </div>
            <p style={{ fontSize: 12.5, margin: '6px auto 16px', maxWidth: 420 }}>
              When you pay the {formatCurrency(TAX_FILING_AMOUNT)} fee for CIT, PIT, VAT, PAYE, or WHT filing, your receipt reference and filing status will show here.
            </p>
            <Button variant="primary" size="sm" icon={<CreditCard size={14} />} onClick={() => onPayClick(selectedYear, selectedType)}>
              Pay {formatCurrency(TAX_FILING_AMOUNT)} with Paystack
            </Button>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--bg-border)' }}>
                  <th style={{ padding: '11px 16px', fontWeight: 600, color: 'var(--text-secondary)' }}>Date</th>
                  <th style={{ padding: '11px 16px', fontWeight: 600, color: 'var(--text-secondary)' }}>Filing Service</th>
                  <th style={{ padding: '11px 16px', fontWeight: 600, color: 'var(--text-secondary)' }}>Reference</th>
                  <th style={{ padding: '11px 16px', fontWeight: 600, color: 'var(--text-secondary)' }}>Amount</th>
                  <th style={{ padding: '11px 16px', fontWeight: 600, color: 'var(--text-secondary)' }}>Payment</th>
                  <th style={{ padding: '11px 16px', fontWeight: 600, color: 'var(--text-secondary)' }}>Filing Status</th>
                </tr>
              </thead>
              <tbody>
                {taxPayments.map((sp) => {
                  const ref = sp.payment_reference || sp.id;
                  const isPaid = sp.payment_status !== 'unpaid';
                  const filingVariant =
                    sp.filing_status === 'filed'
                      ? 'success'
                      : sp.filing_status === 'processing'
                      ? 'info'
                      : sp.filing_status === 'rejected'
                      ? 'error'
                      : 'warning';

                  return (
                    <tr key={sp.id} style={{ borderBottom: '1px solid var(--bg-border)' }}>
                      <td style={{ padding: '12px 16px', whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                        {formatDate(sp.payment_date || sp.created_at)}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {sp.tax_year || ''} Tax Filing: {sp.filing_type || sp.service_name}
                        </div>
                        {sp.notes && (
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{sp.notes}</div>
                        )}
                      </td>
                      <td style={{ padding: '12px 16px', fontFamily: 'monospace', fontSize: 12 }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <span>{ref}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyRef(ref)}
                            title="Copy reference"
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0 }}
                          >
                            {copiedRef === ref ? <Check size={12} style={{ color: 'var(--success)' }} /> : <Copy size={12} />}
                          </button>
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {formatCurrency(Number(sp.amount) || TAX_FILING_AMOUNT)}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <Badge variant={isPaid ? 'success' : 'warning'}>
                          {isPaid ? 'Paid' : 'Pending'}
                        </Badge>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <Badge variant={filingVariant} style={{ textTransform: 'capitalize' }}>
                          {sp.filing_status || 'pending'}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
