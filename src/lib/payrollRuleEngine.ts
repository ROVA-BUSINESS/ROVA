/**
 * payrollRuleEngine.ts
 *
 * Effective-dated Nigerian Statutory Payroll & Tax Engine (NTA 2025 + Historical PITA).
 * - Never hardcodes tax rates inside UI flows: all rates come from effective-dated TaxRuleVersion records.
 * - Supports monthly, biweekly (26/yr), and weekly (52/yr) payment frequencies.
 * - Separates employee deductions withheld (liabilities) from employer statutory on-costs (expenses).
 */

import type { Employee } from './supabase';
import { parseSalaryBreakdown } from './payrollService';
import { parseEmployeeTaxMeta } from './lirsExport';

export interface PayeBand {
  /** Annual chargeable income bracket width (null for top open-ended band) */
  limit: number | null;
  rate: number;
  label: string;
}

export interface TaxRuleVersion {
  ruleCode: string;
  ruleName: string;
  effectiveFrom: string; // YYYY-MM-DD
  effectiveTo: string | null;
  hasCra: boolean;
  minimumTaxRateIfCra: number;
  rentReliefRate: number;
  rentReliefAnnualCap: number;
  monthlyMinWageExempt: number;
  employeePensionRate: number;
  employerPensionRate: number;
  pensionStaffThreshold: number;
  nhfRate: number;
  nsitfRate: number;
  itfRate: number;
  itfStaffThreshold: number;
  itfTurnoverThreshold: number;
  payeBands: PayeBand[];
  sourceReference: string;
}

export const DEFAULT_TAX_RULE_VERSIONS: TaxRuleVersion[] = [
  {
    ruleCode: 'NTA_2025',
    ruleName: 'Nigeria Tax Act 2025 (2026+ Statutory Regime)',
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    hasCra: false,
    minimumTaxRateIfCra: 0,
    rentReliefRate: 0.2,
    rentReliefAnnualCap: 500_000,
    monthlyMinWageExempt: 70_000,
    employeePensionRate: 0.08,
    employerPensionRate: 0.1,
    pensionStaffThreshold: 3,
    nhfRate: 0.025,
    nsitfRate: 0.01,
    itfRate: 0.01,
    itfStaffThreshold: 5,
    itfTurnoverThreshold: 50_000_000,
    payeBands: [
      { limit: 800_000, rate: 0, label: 'First ₦800,000 (Tax-Free)' },
      { limit: 2_200_000, rate: 0.15, label: 'Next ₦2,200,000 (₦800k – ₦3m)' },
      { limit: 9_000_000, rate: 0.18, label: 'Next ₦9,000,000 (₦3m – ₦12m)' },
      { limit: 13_000_000, rate: 0.21, label: 'Next ₦13,000,000 (₦12m – ₦25m)' },
      { limit: 25_000_000, rate: 0.23, label: 'Next ₦25,000,000 (₦25m – ₦50m)' },
      { limit: null, rate: 0.25, label: 'Balance Above ₦50,000,000' },
    ],
    sourceReference: 'Nigeria Tax Act 2025 · PRA 2014 · NHF Act · ECA (NSITF) · ITF Act',
  },
  {
    ruleCode: 'PITA_2011',
    ruleName: 'Personal Income Tax Act (Pre-2026 Historical Regime)',
    effectiveFrom: '2011-06-14',
    effectiveTo: '2025-12-31',
    hasCra: true,
    minimumTaxRateIfCra: 0.01,
    rentReliefRate: 0,
    rentReliefAnnualCap: 0,
    monthlyMinWageExempt: 30_000,
    employeePensionRate: 0.08,
    employerPensionRate: 0.1,
    pensionStaffThreshold: 3,
    nhfRate: 0.025,
    nsitfRate: 0.01,
    itfRate: 0.01,
    itfStaffThreshold: 5,
    itfTurnoverThreshold: 50_000_000,
    payeBands: [
      { limit: 300_000, rate: 0.07, label: 'First ₦300,000' },
      { limit: 300_000, rate: 0.11, label: 'Next ₦300,000' },
      { limit: 500_000, rate: 0.15, label: 'Next ₦500,000' },
      { limit: 500_000, rate: 0.19, label: 'Next ₦500,000' },
      { limit: 1_600_000, rate: 0.21, label: 'Next ₦1,600,000' },
      { limit: null, rate: 0.24, label: 'Balance Above ₦3,200,000' },
    ],
    sourceReference: 'PITA (Cap P8 LFN 2004, as amended Finance Act 2020)',
  },
];

