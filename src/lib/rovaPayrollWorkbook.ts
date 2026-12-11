/**
 * rovaPayrollWorkbook.ts
 *
 * Generates and parses the official ROVA Business 7-tab Nigerian Payroll Workbook (.xlsx)
 * compliant with the Nigeria Tax Act 2025 (effective 2026):
 *   1. Guide             — Overview, instructions, and statutory rules
 *   2. Settings          — Company details, Basic/Housing/Transport split, rates, NTA 2025 bands, 37 states
 *   3. Payroll           — Connected to ROVA active employees (or fresh ROVA sample staff) with live Excel formulas
 *   4. Cash This Month   — Total cash needed, statutory deadlines, ITF estimate, PAYE split by State of Residence
 *   5. Payslip           — Printable ROVA-branded payslip with live staff selector dropdown
 *   6. Bank Transfer List— Ready-to-upload bulk bank transfer schedule
 *   7. Pension Schedule  — Ready-to-submit PFA remittance schedule
 */

import type { Employee } from './supabase';

export const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT Abuja', 'Gombe',
  'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos',
  'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
  'Taraba', 'Yobe', 'Zamfara',
] as const;

export interface RovaPayrollRowInput {
  fullName: string;
  jobTitle: string;
  stateOfResidence: string;
  monthlyGross: number;
  pensionEnabled: boolean;
  nhfEnabled: boolean;
  annualRent: number;
  otherAnnualReliefs: number;
  bankName: string;
  accountNumber: string;
  pfa: string;
  pensionPin: string;
}

/** Fresh original ROVA sample rows (completely distinct names, roles, figures, banks & PFAs) */
export const ROVA_SAMPLE_STAFF: RovaPayrollRowInput[] = [
  {
    fullName: 'Chinedu Nwosu (Sample)',
    jobTitle: 'Operations Manager',
    stateOfResidence: 'Lagos',
    monthlyGross: 185000,
    pensionEnabled: true,
    nhfEnabled: false,
    annualRent: 480000,
    otherAnnualReliefs: 0,
    bankName: 'Access Bank',
    accountNumber: '0048291734',
    pfa: 'Stanbic IBTC Pension',
    pensionPin: 'PEN200481920114',
  },
  {
    fullName: 'Amina Abdullahi (Sample)',
    jobTitle: 'Sales & Growth Lead',
    stateOfResidence: 'FCT Abuja',
    monthlyGross: 320000,
    pensionEnabled: true,
    nhfEnabled: false,
    annualRent: 900000,
    otherAnnualReliefs: 0,
    bankName: 'GTBank',
    accountNumber: '0239184756',
    pfa: 'ARM Pension',
    pensionPin: 'PEN200481920219',
  },
  {
    fullName: 'Folake Adeyemi (Sample)',
    jobTitle: 'Finance Analyst',
    stateOfResidence: 'Oyo',
    monthlyGross: 480000,
    pensionEnabled: true,
    nhfEnabled: true,
    annualRent: 1200000,
    otherAnnualReliefs: 60000,
    bankName: 'Zenith Bank',
    accountNumber: '2184930261',
    pfa: 'Leadway Pensure',
    pensionPin: 'PEN200481920327',
  },
  {
    fullName: 'Ibrahim Danjuma (Sample)',
    jobTitle: 'Senior Software Engineer',
    stateOfResidence: 'Rivers',
    monthlyGross: 820000,
    pensionEnabled: true,
    nhfEnabled: false,
    annualRent: 2400000,
    otherAnnualReliefs: 180000,
    bankName: 'First Bank',
    accountNumber: '3094827153',
    pfa: 'CrusaderSterling Pensions',
    pensionPin: 'PEN200481920438',
  },
];

/** Pure JS calculation mirroring the exact NTA 2025 Excel formulas for cached results & import */
export function computeNta2025MonthlyPayroll(row: RovaPayrollRowInput) {
  const gross = Math.max(0, Number(row.monthlyGross) || 0);
  const basic = gross * 0.5;
  const housing = gross * 0.3;
  const transport = gross * 0.2;
  const pensionEmp = row.pensionEnabled ? (basic + housing + transport) * 0.08 : 0;
  const nhf = row.nhfEnabled && gross >= 70000 ? basic * 0.025 : 0;
  const rentReliefAnnual = Math.min((Number(row.annualRent) || 0) * 0.2, 500000);
  const reliefsMonthly = (rentReliefAnnual + (Number(row.otherAnnualReliefs) || 0)) / 12;
  const taxableMonthly = Math.max(0, gross - pensionEmp - nhf - reliefsMonthly);

  let payeMonthly = 0;
  if (gross > 70000) {
    const annual = taxableMonthly * 12;
    const b1 = Math.max(0, Math.min(annual, 3000000) - 800000) * 0.15;
    const b2 = Math.max(0, Math.min(annual, 12000000) - 3000000) * 0.18;
    const b3 = Math.max(0, Math.min(annual, 25000000) - 12000000) * 0.21;
    const b4 = Math.max(0, Math.min(annual, 50000000) - 25000000) * 0.23;
    const b5 = Math.max(0, annual - 50000000) * 0.25;
    payeMonthly = (b1 + b2 + b3 + b4 + b5) / 12;
  }

  const netPay = Math.max(0, gross - pensionEmp - nhf - payeMonthly);
  const pensionEmployer = row.pensionEnabled ? (basic + housing + transport) * 0.1 : 0;
  const nsitf = gross * 0.01;
  const totalCost = gross + pensionEmployer + nsitf;

  return {
    basic,
    housing,
    transport,
    pensionEmp,
    nhf,
    reliefsMonthly,
    taxableMonthly,
    payeMonthly,
    netPay,
    pensionEmployer,
    nsitf,
    totalCost,
  };
}

export function employeeToWorkbookRow(emp: Employee): RovaPayrollRowInput {
  // Check if notes contains optional metadata tags like [STATE:Lagos] or [PFA:ARM]
  const stateMatch = emp.notes?.match(/\[STATE:([^\]]+)\]/i);
  const pfaMatch = emp.notes?.match(/\[PFA:([^\]]+)\]/i);
  const pinMatch = emp.notes?.match(/\[PIN:([^\]]+)\]/i);
  const rentMatch = emp.notes?.match(/\[RENT:(\d+(?:\.\d+)?)\]/i);

  return {
    fullName: emp.full_name || '',
    jobTitle: emp.role || emp.department || 'Staff',
    stateOfResidence: stateMatch?.[1]?.trim() || 'Lagos',
    monthlyGross: Number(emp.gross_salary) || 0,
    pensionEnabled: (emp.pension_rate ?? 8) > 0,
    nhfEnabled: false,
    annualRent: rentMatch ? Number(rentMatch[1]) : 0,
    otherAnnualReliefs: 0,
    bankName: emp.bank_name || '',
    accountNumber: emp.bank_account || '',
    pfa: pfaMatch?.[1]?.trim() || '',
    pensionPin: pinMatch?.[1]?.trim() || '',
  };
}

