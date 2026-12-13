/**
 * payrollDocumentGenerator.ts
 *
 * Complete data-driven Document Generation Engine for ROVA Employee, Payroll,
 * PAYE, Pension, Statutory Contributions, HR Administration, and Financial Reports.
 *
 * Produces:
 *  - Branded preview HTML (with print-to-PDF support)
 *  - Structured tabular rows for Excel (.xlsx) & CSV export
 *  - Traceability metadata (underlying employee IDs, run IDs, rule version)
 *  - Bulk generation (e.g. All-Staff Payslip Pack for a payroll run)
 */

import type { Employee, EmployeeLoanAdvance, PayrollComplianceRecord, PayrollRun } from './supabase';
import {
  buildRovaPayrollAccountingJournal,
  calculateComprehensiveEmployeePayroll,
  DEFAULT_TAX_RULE_VERSIONS,
  type ComprehensivePayrollLine,
  type TaxRuleVersion,
} from './payrollRuleEngine';
import { buildUniversalPayeDataset } from './payeTemplateEngine';
import { parseEmployeeTaxMeta } from './lirsExport';
import { formatCurrency } from './format';
import { downloadCSV, downloadExcelWorkbook } from './export';

export type DocCenterCategory =
  | 'employment'
  | 'payroll'
  | 'paye'
  | 'statutory'
  | 'hr'
  | 'financial';

export interface CompanyBranding {
  companyName: string;
  companyAddress: string;
  companyEmail?: string;
  companyPhone?: string;
  cacNumber?: string;
  tin?: string;
  signatoryName: string;
  signatoryTitle: string;
  logoUrl?: string;
}

export interface DocumentCatalogItem {
  id: string;
  category: DocCenterCategory;
  title: string;
  description: string;
  scope: 'employee' | 'company' | 'both';
  supportsExcel: boolean;
  supportsBulk?: boolean;
}

export interface GeneratedDocumentResult {
  docId: string;
  category: DocCenterCategory;
  title: string;
  periodLabel: string;
  docDate: string;
  html: string;
  tableHeaders?: string[];
  tableRows?: (string | number)[][];
  traceability: {
    ruleCode: string;
    employeeCount: number;
    employeeIds: string[];
    payrollRunId?: string | null;
    generatedAt: string;
  };
}

