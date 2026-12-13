import { useEffect, useState } from 'react';
import { FileText, Printer, Download, Settings, History, Eye, RefreshCw } from 'lucide-react';
import { supabase, type Employee, type EmployeeLoanAdvance, type PayrollComplianceRecord, type PayrollDocumentRecord, type PayrollRun } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import {
  DOCUMENT_CATALOG,
  exportGeneratedDocumentSpreadsheet,
  generatePayrollDocument,
  printGeneratedDocument,
  type CompanyBranding,
  type DocCenterCategory,
  type GeneratedDocumentResult,
} from '../../lib/payrollDocumentGenerator';
import { DEFAULT_TAX_RULE_VERSIONS } from '../../lib/payrollRuleEngine';
import { loadCompanyBranding, logPayrollAudit, saveCompanyBranding } from '../../lib/payrollStorageHelpers';

interface Props {
  employees: Employee[];
  runs: PayrollRun[];
}

const CATEGORIES: Array<{ key: DocCenterCategory; label: string }> = [
  { key: 'employment', label: 'Employment Documents' },
  { key: 'payroll', label: 'Payroll Documents' },
  { key: 'paye', label: 'PAYE & Tax Returns' },
  { key: 'statutory', label: 'Pension & Statutory' },
  { key: 'hr', label: 'HR & Staff Admin' },
  { key: 'financial', label: 'Employee Financial Reports' },
];