export function resolveEffectiveTaxRule(
  periodDate: string,
  customRules: TaxRuleVersion[] = DEFAULT_TAX_RULE_VERSIONS,
  overrideRuleCode?: string
): TaxRuleVersion {
  if (overrideRuleCode) {
    const exact = customRules.find((r) => r.ruleCode === overrideRuleCode);
    if (exact) return exact;
  }
  const target = (periodDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const match = customRules.find((r) => {
    const afterStart = target >= r.effectiveFrom;
    const beforeEnd = !r.effectiveTo || target <= r.effectiveTo;
    return afterStart && beforeEnd;
  });
  return match || customRules[0] || DEFAULT_TAX_RULE_VERSIONS[0];
}

export interface VariableEarningsInput {
  basicSalary?: number;
  housingAllowance?: number;
  transportAllowance?: number;
  utilityAllowance?: number;
  medicalAllowance?: number;
  otherAllowances?: number;
  bonuses?: number;
  commissions?: number;
  overtimePay?: number;
  taxableBenefits?: number;
  otherDeductions?: number;
  salaryAdvanceDeduction?: number;
  loanRepaymentDeduction?: number;
  nhfOptIn?: boolean;
  nhisContributionAnnual?: number;
  lifeAssuranceAnnual?: number;
  annualRentPaid?: number;
  healthInsuranceAnnual?: number;
  pensionEnabled?: boolean;
}

export interface CompanyStatutoryContext {
  activeStaffCount: number;
  annualTurnover?: number;
  enforcePensionThreshold?: boolean; // defaults true (applicable if >= 3 staff or employee explicitly opted in)
  enableNsitf?: boolean;
  enableItf?: boolean;
}

export interface ComprehensivePayrollLine {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  paymentFrequency: 'monthly' | 'biweekly' | 'weekly';
  ruleCodeUsed: string;
  // Earnings
  basicSalary: number;
  housingAllowance: number;
  transportAllowance: number;
  utilityAllowance: number;
  medicalAllowance: number;
  otherAllowances: number;
  bonuses: number;
  commissions: number;
  overtimePay: number;
  taxableBenefits: number;
  grossSalary: number;
  // Statutory Reliefs & Tax Base
  pensionApplicable: boolean;
  employeePension: number;
  nhfApplicable: boolean;
  nhfDeduction: number;
  nhisMonthlyRelief: number;
  lifeAssuranceMonthlyRelief: number;
  rentReliefMonthly: number;
  craMonthlyRelief: number;
  totalReliefsMonthly: number;
  taxableIncome: number;
  payeTax: number;
  // Other deductions & net
  salaryAdvanceDeduction: number;
  loanRepaymentDeduction: number;
  otherAuthorisedDeductions: number;
  totalDeductions: number;
  netPay: number;
  // Employer statutory obligations (NOT deducted from employee)
  employerPension: number;
  nsitfContribution: number;
  itfProvision: number;
  totalEmployerContributions: number;
  totalEmployerCost: number;
}

function periodsPerYear(freq: 'monthly' | 'biweekly' | 'weekly'): number {
  if (freq === 'biweekly') return 26;
  if (freq === 'weekly') return 52;
  return 12;
}

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function computeProgressiveBandsTax(annualChargeable: number, bands: PayeBand[]): number {
  let remaining = Math.max(0, annualChargeable);
  let tax = 0;
  for (const b of bands) {
    if (remaining <= 0) break;
    const slice = b.limit === null ? remaining : Math.min(remaining, b.limit);
    tax += slice * b.rate;
    remaining -= slice;
  }
  return tax;
}

export function calculateComprehensiveEmployeePayroll(
  emp: Employee,
  overrides: VariableEarningsInput = {},
  rule: TaxRuleVersion = DEFAULT_TAX_RULE_VERSIONS[0],
  company: CompanyStatutoryContext = { activeStaffCount: 1, enableNsitf: true }
): ComprehensivePayrollLine {
  const freq = emp.payment_frequency || 'monthly';
  const periods = periodsPerYear(freq);
  const parsed = parseSalaryBreakdown(emp.notes, emp.gross_salary);
  const taxMeta = parseEmployeeTaxMeta(emp.notes);

  const basicSalary = round2(overrides.basicSalary ?? (emp.basic_salary || parsed.basic));
  const housingAllowance = round2(overrides.housingAllowance ?? (emp.housing_allowance || parsed.housing));
  const transportAllowance = round2(overrides.transportAllowance ?? (emp.transport_allowance || parsed.transport));
  const utilityAllowance = round2(overrides.utilityAllowance ?? (emp.utility_allowance || 0));
  const medicalAllowance = round2(overrides.medicalAllowance ?? (emp.medical_allowance || 0));
  const otherAllowances = round2(overrides.otherAllowances ?? (emp.other_allowances || parsed.other));
  const bonuses = round2(overrides.bonuses ?? 0);
  const commissions = round2(overrides.commissions ?? 0);
  const overtimePay = round2(overrides.overtimePay ?? 0);
  const taxableBenefits = round2(overrides.taxableBenefits ?? 0);

  const grossSalary = round2(
    basicSalary +
      housingAllowance +
      transportAllowance +
      utilityAllowance +
      medicalAllowance +
      otherAllowances +
      bonuses +
      commissions +
      overtimePay +
      taxableBenefits
  );

  const annualGross = grossSalary * periods;
  const monthlyEquivalentGross = annualGross / 12;

  // PRA 2014: Pension on Basic + Housing + Transport; compulsory at >= 3 staff or voluntary opt-in
  const pensionBase = basicSalary + housingAllowance + transportAllowance;
  const explicitlyOptedOut = overrides.pensionEnabled === false || emp.pension_enabled === false || (emp.pension_rate ?? 8) <= 0;
  const meetsStaffThreshold =
    company.enforcePensionThreshold === false ||
    company.activeStaffCount >= rule.pensionStaffThreshold ||
    emp.pension_enabled === true ||
    (emp.pension_rate ?? 8) > 0;
  const pensionApplicable = !explicitlyOptedOut && meetsStaffThreshold && pensionBase > 0;

  const empPenRate = emp.pension_rate > 0 ? emp.pension_rate / 100 : rule.employeePensionRate;
  const employeePension = pensionApplicable ? round2(pensionBase * empPenRate) : 0;
  const employerPension = pensionApplicable ? round2(pensionBase * rule.employerPensionRate) : 0;

  // NHF: 2.5% of Basic if opted-in and earning >= minimum wage
  const nhfOpted =
    overrides.nhfOptIn ??
    Boolean(emp.nhf_enabled || emp.notes?.includes('nhf=1'));
  const nhfApplicable = nhfOpted && monthlyEquivalentGross >= rule.monthlyMinWageExempt && basicSalary > 0;
  const nhfDeduction = nhfApplicable ? round2(basicSalary * rule.nhfRate) : 0;

  // Tax-deductible statutory reliefs (annualized then pro-rated to period)
  const annualRent = Number(overrides.annualRentPaid ?? emp.annual_rent_paid ?? taxMeta.annualRent ?? 0);
  const annualRentRelief = rule.hasCra
    ? 0
    : Math.min(annualRent * rule.rentReliefRate, rule.rentReliefAnnualCap);

  const annualNhis = Number(overrides.nhisContributionAnnual ?? overrides.healthInsuranceAnnual ?? emp.health_insurance_annual ?? 0);
  const annualLifeAssurance = Number(overrides.lifeAssuranceAnnual ?? emp.life_assurance_annual ?? 0);
  const annualCra = rule.hasCra
    ? Math.max(200_000, annualGross * 0.01) + annualGross * 0.2
    : 0;

  const totalAnnualTaxExemptDeductions =
    employeePension * periods +
    nhfDeduction * periods +
    annualRentRelief +
    annualNhis +
    annualLifeAssurance +
    annualCra;

  const annualChargeable = Math.max(0, annualGross - totalAnnualTaxExemptDeductions);
  const taxableIncome = round2(annualChargeable / periods);

  let annualPaye = 0;
  if (monthlyEquivalentGross > rule.monthlyMinWageExempt) {
    annualPaye = computeProgressiveBandsTax(annualChargeable, rule.payeBands);
    if (rule.hasCra && rule.minimumTaxRateIfCra > 0) {
      annualPaye = Math.max(annualPaye, annualGross * rule.minimumTaxRateIfCra);
    }
  }
  const payeTax = round2(annualPaye / periods);

  const salaryAdvanceDeduction = round2(overrides.salaryAdvanceDeduction ?? 0);
  const loanRepaymentDeduction = round2(overrides.loanRepaymentDeduction ?? 0);
  const otherAuthorisedDeductions = round2(overrides.otherDeductions ?? 0);

  const totalDeductions = round2(
    payeTax +
      employeePension +
      nhfDeduction +
      salaryAdvanceDeduction +
      loanRepaymentDeduction +
      otherAuthorisedDeductions
  );
  const netPay = round2(Math.max(0, grossSalary - totalDeductions));

  // Employer on-costs
  const nsitfContribution = company.enableNsitf === false ? 0 : round2(grossSalary * rule.nsitfRate);
  const itfApplicable =
    company.enableItf !== false &&
    (company.activeStaffCount >= rule.itfStaffThreshold ||
      (company.annualTurnover || 0) >= rule.itfTurnoverThreshold);
  const itfProvision = itfApplicable ? round2(grossSalary * rule.itfRate) : 0;
  const totalEmployerContributions = round2(employerPension + nsitfContribution + itfProvision);
  const totalEmployerCost = round2(grossSalary + totalEmployerContributions);

  return {
    employeeId: emp.id,
    employeeCode: emp.employee_code || `EMP-${emp.id.slice(0, 6).toUpperCase()}`,
    fullName: emp.full_name,
    paymentFrequency: freq,
    ruleCodeUsed: rule.ruleCode,
    basicSalary,
    housingAllowance,
    transportAllowance,
    utilityAllowance,
    medicalAllowance,
    otherAllowances,
    bonuses,
    commissions,
    overtimePay,
    taxableBenefits,
    grossSalary,
    pensionApplicable,
    employeePension,
    nhfApplicable,
    nhfDeduction,
    nhisMonthlyRelief: round2(annualNhis / periods),
    lifeAssuranceMonthlyRelief: round2(annualLifeAssurance / periods),
    rentReliefMonthly: round2(annualRentRelief / periods),
    craMonthlyRelief: round2(annualCra / periods),
    totalReliefsMonthly: round2((annualRentRelief + annualNhis + annualLifeAssurance + annualCra) / periods),
    taxableIncome,
    payeTax,
    salaryAdvanceDeduction,
    loanRepaymentDeduction,
    otherAuthorisedDeductions,
    totalDeductions,
    netPay,
    employerPension,
    nsitfContribution,
    itfProvision,
    totalEmployerContributions,
    totalEmployerCost,
  };
}

export interface BalancedJournalLineSpec {
  account_code: string;
  account_name: string;
  description: string;
  debit: number;
  credit: number;
}

/**
 * Generates strictly balanced double-entry accounting lines aligned with ROVA Standard COA:
 *   DR 6010 Salaries & Wages Expense (Gross Salary)
 *   DR 6020 Staff Welfare, Pensions & Statutory Contributions (Employer Pension + NSITF + ITF)
 *     CR 2060 PAYE Tax Payable (Withheld PAYE — Liability)
 *     CR 2030 Accrued Salaries & Statutory Payroll (Employee + Employer Pension, NHF, NSITF, ITF & Net Salaries)
 *     CR 1220 Staff Advances & Loans Receivable (Salary Advance + Loan Recoveries — Asset Recovery, NOT expense!)
 */
export function buildRovaPayrollAccountingJournal(
  lines: ComprehensivePayrollLine[],
  periodLabel: string
): BalancedJournalLineSpec[] {
  const sum = (fn: (l: ComprehensivePayrollLine) => number) =>
    round2(lines.reduce((s, l) => s + fn(l), 0));

  const totalGross = sum((l) => l.grossSalary);
  const totalPaye = sum((l) => l.payeTax);
  const totalEmpPension = sum((l) => l.employeePension);
  const totalEmprPension = sum((l) => l.employerPension);
  const totalNhf = sum((l) => l.nhfDeduction);
  const totalNsitf = sum((l) => l.nsitfContribution);
  const totalItf = sum((l) => l.itfProvision);
  const totalAdvancesLoans = sum((l) => l.salaryAdvanceDeduction + l.loanRepaymentDeduction + l.otherAuthorisedDeductions);
  const totalNet = sum((l) => l.netPay);
  const totalEmployerOnCost = round2(totalEmprPension + totalNsitf + totalItf);

  const journal: BalancedJournalLineSpec[] = [];

  if (totalGross > 0) {
    journal.push({
      account_code: '6010',
      account_name: 'Salaries & Wages',
      description: `Gross payroll salaries & allowances for ${periodLabel}`,
      debit: totalGross,
      credit: 0,
    });
  }

  if (totalEmployerOnCost > 0) {
    journal.push({
      account_code: '6020',
      account_name: 'Staff Welfare, Pensions & HMO',
      description: `Employer statutory contributions (Pension 10%, NSITF 1%, ITF) for ${periodLabel}`,
      debit: totalEmployerOnCost,
      credit: 0,
    });
  }

  if (totalPaye > 0) {
    journal.push({
      account_code: '2060',
      account_name: 'PAYE Tax Payable',
      description: `Employee PAYE withheld awaiting State IRS remittance (${periodLabel})`,
      debit: 0,
      credit: totalPaye,
    });
  }

  const pensionAndStatLiability = round2(totalEmpPension + totalEmprPension + totalNhf + totalNsitf + totalItf);
  if (pensionAndStatLiability > 0) {
    journal.push({
      account_code: '2030',
      account_name: 'Accrued Salaries & Statutory Payroll',
      description: `Pension (8%+10%), NHF, NSITF & ITF payable (${periodLabel})`,
      debit: 0,
      credit: pensionAndStatLiability,
    });
  }

  if (totalAdvancesLoans > 0) {
    journal.push({
      account_code: '1220',
      account_name: 'Staff Advances & Loans Receivable',
      description: `Recovery of staff advances, loans & authorised deductions (${periodLabel})`,
      debit: 0,
      credit: totalAdvancesLoans,
    });
  }

  if (totalNet > 0) {
    journal.push({
      account_code: '2030',
      account_name: 'Accrued Salaries & Statutory Payroll',
      description: `Net take-home salaries payable to staff (${periodLabel})`,
      debit: 0,
      credit: totalNet,
    });
  }

  return journal;
}