export const DOCUMENT_CATALOG: DocumentCatalogItem[] = [
  // A. Employment Documents (9)
  { id: 'emp_offer_letter', category: 'employment', title: 'Employment Offer Letter', description: 'Formal Nigerian offer of employment with compensation & start date.', scope: 'employee', supportsExcel: false },
  { id: 'emp_contract', category: 'employment', title: 'Employment Contract', description: 'Standard SME employment agreement aligned with Nigeria Labour Act.', scope: 'employee', supportsExcel: false },
  { id: 'emp_info_form', category: 'employment', title: 'Employee Information Form', description: 'Personal, bank, next-of-kin, TIN & pension onboarding record.', scope: 'employee', supportsExcel: false },
  { id: 'emp_biodata', category: 'employment', title: 'Employee Biodata Form', description: 'Structured personnel biodata sheet with emergency contact & address.', scope: 'employee', supportsExcel: false },
  { id: 'emp_id_card', category: 'employment', title: 'Employee ID Card', description: 'Printable ROVA-branded staff identification card.', scope: 'employee', supportsExcel: false },
  { id: 'emp_job_desc', category: 'employment', title: 'Job Description', description: 'Role specification, department, reporting line & responsibilities.', scope: 'employee', supportsExcel: false },
  { id: 'emp_nda', category: 'employment', title: 'Confidentiality Agreement', description: 'Non-disclosure & proprietary data protection undertaking.', scope: 'employee', supportsExcel: false },
  { id: 'emp_handbook', category: 'employment', title: 'Employee Handbook Template', description: 'SME workplace policies, working hours, leave & disciplinary rules.', scope: 'company', supportsExcel: false },
  { id: 'emp_onboarding', category: 'employment', title: 'Employee Onboarding Form', description: 'Day-1 HR, payroll, tax TIN & PFA onboarding checklist.', scope: 'employee', supportsExcel: false },

  // B. Payroll Documents (11)
  { id: 'pay_payslip', category: 'payroll', title: 'Individual Payslip (or Bulk All-Staff)', description: 'Detailed earnings, PAYE, Pension, NHF & Net Pay slip.', scope: 'both', supportsExcel: true, supportsBulk: true },
  { id: 'pay_register', category: 'payroll', title: 'Monthly Payroll Register', description: 'Line-by-line staff earnings, statutory deductions & net pay.', scope: 'company', supportsExcel: true },
  { id: 'pay_summary', category: 'payroll', title: 'Payroll Summary', description: 'Executive totals for Gross, PAYE, Pension, Net & Employer Cost.', scope: 'company', supportsExcel: true },
  { id: 'pay_bank_schedule', category: 'payroll', title: 'Salary Payment Schedule', description: 'Bank account transfer list with exact NUBAN & net salaries.', scope: 'company', supportsExcel: true },
  { id: 'pay_gross_to_net', category: 'payroll', title: 'Gross-to-Net Salary Computation', description: 'Step-by-step computation from Basic + Allowances down to Net Pay.', scope: 'company', supportsExcel: true },
  { id: 'pay_overtime', category: 'payroll', title: 'Overtime Schedule', description: 'Period overtime earnings by employee and department.', scope: 'company', supportsExcel: true },
  { id: 'pay_bonus_comm', category: 'payroll', title: 'Bonus & Commission Schedule', description: 'Variable bonuses, sales commissions & taxable benefits schedule.', scope: 'company', supportsExcel: true },
  { id: 'pay_deductions', category: 'payroll', title: 'Payroll Deduction Schedule', description: 'Itemised PAYE, Pension, NHF, Advances & Loan deductions.', scope: 'company', supportsExcel: true },
  { id: 'pay_journal', category: 'payroll', title: 'Payroll Journal', description: 'Balanced double-entry Debit/Credit journal for ROVA accounting.', scope: 'company', supportsExcel: true },
  { id: 'pay_reconciliation', category: 'payroll', title: 'Payroll Reconciliation Report', description: 'Compares active employee roster vs processed payroll run totals.', scope: 'company', supportsExcel: true },
  { id: 'pay_employer_cost', category: 'payroll', title: 'Employer Payroll Cost Report', description: 'Total Cost-to-Company including 10% Employer Pension, 1% NSITF & ITF.', scope: 'company', supportsExcel: true },

  // C. PAYE & Tax Returns (10)
  { id: 'paye_monthly_schedule', category: 'paye', title: 'Monthly PAYE Schedule', description: 'Standard Nigerian monthly employee PAYE remittance breakdown.', scope: 'company', supportsExcel: true },
  { id: 'paye_computation', category: 'paye', title: 'PAYE Computation Report', description: 'Effective-dated gross, reliefs, chargeable income & progressive bands.', scope: 'company', supportsExcel: true },
  { id: 'paye_remittance', category: 'paye', title: 'PAYE Remittance Schedule', description: 'PAYE amounts grouped by State IRS jurisdiction (due 10th).', scope: 'company', supportsExcel: true },
  { id: 'paye_form_h1', category: 'paye', title: 'Annual Employer PAYE Return (Form H1)', description: 'Annual employee income & PAYE summary schedule (due Jan 31).', scope: 'company', supportsExcel: true },
  { id: 'paye_form_h3', category: 'paye', title: 'Current-Year Payroll Return (Form H3)', description: 'Projected current-year staff emoluments & PAYE schedule.', scope: 'company', supportsExcel: true },
  { id: 'paye_tax_cert', category: 'paye', title: 'Employee Tax Deduction Certificate', description: 'Individual proof of PAYE deducted for employee personal filing.', scope: 'employee', supportsExcel: false },
  { id: 'paye_info_schedule', category: 'paye', title: 'Employee Tax Information Schedule', description: 'Roster of employee TINs, Payer IDs, tax states & nationalities.', scope: 'company', supportsExcel: true },
  { id: 'paye_reconciliation', category: 'paye', title: 'PAYE Reconciliation Report', description: 'Calculated PAYE liabilities vs actual remitted tax payments.', scope: 'company', supportsExcel: true },
  { id: 'paye_filing_summary', category: 'paye', title: 'PAYE Filing Summary', description: 'Summary cover sheet with manual portal filing checklist.', scope: 'company', supportsExcel: false },
  { id: 'paye_ack_record', category: 'paye', title: 'PAYE Filing Acknowledgement Record', description: 'Official tracking record storing state submission ref & date.', scope: 'company', supportsExcel: false },

  // D. Pension & Other Statutory Contributions (15)
  { id: 'stat_pension_schedule', category: 'statutory', title: 'Pension Contribution Schedule', description: 'Combined 8% employee + 10% employer PRA 2014 PFA schedule.', scope: 'company', supportsExcel: true },
  { id: 'stat_pension_reg', category: 'statutory', title: 'Employee Pension Registration Info', description: 'Staff RSA PIN & PFA directory for onboarding & compliance.', scope: 'company', supportsExcel: true },
  { id: 'stat_pension_empr', category: 'statutory', title: 'Employer Pension Contribution Report', description: '10% employer pension obligation breakdown by employee.', scope: 'company', supportsExcel: true },
  { id: 'stat_pension_emp', category: 'statutory', title: 'Employee Pension Deduction Report', description: '8% employee pension deductions withheld from salaries.', scope: 'company', supportsExcel: true },
  { id: 'stat_pension_remit', category: 'statutory', title: 'Pension Remittance Schedule', description: 'Total contributions grouped by PFA (due within 7 working days).', scope: 'company', supportsExcel: true },
  { id: 'stat_pension_recon', category: 'statutory', title: 'Pension Reconciliation Report', description: 'Compares accrued pension deductions vs remitted PFA totals.', scope: 'company', supportsExcel: true },
  { id: 'stat_pension_evidence', category: 'statutory', title: 'Pension Remittance Evidence Record', description: 'Remittance audit log recording payment ref & proof status.', scope: 'company', supportsExcel: false },
  { id: 'stat_group_life', category: 'statutory', title: 'Group Life Insurance Policy Record', description: 'Mandatory PRA minimum 3x annual total emolument cover tracker.', scope: 'company', supportsExcel: true },
  { id: 'stat_nhf_schedule', category: 'statutory', title: 'NHF Contribution Schedule', description: '2.5% of Basic Salary for opted-in staff earning ≥ minimum wage.', scope: 'company', supportsExcel: true },
  { id: 'stat_nhf_remit', category: 'statutory', title: 'NHF Remittance Schedule', description: 'Federal Mortgage Bank of Nigeria monthly remittance schedule.', scope: 'company', supportsExcel: true },
  { id: 'stat_nsitf_schedule', category: 'statutory', title: 'NSITF Employee Compensation Schedule', description: '1% employer ECA schedule across eligible payroll.', scope: 'company', supportsExcel: true },
  { id: 'stat_nsitf_comp', category: 'statutory', title: 'NSITF Contribution Computation', description: 'Detailed NSITF base & 1% employer liability computation.', scope: 'company', supportsExcel: true },
  { id: 'stat_itf_comp', category: 'statutory', title: 'ITF Contribution Computation', description: 'Annual 1% ITF applicability check (5+ staff or ≥ ₦50m turnover).', scope: 'company', supportsExcel: true },
  { id: 'stat_itf_return', category: 'statutory', title: 'ITF Contribution Return', description: 'Annual Industrial Training Fund summary return (due April 1).', scope: 'company', supportsExcel: true },
  { id: 'stat_hmo_record', category: 'statutory', title: 'Health Insurance (NHIS / HMO) Record', description: 'Staff NHIS/HMO deductions & annual health relief record.', scope: 'company', supportsExcel: true },

  // E. HR & Staff Administration (15)
  { id: 'hr_leave_form', category: 'hr', title: 'Leave Application Form', description: 'Printable employee annual, sick or casual leave request form.', scope: 'employee', supportsExcel: false },
  { id: 'hr_leave_approval', category: 'hr', title: 'Leave Approval Letter', description: 'Formal confirmation of approved leave dates & handover.', scope: 'employee', supportsExcel: false },
  { id: 'hr_attendance', category: 'hr', title: 'Attendance Register', description: 'Monthly printable staff attendance sign-in sheet.', scope: 'company', supportsExcel: true },
  { id: 'hr_timesheet', category: 'hr', title: 'Timesheet', description: 'Weekly/monthly employee work hours & overtime log sheet.', scope: 'employee', supportsExcel: true },
  { id: 'hr_overtime_form', category: 'hr', title: 'Overtime Approval Form', description: 'Authorisation form for pre-approved staff overtime hours.', scope: 'employee', supportsExcel: false },
  { id: 'hr_perf_review', category: 'hr', title: 'Performance Review Form', description: 'Structured SME quarterly/annual employee appraisal form.', scope: 'employee', supportsExcel: false },
  { id: 'hr_warning', category: 'hr', title: 'Warning Letter', description: 'Formal written warning notice with improvement expectations.', scope: 'employee', supportsExcel: false },
  { id: 'hr_disciplinary', category: 'hr', title: 'Disciplinary Report', description: 'HR disciplinary panel / incident documentation record.', scope: 'employee', supportsExcel: false },
  { id: 'hr_promotion', category: 'hr', title: 'Promotion Letter', description: 'Notification of new job title, reporting line & salary.', scope: 'employee', supportsExcel: false },
  { id: 'hr_increment', category: 'hr', title: 'Salary Increment Letter', description: 'Formal pay revision notice showing previous vs new salary.', scope: 'employee', supportsExcel: false },
  { id: 'hr_transfer', category: 'hr', title: 'Transfer Letter', description: 'Departmental or location redeployment notice.', scope: 'employee', supportsExcel: false },
  { id: 'hr_resignation_ack', category: 'hr', title: 'Resignation Acknowledgement', description: 'Written acceptance of staff resignation & last working day.', scope: 'employee', supportsExcel: false },
  { id: 'hr_termination', category: 'hr', title: 'Termination Letter', description: 'Formal notice of employment termination & settlement guide.', scope: 'employee', supportsExcel: false },
  { id: 'hr_exit_clearance', category: 'hr', title: 'Exit Clearance Form', description: 'Asset return, access revocation & finance clearance checklist.', scope: 'employee', supportsExcel: false },
  { id: 'hr_final_settlement', category: 'hr', title: 'Final Employee Settlement Computation', description: 'Earned pay minus loan/advance balances & statutory deductions.', scope: 'employee', supportsExcel: true },

  // F. Employee Financial Reports (12)
  { id: 'fin_salary_expense', category: 'financial', title: 'Total Salary Expense Report', description: 'Monthly & cumulative salary expenses posted to P&L.', scope: 'company', supportsExcel: true },
  { id: 'fin_cost_analysis', category: 'financial', title: 'Employee Cost Analysis', description: 'Per-employee Gross vs Employer Pension, NSITF & Total Cost.', scope: 'company', supportsExcel: true },
  { id: 'fin_departmental', category: 'financial', title: 'Departmental Payroll Report', description: 'Headcount, Gross & Employer Cost grouped by department.', scope: 'company', supportsExcel: true },
  { id: 'fin_out_salary', category: 'financial', title: 'Outstanding Salary Report', description: 'Approved payroll runs with unpaid net salaries.', scope: 'company', supportsExcel: true },
  { id: 'fin_out_paye', category: 'financial', title: 'Outstanding PAYE Report', description: 'Unremitted PAYE tax liabilities awaiting State IRS payment.', scope: 'company', supportsExcel: true },
  { id: 'fin_out_pension', category: 'financial', title: 'Outstanding Pension Report', description: 'Unremitted employee + employer pension contributions.', scope: 'company', supportsExcel: true },
  { id: 'fin_loan_register', category: 'financial', title: 'Employee Loan Register', description: 'Active & settled staff loans, monthly deductions & balances.', scope: 'company', supportsExcel: true },
  { id: 'fin_advance_register', category: 'financial', title: 'Staff Advance Register', description: 'Salary advances issued and recovery schedule.', scope: 'company', supportsExcel: true },
  { id: 'fin_benefits', category: 'financial', title: 'Employee Benefits Report', description: 'Housing, transport, utility, medical, pension & HMO benefits.', scope: 'company', supportsExcel: true },
  { id: 'fin_expense_journal', category: 'financial', title: 'Payroll Expense Journal', description: 'Accounting journal verifying deductions are liabilities, not double expenses.', scope: 'company', supportsExcel: true },
  { id: 'fin_liability_report', category: 'financial', title: 'Payroll Liability Report', description: 'Consolidated Salaries, PAYE, Pension & Statutory Payables.', scope: 'company', supportsExcel: true },
  { id: 'fin_annual_cost', category: 'financial', title: 'Annual Employee Cost Report', description: 'Projected 12-month payroll & statutory burden by employee.', scope: 'company', supportsExcel: true },
];

