import { useState } from 'react';
import { FileText, Printer, Download, Share2 } from 'lucide-react';
import type { Employee, PayrollRun } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../lib/format';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import {
  exportGeneratedDocumentSpreadsheet,
  generatePayrollDocument,
  printGeneratedDocument,
} from '../../lib/payrollDocumentGenerator';
import { loadCompanyBranding } from '../../lib/payrollStorageHelpers';
import { calculateComprehensiveEmployeePayroll, DEFAULT_TAX_RULE_VERSIONS } from '../../lib/payrollRuleEngine';

interface Props {
  employees: Employee[];
  runs: PayrollRun[];
}

export default function PayslipsTab({ employees, runs }: Props) {
  const { user, profile, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;
  const activeEmployees = employees.filter((e) => e.status === 'active');

  const [selectedRunId, setSelectedRunId] = useState<string>(runs[0]?.id || 'current_preview');
  const [selectedEmpId, setSelectedEmpId] = useState<string>('');
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);

  const branding = effectiveUserId
    ? loadCompanyBranding(effectiveUserId, profile?.business_name || 'ROVA Business', profile?.address || 'Lagos, Nigeria')
    : { companyName: 'ROVA Business', companyAddress: 'Nigeria', signatoryName: 'Director', signatoryTitle: 'Payroll Admin' };

  const selectedRun = runs.find((r) => r.id === selectedRunId) || null;
  const periodLabel = selectedRun?.period_label || new Date().toLocaleDateString('en-NG', { month: 'long', year: 'numeric' });

  function handleGenerate(empId?: string) {
    const doc = generatePayrollDocument({
      docId: 'pay_payslip',
      branding,
      employees,
      selectedEmployeeId: empId,
      runs,
      selectedRun,
      periodLabel,
    });
    setPreviewHtml(doc.html);
  }

  function handlePrint(empId?: string) {
    const doc = generatePayrollDocument({
      docId: 'pay_payslip',
      branding,
      employees,
      selectedEmployeeId: empId,
      runs,
      selectedRun,
      periodLabel,
    });
    printGeneratedDocument(doc);
  }

  function handleExportExcel() {
    const doc = generatePayrollDocument({
      docId: 'pay_payslip',
      branding,
      employees,
      runs,
      selectedRun,
      periodLabel,
    });
    exportGeneratedDocumentSpreadsheet(doc, 'xlsx');
  }

  function shareWhatsApp(emp: Employee) {
    const calc = calculateComprehensiveEmployeePayroll(emp, {}, DEFAULT_TAX_RULE_VERSIONS[0], { activeStaffCount: activeEmployees.length || 1 });
    const msg = `*PAYSLIP — ${branding.companyName}*\nPeriod: ${periodLabel}\nEmployee: ${emp.full_name} (${calc.employeeCode})\n\nGross Salary: ${formatCurrency(calc.grossSalary)}\nPAYE Tax: -${formatCurrency(calc.payeTax)}\nEmployee Pension (8%): -${formatCurrency(calc.employeePension)}\n*Net Take-Home: ${formatCurrency(calc.netPay)}*\n\nGenerated via ROVA Payroll.`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Payslips — Individual &amp; Bulk Generation</h3>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '3px 0 0' }}>
            Preview, print to PDF, export to Excel, or send all {activeEmployees.length} employee payslips for one payroll period.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            value={selectedRunId}
            onChange={(e) => setSelectedRunId(e.target.value)}
            style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 12.5 }}
          >
            <option value="current_preview">Current Staff Roster ({periodLabel})</option>
            {runs.map((r) => (
              <option key={r.id} value={r.id}>Run: {r.period_label} ({r.status})</option>
            ))}
          </select>
          <Button size="sm" variant="primary" icon={<Printer size={13} />} disabled={activeEmployees.length === 0} onClick={() => handlePrint(undefined)}>
            Bulk Print / PDF All Payslips ({activeEmployees.length})
          </Button>
          <Button size="sm" variant="secondary" icon={<Download size={13} />} disabled={activeEmployees.length === 0} onClick={handleExportExcel}>
            Export Excel (.xlsx)
          </Button>
        </div>
      </Card>

      {activeEmployees.length === 0 ? (
        <Card style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)' }}>
          <FileText size={32} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
          Add active employees first to generate individual or bulk payslips.
        </Card>
      ) : (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <table className="transaction-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--bg-elevated)' }}>
                {['Employee', 'Gross', 'PAYE', 'Pension (8%)', 'Net Pay', 'Actions'].map((h) => (
                  <th key={h} style={{ padding: '10px 14px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {activeEmployees.map((emp, idx) => {
                const c = calculateComprehensiveEmployeePayroll(emp, {}, DEFAULT_TAX_RULE_VERSIONS[0], { activeStaffCount: activeEmployees.length });
                return (
                  <tr key={emp.id} style={{ borderTop: idx > 0 ? '1px solid var(--bg-border)' : 'none' }}>
                    <td style={{ padding: '12px 14px' }}>
                      <strong style={{ fontSize: 13 }}>{emp.full_name}</strong>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.employeeCode} · {emp.role || 'Staff'}</div>
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>{formatCurrency(c.grossSalary)}</td>
                    <td style={{ padding: '12px 14px', fontSize: 12.5, color: 'var(--warning)' }}>{formatCurrency(c.payeTax)}</td>
                    <td style={{ padding: '12px 14px', fontSize: 12.5, color: 'var(--info)' }}>{formatCurrency(c.employeePension)}</td>
                    <td style={{ padding: '12px 14px', fontSize: 13, fontWeight: 700, color: 'var(--success)' }}>{formatCurrency(c.netPay)}</td>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <Button size="sm" variant="secondary" onClick={() => { setSelectedEmpId(emp.id); handleGenerate(emp.id); }}>
                          Preview
                        </Button>
                        <Button size="sm" variant="secondary" icon={<Printer size={12} />} onClick={() => handlePrint(emp.id)}>
                          PDF
                        </Button>
                        <Button size="sm" variant="secondary" icon={<Share2 size={12} />} onClick={() => shareWhatsApp(emp)}>
                          WhatsApp
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {previewHtml && (
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <strong style={{ fontSize: 14 }}>Payslip Preview</strong>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button size="sm" variant="primary" icon={<Printer size={13} />} onClick={() => handlePrint(selectedEmpId || undefined)}>
                Print / Save PDF
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setPreviewHtml(null)}>
                Close Preview
              </Button>
            </div>
          </div>
          <div dangerouslySetInnerHTML={{ __html: previewHtml }} />
        </Card>
      )}
    </div>
  );
}
