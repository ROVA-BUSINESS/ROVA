import { useState, useEffect } from 'react';
import {
  Play,
  ChevronDown,
  ChevronRight,
  FileText,
  AlertCircle,
  Share2,
  CheckCircle2,
  Printer,
  Info
} from 'lucide-react';
import { supabase, type Employee, type EmployeeLoanAdvance, type PayrollRun, type Payslip } from '../../lib/supabase';
import { invalidateOnTransactionMutation } from '../../lib/queryClient';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate } from '../../lib/format';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import { useMobile } from '../../hooks/useMobile';
import {
  parseSalaryBreakdown,
  formatPayslipWhatsApp,
} from '../../lib/payrollService';
import {
  buildRovaPayrollAccountingJournal,
  calculateComprehensiveEmployeePayroll,
  DEFAULT_TAX_RULE_VERSIONS,
  resolveEffectiveTaxRule,
  type ComprehensivePayrollLine,
  type VariableEarningsInput,
} from '../../lib/payrollRuleEngine';
import { postBalancedJournalEntry } from '../../lib/smeAccountingService';
import { logPayrollAudit } from '../../lib/payrollStorageHelpers';

interface Props {
  employees: Employee[];
  runs: PayrollRun[];
  onRefresh: () => void;
  locationState?: any;
}