function escapeHtml(text: string | number | null | undefined): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function wrapDocumentHtml(params: {
  branding: CompanyBranding;
  title: string;
  subtitle: string;
  docDate: string;
  periodLabel: string;
  bodyHtml: string;
  traceNote: string;
}): string {
  const { branding, title, subtitle, docDate, periodLabel, bodyHtml, traceNote } = params;
  return `
    <div style="font-family: 'Helvetica Neue', Arial, sans-serif; color: #111827; max-width: 820px; margin: 0 auto; background: #ffffff; padding: 28px 32px; border-radius: 10px; border: 1px solid #e5e7eb;">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #7c3aed; padding-bottom: 16px; margin-bottom: 20px; gap: 16px;">
        <div style="display: flex; align-items: center; gap: 12px;">
          <img src="${escapeHtml(branding.logoUrl || '/rova-logo-transparent.png')}" alt="Logo" style="width: 40px; height: 40px; object-fit: contain;" onerror="this.style.display='none'" />
          <div>
            <div style="font-size: 20px; font-weight: 800; color: #111827;">${escapeHtml(branding.companyName)}</div>
            <div style="font-size: 11.5px; color: #4b5563;">${escapeHtml(branding.companyAddress || 'Lagos, Nigeria')}</div>
            ${branding.cacNumber || branding.tin ? `<div style="font-size: 11px; color: #6b7280;">${[branding.cacNumber ? `CAC: ${branding.cacNumber}` : '', branding.tin ? `TIN: ${branding.tin}` : ''].filter(Boolean).join(' · ')}</div>` : ''}
          </div>
        </div>
        <div style="text-align: right;">
          <div style="font-size: 16px; font-weight: 800; color: #5b21b6;">${escapeHtml(title)}</div>
          <div style="font-size: 12px; color: #4b5563; margin-top: 2px;">${escapeHtml(subtitle)}</div>
          <div style="font-size: 11px; color: #6b7280; margin-top: 4px;">Period: ${escapeHtml(periodLabel)} · Date: ${escapeHtml(docDate)}</div>
        </div>
      </div>

      ${bodyHtml}

      <div style="margin-top: 28px; padding-top: 14px; border-top: 1px solid #e5e7eb; display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px;">
        <div>
          <div style="font-size: 11.5px; font-weight: 700; color: #111827;">${escapeHtml(branding.signatoryName || 'Authorised Signatory')}</div>
          <div style="font-size: 11px; color: #6b7280;">${escapeHtml(branding.signatoryTitle || 'Director / HR Administration')}</div>
        </div>
        <div style="font-size: 10.5px; color: #9ca3af; text-align: right;">
          Generated by ROVA Payroll Engine · ${escapeHtml(traceNote)}
        </div>
      </div>
    </div>
  `;
}

function buildHtmlTable(headers: string[], rows: (string | number)[][], numericCols: Set<number> = new Set()): string {
  return `
    <table style="width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px;">
      <thead>
        <tr style="background: #f5f3ff; border-bottom: 2px solid #ddd6fe;">
          ${headers.map((h, idx) => `<th style="padding: 8px 10px; text-align: ${numericCols.has(idx) ? 'right' : 'left'}; font-size: 11px; font-weight: 700; color: #4c1d95;">${escapeHtml(h)}</th>`).join('')}
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (r) => `
          <tr style="border-bottom: 1px solid #f3f4f6;">
            ${r
              .map((cell, idx) => {
                const display = numericCols.has(idx) && typeof cell === 'number' ? formatCurrency(cell) : escapeHtml(cell);
                return `<td style="padding: 7px 10px; text-align: ${numericCols.has(idx) ? 'right' : 'left'}; color: #1f2937;">${display}</td>`;
              })
              .join('')}
          </tr>`
          )
          .join('')}
      </tbody>
    </table>
  `;
}

