import { useMemo, useState } from 'react';
import { Download, Save, ExternalLink, PanelRightOpen } from 'lucide-react';
import { openTaxPortalSideBySide } from '../../lib/taxPortalLauncher';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { supabase, type Transaction } from '../../lib/supabase';
import { formatCurrency } from '../../lib/format';
import { exportToCSV } from '../../lib/export';

interface StampDutyModalProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  transactions: Transaction[];
  onSaved: () => void;
  onOpenPortal?: () => void;
}

type InstrumentType =
  | 'emtl'
  | 'tenancy_short'
  | 'tenancy_long'
  | 'service_contract'
  | 'share_capital'
  | 'deed_assignment'
  | 'loan_mortgage';

const INSTRUMENTS: Array<{
  id: InstrumentType;
  label: string;
  rateLabel: string;
  calc: (value: number, emtlCount: number) => number;
  note: string;
}> = [
  {
    id: 'emtl',
    label: 'Electronic Money Transfer Levy (EMTL)',
    rateLabel: '₦50 flat per transfer ≥ ₦10,000',
    calc: (_v, count) => count * 50,
    note: 'Automatically deducted by banks on qualifying electronic transfers of ₦10,000 and above.',
  },
  {
    id: 'tenancy_short',
    label: 'Tenancy / Lease Agreement (1–7 years)',
    rateLabel: '0.78% of annual rent',
    calc: (v) => v * 0.0078,
    note: 'Payable on commercial or residential lease agreements under 7 years (FIRS Stamp Duties Act).',
  },
  {
    id: 'tenancy_long',
    label: 'Long Lease Agreement (7–21 years)',
    rateLabel: '3.0% of total lease value',
    calc: (v) => v * 0.03,
    note: 'Applicable to commercial leases between 7 and 21 years.',
  },
  {
    id: 'service_contract',
    label: 'Commercial / Service Contract (Ad-Valorem)',
    rateLabel: '1.0% of contract value',
    calc: (v) => v * 0.01,
    note: 'Standard ad-valorem stamp duty rate on formal service/supply contracts.',
  },
  {
    id: 'share_capital',
    label: 'Company Share Capital / Increase (CAC)',
    rateLabel: '0.75% of nominal share capital',
    calc: (v) => v * 0.0075,
    note: 'Paid on incorporation or increase of authorized share capital with CAC/FIRS.',
  },
  {
    id: 'deed_assignment',
    label: 'Deed of Assignment / Property Sale',
    rateLabel: '1.5% of consideration',
    calc: (v) => v * 0.015,
    note: 'Applies to conveyance/assignment of real property.',
  },
  {
    id: 'loan_mortgage',
    label: 'Loan Agreement / Legal Mortgage',
    rateLabel: '0.375% of facility amount',
    calc: (v) => v * 0.00375,
    note: 'Standard rate on secured loan agreements and mortgages.',
  },
];

