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

interface InputVatLine {
  id: string;
  vendor: string;
  description: string;
  invoiceRef: string;
  amountExclVat: string;
  vatAmount: string;
}

function getDefaultMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function getNextMonth21st(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return new Date().toISOString().split('T')[0];
  const next = new Date(y, m, 21); // month is 0-indexed, so m = next month
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-21`;
}

export default function MonthlyVatReturnModal({ open, onClose, onSaved, onOpenPortal }: Props) {
  const { user, profile, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;

  const [month, setMonth] = useState(getDefaultMonth);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [invoices, setInvoices] = useState<any[]>([]);
  const [creditNotes, setCreditNotes] = useState<any[]>([]);
  const [inputVatLines, setInputVatLines] = useState<InputVatLine[]>([]);

  useEffect(() => {
    if (!open || !effectiveUserId || !month) return;
    let cancelled = false;
    async function fetchMonthData() {
      setLoading(true);
      setSavedNotice('');
      const [y, m] = month.split('-').map(Number);
      const startDate = `${month}-01`;
      const endDay = new Date(y, m, 0).getDate();
      const endDate = `${month}-${String(endDay).padStart(2, '0')}`;

      const [invRes, cnRes] = await Promise.all([
        supabase
          .from('invoices')
          .select('id, invoice_number, client_name, issue_date, subtotal, tax_rate, tax_amount, total, status')
          .eq('user_id', effectiveUserId)
          .gte('issue_date', startDate)
          .lte('issue_date', endDate)
          .not('status', 'in', '("draft","cancelled")')
          .order('issue_date', { ascending: true }),
        supabase
          .from('credit_notes')
          .select('id, credit_note_number, customer_name, issue_date, subtotal, tax_amount, total, status')
          .eq('user_id', effectiveUserId)
          .gte('issue_date', startDate)
          .lte('issue_date', endDate)
          .neq('status', 'void')
          .order('issue_date', { ascending: true }),
      ]);

      if (!cancelled) {
        setInvoices(invRes.data || []);
        setCreditNotes(cnRes.data || []);
        setLoading(false);
      }
    }
    void fetchMonthData();
    return () => {
      cancelled = true;
    };
  }, [open, effectiveUserId, month]);

  const totals = useMemo(() => {
    const grossSales = invoices.reduce((s, i) => s + (Number(i.subtotal) || 0), 0);
    const outputVatGross = invoices.reduce((s, i) => s + (Number(i.tax_amount) || 0), 0);
    const creditNoteVat = creditNotes.reduce((s, c) => s + (Number(c.tax_amount) || 0), 0);
    const netOutputVat = Math.max(0, outputVatGross - creditNoteVat);
    const totalInputVat = inputVatLines.reduce((s, l) => s + (Number(l.vatAmount) || 0), 0);
    const netPayable = netOutputVat - totalInputVat;
    return {
      grossSales,
      outputVatGross,
      creditNoteVat,
      netOutputVat,
      totalInputVat,
      netPayable,
    };
  }, [invoices, creditNotes, inputVatLines]);

  function addInputLine() {
    setInputVatLines((prev) => [
      ...prev,
      {
        id: `in-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        vendor: '',
        description: '',
        invoiceRef: '',
        amountExclVat: '',
        vatAmount: '',
      },
    ]);
  }

  function updateInputLine(id: string, patch: Partial<InputVatLine>) {
    setInputVatLines((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        const next = { ...l, ...patch };
        if (patch.amountExclVat !== undefined && patch.vatAmount === undefined) {
          const base = Number(patch.amountExclVat) || 0;
          next.vatAmount = base > 0 ? (base * 0.075).toFixed(2) : '';
        }
        return next;
      })
    );
  }

  function removeInputLine(id: string) {
    setInputVatLines((prev) => prev.filter((l) => l.id !== id));
  }

  function handleExportCsv() {
    const rows: Record<string, any>[] = [
      {
        Section: 'SUMMARY',
        Period: month,
        Taxpayer: profile?.business_name || profile?.full_name || 'Business',
        Reference: `VAT-${month}`,
        Counterparty: 'Monthly VAT Return (7.5% — FIRS/NRS)',
        Base_Amount_NGN: totals.grossSales.toFixed(2),
        VAT_Amount_NGN: totals.netPayable.toFixed(2),
        Notes: `Output VAT: ${totals.netOutputVat.toFixed(2)} | Input VAT: ${totals.totalInputVat.toFixed(2)} | Due: ${getNextMonth21st(month)}`,
      },
      ...invoices.map((i) => ({
        Section: 'OUTPUT_VAT_INVOICE',
        Period: i.issue_date,
        Taxpayer: profile?.business_name || '',
        Reference: i.invoice_number,
        Counterparty: i.client_name,
        Base_Amount_NGN: Number(i.subtotal || 0).toFixed(2),
        VAT_Amount_NGN: Number(i.tax_amount || 0).toFixed(2),
        Notes: `Rate ${i.tax_rate || 0}%`,
      })),
      ...creditNotes.map((c) => ({
        Section: 'OUTPUT_VAT_CREDIT_NOTE',
        Period: c.issue_date,
        Taxpayer: profile?.business_name || '',
        Reference: c.credit_note_number,
        Counterparty: c.customer_name,
        Base_Amount_NGN: (-Number(c.subtotal || 0)).toFixed(2),
        VAT_Amount_NGN: (-Number(c.tax_amount || 0)).toFixed(2),
        Notes: 'Credit note VAT adjustment',
      })),
      ...inputVatLines
        .filter((l) => Number(l.vatAmount) > 0)
        .map((l) => ({
          Section: 'INPUT_VAT_PURCHASE',
          Period: month,
          Taxpayer: profile?.business_name || '',
          Reference: l.invoiceRef || 'N/A',
          Counterparty: l.vendor || 'Supplier',
          Base_Amount_NGN: Number(l.amountExclVat || 0).toFixed(2),
          VAT_Amount_NGN: (-Number(l.vatAmount || 0)).toFixed(2),
          Notes: l.description || 'Qualifying Input VAT',
        })),
    ];
    exportToCSV(rows, `rova-vat-return-${month}`);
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
        tax_type: 'VAT',
        period_start: periodStart,
        period_end: periodEnd,
        gross_income: totals.grossSales,
        deductions: totals.totalInputVat,
        taxable_income: totals.grossSales,
        calculated_tax: Math.max(0, Math.round(totals.netPayable * 100) / 100),
        paid_tax: 0,
        status: 'pending',
        due_date: dueDate,
        notes: `Monthly VAT Return (${month}) — Output VAT: ₦${totals.netOutputVat.toLocaleString()}, Input VAT: ₦${totals.totalInputVat.toLocaleString()}${
          totals.netPayable < 0 ? `, Credit Carry-Forward: ₦${Math.abs(totals.netPayable).toLocaleString()}` : ''
        }`,
      });
      if (error) throw error;
      setSavedNotice(`Saved Monthly VAT Return for ${month} (due ${dueDate}) to Tax Records.`);
      onSaved?.();
    } catch (err: any) {
      alert(err?.message || 'Failed to save VAT tax record.');
    } finally {
      setSaving(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '7px 9px',
    borderRadius: 8,
    background: 'var(--bg-elevated)',
    border: '1px solid var(--bg-border)',
    color: 'var(--text-primary)',
    fontSize: 12.5,
    outline: 'none',
    boxSizing: 'border-box',
  };

  return (
    <Modal open={open} onClose={onClose} title="Monthly VAT Return (7.5% — FIRS / NRS)" size="lg">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Period Picker */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>
              Filing Month
            </label>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              style={{ ...inputStyle, width: 180 }}
            />
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'right' }}>
            <div>Statutory Due Date</div>
            <strong style={{ color: 'var(--text-primary)', fontSize: 13 }}>{getNextMonth21st(month)}</strong>
          </div>
        </div>

        {/* Summary Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
          <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>Output VAT (Invoices − CN)</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>
              {formatCurrency(totals.netOutputVat)}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
              {invoices.length} invoice(s), {creditNotes.length} credit note(s)
            </div>
          </div>

          <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>Input VAT (Qualifying Purchases)</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#10b981', marginTop: 4 }}>
              {formatCurrency(totals.totalInputVat)}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
              {inputVatLines.length} purchase item(s)
            </div>
          </div>

          <div style={{ padding: 12, borderRadius: 10, background: 'rgba(124,58,237,0.1)', border: '1px solid var(--accent-border)' }}>
            <div style={{ fontSize: 11, color: 'var(--accent-light)', fontWeight: 700 }}>
              {totals.netPayable >= 0 ? 'Net VAT Payable' : 'VAT Credit Carry-Forward'}
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>
              {formatCurrency(Math.abs(totals.netPayable))}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
              Sales Base: {formatCurrency(totals.grossSales)}
            </div>
          </div>
        </div>

        {/* Output VAT Breakdown */}
        <div>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
            Output VAT Pulled from Invoices ({month})
          </div>
          {loading ? (
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: 10 }}>Loading invoices…</div>
          ) : invoices.length === 0 ? (
            <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '10px 12px', borderRadius: 8, background: 'var(--bg-elevated)' }}>
              No issued invoices found for {month}. Invoices with VAT enabled will appear here automatically.
            </div>
          ) : (
            <div style={{ maxHeight: 150, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 5 }}>
              {invoices.map((inv) => (
                <div
                  key={inv.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '7px 10px',
                    borderRadius: 8,
                    background: 'var(--bg-elevated)',
                    fontSize: 12,
                  }}
                >
                  <span>
                    <strong>{inv.invoice_number}</strong> · {inv.client_name} ({inv.issue_date})
                  </span>
                  <span style={{ fontWeight: 700 }}>
                    VAT: {formatCurrency(Number(inv.tax_amount) || 0)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Input VAT Entry */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                Input VAT on Qualifying Purchases (Goods for Resale / Direct Production)
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Enter supplier VAT invoices to offset your Output VAT (7.5% auto-calculates).
              </div>
            </div>
            <Button variant="secondary" size="sm" icon={<Plus size={12} />} onClick={addInputLine}>
              Add Input VAT
            </Button>
          </div>

          {inputVatLines.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {inputVatLines.map((line) => (
                <div
                  key={line.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.1fr 1.1fr 90px 100px 95px auto',
                    gap: 6,
                    alignItems: 'center',
                  }}
                >
                  <input
                    value={line.vendor}
                    onChange={(e) => updateInputLine(line.id, { vendor: e.target.value })}
                    placeholder="Supplier name"
                    style={inputStyle}
                  />
                  <input
                    value={line.description}
                    onChange={(e) => updateInputLine(line.id, { description: e.target.value })}
                    placeholder="Goods purchased"
                    style={inputStyle}
                  />
                  <input
                    value={line.invoiceRef}
                    onChange={(e) => updateInputLine(line.id, { invoiceRef: e.target.value })}
                    placeholder="Inv #"
                    style={inputStyle}
                  />
                  <input
                    type="number"
                    min="0"
                    value={line.amountExclVat}
                    onChange={(e) => updateInputLine(line.id, { amountExclVat: e.target.value })}
                    placeholder="Base (₦)"
                    style={inputStyle}
                  />
                  <input
                    type="number"
                    min="0"
                    value={line.vatAmount}
                    onChange={(e) => updateInputLine(line.id, { vatAmount: e.target.value })}
                    placeholder="VAT (₦)"
                    style={inputStyle}
                  />
                  <button
                    type="button"
                    onClick={() => removeInputLine(line.id)}
                    style={{ background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer', padding: 4 }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {savedNotice && (
          <div style={{ padding: '10px 12px', borderRadius: 9, background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.35)', color: '#10b981', fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={15} />
            <span>{savedNotice}</span>
          </div>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingTop: 10, borderTop: '1px solid var(--bg-border)' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="secondary" icon={<Download size={14} />} onClick={handleExportCsv}>
              Export FIRS VAT Schedule (CSV)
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
            <Button variant="primary" icon={<FileSpreadsheet size={14} />} loading={saving} onClick={() => void handleSaveTaxRecord()}>
              Save VAT Return to Tax Records
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