function buildSinglePayslipBody(
  emp: Employee,
  calc: ComprehensivePayrollLine,
  periodLabel: string
): string {
  const meta = parseEmployeeTaxMeta(emp.notes);
  return `
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 12px; background: #f9fafb; border-radius: 8px; font-size: 12px; margin-bottom: 14px;">
      <div>
        <div><strong>Employee Name:</strong> ${escapeHtml(emp.full_name)}</div>
        <div><strong>Employee ID:</strong> ${escapeHtml(calc.employeeCode)}</div>
        <div><strong>Role / Dept:</strong> ${escapeHtml(emp.role || 'Staff')} (${escapeHtml(emp.department || 'General')})</div>
        <div><strong>Tax State:</strong> ${escapeHtml(emp.tax_state || meta.stateOfResidence || 'Lagos')}</div>
      </div>
      <div>
        <div><strong>Bank &amp; Account:</strong> ${escapeHtml(emp.bank_name || '—')} · ${escapeHtml(emp.bank_account || '—')}</div>
        <div><strong>PFA &amp; RSA PIN:</strong> ${escapeHtml(emp.pfa_name || meta.pfa || '—')} · ${escapeHtml(emp.rsa_pin || meta.pensionPin || '—')}</div>
        <div><strong>TIN / Payer ID:</strong> ${escapeHtml(emp.tin || meta.jrbTaxId || meta.payerId || '—')}</div>
        <div><strong>Pay Period:</strong> ${escapeHtml(periodLabel)} (${escapeHtml(calc.ruleCodeUsed)})</div>
      </div>
    </div>

    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
      <div>
        <div style="font-size: 11px; font-weight: 800; color: #5b21b6; text-transform: uppercase; margin-bottom: 6px;">Earnings</div>
        ${buildHtmlTable(
          ['Component', 'Amount'],
          [
            ['Basic Salary', calc.basicSalary],
            ['Housing Allowance', calc.housingAllowance],
            ['Transport Allowance', calc.transportAllowance],
            ...(calc.utilityAllowance > 0 ? [['Utility Allowance', calc.utilityAllowance]] : []),
            ...(calc.medicalAllowance > 0 ? [['Medical Allowance', calc.medicalAllowance]] : []),
            ...(calc.otherAllowances > 0 ? [['Other Allowances', calc.otherAllowances]] : []),
            ...(calc.bonuses > 0 ? [['Bonuses', calc.bonuses]] : []),
            ...(calc.commissions > 0 ? [['Commissions', calc.commissions]] : []),
            ...(calc.overtimePay > 0 ? [['Overtime Pay', calc.overtimePay]] : []),
            ['Gross Pay', calc.grossSalary],
          ],
          new Set([1])
        )}
      </div>

      <div>
        <div style="font-size: 11px; font-weight: 800; color: #5b21b6; text-transform: uppercase; margin-bottom: 6px;">Deductions</div>
        ${buildHtmlTable(
          ['Component', 'Amount'],
          [
            [`PAYE Tax (${calc.ruleCodeUsed})`, calc.payeTax],
            ['Employee Pension (8%)', calc.employeePension],
            ...(calc.nhfDeduction > 0 ? [['NHF (2.5% of Basic)', calc.nhfDeduction]] : []),
            ...(calc.salaryAdvanceDeduction > 0 ? [['Salary Advance Recovery', calc.salaryAdvanceDeduction]] : []),
            ...(calc.loanRepaymentDeduction > 0 ? [['Loan Repayment', calc.loanRepaymentDeduction]] : []),
            ...(calc.otherAuthorisedDeductions > 0 ? [['Other Deductions', calc.otherAuthorisedDeductions]] : []),
            ['Total Deductions', calc.totalDeductions],
          ],
          new Set([1])
        )}
      </div>
    </div>

    <div style="margin-top: 14px; padding: 12px 16px; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; display: flex; justify-content: space-between; align-items: center;">
      <div>
        <strong style="color: #065f46; font-size: 13px;">NET TAKE-HOME SALARY</strong>
        <div style="font-size: 11px; color: #047857;">Employer Statutory Contributions (on top of Gross): Pension ${formatCurrency(calc.employerPension)} · NSITF ${formatCurrency(calc.nsitfContribution)}</div>
      </div>
      <div style="font-size: 20px; font-weight: 800; color: #065f46;">${formatCurrency(calc.netPay)}</div>
    </div>
  `;
}

export interface GenerateDocumentParams {
  docId: string;
  branding: CompanyBranding;
  employees: Employee[];
  selectedEmployeeId?: string;
  runs: PayrollRun[];
  selectedRun?: PayrollRun | null;
  loans?: EmployeeLoanAdvance[];
  complianceRecords?: PayrollComplianceRecord[];
  rule?: TaxRuleVersion;
  periodLabel?: string;
  docDate?: string;
  customFields?: {
    salaryRevisionPct?: number;
    leaveDays?: number;
    effectiveDate?: string;
    notes?: string;
  };
}

