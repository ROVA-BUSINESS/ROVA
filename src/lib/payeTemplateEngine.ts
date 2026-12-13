/**
 * payeTemplateEngine.ts
 *
 * Universal Nigerian PAYE Data Model + Configurable State IRS Template Engine.
 * - Never fabricates unconfirmed state official templates.
 * - Pre-loads confirmed Lagos LIRS templates (with version, source & last-verified date).
 * - For states without a confirmed template, generates clearly labelled ROVA Standard PAYE Reports
 *   and allows admins to upload any State IRS blank .xlsx/.csv file, inspect headers, map ROVA
 *   standard fields, define validation rules, and export .xlsx / .csv / printable PDF.
 */

import type { Employee } from './supabase';
import {
  calculateComprehensiveEmployeePayroll,
  DEFAULT_TAX_RULE_VERSIONS,
  type ComprehensivePayrollLine,
  type TaxRuleVersion,
} from './payrollRuleEngine';
import { parseEmployeeTaxMeta } from './lirsExport';
import { downloadCSV, downloadExcelWorkbook, printStatementHTML } from './export';
import { formatCurrency } from './format';

export type PayeStandardFieldKey =
  | 'employee_code'
  | 'full_name'
  | 'surname'
  | 'first_name'
  | 'middle_name'
  | 'designation'
  | 'department'
  | 'nationality'
  | 'state_of_residence'
  | 'tax_jurisdiction'
  | 'payer_id'
  | 'tin'
  | 'rsa_pin'
  | 'pfa_name'
  | 'phone'
  | 'email'
  | 'months_worked'
  | 'basic_salary'
  | 'housing_allowance'
  | 'transport_allowance'
  | 'utility_allowance'
  | 'medical_allowance'
  | 'other_allowances'
  | 'bonuses'
  | 'commissions'
  | 'overtime_pay'
  | 'taxable_benefits'
  | 'nhf_deduction'
  | 'nhis_relief'
  | 'employee_pension'
  | 'employer_pension'
  | 'life_assurance'
  | 'rent_relief'
  | 'gross_income'
  | 'chargeable_income'
  | 'monthly_paye'
  | 'annual_tax_paid'
  | 'development_levy'
  | 'constant_zero'
  | 'constant_one';

export const PAYE_STANDARD_FIELDS: Array<{ key: PayeStandardFieldKey; label: string }> = [
  { key: 'full_name', label: 'Full Name' },
  { key: 'surname', label: 'Surname' },
  { key: 'first_name', label: 'First Name' },
  { key: 'middle_name', label: 'Middle Name' },
  { key: 'employee_code', label: 'Employee ID' },
  { key: 'designation', label: 'Job Title / Designation' },
  { key: 'department', label: 'Department' },
  { key: 'nationality', label: 'Nationality' },
  { key: 'state_of_residence', label: 'State of Tax Residence' },
  { key: 'tax_jurisdiction', label: 'Tax Authority / Jurisdiction' },
  { key: 'payer_id', label: 'State Payer ID (e.g. LIRS N-ID)' },
  { key: 'tin', label: 'TIN / JTB / JRB Tax ID' },
  { key: 'pfa_name', label: 'PFA Name' },
  { key: 'rsa_pin', label: 'RSA / Pension PIN' },
  { key: 'phone', label: 'Staff Phone Number' },
  { key: 'email', label: 'Staff Email Address' },
  { key: 'months_worked', label: 'Months Worked in Period' },
  { key: 'basic_salary', label: 'Basic Salary' },
  { key: 'housing_allowance', label: 'Housing Allowance' },
  { key: 'transport_allowance', label: 'Transport Allowance' },
  { key: 'utility_allowance', label: 'Utility Allowance' },
  { key: 'medical_allowance', label: 'Medical Allowance' },
  { key: 'other_allowances', label: 'Other Allowances' },
  { key: 'bonuses', label: 'Bonuses' },
  { key: 'commissions', label: 'Commissions' },
  { key: 'overtime_pay', label: 'Overtime Pay' },
  { key: 'taxable_benefits', label: 'Taxable Benefits' },
  { key: 'nhf_deduction', label: 'NHF Contribution' },
  { key: 'nhis_relief', label: 'NHIS / Health Relief' },
  { key: 'employee_pension', label: 'Employee Pension (8%)' },
  { key: 'employer_pension', label: 'Employer Pension (10%)' },
  { key: 'life_assurance', label: 'Life Assurance Premium' },
  { key: 'rent_relief', label: 'Rent Relief (NTA 2025)' },
  { key: 'gross_income', label: 'Gross Income' },
  { key: 'chargeable_income', label: 'Chargeable / Taxable Income' },
  { key: 'monthly_paye', label: 'Monthly PAYE Tax' },
  { key: 'annual_tax_paid', label: 'Annual PAYE Tax' },
  { key: 'development_levy', label: 'Development Levy' },
  { key: 'constant_zero', label: 'Constant 0' },
  { key: 'constant_one', label: 'Constant 1' },
];

