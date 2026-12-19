import { useMemo, useState } from 'react';
import { Download, Save, ExternalLink, AlertTriangle, PanelRightOpen } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { supabase, type Transaction } from '../../lib/supabase';
import { formatCurrency } from '../../lib/format';
import { exportToCSV } from '../../lib/export';
import { openTaxPortalSideBySide } from '../../lib/taxPortalLauncher';

interface CacAnnualReturnsModalProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  businessName: string;
  transactions: Transaction[];
  onSaved: () => void;
  onOpenPortal?: () => void;
}

type EntityKind = 'bn' | 'rc_small' | 'it';

const ENTITY_META: Record<
  EntityKind,
  {
    label: string;
    numberLabel: string;
    placeholder: string;
    fee: number;
    deadlineLabel: (year: number) => string;
    checklistHint: string;
  }
> = {
  bn: {
    label: 'Business Name (BN)',
    numberLabel: 'BN Number',
    placeholder: 'e.g. BN 3492018',
    fee: 3000,
    deadlineLabel: (yr) => `30 June ${yr}`,
    checklistHint: 'Business Names file by June 30 each year using a simple Turnover & Expenses summary.',
  },
  rc_small: {
    label: 'Small Private Company (RC / Ltd)',
    numberLabel: 'RC Number',
    placeholder: 'e.g. RC 1984210',
    fee: 5000,
    deadlineLabel: (yr) => `Within 42 days of AGM (${yr})`,
    checklistHint: 'Small Companies file a simplified Statement of Financial Position — no external audit required.',
  },
  it: {
    label: 'Incorporated Trustees (IT / NGO / Association)',
    numberLabel: 'IT Number',
    placeholder: 'e.g. CAC/IT/NO 142098',
    fee: 5000,
    deadlineLabel: (yr) => `30 June ${yr}`,
    checklistHint: 'NGOs, churches & associations file Statement of Income & Expenditure + Trustees details between Jan 1 and June 30.',
  },
};

