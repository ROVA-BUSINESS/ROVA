import { useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck, Plus, CalendarClock, History, ExternalLink } from 'lucide-react';
import { supabase, type PayrollComplianceRecord } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../lib/format';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import { ReceiptUploader } from '../../components/ui/ReceiptUploader';
import { logPayrollAudit } from '../../lib/payrollStorageHelpers';
import { NIGERIAN_STATES } from '../../lib/rovaPayrollWorkbook';

const COMPLIANCE_STATUSES: Array<{ value: PayrollComplianceRecord['status']; label: string }> = [
  { value: 'prepared', label: 'Document Prepared' },
  { value: 'reviewed', label: 'Document Reviewed' },
  { value: 'approved', label: 'Document Approved' },
  { value: 'submitted', label: 'Submitted to Authority' },
  { value: 'acknowledged', label: 'Submission Acknowledged' },
  { value: 'payment_completed', label: 'Payment Completed' },
  { value: 'payment_outstanding', label: 'Payment Outstanding' },
];

export default function ComplianceTrackerTab() {
  const { user, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;

  const [records, setRecords] = useState<PayrollComplianceRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<PayrollComplianceRecord | null>(null);

  const [form, setForm] = useState({
    compliance_type: 'PAYE' as PayrollComplianceRecord['compliance_type'],
    state_code: 'Lagos',
    period_label: new Date().toLocaleDateString('en-NG', { month: 'long', year: 'numeric' }),
    due_date: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 10).toISOString().split('T')[0],
    amount_due: '',
    amount_paid: '0',
    status: 'prepared' as PayrollComplianceRecord['status'],
    acknowledgement_ref: '',
    acknowledgement_url: '',
    payment_ref: '',
    payment_evidence_url: '',
    notes: '',
  });

  useEffect(() => {
    if (effectiveUserId) void loadData();
  }, [effectiveUserId]);

  async function loadData() {
    if (!effectiveUserId) return;
    setLoading(true);
    const [recRes, logRes] = await Promise.all([
      supabase.from('payroll_compliance_records').select('*').eq('user_id', effectiveUserId).order('due_date', { ascending: true }),
      supabase.from('payroll_audit_logs').select('*').eq('user_id', effectiveUserId).order('created_at', { ascending: false }).limit(20),
    ]);
    if (recRes.data) setRecords(recRes.data as PayrollComplianceRecord[]);
    if (logRes.data) setAuditLogs(logRes.data);
    setLoading(false);
  }

  function openEdit(rec: PayrollComplianceRecord) {
    setEditing(rec);
    setForm({
      compliance_type: rec.compliance_type,
      state_code: rec.state_code,
      period_label: rec.period_label,
      due_date: rec.due_date,
      amount_due: String(rec.amount_due),
      amount_paid: String(rec.amount_paid),
      status: rec.status,
      acknowledgement_ref: rec.acknowledgement_ref || '',
      acknowledgement_url: rec.acknowledgement_url || '',
      payment_ref: rec.payment_ref || '',
      payment_evidence_url: rec.payment_evidence_url || '',
      notes: rec.notes || '',
    });
    setShowAdd(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!effectiveUserId) return;
    const nowIso = new Date().toISOString();
    const payload = {
      user_id: effectiveUserId,
      compliance_type: form.compliance_type,
      state_code: form.state_code,
      period_label: form.period_label,
      due_date: form.due_date,
      amount_due: Number(form.amount_due) || 0,
      amount_paid: Number(form.amount_paid) || 0,
      status: form.status,
      acknowledgement_ref: form.acknowledgement_ref,
      acknowledgement_url: form.acknowledgement_url,
      payment_ref: form.payment_ref,
      payment_evidence_url: form.payment_evidence_url,
      notes: form.notes,
      ...(form.status === 'reviewed' ? { reviewed_at: nowIso } : {}),
      ...(form.status === 'approved' ? { approved_at: nowIso } : {}),
      ...(form.status === 'submitted' ? { submitted_at: nowIso } : {}),
    };

    if (editing) {
      await supabase.from('payroll_compliance_records').update(payload).eq('id', editing.id);
    } else {
      await supabase.from('payroll_compliance_records').insert(payload);
    }
    await logPayrollAudit({
      userId: effectiveUserId,
      actorUserId: user?.id,
      action: editing ? 'compliance_status_updated' : 'compliance_record_created',
      entityType: 'payroll_compliance_records',
      entityId: editing?.id || form.compliance_type,
      details: { status: form.status, period: form.period_label, amount_paid: payload.amount_paid },
    });
    setShowAdd(false);
    setEditing(null);
    void loadData();
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <ShieldCheck size={20} color="var(--accent-light)" style={{ marginTop: 2 }} />
          <div>
            <h3 style={{ fontSize: 15.5, fontWeight: 800, margin: 0 }}>Statutory Compliance &amp; Filing Tracker</h3>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '3px 0 0' }}>
              Generating a schedule never marks it filed or paid. Track Prepared → Reviewed → Approved → Submitted → Acknowledged → Paid with uploaded evidence.
            </p>
          </div>
        </div>
        <Button size="sm" variant="primary" icon={<Plus size={13} />} onClick={() => { setEditing(null); setShowAdd(true); }}>
          Log Statutory Obligation
        </Button>
      </Card>

      {/* Upcoming Standard Nigerian Statutory Deadlines */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
        {[
          { title: 'PAYE Remittance', due: '10th of following month', agency: 'State IRS (LIRS / State Portal)' },
          { title: 'Pension Remittance', due: 'Within 7 working days of payday', agency: 'Employee PFA / PenCom' },
          { title: 'NHF & NSITF', due: 'Monthly via FMBN / Remita', agency: 'FMBN & NSITF' },
          { title: 'Annual PAYE (Form H1) & ITF', due: 'Jan 31 (Form H1) · Apr 1 (ITF)', agency: 'State IRS & ITF' },
        ].map((d) => (
          <Card key={d.title} style={{ padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
              <CalendarClock size={14} color="var(--accent-light)" /> {d.title}
            </div>
            <div style={{ fontSize: 12, color: 'var(--warning)', fontWeight: 600, marginTop: 4 }}>{d.due}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{d.agency}</div>
          </Card>
        ))}
      </div>

      {/* Compliance Table */}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>Loading compliance records...</div>
        ) : records.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
            No compliance records tracked yet. Click &quot;Log Statutory Obligation&quot; to record a PAYE, Pension, Form H1, NSITF, or ITF filing lifecycle.
          </div>
        ) : (
          <div className="mobile-table-container">
            <table className="transaction-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--bg-elevated)' }}>
                  {['Type & State', 'Period', 'Due Date', 'Due vs Paid', 'Status', 'Evidence', 'Action'].map((h) => (
                    <th key={h} style={{ padding: '10px 14px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {records.map((rec, i) => (
                  <tr key={rec.id} style={{ borderTop: i > 0 ? '1px solid var(--bg-border)' : 'none' }}>
                    <td style={{ padding: '11px 14px', fontSize: 12.5 }}>
                      <strong>{rec.compliance_type}</strong> · <span style={{ color: 'var(--text-muted)' }}>{rec.state_code}</span>
                    </td>
                    <td style={{ padding: '11px 14px', fontSize: 12.5 }}>{rec.period_label}</td>
                    <td style={{ padding: '11px 14px', fontSize: 12 }}>{rec.due_date}</td>
                    <td style={{ padding: '11px 14px', fontSize: 12.5 }}>
                      Due: <strong>{formatCurrency(rec.amount_due)}</strong>
                      <div style={{ fontSize: 11, color: 'var(--success)' }}>Paid: {formatCurrency(rec.amount_paid)}</div>
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <Badge variant={rec.status === 'payment_completed' || rec.status === 'acknowledged' ? 'success' : rec.status === 'payment_outstanding' ? 'error' : 'warning'}>
                        {rec.status.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td style={{ padding: '11px 14px', fontSize: 11.5 }}>
                      {rec.acknowledgement_url && (
                        <a href={rec.acknowledgement_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-light)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          Ack Receipt <ExternalLink size={11} />
                        </a>
                      )}
                      {rec.payment_evidence_url && (
                        <div>
                          <a href={rec.payment_evidence_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            Payment Proof <ExternalLink size={11} />
                          </a>
                        </div>
                      )}
                      {!rec.acknowledgement_url && !rec.payment_evidence_url && <span style={{ color: 'var(--text-muted)' }}>None uploaded</span>}
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <Button size="sm" variant="secondary" onClick={() => openEdit(rec)}>
                        Update Status / Upload Proof
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Audit Log Trail */}
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <History size={16} color="var(--accent-light)" />
          <strong style={{ fontSize: 14 }}>Payroll &amp; Document Audit Log</strong>
        </div>
        {auditLogs.length === 0 ? (
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Payroll approvals, employee changes, template mappings, and generated documents appear here.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {auditLogs.slice(0, 10).map((log) => (
              <div key={log.id} style={{ fontSize: 12, padding: '8px 10px', borderRadius: 6, background: 'var(--bg-elevated)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <span><strong>{log.action.replace(/_/g, ' ')}</strong> · {log.entity_type}</span>
                <span style={{ color: 'var(--text-muted)' }}>{new Date(log.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Modal: Log / Update Compliance Status & Evidence */}
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title={editing ? 'Update Statutory Filing Status' : 'Log Statutory Filing Obligation'} size="md">
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Statutory Type</label>
              <select
                value={form.compliance_type}
                onChange={(e) => setForm((p) => ({ ...p, compliance_type: e.target.value as PayrollComplianceRecord['compliance_type'] }))}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)' }}
              >
                {['PAYE', 'FORM_H1', 'FORM_H3', 'PENSION', 'NHF', 'NSITF', 'ITF', 'GROUP_LIFE', 'HMO'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>State / Authority</label>
              <select
                value={form.state_code}
                onChange={(e) => setForm((p) => ({ ...p, state_code: e.target.value }))}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)' }}
              >
                {NIGERIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <Input label="Period" value={form.period_label} onChange={(e) => setForm((p) => ({ ...p, period_label: e.target.value }))} required />
            <Input label="Statutory Due Date" type="date" value={form.due_date} onChange={(e) => setForm((p) => ({ ...p, due_date: e.target.value }))} required />
            <Input label="Amount Due (₦)" type="number" min="0" value={form.amount_due} onChange={(e) => setForm((p) => ({ ...p, amount_due: e.target.value }))} required />
            <Input label="Amount Paid (₦)" type="number" min="0" value={form.amount_paid} onChange={(e) => setForm((p) => ({ ...p, amount_paid: e.target.value }))} />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>Verification Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as PayrollComplianceRecord['status'] }))}
              style={{ width: '100%', padding: '8px 10px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)' }}
            >
              {COMPLIANCE_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Input label="Acknowledgement Reference" placeholder="Portal Ack Ref" value={form.acknowledgement_ref} onChange={(e) => setForm((p) => ({ ...p, acknowledgement_ref: e.target.value }))} />
            <Input label="Payment / Remita RRR Ref" placeholder="RRR-..." value={form.payment_ref} onChange={(e) => setForm((p) => ({ ...p, payment_ref: e.target.value }))} />
          </div>

          <div>
            <ReceiptUploader
              label="Upload Portal Acknowledgement Receipt"
              value={form.acknowledgement_url || ''}
              onChange={(url) => setForm((p) => ({ ...p, acknowledgement_url: url || '' }))}
            />
          </div>
          <div>
            <ReceiptUploader
              label="Upload Payment Evidence Receipt"
              value={form.payment_evidence_url || ''}
              onChange={(url) => setForm((p) => ({ ...p, payment_evidence_url: url || '' }))}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button type="button" variant="secondary" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Compliance Record</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
