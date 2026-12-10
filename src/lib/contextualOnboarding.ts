/**
 * RovaFlow Contextual Feature Onboarding Definitions & State Persistence
 *
 * - 12 independent feature tours (each triggered on first visit to that feature).
 * - 13 contextual first-use subfeature tooltips.
 * - Completion/skip state persisted independently per user per feature in
 *   `profiles.onboarding_tours_state` (with localStorage mirror for instant reads).
 * - Never marks a tour complete on page close/unmount — only on explicit Finish or Skip.
 */

import { supabase } from './supabase';

export type FeatureTourKey =
  | 'dashboard'
  | 'voice_text_entry'
  | 'transactions'
  | 'banking'
  | 'invoicing'
  | 'expenses'
  | 'accounting'
  | 'reports'
  | 'tax'
  | 'operations'
  | 'ai_productivity'
  | 'settings';

export type SubfeatureTipKey =
  | 'sub_loan_record'
  | 'sub_sales_inventory'
  | 'sub_invoice_create'
  | 'sub_bank_import'
  | 'sub_opening_balances'
  | 'sub_budget_create'
  | 'sub_fixed_asset_add'
  | 'sub_depreciation_run'
  | 'sub_journal_entry'
  | 'sub_period_lock'
  | 'sub_team_invite'
  | 'sub_recurring_bill'
  | 'sub_statement_of_account';

export interface OnboardingStepDef {
  id: string;
  title: string;
  description: string;
  /** Optional route to navigate to when entering this step (for multi-page tours) */
  route?: string;
  /** Optional ordered fallback CSS selectors for spotlighting; omitted = centered modal */
  selectors?: string[];
  preferredPlacement?: 'right' | 'bottom' | 'top' | 'left';
  /** Automatically open the Floating ROVA AI Assistant panel for this step */
  openFloatingAssistant?: boolean;
  /** Restrict this step to Business plan subscribers only */
  businessOnly?: boolean;
  isFinal?: boolean;
}

export interface FeatureTourDef {
  key: FeatureTourKey;
  label: string;
  route: string;
  steps: OnboardingStepDef[];
}

export interface SubfeatureTipDef {
  key: SubfeatureTipKey;
  title: string;
  message: string;
}

export type OnboardingStateMap = Record<string, { status: 'completed' | 'skipped'; updated_at: string }>;

const LOCAL_STORAGE_KEY_PREFIX = 'rovaflow_contextual_onboarding_v1_';