async function fetchRovaLogoBuffer(): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch('/rova-logo-transparent.png');
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

export interface GenerateWorkbookOptions {
  companyName: string;
  payrollMonthLabel?: string;
  paydayLabel?: string;
  employees?: Employee[];
  useSampleData?: boolean;
}

const MAX_ROWS = 50; // Rows 6..55 in Payroll sheet
const FIRST_DATA_ROW = 6;
const LAST_DATA_ROW = FIRST_DATA_ROW + MAX_ROWS - 1; // 55

const COLORS = {
  brandPurple: 'FF7C3AED',
  brandDark: 'FF1E1B4B',
  brandLight: 'FFF5F3FF',
  brandBorder: 'FFDDD6FE',
  inputYellow: 'FFFEF9C3',
  calcGrey: 'FFF3F4F6',
  white: 'FFFFFFFF',
  textDark: 'FF111827',
  textMuted: 'FF4B5563',
  borderLight: 'FFE5E7EB',
  successBg: 'FFECFDF5',
  successText: 'FF065F46',
};

const NGN_FMT = '"₦"#,##0';
const PCT_FMT = '0.0%';

export async function downloadRovaPayrollWorkbook(opts: GenerateWorkbookOptions): Promise<void> {
  const ExcelJS = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ROVA Business';
  wb.company = 'ROVA Business (rovabusiness.com)';
  wb.created = new Date();
  wb.modified = new Date();

  const now = new Date();
  const monthLabel =
    opts.payrollMonthLabel ||
    now.toLocaleDateString('en-NG', { month: 'long', year: 'numeric' });
  const paydayLabel = opts.paydayLabel || `25 ${monthLabel}`;
  const companyName = opts.companyName?.trim() || 'Your Company Ltd';

  const activeEmps = (opts.employees || []).filter((e) => e.status === 'active');
  const staffRows: RovaPayrollRowInput[] =
    opts.useSampleData || activeEmps.length === 0
      ? ROVA_SAMPLE_STAFF
      : activeEmps.map(employeeToWorkbookRow);

  // Embed ROVA Logo
  const logoBuffer = await fetchRovaLogoBuffer();
  const logoId = logoBuffer
    ? wb.addImage({
        buffer: logoBuffer,
        extension: 'png',
      })
    : null;

  const thinBorder = {
    top: { style: 'thin' as const, color: { argb: COLORS.borderLight } },
    left: { style: 'thin' as const, color: { argb: COLORS.borderLight } },
    bottom: { style: 'thin' as const, color: { argb: COLORS.borderLight } },
    right: { style: 'thin' as const, color: { argb: COLORS.borderLight } },
  };

  // ============================================================================
  // SHEET 1: Guide
  // ============================================================================
  const wsGuide = wb.addWorksheet('Guide', { views: [{ showGridLines: false }] });
  wsGuide.columns = [
    { width: 4 },
    { width: 92 },
  ];

  // Brand Banner
  wsGuide.mergeCells('B2:B3');
  const guideTitle = wsGuide.getCell('B2');
  guideTitle.value = '      ROVA Business — Nigerian Payroll Workbook (2026 / NTA 2025)';
  guideTitle.font = { name: 'Calibri', size: 18, bold: true, color: { argb: COLORS.white } };
  guideTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandDark } };
  guideTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 2 };
  wsGuide.getRow(2).height = 24;
  wsGuide.getRow(3).height = 24;

  if (logoId !== null) {
    wsGuide.addImage(logoId, {
      tl: { col: 1.08, row: 1.15 },
      ext: { width: 34, height: 34 },
    });
  }

  wsGuide.getCell('B4').value =
    'Powered by ROVA Business · rovabusiness.com · Connected directly to ROVA Payroll & Tax Hub';
  wsGuide.getCell('B4').font = { name: 'Calibri', size: 10.5, italic: true, color: { argb: COLORS.brandPurple } };
  wsGuide.getRow(4).height = 20;

  const guideSections: Array<{ heading?: string; body?: string }> = [
    { heading: 'What this workbook does' },
    {
      body: 'Automatically computes each employee’s monthly PAYE under the Nigeria Tax Act 2025, Pension (8% employee, 10% employer), optional NHF (2.5% of basic), and NSITF (1% employer), then produces Net Pay, printable Payslips, a Bank Transfer List, a PFA Pension Schedule, and a Monthly Cash & State PAYE breakdown.',
    },
    { heading: 'How to use it (with ROVA Payroll)' },
    {
      body: '1. Settings: Confirm your company name, payroll month, payday, and Basic/Housing/Transport split (default 50% / 30% / 20%).',
    },
    {
      body: '2. Payroll: One row per staff member. Only edit the yellow input cells — grey cells calculate automatically. If sample rows are present, replace or clear them before running live payroll.',
    },
    {
      body: '3. Cash This Month: Shows exact cash required for the month, statutory remittance deadlines, and PAYE grouped by each employee’s State of Residence.',
    },
    {
      body: '4. Payslip: Pick any employee from the dropdown in cell B2 to generate and print/save their individual monthly payslip.',
    },
    {
      body: '5. Bank Transfer List & Pension Schedule: Copy directly into your bank’s bulk transfer portal and PFA remittance schedule.',
    },
    {
      body: '6. Sync back to ROVA: You can re-upload this filled workbook on ROVA Payroll (Import from Workbook) to bulk-sync your staff roster into ROVA.',
    },
    { heading: 'Statutory rules applied (Nigeria Tax Act 2025)' },
    {
      body: '• PAYE Progressive Bands (Annual Chargeable Income): First ₦800,000 at 0%, next ₦2.2m (up to ₦3m) at 15%, next ₦9m (up to ₦12m) at 18%, next ₦13m (up to ₦25m) at 21%, next ₦25m (up to ₦50m) at 23%, and above ₦50m at 25%. No CRA. Rent Relief: 20% of verified annual rent, capped at ₦500,000/year. Staff earning ₦70,000/month or less pay ₦0 PAYE.',
    },
    {
      body: '• Pension (PRA 2014): 8% employee + 10% employer on Basic + Housing + Transport (mandatory for employers with 3+ staff).',
    },
    {
      body: '• NHF: 2.5% of Basic Salary (optional for private-sector staff; applies only at or above minimum wage).',
    },
    {
      body: '• NSITF: 1% of monthly Gross Pay, paid by the employer via Remita. ITF: 1% of annual payroll due by 1 April for employers with 5+ staff or ₦50m+ turnover.',
    },
    { heading: 'Important notes & disclaimer' },
    {
      body: 'This workbook treats each month as a steady monthly payroll cycle. For bonuses, 13th-month pay, mid-month joiners/leavers, or complex executive packages, consult your tax adviser or run full adjustments inside ROVA Business.',
    },
    {
      body: 'Need automated monthly payroll runs, WhatsApp/AI bookkeeping, and tax filing? Manage everything live at rovabusiness.com or reach our team at support@rovabusiness.com.',
    },
  ];

  let gRow = 6;
  for (const item of guideSections) {
    if (item.heading) {
      gRow += 1;
      const cell = wsGuide.getCell(`B${gRow}`);
      cell.value = item.heading;
      cell.font = { name: 'Calibri', size: 12, bold: true, color: { argb: COLORS.brandDark } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandLight } };
      cell.border = { bottom: { style: 'medium', color: { argb: COLORS.brandPurple } } };
      wsGuide.getRow(gRow).height = 22;
      gRow += 1;
    } else if (item.body) {
      const cell = wsGuide.getCell(`B${gRow}`);
      cell.value = item.body;
      cell.font = { name: 'Calibri', size: 10.5, color: { argb: COLORS.textDark } };
      cell.alignment = { wrapText: true, vertical: 'top' };
      const estimatedLines = Math.max(1, Math.ceil(item.body.length / 98));
      wsGuide.getRow(gRow).height = estimatedLines * 16 + 4;
      gRow += 1;
    }
  }

  // ============================================================================
  // SHEET 2: Settings
  // ============================================================================
  const wsSet = wb.addWorksheet('Settings');
  wsSet.columns = [
    { width: 32 },
    { width: 22 },
    { width: 16 },
    { width: 52 },
  ];

  wsSet.mergeCells('A1:D1');
  const setTitle = wsSet.getCell('A1');
  setTitle.value = 'ROVA Payroll Settings & NTA 2025 Tax Parameters';
  setTitle.font = { name: 'Calibri', size: 14, bold: true, color: { argb: COLORS.white } };
  setTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandDark } };
  wsSet.getRow(1).height = 28;

  wsSet.getCell('A2').value = 'Yellow cells are editable. Leave statutory tax rules unchanged unless Nigerian tax law changes.';
  wsSet.getCell('A2').font = { name: 'Calibri', size: 10, italic: true, color: { argb: COLORS.textMuted } };

  const styleInput = (cellRef: string) => {
    const c = wsSet.getCell(cellRef);
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.inputYellow } };
    c.border = thinBorder;
    c.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: COLORS.textDark } };
  };

  wsSet.getCell('A4').value = 'Company name';
  wsSet.getCell('B4').value = companyName;
  styleInput('B4');

  wsSet.getCell('A5').value = 'Payroll month';
  wsSet.getCell('B5').value = monthLabel;
  styleInput('B5');

  wsSet.getCell('A6').value = 'Payday';
  wsSet.getCell('B6').value = paydayLabel;
  styleInput('B6');

  // Pay split (Rows 8..12)
  wsSet.getCell('A8').value = 'Pay split (must add up to 100%)';
  wsSet.getCell('A8').font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.brandPurple } };

  wsSet.getCell('A9').value = 'Basic';
  wsSet.getCell('B9').value = 0.5;
  wsSet.getCell('B9').numFmt = PCT_FMT;
  styleInput('B9');

  wsSet.getCell('A10').value = 'Housing';
  wsSet.getCell('B10').value = 0.3;
  wsSet.getCell('B10').numFmt = PCT_FMT;
  styleInput('B10');

  wsSet.getCell('A11').value = 'Transport';
  wsSet.getCell('B11').value = 0.2;
  wsSet.getCell('B11').numFmt = PCT_FMT;
  styleInput('B11');

  wsSet.getCell('A12').value = 'Total';
  wsSet.getCell('A12').font = { bold: true };
  wsSet.getCell('B12').value = { formula: 'SUM(B9:B11)', result: 1 };
  wsSet.getCell('B12').numFmt = PCT_FMT;
  wsSet.getCell('B12').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.calcGrey } };
  wsSet.getCell('B12').font = { bold: true };
  wsSet.getCell('D12').value = 'Should read 100.0%';

  // Rates (Rows 14..21)
  wsSet.getCell('A14').value = 'Statutory Rates';
  wsSet.getCell('A14').font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.brandPurple } };

  const rateRows: Array<[number, string, number, string, string]> = [
    [15, 'Employee pension', 0.08, PCT_FMT, 'Of Basic + Housing + Transport (PRA 2014)'],
    [16, 'Employer pension', 0.1, PCT_FMT, 'Of Basic + Housing + Transport'],
    [17, 'NHF', 0.025, PCT_FMT, 'Of Basic, if the employee opts in'],
    [18, 'NSITF', 0.01, PCT_FMT, 'Of Gross Pay, paid by the employer'],
    [19, 'Minimum wage (monthly)', 70000, NGN_FMT, 'At or below this: ₦0 PAYE; NHF applies only at/above this'],
    [20, 'Rent relief rate', 0.2, PCT_FMT, 'Of annual rent paid'],
    [21, 'Rent relief cap (yearly)', 500000, NGN_FMT, 'Maximum annual rent relief under NTA 2025'],
  ];

  for (const [r, label, val, fmt, note] of rateRows) {
    wsSet.getCell(`A${r}`).value = label;
    const c = wsSet.getCell(`B${r}`);
    c.value = val;
    c.numFmt = fmt;
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.calcGrey } };
    c.border = thinBorder;
    wsSet.getCell(`D${r}`).value = note;
    wsSet.getCell(`D${r}`).font = { size: 9.5, color: { argb: COLORS.textMuted } };
  }

  // PAYE Bands (Rows 23..30)
  wsSet.getCell('A23').value = 'PAYE Bands (Nigeria Tax Act 2025, Yearly)';
  wsSet.getCell('A23').font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.brandPurple } };

  wsSet.getCell('A24').value = 'Chargeable income over';
  wsSet.getCell('B24').value = 'Rate';
  wsSet.getCell('D24').value = 'Notes';
  ['A24', 'B24', 'D24'].forEach((ref) => {
    wsSet.getCell(ref).font = { bold: true };
    wsSet.getCell(ref).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandLight } };
  });

  const payeBands: Array<[number, number, number, string]> = [
    [25, 0, 0, 'First ₦800,000 is tax-free (0%)'],
    [26, 800000, 0.15, '₦800,001 – ₦3,000,000'],
    [27, 3000000, 0.18, '₦3,000,001 – ₦12,000,000'],
    [28, 12000000, 0.21, '₦12,000,001 – ₦25,000,000'],
    [29, 25000000, 0.23, '₦25,000,001 – ₦50,000,000'],
    [30, 50000000, 0.25, 'Above ₦50,000,000'],
  ];

  for (const [r, threshold, rate, note] of payeBands) {
    wsSet.getCell(`A${r}`).value = threshold;
    wsSet.getCell(`A${r}`).numFmt = NGN_FMT;
    wsSet.getCell(`B${r}`).value = rate;
    wsSet.getCell(`B${r}`).numFmt = PCT_FMT;
    wsSet.getCell(`D${r}`).value = note;
    wsSet.getCell(`D${r}`).font = { size: 9.5, color: { argb: COLORS.textMuted } };
  }

  // States list (Rows 33..69)
  wsSet.getCell('A32').value = 'States (for dropdown validation)';
  wsSet.getCell('A32').font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.brandPurple } };
  NIGERIAN_STATES.forEach((st, idx) => {
    wsSet.getCell(`A${33 + idx}`).value = st;
  });

  // ============================================================================
  // SHEET 3: Payroll
  // ============================================================================
  const wsPay = wb.addWorksheet('Payroll', {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 5 }],
  });

  wsPay.mergeCells('A1:Y2');
  const payTitle = wsPay.getCell('A1');
  payTitle.value = `      ROVA Payroll Register — ${companyName} (${monthLabel})`;
  payTitle.font = { name: 'Calibri', size: 15, bold: true, color: { argb: COLORS.white } };
  payTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandDark } };
  payTitle.alignment = { vertical: 'middle', indent: 2 };
  wsPay.getRow(1).height = 20;
  wsPay.getRow(2).height = 20;

  if (logoId !== null) {
    wsPay.addImage(logoId, {
      tl: { col: 0.1, row: 0.12 },
      ext: { width: 30, height: 30 },
    });
  }

  wsPay.mergeCells('A3:Y3');
  wsPay.getCell('A3').value =
    'Fill in the yellow columns (B–M), one row per staff member. Grey columns (N–Y) calculate automatically under the Nigeria Tax Act 2025.';
  wsPay.getCell('A3').font = { size: 10, italic: true, color: { argb: COLORS.textMuted } };

  const payrollHeaders = [
    '#',
    'Staff name',
    'Job title',
    'State of residence',
    'Monthly gross pay',
    'Pension? (Yes/No)',
    'NHF? (Yes/No)',
    'Annual rent paid',
    'Other reliefs / year',
    'Bank',
    'Account number',
    'PFA',
    'Pension PIN',
    'Basic',
    'Housing',
    'Transport',
    'Pension (emp 8%)',
    'NHF (2.5%)',
    'Reliefs / month',
    'Taxable / month',
    'PAYE',
    'Net pay',
    'Pension (empr 10%)',
    'NSITF (1%)',
    'Total cost to company',
  ];

  const colWidths = [
    5, 26, 22, 16, 17, 15, 13, 16, 18, 16, 16, 22, 19,
    15, 15, 15, 16, 14, 15, 16, 15, 16, 17, 14, 19,
  ];
  wsPay.columns = colWidths.map((w) => ({ width: w }));

  const headerRow = wsPay.getRow(5);
  headerRow.height = 30;
  payrollHeaders.forEach((h, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.white } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: idx >= 1 && idx <= 12 ? COLORS.brandPurple : COLORS.brandDark },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = thinBorder;
  });

  // Populate 50 rows (Rows 6..55)
  for (let i = 0; i < MAX_ROWS; i++) {
    const r = FIRST_DATA_ROW + i;
    const rowData = staffRows[i];
    const calc = rowData ? computeNta2025MonthlyPayroll(rowData) : null;
    const row = wsPay.getRow(r);
    row.height = 20;

    // A: Row number
    row.getCell(1).value = { formula: `IF(B${r}="","",ROW()-5)`, result: rowData ? i + 1 : '' };
    row.getCell(1).alignment = { horizontal: 'center' };

    // B..M: Editable inputs
    row.getCell(2).value = rowData?.fullName || '';
    row.getCell(3).value = rowData?.jobTitle || '';
    row.getCell(4).value = rowData?.stateOfResidence || '';
    row.getCell(5).value = rowData ? rowData.monthlyGross : null;
    row.getCell(6).value = rowData ? (rowData.pensionEnabled ? 'Yes' : 'No') : 'Yes';
    row.getCell(7).value = rowData ? (rowData.nhfEnabled ? 'Yes' : 'No') : 'No';
    row.getCell(8).value = rowData ? rowData.annualRent : null;
    row.getCell(9).value = rowData ? rowData.otherAnnualReliefs : null;
    row.getCell(10).value = rowData?.bankName || '';
    row.getCell(11).value = rowData?.accountNumber || '';
    row.getCell(12).value = rowData?.pfa || '';
    row.getCell(13).value = rowData?.pensionPin || '';

    for (let c = 2; c <= 13; c++) {
      const cell = row.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.inputYellow } };
      cell.border = thinBorder;
      if (c === 5 || c === 8 || c === 9) cell.numFmt = NGN_FMT;
      if (c === 11) cell.numFmt = '@'; // preserve leading zeroes in account numbers
    }

    // Data validations
    row.getCell(4).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['Settings!$A$33:$A$69'],
    };
    row.getCell(6).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"Yes,No"'],
    };
    row.getCell(7).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"Yes,No"'],
    };

    // N..Y: Formula columns
    const setFormula = (colIdx: number, formula: string, result: number) => {
      const cell = row.getCell(colIdx);
      cell.value = { formula, result: rowData ? Math.round(result * 100) / 100 : 0 };
      cell.numFmt = NGN_FMT;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.calcGrey } };
      cell.border = thinBorder;
    };

    setFormula(14, `IF(E${r}="",0,E${r}*Settings!$B$9)`, calc?.basic || 0);
    setFormula(15, `IF(E${r}="",0,E${r}*Settings!$B$10)`, calc?.housing || 0);
    setFormula(16, `IF(E${r}="",0,E${r}*Settings!$B$11)`, calc?.transport || 0);
    setFormula(17, `IF(AND(E${r}<>"",F${r}="Yes"),(N${r}+O${r}+P${r})*Settings!$B$15,0)`, calc?.pensionEmp || 0);
    setFormula(18, `IF(AND(E${r}<>"",G${r}="Yes",E${r}>=Settings!$B$19),N${r}*Settings!$B$17,0)`, calc?.nhf || 0);
    setFormula(19, `IF(E${r}="",0,(MIN(H${r}*Settings!$B$20,Settings!$B$21)+I${r})/12)`, calc?.reliefsMonthly || 0);
    setFormula(20, `IF(E${r}="",0,MAX(0,E${r}-Q${r}-R${r}-S${r}))`, calc?.taxableMonthly || 0);
    setFormula(
      21,
      `IF(OR(E${r}="",E${r}<=Settings!$B$19),0,(MAX(0,MIN(T${r}*12,Settings!$A$27)-Settings!$A$26)*Settings!$B$26+MAX(0,MIN(T${r}*12,Settings!$A$28)-Settings!$A$27)*Settings!$B$27+MAX(0,MIN(T${r}*12,Settings!$A$29)-Settings!$A$28)*Settings!$B$28+MAX(0,MIN(T${r}*12,Settings!$A$30)-Settings!$A$29)*Settings!$B$29+MAX(0,T${r}*12-Settings!$A$30)*Settings!$B$30)/12)`,
      calc?.payeMonthly || 0
    );
    setFormula(22, `IF(E${r}="",0,MAX(0,E${r}-Q${r}-R${r}-U${r}))`, calc?.netPay || 0);
    row.getCell(22).font = { bold: true, color: { argb: COLORS.successText } };
    row.getCell(22).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.successBg } };

    setFormula(23, `IF(AND(E${r}<>"",F${r}="Yes"),(N${r}+O${r}+P${r})*Settings!$B$16,0)`, calc?.pensionEmployer || 0);
    setFormula(24, `IF(E${r}="",0,E${r}*Settings!$B$18)`, calc?.nsitf || 0);
    setFormula(25, `IF(E${r}="",0,E${r}+W${r}+X${r})`, calc?.totalCost || 0);
    row.getCell(25).font = { bold: true };
  }

  // Totals row (Row 56)
  const totalsRowIdx = LAST_DATA_ROW + 1;
  const totalsRow = wsPay.getRow(totalsRowIdx);
  totalsRow.height = 24;
  totalsRow.getCell(2).value = 'TOTALS';
  totalsRow.getCell(2).font = { bold: true, color: { argb: COLORS.white } };
  totalsRow.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandDark } };

  const calcs = staffRows.map(computeNta2025MonthlyPayroll);
  const sum = (fn: (c: ReturnType<typeof computeNta2025MonthlyPayroll>) => number) =>
    Math.round(calcs.reduce((a, b) => a + fn(b), 0) * 100) / 100;

  const totalCols: Array<[number, string, number]> = [
    [5, 'E', staffRows.reduce((a, b) => a + b.monthlyGross, 0)],
    [14, 'N', sum((c) => c.basic)],
    [15, 'O', sum((c) => c.housing)],
    [16, 'P', sum((c) => c.transport)],
    [17, 'Q', sum((c) => c.pensionEmp)],
    [18, 'R', sum((c) => c.nhf)],
    [19, 'S', sum((c) => c.reliefsMonthly)],
    [20, 'T', sum((c) => c.taxableMonthly)],
    [21, 'U', sum((c) => c.payeMonthly)],
    [22, 'V', sum((c) => c.netPay)],
    [23, 'W', sum((c) => c.pensionEmployer)],
    [24, 'X', sum((c) => c.nsitf)],
    [25, 'Y', sum((c) => c.totalCost)],
  ];

  for (const [colIdx, colLtr, cached] of totalCols) {
    const cell = totalsRow.getCell(colIdx);
    cell.value = { formula: `SUM(${colLtr}${FIRST_DATA_ROW}:${colLtr}${LAST_DATA_ROW})`, result: cached };
    cell.numFmt = NGN_FMT;
    cell.font = { bold: true, color: { argb: COLORS.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandDark } };
  }

  // ============================================================================
  // SHEET 4: Cash This Month
  // ============================================================================
  const wsCash = wb.addWorksheet('Cash This Month');
  wsCash.columns = [{ width: 32 }, { width: 20 }, { width: 58 }];

  wsCash.mergeCells('A1:C2');
  const cashTitle = wsCash.getCell('A1');
  cashTitle.value = `      Cash Required This Month — ${companyName} (${monthLabel})`;
  cashTitle.font = { name: 'Calibri', size: 14, bold: true, color: { argb: COLORS.white } };
  cashTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandDark } };
  cashTitle.alignment = { vertical: 'middle', indent: 2 };
  wsCash.getRow(1).height = 20;
  wsCash.getRow(2).height = 20;

  if (logoId !== null) {
    wsCash.addImage(logoId, {
      tl: { col: 0.1, row: 0.12 },
      ext: { width: 30, height: 30 },
    });
  }

  const cashHeader = wsCash.getRow(4);
  ['What', 'Amount', 'To whom, and when'].forEach((t, i) => {
    const c = cashHeader.getCell(i + 1);
    c.value = t;
    c.font = { bold: true, color: { argb: COLORS.white } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandPurple } };
  });

  const grossTot = staffRows.reduce((a, b) => a + b.monthlyGross, 0);
  const netTot = sum((c) => c.netPay);
  const payeTot = sum((c) => c.payeMonthly);
  const penEmpTot = sum((c) => c.pensionEmp);
  const penEmprTot = sum((c) => c.pensionEmployer);
  const nhfTot = sum((c) => c.nhf);
  const nsitfTot = sum((c) => c.nsitf);
  const totalCash = netTot + payeTot + penEmpTot + penEmprTot + nhfTot + nsitfTot;

  const cashItems: Array<[number, string, string, number, string, boolean?]> = [
    [5, 'Net pay to staff', `Payroll!V${totalsRowIdx}`, netTot, 'Your staff, on payday (see Bank Transfer List)'],
    [6, 'PAYE', `Payroll!U${totalsRowIdx}`, payeTot, 'Each employee’s State IRS by the 10th of next month (split below)'],
    [7, 'Pension: employee 8%', `Payroll!Q${totalsRowIdx}`, penEmpTot, 'Each employee’s PFA within 7 working days of payday'],
    [8, 'Pension: employer 10%', `Payroll!W${totalsRowIdx}`, penEmprTot, 'Same PFA remittance as above (see Pension Schedule)'],
    [9, 'NHF (2.5% of basic)', `Payroll!R${totalsRowIdx}`, nhfTot, 'Federal Mortgage Bank of Nigeria, within 1 month of deduction'],
    [10, 'NSITF (1% employer)', `Payroll!X${totalsRowIdx}`, nsitfTot, 'NSITF, monthly, through Remita'],
    [11, 'Total cash for the month', 'SUM(B5:B10)', totalCash, 'Total cash outlay needed for this payroll cycle', true],
    [12, 'Gross pay (for reference)', `Payroll!E${totalsRowIdx}`, grossTot, 'Total monthly gross salaries'],
    [13, 'On top of gross pay', 'B8+B10', penEmprTot + nsitfTot, 'Employer pension + NSITF (statutory employer on-costs)'],
  ];

  for (const [r, label, formula, result, note, bold] of cashItems) {
    wsCash.getCell(`A${r}`).value = label;
    wsCash.getCell(`B${r}`).value = { formula, result };
    wsCash.getCell(`B${r}`).numFmt = NGN_FMT;
    wsCash.getCell(`C${r}`).value = note;
    if (bold) {
      ['A', 'B', 'C'].forEach((col) => {
        wsCash.getCell(`${col}${r}`).font = { bold: true };
        wsCash.getCell(`${col}${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandLight } };
      });
    }
    ['A', 'B', 'C'].forEach((col) => {
      wsCash.getCell(`${col}${r}`).border = thinBorder;
    });
  }

  wsCash.getCell('A15').value = 'ITF (Yearly, not monthly)';
  wsCash.getCell('A15').font = { bold: true, color: { argb: COLORS.brandPurple } };
  wsCash.getCell('A16').value = 'Estimate: 1% of annualised payroll';
  wsCash.getCell('B16').value = { formula: 'B12*12*0.01', result: Math.round(grossTot * 12 * 0.01) };
  wsCash.getCell('B16').numFmt = NGN_FMT;
  wsCash.getCell('C16').value = 'Due by 1 April if you have 5+ staff or ₦50m+ annual turnover';

  // PAYE by state of residence
  wsCash.getCell('A18').value = 'PAYE by State of Residence';
  wsCash.getCell('A18').font = { size: 11, bold: true, color: { argb: COLORS.brandPurple } };
  wsCash.getCell('A19').value = 'State';
  wsCash.getCell('B19').value = 'PAYE Due';
  ['A19', 'B19'].forEach((ref) => {
    wsCash.getCell(ref).font = { bold: true, color: { argb: COLORS.white } };
    wsCash.getCell(ref).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandDark } };
  });

  const payeByState: Record<string, number> = {};
  staffRows.forEach((s, idx) => {
    const st = s.stateOfResidence || '';
    payeByState[st] = (payeByState[st] || 0) + calcs[idx].payeMonthly;
  });

  NIGERIAN_STATES.forEach((st, idx) => {
    const r = 20 + idx;
    wsCash.getCell(`A${r}`).value = st;
    wsCash.getCell(`B${r}`).value = {
      formula: `SUMIF(Payroll!$D$${FIRST_DATA_ROW}:$D$${LAST_DATA_ROW},A${r},Payroll!$U$${FIRST_DATA_ROW}:$U$${LAST_DATA_ROW})`,
      result: Math.round((payeByState[st] || 0) * 100) / 100,
    };
    wsCash.getCell(`B${r}`).numFmt = NGN_FMT;
    wsCash.getCell(`A${r}`).border = thinBorder;
    wsCash.getCell(`B${r}`).border = thinBorder;
  });

  const noStateRow = 20 + NIGERIAN_STATES.length;
  wsCash.getCell(`A${noStateRow}`).value = 'No state entered';
  wsCash.getCell(`B${noStateRow}`).value = {
    formula: `SUMIF(Payroll!$D$${FIRST_DATA_ROW}:$D$${LAST_DATA_ROW},"",Payroll!$U$${FIRST_DATA_ROW}:$U$${LAST_DATA_ROW})`,
    result: 0,
  };
  wsCash.getCell(`B${noStateRow}`).numFmt = NGN_FMT;
  wsCash.getCell(`C${noStateRow}`).value = 'Should be ₦0. If not, fill in every employee’s State of Residence on the Payroll tab.';

  // ============================================================================
  // SHEET 5: Payslip
  // ============================================================================
  const wsSlip = wb.addWorksheet('Payslip', { views: [{ showGridLines: false }] });
  wsSlip.columns = [{ width: 28 }, { width: 20 }, { width: 28 }, { width: 22 }];

  wsSlip.getCell('A1').value = 'Choose a staff member:';
  wsSlip.getCell('A1').font = { bold: true };
  wsSlip.getCell('B1').value = staffRows[0]?.fullName || '';
  wsSlip.getCell('B1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.inputYellow } };
  wsSlip.getCell('B1').font = { bold: true };
  wsSlip.getCell('B1').border = thinBorder;
  wsSlip.getCell('B1').dataValidation = {
    type: 'list',
    allowBlank: true,
    formulae: [`Payroll!$B$${FIRST_DATA_ROW}:$B$${LAST_DATA_ROW}`],
  };
  wsSlip.getCell('C1').value = 'Print this sheet or save as PDF for each employee.';
  wsSlip.getCell('C1').font = { italic: true, size: 9.5, color: { argb: COLORS.textMuted } };

  // Branded Payslip Header
  wsSlip.mergeCells('A3:D4');
  const slipBanner = wsSlip.getCell('A3');
  slipBanner.value = {
    formula: `"      " & Settings!B4 & " — EMPLOYEE PAYSLIP (" & Settings!B5 & ")"`,
    result: `      ${companyName} — EMPLOYEE PAYSLIP (${monthLabel})`,
  };
  slipBanner.font = { name: 'Calibri', size: 14, bold: true, color: { argb: COLORS.white } };
  slipBanner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandDark } };
  slipBanner.alignment = { vertical: 'middle', indent: 2 };
  wsSlip.getRow(3).height = 20;
  wsSlip.getRow(4).height = 20;

  if (logoId !== null) {
    wsSlip.addImage(logoId, {
      tl: { col: 0.12, row: 2.15 },
      ext: { width: 30, height: 30 },
    });
  }

  const firstStaff = staffRows[0];
  const firstCalc = calcs[0];
  const lookup = (colLtr: string) =>
    `IFERROR(INDEX(Payroll!$${colLtr}$${FIRST_DATA_ROW}:$${colLtr}$${LAST_DATA_ROW},MATCH($B$1,Payroll!$B$${FIRST_DATA_ROW}:$B$${LAST_DATA_ROW},0)),"")`;
  const lookupNum = (colLtr: string) =>
    `IFERROR(INDEX(Payroll!$${colLtr}$${FIRST_DATA_ROW}:$${colLtr}$${LAST_DATA_ROW},MATCH($B$1,Payroll!$B$${FIRST_DATA_ROW}:$B$${LAST_DATA_ROW},0)),0)`;

  const metaPairs: Array<[number, string, string, string, string, string, string]> = [
    [6, 'Name', lookup('B'), firstStaff?.fullName || '', 'Bank', lookup('J'), firstStaff?.bankName || ''],
    [7, 'Job title', lookup('C'), firstStaff?.jobTitle || '', 'Account number', lookup('K'), firstStaff?.accountNumber || ''],
    [8, 'State of residence', lookup('D'), firstStaff?.stateOfResidence || '', 'PFA & PIN', `${lookup('L')}&" · "&${lookup('M')}`, firstStaff ? `${firstStaff.pfa} · ${firstStaff.pensionPin}` : ''],
  ];

  for (const [r, l1, f1, v1, l2, f2, v2] of metaPairs) {
    wsSlip.getCell(`A${r}`).value = l1;
    wsSlip.getCell(`A${r}`).font = { bold: true, color: { argb: COLORS.textMuted } };
    wsSlip.getCell(`B${r}`).value = { formula: f1, result: v1 };
    wsSlip.getCell(`C${r}`).value = l2;
    wsSlip.getCell(`C${r}`).font = { bold: true, color: { argb: COLORS.textMuted } };
    wsSlip.getCell(`D${r}`).value = { formula: f2, result: v2 };
    ['A', 'B', 'C', 'D'].forEach((c) => {
      wsSlip.getCell(`${c}${r}`).border = thinBorder;
    });
  }

  // Earnings vs Deductions table
  wsSlip.getCell('A10').value = 'Earnings';
  wsSlip.getCell('B10').value = 'Amount';
  wsSlip.getCell('C10').value = 'Deductions';
  wsSlip.getCell('D10').value = 'Amount';
  ['A10', 'B10', 'C10', 'D10'].forEach((ref) => {
    wsSlip.getCell(ref).font = { bold: true, color: { argb: COLORS.white } };
    wsSlip.getCell(ref).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandPurple } };
  });

  const slipLines: Array<[number, string, string, number, string, string, number]> = [
    [11, 'Basic', lookupNum('N'), firstCalc?.basic || 0, 'PAYE (NTA 2025)', lookupNum('U'), firstCalc?.payeMonthly || 0],
    [12, 'Housing', lookupNum('O'), firstCalc?.housing || 0, 'Pension (Employee 8%)', lookupNum('Q'), firstCalc?.pensionEmp || 0],
    [13, 'Transport', lookupNum('P'), firstCalc?.transport || 0, 'NHF (2.5% of Basic)', lookupNum('R'), firstCalc?.nhf || 0],
  ];

  for (const [r, l1, f1, v1, l2, f2, v2] of slipLines) {
    wsSlip.getCell(`A${r}`).value = l1;
    wsSlip.getCell(`B${r}`).value = { formula: f1, result: v1 };
    wsSlip.getCell(`B${r}`).numFmt = NGN_FMT;
    wsSlip.getCell(`C${r}`).value = l2;
    wsSlip.getCell(`D${r}`).value = { formula: f2, result: v2 };
    wsSlip.getCell(`D${r}`).numFmt = NGN_FMT;
    ['A', 'B', 'C', 'D'].forEach((c) => {
      wsSlip.getCell(`${c}${r}`).border = thinBorder;
    });
  }

  wsSlip.getCell('A15').value = 'Gross Pay';
  wsSlip.getCell('A15').font = { bold: true };
  wsSlip.getCell('B15').value = { formula: lookupNum('E'), result: firstStaff?.monthlyGross || 0 };
  wsSlip.getCell('B15').numFmt = NGN_FMT;
  wsSlip.getCell('B15').font = { bold: true };

  wsSlip.getCell('C15').value = 'Total Deductions';
  wsSlip.getCell('C15').font = { bold: true };
  wsSlip.getCell('D15').value = {
    formula: 'SUM(D11:D13)',
    result: firstCalc ? firstCalc.payeMonthly + firstCalc.pensionEmp + firstCalc.nhf : 0,
  };
  wsSlip.getCell('D15').numFmt = NGN_FMT;
  wsSlip.getCell('D15').font = { bold: true };

  wsSlip.getCell('C17').value = 'NET PAY (TAKE-HOME)';
  wsSlip.getCell('C17').font = { size: 12, bold: true, color: { argb: COLORS.successText } };
  wsSlip.getCell('C17').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.successBg } };
  wsSlip.getCell('D17').value = { formula: lookupNum('V'), result: firstCalc?.netPay || 0 };
  wsSlip.getCell('D17').numFmt = NGN_FMT;
  wsSlip.getCell('D17').font = { size: 12, bold: true, color: { argb: COLORS.successText } };
  wsSlip.getCell('D17').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.successBg } };

  wsSlip.getCell('A19').value = 'Paid by your employer on top of your salary';
  wsSlip.getCell('A19').font = { bold: true, color: { argb: COLORS.brandPurple } };
  wsSlip.getCell('A20').value = 'Employer Pension (10%), remitted to your PFA';
  wsSlip.getCell('B20').value = { formula: lookupNum('W'), result: firstCalc?.pensionEmployer || 0 };
  wsSlip.getCell('B20').numFmt = NGN_FMT;

  wsSlip.mergeCells('A22:D22');
  wsSlip.getCell('A22').value =
    'PAYE computed under the Nigeria Tax Act 2025. Generated with ROVA Business Payroll (rovabusiness.com).';
  wsSlip.getCell('A22').font = { size: 9.5, italic: true, color: { argb: COLORS.textMuted } };

  // ============================================================================
  // SHEET 6: Bank Transfer List
  // ============================================================================
  const wsBank = wb.addWorksheet('Bank Transfer List');
  wsBank.columns = [{ width: 28 }, { width: 22 }, { width: 18 }, { width: 18 }];

  wsBank.mergeCells('A1:D1');
  wsBank.getCell('A1').value = `Bank Transfer List — ${companyName} (${monthLabel})`;
  wsBank.getCell('A1').font = { size: 14, bold: true, color: { argb: COLORS.white } };
  wsBank.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandDark } };
  wsBank.getRow(1).height = 26;

  wsBank.getCell('A2').value = 'Copy into your bank’s bulk transfer template. Verify the exact column order required by your bank.';
  wsBank.getCell('A2').font = { italic: true, size: 9.5, color: { argb: COLORS.textMuted } };

  ['Staff name', 'Bank', 'Account number', 'Net pay'].forEach((h, i) => {
    const c = wsBank.getRow(4).getCell(i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: COLORS.white } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandPurple } };
  });

  for (let i = 0; i < MAX_ROWS; i++) {
    const srcR = FIRST_DATA_ROW + i;
    const dstR = 5 + i;
    const rowData = staffRows[i];
    const calc = calcs[i];
    wsBank.getCell(`A${dstR}`).value = { formula: `IF(Payroll!B${srcR}="","",Payroll!B${srcR})`, result: rowData?.fullName || '' };
    wsBank.getCell(`B${dstR}`).value = { formula: `IF(Payroll!B${srcR}="","",Payroll!J${srcR})`, result: rowData?.bankName || '' };
    wsBank.getCell(`C${dstR}`).value = { formula: `IF(Payroll!B${srcR}="","",Payroll!K${srcR})`, result: rowData?.accountNumber || '' };
    wsBank.getCell(`C${dstR}`).numFmt = '@';
    wsBank.getCell(`D${dstR}`).value = { formula: `IF(Payroll!B${srcR}="",0,Payroll!V${srcR})`, result: calc?.netPay || 0 };
    wsBank.getCell(`D${dstR}`).numFmt = NGN_FMT;
  }

  const bankTotRow = 5 + MAX_ROWS;
  wsBank.getCell(`C${bankTotRow}`).value = 'Total';
  wsBank.getCell(`C${bankTotRow}`).font = { bold: true };
  wsBank.getCell(`D${bankTotRow}`).value = { formula: `SUM(D5:D${bankTotRow - 1})`, result: netTot };
  wsBank.getCell(`D${bankTotRow}`).numFmt = NGN_FMT;
  wsBank.getCell(`D${bankTotRow}`).font = { bold: true };

  // ============================================================================
  // SHEET 7: Pension Schedule
  // ============================================================================
  const wsPen = wb.addWorksheet('Pension Schedule');
  wsPen.columns = [{ width: 28 }, { width: 24 }, { width: 20 }, { width: 16 }, { width: 16 }, { width: 16 }];

  wsPen.mergeCells('A1:F1');
  wsPen.getCell('A1').value = `Pension Remittance Schedule — ${companyName} (${monthLabel})`;
  wsPen.getCell('A1').font = { size: 14, bold: true, color: { argb: COLORS.white } };
  wsPen.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandDark } };
  wsPen.getRow(1).height = 26;

  ['Staff name', 'PFA', 'Pension PIN', 'Employee 8%', 'Employer 10%', 'Total'].forEach((h, i) => {
    const c = wsPen.getRow(4).getCell(i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: COLORS.white } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.brandPurple } };
  });

  for (let i = 0; i < MAX_ROWS; i++) {
    const srcR = FIRST_DATA_ROW + i;
    const dstR = 5 + i;
    const rowData = staffRows[i];
    const calc = calcs[i];
    wsPen.getCell(`A${dstR}`).value = { formula: `IF(Payroll!B${srcR}="","",Payroll!B${srcR})`, result: rowData?.fullName || '' };
    wsPen.getCell(`B${dstR}`).value = { formula: `IF(Payroll!B${srcR}="","",Payroll!L${srcR})`, result: rowData?.pfa || '' };
    wsPen.getCell(`C${dstR}`).value = { formula: `IF(Payroll!B${srcR}="","",Payroll!M${srcR})`, result: rowData?.pensionPin || '' };
    wsPen.getCell(`D${dstR}`).value = { formula: `IF(Payroll!B${srcR}="",0,Payroll!Q${srcR})`, result: calc?.pensionEmp || 0 };
    wsPen.getCell(`D${dstR}`).numFmt = NGN_FMT;
    wsPen.getCell(`E${dstR}`).value = { formula: `IF(Payroll!B${srcR}="",0,Payroll!W${srcR})`, result: calc?.pensionEmployer || 0 };
    wsPen.getCell(`E${dstR}`).numFmt = NGN_FMT;
    wsPen.getCell(`F${dstR}`).value = { formula: `D${dstR}+E${dstR}`, result: calc ? calc.pensionEmp + calc.pensionEmployer : 0 };
    wsPen.getCell(`F${dstR}`).numFmt = NGN_FMT;
  }

  const penTotRow = 5 + MAX_ROWS;
  wsPen.getCell(`C${penTotRow}`).value = 'Total';
  wsPen.getCell(`C${penTotRow}`).font = { bold: true };
  wsPen.getCell(`D${penTotRow}`).value = { formula: `SUM(D5:D${penTotRow - 1})`, result: penEmpTot };
  wsPen.getCell(`D${penTotRow}`).numFmt = NGN_FMT;
  wsPen.getCell(`D${penTotRow}`).font = { bold: true };
  wsPen.getCell(`E${penTotRow}`).value = { formula: `SUM(E5:E${penTotRow - 1})`, result: penEmprTot };
  wsPen.getCell(`E${penTotRow}`).numFmt = NGN_FMT;
  wsPen.getCell(`E${penTotRow}`).font = { bold: true };
  wsPen.getCell(`F${penTotRow}`).value = { formula: `SUM(F5:F${penTotRow - 1})`, result: penEmpTot + penEmprTot };
  wsPen.getCell(`F${penTotRow}`).numFmt = NGN_FMT;
  wsPen.getCell(`F${penTotRow}`).font = { bold: true };

  // Download file in browser
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = companyName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'ROVA';
  const suffix = opts.useSampleData ? 'Template' : monthLabel.replace(/\s+/g, '_');
  a.href = url;
  a.download = `ROVA_Payroll_${safeName}_${suffix}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Parse an uploaded ROVA Payroll Workbook (.xlsx) so users can bulk-import staff into ROVA Payroll.
 * Automatically skips sample rows (names containing "(Sample)") and blank rows.
 */
export async function parseRovaPayrollWorkbook(file: File): Promise<RovaPayrollRowInput[]> {
  const ExcelJS = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  const buffer = await file.arrayBuffer();
  await wb.xlsx.load(buffer);

  const ws = wb.getWorksheet('Payroll') || wb.worksheets[0];
  if (!ws) return [];

  const rows: RovaPayrollRowInput[] = [];
  ws.eachRow((row, rowNumber) => {
    if (rowNumber < FIRST_DATA_ROW) return;
    const rawName = String(row.getCell(2).text || row.getCell(2).value || '').trim();
    if (!rawName || rawName.toUpperCase() === 'TOTALS' || /\(sample\)/i.test(rawName)) return;

    const grossVal = row.getCell(5).value;
    const monthlyGross =
      typeof grossVal === 'number'
        ? grossVal
        : Number(String(grossVal ?? '').replace(/[^0-9.]/g, '')) || 0;
    if (monthlyGross <= 0) return;

    const pensionText = String(row.getCell(6).text || row.getCell(6).value || 'Yes').trim().toLowerCase();
    const nhfText = String(row.getCell(7).text || row.getCell(7).value || 'No').trim().toLowerCase();

    rows.push({
      fullName: rawName,
      jobTitle: String(row.getCell(3).text || row.getCell(3).value || 'Staff').trim(),
      stateOfResidence: String(row.getCell(4).text || row.getCell(4).value || 'Lagos').trim(),
      monthlyGross,
      pensionEnabled: pensionText !== 'no',
      nhfEnabled: nhfText === 'yes',
      annualRent: Number(row.getCell(8).value) || 0,
      otherAnnualReliefs: Number(row.getCell(9).value) || 0,
      bankName: String(row.getCell(10).text || row.getCell(10).value || '').trim(),
      accountNumber: String(row.getCell(11).text || row.getCell(11).value || '').trim(),
      pfa: String(row.getCell(12).text || row.getCell(12).value || '').trim(),
      pensionPin: String(row.getCell(13).text || row.getCell(13).value || '').trim(),
    });
  });

  return rows;
}
