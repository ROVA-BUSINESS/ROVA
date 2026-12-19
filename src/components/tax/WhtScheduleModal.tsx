import { useEffect, useMemo, useState } from 'react';
import { Download, Plus, Trash2, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../lib/format';
import { openTaxPortalSideBySide } from '../../lib/taxPortalLauncher';
import { exportToCSV } from '../../lib/export';
import Modal from '../ui/Modal';
import Button from '../ui/Button';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
  onOpenPortal?: () => void;
}

interface WhtRow {
  id: string;
  beneficiaryName: string;
  beneficiaryTin: string;
  recipientType: 'Corporate (FIRS)' | 'Individual (State IRS)';
  transactionType: string;
  grossAmount: string;
  whtRate: string;
  paymentDate: string;
}

const WHT_PRESET_RATES = [
  { label: 'Supply of Goods / General Contracts (2%)', rate: '2' },
  { label: 'Professional / Consultancy / Technical Services (5%)', rate: '5' },
  { label: 'Construction / Building (2%)', rate: '2' },
  { label: 'Rent / Hire of Equipment (10%)', rate: '10' },
  { label: 'Dividends / Interest / Royalties (10%)', rate: '10' },
  { label: 'Commission / Agency Fees (5%)', rate: '5' },
  { label: 'Directors Fees (10%)', rate: '10' },
];

function getDefaultMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function getNextMonth21st(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return new Date().toISOString().split('T')[0];
  const next = new Date(y, m, 21);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-21`;
}

export default function WhtScheduleModal({ open, onClose, onSaved, onOpenPortal }: Props) {
  const { user, profile, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;

  const [month, setMonth] = useState(getDefaultMonth);
  const [rows, setRows] = useState<WhtRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (!open || !effectiveUserId || !month) return;
    let cancelled = false;
    async function loadMonthPayments() {
      setLoading(true);
      setSavedNotice('');
      const [y, m] = month.split('-').map(Number);
      const startDate = `${month}-01`;
      const endDay = new Date(y, m, 0).getDate();
      const endDate = `${month}-${String(endDay).padStart(2, '0')}`;

      const [billsRes, contractorRes] = await Promise.all([
        supabase
          .from('bills')
          .select('id, vendor, description, amount, bill_date')
          .eq('user_id', effectiveUserId)
          .gte('bill_date', startDate)
          .lte('bill_date', endDate),
        supabase
          .from('contractor_payments')
          .select('id, amount, payment_date, notes, agreement:service_agreements(title, worker:external_workers(name))')
          .eq('user_id', effectiveUserId)
          .gte('payment_date', startDate)
          .lte('payment_date', endDate),
      ]);

      if (!cancelled) {
        const prefilled: WhtRow[] = [];
        for (const b of billsRes.data || []) {
          prefilled.push({
            id: `bill-${b.id}`,
            beneficiaryName: b.vendor || 'Vendor',
            beneficiaryTin: '',
            recipientType: 'Corporate (FIRS)',
            transactionType: 'Supply of Goods / General Contracts (2%)',
            grossAmount: String(b.amount || 0),
            whtRate: '2',
            paymentDate: b.bill_date || startDate,
          });
        }
        for (const cp of (contractorRes.data || []) as any[]) {
          const workerName = cp.agreement?.worker?.name || cp.agreement?.title || 'Contractor';
          prefilled.push({
            id: `cp-${cp.id}`,
            beneficiaryName: workerName,
            beneficiaryTin: '',
            recipientType: 'Individual (State IRS)',
            transactionType: 'Professional / Consultancy / Technical Services (5%)',
            grossAmount: String(cp.amount || 0),
            whtRate: '5',
            paymentDate: cp.payment_date || startDate,
          });
        }
        setRows(prefilled);
        setLoading(false);
      }
    }
    void loadMonthPayments();
    return () => {
      cancelled = true;
    };
  }, [open, effectiveUserId, month]);

  const totals = useMemo(() => {
    let grossTotal = 0;
    let whtTotal = 0;
    for (const r of rows) {
      const g = Number(r.grossAmount) || 0;
      const rate = Number(r.whtRate) || 0;
      grossTotal += g;
      whtTotal += g * (rate / 100);
    }
    return { grossTotal, whtTotal };
  }, [rows]);

  function addRow() {
    setRows((prev) => [
      ...prev,
      {
        id: `wht-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        beneficiaryName: '',
        beneficiaryTin: '',
        recipientType: 'Corporate (FIRS)',
        transactionType: WHT_PRESET_RATES[1].label,
        grossAmount: '',
        whtRate: '5',
        paymentDate: `${month}-01`,
      },
    ]);
  }

  function updateRow(id: string, patch: Partial<WhtRow>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function removeRow(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  function handleExportCsv() {
    const valid = rows.filter((r) => r.beneficiaryName.trim() && Number(r.grossAmount) > 0);
    const data = valid.map((r) => {
      const gross = Number(r.grossAmount) || 0;
      const rate = Number(r.whtRate) || 0;
      const wht = gross * (rate / 100);
      return {
        Period: month,
        Withholding_Agent: profile?.business_name || profile?.full_name || 'Business',
        Payment_Date: r.paymentDate,
        Beneficiary_Name: r.beneficiaryName,
        Beneficiary_TIN: r.beneficiaryTin || 'PENDING',
        Tax_Authority: r.recipientType,
        Transaction_Type: r.transactionType,
        Gross_Amount_NGN: gross.toFixed(2),
        WHT_Rate_Pct: rate,
        WHT_Amount_NGN: wht.toFixed(2),
      };
    });
    exportToCSV(data, `rova-wht-schedule-${month}`);
  }

  async function handleSaveTaxRecord() {
    if (!effectiveUserId) return;
    setSaving(true);
    try {
      const dueDate = getNextMonth21st(month);
      const [y, m] = month.split('-').map(Number);
      const periodStart = `${month}-01`;
      const periodEnd = `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
      const { error } = await supabase.from('tax_records').insert({
        user_id: effectiveUserId,
        tax_type: 'WHT',
        period_start: periodStart,
        period_end: periodEnd,
        gross_income: Math.round(totals.grossTotal * 100) / 100,
        deductions: 0,
        taxable_income: Math.round(totals.grossTotal * 100) / 100,
        calculated_tax: Math.round(totals.whtTotal * 100) / 100,
        paid_tax: 0,
        status: 'pending',
        due_date: dueDate,
        notes: `Monthly WHT Schedule (${month}) — ${rows.length} vendor/contractor payment(s), Total WHT: ₦${totals.whtTotal.toLocaleString()}`,
      });
      if (error) throw error;
      setSavedNotice(`Saved Monthly WHT Schedule for ${month} (due ${dueDate}) to Tax Records.`);
      onSaved?.();
    } catch (err: any) {
      alert(err?.message || 'Failed to save WHT tax record.');
    } finally {
      setSaving(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '6px 8px',
    borderRadius: 7,
    background: 'var(--bg-elevated)',
    border: '1px solid var(--bg-border)',
    color: 'var(--text-primary)',
    fontSize: 12,
    outline: 'none',
    boxSizing: 'border-box',
  };

  return (
    <Modal open={open} onClose={onClose} title="Monthly Withholding Tax (WHT) Schedule" size="lg">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>
              Remittance Month
            </label>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} style={{ ...inputStyle, width: 170 }} />
          </div>
          <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Total Gross Payments</div>
              <strong style={{ fontSize: 16 }}>{formatCurrency(totals.grossTotal)}</strong>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--accent-light)', fontWeight: 700 }}>Total WHT Remittable</div>
              <strong style={{ fontSize: 16, color: 'var(--accent-light)' }}>{formatCurrency(totals.whtTotal)}</strong>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Due Date</div>
              <strong style={{ fontSize: 13 }}>{getNextMonth21st(month)}</strong>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Auto-pulled from Vendor Bills &amp; Contractor Payments (2024 WHT Regs / NTA 2025 rates). Remove non-WHT items or add entries below.
          </div>
          <Button variant="secondary" size="sm" icon={<Plus size={12} />} onClick={addRow}>
            Add WHT Row
          </Button>
        </div>

        {loading ? (
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: 12 }}>Loading vendor bills &amp; contractor payments…</div>
        ) : rows.length === 0 ? (
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: 14, borderRadius: 10, background: 'var(--bg-elevated)', textAlign: 'center' }}>
            No vendor bills or contractor payments found for {month}. Click <strong>Add WHT Row</strong> to enter any payment subject to WHT.
          </div>
        ) : (
          <div style={{ maxHeight: 280, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {rows.map((r) => {
              const whtAmt = (Number(r.grossAmount) || 0) * ((Number(r.whtRate) || 0) / 100);
              return (
                <div
                  key={r.id}
                  style={{
                    padding: 10,
                    borderRadius: 10,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--bg-border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1.1fr auto', gap: 6, alignItems: 'center' }}>
                    <input
                      value={r.beneficiaryName}
                      onChange={(e) => updateRow(r.id, { beneficiaryName: e.target.value })}
                      placeholder="Vendor / Beneficiary name"
                      style={inputStyle}
                    />
                    <input
                      value={r.beneficiaryTin}
                      onChange={(e) => updateRow(r.id, { beneficiaryTin: e.target.value })}
                      placeholder="TIN (optional)"
                      style={inputStyle}
                    />
                    <select
                      value={r.recipientType}
                      onChange={(e) => updateRow(r.id, { recipientType: e.target.value as any })}
                      style={inputStyle}
                    >
                      <option value="Corporate (FIRS)">Corporate (FIRS)</option>
                      <option value="Individual (State IRS)">Individual (State IRS)</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeRow(r.id)}
                      style={{ background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer', padding: 4 }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 110px 72px 110px', gap: 6, alignItems: 'center' }}>
                    <select
                      value={r.transactionType}
                      onChange={(e) => {
                        const preset = WHT_PRESET_RATES.find((p) => p.label === e.target.value);
                        updateRow(r.id, {
                          transactionType: e.target.value,
                          ...(preset ? { whtRate: preset.rate } : {}),
                        });
                      }}
                      style={inputStyle}
                    >
                      {WHT_PRESET_RATES.map((p) => (
                        <option key={p.label} value={p.label}>{p.label}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0"
                      value={r.grossAmount}
                      onChange={(e) => updateRow(r.id, { grossAmount: e.target.value })}
                      placeholder="Gross (₦)"
                      style={inputStyle}
                    />
                    <input
                      type="number"
                      min="0"
                      max="25"
                      step="0.5"
                      value={r.whtRate}
                      onChange={(e) => updateRow(r.id, { whtRate: e.target.value })}
                      placeholder="%"
                      style={inputStyle}
                    />
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-light)', textAlign: 'right' }}>
                      WHT: {formatCurrency(whtAmt)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {savedNotice && (
          <div style={{ padding: '10px 12px', borderRadius: 9, background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.35)', color: '#10b981', fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={15} />
            <span>{savedNotice}</span>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingTop: 10, borderTop: '1px solid var(--bg-border)' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="secondary" icon={<Download size={14} />} onClick={handleExportCsv} disabled={rows.length === 0}>
              Export WHT Schedule (CSV)
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                if (onOpenPortal) {
                  onOpenPortal();
                } else {
                  openTaxPortalSideBySide('https://taxpromax.firs.gov.ng');
                }
              }}
            >
              Open TaxPro-Max &amp; Step-by-Step Guide ↗
            </Button>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button variant="secondary" onClick={onClose}>Close</Button>
            <Button variant="primary" icon={<FileSpreadsheet size={14} />} loading={saving} disabled={totals.whtTotal <= 0} onClick={() => void handleSaveTaxRecord()}>
              Save WHT to Tax Records
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