export const FEATURE_TOURS: Record<FeatureTourKey, FeatureTourDef> = {
  dashboard: {
    key: 'dashboard',
    label: 'Dashboard & Overview',
    route: '/app/dashboard',
    steps: [
      {
        id: 'dash_kpis',
        title: 'Key Financial Metrics',
        description:
          'Track your total In, Out, Connected Bank Balance, and Profit Margin at a glance.',
        selectors: ['[data-tour="dashboard-money-in"]', '[data-tour="dashboard-overview"]'],
        preferredPlacement: 'right',
      },
      {
        id: 'dash_cashflow',
        title: 'Cash Flow Chart',
        description:
          'Compare inflows against outflows over time. Click any bar to inspect the underlying transactions.',
        selectors: ['[data-tour="dashboard-cashflow"]'],
        preferredPlacement: 'top',
      },
      {
        id: 'dash_quick_actions',
        title: 'Quick Add Transaction',
        description:
          'Record a new In or Out transaction directly from here without leaving the dashboard.',
        selectors: ['[data-tour="add-transaction-btn"]'],
        preferredPlacement: 'bottom',
        isFinal: true,
      },
    ],
  },

  voice_text_entry: {
    key: 'voice_text_entry',
    label: 'Voice & Text Transactions',
    route: '/app/dashboard',
    steps: [
      {
        id: 'vt_open_assistant',
        title: 'Record by Voice or Text',
        description:
          'Tap the ROVA AI button from any page to log sales or expenses hands-free — no forms needed.',
        selectors: ['[data-tour="floating-assistant-btn"]', '[data-tour="nav-assistant"]'],
        preferredPlacement: 'left',
      },
      {
        id: 'vt_voice_input',
        title: 'Speak Your Transaction',
        description:
          'Tap the microphone and speak naturally — e.g. "Sold 5 bags of rice for ₦250,000 cash" or "Paid ₦15,000 for fuel" — then tap the checkmark to confirm.',
        selectors: ['[data-tour="floating-assistant-mic"]', '[data-tour="floating-assistant-input"]'],
        preferredPlacement: 'left',
        openFloatingAssistant: true,
      },
      {
        id: 'vt_text_input',
        title: 'Or Type in Plain English',
        description:
          'Prefer typing? Enter a sale or expense like "Spent ₦30,000 on shop rent" and hit Send. ROVA AI logs and categorises it in your books automatically.',
        selectors: ['[data-tour="floating-assistant-input"]', '[data-tour="floating-assistant-btn"]'],
        preferredPlacement: 'left',
        openFloatingAssistant: true,
        isFinal: true,
      },
    ],
  },

  transactions: {
    key: 'transactions',
    label: 'Transactions & Smart Bookkeeping',
    route: '/app/transactions',
    steps: [
      {
        id: 'tx_add',
        title: 'Record Transactions',
        description:
          'Click Add Transaction to log In or Out entries. Type a description and ROVA AI automatically selects the matching category.',
        selectors: ['[data-tour="add-transaction-btn"]', '[data-tour="mobile-nav-transactions"]'],
        preferredPlacement: 'bottom',
      },
      {
        id: 'tx_categories',
        title: 'Categories & Classifications',
        description:
          'Pick ordinary income/expense categories or special classifications (Asset Purchases, Loans, Drawings, Capital, Transfers) so your books stay accurate.',
        selectors: ['[data-tour="transactions-filters"]', '[data-tour="transactions-list"]'],
        preferredPlacement: 'bottom',
      },
      {
        id: 'tx_manage',
        title: 'Verify, Filter & Export',
        description:
          'Click the checkmark icon on any transaction to mark it as verified. You can also search, filter by In/Out, edit categories inline, or export to CSV.',
        selectors: ['[data-tour="transactions-list"]', '[data-tour="transactions-filters"]'],
        preferredPlacement: 'top',
        isFinal: true,
      },
    ],
  },

  banking: {
    key: 'banking',
    label: 'Banking & Payments',
    route: '/app/payment',
    steps: [
      {
        id: 'bank_links',
        title: 'Payment Links',
        description:
          'Create Paystack payment links so customers can pay you online and track settlements automatically.',
        selectors: ['main [role="tablist"]', 'main h1', 'main button'],
        preferredPlacement: 'bottom',
      },
      {
        id: 'bank_my_banking',
        title: 'My Banking',
        description:
          'View your connected bank accounts, live balances, and synced debit and credit alerts in one place.',
        selectors: ['main [role="tablist"]', 'main h2', 'main h1'],
        preferredPlacement: 'bottom',
      },
      {
        id: 'bank_import',
        title: 'Import Statement',
        description:
          'Upload a CSV bank statement anytime to import past transactions into your books without manual entry.',
        selectors: ['main button', 'main h1'],
        preferredPlacement: 'bottom',
        isFinal: true,
      },
    ],
  },

  invoicing: {
    key: 'invoicing',
    label: 'Invoices, Receipts, Customers & Credit Notes',
    route: '/app/invoices',
    steps: [
      {
        id: 'inv_create',
        title: 'Create Invoice',
        description:
          'Click New Invoice to add your customer, products or services, discount, and VAT.',
        route: '/app/invoices',
        selectors: ['[data-tour="new-invoice-btn"]', '[data-tour="invoices-header"]', 'main h1'],
        preferredPlacement: 'bottom',
      },
      {
        id: 'inv_share',
        title: 'Share Invoice',
        description:
          'Tap the Share button on any invoice to send the PDF directly to your customer via WhatsApp, Email, or SMS.',
        route: '/app/invoices',
        selectors: ['[data-tour="invoices-list"]', '[data-tour="invoices-summary"]', 'main h1'],
        preferredPlacement: 'top',
      },
      {
        id: 'rcpt_create',
        title: 'Create Receipt',
        description:
          'Generate official payment receipts for customer sales or recorded income transactions in seconds.',
        route: '/app/receipts',
        selectors: ['main button', 'main h1'],
        preferredPlacement: 'bottom',
      },
      {
        id: 'rcpt_share',
        title: 'Share Receipt',
        description:
          'Use the Share button on any receipt to send a clean PDF receipt to your customer immediately.',
        route: '/app/receipts',
        selectors: ['main table', 'main h2', 'main h1'],
        preferredPlacement: 'top',
      },
      {
        id: 'cust_add',
        title: 'Add Customers',
        description:
          'Add your customers here to save their contact details, track balances, and view their complete purchase history.',
        route: '/app/customers',
        selectors: ['main button', 'main h1'],
        preferredPlacement: 'bottom',
      },
      {
        id: 'cn_issue',
        title: 'Issue a Credit Note',
        description:
          'Issue a credit note whenever you need to record a customer refund, return, or invoice adjustment.',
        route: '/app/credit-notes',
        selectors: ['main button', 'main h1'],
        preferredPlacement: 'bottom',
        isFinal: true,
      },
    ],
  },

  expenses: {
    key: 'expenses',
    label: 'Bills, Expenses & Payables',
    route: '/app/expenses',
    steps: [
      {
        id: 'exp_welcome',
        title: 'Log Expenses & Receipts',
        description:
          'Record business spending with vendors, categories, and supporting receipts.',
        selectors: ['main h1', '[data-tour="nav-expenses"]'],
        preferredPlacement: 'bottom',
      },
      {
        id: 'exp_bills',
        title: 'Vendor Bills & Partial Payments',
        description:
          'Track unpaid supplier bills, due dates, and partial payments so you always know what you owe.',
        selectors: ['[data-tour="nav-bills"]', 'main button', 'main h1'],
        preferredPlacement: 'bottom',
      },
      {
        id: 'exp_recurring',
        title: 'Recurring Bills & Contractors',
        description:
          'Automate repeating bills and manage supplier or contractor balances from one place.',
        selectors: ['[data-tour="nav-recurring"]', '[data-tour="nav-suppliers"]', 'main h1'],
        preferredPlacement: 'right',
        isFinal: true,
      },
    ],
  },

  accounting: {
    key: 'accounting',
    label: 'Accounting Hub & Financial Statements',
    route: '/app/accounting',
    steps: [
      {
        id: 'acc_statements',
        title: 'Financial Statements',
        description:
          'View your Profit & Loss, Balance Sheet, Cash Flow, Changes in Equity, and Notes — generated automatically from your journal entries.',
      },
      {
        id: 'acc_ledger',
        title: 'Journal, Ledger & Trial Balance',
        description:
          'Inspect double-entry journal postings, General Ledger accounts, Trial Balance, and Chart of Accounts.',
      },
      {
        id: 'acc_tools',
        title: 'Assets, Budgets & Period Lock',
        description:
          'Set Opening Balances, run monthly Fixed Asset depreciation, track Actual vs Budget, and lock closed accounting periods.',
        isFinal: true,
      },
    ],
  },

  reports: {
    key: 'reports',
    label: 'Reports Hub',
    route: '/app/reports',
    steps: [
      {
        id: 'rep_analytics',
        title: 'Performance Trends',
        description:
          'Compare inflows, outflows, net cash flow, and top spending categories across 3, 6, or 12 months.',
        selectors: ['[data-tour="nav-reports"]', 'main h1', 'main h2', 'main button'],
        preferredPlacement: 'right',
      },
      {
        id: 'rep_export',
        title: 'Export CSV Reports',
        description:
          'Download monthly summaries, category breakdowns, expenses, bills, and budget reports in CSV format.',
        selectors: ['main button', 'main h2', 'main h1'],
        isFinal: true,
      },
    ],
  },

  tax: {
    key: 'tax',
    label: 'Tax & Compliance',
    route: '/app/tax',
    steps: [
      {
        id: 'tax_overview',
        title: 'Statutory Tax Tracking',
        description:
          'Monitor your estimated VAT, Withholding Tax (WHT), and PAYE obligations based on recorded transactions.',
      },
      {
        id: 'tax_gateways',
        title: 'CIT & PIT Summaries',
        description:
          'Review Corporate Income Tax (CIT) and Personal Income Tax (PIT) figures to stay ready for filing.',
        isFinal: true,
      },
    ],
  },

  operations: {
    key: 'operations',
    label: 'Operations (Inventory, Payroll & Team)',
    route: '/app/inventory',
    steps: [
      {
        id: 'ops_inventory',
        title: 'Inventory & Stock Control',
        description:
          'Track products, SKUs, cost/selling prices, and reconcile opening stock against sales and closing stock.',
      },
      {
        id: 'ops_payroll',
        title: 'Payroll & Payslips',
        description:
          'Manage employee profiles, run monthly payroll, generate payslips, and record salary disbursements.',
        businessOnly: true,
      },
      {
        id: 'ops_team',
        title: 'Team Roles & Permissions',
        description:
          'Invite staff or accountants with role-based access (Owner, Admin, Accountant, Staff) and track actions in the Activity Log.',
        businessOnly: true,
        isFinal: true,
      },
    ],
  },

  ai_productivity: {
    key: 'ai_productivity',
    label: 'AI Assistant, Notes & Productivity',
    route: '/app/assistant',
    steps: [
      {
        id: 'ai_questions',
        title: 'Ask About Your Finances',
        description:
          'Ask ROVA AI questions about your revenue, expenses, cash flow, or unpaid invoices in plain English.',
        selectors: ['[data-tour="nav-assistant"]', '[data-tour="floating-assistant-btn"]', 'main h1', 'main textarea'],
        preferredPlacement: 'right',
      },
      {
        id: 'ai_record',
        title: 'Record Transactions by Chat',
        description:
          'Describe a sale, expense, or payment in plain language and let ROVA AI log and categorise it for you.',
        selectors: ['main textarea', 'main input', 'main h1'],
        isFinal: true,
      },
    ],
  },

  settings: {
    key: 'settings',
    label: 'Settings, Billing & Support',
    route: '/app/settings',
    steps: [
      {
        id: 'set_profile',
        title: 'Business Profile & Accounting Controls',
        description:
          'Update your business details, logo, capitalisation threshold, and accounting period lock date.',
        selectors: ['main h1', '[data-tour="nav-settings"]'],
        preferredPlacement: 'bottom',
      },
      {
        id: 'set_billing',
        title: 'Billing & Support',
        description:
          'Manage your subscription plan, view Paystack payment history, or contact RovaFlow support.',
        selectors: ['[data-tour="nav-billing"]', '[data-tour="nav-support"]', 'main button', 'main h1'],
        preferredPlacement: 'right',
        isFinal: true,
      },
    ],
  },
};