export function generatePayrollDocument(params: GenerateDocumentParams): GeneratedDocumentResult {
  const {
    docId,
    branding,
    employees,
    selectedEmployeeId,
    runs,
    selectedRun,
    loans = [],
    complianceRecords = [],
    rule = DEFAULT_TAX_RULE_VERSIONS[0],
    periodLabel = selectedRun?.period_label || new Date().toLocaleDateString('en-NG', { month: 'long', year: 'numeric' }),
    docDate = new Date().toISOString().slice(0, 10),
    customFields = {},
  } = params;

  const catalog = DOCUMENT_CATALOG.find((d) => d.id === docId) || DOCUMENT_CATALOG[0];
  const activeEmployees = employees.filter((e) => e.status === 'active');
  const staffList = activeEmployees.length > 0 ? activeEmployees : employees;
  const targetEmp = staffList.find((e) => e.id === selectedEmployeeId) || staffList[0];

  const companyCtx = { activeStaffCount: activeEmployees.length || 1, enableNsitf: true, enableItf: true };
  const calcs = staffList.map((e) => calculateComprehensiveEmployeePayroll(e, {}, rule, companyCtx));
  const targetCalc = targetEmp
    ? calcs.find((c) => c.employeeId === targetEmp.id) || calculateComprehensiveEmployeePayroll(targetEmp, {}, rule, companyCtx)
    : null;

  let bodyHtml = '';
  let tableHeaders: string[] | undefined;
  let tableRows: (string | number)[][] | undefined;

  // Bulk or Individual Payslip
  if (docId === 'pay_payslip') {
    if (!selectedEmployeeId && staffList.length > 0) {
      // Bulk generation for all active employees in one run
      bodyHtml = staffList
        .map((e, idx) => `
          <div style="${idx > 0 ? 'margin-top: 28px; padding-top: 24px; border-top: 2px dashed #d1d5db; page-break-before: always;' : ''}">
            ${buildSinglePayslipBody(e, calcs[idx], periodLabel)}
          </div>`)
        .join('');
    } else if (targetEmp && targetCalc) {
      bodyHtml = buildSinglePayslipBody(targetEmp, targetCalc, periodLabel);
    } else {
      bodyHtml = '<p>No active employee records found to generate payslip.</p>';
    }
    tableHeaders = ['Employee ID', 'Name', 'Basic', 'Housing', 'Transport', 'Gross', 'PAYE', 'Pension (8%)', 'NHF', 'Net Pay'];
    tableRows = calcs.map((c) => [c.employeeCode, c.fullName, c.basicSalary, c.housingAllowance, c.transportAllowance, c.grossSalary, c.payeTax, c.employeePension, c.nhfDeduction, c.netPay]);
  }
  // Tabular Payroll, PAYE, Statutory & Financial schedules
  else if (
    docId === 'pay_register' ||
    docId === 'pay_gross_to_net' ||
    docId === 'pay_summary' ||
    docId === 'pay_employer_cost' ||
    docId === 'fin_cost_analysis' ||
    docId === 'fin_annual_cost'
  ) {
    const isAnnual = docId === 'fin_annual_cost';
    const mult = isAnnual ? 12 : 1;
    tableHeaders = ['Employee ID', 'Staff Name', 'Department', 'Gross Pay', 'PAYE', 'Emp Pension (8%)', 'Net Pay', 'Empr Pension (10%)', 'NSITF (1%)', 'Total Cost'];
    tableRows = calcs.map((c, idx) => [
      c.employeeCode,
      c.fullName,
      staffList[idx]?.department || 'General',
      Math.round(c.grossSalary * mult),
      Math.round(c.payeTax * mult),
      Math.round(c.employeePension * mult),
      Math.round(c.netPay * mult),
      Math.round(c.employerPension * mult),
      Math.round(c.nsitfContribution * mult),
      Math.round(c.totalEmployerCost * mult),
    ]);
    bodyHtml = buildHtmlTable(tableHeaders, tableRows, new Set([3, 4, 5, 6, 7, 8, 9]));
  } else if (docId === 'pay_bank_schedule' || docId === 'fin_out_salary') {
    tableHeaders = ['Staff Name', 'Employee ID', 'Bank Name', 'Account Number', 'Net Salary Payable'];
    tableRows = staffList.map((e, i) => [e.full_name, calcs[i].employeeCode, e.bank_name || '—', e.bank_account || '—', calcs[i].netPay]);
    bodyHtml = buildHtmlTable(tableHeaders, tableRows, new Set([4]));
  } else if (docId === 'pay_overtime' || docId === 'pay_bonus_comm' || docId === 'fin_benefits') {
    tableHeaders = ['Staff Name', 'Basic', 'Housing', 'Transport', 'Utility & Medical', 'Other Allowances', 'Overtime/Bonus'];
    tableRows = calcs.map((c) => [
      c.fullName,
      c.basicSalary,
      c.housingAllowance,
      c.transportAllowance,
      c.utilityAllowance + c.medicalAllowance,
      c.otherAllowances,
      c.overtimePay + c.bonuses + c.commissions,
    ]);
    bodyHtml = buildHtmlTable(tableHeaders, tableRows, new Set([1, 2, 3, 4, 5, 6]));
  } else if (docId === 'pay_deductions') {
    tableHeaders = ['Staff Name', 'PAYE Tax', 'Employee Pension (8%)', 'NHF (2.5%)', 'Advances/Loans', 'Other', 'Total Deductions'];
    tableRows = calcs.map((c) => [c.fullName, c.payeTax, c.employeePension, c.nhfDeduction, c.salaryAdvanceDeduction + c.loanRepaymentDeduction, c.otherAuthorisedDeductions, c.totalDeductions]);
    bodyHtml = buildHtmlTable(tableHeaders, tableRows, new Set([1, 2, 3, 4, 5, 6]));
  } else if (docId === 'pay_journal' || docId === 'fin_expense_journal') {
    const journal = buildRovaPayrollAccountingJournal(calcs, periodLabel);
    tableHeaders = ['Account Code', 'Account Name', 'Description', 'Debit (₦)', 'Credit (₦)'];
    tableRows = journal.map((j) => [j.account_code, j.account_name, j.description, j.debit, j.credit]);
    bodyHtml = `<p style="font-size:12px;color:#4b5563;">Balanced double-entry payroll journal ensuring employee tax & pension withholdings are classified as Liabilities (not extra expenses).</p>` +
      buildHtmlTable(tableHeaders, tableRows, new Set([3, 4]));
  } else if (docId === 'pay_reconciliation' || docId === 'paye_reconciliation' || docId === 'stat_pension_recon' || docId === 'fin_liability_report' || docId === 'fin_out_paye' || docId === 'fin_out_pension' || docId === 'fin_salary_expense') {
    tableHeaders = ['Period Label', 'Run Status', 'Gross Payroll', 'PAYE Liability', 'Pension Liability', 'Net Salaries', 'Settlement / Remittance Notes'];
    tableRows = (runs.length > 0 ? runs : []).map((r) => [
      r.period_label,
      r.status,
      Number(r.total_gross || 0),
      Number(r.total_paye || 0),
      Number(r.total_pension || 0),
      Number(r.total_net || 0),
      r.notes || 'Pending settlement',
    ]);
    bodyHtml = tableRows.length > 0
      ? buildHtmlTable(tableHeaders, tableRows, new Set([2, 3, 4, 5]))
      : `<p style="font-size:12.5px;color:#4b5563;">No processed payroll runs recorded yet. Preview based on active staff: Gross ${formatCurrency(calcs.reduce((s, c) => s + c.grossSalary, 0))}, PAYE ${formatCurrency(calcs.reduce((s, c) => s + c.payeTax, 0))}, Pension ${formatCurrency(calcs.reduce((s, c) => s + c.employeePension, 0))}.</p>`;
  } else if (docId === 'fin_departmental') {
    const deptMap = new Map<string, { headcount: number; gross: number; paye: number; pen: number; cost: number }>();
    staffList.forEach((e, i) => {
      const dept = e.department || 'General';
      const cur = deptMap.get(dept) || { headcount: 0, gross: 0, paye: 0, pen: 0, cost: 0 };
      cur.headcount += 1;
      cur.gross += calcs[i].grossSalary;
      cur.paye += calcs[i].payeTax;
      cur.pen += calcs[i].employeePension + calcs[i].employerPension;
      cur.cost += calcs[i].totalEmployerCost;
      deptMap.set(dept, cur);
    });
    tableHeaders = ['Department', 'Headcount', 'Gross Salaries', 'PAYE Tax', 'Total Pension', 'Total Employer Cost'];
    tableRows = Array.from(deptMap.entries()).map(([dept, d]) => [dept, d.headcount, d.gross, d.paye, d.pen, d.cost]);
    bodyHtml = buildHtmlTable(tableHeaders, tableRows, new Set([2, 3, 4, 5]));
  } else if (docId === 'fin_loan_register' || docId === 'fin_advance_register') {
    const targetType = docId === 'fin_loan_register' ? 'loan' : 'advance';
    const filtered = loans.filter((l) => l.record_type === targetType);
    tableHeaders = ['Employee', 'Type', 'Principal', 'Monthly Deduction', 'Balance Remaining', 'Issued Date', 'Status'];
    tableRows = filtered.map((l) => [
      employees.find((e) => e.id === l.employee_id)?.full_name || 'Staff',
      l.record_type.toUpperCase(),
      l.principal_amount,
      l.monthly_repayment,
      l.balance_remaining,
      l.issued_date,
      l.status,
    ]);
    bodyHtml = tableRows.length > 0
      ? buildHtmlTable(tableHeaders, tableRows, new Set([2, 3, 4]))
      : `<p style="font-size:12.5px;color:#4b5563;">No employee ${targetType} records logged yet.</p>`;
  }
  // PAYE & Employee Tax Reports
  else if (
    docId === 'paye_monthly_schedule' ||
    docId === 'paye_computation' ||
    docId === 'paye_remittance' ||
    docId === 'paye_form_h1' ||
    docId === 'paye_form_h3' ||
    docId === 'paye_info_schedule' ||
    docId === 'paye_filing_summary'
  ) {
    const rType = docId === 'paye_form_h1' ? 'form_h1' : docId === 'paye_form_h3' ? 'form_h3' : 'monthly_paye';
    const { rows } = buildUniversalPayeDataset(employees, rType, rule);
    tableHeaders = ['Staff Name', 'State IRS', 'TIN / Payer ID', 'Months', 'Gross Income', 'Employee Pension', 'Rent Relief', 'Chargeable Income', 'PAYE Due'];
    tableRows = rows.map((r) => [
      r.full_name,
      r.tax_jurisdiction,
      r.tin || r.payer_id || '—',
      r.months_worked,
      r.gross_income,
      r.employee_pension,
      r.rent_relief,
      r.chargeable_income,
      rType === 'monthly_paye' ? r.monthly_paye : r.annual_tax_paid,
    ]);
    bodyHtml = `<p style="font-size:12px;color:#4b5563;">ROVA Standard PAYE Report (${rule.ruleName}). For official state portal bulk upload, use the PAYE &amp; Tax State Template Mapper.</p>` +
      buildHtmlTable(tableHeaders, tableRows, new Set([4, 5, 6, 7, 8]));
  } else if (docId === 'paye_tax_cert' && targetEmp && targetCalc) {
    const meta = parseEmployeeTaxMeta(targetEmp.notes);
    bodyHtml = `
      <p style="font-size:13px;line-height:1.6;">This is to certify that <strong>${escapeHtml(targetEmp.full_name)}</strong> (${escapeHtml(targetCalc.employeeCode)}, TIN/Payer ID: ${escapeHtml(targetEmp.tin || meta.payerId || 'Pending')}) had the following statutory PAYE tax &amp; pension deductions withheld for <strong>${escapeHtml(periodLabel)}</strong>:</p>
      ${buildHtmlTable(
        ['Description', 'Monthly (₦)', 'Annualized 12-Mo Estimate (₦)'],
        [
          ['Gross Emoluments', targetCalc.grossSalary, targetCalc.grossSalary * 12],
          ['Employee Pension (8%)', targetCalc.employeePension, targetCalc.employeePension * 12],
          ['Chargeable Income', targetCalc.taxableIncome, targetCalc.taxableIncome * 12],
          [`PAYE Deducted (${targetEmp.tax_state || 'Lagos'} IRS)`, targetCalc.payeTax, targetCalc.payeTax * 12],
        ],
        new Set([1, 2])
      )}
    `;
  } else if (docId === 'paye_ack_record' || docId === 'stat_pension_evidence') {
    const relevant = complianceRecords.filter((r) => (docId === 'paye_ack_record' ? r.compliance_type.includes('PAYE') || r.compliance_type.includes('FORM') : r.compliance_type === 'PENSION'));
    tableHeaders = ['Type', 'Period', 'Authority/State', 'Status', 'Amount Due', 'Amount Paid', 'Ack / Payment Ref'];
    tableRows = relevant.map((c) => [c.compliance_type, c.period_label, c.state_code, c.status, c.amount_due, c.amount_paid, c.acknowledgement_ref || c.payment_ref || 'Pending']);
    bodyHtml = tableRows.length > 0
      ? buildHtmlTable(tableHeaders, tableRows, new Set([4, 5]))
      : '<p style="font-size:12.5px;color:#4b5563;">No submission acknowledgement or payment evidence uploaded yet in the Compliance Tracker.</p>';
  }
  // Statutory Pension, NHF, NSITF, ITF, HMO, Group Life
  else if (docId.startsWith('stat_pension') || docId === 'stat_group_life') {
    tableHeaders = ['Staff Name', 'PFA', 'RSA PIN', 'Pensionable Base', 'Emp (8%)', 'Empr (10%)', 'Total Pension', ...(docId === 'stat_group_life' ? ['3x Annual Cover'] : [])];
    tableRows = staffList.map((e, i) => {
      const c = calcs[i];
      const meta = parseEmployeeTaxMeta(e.notes);
      const base = [
        e.full_name,
        e.pfa_name || meta.pfa || '—',
        e.rsa_pin || meta.pensionPin || '—',
        c.basicSalary + c.housingAllowance + c.transportAllowance,
        c.employeePension,
        c.employerPension,
        c.employeePension + c.employerPension,
      ];
      return docId === 'stat_group_life' ? [...base, c.grossSalary * 12 * 3] : base;
    });
    bodyHtml = buildHtmlTable(tableHeaders, tableRows, new Set([3, 4, 5, 6, ...(docId === 'stat_group_life' ? [7] : [])]));
  } else if (docId.startsWith('stat_nhf') || docId.startsWith('stat_nsitf') || docId.startsWith('stat_itf') || docId === 'stat_hmo_record') {
    const label = docId.startsWith('stat_nhf')
      ? 'NHF (2.5% Basic)'
      : docId.startsWith('stat_nsitf')
      ? 'NSITF (1% Gross)'
      : docId.startsWith('stat_itf')
      ? 'ITF (1% Payroll)'
      : 'NHIS / Health Relief';
    tableHeaders = ['Staff Name', 'Gross Pay', 'Basic Salary', label, 'Applicability Status'];
    tableRows = calcs.map((c) => {
      const val = docId.startsWith('stat_nhf')
        ? c.nhfDeduction
        : docId.startsWith('stat_nsitf')
        ? c.nsitfContribution
        : docId.startsWith('stat_itf')
        ? c.itfProvision
        : c.nhisMonthlyRelief * 12;
      const status = docId.startsWith('stat_nhf')
        ? c.nhfApplicable ? 'Opted-In (Applicable)' : 'Not Opted-In'
        : docId.startsWith('stat_itf')
        ? activeEmployees.length >= rule.itfStaffThreshold ? 'Applicable (5+ staff)' : 'Exempt (< 5 staff)'
        : 'Active';
      return [c.fullName, c.grossSalary, c.basicSalary, val, status];
    });
    bodyHtml = buildHtmlTable(tableHeaders, tableRows, new Set([1, 2, 3]));
  }
  // HR Attendance / Timesheet / Final Settlement
  else if (docId === 'hr_attendance' || docId === 'hr_timesheet') {
    tableHeaders = ['Employee ID', 'Staff Name', 'Department', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Total Hours / Notes'];
    tableRows = staffList.map((e, i) => [calcs[i].employeeCode, e.full_name, e.department || 'General', '8', '8', '8', '8', '8', '']);
    bodyHtml = buildHtmlTable(tableHeaders, tableRows);
  } else if (docId === 'hr_final_settlement' && targetEmp && targetCalc) {
    const outstandingLoans = loans
      .filter((l) => l.employee_id === targetEmp.id && l.status === 'active')
      .reduce((s, l) => s + (Number(l.balance_remaining) || 0), 0);
    const finalPay = Math.max(0, targetCalc.netPay - outstandingLoans);
    tableHeaders = ['Settlement Line Item', 'Amount (₦)'];
    tableRows = [
      ['Final Period Gross Salary', targetCalc.grossSalary],
      ['Less: Statutory PAYE & Pension Deductions', -(targetCalc.payeTax + targetCalc.employeePension)],
      ['Less: Active Staff Loan / Advance Balance', -outstandingLoans],
      ['Net Final Settlement Payable', finalPay],
    ];
    bodyHtml = `<p style="font-size:12.5px;">Final settlement computation for <strong>${escapeHtml(targetEmp.full_name)}</strong> (${escapeHtml(targetCalc.employeeCode)}):</p>` +
      buildHtmlTable(tableHeaders, tableRows, new Set([1]));
  }
  // Structured Letters, Forms, Contracts & Policies (Sections 3A & 4)
  else {
    const empName = targetEmp?.full_name || '[Employee Full Name]';
    const empCode = targetCalc?.employeeCode || '[EMP-ID]';
    const role = targetEmp?.role || '[Job Title]';
    const dept = targetEmp?.department || '[Department]';
    const grossText = targetCalc ? formatCurrency(targetCalc.grossSalary) : '₦0.00';
    const meta = parseEmployeeTaxMeta(targetEmp?.notes);
    const incPct = customFields.salaryRevisionPct || 15;
    const newSalaryText = targetCalc ? formatCurrency(Math.round(targetCalc.grossSalary * (1 + incPct / 100))) : grossText;

    const letterBodies: Record<string, string> = {
      emp_offer_letter: `
        <p>Dear <strong>${escapeHtml(empName)}</strong>,</p>
        <p>Following your recent interviews, <strong>${escapeHtml(branding.companyName)}</strong> is pleased to offer you the position of <strong>${escapeHtml(role)}</strong> in the <strong>${escapeHtml(dept)}</strong> department, effective <strong>${escapeHtml(targetEmp?.start_date || docDate)}</strong>.</p>
        <p><strong>Compensation Package:</strong> Your gross monthly remuneration shall be <strong>${grossText}</strong> (comprising Basic ${formatCurrency(targetCalc?.basicSalary || 0)}, Housing ${formatCurrency(targetCalc?.housingAllowance || 0)}, and Transport ${formatCurrency(targetCalc?.transportAllowance || 0)}), subject to statutory PAYE and Pension deductions under Nigerian law.</p>
        <p>Please sign and return this letter along with your valid identification, BVN/TIN, and PFA details to confirm acceptance.</p>`,
      emp_contract: `
        <p>This Employment Agreement is made on <strong>${escapeHtml(docDate)}</strong> between <strong>${escapeHtml(branding.companyName)}</strong> ("Employer") and <strong>${escapeHtml(empName)}</strong> (${escapeHtml(empCode)}, "Employee").</p>
        <ol style="line-height:1.7;">
          <li><strong>Role &amp; Duties:</strong> Employed as <strong>${escapeHtml(role)}</strong> (${escapeHtml(targetEmp?.employment_type?.replace('_', ' ') || 'Full Time')}) in ${escapeHtml(dept)}.</li>
          <li><strong>Remuneration:</strong> Gross monthly salary of <strong>${grossText}</strong> paid monthly to ${escapeHtml(targetEmp?.bank_name || 'designated bank')} (${escapeHtml(targetEmp?.bank_account || 'Account on file')}).</li>
          <li><strong>Statutory Compliance:</strong> Deductions for PAYE (${escapeHtml(targetEmp?.tax_state || 'Lagos')} IRS) and Pension (PRA 2014) apply where eligible.</li>
          <li><strong>Leave &amp; Notice:</strong> Entitled to statutory annual leave; termination notice is 1 month on either side (or salary in lieu).</li>
        </ol>`,
      emp_id_card: `
        <div style="width: 340px; margin: 12px auto; padding: 20px; border-radius: 14px; border: 2px solid #7c3aed; background: linear-gradient(135deg, #f5f3ff, #ffffff); text-align: center;">
          <div style="font-size: 13px; font-weight: 800; color: #5b21b6; letter-spacing: 0.05em;">${escapeHtml(branding.companyName.toUpperCase())}</div>
          <div style="width: 68px; height: 68px; border-radius: 50%; background: #ddd6fe; margin: 14px auto; display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 800; color: #4c1d95;">${escapeHtml(empName.slice(0, 2).toUpperCase())}</div>
          <div style="font-size: 16px; font-weight: 800;">${escapeHtml(empName)}</div>
          <div style="font-size: 12.5px; color: #5b21b6; font-weight: 600;">${escapeHtml(role)}</div>
          <div style="font-size: 11.5px; color: #4b5563; margin-top: 6px;">ID: <strong>${escapeHtml(empCode)}</strong> · Dept: ${escapeHtml(dept)}</div>
          <div style="font-size: 10.5px; color: #6b7280; margin-top: 10px;">Valid Staff Identification · If found return to ${escapeHtml(branding.companyAddress)}</div>
        </div>`,
      emp_info_form: buildHtmlTable(
        ['Employee Field', 'Recorded Value'],
        [
          ['Employee Code', empCode],
          ['Full Name', empName],
          ['Date of Birth / Gender', `${targetEmp?.date_of_birth || '________'} / ${targetEmp?.gender || '________'}`],
          ['Residential Address', targetEmp?.residential_address || '________________________'],
          ['Phone / Email', `${targetEmp?.phone || '—'} · ${targetEmp?.email || '—'}`],
          ['Next of Kin', `${targetEmp?.next_of_kin_name || '________'} (${targetEmp?.next_of_kin_phone || '________'})`],
          ['Emergency Contact', `${targetEmp?.emergency_contact_name || '________'} (${targetEmp?.emergency_contact_phone || '________'})`],
          ['Tax State & TIN', `${targetEmp?.tax_state || meta.stateOfResidence || 'Lagos'} · ${targetEmp?.tin || meta.jrbTaxId || '________'}`],
          ['PFA & RSA PIN', `${targetEmp?.pfa_name || meta.pfa || '________'} · ${targetEmp?.rsa_pin || meta.pensionPin || '________'}`],
          ['Bank & Account Number', `${targetEmp?.bank_name || '________'} · ${targetEmp?.bank_account || '________'}`],
        ]
      ),
      emp_nda: `
        <p>This Confidentiality &amp; Non-Disclosure Agreement is entered into on <strong>${escapeHtml(docDate)}</strong> between <strong>${escapeHtml(branding.companyName)}</strong> and <strong>${escapeHtml(empName)}</strong> (${escapeHtml(empCode)}).</p>
        <p>The Employee agrees not to disclose, copy, or exploit any customer lists, financial statements, pricing, trade secrets, or bank/payroll records belonging to the Company both during employment and for 24 months after exit.</p>`,
      emp_handbook: `
        <h4>${escapeHtml(branding.companyName)} — SME Employee Handbook Summary</h4>
        <ul style="line-height:1.7;">
          <li><strong>Working Hours:</strong> Standard 40 hours/week (Mon–Fri, 8:00 AM – 5:00 PM) unless shift-rostered.</li>
          <li><strong>Payroll &amp; Statutory Remittances:</strong> Salaries paid monthly; PAYE &amp; Pension deducted and tracked for timely statutory remittance.</li>
          <li><strong>Leave Policy:</strong> Annual leave (minimum 6–20 working days per contract), sick leave with medical note, and compassionate leave.</li>
          <li><strong>Code of Conduct:</strong> Integrity, anti-fraud, confidentiality, and timely attendance.</li>
        </ul>`,
      hr_promotion: `<p>Dear <strong>${escapeHtml(empName)}</strong>,</p><p>We are delighted to confirm your promotion to <strong>${escapeHtml(role)}</strong> in <strong>${escapeHtml(dept)}</strong> effective <strong>${escapeHtml(customFields.effectiveDate || docDate)}</strong>, with a revised monthly gross remuneration of <strong>${newSalaryText}</strong>.</p>`,
      hr_increment: `<p>Dear <strong>${escapeHtml(empName)}</strong>,</p><p>Following your performance review, your monthly gross salary is increased by <strong>${incPct}%</strong> from ${grossText} to <strong>${newSalaryText}</strong>, effective ${escapeHtml(customFields.effectiveDate || docDate)}.</p>`,
      hr_leave_approval: `<p>Dear <strong>${escapeHtml(empName)}</strong> (${escapeHtml(empCode)}),</p><p>Your request for <strong>${customFields.leaveDays || 5} working days</strong> of leave starting <strong>${escapeHtml(customFields.effectiveDate || docDate)}</strong> is hereby approved. Please complete your handover notes prior to departure.</p>`,
      hr_warning: `<p>Dear <strong>${escapeHtml(empName)}</strong> (${escapeHtml(empCode)}),</p><p>This serves as a formal written warning regarding workplace conduct/performance expectations on <strong>${escapeHtml(docDate)}</strong>. Immediate improvement is expected within 30 days, failing which further disciplinary action may apply.</p>`,
      hr_resignation_ack: `<p>Dear <strong>${escapeHtml(empName)}</strong>,</p><p>We acknowledge receipt of your resignation notice dated <strong>${escapeHtml(docDate)}</strong>. Your final settlement and exit clearance will be processed via ROVA Payroll upon completion of asset handover.</p>`,
      hr_termination: `<p>Dear <strong>${escapeHtml(empName)}</strong>,</p><p>Please be advised that your employment as <strong>${escapeHtml(role)}</strong> ends on <strong>${escapeHtml(customFields.effectiveDate || docDate)}</strong>. All earned pay, statutory deductions, and outstanding advances will be settled per the Final Settlement Computation.</p>`,
    };

    bodyHtml =
      letterBodies[docId] ||
      `
      <p><strong>Document:</strong> ${escapeHtml(catalog.title)}</p>
      <p><strong>Employee:</strong> ${escapeHtml(empName)} (${escapeHtml(empCode)}) · Role: ${escapeHtml(role)} · Department: ${escapeHtml(dept)}</p>
      <p><strong>Effective / Reference Date:</strong> ${escapeHtml(customFields.effectiveDate || docDate)}</p>
      <div style="margin-top: 12px; padding: 14px; border: 1px solid #e5e7eb; border-radius: 8px; background: #f9fafb; line-height: 1.65;">
        ${escapeHtml(customFields.notes || `${catalog.description} Prepared from live ROVA Employee & Payroll records for administrative execution and archival.`)}
      </div>
      <div style="margin-top: 24px; display: grid; grid-template-columns: 1fr 1fr; gap: 24px; font-size: 12px;">
        <div style="border-top: 1px solid #9ca3af; padding-top: 6px;">Employee Signature &amp; Date</div>
        <div style="border-top: 1px solid #9ca3af; padding-top: 6px;">HR / Manager Approval &amp; Date</div>
      </div>`;
  }

  const html = wrapDocumentHtml({
    branding,
    title: catalog.title,
    subtitle: catalog.description,
    docDate,
    periodLabel,
    bodyHtml,
    traceNote: `Rule ${rule.ruleCode} · ${staffList.length} staff`,
  });

  return {
    docId,
    category: catalog.category,
    title: catalog.title,
    periodLabel,
    docDate,
    html,
    tableHeaders,
    tableRows,
    traceability: {
      ruleCode: rule.ruleCode,
      employeeCount: staffList.length,
      employeeIds: staffList.map((e) => e.id),
      payrollRunId: selectedRun?.id || null,
      generatedAt: new Date().toISOString(),
    },
  };
}

export function printGeneratedDocument(doc: GeneratedDocumentResult) {
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${escapeHtml(doc.title)}</title></head><body style="margin:24px;background:#fff;">${doc.html}<script>window.onload=()=>window.print();<\/script></body></html>`);
  win.document.close();
}

export function exportGeneratedDocumentSpreadsheet(doc: GeneratedDocumentResult, format: 'xlsx' | 'csv') {
  if (!doc.tableHeaders || !doc.tableRows) return;
  const safeTitle = doc.title.replace(/[^a-zA-Z0-9]+/g, '_');
  if (format === 'csv') {
    downloadCSV(`${safeTitle}.csv`, doc.tableHeaders, doc.tableRows);
  } else {
    void downloadExcelWorkbook(`${safeTitle}.xlsx`, [
      { sheetName: doc.title.slice(0, 31), rows: [doc.tableHeaders, ...doc.tableRows] },
    ]);
  }
}
