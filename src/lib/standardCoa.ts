import type { StatutoryAssetClass } from './supabase';

export type CoreAccountClass = 'asset' | 'liability' | 'equity' | 'income' | 'expense';
export type AccountingSide = 'debit' | 'credit';

export interface CoreClassRule {
  key: CoreAccountClass;
  label: string;
  codeRange: string;
  naturalNormalBalance: AccountingSide;
  increaseBy: AccountingSide;
  decreaseBy: AccountingSide;
  subClasses: string[];
}

export const CORE_ACCOUNT_CLASSES: Record<CoreAccountClass, CoreClassRule> = {
  asset: {
    key: 'asset',
    label: 'Assets',
    codeRange: '1000–1999',
    naturalNormalBalance: 'debit',
    increaseBy: 'debit',
    decreaseBy: 'credit',
    subClasses: ['Current Assets', 'Non-Current Assets (PPE & Intangibles)', 'Contra-Assets'],
  },
  liability: {
    key: 'liability',
    label: 'Liabilities',
    codeRange: '2000–2999',
    naturalNormalBalance: 'credit',
    increaseBy: 'credit',
    decreaseBy: 'debit',
    subClasses: ['Current Liabilities', 'Non-Current Liabilities', 'Contra-Liabilities'],
  },
  equity: {
    key: 'equity',
    label: 'Equity',
    codeRange: '3000–3999',
    naturalNormalBalance: 'credit',
    increaseBy: 'credit',
    decreaseBy: 'debit',
    subClasses: ['Share Capital & Contributions', 'Retained Earnings', 'Contra-Equity (Drawings & Treasury)'],
  },
  income: {
    key: 'income',
    label: 'Revenue / Income',
    codeRange: '4000–4999',
    naturalNormalBalance: 'credit',
    increaseBy: 'credit',
    decreaseBy: 'debit',
    subClasses: ['Operating Revenue', 'Other & Finance Income', 'Contra-Revenue (Returns & Discounts)'],
  },
  expense: {
    key: 'expense',
    label: 'Expenses',
    codeRange: '5000–8999',
    naturalNormalBalance: 'debit',
    increaseBy: 'debit',
    decreaseBy: 'credit',
    subClasses: ['Cost of Sales (COGS)', 'Operating Expenses', 'Finance & Tax Expenses', 'Contra-Expenses (Purchase Returns)'],
  },
};

export type CoaAccountDefinition = {
  code: string;
  name: string;
  accountType: CoreAccountClass;
  normalBalance: AccountingSide;
  subClass?: string;
  isContra?: boolean;
  statementLineMapping: string;
  currentClassification: 'Current' | 'Non-Current' | 'Equity' | 'Operating';
  cashFlowCategory: string;
  nrsSection?: 'revenue' | 'cos' | 'other_income' | 'admin' | 'sfp' | 'tax' | 'none';
  nrsDefaultLabel?: string;
};

export interface SubClassMatrixEntry {
  coreClass: CoreAccountClass;
  subClass: string;
  examples: string;
  normalBalance: AccountingSide;
  increaseBy: AccountingSide;
  decreaseBy: AccountingSide;
  isContra: boolean;
}

/**
 * Complete IFRS/GAAP 5 Core Classes × Sub-Classes & Debit/Credit Matrix.
 * Running balance formula:
 * - normalBalance === 'debit'  => Balance = Σ Debits − Σ Credits
 * - normalBalance === 'credit' => Balance = Σ Credits − Σ Debits
 */