export const FEATURE_TOUR_ORDER: FeatureTourKey[] = [
  'dashboard',
  'voice_text_entry',
  'transactions',
  'banking',
  'invoicing',
  'expenses',
  'accounting',
  'reports',
  'tax',
  'operations',
  'ai_productivity',
  'settings',
];

export const SUBFEATURE_TIPS: Record<SubfeatureTipKey, SubfeatureTipDef> = {
  sub_loan_record: {
    key: 'sub_loan_record',
    title: 'Tip: Recording a Loan',
    message:
      'Record borrowed or lent money separately from ordinary business income and expenses. You can also add the counterparty and due date.',
  },
  sub_sales_inventory: {
    key: 'sub_sales_inventory',
    title: 'Tip: Sales Linked to Inventory',
    message:
      'Select the products sold to automatically calculate the sale and update your stock quantities.',
  },
  sub_invoice_create: {
    key: 'sub_invoice_create',
    title: 'Tip: Creating Your First Invoice',
    message:
      'Add a customer, list items or services, and apply VAT or discounts if needed. Once sent, RovaFlow tracks unpaid balances automatically.',
  },
  sub_bank_import: {
    key: 'sub_bank_import',
    title: 'Tip: Importing Bank Statements',
    message:
      'Upload a CSV bank statement to import historical transactions quickly without manual typing. Review categories before confirming.',
  },
  sub_opening_balances: {
    key: 'sub_opening_balances',
    title: 'Tip: Entering Opening Balances',
    message:
      'Enter your starting Assets, Liabilities and Equity as at your migration date. Total Debits must equal Total Credits — use Auto-Balance for any remaining difference.',
  },
  sub_budget_create: {
    key: 'sub_budget_create',
    title: 'Tip: Setting Up a Budget',
    message:
      'Budgets never create journal entries or alter your financial statements. Actual figures update automatically from your recorded transactions.',
  },
  sub_fixed_asset_add: {
    key: 'sub_fixed_asset_add',
    title: 'Tip: Adding a Fixed Asset',
    message:
      'Set the purchase cost, useful life, residual value and depreciation method. RovaFlow will calculate monthly depreciation and Net Book Value automatically.',
  },
  sub_depreciation_run: {
    key: 'sub_depreciation_run',
    title: 'Tip: Generating Monthly Depreciation',
    message:
      'Running depreciation posts a balanced journal entry (Debit Depreciation Expense, Credit Accumulated Depreciation) reflected in your P&L and Balance Sheet.',
  },
  sub_journal_entry: {
    key: 'sub_journal_entry',
    title: 'Tip: Creating a Journal Entry',
    message:
      'Every manual journal entry must balance (Total Debits = Total Credits). Use this for adjustments such as accruals, prepayments or corrections.',
  },
  sub_period_lock: {
    key: 'sub_period_lock',
    title: 'Tip: Locking an Accounting Period',
    message:
      'Setting a lock date prevents creating, editing or deleting records on or before that date — protecting finalised monthly or annual accounts.',
  },
  sub_team_invite: {
    key: 'sub_team_invite',
    title: 'Tip: Inviting a Team Member',
    message:
      'Assign the right role (Admin, Accountant or Staff) so team members only see and manage the areas relevant to their work.',
  },
  sub_recurring_bill: {
    key: 'sub_recurring_bill',
    title: 'Tip: Recurring Bills & Invoices',
    message:
      'Set the frequency and next run date once — RovaFlow automatically generates future bills or invoices on schedule.',
  },
  sub_statement_of_account: {
    key: 'sub_statement_of_account',
    title: 'Tip: Statements of Account',
    message:
      'Pick a date range to generate a customer Statement of Account showing invoices, payments, credit notes and the running balance.',
  },
};