export interface PayeColumnMapping {
  columnHeader: string;
  fieldKey: PayeStandardFieldKey;
  required?: boolean;
}

export interface StatePayeTemplateConfig {
  id: string;
  stateCode: string;
  stateName: string;
  authorityName: string;
  returnType: 'monthly_paye' | 'form_h1' | 'form_h3';
  templateVersion: string;
  effectiveDate: string;
  sourceDescription: string;
  lastVerifiedDate: string | null;
  isOfficialConfirmed: boolean;
  uploadedFileName?: string;
  columns: PayeColumnMapping[];
  validationRules: {
    requireTinOrPayerId: boolean;
    requireStateMatch: boolean;
    allowZeroPayeRows: boolean;
  };
  submissionInstructions: string;
}

export interface PayeStandardRow {
  employee_code: string;
  full_name: string;
  surname: string;
  first_name: string;
  middle_name: string;
  designation: string;
  department: string;
  nationality: string;
  state_of_residence: string;
  tax_jurisdiction: string;
  payer_id: string;
  tin: string;
  rsa_pin: string;
  pfa_name: string;
  phone: string;
  email: string;
  months_worked: number;
  basic_salary: number;
  housing_allowance: number;
  transport_allowance: number;
  utility_allowance: number;
  medical_allowance: number;
  other_allowances: number;
  bonuses: number;
  commissions: number;
  overtime_pay: number;
  taxable_benefits: number;
  nhf_deduction: number;
  nhis_relief: number;
  employee_pension: number;
  employer_pension: number;
  life_assurance: number;
  rent_relief: number;
  gross_income: number;
  chargeable_income: number;
  monthly_paye: number;
  annual_tax_paid: number;
  development_levy: number;
  constant_zero: number;
  constant_one: number;
}

