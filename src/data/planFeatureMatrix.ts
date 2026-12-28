export interface PlanFeatureRow {
  label: string;
  basic: string | boolean;
  business: string | boolean;
  enterprise: string | boolean;
}

export interface PlanFeatureSection {
  title: string;
  rows: PlanFeatureRow[];
}

export const ROVA_PLAN_FEATURE_SECTIONS: PlanFeatureSection[] = [
  {
    title: 'Tax and compliance (Coming Soon)',
    rows: [
      { label: 'CIT wizard (NTA 2025 small company rules)', basic: 'Coming Soon', business: 'Coming Soon', enterprise: 'Coming Soon' },
      { label: 'Personal Income Tax (PIT) self-assessment', basic: 'Coming Soon', business: 'Coming Soon', enterprise: 'Coming Soon' },
      { label: 'State-by-state tax guides (all 37 states)', basic: 'Coming Soon', business: 'Coming Soon', enterprise: 'Coming Soon' },
      { label: 'Lagos LIRS monthly PAYE and Form H1 CSV', basic: false, business: 'Coming Soon', enterprise: 'Coming Soon' },
      { label: 'Configurable state PAYE template mapper', basic: false, business: 'Coming Soon', enterprise: 'Coming Soon' },
      { label: 'Monthly VAT and WHT schedules', basic: 'Coming Soon', business: 'Coming Soon', enterprise: 'Coming Soon' },
      { label: 'Capital gains and stamp duty calculators', basic: 'Coming Soon', business: 'Coming Soon', enterprise: 'Coming Soon' },
      { label: 'Presumptive tax and TCC 3-year readiness', basic: 'Coming Soon', business: 'Coming Soon', enterprise: 'Coming Soon' },
      { label: 'CAC annual returns prep (BN, RC, IT)', basic: 'Coming Soon', business: 'Coming Soon', enterprise: 'Coming Soon' },
      { label: 'Compliance filing and payment tracker', basic: 'Coming Soon', business: 'Coming Soon', enterprise: 'Coming Soon' },
      { label: 'Managed tax filing service', basic: 'Coming Soon', business: 'Coming Soon', enterprise: 'Coming Soon' },
    ],
  },
  {
    title: 'Seats and usage',
    rows: [
      { label: 'Transactions', basic: 'Unlimited', business: 'Unlimited', enterprise: 'Unlimited' },
      { label: 'Team members', basic: '1 owner', business: 'Owner + staff', enterprise: 'Unlimited' },
      { label: 'Bank connections', basic: 'Unlimited', business: 'Unlimited', enterprise: 'Unlimited' },
      { label: 'Multi-branch workspaces', basic: false, business: false, enterprise: true },
      { label: 'Billing flexibility', basic: '₦100/day or ₦3,000/mo', business: '₦500/day or ₦15,000/mo', enterprise: 'Custom' },
    ],
  },
  {
    title: 'Bookkeeping',
    rows: [
      { label: 'Daily sales and expense tracking', basic: true, business: true, enterprise: true },
      { label: 'Bank sync and statement import', basic: true, business: true, enterprise: true },
      { label: 'Gmail bank alert forwarding', basic: true, business: true, enterprise: true },
      { label: 'Mono open banking sync', basic: true, business: true, enterprise: true },
      { label: 'PDF and CSV bank statement AI', basic: false, business: true, enterprise: true },
      { label: 'Smart transaction categorization', basic: true, business: true, enterprise: true },
      { label: 'Counterparty transfer grouping', basic: false, business: true, enterprise: true },
      { label: 'Receipt and bill photo scanning', basic: true, business: true, enterprise: true },
      { label: 'Loan, capital and drawings tracking', basic: true, business: true, enterprise: true },
      { label: 'Recurring bills and schedules', basic: true, business: true, enterprise: true },
      { label: 'Accounting period lock', basic: true, business: true, enterprise: true },
    ],
  },
  {
    title: 'Invoicing, payments and stock',
    rows: [
      { label: 'Smart invoices with one-click payment links', basic: true, business: true, enterprise: true },
      { label: 'Instant bank settlement via Paystack', basic: true, business: true, enterprise: true },
      { label: 'Branded PDF invoices and receipts', basic: true, business: true, enterprise: true },
      { label: 'Partial payments and automatic invoice matching', basic: true, business: true, enterprise: true },
      { label: 'Credit notes and customer refunds', basic: true, business: true, enterprise: true },
      { label: 'Customer directory and debt reminders', basic: true, business: true, enterprise: true },
      { label: 'Customer statements of account', basic: true, business: true, enterprise: true },
      { label: 'Bills and supplier payables', basic: true, business: true, enterprise: true },
      { label: 'Inventory and stock management', basic: true, business: true, enterprise: true },
      { label: 'Monthly anti-theft stock audit', basic: true, business: true, enterprise: true },
      { label: 'Automatic cost of goods sold (COGS)', basic: true, business: true, enterprise: true },
    ],
  },
  {
    title: 'Accounting and financial statements',
    rows: [
      { label: 'Double-entry journal entries', basic: true, business: true, enterprise: true },
      { label: 'General ledger and trial balance', basic: true, business: true, enterprise: true },
      { label: 'Chart of accounts', basic: true, business: true, enterprise: true },
      { label: 'Opening balances migration', basic: true, business: true, enterprise: true },
      { label: 'Fixed assets and depreciation', basic: true, business: true, enterprise: true },
      { label: 'Profit and loss statement', basic: true, business: true, enterprise: true },
      { label: 'Balance sheet', basic: true, business: true, enterprise: true },
      { label: 'Cash flow statement', basic: true, business: true, enterprise: true },
      { label: 'Changes in equity and financial notes', basic: true, business: true, enterprise: true },
    ],
  },
  {
    title: 'Reporting and insights',
    rows: [
      { label: 'Live cash flow dashboards', basic: true, business: true, enterprise: true },
      { label: 'Monthly budgets and spend alerts', basic: true, business: true, enterprise: true },
      { label: 'Tax intelligence and savings finder', basic: true, business: true, enterprise: true },
      { label: 'Departmental payroll reports', basic: false, business: true, enterprise: true },
      { label: 'Excel (.xlsx) and CSV workbook exports', basic: true, business: true, enterprise: true },
    ],
  },
  {
    title: 'Payroll and HR',
    rows: [
      { label: 'Employee profiles and directory', basic: false, business: true, enterprise: true },
      { label: 'Monthly payroll processing', basic: false, business: true, enterprise: true },
      { label: 'Individual and bulk PDF payslips', basic: false, business: true, enterprise: true },
      { label: 'Automatic PAYE and pension (8% / 10%)', basic: false, business: true, enterprise: true },
      { label: 'NHF, NSITF and ITF schedules', basic: false, business: true, enterprise: true },
      { label: '72 templates: offer letters, contracts, NDAs, PAYE & HR forms', basic: false, business: true, enterprise: true },
      { label: 'Staff loans and salary advances', basic: false, business: true, enterprise: true },
      { label: 'Bank salary transfer schedules', basic: false, business: true, enterprise: true },
      { label: 'Contractor and external worker tracking', basic: false, business: true, enterprise: true },
    ],
  },
  {
    title: 'Automation, AI and voice',
    rows: [
      { label: 'ROVA AI bookkeeping assistant', basic: true, business: true, enterprise: true },
      { label: 'Voice-to-speech transaction dictation', basic: true, business: true, enterprise: true },
      { label: 'WhatsApp AI bookkeeping and voice notes', basic: false, business: true, enterprise: true },
      { label: 'AI invoice and receipt builder', basic: true, business: true, enterprise: true },
      { label: 'Offline recording and automatic sync', basic: true, business: true, enterprise: true },
      { label: 'Daily transaction push reminders', basic: true, business: true, enterprise: true },
    ],
  },
  {
    title: 'Security and support',
    rows: [
      { label: 'Role-based staff permissions', basic: false, business: true, enterprise: true },
      { label: 'Staff salary and ledger privacy controls', basic: false, business: true, enterprise: true },
      { label: 'Payroll and document audit logs', basic: false, business: true, enterprise: true },
      { label: 'Bulk data and report exports', basic: true, business: true, enterprise: true },
      { label: 'Email and WhatsApp support', basic: true, business: true, enterprise: true },
      { label: 'Dedicated account advisor', basic: false, business: false, enterprise: true },
      { label: 'Custom team onboarding', basic: false, business: false, enterprise: true },
    ],
  },
];
