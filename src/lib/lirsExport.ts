/**
 * lirsExport.ts
 *
 * Official Lagos State Internal Revenue Service (LIRS e-Tax) CSV exporters:
 *   1. Monthly PAYE Remittance Schedule (exact 23-column LIRS e-Tax header)
 *   2. Annual Employer Returns — Form H1 (exact 14-column LIRS e-Tax header)
 *
 * Also provides shared metadata tag helpers for storing State of Residence,
 * LIRS Payer ID, JRB/JTB Tax ID, and Nationality inside `employees.notes`.
 */

import type { Employee } from './supabase';
import { downloadCSV } from './export';
import { parseSalaryBreakdown } from './payrollService';
import { computeNta2025MonthlyPayroll } from './rovaPayrollWorkbook';

export interface EmployeeTaxMeta {
  stateOfResidence: string;
  payerId: string;
  jrbTaxId: string;
  nationality: string;
  pfa: string;
  pensionPin: string;
  annualRent: number;
}

export function parseEmployeeTaxMeta(notes?: string | null): EmployeeTaxMeta {
  const raw = notes || '';
  const pick = (tag: string) => raw.match(new RegExp(`\\[${tag}:([^\\]]+)\\]`, 'i'))?.[1]?.trim() || '';
  return {
    stateOfResidence: pick('STATE') || 'Lagos',
    payerId: pick('PAYER_ID'),
    jrbTaxId: pick('JRB_TIN'),
    nationality: pick('NATIONALITY') || 'Nigerian',
    pfa: pick('PFA'),
    pensionPin: pick('PIN'),
    annualRent: Number(pick('RENT')) || 0,
  };
}

export function encodeEmployeeTaxMeta(existingNotes: string, meta: Partial<EmployeeTaxMeta>): string {
  // Strip any previous copies of these tags while keeping salary breakdown & free-text notes intact
  let cleaned = (existingNotes || '')
    .replace(/\s*\[(STATE|PAYER_ID|JRB_TIN|NATIONALITY|PFA|PIN|RENT):[^\]]*\]/gi, '')
    .trim();

  const tags: string[] = [];
  if (meta.stateOfResidence?.trim()) tags.push(`[STATE:${meta.stateOfResidence.trim()}]`);
  if (meta.payerId?.trim()) tags.push(`[PAYER_ID:${meta.payerId.trim()}]`);
  if (meta.jrbTaxId?.trim()) tags.push(`[JRB_TIN:${meta.jrbTaxId.trim()}]`);
  if (meta.nationality?.trim() && meta.nationality.trim().toLowerCase() !== 'nigerian') {
    tags.push(`[NATIONALITY:${meta.nationality.trim()}]`);
  }
  if (meta.pfa?.trim()) tags.push(`[PFA:${meta.pfa.trim()}]`);
  if (meta.pensionPin?.trim()) tags.push(`[PIN:${meta.pensionPin.trim()}]`);
  if (meta.annualRent && meta.annualRent > 0) tags.push(`[RENT:${Math.round(meta.annualRent)}]`);

  if (tags.length === 0) return cleaned;
  return cleaned ? `${cleaned} ${tags.join(' ')}` : tags.join(' ');
}

function splitFullName(fullName: string): { surname: string; firstName: string; middleName: string } {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { surname: '', firstName: '', middleName: '' };
  if (parts.length === 1) return { surname: parts[0], firstName: '', middleName: '' };
  if (parts.length === 2) return { firstName: parts[0], surname: parts[1], middleName: '' };
  return {
    firstName: parts[0],
    middleName: parts.slice(1, -1).join(' '),
    surname: parts[parts.length - 1],
  };
}

function computeMonthsInYear(startDate?: string | null, endDate?: string | null, year?: number): number {
  const targetYear = year || new Date().getFullYear();
  let startMonth = 1;
  let endMonth = 12;

  if (startDate) {
    const d = new Date(startDate);
    if (!Number.isNaN(d.getTime())) {
      if (d.getFullYear() > targetYear) return 0;
      if (d.getFullYear() === targetYear) startMonth = d.getMonth() + 1;
    }
  }

  if (endDate) {
    const d = new Date(endDate);
    if (!Number.isNaN(d.getTime())) {
      if (d.getFullYear() < targetYear) return 0;
      if (d.getFullYear() === targetYear) endMonth = d.getMonth() + 1;
    }
  }

  return Math.max(1, Math.min(12, endMonth - startMonth + 1));
}

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

/**
 * Official LIRS e-Tax Monthly PAYE Remittance CSV (23 exact columns)
 */
