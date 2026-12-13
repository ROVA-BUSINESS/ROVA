import { useEffect, useState } from 'react';
import { BarChart3, Download, Eye, Printer } from 'lucide-react';
import { supabase, type Employee, type EmployeeLoanAdvance, type PayrollRun } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import {
  DOCUMENT_CATALOG,
  exportGeneratedDocumentSpreadsheet,
  generatePayrollDocument,
  printGeneratedDocument,
  type GeneratedDocumentResult,
} from '../../lib/payrollDocumentGenerator';
import { DEFAULT_TAX_RULE_VERSIONS } from '../../lib/payrollRuleEngine';
import { loadCompanyBranding } from '../../lib/payrollStorageHelpers';

interface Props {
  employees: Employee[];
  runs: PayrollRun[];
}

export default function PayrollReportsTab({ employees, runs }: Props) {
  const { user, profile, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;
  const [loans, setLoans] = useState<EmployeeLoanAdvance[]>([]);
  const [previewDoc, setPreviewDoc] = useState<GeneratedDocumentResult | null>(null);

  useEffect(() => {
    if (!effectiveUserId) return;
    supabase
      .from('employee_loans_advances')
      .select('*')
      .eq('user_id', effectiveUserId)
      .then(({ data }) => {
        if (data) setLoans(data as EmployeeLoanAdvance[]);
      });
  }, [effectiveUserId]);

  const financialReports = DOCUMENT_CATALOG.filter((d) => d.category === 'financial');
  const branding = loadCompanyBranding(
    effectiveUserId || 'default',
    profile?.business_name || 'ROVA Business',
    profile?.address || 'Lagos, Nigeria'
  );

  function openReport(docId: string) {
    const doc = generatePayrollDocument({
      docId,
      branding,
      employees,
      runs,
      loans,
      rule: DEFAULT_TAX_RULE_VERSIONS[0],
    });
    setPreviewDoc(doc);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <BarChart3 size={18} color="var(--accent-light)" />
          <div>
            <h3 style={{ fontSize: 15.5, fontWeight: 800, margin: 0 }}>Employee Financial &amp; Accounting Reports</h3>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 0' }}>
              12 audit-ready payroll expense, departmental cost, liability, loan, and accounting journal reports.
            </p>
          </div>
        </div>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
        {financialReports.map((rep) => (
          <Card key={rep.id} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <strong style={{ fontSize: 13.5 }}>{rep.title}</strong>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '5px 0 0', lineHeight: 1.45 }}>{rep.description}</p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button size="sm" variant="primary" icon={<Eye size={13} />} onClick={() => openReport(rep.id)}>
                Preview Report
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={<Download size={13} />}
                onClick={() => {
                  const doc = generatePayrollDocument({ docId: rep.id, branding, employees, runs, loans, rule: DEFAULT_TAX_RULE_VERSIONS[0] });
                  exportGeneratedDocumentSpreadsheet(doc, 'xlsx');
                }}
              >
                Excel
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={Boolean(previewDoc)} onClose={() => setPreviewDoc(null)} title={previewDoc?.title || 'Report'} size="lg">
        {previewDoc && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <Button size="sm" variant="primary" icon={<Printer size={13} />} onClick={() => printGeneratedDocument(previewDoc)}>
                Print / PDF
              </Button>
              <Button size="sm" variant="secondary" icon={<Download size={13} />} onClick={() => exportGeneratedDocumentSpreadsheet(previewDoc, 'xlsx')}>
                Excel (.xlsx)
              </Button>
              <Button size="sm" variant="secondary" onClick={() => exportGeneratedDocumentSpreadsheet(previewDoc, 'csv')}>
                CSV
              </Button>
            </div>
            <div style={{ maxHeight: '65vh', overflowY: 'auto' }} dangerouslySetInnerHTML={{ __html: previewDoc.html }} />
          </div>
        )}
      </Modal>
    </div>
  );
}
