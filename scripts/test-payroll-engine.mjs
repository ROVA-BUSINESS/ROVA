import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { validatePayrollBatch } from '../server/payroll/engine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

// Simple local TypeScript transpiler loader for client-side pure modules
const cache = new Map();
function loadTsModule(relPath) {
  const fullPath = path.resolve(__dirname, '..', relPath);
  if (cache.has(fullPath)) return cache.get(fullPath);

  const source = fs.readFileSync(fullPath, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });

  const mod = { exports: {} };
  const localRequire = (spec) => {
    if (spec.startsWith('./') || spec.startsWith('../')) {
      const resolved = path.resolve(path.dirname(fullPath), `${spec}.ts`);
      if (fs.existsSync(resolved)) {
        const subRel = path.relative(path.resolve(__dirname, '..'), resolved);
        return loadTsModule(subRel);
      }
    }
    return require(spec);
  };

  const fn = new Function('exports', 'require', 'module', outputText);
  fn(mod.exports, localRequire, mod);
  cache.set(fullPath, mod.exports);
  return mod.exports;
}

const {
  resolveEffectiveTaxRule,
  calculateComprehensiveEmployeePayroll,
  buildRovaPayrollAccountingJournal,
  DEFAULT_TAX_RULE_VERSIONS,
} = loadTsModule('src/lib/payrollRuleEngine.ts');

const {
  BUILTIN_STATE_PAYE_TEMPLATES,
  buildUniversalPayeDataset,
  validatePayeDatasetAgainstTemplate,
} = loadTsModule('src/lib/payeTemplateEngine.ts');

const {
  DOCUMENT_CATALOG,
  generatePayrollDocument,
} = loadTsModule('src/lib/payrollDocumentGenerator.ts');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

const SAMPLE_EMPLOYEES = [
  {
    id: 'emp-1',
    user_id: 'usr-1',
    employee_code: 'EMP-001',
    full_name: 'Chinedu Nwosu',
    email: 'chinedu@example.com',
    phone: '08030000001',
    role: 'Operations Assistant',
    department: 'Operations',
    employment_type: 'full_time',
    payment_frequency: 'monthly',
    start_date: '2025-02-01',
    end_date: null,
    status: 'active',
    basic_salary: 35000,
    housing_allowance: 21000,
    transport_allowance: 14000,
    gross_salary: 70000,
    paye_rate: 0,
    pension_rate: 8,
    pension_enabled: true,
    nhf_enabled: true,
    bank_name: 'Access Bank',
    bank_account: '0048291734',
    tax_state: 'Lagos',
    tin: '1048291001',
    pfa_name: 'Stanbic IBTC Pension',
    rsa_pin: 'PEN200481920114',
    notes: '',
    created_at: '2025-02-01T00:00:00Z',
  },
  {
    id: 'emp-2',
    user_id: 'usr-1',
    employee_code: 'EMP-002',
    full_name: 'Folake Adeyemi',
    email: 'folake@example.com',
    phone: '08030000002',
    role: 'Finance Analyst',
    department: 'Finance',
    employment_type: 'full_time',
    payment_frequency: 'monthly',
    start_date: '2024-05-10',
    end_date: null,
    status: 'active',
    basic_salary: 250000,
    housing_allowance: 150000,
    transport_allowance: 100000,
    gross_salary: 500000,
    paye_rate: 7.5,
    pension_rate: 8,
    pension_enabled: true,
    nhf_enabled: false,
    annual_rent_paid: 3000000, // 20% = 600k -> capped at 500k under NTA 2025
    bank_name: 'GTBank',
    bank_account: '0239184756',
    tax_state: 'Lagos',
    tin: '',
    pfa_name: 'ARM Pension',
    rsa_pin: 'PEN200481920219',
    notes: '',
    created_at: '2024-05-10T00:00:00Z',
  },
];

test('1. Effective-dated rule resolves PITA_2011 in 2025 and NTA_2025 in 2026', () => {
  const r2025 = resolveEffectiveTaxRule('2025-11-25');
  const r2026 = resolveEffectiveTaxRule('2026-06-01');
  assert.equal(r2025.ruleCode, 'PITA_2011');
  assert.equal(r2025.hasCra, true);
  assert.equal(r2026.ruleCode, 'NTA_2025');
  assert.equal(r2026.hasCra, false);
});

test('2. NTA 2025 minimum wage exemption (<= 70k PAYE = 0) and NHF 2.5% of Basic', () => {
  const calc = calculateComprehensiveEmployeePayroll(
    SAMPLE_EMPLOYEES[0],
    {},
    DEFAULT_TAX_RULE_VERSIONS[0],
    { activeStaffCount: 3, enableNsitf: true }
  );
  assert.equal(calc.payeTax, 0);
  assert.equal(calc.employeePension, 5600); // 8% of (35k+21k+14k)
  assert.equal(calc.employerPension, 7000); // 10%
  assert.equal(calc.nhfDeduction, 875); // 2.5% of 35,000 basic
  assert.equal(calc.nsitfContribution, 700); // 1% of 70,000 gross
});