export default function CacAnnualReturnsModal({
  open,
  onClose,
  userId,
  businessName,
  transactions,
  onSaved,
  onOpenPortal,
}: CacAnnualReturnsModalProps) {
  const currentYear = new Date().getFullYear();
  const filingYear = currentYear - 1; // CAC Annual Return typically covers prior financial year

  const storageKey = `rova_cac_meta_${userId}`;
  const initialMeta = (() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as { entityKind?: EntityKind; regNumber?: string; regDate?: string }) : {};
    } catch {
      return {};
    }
  })();

  const [entityKind, setEntityKind] = useState<EntityKind>(initialMeta.entityKind || 'bn');
  const [regNumber, setRegNumber] = useState(initialMeta.regNumber || '');
  const [regDate, setRegDate] = useState(initialMeta.regDate || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const financialSummary = useMemo(() => {
    const yearTxs = transactions.filter((t) => new Date(t.date).getFullYear() === filingYear);
    const activeTxs = yearTxs.length > 0 ? yearTxs : transactions.filter((t) => new Date(t.date).getFullYear() === currentYear);
    const periodUsed = yearTxs.length > 0 ? filingYear : currentYear;

    const turnover = activeTxs
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const expenses = activeTxs
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const netProfit = turnover - expenses;

    return { periodUsed, turnover, expenses, netProfit };
  }, [transactions, filingYear, currentYear]);

  const entityConfig = ENTITY_META[entityKind];
  const estimatedCacFee = entityConfig.fee;
  const dueDate = `${currentYear}-06-30`;

  function persistMeta(nextKind: EntityKind, nextReg: string, nextDate: string) {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ entityKind: nextKind, regNumber: nextReg, regDate: nextDate })
      );
    } catch {
      // ignore storage errors
    }
  }

  function handleExportSummary() {
    persistMeta(entityKind, regNumber, regDate);
    exportToCSV(
      [
        {
          Business_Name: businessName || 'Your Business',
          Entity_Type: entityConfig.label,
          CAC_Number: regNumber || `Enter ${entityConfig.numberLabel}`,
          Registration_Date: regDate || '',
          Financial_Year: financialSummary.periodUsed,
          Annual_Turnover_NGN: Math.round(financialSummary.turnover),
          Total_Expenses_NGN: Math.round(financialSummary.expenses),
          Net_Profit_Position_NGN: Math.round(financialSummary.netProfit),
          Estimated_CAC_Filing_Fee_NGN: estimatedCacFee,
          Statutory_Deadline: entityConfig.deadlineLabel(currentYear),
          Portal: 'post.cac.gov.ng',
        },
      ],
      `ROVA_CAC_Annual_Return_${financialSummary.periodUsed}.csv`
    );
  }

  async function handleSaveRecord() {
    persistMeta(entityKind, regNumber, regDate);
    setSaving(true);
    setError(null);
    const { error: dbErr } = await supabase.from('tax_records').insert({
      user_id: userId,
      period_start: `${financialSummary.periodUsed}-01-01`,
      period_end: `${financialSummary.periodUsed}-12-31`,
      tax_type: 'other',
      gross_income: Math.round(financialSummary.turnover),
      deductions: Math.round(financialSummary.expenses),
      taxable_income: Math.max(0, Math.round(financialSummary.netProfit)),
      calculated_tax: estimatedCacFee,
      paid_tax: 0,
      status: 'pending',
      due_date: dueDate,
      notes: `[CAC_ANNUAL_RETURN] ${entityConfig.label} ${regNumber ? `(${regNumber})` : ''} · FY ${financialSummary.periodUsed}`,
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
    <Modal open={open} onClose={onClose} title="CAC Annual Returns Tracker & Prep Pack" size="lg">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ padding: '12px 14px', borderRadius: 12, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', fontSize: 12.5, color: 'var(--text-secondary)', display: 'flex', gap: 10, alignItems: 'flex-start', lineHeight: 1.5 }}>
          <AlertTriangle size={16} color="#f59e0b" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong style={{ color: 'var(--text-primary)' }}>Keep Your CAC Status “ACTIVE”:</strong>{' '}
            Missing yearly CAC Annual Returns marks your entity <em>Inactive</em> (blocking bank accounts, loans, and contracts) and attracts daily late-filing penalties. Business Names &amp; Incorporated Trustees file by <strong>June 30</strong>; Companies within <strong>42 days of AGM</strong>.
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>
              CAC Registration Type
            </label>
            <select
              value={entityKind}
              onChange={(e) => {
                const next = e.target.value as EntityKind;
                setEntityKind(next);
                persistMeta(next, regNumber, regDate);
              }}
              style={inputStyle}
            >
              <option value="bn">Business Name (BN)</option>
              <option value="rc_small">Small Private Company (RC / Ltd)</option>
              <option value="it">Incorporated Trustees (IT / NGO)</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>
              {entityConfig.numberLabel}
            </label>
            <input
              type="text"
              placeholder={entityConfig.placeholder}
              value={regNumber}
              onChange={(e) => setRegNumber(e.target.value)}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>
              Registration Date
            </label>
            <input
              type="date"
              value={regDate}
              onChange={(e) => setRegDate(e.target.value)}
              style={inputStyle}
            />
          </div>
        </div>

        {/* Auto-pulled Financial Summary for CAC Portal */}
        <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 10 }}>
            Auto-Prepared CAC Financial Summary (FY {financialSummary.periodUsed})
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Annual Turnover</div>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)' }}>{formatCurrency(financialSummary.turnover)}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Total Expenses</div>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)' }}>{formatCurrency(financialSummary.expenses)}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Net Profit Position</div>
              <div style={{ fontSize: 16, fontWeight: 800, color: financialSummary.netProfit >= 0 ? '#10b981' : '#ef4444' }}>
                {formatCurrency(financialSummary.netProfit)}
              </div>
            </div>
          </div>
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--bg-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, fontSize: 12 }}>
            <span style={{ color: 'var(--text-muted)' }}>
              Estimated statutory CAC filing fee (on-time): <strong style={{ color: 'var(--text-primary)' }}>{formatCurrency(estimatedCacFee)}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                if (onOpenPortal) {
                  onOpenPortal();
                } else {
                  openTaxPortalSideBySide('https://post.cac.gov.ng');
                }
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 12px',
                borderRadius: 9,
                background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
                color: '#ffffff',
                border: 'none',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <PanelRightOpen size={13} />
              Open CAC Portal Side-by-Side
              <ExternalLink size={12} />
            </button>
          </div>
        </div>

        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          <strong style={{ color: 'var(--text-primary)' }}>Quick Filing Checklist:</strong>
          <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
            <li>Log in to <strong>post.cac.gov.ng</strong> → select <strong>Annual Returns</strong> → enter your {entityConfig.numberLabel}.</li>
            <li>Copy the Income/Turnover &amp; Net Position figures above ({entityConfig.checklistHint})</li>
            <li>Pay the statutory Remita fee and download your CAC Annual Return acknowledgement.</li>
          </ul>
        </div>

        {error && <div style={{ fontSize: 12.5, color: 'var(--error)' }}>{error}</div>}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="secondary" size="sm" icon={<Download size={13} />} onClick={handleExportSummary}>
            Export CAC Summary CSV
          </Button>
          <Button variant="primary" size="sm" icon={<Save size={13} />} loading={saving} onClick={handleSaveRecord}>
            Track in Tax Records
          </Button>
        </div>
      </div>
    </Modal>
  );
}