export const BUILTIN_STATE_PAYE_TEMPLATES: StatePayeTemplateConfig[] = [
  {
    id: 'lirs-monthly-paye-2026',
    stateCode: 'LAGOS',
    stateName: 'Lagos State',
    authorityName: 'Lagos State Internal Revenue Service (LIRS)',
    returnType: 'monthly_paye',
    templateVersion: 'e-Tax 2026.1',
    effectiveDate: '2026-01-01',
    sourceDescription: 'Official LIRS e-Tax Monthly PAYE Schedule Template (.csv)',
    lastVerifiedDate: '2026-12-12',
    isOfficialConfirmed: true,
    columns: [
      { columnHeader: 'name', fieldKey: 'full_name', required: true },
      { columnHeader: 'tax_payer_number', fieldKey: 'payer_id' },
      { columnHeader: 'nationality', fieldKey: 'nationality' },
      { columnHeader: 'designation', fieldKey: 'designation' },
      { columnHeader: 'no_of_months', fieldKey: 'constant_one' },
      { columnHeader: '1-Basic Salary', fieldKey: 'basic_salary', required: true },
      { columnHeader: '2-Housing', fieldKey: 'housing_allowance' },
      { columnHeader: '3-Transport', fieldKey: 'transport_allowance' },
      { columnHeader: '4-Furniture', fieldKey: 'constant_zero' },
      { columnHeader: '5-Education', fieldKey: 'constant_zero' },
      { columnHeader: '6-Lunch', fieldKey: 'constant_zero' },
      { columnHeader: '7-Passage', fieldKey: 'constant_zero' },
      { columnHeader: '8-Leave', fieldKey: 'constant_zero' },
      { columnHeader: '9-Bonus', fieldKey: 'bonuses' },
      { columnHeader: '10-13th Month', fieldKey: 'constant_zero' },
      { columnHeader: '11-Utility', fieldKey: 'utility_allowance' },
      { columnHeader: '12-Other Allowances', fieldKey: 'other_allowances' },
      { columnHeader: '13-NHF', fieldKey: 'nhf_deduction' },
      { columnHeader: '14-NHIS', fieldKey: 'nhis_relief' },
      { columnHeader: '15-National Pension Scheme', fieldKey: 'employee_pension' },
      { columnHeader: '16-Life Assurance', fieldKey: 'life_assurance' },
      { columnHeader: 'gross_income', fieldKey: 'gross_income', required: true },
      { columnHeader: 'tax_payable', fieldKey: 'monthly_paye', required: true },
    ],
    validationRules: { requireTinOrPayerId: false, requireStateMatch: false, allowZeroPayeRows: true },
    submissionInstructions:
      'Log in to etax.lirs.net -> PAYE -> Monthly PAYE Remittance -> Upload CSV -> Generate Bill Reference & remit by the 10th of the following month.',
  },
  {
    id: 'lirs-form-h1-2026',
    stateCode: 'LAGOS',
    stateName: 'Lagos State',
    authorityName: 'Lagos State Internal Revenue Service (LIRS)',
    returnType: 'form_h1',
    templateVersion: 'e-Tax Form H1 2026.1',
    effectiveDate: '2026-01-01',
    sourceDescription: 'Official LIRS e-Tax Employer Annual Return (Form H1) Template',
    lastVerifiedDate: '2026-12-12',
    isOfficialConfirmed: true,
    columns: [
      { columnHeader: 'SURNAME', fieldKey: 'surname', required: true },
      { columnHeader: 'FIRST NAME', fieldKey: 'first_name', required: true },
      { columnHeader: 'MIDDLE NAME', fieldKey: 'middle_name' },
      { columnHeader: 'DESIGNATION', fieldKey: 'designation' },
      { columnHeader: 'NATIONALITY', fieldKey: 'nationality' },
      { columnHeader: 'NUMBER OF MONTHS', fieldKey: 'months_worked' },
      { columnHeader: 'DEVELOPMENT LEVY', fieldKey: 'development_levy' },
      { columnHeader: 'GROSS INCOME', fieldKey: 'gross_income', required: true },
      { columnHeader: 'CHARGEABLE INCOME', fieldKey: 'chargeable_income', required: true },
      { columnHeader: 'ANNUAL TAX PAID', fieldKey: 'annual_tax_paid', required: true },
      { columnHeader: 'PAYER ID', fieldKey: 'payer_id' },
      { columnHeader: 'JRB TAX ID', fieldKey: 'tin' },
      { columnHeader: 'STAFF PHONE NUMBER', fieldKey: 'phone' },
      { columnHeader: 'STAFF EMAIL ADDRESS', fieldKey: 'email' },
    ],
    validationRules: { requireTinOrPayerId: false, requireStateMatch: false, allowZeroPayeRows: true },
    submissionInstructions:
      'Log in to etax.lirs.net -> Annual Returns -> Employer Annual Returns (Form H1) -> Upload CSV -> Submit before January 31.',
  },
  ...buildStandardStatePresets({
    idPrefix: 'kirs',
    stateCode: 'KANO',
    stateName: 'Kano State',
    authorityShort: 'KIRS',
    authorityName: 'Kano State Internal Revenue Service (KIRS)',
    portalUrl: 'etax.kirs.gov.ng',
    extraMonthlyHint: ' (or Tax House, Zoo Road / Bank Road, Kano)',
  }),
  ...buildStandardStatePresets({
    idPrefix: 'fctirs',
    stateCode: 'FCT',
    stateName: 'FCT Abuja',
    authorityShort: 'FCT-IRS',
    authorityName: 'Federal Capital Territory Internal Revenue Service (FCT-IRS)',
    portalUrl: 'taxporta.fctirs.gov.ng',
    extraMonthlyHint: ' (fctirs.gov.ng)',
  }),
  ...buildStandardStatePresets({
    idPrefix: 'rirs',
    stateCode: 'RIVERS',
    stateName: 'Rivers State',
    authorityShort: 'RIRS',
    authorityName: 'Rivers State Internal Revenue Service (RIRS)',
    portalUrl: 'rivtamis.riversbirs.gov.ng',
  }),
  ...buildStandardStatePresets({
    idPrefix: 'ogirs',
    stateCode: 'OGUN',
    stateName: 'Ogun State',
    authorityShort: 'OGIRS',
    authorityName: 'Ogun State Internal Revenue Service (OGIRS)',
    portalUrl: 'ogirs.ogunstate.gov.ng',
  }),
];