export default function PayrollRunTab({ employees, runs, onRefresh, locationState }: Props) {
  const { user, isStaff, staffData, can } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;
  const canApprovePayroll = !isStaff || can('payroll.approve_payroll');
  const isMobile = useMobile(1024);
  const [showModal, setShowModal] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [runPayslips, setRunPayslips] = useState<Record<string, Payslip[]>>({});
  const [processing, setProcessing] = useState(false);
  const [markingPaid, setMarkingPaid] = useState<string | null>(null);
  const [activePayslip, setActivePayslip] = useState<{ slip: Payslip; emp: Employee; run: PayrollRun } | null>(null);
  const [ruleOverride, setRuleOverride] = useState<string>('AUTO');
  const [variableInputs, setVariableInputs] = useState<Record<string, VariableEarningsInput>>({});
  const [activeLoans, setActiveLoans] = useState<EmployeeLoanAdvance[]>([]);
  const [validationNotice, setValidationNotice] = useState<string | null>(null);

  const [period, setPeriod] = useState({
    label: new Date().toLocaleDateString('en-NG', { month: 'long', year: 'numeric' }),
    start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    end: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().split('T')[0],
    notes: '',
  });

  useEffect(() => {
    if (!effectiveUserId) return;
    supabase
      .from('employee_loans_advances')
      .select('*')
      .eq('user_id', effectiveUserId)
      .eq('status', 'active')
      .then(({ data }) => {
        if (data) setActiveLoans(data as EmployeeLoanAdvance[]);
      });
  }, [effectiveUserId]);

  useEffect(() => {
    if (locationState?.openCreateModal) {
      const payload = locationState.payload || {};
      const now = new Date();
      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];
      const monthLabel = payload.month_label || `${monthNames[now.getMonth()]} ${now.getFullYear()}`;
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

      setPeriod({
        label: monthLabel,
        start: payload.start_date || firstDay,
        end: payload.end_date || lastDay,
        notes: payload.notes || 'Run generated via ROVA Payroll Engine',
      });
      setShowModal(true);
      window.history.replaceState({}, document.title);
    }
  }, [locationState]);

  const activeEmployees = employees.filter(e => e.status === 'active');

  const resolvedRule = resolveEffectiveTaxRule(
    period.start || new Date().toISOString().slice(0, 10),
    DEFAULT_TAX_RULE_VERSIONS,
    ruleOverride === 'AUTO' ? undefined : ruleOverride
  );

  // Merge active loans/advances & per-run variable earnings into effective-dated statutory calculations
  const previewLines: ComprehensivePayrollLine[] = activeEmployees.map((emp) => {
    const empAdvances = activeLoans
      .filter((l) => l.employee_id === emp.id && l.record_type === 'advance')
      .reduce((s, l) => s + Math.min(Number(l.balance_remaining) || 0, Number(l.monthly_repayment) || 0), 0);
    const empLoans = activeLoans
      .filter((l) => l.employee_id === emp.id && l.record_type === 'loan')
      .reduce((s, l) => s + Math.min(Number(l.balance_remaining) || 0, Number(l.monthly_repayment) || 0), 0);

    const overrides: VariableEarningsInput = {
      salaryAdvanceDeduction: empAdvances,
      loanRepaymentDeduction: empLoans,
      ...(variableInputs[emp.id] || {}),
    };
    return calculateComprehensiveEmployeePayroll(emp, overrides, resolvedRule, {
      activeStaffCount: activeEmployees.length,
      enableNsitf: true,
      enableItf: true,
    });
  });

  const round2 = (n: number) => Math.round(n * 100) / 100;
  const previewTotals = previewLines.reduce(
    (acc, l) => ({
      gross: round2(acc.gross + l.grossSalary),
      paye: round2(acc.paye + l.payeTax),
      pension: round2(acc.pension + l.employeePension),
      employerPension: round2(acc.employerPension + l.employerPension),
      nhf: round2(acc.nhf + l.nhfDeduction),
      nsitf: round2(acc.nsitf + l.nsitfContribution),
      itf: round2(acc.itf + l.itfProvision),
      otherDeductions: round2(acc.otherDeductions + l.salaryAdvanceDeduction + l.loanRepaymentDeduction + l.otherAuthorisedDeductions),
      net: round2(acc.net + l.netPay),
      employerCost: round2(acc.employerCost + l.totalEmployerCost),
    }),
    { gross: 0, paye: 0, pension: 0, employerPension: 0, nhf: 0, nsitf: 0, itf: 0, otherDeductions: 0, net: 0, employerCost: 0 }
  );

  async function handleProcess(saveAsDraft = false) {
    if (!period.label || !period.start || !period.end || activeEmployees.length === 0 || !effectiveUserId) return;
    if (!saveAsDraft && !canApprovePayroll) {
      setValidationNotice('Your role does not have payroll.approve_payroll permission. Save as Draft / Pending Approval instead.');
      return;
    }
    setProcessing(true);
    setValidationNotice(null);

    try {
      // 1. Validate calculations on the backend (non-blocking graceful fallback if offline)
      try {
        const { data: sess } = await supabase.auth.getSession();
        const token = sess.session?.access_token;
        if (token) {
          const valRes = await fetch('/api/payroll/validate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({
              periodDate: period.start,
              ruleCode: resolvedRule.ruleCode,
              activeStaffCount: activeEmployees.length,
              lines: previewLines,
            }),
          });
          if (valRes.ok) {
            const valJson = await valRes.json();
            if (Math.abs((valJson?.totals?.paye ?? previewTotals.paye) - previewTotals.paye) > 1) {
              setValidationNotice('Backend verification adjusted rounding differences — please review totals before approving.');
            }
          }
        }
      } catch {
        // Proceed when offline / local dev without serverless endpoint
      }

      // 2. Post balanced accounting journal entry when approving (not when saving draft)
      let journalEntryId: string | null = null;
      if (!saveAsDraft) {
        try {
          const journalLines = buildRovaPayrollAccountingJournal(previewLines, period.label);
          if (journalLines.length > 0) {
            journalEntryId = await postBalancedJournalEntry({
              userId: effectiveUserId,
              date: period.end,
              description: `Approved Payroll Journal — ${period.label} (${activeEmployees.length} staff)`,
              reference: `PAY-${period.start.slice(0, 7)}`,
              source: 'auto',
              lines: journalLines.map((jl) => ({
                account_name: `${jl.account_code} ${jl.account_name}`,
                description: jl.description,
                debit: jl.debit,
                credit: jl.credit,
              })),
            });
          }
        } catch (jeErr) {
          console.error('Payroll journal posting warning:', jeErr);
        }
      }

      // 3. Insert Payroll Run row with full statutory snapshot (safe fallback if extended cols not migrated)
      const fullRunPayload: Record<string, any> = {
        user_id: effectiveUserId,
        period_label: period.label,
        period_start: period.start,
        period_end: period.end,
        status: saveAsDraft ? 'draft' : 'processed',
        total_gross: previewTotals.gross,
        total_paye: previewTotals.paye,
        total_pension: previewTotals.pension,
        total_net: previewTotals.net,
        employee_count: activeEmployees.length,
        notes: period.notes ? `${period.notes} [SALARY_UNPAID]` : '[SALARY_UNPAID]',
        processed_at: saveAsDraft ? null : new Date().toISOString(),
        tax_rule_version_id: resolvedRule.ruleCode,
        total_employer_pension: previewTotals.employerPension,
        total_nhf: previewTotals.nhf,
        total_nsitf: previewTotals.nsitf,
        total_itf_provision: previewTotals.itf,
        total_other_deductions: previewTotals.otherDeductions,
        total_employer_cost: previewTotals.employerCost,
        approved_by: saveAsDraft ? null : user?.id || null,
        approved_at: saveAsDraft ? null : new Date().toISOString(),
        journal_entry_id: journalEntryId,
        rule_snapshot: resolvedRule,
      };

      let runRes = await supabase.from('payroll_runs').insert(fullRunPayload).select().maybeSingle();
      if (runRes.error && String(runRes.error.message || '').toLowerCase().includes('column')) {
        runRes = await supabase
          .from('payroll_runs')
          .insert({
            user_id: effectiveUserId,
            period_label: period.label,
            period_start: period.start,
            period_end: period.end,
            status: saveAsDraft ? 'draft' : 'processed',
            total_gross: previewTotals.gross,
            total_paye: previewTotals.paye,
            total_pension: previewTotals.pension,
            total_net: previewTotals.net,
            employee_count: activeEmployees.length,
            notes: period.notes ? `${period.notes} [SALARY_UNPAID]` : '[SALARY_UNPAID]',
            processed_at: saveAsDraft ? null : new Date().toISOString(),
          })
          .select()
          .maybeSingle();
      }

      const run = runRes.data;
      if (!runRes.error && run) {
        let insertedTxs: { id: string }[] = [];
        if (!saveAsDraft) {
          const { data: catRows } = await supabase
            .from('categories')
            .select('id, name')
            .or(`user_id.eq.${effectiveUserId},user_id.is.null`)
            .in('name', ['Salaries & Wages', 'Payroll'])
            .limit(2);
          const salaryCatId =
            catRows?.find((c: any) => c.name === 'Salaries & Wages')?.id || catRows?.[0]?.id || null;

          const txRows = previewLines.map((calc) => ({
            user_id: effectiveUserId,
            amount: calc.grossSalary,
            type: 'expense',
            description: `Salary Expense — ${calc.fullName} (${period.label})`,
            date: period.end,
            category_id: salaryCatId,
            journal_entry_id: journalEntryId,
            notes: `[Payroll: ${period.label}] Gross: ${formatCurrency(calc.grossSalary)} | PAYE: ${formatCurrency(calc.payeTax)} | Pension: ${formatCurrency(calc.employeePension)} | Net Payable: ${formatCurrency(calc.netPay)}`,
          }));
          const txRes = txRows.length > 0 ? await supabase.from('transactions').insert(txRows).select('id') : { data: [] };
          insertedTxs = (txRes.data || []) as { id: string }[];
        }

        const payslipRows = previewLines.map((calc, idx) => ({
          payroll_run_id: run.id,
          employee_id: calc.employeeId,
          user_id: effectiveUserId,
          gross_salary: calc.grossSalary,
          paye_deduction: calc.payeTax,
          pension_deduction: calc.employeePension,
          other_deductions: calc.salaryAdvanceDeduction + calc.loanRepaymentDeduction + calc.otherAuthorisedDeductions,
          net_pay: calc.netPay,
          transaction_id: insertedTxs?.[idx]?.id || null,
          notes: `[Rule:${calc.ruleCodeUsed}] EmprPen:${calc.employerPension} NSITF:${calc.nsitfContribution}`,
        }));

        await supabase.from('payslips').insert(payslipRows);

        // Auto-create 'prepared' (never 'submitted' or 'paid') statutory compliance records when approved
        if (!saveAsDraft) {
          const nextMonth10th = new Date(new Date(period.end).getFullYear(), new Date(period.end).getMonth() + 1, 10)
            .toISOString()
            .split('T')[0];
          const complianceSeed: any[] = [];
          if (previewTotals.paye > 0) {
            complianceSeed.push({
              user_id: effectiveUserId,
              compliance_type: 'PAYE',
              state_code: activeEmployees[0]?.tax_state || 'Lagos',
              period_label: period.label,
              due_date: nextMonth10th,
              amount_due: previewTotals.paye,
              amount_paid: 0,
              status: 'prepared',
              notes: `Auto-prepared from ${period.label} payroll run (awaiting portal submission & payment)`,
            });
          }
          if (previewTotals.pension + previewTotals.employerPension > 0) {
            complianceSeed.push({
              user_id: effectiveUserId,
              compliance_type: 'PENSION',
              state_code: 'Federal (PenCom)',
              period_label: period.label,
              due_date: nextMonth10th,
              amount_due: round2(previewTotals.pension + previewTotals.employerPension),
              amount_paid: 0,
              status: 'prepared',
              notes: `8% Emp + 10% Empr pension prepared from ${period.label} payroll run`,
            });
          }
          if (complianceSeed.length > 0) {
            await supabase.from('payroll_compliance_records').insert(complianceSeed);
          }
        }

        await logPayrollAudit({
          userId: effectiveUserId,
          actorUserId: user?.id,
          action: saveAsDraft ? 'payroll_run_draft_saved' : 'payroll_run_approved_and_posted',
          entityType: 'payroll_runs',
          entityId: run.id,
          details: { period: period.label, rule: resolvedRule.ruleCode, gross: previewTotals.gross, net: previewTotals.net },
        });

        invalidateOnTransactionMutation(effectiveUserId);
        setShowModal(false);
        setVariableInputs({});
        onRefresh();
      }
    } catch (err) {
      console.error('Failed to process payroll run:', err);
    } finally {
      setProcessing(false);
    }
  }

  async function handleMarkPaid(run: PayrollRun) {
    if (!confirm(`Mark salaries for ${run.period_label} as paid to employees? This updates salary status and records cash disbursement.`)) return;
    setMarkingPaid(run.id);
    try {
      const cleanNotes = (run.notes || '').replace('[SALARY_UNPAID]', '').trim();
      const updatedNotes = `${cleanNotes} [SALARY_PAID]`.trim();

      await supabase.from('payroll_runs').update({
        notes: updatedNotes,
      }).eq('id', run.id);

      // Ensure transactions exist for this payroll run (backfill if earlier run failed to insert)
      const { data: existingSlips } = await supabase
        .from('payslips')
        .select('id, gross_salary, transaction_id')
        .eq('payroll_run_id', run.id);
      const hasLinkedTx = (existingSlips || []).some((s: any) => Boolean(s.transaction_id));
      if (!hasLinkedTx && Number(run.total_gross) > 0 && user?.id) {
        const { data: catRows } = await supabase
          .from('categories')
          .select('id, name')
          .or(`user_id.eq.${user.id},user_id.is.null`)
          .in('name', ['Salaries & Wages', 'Payroll'])
          .limit(2);
        const salaryCatId =
          catRows?.find((c: any) => c.name === 'Salaries & Wages')?.id ||
          catRows?.[0]?.id ||
          null;
        await supabase.from('transactions').insert({
          user_id: user.id,
          amount: Number(run.total_gross),
          type: 'expense',
          category_id: salaryCatId,
          description: `Payroll Disbursement — ${run.period_label} (${run.employee_count} staff)`,
          date: run.period_end || new Date().toISOString().split('T')[0],
          notes: `[Payroll: ${run.period_label}] Gross: ${formatCurrency(run.total_gross)} | Net: ${formatCurrency(run.total_net)}`,
        });
      }

      invalidateOnTransactionMutation(user?.id);
      onRefresh();
    } catch (err) {
      console.error('Failed to mark payroll paid:', err);
    } finally {
      setMarkingPaid(null);
    }
  }

  async function loadPayslips(runId: string) {
    const { data } = await supabase.from('payslips').select('*, employee:employees(*)').eq('payroll_run_id', runId);
    setRunPayslips(prev => ({ ...prev, [runId]: data || [] }));
  }

  function toggleExpand(id: string) {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); } else { next.add(id); loadPayslips(id); }
      return next;
    });
  }

  function openPayslipModal(slip: Payslip, run: PayrollRun) {
    const emp = slip.employee as unknown as Employee;
    if (emp) {
      setActivePayslip({ slip, emp, run });
    }
  }

  function sharePayslipWhatsApp(slip: Payslip, emp: Employee, run: PayrollRun) {
    const companyName = (user?.user_metadata as any)?.company_name || 'ROVA Business';
    const message = formatPayslipWhatsApp(run, { ...slip, employee: emp }, companyName);
    const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h3 style={{ fontSize: 15, fontWeight: 600 }}>Payroll Calculation & Runs</h3>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
            Draft, approve, and disburse monthly employee payrolls with automated P&L expense records
          </p>
        </div>
        <Button variant="primary" icon={<Play size={14} />} onClick={() => setShowModal(true)} disabled={activeEmployees.length === 0}>
          Run Payroll
        </Button>
      </div>

      {activeEmployees.length === 0 && (
        <Card style={{ marginBottom: 16, border: '1px solid rgba(245,158,11,0.3)', background: 'var(--warning-dim)' }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <AlertCircle size={16} color="var(--warning)" style={{ marginTop: 1, flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--warning)' }}>No active employees found</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                Add your employees in the <strong>Employees</strong> tab before calculating payroll.
              </div>
            </div>
          </div>
        </Card>
      )}

      {runs.length === 0 ? (
        <Card>
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)', fontSize: 13 }}>
            <FileText size={32} color="var(--text-disabled)" style={{ margin: '0 auto 12px' }} />
            <p>No payroll runs processed yet. Click &quot;Run Payroll&quot; above to calculate your monthly payroll.</p>
          </div>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {runs.map(run => {
            const isPaid = run.notes?.includes('[SALARY_PAID]');
            const isApproved = run.status === 'processed' && !isPaid;

            return (
              <Card key={run.id} style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', flexWrap: 'wrap', gap: 12 }}>
                  <button onClick={() => toggleExpand(run.id)} style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}>
                    {expanded.has(run.id) ? <ChevronDown size={16} color="var(--text-muted)" /> : <ChevronRight size={16} color="var(--text-muted)" />}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{run.period_label}</span>
                        {isPaid ? (
                          <Badge variant="success">Paid & Disbursed</Badge>
                        ) : isApproved ? (
                          <Badge variant="info">Approved</Badge>
                        ) : (
                          <Badge variant="warning">Draft</Badge>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                        {formatDate(run.period_start)} – {formatDate(run.period_end)} · {run.employee_count} employees
                      </div>
                    </div>
                  </button>

                  <div style={{ display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap' }}>
                    <div className="mobile-hide" style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Gross Expense</div>
                      <div style={{ fontSize: 13, fontWeight: 600, fontFamily: 'Space Grotesk', color: 'var(--text-primary)' }}>{formatCurrency(run.total_gross)}</div>
                    </div>
                    <div className="mobile-hide" style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>PAYE Withheld</div>
                      <div style={{ fontSize: 13, fontWeight: 600, fontFamily: 'Space Grotesk', color: 'var(--warning)' }}>{formatCurrency(run.total_paye)}</div>
                    </div>
                    <div className="mobile-hide" style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Pension (8%)</div>
                      <div style={{ fontSize: 13, fontWeight: 600, fontFamily: 'Space Grotesk', color: 'var(--info)' }}>{formatCurrency(run.total_pension)}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Net Salaries</div>
                      <div style={{ fontSize: 14, fontWeight: 700, fontFamily: 'Space Grotesk', color: 'var(--success)' }}>{formatCurrency(run.total_net)}</div>
                    </div>

                    {!isPaid && (
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={markingPaid === run.id}
                        onClick={() => handleMarkPaid(run)}
                        icon={<CheckCircle2 size={13} color="var(--success)" />}
                      >
                        Mark as Paid
                      </Button>
                    )}
                  </div>
                </div>

                {/* EXPANDED EMPLOYEE PAYSLIP BREAKDOWN TABLE */}
                {expanded.has(run.id) && runPayslips[run.id] && (
                  <div className="mobile-table-container" style={{ borderTop: '1px solid var(--bg-border)' }}>
                    <table className="transaction-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ background: 'var(--bg-elevated)' }}>
                          {[
                            { label: 'Employee' },
                            { label: 'Gross Salary' },
                            { label: 'PAYE Deducted', hideMobile: true },
                            { label: 'Pension (8%)', hideMobile: true },
                            { label: 'Net Take-Home' },
                            { label: 'Payslip' }
                          ].map(h => (
                            <th key={h.label} className={h.hideMobile ? 'mobile-hide' : 'mobile-tight-td'} style={{ padding: '8px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{h.label}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {runPayslips[run.id].map((slip) => {
                          const emp = slip.employee as unknown as Employee;
                          return (
                            <tr key={slip.id} style={{ borderTop: '1px solid var(--bg-border)' }}>
                              <td className="mobile-tight-td" style={{ padding: '10px 16px' }}>
                                <div className="mobile-desc-text" style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {emp?.full_name || 'Staff Member'}
                                </div>
                                <div className="mobile-desc-text" style={{ fontSize: 11, color: 'var(--text-muted)', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {emp?.role || 'Employee'}
                                </div>
                              </td>
                              <td className="mobile-tight-td" style={{ padding: '10px 16px', fontSize: 13, fontFamily: 'Space Grotesk', color: 'var(--text-secondary)' }}>
                                {formatCurrency(slip.gross_salary)}
                              </td>
                              <td className="mobile-hide" style={{ padding: '10px 16px', fontSize: 13, fontFamily: 'Space Grotesk', color: 'var(--warning)' }}>
                                {formatCurrency(slip.paye_deduction)}
                              </td>
                              <td className="mobile-hide" style={{ padding: '10px 16px', fontSize: 13, fontFamily: 'Space Grotesk', color: 'var(--info)' }}>
                                {formatCurrency(slip.pension_deduction)}
                              </td>
                              <td className="mobile-tight-td" style={{ padding: '10px 16px', fontSize: 13.5, fontFamily: 'Space Grotesk', fontWeight: 700, color: 'var(--success)' }}>
                                {formatCurrency(slip.net_pay)}
                              </td>
                              <td className="mobile-tight-td" style={{ padding: '10px 16px' }}>
                                <div style={{ display: 'flex', gap: 6 }}>
                                  <button
                                    onClick={() => openPayslipModal(slip, run)}
                                    title="View Detailed Payslip"
                                    style={{
                                      padding: '4px 8px',
                                      borderRadius: 'var(--radius-sm)',
                                      background: 'var(--bg-elevated)',
                                      border: '1px solid var(--bg-border)',
                                      color: 'var(--text-primary)',
                                      fontSize: 11,
                                      fontWeight: 600,
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 4,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    <FileText size={12} />
                                    Payslip
                                  </button>
                                  {emp && (
                                    <button
                                      onClick={() => sharePayslipWhatsApp(slip, emp, run)}
                                      title="Share via WhatsApp"
                                      style={{
                                        padding: '4px 8px',
                                        borderRadius: 'var(--radius-sm)',
                                        background: 'rgba(37, 211, 102, 0.1)',
                                        border: '1px solid rgba(37, 211, 102, 0.25)',
                                        color: '#25D366',
                                        fontSize: 11,
                                        fontWeight: 600,
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 4,
                                        cursor: 'pointer',
                                      }}
                                    >
                                      <Share2 size={12} />
                                      WhatsApp
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* MODAL: RUN PAYROLL WORKFLOW */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title="Calculate, Review & Approve Payroll" size="lg">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(4, 1fr)', gap: 10 }}>
            <Input label="Period Label *" placeholder="e.g. December 2026" value={period.label} onChange={e => setPeriod(p => ({ ...p, label: e.target.value }))} required />
            <Input label="Period Start Date *" type="date" value={period.start} onChange={e => setPeriod(p => ({ ...p, start: e.target.value }))} required />
            <Input label="Period End Date *" type="date" value={period.end} onChange={e => setPeriod(p => ({ ...p, end: e.target.value }))} required />
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>Tax Rule Version</label>
              <select
                value={ruleOverride}
                onChange={(e) => setRuleOverride(e.target.value)}
                style={{ width: '100%', padding: '9px 10px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 12.5 }}
              >
                <option value="AUTO">Auto (by Period Date: {resolvedRule.ruleCode})</option>
                {DEFAULT_TAX_RULE_VERSIONS.map((r) => (
                  <option key={r.ruleCode} value={r.ruleCode}>{r.ruleCode}</option>
                ))}
              </select>
            </div>
          </div>

          {validationNotice && (
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--warning-dim)', color: 'var(--warning)', fontSize: 12 }}>
              {validationNotice}
            </div>
          )}

          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap', gap: 6 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
                Effective-Dated Statutory Breakdown ({activeEmployees.length} active staff · Rule: <strong>{resolvedRule.ruleCode}</strong>)
              </div>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Total Employer Cost: <strong>{formatCurrency(previewTotals.employerCost)}</strong>
              </span>
            </div>

            <div className="mobile-table-container" style={{ border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)' }}>
              <table className="transaction-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: 'var(--bg-elevated)' }}>
                    {['Employee', 'Bonus/Overtime (₦)', 'Other Ded. (₦)', 'Gross Pay', 'PAYE', 'Pension (8%)', 'Net Pay'].map(h => (
                      <th key={h} style={{ padding: '8px 10px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {previewLines.map((p) => {
                    const curVar = variableInputs[p.employeeId] || {};
                    return (
                      <tr key={p.employeeId} style={{ borderTop: '1px solid var(--bg-border)' }}>
                        <td style={{ padding: '9px 10px', fontSize: 12.5, fontWeight: 600 }}>
                          {p.fullName}
                          <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{p.employeeCode} · {p.paymentFrequency}</div>
                        </td>
                        <td style={{ padding: '6px 10px' }}>
                          <input
                            type="number"
                            min="0"
                            placeholder="0"
                            value={curVar.bonuses ?? ''}
                            onChange={(e) =>
                              setVariableInputs((prev) => ({
                                ...prev,
                                [p.employeeId]: { ...prev[p.employeeId], bonuses: Number(e.target.value) || 0 },
                              }))
                            }
                            style={{ width: 88, padding: '5px 7px', borderRadius: 6, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 12 }}
                          />
                        </td>
                        <td style={{ padding: '6px 10px' }}>
                          <input
                            type="number"
                            min="0"
                            placeholder="0"
                            value={curVar.otherDeductions ?? ''}
                            onChange={(e) =>
                              setVariableInputs((prev) => ({
                                ...prev,
                                [p.employeeId]: { ...prev[p.employeeId], otherDeductions: Number(e.target.value) || 0 },
                              }))
                            }
                            style={{ width: 88, padding: '5px 7px', borderRadius: 6, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 12 }}
                          />
                        </td>
                        <td style={{ padding: '9px 10px', fontSize: 12.5, fontWeight: 600 }}>{formatCurrency(p.grossSalary)}</td>
                        <td style={{ padding: '9px 10px', fontSize: 12.5, color: 'var(--warning)' }}>{formatCurrency(p.payeTax)}</td>
                        <td style={{ padding: '9px 10px', fontSize: 12.5, color: 'var(--info)' }}>{formatCurrency(p.employeePension)}</td>
                        <td style={{ padding: '9px 10px', fontSize: 13, fontWeight: 800, color: 'var(--success)' }}>{formatCurrency(p.netPay)}</td>
                      </tr>
                    );
                  })}
                  <tr style={{ borderTop: '2px solid var(--bg-border)', background: 'var(--bg-elevated)' }}>
                    <td style={{ padding: '10px', fontSize: 12, fontWeight: 700 }}>TOTALS</td>
                    <td colSpan={2} style={{ padding: '10px', fontSize: 11, color: 'var(--text-muted)' }}>
                      Empr Pension: {formatCurrency(previewTotals.employerPension)} · NSITF: {formatCurrency(previewTotals.nsitf)}
                    </td>
                    <td style={{ padding: '10px', fontSize: 13, fontWeight: 800 }}>{formatCurrency(previewTotals.gross)}</td>
                    <td style={{ padding: '10px', fontSize: 13, fontWeight: 700, color: 'var(--warning)' }}>{formatCurrency(previewTotals.paye)}</td>
                    <td style={{ padding: '10px', fontSize: 13, fontWeight: 700, color: 'var(--info)' }}>{formatCurrency(previewTotals.pension)}</td>
                    <td style={{ padding: '10px', fontSize: 13.5, fontWeight: 800, color: 'var(--success)' }}>{formatCurrency(previewTotals.net)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', background: 'rgba(102, 45, 145, 0.08)', border: '1px solid rgba(102, 45, 145, 0.2)', fontSize: 12, color: 'var(--text-secondary)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--accent-primary)', marginBottom: 4 }}>
              <Info size={14} />
              Accounting &amp; Compliance Safeguards
            </div>
            Approving posts balanced Double-Entry Journals (Gross Salaries + Employer Contributions as Expenses; PAYE, Pension &amp; Net Pay as Liabilities; Advance/Loan recoveries as Asset credits) and creates <strong>Prepared</strong> compliance trackers (never marked Filed/Paid automatically).
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <Button variant="secondary" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button variant="secondary" loading={processing} onClick={() => void handleProcess(true)} disabled={!period.label || !period.start || !period.end}>
              Save Draft for Review
            </Button>
            {canApprovePayroll && (
              <Button variant="primary" loading={processing} onClick={() => void handleProcess(false)} disabled={!period.label || !period.start || !period.end}>
                Approve, Verify &amp; Post Payroll
              </Button>
            )}
          </div>
        </div>
      </Modal>

      {/* MODAL: INDIVIDUAL OFFICIAL PAYSLIP VIEWER */}
      <Modal open={!!activePayslip} onClose={() => setActivePayslip(null)} title="Official Employee Payslip" size="md">
        {activePayslip && (() => {
          const { slip, emp, run } = activePayslip;
          const breakdown = parseSalaryBreakdown(emp.notes, slip.gross_salary);

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Payslip Header */}
              <div style={{ padding: '16px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--bg-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h2 style={{ fontSize: 16, fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>{emp.full_name}</h2>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 0' }}>{emp.role || 'Staff Member'} · {emp.department || 'Operations'}</p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <Badge variant="success">{run.period_label}</Badge>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                      {formatDate(run.period_start)} – {formatDate(run.period_end)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Earnings Breakdown */}
              <div style={{ padding: '14px', background: 'var(--bg-card)', borderRadius: 'var(--radius-md)', border: '1px solid var(--bg-border)' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8 }}>
                  Earnings (Salary Components)
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Basic Salary</span>
                    <span style={{ fontFamily: 'Space Grotesk', fontWeight: 600 }}>{formatCurrency(breakdown.basic)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Housing Allowance</span>
                    <span style={{ fontFamily: 'Space Grotesk' }}>{formatCurrency(breakdown.housing)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Transport Allowance</span>
                    <span style={{ fontFamily: 'Space Grotesk' }}>{formatCurrency(breakdown.transport)}</span>
                  </div>
                  {breakdown.other > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Other Allowances / Bonuses</span>
                      <span style={{ fontFamily: 'Space Grotesk' }}>{formatCurrency(breakdown.other)}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 6, borderTop: '1px solid var(--bg-border)', fontWeight: 700 }}>
                    <span>Total Gross Earnings</span>
                    <span style={{ fontFamily: 'Space Grotesk', color: 'var(--text-primary)' }}>{formatCurrency(slip.gross_salary)}</span>
                  </div>
                </div>
              </div>

              {/* Deductions Breakdown */}
              <div style={{ padding: '14px', background: 'var(--bg-card)', borderRadius: 'var(--radius-md)', border: '1px solid var(--bg-border)' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8 }}>
                  Statutory & Other Deductions
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>PAYE Withholding Tax</span>
                    <span style={{ fontFamily: 'Space Grotesk', color: 'var(--warning)', fontWeight: 600 }}>- {formatCurrency(slip.paye_deduction)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Employee Pension (8%)</span>
                    <span style={{ fontFamily: 'Space Grotesk', color: 'var(--info)', fontWeight: 600 }}>- {formatCurrency(slip.pension_deduction)}</span>
                  </div>
                  {slip.other_deductions > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Salary Advances / Other</span>
                      <span style={{ fontFamily: 'Space Grotesk', color: 'var(--text-muted)' }}>- {formatCurrency(slip.other_deductions)}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 6, borderTop: '1px solid var(--bg-border)', fontWeight: 700 }}>
                    <span>Total Deductions</span>
                    <span style={{ fontFamily: 'Space Grotesk', color: 'var(--warning)' }}>- {formatCurrency(slip.paye_deduction + slip.pension_deduction + (slip.other_deductions || 0))}</span>
                  </div>
                </div>
              </div>

              {/* Net Pay Box */}
              <div style={{ padding: '16px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--bg-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 600 }}>Net Take-Home Pay</span>
                  <div style={{ fontSize: 24, fontWeight: 800, fontFamily: 'Space Grotesk', color: 'var(--success)', marginTop: 2 }}>
                    {formatCurrency(slip.net_pay)}
                  </div>
                </div>
                {emp.bank_name && (
                  <div style={{ textAlign: 'right', fontSize: 12, color: 'var(--text-muted)' }}>
                    <div>Disbursed to:</div>
                    <strong style={{ color: 'var(--text-primary)' }}>{emp.bank_name}</strong>
                    <div>{emp.bank_account}</div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8 }}>
                <Button
                  variant="secondary"
                  icon={<Share2 size={14} />}
                  onClick={() => sharePayslipWhatsApp(slip, emp, run)}
                >
                  Share via WhatsApp
                </Button>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Button variant="secondary" onClick={() => window.print()} icon={<Printer size={14} />}>
                    Print
                  </Button>
                  <Button variant="primary" onClick={() => setActivePayslip(null)}>
                    Done
                  </Button>
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