export const ACCOUNTING_SUBCLASS_MATRIX: SubClassMatrixEntry[] = [
  // 1. ASSETS (Core Normal Balance: DEBIT)
  { coreClass: 'asset', subClass: 'Cash & Cash Equivalents', examples: 'Checking, Savings, Petty Cash, Mobile Money/Wallets', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'asset', subClass: 'Accounts Receivable (A/R)', examples: 'Trade Receivables, Unbilled Receivables', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'asset', subClass: 'Other Receivables', examples: 'Employee Advances, Tax Refunds Receivable, Notes Receivable', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'asset', subClass: 'Inventory', examples: 'Raw Materials, Work-in-Progress (WIP), Finished Goods', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'asset', subClass: 'Prepaid Expenses', examples: 'Prepaid Rent, Prepaid Insurance, Annual Software Subscriptions', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'asset', subClass: 'Other Current Assets', examples: 'Security Deposits (short-term), Undeposited Funds (clearing)', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'asset', subClass: 'Fixed Assets (PP&E)', examples: 'Land, Buildings, Vehicles, Machinery, Computer Equipment', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'asset', subClass: 'Intangible Assets', examples: 'Patents, Trademarks, Copyrights, Goodwill, Purchased Software', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'asset', subClass: 'Non-Current / Long-Term Assets', examples: 'Long-Term Investments, Long-Term Security Deposits', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'asset', subClass: 'Contra-Asset Accounts (Exception)', examples: 'Accumulated Depreciation, Accumulated Amortization, Allowance for Doubtful Accounts', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: true },

  // 2. LIABILITIES (Core Normal Balance: CREDIT)
  { coreClass: 'liability', subClass: 'Accounts Payable (A/P)', examples: 'Trade Payables, Vendor Bills', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'liability', subClass: 'Credit Cards & Lines of Credit', examples: 'Corporate Credit Cards, Bank Overdrafts', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'liability', subClass: 'Accrued Liabilities / Expenses', examples: 'Accrued Payroll, Accrued Interest, Accrued Utilities', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'liability', subClass: 'Tax Liabilities (Payables)', examples: 'VAT / Sales Tax Payable, WHT Payable, Corporate Income Tax Payable, PAYE/Payroll Taxes', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'liability', subClass: 'Unearned / Deferred Revenue', examples: 'Customer Deposits, Upfront Annual Subscriptions (not yet earned)', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'liability', subClass: 'Short-Term Debt', examples: 'Current Portion of Long-Term Loans, Short-Term Notes Payable', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'liability', subClass: 'Long-Term Liabilities', examples: 'Bank Term Loans, Mortgages, Bonds Payable, Lease Liabilities', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'liability', subClass: 'Contra-Liability Accounts (Exception)', examples: 'Discount on Bonds Payable, Debt Issuance Costs', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: true },

  // 3. EQUITY (Core Normal Balance: CREDIT)
  { coreClass: 'equity', subClass: "Share Capital / Owner's Capital", examples: "Common Stock, Preferred Stock, Owner's Capital Contributions", normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'equity', subClass: 'Additional Paid-In Capital (APIC)', examples: 'Share Premium (amount paid above par value)', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'equity', subClass: 'Retained Earnings', examples: 'Cumulative Net Income kept in the business from prior periods', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'equity', subClass: 'Current Year Earnings', examples: 'System-calculated Net Profit/Loss for the open fiscal year', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'equity', subClass: 'Reserves / Other Comprehensive Income', examples: 'Revaluation Surplus, Foreign Currency Translation Reserve', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'equity', subClass: 'Contra-Equity Accounts (Exception)', examples: "Owner's Draw / Distributions, Dividends Declared, Treasury Stock", normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: true },

  // 4. REVENUE / INCOME (Core Normal Balance: CREDIT)
  { coreClass: 'income', subClass: 'Operating / Product Revenue', examples: 'Product Sales, Retail Sales, Wholesale Revenue', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'income', subClass: 'Service / Subscription Revenue', examples: 'Consulting Fees, SaaS Subscriptions, Retainers, Commissions', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'income', subClass: 'Other Operating Income', examples: 'Shipping/Delivery Fees Charged, Late Fee Income', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'income', subClass: 'Non-Operating / Other Income', examples: 'Interest Income, Dividend Income, Rental Income (non-core)', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'income', subClass: 'Gains', examples: 'Gain on Sale of Fixed Assets, Foreign Exchange Gains', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: false },
  { coreClass: 'income', subClass: 'Contra-Revenue Accounts (Exception)', examples: 'Sales Returns & Allowances, Sales Discounts Given', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: true },

  // 5. EXPENSES (Core Normal Balance: DEBIT)
  { coreClass: 'expense', subClass: 'Cost of Goods Sold (COGS) / Direct Costs', examples: 'Cost of Inventory Sold, Direct Labor, Freight-In, Payment Gateway Fees (direct)', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'expense', subClass: 'Operating Expenses (OPEX) – Payroll', examples: 'Salaries & Wages, Employee Benefits, Employer Pension/Tax Contributions', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'expense', subClass: 'Operating Expenses (OPEX) – Facilities', examples: 'Rent, Utilities, Internet, Office Maintenance, Security', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'expense', subClass: 'Operating Expenses (OPEX) – G&A', examples: 'Software/SaaS, Office Supplies, Legal & Accounting Fees, Insurance, Travel', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'expense', subClass: 'Sales & Marketing Expenses', examples: 'Digital Ads, Promotions, Sales Commissions, Events', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'expense', subClass: 'Depreciation & Amortization', examples: 'Depreciation Expense (Fixed Assets), Amortization Expense (Intangibles)', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'expense', subClass: 'Finance Costs / Non-Operating Expenses', examples: 'Loan Interest Expense, Bank Charges, Merchant Fees', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'expense', subClass: 'Losses', examples: 'Loss on Sale of Fixed Assets, Bad Debt Expense, Foreign Exchange Losses', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'expense', subClass: 'Income Tax Expense', examples: 'Corporate Income Tax Expense', normalBalance: 'debit', increaseBy: 'debit', decreaseBy: 'credit', isContra: false },
  { coreClass: 'expense', subClass: 'Contra-Expense Accounts (Exception)', examples: 'Purchase Returns & Allowances, Purchase Discounts Received', normalBalance: 'credit', increaseBy: 'credit', decreaseBy: 'debit', isContra: true },
];