function buildStandardStatePresets(cfg: {
  idPrefix: string;
  stateCode: string;
  stateName: string;
  authorityShort: string;
  authorityName: string;
  portalUrl: string;
  extraMonthlyHint?: string;
}): StatePayeTemplateConfig[] {
  const hint = cfg.extraMonthlyHint || '';
  return [
    {
      id: `${cfg.idPrefix}-monthly-paye-standard`,
      stateCode: cfg.stateCode,
      stateName: cfg.stateName,
      authorityName: cfg.authorityName,
      returnType: 'monthly_paye',
      templateVersion: `ROVA Standard 2026.1 (${cfg.authorityShort} Format Pending Upload)`,
      effectiveDate: '2026-01-01',
      sourceDescription: `ROVA Standard Monthly PAYE Schedule for ${cfg.stateName} (${cfg.authorityShort}). Upload an official blank .csv/.xlsx file below when downloaded to lock exact portal columns.`,
      lastVerifiedDate: '2026-12-13',
      isOfficialConfirmed: false,
      columns: [
        { columnHeader: 'Employee ID', fieldKey: 'employee_code' },
        { columnHeader: 'Staff Name', fieldKey: 'full_name', required: true },
        { columnHeader: 'Designation', fieldKey: 'designation' },
        { columnHeader: `TIN / ${cfg.authorityShort} Payer ID`, fieldKey: 'tin' },
        { columnHeader: 'State of Residence', fieldKey: 'state_of_residence' },
        { columnHeader: 'Basic Salary', fieldKey: 'basic_salary', required: true },
        { columnHeader: 'Housing Allowance', fieldKey: 'housing_allowance' },
        { columnHeader: 'Transport Allowance', fieldKey: 'transport_allowance' },
        { columnHeader: 'Other Allowances', fieldKey: 'other_allowances' },
        { columnHeader: 'Gross Monthly Income', fieldKey: 'gross_income', required: true },
        { columnHeader: 'Employee Pension (8%)', fieldKey: 'employee_pension' },
        { columnHeader: 'NHF Contribution', fieldKey: 'nhf_deduction' },
        { columnHeader: 'Rent Relief (NTA 2025)', fieldKey: 'rent_relief' },
        { columnHeader: 'Chargeable Monthly Income', fieldKey: 'chargeable_income' },
        { columnHeader: 'Monthly PAYE Tax Due', fieldKey: 'monthly_paye', required: true },
        { columnHeader: 'Phone Number', fieldKey: 'phone' },
        { columnHeader: 'Email Address', fieldKey: 'email' },
      ],
      validationRules: { requireTinOrPayerId: false, requireStateMatch: false, allowZeroPayeRows: true },
      submissionInstructions: `Log in to ${cfg.portalUrl}${hint} -> Monthly PAYE Remittance -> Enter or upload schedule figures -> Generate Bill Reference & pay before the 10th.`,
    },
    {
      id: `${cfg.idPrefix}-form-h1-standard`,
      stateCode: cfg.stateCode,
      stateName: cfg.stateName,
      authorityName: cfg.authorityName,
      returnType: 'form_h1',
      templateVersion: `ROVA Standard Form H1 2026.1 (${cfg.authorityShort})`,
      effectiveDate: '2026-01-01',
      sourceDescription: `ROVA Standard Annual Employer Return (Form H1) for ${cfg.stateName} (${cfg.authorityShort}). Clearly labelled standard format — upload official template below if your portal provides one.`,
      lastVerifiedDate: '2026-12-13',
      isOfficialConfirmed: false,
      columns: [
        { columnHeader: 'SURNAME', fieldKey: 'surname', required: true },
        { columnHeader: 'FIRST NAME', fieldKey: 'first_name', required: true },
        { columnHeader: 'MIDDLE NAME', fieldKey: 'middle_name' },
        { columnHeader: 'DESIGNATION', fieldKey: 'designation' },
        { columnHeader: `${cfg.authorityShort} TIN / PAYER ID`, fieldKey: 'tin' },
        { columnHeader: 'MONTHS IN YEAR', fieldKey: 'months_worked' },
        { columnHeader: 'ANNUAL GROSS INCOME', fieldKey: 'gross_income', required: true },
        { columnHeader: 'ANNUAL EMPLOYEE PENSION', fieldKey: 'employee_pension' },
        { columnHeader: 'ANNUAL CHARGEABLE INCOME', fieldKey: 'chargeable_income', required: true },
        { columnHeader: 'ANNUAL PAYE TAX PAID', fieldKey: 'annual_tax_paid', required: true },
        { columnHeader: 'DEVELOPMENT LEVY', fieldKey: 'development_levy' },
        { columnHeader: 'PHONE NUMBER', fieldKey: 'phone' },
        { columnHeader: 'EMAIL ADDRESS', fieldKey: 'email' },
      ],
      validationRules: { requireTinOrPayerId: false, requireStateMatch: false, allowZeroPayeRows: true },
      submissionInstructions: `Log in to ${cfg.portalUrl} -> Annual Returns (Form H1) -> Submit annual employee emoluments & Development Levy schedules before January 31.`,
    },
    {
      id: `${cfg.idPrefix}-form-h3-standard`,
      stateCode: cfg.stateCode,
      stateName: cfg.stateName,
      authorityName: cfg.authorityName,
      returnType: 'form_h3',
      templateVersion: `ROVA Standard Form H3 2026.1 (${cfg.authorityShort})`,
      effectiveDate: '2026-01-01',
      sourceDescription: `ROVA Standard Current-Year Payroll Projection (Form H3) for ${cfg.stateName} (${cfg.authorityShort}).`,
      lastVerifiedDate: '2026-12-13',
      isOfficialConfirmed: false,
      columns: [
        { columnHeader: 'Employee ID', fieldKey: 'employee_code' },
        { columnHeader: 'Staff Name', fieldKey: 'full_name', required: true },
        { columnHeader: 'Designation', fieldKey: 'designation' },
        { columnHeader: `TIN / ${cfg.authorityShort} Payer ID`, fieldKey: 'tin' },
        { columnHeader: 'Projected Months', fieldKey: 'months_worked' },
        { columnHeader: 'Projected Annual Gross', fieldKey: 'gross_income', required: true },
        { columnHeader: 'Projected Chargeable Income', fieldKey: 'chargeable_income' },
        { columnHeader: 'Projected Annual PAYE', fieldKey: 'annual_tax_paid', required: true },
      ],
      validationRules: { requireTinOrPayerId: false, requireStateMatch: false, allowZeroPayeRows: true },
      submissionInstructions: `Submit projected current-year staff emoluments & PAYE schedule on ${cfg.portalUrl} where requested alongside Form H1.`,
    },
  ];
}