export default function StampDutyModal({ open, onClose, userId, transactions, onSaved, onOpenPortal }: StampDutyModalProps) {
  const [instrument, setInstrument] = useState<InstrumentType>('tenancy_short');
  const [instrumentValue, setInstrumentValue] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentYear = new Date().getFullYear();
  const emtlStats = useMemo(() => {
    const qualifying = transactions.filter((t) => {
      const yr = new Date(t.date).getFullYear();
      return yr === currentYear && Math.abs(Number(t.amount) || 0) >= 10000;
    });
    return { count: qualifying.length, levy: qualifying.length * 50 };
  }, [transactions, currentYear]);

  const selected = INSTRUMENTS.find((i) => i.id === instrument) || INSTRUMENTS[0];
  const numericVal = Math.max(0, Number(instrumentValue) || 0);
  const calculatedDuty = Math.round(selected.calc(numericVal, emtlStats.count) * 100) / 100;

  function handleExportCSV() {
    exportToCSV(
      [
        {
          Instrument: selected.label,
          Description: description || selected.label,
          Rate: selected.rateLabel,
          Base_Value_NGN: instrument === 'emtl' ? emtlStats.count : numericVal,
          Estimated_Stamp_Duty_NGN: calculatedDuty,
          Tax_Year: currentYear,
          Portal: 'stampduty.gov.ng',
        },
      ],
      `ROVA_Stamp_Duty_${instrument}_${currentYear}.csv`
    );
  }

  async function handleSaveRecord() {
    if (calculatedDuty <= 0) {
      setError('Enter a valid instrument value (or have qualifying transfers) before saving.');
      return;
    }
    setSaving(true);
    setError(null);
    const today = new Date().toISOString().split('T')[0];
    const { error: dbErr } = await supabase.from('tax_records').insert({
      user_id: userId,
      period_start: `${currentYear}-01-01`,
      period_end: today,
      tax_type: 'other',
      gross_income: instrument === 'emtl' ? emtlStats.count * 10000 : numericVal,
      deductions: 0,
      taxable_income: instrument === 'emtl' ? emtlStats.count * 10000 : numericVal,
      calculated_tax: calculatedDuty,
      paid_tax: instrument === 'emtl' ? calculatedDuty : 0,
      status: instrument === 'emtl' ? 'paid' : 'pending',
      due_date: today,
      notes: `[STAMP_DUTY] ${selected.label}${description ? ` — ${description}` : ''} (${selected.rateLabel})`,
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
    <Modal open={open} onClose={onClose} title="Stamp Duties Calculator & Tracker" size="lg">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ padding: '12px 14px', borderRadius: 12, background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.22)', fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          <strong style={{ color: 'var(--text-primary)' }}>Nigeria Stamp Duties Act (FIRS / NRS):</strong>{' '}
          Calculate stamp duty on tenancy agreements, contracts, share capital, or review your estimated ₦50 EMTL across {currentYear} bank transfers.
        </div>

        <div>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>
            Document / Instrument Type
          </label>
          <select value={instrument} onChange={(e) => setInstrument(e.target.value as InstrumentType)} style={inputStyle}>
            {INSTRUMENTS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label} ({item.rateLabel})
              </option>
            ))}
          </select>
          <p style={{ fontSize: 11.5, color: 'var(--text-muted)', margin: '5px 0 0' }}>{selected.note}</p>
        </div>

        {instrument === 'emtl' ? (
          <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Qualifying {currentYear} ROVA Transactions (≥ ₦10,000)</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>
              {emtlStats.count} transactions × ₦50 = {formatCurrency(emtlStats.levy)}
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>
                Agreement / Consideration Value (₦)
              </label>
              <input
                type="number"
                min="0"
                placeholder="e.g. 2500000"
                value={instrumentValue}
                onChange={(e) => setInstrumentValue(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>
                Reference / Counterparty (optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Lekki Office Lease 2026"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>
        )}

        <div style={{ padding: 16, borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div style={{ fontSize: 11, textTransform: 'uppercase', fontWeight: 700, color: 'var(--text-muted)' }}>
              Estimated Stamp Duty Payable
            </div>
            <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--accent-light)', marginTop: 2 }}>
              {formatCurrency(calculatedDuty)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (onOpenPortal) {
                onOpenPortal();
              } else {
                openTaxPortalSideBySide('https://www.stampduty.gov.ng');
              }
            }}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px',
              borderRadius: 10, border: 'none',
              background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
              color: '#ffffff', fontSize: 12, fontWeight: 700, cursor: 'pointer',
            }}
          >
            <PanelRightOpen size={13} />
            Open stampduty.gov.ng &amp; Step-by-Step Guide
            <ExternalLink size={12} />
          </button>
        </div>

        {error && <div style={{ fontSize: 12.5, color: 'var(--error)' }}>{error}</div>}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="secondary" size="sm" icon={<Download size={13} />} onClick={handleExportCSV}>
            Export CSV
          </Button>
          <Button variant="primary" size="sm" icon={<Save size={13} />} loading={saving} onClick={handleSaveRecord}>
            Save to Tax Records
          </Button>
        </div>
      </div>
    </Modal>
  );
}