/**
 * Computes running balance strictly from explicit normal_balance (supports all Contra-Accounts).
 * - normalBalance === 'debit'  => Σ Debits − Σ Credits
 * - normalBalance === 'credit' => Σ Credits − Σ Debits
 */
export function computeRunningBalance(normalBalance: AccountingSide, totalDebits: number, totalCredits: number): number {
  const dr = Number(totalDebits) || 0;
  const cr = Number(totalCredits) || 0;
  return Math.round((normalBalance === 'debit' ? dr - cr : cr - dr) * 100) / 100;
}

/**
 * Resolves explicit normal_balance for any account by COA code, name, and core class.
 */
export function resolveAccountNormalBalance(
  accountType: CoreAccountClass,
  accountName: string,
  accountCode?: string
): AccountingSide {
  if (accountCode && COA_BY_CODE[accountCode]) {
    return COA_BY_CODE[accountCode].normalBalance;
  }
  const lower = (accountName || '').toLowerCase();
  const natural = CORE_ACCOUNT_CLASSES[accountType]?.naturalNormalBalance || 'debit';

  // Detect contra-accounts by standard accounting naming conventions
  if (
    accountType === 'asset' &&
    (lower.includes('accumulated depreciation') ||
      lower.includes('accumulated amortization') ||
      lower.includes('allowance for') ||
      lower.includes('contra-asset'))
  ) {
    return 'credit';
  }
  if (
    accountType === 'liability' &&
    (lower.includes('discount on bonds') ||
      lower.includes('debt issuance cost') ||
      lower.includes('contra-liability'))
  ) {
    return 'debit';
  }
  if (
    accountType === 'equity' &&
    (lower.includes('drawing') ||
      lower.includes('dividend') ||
      lower.includes('treasury stock') ||
      lower.includes('contra-equity'))
  ) {
    return 'debit';
  }
  if (
    accountType === 'income' &&
    (lower.includes('sales return') ||
      lower.includes('sales discount') ||
      lower.includes('sales allowance') ||
      lower.includes('contra-revenue'))
  ) {
    return 'debit';
  }
  if (
    accountType === 'expense' &&
    (lower.includes('purchase return') ||
      lower.includes('purchase discount') ||
      lower.includes('purchase allowance') ||
      lower.includes('contra-expense'))
  ) {
    return 'credit';
  }

  return natural;
}

/**
 * Returns true when an account's normal balance is opposite to its Core Class's natural normal balance
 * (e.g. Accumulated Depreciation [Asset/Credit], Owner Drawings [Equity/Debit], Sales Returns [Income/Debit]).
 */
export function isContraAccount(accountType: CoreAccountClass, normalBalance: AccountingSide): boolean {
  const core = CORE_ACCOUNT_CLASSES[accountType];
  return core ? normalBalance !== core.naturalNormalBalance : false;
}

/**
 * Computes the strict IFRS/GAAP Debit/Credit directional rules for any account (including Contra-Accounts).
 */
export function getDirectionalRule(accountType: CoreAccountClass, normalBalance: AccountingSide) {
  const core = CORE_ACCOUNT_CLASSES[accountType];
  const contra = isContraAccount(accountType, normalBalance);
  const increaseBy: AccountingSide = normalBalance;
  const decreaseBy: AccountingSide = normalBalance === 'debit' ? 'credit' : 'debit';
  const classLabel = contra ? `Contra-${core.label.replace(/s$/, '')}` : core.label;
  return {
    coreClass: core.label,
    classLabel,
    naturalNormalBalance: core.naturalNormalBalance,
    effectiveNormalBalance: normalBalance,
    isContra: contra,
    increaseBy,
    decreaseBy,
    increaseBadge: increaseBy === 'debit' ? '+ Dr' : '+ Cr',
    decreaseBadge: decreaseBy === 'debit' ? '− Dr' : '− Cr',
    ruleSummary: `${classLabel}: Increase with ${increaseBy.toUpperCase()}, Decrease with ${decreaseBy.toUpperCase()}`,
  };
}

/**
 * Enforces strict double-entry directional movement on an account balance.
 * Increasing side = account's effective normalBalance; decreasing side = opposite side.
 */
export function applyAccountMovement(params: {
  accountType: CoreAccountClass;
  normalBalance: AccountingSide;
  currentBalance: number;
  side: AccountingSide;
  amount: number;
}) {
  const { accountType, normalBalance, currentBalance, side, amount } = params;
  const absAmount = Math.abs(Number(amount) || 0);
  const isIncrease = side === normalBalance;
  const delta = isIncrease ? absAmount : -absAmount;
  const newBalance = Math.round((currentBalance + delta) * 100) / 100;
  return {
    newBalance,
    delta,
    effect: (isIncrease ? 'increase' : 'decrease') as 'increase' | 'decrease',
    isContra: isContraAccount(accountType, normalBalance),
  };
}

/**
 * Validates that a double-entry journal entry is strictly balanced (Total Debits === Total Credits).
 */