/**
 * Returns false if the current route is gated to the Business plan and the user is not on Business.
 * Note: Inventory is included in both Basic and Business plans; Payroll and Team require Business.
 */
export function isRouteCoveredByPlan(pathname: string, isBusiness: boolean): boolean {
  if (!isBusiness) {
    if (pathname.startsWith('/app/payroll') || pathname.startsWith('/app/team')) {
      return false;
    }
  }
  return true;
}

/**
 * Maps an application pathname to its independent FeatureTourKey.
 */
export function getFeatureKeyForPath(pathname: string): FeatureTourKey | null {
  if (pathname === '/app' || pathname === '/app/' || pathname.startsWith('/app/dashboard')) return 'dashboard';
  if (pathname.startsWith('/app/transactions')) return 'transactions';
  if (pathname.startsWith('/app/payment')) return 'banking';
  if (
    pathname.startsWith('/app/invoices') ||
    pathname.startsWith('/app/receipts') ||
    pathname.startsWith('/app/customers') ||
    pathname.startsWith('/app/credit-notes')
  ) {
    return 'invoicing';
  }
  if (pathname.startsWith('/app/expenses') || pathname.startsWith('/app/bills')) return 'expenses';
  if (
    pathname.startsWith('/app/accounting') ||
    pathname.startsWith('/app/ledger') ||
    pathname.startsWith('/app/chart-of-accounts') ||
    pathname.startsWith('/app/journal-entries') ||
    pathname.startsWith('/app/trial-balance') ||
    pathname.startsWith('/app/profit-loss') ||
    pathname.startsWith('/app/balance-sheet') ||
    pathname.startsWith('/app/cash-flow') ||
    pathname.startsWith('/app/changes-in-equity') ||
    pathname.startsWith('/app/financial-notes') ||
    pathname.startsWith('/app/fixed-assets') ||
    pathname.startsWith('/app/budgets') ||
    pathname.startsWith('/app/opening-balances') ||
    pathname.startsWith('/app/recurring')
  ) {
    return 'accounting';
  }
  if (pathname.startsWith('/app/reports')) return 'reports';
  if (pathname.startsWith('/app/tax')) return 'tax';
  if (
    pathname.startsWith('/app/inventory') ||
    pathname.startsWith('/app/payroll') ||
    pathname.startsWith('/app/team')
  ) {
    return 'operations';
  }
  if (
    pathname.startsWith('/app/assistant') ||
    pathname.startsWith('/app/notes') ||
    pathname.startsWith('/app/notifications')
  ) {
    return 'ai_productivity';
  }
  if (
    pathname.startsWith('/app/settings') ||
    pathname.startsWith('/app/billing') ||
    pathname.startsWith('/app/support')
  ) {
    return 'settings';
  }
  return null;
}

