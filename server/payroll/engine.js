/**
 * server/payroll/engine.js
 *
 * Server-side validation & effective-dated computation engine for ROVA Payroll.
 * Validates client payroll preview calculations on the backend before approval/posting.
 */

const NTA_2025_DEFAULT = {
  ruleCode: 'NTA_2025',
  hasCra: false,
  minimumTaxRateIfCra: 0,
  rentReliefRate: 0.2,
  rentReliefAnnualCap: 500000,
  monthlyMinWageExempt: 70000,
  employeePensionRate: 0.08,
  employerPensionRate: 0.1,
  pensionStaffThreshold: 3,
  nhfRate: 0.025,
  nsitfRate: 0.01,
  itfRate: 0.01,
  itfStaffThreshold: 5,
  itfTurnoverThreshold: 50000000,
  payeBands: [
    { limit: 800000, rate: 0 },
    { limit: 2200000, rate: 0.15 },
    { limit: 9000000, rate: 0.18 },
    { limit: 13000000, rate: 0.21 },
    { limit: 25000000, rate: 0.23 },
    { limit: null, rate: 0.25 },
  ],
};

const PITA_2011_DEFAULT = {
  ruleCode: 'PITA_2011',
  hasCra: true,
  minimumTaxRateIfCra: 0.01,
  rentReliefRate: 0,
  rentReliefAnnualCap: 0,
  monthlyMinWageExempt: 30000,
  employeePensionRate: 0.08,
  employerPensionRate: 0.1,
  pensionStaffThreshold: 3,
  nhfRate: 0.025,
  nsitfRate: 0.01,
  itfRate: 0.01,
  itfStaffThreshold: 5,
  itfTurnoverThreshold: 50000000,
  payeBands: [
    { limit: 300000, rate: 0.07 },
    { limit: 300000, rate: 0.11 },
    { limit: 500000, rate: 0.15 },
    { limit: 500000, rate: 0.19 },
    { limit: 1600000, rate: 0.21 },
    { limit: null, rate: 0.24 },
  ],
};

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function periodsPerYear(freq) {
  if (freq === 'biweekly') return 26;
  if (freq === 'weekly') return 52;
  return 12;
}

function computeProgressive(annualChargeable, bands) {
  let rem = Math.max(0, annualChargeable);
  let tax = 0;
  for (const b of bands) {
    if (rem <= 0) break;
    const slice = b.limit === null || b.limit === undefined ? rem : Math.min(rem, b.limit);
    tax += slice * Number(b.rate || 0);
    rem -= slice;
  }
  return tax;
}