export function validateBalancedJournalEntry(
  lines: Array<{ accountType: CoreAccountClass; normalBalance: AccountingSide; debit: number; credit: number }>
) {
  const totalDebit = Math.round(lines.reduce((s, l) => s + Math.max(0, Number(l.debit) || 0), 0) * 100) / 100;
  const totalCredit = Math.round(lines.reduce((s, l) => s + Math.max(0, Number(l.credit) || 0), 0) * 100) / 100;
  const difference = Math.round((totalDebit - totalCredit) * 100) / 100;
  return {
    isBalanced: Math.abs(difference) < 0.005 && totalDebit > 0,
    totalDebit,
    totalCredit,
    difference,
  };
}

export const STATUTORY_ASSET_RATES: Record<
  StatutoryAssetClass,
  { usefulLifeYears: number; deprRate: number; initialAllowanceRate: number; annualAllowanceRate: number; costCode: string; accumDeprCode: string; citCategory: string }
> = {
  'Leasehold Land & Buildings': {
    usefulLifeYears: 50,
    deprRate: 0.02,
    initialAllowanceRate: 0.15,
    annualAllowanceRate: 0.10,
    costCode: '1510',
    accumDeprCode: '1519',
    citCategory: 'Building Industrial',
  },
  'Plant & Heavy Machinery': {
    usefulLifeYears: 10,
    deprRate: 0.10,
    initialAllowanceRate: 0.50,
    annualAllowanceRate: 0.25,
    costCode: '1520',
    accumDeprCode: '1529',
    citCategory: 'Plants (excluding Furniture & Fittings)',
  },
  'Commercial Motor Vehicles': {
    usefulLifeYears: 5,
    deprRate: 0.20,
    initialAllowanceRate: 0.50,
    annualAllowanceRate: 0.25,
    costCode: '1530',
    accumDeprCode: '1539',
    citCategory: 'Motor Vehicles Expenditure',
  },
  'Office Furniture & Equipment': {
    usefulLifeYears: 5,
    deprRate: 0.20,
    initialAllowanceRate: 0.25,
    annualAllowanceRate: 0.20,
    costCode: '1540',
    accumDeprCode: '1549',
    citCategory: 'Furniture & Fittings Expenditure',
  },
  'Computer & IT Infrastructure': {
    usefulLifeYears: 3,
    deprRate: 0.3333,
    initialAllowanceRate: 0.50,
    annualAllowanceRate: 0.25,
    costCode: '1550',
    accumDeprCode: '1559',
    citCategory: 'Others',
  },
};