function splitName(fullName: string) {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { surname: '', first_name: '', middle_name: '' };
  if (parts.length === 1) return { surname: parts[0], first_name: '', middle_name: '' };
  if (parts.length === 2) return { first_name: parts[0], surname: parts[1], middle_name: '' };
  return { first_name: parts[0], middle_name: parts.slice(1, -1).join(' '), surname: parts[parts.length - 1] };
}

export function buildUniversalPayeDataset(
  employees: Employee[],
  returnType: 'monthly_paye' | 'form_h1' | 'form_h3',
  rule: TaxRuleVersion = DEFAULT_TAX_RULE_VERSIONS[0],
  year = new Date().getFullYear()
): { rows: PayeStandardRow[]; calcs: ComprehensivePayrollLine[] } {
  const targetList =
    returnType === 'monthly_paye'
      ? employees.filter((e) => e.status === 'active')
      : employees.filter((e) => e.status !== 'archived');

  const company = { activeStaffCount: employees.filter((e) => e.status === 'active').length };
  const calcs = targetList.map((emp) => calculateComprehensiveEmployeePayroll(emp, {}, rule, company));

  const rows: PayeStandardRow[] = targetList.map((emp, idx) => {
    const c = calcs[idx];
    const meta = parseEmployeeTaxMeta(emp.notes);
    const { surname, first_name, middle_name } = splitName(emp.full_name);

    let months = 1;
    if (returnType !== 'monthly_paye') {
      let startM = 1;
      let endM = 12;
      if (emp.start_date) {
        const sd = new Date(emp.start_date);
        if (!Number.isNaN(sd.getTime()) && sd.getFullYear() === year) startM = sd.getMonth() + 1;
      }
      if (emp.end_date) {
        const ed = new Date(emp.end_date);
        if (!Number.isNaN(ed.getTime()) && ed.getFullYear() === year) endM = ed.getMonth() + 1;
      }
      months = Math.max(1, Math.min(12, endM - startM + 1));
    }

    const mult = returnType === 'monthly_paye' ? 1 : months;
    const round = (n: number) => Math.round(n * 100) / 100;

    return {
      employee_code: c.employeeCode,
      full_name: emp.full_name,
      surname,
      first_name,
      middle_name,
      designation: emp.role || emp.department || 'Staff',
      department: emp.department || 'General',
      nationality: meta.nationality || 'Nigerian',
      state_of_residence: emp.tax_state || meta.stateOfResidence || 'Lagos',
      tax_jurisdiction: emp.tax_jurisdiction || `${emp.tax_state || meta.stateOfResidence || 'Lagos'} IRS`,
      payer_id: meta.payerId || emp.tin || '',
      tin: emp.tin || meta.jrbTaxId || meta.payerId || '',
      rsa_pin: emp.rsa_pin || meta.pensionPin || '',
      pfa_name: emp.pfa_name || meta.pfa || '',
      phone: emp.phone || '',
      email: emp.email || '',
      months_worked: months,
      basic_salary: round(c.basicSalary * mult),
      housing_allowance: round(c.housingAllowance * mult),
      transport_allowance: round(c.transportAllowance * mult),
      utility_allowance: round(c.utilityAllowance * mult),
      medical_allowance: round(c.medicalAllowance * mult),
      other_allowances: round(c.otherAllowances * mult),
      bonuses: round(c.bonuses * mult),
      commissions: round(c.commissions * mult),
      overtime_pay: round(c.overtimePay * mult),
      taxable_benefits: round(c.taxableBenefits * mult),
      nhf_deduction: round(c.nhfDeduction * mult),
      nhis_relief: round(c.nhisMonthlyRelief * mult),
      employee_pension: round(c.employeePension * mult),
      employer_pension: round(c.employerPension * mult),
      life_assurance: round(c.lifeAssuranceMonthlyRelief * mult),
      rent_relief: round(c.rentReliefMonthly * mult),
      gross_income: round(c.grossSalary * mult),
      chargeable_income: round(c.taxableIncome * mult),
      monthly_paye: round(c.payeTax),
      annual_tax_paid: round(c.payeTax * mult),
      development_levy: c.payeTax > 0 ? 100 : 0,
      constant_zero: 0,
      constant_one: 1,
    };
  });

  return { rows, calcs };
}