export function validatePayrollBatch(payload = {}) {
  const periodDate = String(payload.periodDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const overrideRuleCode = payload.ruleCode ? String(payload.ruleCode) : null;
  const activeStaffCount = Number(payload.activeStaffCount) || (Array.isArray(payload.lines) ? payload.lines.length : 1);
  const annualTurnover = Number(payload.annualTurnover) || 0;

  let rule = periodDate >= '2026-01-01' ? NTA_2025_DEFAULT : PITA_2011_DEFAULT;
  if (overrideRuleCode === 'PITA_2011') rule = PITA_2011_DEFAULT;
  if (overrideRuleCode === 'NTA_2025') rule = NTA_2025_DEFAULT;
  if (payload.customRule && Array.isArray(payload.customRule.payeBands)) {
    rule = { ...rule, ...payload.customRule };
  }

  const lines = Array.isArray(payload.lines) ? payload.lines : [];
  const verifiedLines = lines.map((line) => {
    const freq = line.paymentFrequency || 'monthly';
    const periods = periodsPerYear(freq);
    const basic = round2(line.basicSalary);
    const housing = round2(line.housingAllowance);
    const transport = round2(line.transportAllowance);
    const utility = round2(line.utilityAllowance);
    const medical = round2(line.medicalAllowance);
    const otherAll = round2(line.otherAllowances);
    const bonuses = round2(line.bonuses);
    const commissions = round2(line.commissions);
    const overtime = round2(line.overtimePay);
    const taxableBenefits = round2(line.taxableBenefits);

    const gross = round2(
      basic + housing + transport + utility + medical + otherAll + bonuses + commissions + overtime + taxableBenefits
    );
    const annualGross = gross * periods;
    const monthlyEquiv = annualGross / 12;

    const penBase = basic + housing + transport;
    const pensionApplicable = line.pensionApplicable !== false && penBase > 0;
    const employeePension = pensionApplicable ? round2(penBase * rule.employeePensionRate) : 0;
    const employerPension = pensionApplicable ? round2(penBase * rule.employerPensionRate) : 0;

    const nhfApplicable = Boolean(line.nhfApplicable) && monthlyEquiv >= rule.monthlyMinWageExempt && basic > 0;
    const nhfDeduction = nhfApplicable ? round2(basic * rule.nhfRate) : 0;

    const annualRentRelief = rule.hasCra
      ? 0
      : Math.min((Number(line.annualRentPaid) || 0) * rule.rentReliefRate, rule.rentReliefAnnualCap);
    const annualNhis = Number(line.nhisContributionAnnual) || 0;
    const annualLife = Number(line.lifeAssuranceAnnual) || 0;
    const annualCra = rule.hasCra ? Math.max(200000, annualGross * 0.01) + annualGross * 0.2 : 0;

    const annualChargeable = Math.max(
      0,
      annualGross - (employeePension * periods + nhfDeduction * periods + annualRentRelief + annualNhis + annualLife + annualCra)
    );
    let annualPaye = 0;
    if (monthlyEquiv > rule.monthlyMinWageExempt) {
      annualPaye = computeProgressive(annualChargeable, rule.payeBands);
      if (rule.hasCra && rule.minimumTaxRateIfCra > 0) {
        annualPaye = Math.max(annualPaye, annualGross * rule.minimumTaxRateIfCra);
      }
    }

    const payeTax = round2(annualPaye / periods);
    const adv = round2(line.salaryAdvanceDeduction);
    const loan = round2(line.loanRepaymentDeduction);
    const otherDed = round2(line.otherAuthorisedDeductions);
    const totalDeductions = round2(payeTax + employeePension + nhfDeduction + adv + loan + otherDed);
    const netPay = round2(Math.max(0, gross - totalDeductions));

    const nsitfContribution = payload.enableNsitf === false ? 0 : round2(gross * rule.nsitfRate);
    const itfApplicable =
      payload.enableItf !== false &&
      (activeStaffCount >= rule.itfStaffThreshold || annualTurnover >= rule.itfTurnoverThreshold);
    const itfProvision = itfApplicable ? round2(gross * rule.itfRate) : 0;

    return {
      employeeId: String(line.employeeId || ''),
      grossSalary: gross,
      payeTax,
      employeePension,
      employerPension,
      nhfDeduction,
      nsitfContribution,
      itfProvision,
      totalDeductions,
      netPay,
      totalEmployerCost: round2(gross + employerPension + nsitfContribution + itfProvision),
    };
  });

  const totals = verifiedLines.reduce(
    (acc, l) => ({
      gross: round2(acc.gross + l.grossSalary),
      paye: round2(acc.paye + l.payeTax),
      employeePension: round2(acc.employeePension + l.employeePension),
      employerPension: round2(acc.employerPension + l.employerPension),
      nhf: round2(acc.nhf + l.nhfDeduction),
      nsitf: round2(acc.nsitf + l.nsitfContribution),
      itf: round2(acc.itf + l.itfProvision),
      net: round2(acc.net + l.netPay),
      employerCost: round2(acc.employerCost + l.totalEmployerCost),
    }),
    { gross: 0, paye: 0, employeePension: 0, employerPension: 0, nhf: 0, nsitf: 0, itf: 0, net: 0, employerCost: 0 }
  );

  return {
    verifiedAt: new Date().toISOString(),
    ruleCodeUsed: rule.ruleCode,
    lineCount: verifiedLines.length,
    lines: verifiedLines,
    totals,
  };
}
