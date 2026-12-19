import { useMemo, useState } from 'react';
import { Download, Save, CheckCircle2, AlertTriangle, ExternalLink } from 'lucide-react';
import { openTaxPortalSideBySide } from '../../lib/taxPortalLauncher';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { supabase, type Transaction } from '../../lib/supabase';
import { formatCurrency } from '../../lib/format';
import { exportToCSV } from '../../lib/export';
import { NIGERIAN_STATES } from '../../lib/rovaPayrollWorkbook';

interface PresumptiveTaxModalProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  transactions: Transaction[];
  onSaved: () => void;
  onOpenPortal?: (stateName: string) => void;
}

const SECTORS = [
  { id: 'retail', label: 'Retail Shop / General Trading', suggestedRate: 0.01 },
  { id: 'food', label: 'Food Vendor / Restaurant / Catering', suggestedRate: 0.01 },
  { id: 'artisan', label: 'Artisan / Tailoring / Salon / Repairs', suggestedRate: 0.008 },
  { id: 'transport', label: 'Logistics / Dispatch / Transport', suggestedRate: 0.01 },
  { id: 'services', label: 'Freelance / Micro-Services', suggestedRate: 0.015 },
];

export default function PresumptiveTaxModal({ open, onClose, userId, transactions, onSaved, onOpenPortal }: PresumptiveTaxModalProps) {
  const currentYear = new Date().getFullYear();

  const autoAnnualRevenue = useMemo(() => {
    return transactions
      .filter((t) => t.type === 'income' && new Date(t.date).getFullYear() === currentYear)
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  }, [transactions, currentYear]);

  const [state, setState] = useState('Lagos');
  const [sectorId, setSectorId] = useState('retail');
  const [turnoverInput, setTurnoverInput] = useState(() => (autoAnnualRevenue > 0 ? String(Math.round(autoAnnualRevenue)) : ''));
  const [customFlatLevy, setCustomFlatLevy] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sector = SECTORS.find((s) => s.id === sectorId) || SECTORS[0];
  const turnover = Math.max(0, Number(turnoverInput) || 0);
  const isEligible = turnover <= 25_000_000;

  // Under NTA 2025, micro/informal businesses with low turnover qualify for simplified presumptive assessment
  // (or ₦0 PIT if annual net income is ≤ ₦800,000). Users can also override with their exact State IRS flat assessment.
  const estimatedLevy = useMemo(() => {
    if (customFlatLevy !== '' && Number(customFlatLevy) >= 0) return Number(customFlatLevy);
    if (turnover <= 800_000) return 0;
    return Math.round(turnover * sector.suggestedRate);
  }, [customFlatLevy, turnover, sector.suggestedRate]);

  function handleExportCSV() {
    exportToCSV(
      [
        {
          Tax_Year: currentYear,
          State_IRS: state,
          Business_Category: sector.label,
          Annual_Turnover_NGN: turnover,
          Micro_SME_Eligible: isEligible ? 'Yes (≤ ₦25M)' : 'No — Use Full PIT/CIT',
          Estimated_Presumptive_Tax_NGN: estimatedLevy,
        },
      ],
      `ROVA_Presumptive_Tax_${state}_${currentYear}.csv`
    );
  }

  async function handleSaveRecord() {
    setSaving(true);
    setError(null);
    const { error: dbErr } = await supabase.from('tax_records').insert({
      user_id: userId,
      period_start: `${currentYear}-01-01`,
      period_end: `${currentYear}-12-31`,
      tax_type: 'PIT',
      gross_income: turnover,
      deductions: 0,
      taxable_income: turnover,
      calculated_tax: estimatedLevy,
      paid_tax: 0,
      status: 'pending',
      due_date: `${currentYear + 1}-03-31`,
      notes: `[PRESUMPTIVE_TAX] ${state} State IRS · ${sector.label}`,
    });
    setSaving(false);
    if (dbErr) {
      setError(dbErr.message);
      return;
    }
    onSaved();
    onClose();
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '9px 12px',
    borderRadius: 10,
    border: '1px solid var(--bg-border)',
    background: 'var(--bg-surface)',
    color: 'var(--text-primary)',
    fontSize: 13,
    boxSizing: 'border-box',
  };

  return (
    <Modal open={open} onClose={onClose} title="Presumptive Tax Estimator (Micro & Informal SMEs)" size="lg">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ padding: '12px 14px', borderRadius: 12, background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.25)', fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          <strong style={{ color: 'var(--text-primary)' }}>Simplified Informal-Sector Assessment:</strong>{' '}
          Designed for micro-businesses &amp; sole traders without full audited accounts. If your State IRS issues a fixed informal-sector assessment notice, you can enter that exact figure below.
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>
              State of Operation
            </label>
            <select value={state} onChange={(e) => setState(e.target.value)} style={inputStyle}>
              {NIGERIAN_STATES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>
              Micro-Business Category
            </label>
            <select value={sectorId} onChange={(e) => setSectorId(e.target.value)} style={inputStyle}>
              {SECTORS.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>
              Estimated Annual Turnover (₦)
            </label>
            <input
              type="number"
              min="0"
              placeholder="e.g. 4500000"
              value={turnoverInput}
              onChange={(e) => setTurnoverInput(e.target.value)}
              style={inputStyle}
            />
            {autoAnnualRevenue > 0 && (
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Auto-detected {currentYear} ROVA income: {formatCurrency(autoAnnualRevenue)}
              </span>
            )}
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>
              State IRS Fixed Assessment Override (₦, optional)
            </label>
            <input
              type="number"
              min="0"
              placeholder="Leave blank for auto-estimate"
              value={customFlatLevy}
              onChange={(e) => setCustomFlatLevy(e.target.value)}
              style={inputStyle}
            />
          </div>
        </div>

        <div
          style={{
            padding: 14,
            borderRadius: 12,
            background: isEligible ? 'rgba(16,185,129,0.09)' : 'rgba(245,158,11,0.12)',
            border: `1px solid ${isEligible ? 'rgba(16,185,129,0.3)' : 'rgba(245,158,11,0.35)'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {isEligible ? <CheckCircle2 size={18} color="#10b981" /> : <AlertTriangle size={18} color="#f59e0b" />}
            <div style={{ fontSize: 12.5 }}>
              <strong style={{ color: 'var(--text-primary)' }}>
                {isEligible ? 'Eligible for Presumptive / Micro-Business Regime' : 'Above ₦25M — Use Full PIT or CIT Filing'}
              </strong>
              <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>
                {turnover <= 800_000
                  ? 'Annual turnover ≤ ₦800,000 is exempt under NTA 2025 (₦0 tax).'
                  : `Estimated annual presumptive assessment (${state} State IRS).`}
              </div>
            </div>
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)' }}>
            {formatCurrency(estimatedLevy)}
          </div>
        </div>

        {error && <div style={{ fontSize: 12.5, color: 'var(--error)' }}>{error}</div>}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Button
            variant="secondary"
            size="sm"
            icon={<ExternalLink size={13} />}
            onClick={() => {
              if (onOpenPortal) {
                onOpenPortal(state);
              } else {
                openTaxPortalSideBySide('https://etax.lirs.net');
              }
            }}
          >
            Open {state} IRS &amp; Step-by-Step Guide
          </Button>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="secondary" size="sm" icon={<Download size={13} />} onClick={handleExportCSV}>
              Export CSV
            </Button>
            <Button variant="primary" size="sm" icon={<Save size={13} />} loading={saving} onClick={handleSaveRecord}>
              Save to Tax Records
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