export function validatePayeDatasetAgainstTemplate(
  rows: PayeStandardRow[],
  template: StatePayeTemplateConfig
): string[] {
  const warnings: string[] = [];
  if (rows.length === 0) {
    warnings.push('No matching employee rows found for this PAYE return period.');
    return warnings;
  }
  if (template.validationRules.requireTinOrPayerId) {
    const missingTin = rows.filter((r) => !r.tin && !r.payer_id);
    if (missingTin.length > 0) {
      warnings.push(`${missingTin.length} staff member(s) are missing a TIN / State Payer ID.`);
    }
  }
  if (template.validationRules.requireStateMatch) {
    const otherStates = rows.filter(
      (r) => !r.state_of_residence.toLowerCase().includes(template.stateCode.toLowerCase()) &&
        !r.state_of_residence.toLowerCase().includes(template.stateName.toLowerCase().split(' ')[0])
    );
    if (otherStates.length > 0) {
      warnings.push(`${otherStates.length} staff member(s) have a different State of Residence than ${template.stateName}.`);
    }
  }
  for (const col of template.columns) {
    if (col.required) {
      const missingCount = rows.filter((r) => r[col.fieldKey] === '' || r[col.fieldKey] === null || r[col.fieldKey] === undefined).length;
      if (missingCount > 0) {
        warnings.push(`Required column "${col.columnHeader}" is empty on ${missingCount} row(s).`);
      }
    }
  }
  return warnings;
}