test('3. NTA 2025 Rent Relief cap (20% of 3M = 600k capped at 500k/yr) + progressive PAYE', () => {
  const calc = calculateComprehensiveEmployeePayroll(
    SAMPLE_EMPLOYEES[1],
    {},
    DEFAULT_TAX_RULE_VERSIONS[0],
    { activeStaffCount: 5, enableItf: true, enableNsitf: true }
  );
  // Gross 500k/mo -> 6M/yr; Pension 8% of 500k = 40k/mo -> 480k/yr; Rent relief cap 500k/yr
  // Chargeable annual = 6,000,000 - 480,000 - 500,000 = 5,020,000
  // Tax = 0 (800k) + 2,200,000*0.15 (330,000) + 2,020,000*0.18 (363,600) = 693,600 / 12 = 57,800
  assert.equal(calc.employeePension, 40000);
  assert.equal(Math.round(calc.rentReliefMonthly * 12), 500000);
  assert.equal(calc.payeTax, 57800);
  assert.equal(calc.itfProvision, 5000); // 1% of 500k with >= 5 staff
});

test('4. Balanced double-entry Payroll Journal separates Liabilities from Expenses & recovers advances', () => {
  const line = calculateComprehensiveEmployeePayroll(
    SAMPLE_EMPLOYEES[1],
    { bonuses: 50000, salaryAdvanceDeduction: 25000 },
    DEFAULT_TAX_RULE_VERSIONS[0],
    { activeStaffCount: 5, enableNsitf: true, enableItf: true }
  );
  const journal = buildRovaPayrollAccountingJournal([line], 'December 2026');
  const totalDr = Math.round(journal.reduce((s, l) => s + l.debit, 0) * 100) / 100;
  const totalCr = Math.round(journal.reduce((s, l) => s + l.credit, 0) * 100) / 100;
  assert.equal(totalDr, totalCr);
  assert.ok(journal.some((l) => l.account_code === '2060' && l.credit > 0)); // PAYE liability
  assert.ok(journal.some((l) => l.account_code === '1220' && l.credit === 25000)); // Advance asset recovery
});

test('5. Backend validator matches client payroll rule engine calculations', () => {
  const clientLine = calculateComprehensiveEmployeePayroll(
    SAMPLE_EMPLOYEES[1],
    { overtimePay: 30000, annualRentPaid: 3000000 },
    DEFAULT_TAX_RULE_VERSIONS[0],
    { activeStaffCount: 5, enableNsitf: true, enableItf: true }
  );
  const serverRes = validatePayrollBatch({
    periodDate: '2026-07-01',
    ruleCode: 'NTA_2025',
    activeStaffCount: 5,
    lines: [{ ...clientLine, annualRentPaid: 3000000 }],
  });
  assert.equal(serverRes.totals.gross, clientLine.grossSalary);
  assert.equal(serverRes.totals.paye, clientLine.payeTax);
  assert.equal(serverRes.totals.net, clientLine.netPay);
});

test('6. Universal PAYE dataset maps cleanly into Lagos LIRS & Tier-1 State (Kano, FCT, Rivers, Ogun) templates', () => {
  const monthlyTpl = BUILTIN_STATE_PAYE_TEMPLATES.find((t) => t.id === 'lirs-monthly-paye-2026');
  const h1Tpl = BUILTIN_STATE_PAYE_TEMPLATES.find((t) => t.id === 'lirs-form-h1-2026');
  assert.equal(monthlyTpl.columns.length, 23);
  assert.equal(h1Tpl.columns.length, 14);
  assert.equal(monthlyTpl.isOfficialConfirmed, true);

  for (const prefix of ['kirs', 'fctirs', 'rirs', 'ogirs']) {
    const m = BUILTIN_STATE_PAYE_TEMPLATES.find((t) => t.id === `${prefix}-monthly-paye-standard`);
    const h1 = BUILTIN_STATE_PAYE_TEMPLATES.find((t) => t.id === `${prefix}-form-h1-standard`);
    const h3 = BUILTIN_STATE_PAYE_TEMPLATES.find((t) => t.id === `${prefix}-form-h3-standard`);
    assert.ok(m && h1 && h3, `Missing preset for ${prefix}`);
    assert.equal(m.isOfficialConfirmed, false);
  }

  const { rows } = buildUniversalPayeDataset(SAMPLE_EMPLOYEES, 'monthly_paye', DEFAULT_TAX_RULE_VERSIONS[0]);
  assert.equal(rows.length, 2);
  const warnings = validatePayeDatasetAgainstTemplate(rows, monthlyTpl);
  assert.equal(warnings.length, 0);
});

test('7. All 72 Document Catalog templates generate valid branded HTML with traceability', () => {
  assert.equal(DOCUMENT_CATALOG.length, 72);
  const branding = {
    companyName: 'RovaFlow Demo Ltd',
    companyAddress: 'Lekki, Lagos',
    cacNumber: 'RC 1234567',
    tin: '99887766-0001',
    signatoryName: 'Akin Omoniyi',
    signatoryTitle: 'Managing Director',
  };
  for (const item of DOCUMENT_CATALOG) {
    const out = generatePayrollDocument({
      docId: item.id,
      branding,
      employees: SAMPLE_EMPLOYEES,
      runs: [],
    });
    assert.ok(out.html.includes('RovaFlow Demo Ltd'), `Missing branding in ${item.id}`);
    assert.ok(out.traceability.employeeIds.length === 2, `Missing traceability in ${item.id}`);
  }
});

console.log(`\nAll ${passed} payroll & document engine tests passed cleanly.`);