export default function DocumentsCenterTab({ employees, runs }: Props) {
  const { user, profile, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;

  const [category, setCategory] = useState<DocCenterCategory>('employment');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(employees[0]?.id || '');
  const [selectedRunId, setSelectedRunId] = useState<string>(runs[0]?.id || '');
  const [docDate, setDocDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [periodLabel, setPeriodLabel] = useState<string>(
    runs[0]?.period_label || new Date().toLocaleDateString('en-NG', { month: 'long', year: 'numeric' })
  );
  const [branding, setBranding] = useState<CompanyBranding>(() =>
    loadCompanyBranding(effectiveUserId || 'default', profile?.business_name || 'ROVA Business', profile?.address || 'Lagos, Nigeria')
  );
  const [showBrandingModal, setShowBrandingModal] = useState(false);

  const [loans, setLoans] = useState<EmployeeLoanAdvance[]>([]);
  const [complianceRecords, setComplianceRecords] = useState<PayrollComplianceRecord[]>([]);
  const [docHistory, setDocHistory] = useState<PayrollDocumentRecord[]>([]);
  const [previewDoc, setPreviewDoc] = useState<GeneratedDocumentResult | null>(null);
  const [bulkMode, setBulkMode] = useState(false);

  useEffect(() => {
    if (!effectiveUserId) return;
    void loadSupporting();
  }, [effectiveUserId]);

  async function loadSupporting() {
    if (!effectiveUserId) return;
    const [loanRes, compRes, histRes] = await Promise.all([
      supabase.from('employee_loans_advances').select('*').eq('user_id', effectiveUserId),
      supabase.from('payroll_compliance_records').select('*').eq('user_id', effectiveUserId),
      supabase.from('payroll_documents_history').select('*').eq('user_id', effectiveUserId).order('created_at', { ascending: false }).limit(25),
    ]);
    if (loanRes.data) setLoans(loanRes.data as EmployeeLoanAdvance[]);
    if (compRes.data) setComplianceRecords(compRes.data as PayrollComplianceRecord[]);
    if (histRes.data) setDocHistory(histRes.data as PayrollDocumentRecord[]);
  }

  async function handleGenerate(docId: string, saveToHistory = true) {
    const selectedRun = runs.find((r) => r.id === selectedRunId) || null;
    const result = generatePayrollDocument({
      docId,
      branding,
      employees,
      selectedEmployeeId: bulkMode ? undefined : selectedEmployeeId || employees[0]?.id,
      runs,
      selectedRun,
      loans,
      complianceRecords,
      rule: DEFAULT_TAX_RULE_VERSIONS[0],
      periodLabel,
      docDate,
    });
    setPreviewDoc(result);

    if (saveToHistory && effectiveUserId) {
      await supabase.from('payroll_documents_history').insert({
        user_id: effectiveUserId,
        employee_id: bulkMode ? null : selectedEmployeeId || null,
        payroll_run_id: selectedRun?.id || null,
        category: result.category,
        doc_type: result.docId,
        title: result.title,
        period_label: result.periodLabel,
        doc_date: result.docDate,
        rendered_html: result.html,
        metadata_json: result.traceability,
        created_by: user?.id || null,
      });
      await logPayrollAudit({
        userId: effectiveUserId,
        actorUserId: user?.id,
        action: 'payroll_document_generated',
        entityType: 'payroll_documents_history',
        entityId: result.docId,
        details: { title: result.title, period: result.periodLabel },
      });
      void loadSupporting();
    }
  }

  const visibleCatalog = DOCUMENT_CATALOG.filter((d) => d.category === category);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Top Controls Bar */}
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
          <div>
            <h3 style={{ fontSize: 15.5, fontWeight: 800, margin: 0 }}>Document Generation Centre (72 Nigerian SME Templates)</h3>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '3px 0 0' }}>
              Generate branded PDFs, Excel schedules &amp; official HR/statutory records directly from live ROVA payroll data.
            </p>
          </div>
          <Button size="sm" variant="secondary" icon={<Settings size={13} />} onClick={() => setShowBrandingModal(true)}>
            Company Branding &amp; Signatory
          </Button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          <div>
            <label style={{ display: 'block', fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>Target Employee</label>
            <select
              value={bulkMode ? '__BULK__' : selectedEmployeeId}
              onChange={(e) => {
                if (e.target.value === '__BULK__') setBulkMode(true);
                else {
                  setBulkMode(false);
                  setSelectedEmployeeId(e.target.value);
                }
              }}
              style={{ width: '100%', padding: '8px 10px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 12.5 }}
            >
              <option value="__BULK__">All Active Staff (Bulk Mode)</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.full_name} ({e.employee_code || 'Staff'})</option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>Payroll Run</label>
            <select
              value={selectedRunId}
              onChange={(e) => setSelectedRunId(e.target.value)}
              style={{ width: '100%', padding: '8px 10px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 12.5 }}
            >
              <option value="">Live Staff Roster</option>
              {runs.map((r) => <option key={r.id} value={r.id}>{r.period_label}</option>)}
            </select>
          </div>
          <Input label="Reporting Period" value={periodLabel} onChange={(e) => setPeriodLabel(e.target.value)} />
          <Input label="Document Date" type="date" value={docDate} onChange={(e) => setDocDate(e.target.value)} />
        </div>
      </Card>

      {/* Category Filter Pills */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {CATEGORIES.map((c) => {
          const count = DOCUMENT_CATALOG.filter((d) => d.category === c.key).length;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => setCategory(c.key)}
              style={{
                padding: '8px 14px',
                borderRadius: 10,
                fontSize: 12.5,
                fontWeight: 700,
                border: category === c.key ? '1px solid var(--accent)' : '1px solid var(--bg-border)',
                background: category === c.key ? 'var(--accent)' : 'var(--bg-elevated)',
                color: category === c.key ? '#ffffff' : 'var(--text-secondary)',
                cursor: 'pointer',
              }}
            >
              {c.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Document Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
        {visibleCatalog.map((doc) => (
          <Card key={doc.id} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <strong style={{ fontSize: 13.5, color: 'var(--text-primary)' }}>{doc.title}</strong>
                <Badge variant={doc.supportsExcel ? 'info' : 'default'}>
                  {doc.supportsExcel ? 'PDF + Excel' : 'PDF'}
                </Badge>
              </div>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '6px 0 0', lineHeight: 1.45 }}>
                {doc.description}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button size="sm" variant="primary" icon={<Eye size={13} />} onClick={() => void handleGenerate(doc.id, true)}>
                Generate &amp; Preview
              </Button>
              {doc.supportsBulk && (
                <Button size="sm" variant="secondary" onClick={() => { setBulkMode(true); void handleGenerate(doc.id, true); }}>
                  Bulk All Staff
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      {/* Document History Archive */}
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <History size={16} color="var(--accent-light)" />
          <strong style={{ fontSize: 14 }}>ROVA Document History ({docHistory.length})</strong>
        </div>
        {docHistory.length === 0 ? (
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Generated documents are automatically archived here with timestamps and regenerate controls.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {docHistory.slice(0, 12).map((h) => (
              <div key={h.id} style={{ padding: '10px 12px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ fontSize: 12.5 }}>
                  <strong>{h.title}</strong> · <span style={{ color: 'var(--text-muted)' }}>{h.period_label} · {h.doc_date}</span>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Eye size={12} />}
                    onClick={() =>
                      setPreviewDoc({
                        docId: h.doc_type,
                        category: h.category as DocCenterCategory,
                        title: h.title,
                        periodLabel: h.period_label,
                        docDate: h.doc_date,
                        html: h.rendered_html,
                        traceability: { ruleCode: 'ARCHIVED', employeeCount: 0, employeeIds: [], generatedAt: h.created_at },
                      })
                    }
                  >
                    View
                  </Button>
                  <Button size="sm" variant="secondary" icon={<RefreshCw size={12} />} onClick={() => void handleGenerate(h.doc_type, true)}>
                    Regenerate
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Preview Modal */}
      <Modal open={Boolean(previewDoc)} onClose={() => setPreviewDoc(null)} title={previewDoc?.title || 'Document Preview'} size="lg">
        {previewDoc && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <Button size="sm" variant="primary" icon={<Printer size={13} />} onClick={() => printGeneratedDocument(previewDoc)}>
                Print / Export PDF
              </Button>
              {previewDoc.tableHeaders && previewDoc.tableRows && (
                <>
                  <Button size="sm" variant="secondary" icon={<Download size={13} />} onClick={() => exportGeneratedDocumentSpreadsheet(previewDoc, 'xlsx')}>
                    Export Excel (.xlsx)
                  </Button>
                  <Button size="sm" variant="secondary" icon={<FileText size={13} />} onClick={() => exportGeneratedDocumentSpreadsheet(previewDoc, 'csv')}>
                    Export CSV
                  </Button>
                </>
              )}
            </div>
            <div style={{ maxHeight: '65vh', overflowY: 'auto', borderRadius: 10 }} dangerouslySetInnerHTML={{ __html: previewDoc.html }} />
          </div>
        )}
      </Modal>

      {/* Branding Modal */}
      <Modal open={showBrandingModal} onClose={() => setShowBrandingModal(false)} title="Company Document Branding & Authorised Signatory" size="md">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Input label="Company Legal Name" value={branding.companyName} onChange={(e) => setBranding((b) => ({ ...b, companyName: e.target.value }))} />
          <Input label="Company Address" value={branding.companyAddress} onChange={(e) => setBranding((b) => ({ ...b, companyAddress: e.target.value }))} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Input label="CAC Number (BN/RC)" value={branding.cacNumber || ''} onChange={(e) => setBranding((b) => ({ ...b, cacNumber: e.target.value }))} />
            <Input label="Company TIN" value={branding.tin || ''} onChange={(e) => setBranding((b) => ({ ...b, tin: e.target.value }))} />
            <Input label="Authorised Signatory Name" value={branding.signatoryName} onChange={(e) => setBranding((b) => ({ ...b, signatoryName: e.target.value }))} />
            <Input label="Signatory Title" value={branding.signatoryTitle} onChange={(e) => setBranding((b) => ({ ...b, signatoryTitle: e.target.value }))} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                if (effectiveUserId) saveCompanyBranding(effectiveUserId, branding);
                setShowBrandingModal(false);
              }}
            >
              Save Branding
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