export function getLocalOnboardingState(userId: string): OnboardingStateMap {
  try {
    const raw = localStorage.getItem(`${LOCAL_STORAGE_KEY_PREFIX}${userId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLocalOnboardingState(userId: string, state: OnboardingStateMap) {
  try {
    localStorage.setItem(`${LOCAL_STORAGE_KEY_PREFIX}${userId}`, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export async function loadOnboardingState(userId: string): Promise<OnboardingStateMap> {
  const local = getLocalOnboardingState(userId);
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('onboarding_tours_state')
      .eq('id', userId)
      .maybeSingle();

    if (!error && data && data.onboarding_tours_state && typeof data.onboarding_tours_state === 'object') {
      const merged: OnboardingStateMap = { ...local, ...(data.onboarding_tours_state as OnboardingStateMap) };
      saveLocalOnboardingState(userId, merged);
      return merged;
    }
  } catch {
    // Fallback to local
  }
  return local;
}

export async function persistOnboardingKey(
  userId: string,
  key: FeatureTourKey | SubfeatureTipKey,
  status: 'completed' | 'skipped'
): Promise<OnboardingStateMap> {
  // Save to localStorage immediately (synchronously) before network I/O
  const nowIso = new Date().toISOString();
  const localCurrent = getLocalOnboardingState(userId);
  const optimistic: OnboardingStateMap = {
    ...localCurrent,
    [key]: { status, updated_at: nowIso },
  };
  saveLocalOnboardingState(userId, optimistic);

  const remoteCurrent = await loadOnboardingState(userId);
  const next: OnboardingStateMap = {
    ...remoteCurrent,
    ...optimistic,
    [key]: { status, updated_at: nowIso },
  };
  saveLocalOnboardingState(userId, next);
  try {
    await supabase
      .from('profiles')
      .update({
        onboarding_tours_state: next,
        ...(key === 'dashboard'
          ? { onboarding_tour_completed: true, onboarding_tour_completed_at: nowIso }
          : {}),
      })
      .eq('id', userId);
  } catch {
    // Non-fatal; local cache preserved
  }
  return next;
}

export async function resetAllOnboardingTours(userId: string): Promise<void> {
  saveLocalOnboardingState(userId, {});
  try {
    await supabase
      .from('profiles')
      .update({
        onboarding_tours_state: {},
        onboarding_tour_completed: false,
        onboarding_tour_completed_at: null,
      })
      .eq('id', userId);
  } catch {
    // Non-fatal
  }
}