export function exportLirsMonthlyPayeCSV(
  employees: Employee[],
  options?: { monthLabel?: string; onlyLagosResidents?: boolean }
): { exportedCount: number } {
  const active = employees.filter((e) => e.status === 'active');
  const filtered = options?.onlyLagosResidents
    ? active.filter((e) => parseEmployeeTaxMeta(e.notes).stateOfResidence.toLowerCase() === 'lagos')
    : active;

  const headers = [
    'name',
    'tax_payer_number',
    'nationality',
    'designation',
    'no_of_months',
    '1-Basic Salary',
    '2-Housing',
    '3-Transport',
    '4-Furniture',
    '5-Education',
    '6-Lunch',
    '7-Passage',
    '8-Leave',
    '9-Bonus',
    '10-13th Month',
    '11-Utility',
    '12-Other Allowances',
    '13-NHF',
    '14-NHIS',
    '15-National Pension Scheme',
    '16-Life Assurance',
    'gross_income',
    'tax_payable',
  ];

  const rows = filtered.map((emp) => {
    const meta = parseEmployeeTaxMeta(emp.notes);
    const gross = Number(emp.gross_salary) || 0;
    const breakdown = parseSalaryBreakdown(emp.notes, gross);
    const basic = breakdown.basic || Math.round(gross * 0.5);
    const housing = breakdown.housing || Math.round(gross * 0.3);
    const transport = breakdown.transport || Math.round(gross * 0.2);
    const other = breakdown.other || 0;

    const pensionRate = emp.pension_rate ?? 8;
    const pension = pensionRate > 0 ? round2((basic + housing + transport) * (pensionRate / 100)) : 0;

    const ntaCalc = computeNta2025MonthlyPayroll({
      fullName: emp.full_name,
      jobTitle: emp.role || 'Staff',
      stateOfResidence: meta.stateOfResidence,
      monthlyGross: gross,
      pensionEnabled: pensionRate > 0,
      nhfEnabled: false,
      annualRent: meta.annualRent,
      otherAnnualReliefs: 0,
      bankName: emp.bank_name || '',
      accountNumber: emp.bank_account || '',
      pfa: meta.pfa,
      pensionPin: meta.pensionPin,
    });

    // Prefer exact NTA 2025 monthly PAYE calculation (fallback to configured rate if custom)
    const taxPayable = round2(ntaCalc.payeMonthly);

    return [
      emp.full_name,
      meta.payerId || meta.jrbTaxId || '',
      meta.nationality,
      emp.role || emp.department || 'Staff',
      1, // Monthly remittance = 1 month
      round2(basic),
      round2(housing),
      round2(transport),
      0, // 4-Furniture
      0, // 5-Education
      0, // 6-Lunch
      0, // 7-Passage
      0, // 8-Leave
      0, // 9-Bonus
      0, // 10-13th Month
      0, // 11-Utility
      round2(other),
      0, // 13-NHF
      0, // 14-NHIS
      pension, // 15-National Pension Scheme
      0, // 16-Life Assurance
      round2(gross),
      taxPayable,
    ];
  });

  const period = options?.monthLabel || new Date().toISOString().slice(0, 7);
  downloadCSV(`LIRS_Monthly_PAYE_${period}.csv`, headers, rows);
  return { exportedCount: rows.length };
}

/**
 * Official LIRS e-Tax Annual Employer Returns — Form H1 CSV (14 exact columns)
 */
export function exportLirsAnnualFormH1CSV(
  employees: Employee[],
  year = new Date().getFullYear(),
  options?: { onlyLagosResidents?: boolean }
): { exportedCount: number } {
  const list = options?.onlyLagosResidents
    ? employees.filter((e) => parseEmployeeTaxMeta(e.notes).stateOfResidence.toLowerCase() === 'lagos')
    : employees;

  const headers = [
    'SURNAME',
    'FIRST NAME',
    'MIDDLE NAME',
    'DESIGNATION',
    'NATIONALITY',
    'NUMBER OF MONTHS',
    'DEVELOPMENT LEVY',
    'GROSS INCOME',
    'CHARGEABLE INCOME',
    'ANNUAL TAX PAID',
    'PAYER ID',
    'JRB TAX ID',
    'STAFF PHONE NUMBER',
    'STAFF EMAIL ADDRESS',
  ];

  const rows = list.map((emp) => {
    const meta = parseEmployeeTaxMeta(emp.notes);
    const { surname, firstName, middleName } = splitFullName(emp.full_name);
    const months = computeMonthsInYear(emp.start_date, emp.end_date, year);
    const monthlyGross = Number(emp.gross_salary) || 0;
    const annualGross = round2(monthlyGross * months);

    const ntaCalc = computeNta2025MonthlyPayroll({
      fullName: emp.full_name,
      jobTitle: emp.role || 'Staff',
      stateOfResidence: meta.stateOfResidence,
      monthlyGross,
      pensionEnabled: (emp.pension_rate ?? 8) > 0,
      nhfEnabled: false,
      annualRent: meta.annualRent,
      otherAnnualReliefs: 0,
      bankName: emp.bank_name || '',
      accountNumber: emp.bank_account || '',
      pfa: meta.pfa,
      pensionPin: meta.pensionPin,
    });

    const annualChargeable = round2(ntaCalc.taxableMonthly * months);
    const annualTaxPaid = round2(ntaCalc.payeMonthly * months);
    // Lagos State Development Levy is ₦100 per taxable individual per year
    const developmentLevy = annualTaxPaid > 0 ? 100 : 0;

    return [
      surname,
      firstName,
      middleName,
      emp.role || emp.department || 'Staff',
      meta.nationality,
      months,
      developmentLevy,
      annualGross,
      annualChargeable,
      annualTaxPaid,
      meta.payerId,
      meta.jrbTaxId,
      emp.phone || '',
      emp.email || '',
    ];
  });

  downloadCSV(`LIRS_Annual_Form_H1_${year}.csv`, headers, rows);
  return { exportedCount: rows.length };
}