export function exportPayeByTemplate(
  rows: PayeStandardRow[],
  template: StatePayeTemplateConfig,
  format: 'csv' | 'xlsx' | 'pdf',
  companyName: string,
  periodLabel: string
) {
  const headers = template.columns.map((c) => c.columnHeader);
  const matrix = rows.map((r) => template.columns.map((c) => r[c.fieldKey]));
  const safeState = template.stateCode.replace(/[^A-Z0-9]+/gi, '_');
  const baseName = template.isOfficialConfirmed
    ? `${safeState}_${template.returnType.toUpperCase()}_${periodLabel.replace(/\s+/g, '_')}`
    : `ROVA_Standard_${safeState}_${template.returnType.toUpperCase()}_${periodLabel.replace(/\s+/g, '_')}`;

  if (format === 'csv') {
    downloadCSV(`${baseName}.csv`, headers, matrix);
    return;
  }

  if (format === 'xlsx') {
    void downloadExcelWorkbook(`${baseName}.xlsx`, [
      {
        sheetName: `${template.stateCode} ${template.returnType}`.slice(0, 31),
        rows: [headers, ...matrix],
      },
    ]);
    return;
  }

  const labelBanner = template.isOfficialConfirmed
    ? `${template.authorityName} · Version ${template.templateVersion} (Verified ${template.lastVerifiedDate || 'Official'})`
    : `ROVA Standard PAYE Report — Official ${template.authorityName} template not uploaded yet; submit using your state portal guide.`;

  const html = `
    <p style="margin-bottom: 12px; font-size: 12px; color: #4b5563;"><strong>Status:</strong> ${labelBanner}</p>
    <table>
      <thead>
        <tr class="section-header">
          ${headers.map((h) => `<td>${h}</td>`).join('')}
        </tr>
      </thead>
      <tbody>
        ${matrix
          .map(
            (row) =>
              `<tr class="line-row">${row
                .map((cell) => `<td>${typeof cell === 'number' && cell > 100 ? formatCurrency(cell) : String(cell ?? '')}</td>`)
                .join('')}</tr>`
          )
          .join('')}
      </tbody>
    </table>
    <p style="margin-top: 16px; font-size: 11.5px; color: #6b7280;">Submission guide: ${template.submissionInstructions}</p>
  `;
  printStatementHTML(
    `${template.stateName} PAYE Schedule (${template.returnType.toUpperCase()})`,
    `Period: ${periodLabel}`,
    companyName,
    html
  );
}

/** Parses headers from an uploaded blank State IRS .csv or .xlsx template for admin column mapping */
export async function parseUploadedStateTemplateHeaders(file: File): Promise<string[]> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv')) {
    const text = await file.text();
    const firstNonEmpty = text.split(/\r?\n/).find((l) => l.trim().length > 0) || '';
    return firstNonEmpty
      .split(',')
      .map((s) => s.replace(/^"|"$/g, '').trim())
      .filter(Boolean);
  }
  const ExcelJS = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const ws = wb.worksheets[0];
  if (!ws) return [];
  const headers: string[] = [];
  for (let r = 1; r <= Math.min(10, ws.rowCount); r++) {
    const vals: string[] = [];
    ws.getRow(r).eachCell((cell) => {
      const t = String(cell.text || cell.value || '').trim();
      if (t) vals.push(t);
    });
    if (vals.length >= 3) {
      headers.push(...vals);
      break;
    }
  }
  return headers;
}