export const STANDARD_NIGERIA_COA: CoaAccountDefinition[] = [
  // Cash & Current Assets
  { code: '1010', name: 'Cash on Hand', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Cash and Cash Equivalents', currentClassification: 'Current', cashFlowCategory: 'Cash & Cash Equivalent', nrsSection: 'sfp', nrsDefaultLabel: 'Cash in hand' },
  { code: '1020', name: 'Zenith Bank Current Account', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Cash and Cash Equivalents', currentClassification: 'Current', cashFlowCategory: 'Cash & Cash Equivalent', nrsSection: 'sfp', nrsDefaultLabel: 'Cash at Bank' },
  { code: '1030', name: 'GTBank Operating Account', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Cash and Cash Equivalents', currentClassification: 'Current', cashFlowCategory: 'Cash & Cash Equivalent', nrsSection: 'sfp', nrsDefaultLabel: 'Cash at Bank' },
  { code: '1040', name: 'Short-Term Call Placements', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Cash and Cash Equivalents', currentClassification: 'Current', cashFlowCategory: 'Cash & Cash Equivalent', nrsSection: 'sfp', nrsDefaultLabel: 'marketable securities' },
  { code: '1110', name: 'Trade Accounts Receivable', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Trade and Other Receivables', currentClassification: 'Current', cashFlowCategory: 'Working Capital - Operating', nrsSection: 'sfp', nrsDefaultLabel: 'Trade Receivables' },
  { code: '1120', name: 'Allowance for ECL (Trade Debtors)', accountType: 'asset', normalBalance: 'credit', statementLineMapping: 'Trade and Other Receivables', currentClassification: 'Current', cashFlowCategory: 'Working Capital - Operating', nrsSection: 'sfp', nrsDefaultLabel: 'Trade Receivables' },
  { code: '1130', name: 'Other Receivables & Unallocated Sales Receipts Clearing', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Trade and Other Receivables', currentClassification: 'Current', cashFlowCategory: 'Working Capital - Operating', nrsSection: 'sfp', nrsDefaultLabel: 'Other receivables' },
  { code: '1140', name: 'Withholding Tax (WHT) Credit Notes', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Trade and Other Receivables', currentClassification: 'Current', cashFlowCategory: 'Tax Paid / Operating', nrsSection: 'sfp', nrsDefaultLabel: 'Withholding tax receivables' },
  { code: '1210', name: 'Inventory - Goods for Resale', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Inventories', currentClassification: 'Current', cashFlowCategory: 'Working Capital - Operating', nrsSection: 'sfp', nrsDefaultLabel: 'Inventories' },
  { code: '1310', name: 'Prepaid Expenses (Rent & Insurance)', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Prepayments and Other Assets', currentClassification: 'Current', cashFlowCategory: 'Working Capital - Operating', nrsSection: 'sfp', nrsDefaultLabel: 'Prepaid Expenses' },
  { code: '1410', name: 'Value Added Tax (VAT) Input Recoverable', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Prepayments and Other Assets', currentClassification: 'Current', cashFlowCategory: 'Working Capital - Operating', nrsSection: 'sfp', nrsDefaultLabel: 'Other receivables' },
  { code: '1420', name: 'Security Deposits & Statutory Retentions', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Prepayments and Other Assets', currentClassification: 'Current', cashFlowCategory: 'Working Capital - Operating', nrsSection: 'sfp', nrsDefaultLabel: 'Advance payment to vendor' },

  // Non-Current Assets (PPE & Intangibles)
  { code: '1510', name: 'PPE Cost - Land & Buildings', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Property, Plant and Equipment', currentClassification: 'Non-Current', cashFlowCategory: 'Investing', nrsSection: 'sfp', nrsDefaultLabel: 'PPE' },
  { code: '1519', name: 'Accumulated Depreciation - Buildings', accountType: 'asset', normalBalance: 'credit', statementLineMapping: 'Property, Plant and Equipment', currentClassification: 'Non-Current', cashFlowCategory: 'Investing', nrsSection: 'sfp', nrsDefaultLabel: 'PPE' },
  { code: '1520', name: 'PPE Cost - Plant & Machinery', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Property, Plant and Equipment', currentClassification: 'Non-Current', cashFlowCategory: 'Investing', nrsSection: 'sfp', nrsDefaultLabel: 'PPE' },
  { code: '1529', name: 'Accumulated Depreciation - Plant & Machinery', accountType: 'asset', normalBalance: 'credit', statementLineMapping: 'Property, Plant and Equipment', currentClassification: 'Non-Current', cashFlowCategory: 'Investing', nrsSection: 'sfp', nrsDefaultLabel: 'PPE' },
  { code: '1530', name: 'PPE Cost - Motor Vehicles', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Property, Plant and Equipment', currentClassification: 'Non-Current', cashFlowCategory: 'Investing', nrsSection: 'sfp', nrsDefaultLabel: 'PPE' },
  { code: '1539', name: 'Accumulated Depreciation - Motor Vehicles', accountType: 'asset', normalBalance: 'credit', statementLineMapping: 'Property, Plant and Equipment', currentClassification: 'Non-Current', cashFlowCategory: 'Investing', nrsSection: 'sfp', nrsDefaultLabel: 'PPE' },
  { code: '1540', name: 'PPE Cost - Office Furniture & Equipment', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Property, Plant and Equipment', currentClassification: 'Non-Current', cashFlowCategory: 'Investing', nrsSection: 'sfp', nrsDefaultLabel: 'PPE' },
  { code: '1549', name: 'Accumulated Depreciation - Office Furniture', accountType: 'asset', normalBalance: 'credit', statementLineMapping: 'Property, Plant and Equipment', currentClassification: 'Non-Current', cashFlowCategory: 'Investing', nrsSection: 'sfp', nrsDefaultLabel: 'PPE' },
  { code: '1550', name: 'PPE Cost - Computer & IT Equipment', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Property, Plant and Equipment', currentClassification: 'Non-Current', cashFlowCategory: 'Investing', nrsSection: 'sfp', nrsDefaultLabel: 'PPE' },
  { code: '1559', name: 'Accumulated Depreciation - Computer & IT', accountType: 'asset', normalBalance: 'credit', statementLineMapping: 'Property, Plant and Equipment', currentClassification: 'Non-Current', cashFlowCategory: 'Investing', nrsSection: 'sfp', nrsDefaultLabel: 'PPE' },
  { code: '1610', name: 'Intangible Assets - Software & ERP Licenses', accountType: 'asset', normalBalance: 'debit', subClass: 'Non-Current Assets', statementLineMapping: 'Intangible Assets', currentClassification: 'Non-Current', cashFlowCategory: 'Investing', nrsSection: 'sfp', nrsDefaultLabel: 'Others' },
  { code: '1619', name: 'Accumulated Amortization - Intangibles (Contra-Asset)', accountType: 'asset', normalBalance: 'credit', subClass: 'Contra-Assets', isContra: true, statementLineMapping: 'Intangible Assets', currentClassification: 'Non-Current', cashFlowCategory: 'Investing', nrsSection: 'sfp', nrsDefaultLabel: 'Others' },

  // Current & Non-Current Liabilities
  { code: '2010', name: 'Trade Accounts Payable', accountType: 'liability', normalBalance: 'credit', statementLineMapping: 'Trade and Other Payables', currentClassification: 'Current', cashFlowCategory: 'Working Capital - Operating', nrsSection: 'sfp', nrsDefaultLabel: 'Trade Payables' },
  { code: '2020', name: 'Accrued Audit & Professional Fees', accountType: 'liability', normalBalance: 'credit', statementLineMapping: 'Trade and Other Payables', currentClassification: 'Current', cashFlowCategory: 'Working Capital - Operating', nrsSection: 'sfp', nrsDefaultLabel: 'Accruals' },
  { code: '2030', name: 'Accrued Salaries & Statutory Payroll', accountType: 'liability', normalBalance: 'credit', statementLineMapping: 'Trade and Other Payables', currentClassification: 'Current', cashFlowCategory: 'Working Capital - Operating', nrsSection: 'sfp', nrsDefaultLabel: 'Provision for bonuses and employee benefits' },
  { code: '2040', name: 'Value Added Tax (VAT) Output Payable', accountType: 'liability', normalBalance: 'credit', statementLineMapping: 'Trade and Other Payables', currentClassification: 'Current', cashFlowCategory: 'Working Capital - Operating', nrsSection: 'sfp', nrsDefaultLabel: 'Other payables' },
  { code: '2050', name: 'Withholding Tax (WHT) Payable', accountType: 'liability', normalBalance: 'credit', statementLineMapping: 'Trade and Other Payables', currentClassification: 'Current', cashFlowCategory: 'Working Capital - Operating', nrsSection: 'sfp', nrsDefaultLabel: 'Other payables' },
  { code: '2060', name: 'PAYE Tax Payable', accountType: 'liability', normalBalance: 'credit', statementLineMapping: 'Trade and Other Payables', currentClassification: 'Current', cashFlowCategory: 'Working Capital - Operating', nrsSection: 'sfp', nrsDefaultLabel: 'Other payables' },
  { code: '2070', name: 'Current Tax Liabilities (CIT & Levy)', accountType: 'liability', normalBalance: 'credit', statementLineMapping: 'Current Tax Liabilities', currentClassification: 'Current', cashFlowCategory: 'Tax Paid / Operating', nrsSection: 'sfp', nrsDefaultLabel: 'Current tax liabilities' },
  { code: '2080', name: 'Customer Advances & Deferred Contract Revenue', accountType: 'liability', normalBalance: 'credit', statementLineMapping: 'Trade and Other Payables', currentClassification: 'Current', cashFlowCategory: 'Working Capital - Operating', nrsSection: 'sfp', nrsDefaultLabel: 'Unearned income (advance from customers)' },
  { code: '2510', name: 'Long-Term Bank Loan (5-yr Facility)', accountType: 'liability', normalBalance: 'credit', subClass: 'Non-Current Liabilities', statementLineMapping: 'Borrowings (Non-Current)', currentClassification: 'Non-Current', cashFlowCategory: 'Financing', nrsSection: 'sfp', nrsDefaultLabel: 'Long term Borrowings' },
  { code: '2519', name: 'Unamortized Debt Issuance Costs (Contra-Liability)', accountType: 'liability', normalBalance: 'debit', subClass: 'Contra-Liabilities', isContra: true, statementLineMapping: 'Borrowings (Non-Current)', currentClassification: 'Non-Current', cashFlowCategory: 'Financing', nrsSection: 'sfp', nrsDefaultLabel: 'Long term Borrowings' },
  { code: '2520', name: 'Director / Shareholder Current Account (Payable)', accountType: 'liability', normalBalance: 'credit', statementLineMapping: 'Short-Term Borrowings', currentClassification: 'Current', cashFlowCategory: 'Financing', nrsSection: 'sfp', nrsDefaultLabel: 'Other payables' },
  { code: '2530', name: 'Commercial Paper / Short-Term Facility', accountType: 'liability', normalBalance: 'credit', statementLineMapping: 'Short-Term Borrowings', currentClassification: 'Current', cashFlowCategory: 'Financing', nrsSection: 'sfp', nrsDefaultLabel: 'Short-term debt' },

  // Equity
  { code: '3010', name: 'Ordinary Share Capital', accountType: 'equity', normalBalance: 'credit', statementLineMapping: 'Share Capital', currentClassification: 'Equity', cashFlowCategory: 'Financing', nrsSection: 'sfp', nrsDefaultLabel: 'Issued Share Capital' },
  { code: '3020', name: 'Retained Earnings', accountType: 'equity', normalBalance: 'credit', statementLineMapping: 'Retained Earnings', currentClassification: 'Equity', cashFlowCategory: 'Financing', nrsSection: 'sfp', nrsDefaultLabel: 'Retained earnings' },
  { code: '3030', name: 'Owner Capital Contributions & Equity Injections', accountType: 'equity', normalBalance: 'credit', statementLineMapping: 'Share Capital', currentClassification: 'Equity', cashFlowCategory: 'Financing', nrsSection: 'sfp', nrsDefaultLabel: 'Equity contribution to shareholders/ Equity holders' },
  { code: '3040', name: 'Owner Drawings (Contra-Equity)', accountType: 'equity', normalBalance: 'debit', subClass: 'Contra-Equity', isContra: true, statementLineMapping: 'Retained Earnings', currentClassification: 'Equity', cashFlowCategory: 'Financing', nrsSection: 'sfp', nrsDefaultLabel: 'Retained earnings' },
  { code: '3050', name: 'Treasury Stock / Share Buybacks (Contra-Equity)', accountType: 'equity', normalBalance: 'debit', subClass: 'Contra-Equity', isContra: true, statementLineMapping: 'Share Capital', currentClassification: 'Equity', cashFlowCategory: 'Financing', nrsSection: 'sfp', nrsDefaultLabel: 'Issued Share Capital' },

  // Revenue & Contra-Revenue
  { code: '4010', name: 'Revenue - Sale of Goods & Supply Contracts', accountType: 'income', normalBalance: 'credit', subClass: 'Operating Revenue', statementLineMapping: 'Revenue from Contracts', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'revenue' },
  { code: '4020', name: 'Revenue - Technical & Logistics Services', accountType: 'income', normalBalance: 'credit', subClass: 'Operating Revenue', statementLineMapping: 'Revenue from Contracts', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'revenue' },
  { code: '4030', name: 'Sales Returns & Allowances (Contra-Revenue)', accountType: 'income', normalBalance: 'debit', subClass: 'Contra-Revenue', isContra: true, statementLineMapping: 'Revenue from Contracts', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'revenue' },
  { code: '4040', name: 'Sales Discounts Allowed (Contra-Revenue)', accountType: 'income', normalBalance: 'debit', subClass: 'Contra-Revenue', isContra: true, statementLineMapping: 'Revenue from Contracts', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'revenue' },
  { code: '4090', name: 'Other Operating Income', accountType: 'income', normalBalance: 'credit', subClass: 'Other Income', statementLineMapping: 'Other Operating Income', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'other_income', nrsDefaultLabel: 'Others' },

  // Cost of Sales & Contra-COGS
  { code: '5010', name: 'Cost of Goods Sold - Materials / Purchases', accountType: 'expense', normalBalance: 'debit', subClass: 'Cost of Sales', statementLineMapping: 'Cost of Sales', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'cos', nrsDefaultLabel: 'Local Purchases' },
  { code: '5019', name: 'Purchase Returns & Allowances (Contra-Expense)', accountType: 'expense', normalBalance: 'credit', subClass: 'Contra-Expenses', isContra: true, statementLineMapping: 'Cost of Sales', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'cos', nrsDefaultLabel: 'Local Purchases' },
  { code: '5029', name: 'Purchase Discounts Received (Contra-Expense)', accountType: 'expense', normalBalance: 'credit', subClass: 'Contra-Expenses', isContra: true, statementLineMapping: 'Cost of Sales', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'cos', nrsDefaultLabel: 'Local Purchases' },
  { code: '5020', name: 'Direct Subcontracting & Technical Labour', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Cost of Sales', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'cos', nrsDefaultLabel: 'Direct wages' },
  { code: '5030', name: 'Direct Freight & Inward Haulage', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Cost of Sales', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'cos', nrsDefaultLabel: 'Carriage Inwards' },

  // Operating Expenses
  { code: '6010', name: 'Salaries & Wages', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Operating Expenses', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'admin', nrsDefaultLabel: 'Salary and Wages' },
  { code: '6020', name: 'Staff Welfare, Pensions & HMO', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Operating Expenses', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'admin', nrsDefaultLabel: 'Employee Benefit Expenses' },
  { code: '6030', name: 'Office Rent & Premises Rates', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Operating Expenses', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'admin', nrsDefaultLabel: 'Rent & Rates' },
  { code: '6040', name: 'Electricity, Diesel & Utilities', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Operating Expenses', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'admin', nrsDefaultLabel: 'Electricity & Power' },
  { code: '6050', name: 'Repairs & Facility Maintenance', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Operating Expenses', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'admin', nrsDefaultLabel: 'Repairs and Maintenance' },
  { code: '6060', name: 'Advertising & Marketing', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Operating Expenses', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'admin', nrsDefaultLabel: 'Advertisement & Promotion' },
  { code: '6070', name: 'Audit, Tax Advisory & Legal Fees', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Operating Expenses', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'admin', nrsDefaultLabel: 'Audit fees' },
  { code: '6080', name: 'IT, Software Subscriptions & Telecoms', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Operating Expenses', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'admin', nrsDefaultLabel: 'Software maintenance' },
  { code: '6090', name: 'Travel, Transport & Logistics', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Operating Expenses', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'admin', nrsDefaultLabel: 'Travel Expenses' },
  { code: '6100', name: 'Insurance Expenses', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Operating Expenses', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'admin', nrsDefaultLabel: 'Others' },
  { code: '6110', name: 'Printing, Stationery & Office Supplies', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Operating Expenses', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'admin', nrsDefaultLabel: 'Stationeries expenses' },
  { code: '6120', name: 'Bank Charges & Transaction Fees', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Operating Expenses', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'admin', nrsDefaultLabel: 'Bank charges' },
  { code: '6130', name: 'Depreciation Expense (P&L)', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Operating Expenses', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'admin', nrsDefaultLabel: 'depreciation' },
  { code: '6140', name: 'Impairment Loss on Receivables (ECL)', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Operating Expenses', currentClassification: 'Operating', cashFlowCategory: 'Operating', nrsSection: 'admin', nrsDefaultLabel: 'Bad Debt written off' },

  // Finance & Tax
  { code: '7010', name: 'Finance Costs (Loan Interest)', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Finance Costs', currentClassification: 'Operating', cashFlowCategory: 'Financing', nrsSection: 'admin', nrsDefaultLabel: 'Interest Expense' },
  { code: '7020', name: 'Finance Income (Deposit Interest)', accountType: 'income', normalBalance: 'credit', statementLineMapping: 'Finance Income', currentClassification: 'Operating', cashFlowCategory: 'Investing', nrsSection: 'other_income', nrsDefaultLabel: 'Interest Income' },
  { code: '8010', name: 'Income Tax Expense (CIT & Dev Levy)', accountType: 'expense', normalBalance: 'debit', statementLineMapping: 'Taxation', currentClassification: 'Operating', cashFlowCategory: 'Tax Paid / Operating', nrsSection: 'tax' },

  // Suspense Clearing (Section 2.3)
  { code: '9999', name: 'Suspense & Unclassified Transactions Clearing', accountType: 'asset', normalBalance: 'debit', statementLineMapping: 'Trade and Other Receivables', currentClassification: 'Current', cashFlowCategory: 'Working Capital - Operating', nrsSection: 'none' },
];

export const COA_BY_CODE: Record<string, CoaAccountDefinition> = Object.fromEntries(
  STANDARD_NIGERIA_COA.map((a) => [a.code, a])
);

/** Maps Rova accountingRules category IDs -> standardized 4-digit COA code */
export const CATEGORY_ID_TO_COA_CODE: Record<string, string> = {
  cat_in_sales: '4010',
  cat_in_customer_payment: '1110',
  cat_in_customer_deposit: '2080',
  cat_in_interest_income: '7020',
  cat_in_other_income: '4090',
  cat_in_supplier_refund: '4090',
  cat_in_owner_capital: '3030',
  cat_in_loan_received: '2510',
  cat_in_director_loan: '2520',
  cat_in_asset_sale: '1530',
  cat_in_transfer: '1020',
  cat_in_uncategorized: '9999',

  cat_out_direct_costs: '5010',
  cat_out_inventory: '1210',
  cat_out_salaries: '6010',
  cat_out_rent: '6030',
  cat_out_utilities: '6040',
  cat_out_internet: '6080',
  cat_out_software: '6080',
  cat_out_marketing: '6060',
  cat_out_travel: '6090',
  cat_out_fuel: '6040',
  cat_out_repairs: '6050',
  cat_out_insurance: '6100',
  cat_out_supplies: '6110',
  cat_out_professional: '6070',
  cat_out_bank_charges: '6120',
  cat_out_licences: '6070',
  cat_out_training: '6020',
  cat_out_welfare: '6020',
  cat_out_logistics: '5030',
  cat_out_commissions: '6060',
  cat_out_fines: '6070',
  cat_out_bad_debts: '6140',
  cat_out_misc: '6110',
  cat_out_supplier_payment: '2010',
  cat_out_prepayment: '1310',
  cat_out_ppe: '1550',
  cat_out_loan_principal: '2510',
  cat_out_loan_interest: '7010',
  cat_out_dividends: '3040',
  cat_out_director_withdrawal: '2520',
  cat_out_customer_refund: '4010',
  cat_out_transfer: '1020',
  cat_out_uncategorized: '9999',
};

/** Maps Rova category IDs -> NRS Admin Expense / Profit Adjustment labels */
export const CATEGORY_ID_TO_NRS_ADMIN_LABEL: Record<string, string> = {
  cat_out_salaries: 'Salary and Wages',
  cat_out_rent: 'Rent & Rates',
  cat_out_utilities: 'Electricity & Power',
  cat_out_internet: 'Internet Cost',
  cat_out_software: 'Software maintenance',
  cat_out_marketing: 'Advertisement & Promotion',
  cat_out_travel: 'Travel Expenses',
  cat_out_fuel: 'AGO-Diesel',
  cat_out_repairs: 'Repairs and Maintenance',
  cat_out_insurance: 'Others',
  cat_out_supplies: 'Stationeries expenses',
  cat_out_professional: 'other professional fees',
  cat_out_bank_charges: 'Bank charges',
  cat_out_licences: 'Licences & leases charges',
  cat_out_training: 'Training and Development',
  cat_out_welfare: 'Employee Benefit Expenses',
  cat_out_logistics: 'Freight & Transport Expenses',
  cat_out_commissions: 'Selling & Distribution Expenses',
  cat_out_fines: 'Fines',
  cat_out_bad_debts: 'Bad Debt written off',
  cat_out_misc: 'Others',
  cat_out_loan_interest: 'Interest Expense',
};
