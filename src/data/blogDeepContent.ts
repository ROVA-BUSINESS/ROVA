import type { BlogCategory } from './blogTypes';

export interface DeepTableRow {
  col1: string;
  col2: string;
  col3: string;
}

export interface DeepComparisonRow {
  method: string;
  bestFor: string;
  pros: string;
  cons: string;
}

export interface CategoryDeepContent {
  breakdownHeading: string;
  breakdownIntro: string;
  breakdownHeaders: [string, string, string];
  breakdownRows: DeepTableRow[];
  comparisonHeading: string;
  comparisonIntro: string;
  comparisonHeaders: [string, string, string, string];
  comparisonRows: DeepComparisonRow[];
  checklistHeading: string;
  checklistIntro: string;
  dailyChecklist: string[];
  weeklyChecklist: string[];
  monthlyChecklist: string[];
  complianceHeading: string;
  complianceParagraphs: string[];
  extraFaqs: { question: string; answer: string }[];
}

export const CATEGORY_DEEP_CONTENT: Record<BlogCategory, CategoryDeepContent> = {
  'Business Finances & Bookkeeping': {
    breakdownHeading: 'What core financial records every Nigerian small business covers',
    breakdownIntro:
      'Whether you operate a pharmacy in Ibadan, a clinic in Abuja, a fashion store in Lagos, or a provisions shop in Onitsha, reliable bookkeeping rests on the same seven core records:',
    breakdownHeaders: ['Record Type', 'What Goes In It', 'Why It Matters'],
    breakdownRows: [
      {
        col1: 'Sales record',
        col2: 'Every cash sale, bank transfer, POS payment, and credit invoice',
        col3: 'Shows real daily takings instead of rough memory estimates',
      },
      {
        col1: 'Expense record',
        col2: 'Rent, stock restocks, diesel, salaries, internet, logistics, bank charges',
        col3: 'Exposes hidden cost leaks and documents tax-deductible costs',
      },
      {
        col1: 'Receivables (debtors)',
        col2: 'Customers who owe you money, invoice numbers, and due dates',
        col3: 'Prevents unpaid credit sales from turning into bad debts',
      },
      {
        col1: 'Payables (creditors)',
        col2: 'Suppliers you still owe, partial payments made, and settlement deadlines',
        col3: 'Helps you plan cash outflows and protect supplier credit trust',
      },
      {
        col1: 'Stock & inventory record',
        col2: 'Opening stock, restocks, units sold, and physical closing counts',
        col3: 'Detects missing, expired, or slow-moving products early',
      },
      {
        col1: 'Cash and bank record',
        col2: 'Opening balance, daily inflows, daily outflows, and closing balance',
        col3: 'Lets you verify your books against bank statements and cash drawers',
      },
      {
        col1: 'Payroll & statutory record',
        col2: 'Staff salaries, payslips, PAYE tax, and pension deductions',
        col3: 'Keeps employee payments transparent and compliant with state laws',
      },
    ],
    comparisonHeading: 'Simple bookkeeping methods compared: notebook, spreadsheet, or software',
    comparisonIntro:
      'Every Nigerian business can start simple, but choosing the right method saves hours of reconciliation as daily transactions grow:',
    comparisonHeaders: ['Method', 'Best For', 'Pros', 'Cons'],
    comparisonRows: [
      {
        method: 'Notebook cash book',
        bestFor: 'Very small micro-shops run solely by the owner',
        pros: 'Low upfront cost and works without power or internet',
        cons: 'Easy to lose or damage, slow to total, no automatic profit reports',
      },
      {
        method: 'Spreadsheet (Excel / Sheets)',
        bestFor: 'Small businesses comfortable with formulas and a laptop',
        pros: 'Low cost and totals calculate automatically when set up cleanly',
        cons: 'Requires strict discipline, breaks easily, no bank alert sync or staff privacy',
      },
      {
        method: 'RovaFlow Bookkeeping Software',
        bestFor: 'Growing Nigerian SMEs, shops with staff, and busy founders',
        pros: 'Auto Nigerian bank alerts, WhatsApp AI, branded invoices, live P&L & Balance Sheet from ₦3,000/month',
        cons: 'Requires quick 2-minute initial setup and internet access',
      },
    ],
    checklistHeading: 'Daily, weekly, and monthly bookkeeping checklist for Nigerian SMEs',
    checklistIntro:
      'Follow this simple rhythm so your books stay 100% accurate without ever facing a year-end pileup:',
    dailyChecklist: [
      'Record all cash sales, POS settlements, bank transfers, and small daily expenses on the same day.',
      'Count physical cash in the drawer at closing time and match it to your recorded cash balance.',
      'Save or photograph every vendor receipt, waybill, and transfer confirmation.',
    ],
    weeklyChecklist: [
      'Reconcile your recorded bank entries against your actual Nigerian bank statement or alert history.',
      'Follow up politely with customers whose invoice payment due dates have passed.',
      'Review upcoming supplier bills, rent savings, and generator fuel or logistics spending trends.',
    ],
    monthlyChecklist: [
      'Review your monthly Profit & Loss Statement to verify Gross Margin and Net Profit.',
      'Spot-check physical inventory quantities against recorded stock balances.',
      'Review your Cash Flow summary and compare Actual spending against your monthly budget.',
      'Share your clean ledger or Trial Balance with your accountant and confirm VAT, WHT, and PAYE readiness.',
    ],
    complianceHeading: 'Why clean books matter for Nigerian tax, CAC annual returns, and financing',
    complianceParagraphs: [
      'Nigeria’s modernized tax framework, including the Nigeria Tax Administration Act, 2025, expects businesses to maintain verifiable financial records that substantiate every return filed. Even when a qualifying small business enjoys 0% Company Income Tax relief, accurate books are essential to prove annual turnover, deduct legitimate operating expenses, and avoid inflated estimated assessments.',
      'Registered Nigerian businesses also carry yearly filing obligations with the Corporate Affairs Commission (CAC), such as Business Name annual returns and Limited Liability Company annual returns supported by financial statements. Keeping your daily records organized throughout the year makes both CAC compliance and tax filing fast and inexpensive.',
      'Just as importantly, clean bookkeeping unlocks working capital and growth. Commercial banks, microfinance lenders, grant programs, and trade suppliers all examine regular revenue history, net profit, and cash flow discipline before extending credit. Consistent records prove your business is trustworthy and help you verify how much you can safely afford to repay before ever borrowing.',
    ],
    extraFaqs: [
      {
        question: 'What is the difference between bookkeeping and accounting in Nigeria?',
        answer:
          'Bookkeeping is the daily recording of sales, expenses, bank transfers, and invoices. Accounting uses those recorded entries to prepare financial statements (Profit & Loss, Balance Sheet, Cash Flow), compute taxes, and guide strategic decisions. RovaFlow automates both together.',
      },
      {
        question: 'How long does it take to switch from a notebook or Excel to RovaFlow?',
        answer:
          'You can create your RovaFlow account in two minutes, enter your current opening cash and bank balances, upload a CSV bank statement for past months, and start logging new transactions immediately.',
      },
    ],
  },

  'Business Management & Growth': {
    breakdownHeading: 'Core financial pillars every growing Nigerian SME must track',
    breakdownIntro:
      'Sustainable growth happens when operational decisions are backed by live financial metrics across six core areas:',
    breakdownHeaders: ['Management Pillar', 'What You Monitor', 'Business Impact'],
    breakdownRows: [
      {
        col1: 'Cash Flow & Liquidity',
        col2: 'Weekly inflows, outflows, connected bank balances, and cash reserves',
        col3: 'Prevents sudden cash crunches during rent, restock, or payroll weeks',
      },
      {
        col1: 'Receivables (Debtors)',
        col2: 'Unpaid customer invoices, partial payments, and overdue days',
        col3: 'Speeds up collections and stops credit sales from starving cash flow',
      },
      {
        col1: 'Payables & Loans',
        col2: 'Supplier bills, due dates, loan principal balances, and repayment dates',
        col3: 'Protects vendor relationships and prevents unexpected debt pressure',
      },
      {
        col1: 'Inventory & Margins',
        col2: 'Landed unit cost, selling price, gross margin, and stock reconciliation',
        col3: 'Eliminates stock shrinkage and identifies your highest-profit products',
      },
      {
        col1: 'Internal Staff Controls',
        col2: 'Role-based access permissions, digital receipts, and Activity Logs',
        col3: 'Protects company money and lets owners delegate without blind trust',
      },
      {
        col1: 'Budgets & Expansion',
        col2: 'Monthly category budgets, Actual vs Budget variance, and 6-month profit trends',
        col3: 'Ensures new hires, equipment, or branches are funded safely',
      },
    ],
    comparisonHeading: 'Comparing management approaches for Nigerian SMEs',
    comparisonIntro:
      'See how operational visibility changes as businesses move from informal management to a connected financial OS:',
    comparisonHeaders: ['Approach', 'Best For', 'Strengths', 'Limitations'],
    comparisonRows: [
      {
        method: 'Informal memory & WhatsApp chats',
        bestFor: 'Very early solo side hustles',
        pros: 'Zero setup required',
        cons: 'High leakage, forgotten debts, impossible to delegate or expand safely',
      },
      {
        method: 'Disconnected spreadsheets & apps',
        bestFor: 'Small teams with spare admin hours',
        pros: 'Flexible individual sheets',
        cons: 'Stock, invoices, and bank records never match; heavy manual reconciliation',
      },
      {
        method: 'RovaFlow Connected Business OS',
        bestFor: 'Ambitious Nigerian SMEs with staff, stock, or corporate clients',
        pros: 'One live system for books, invoices, inventory, payroll, budgets, and staff RBAC from ₦3,000/month',
        cons: 'Requires team adoption of simple daily logging habits',
      },
    ],
    checklistHeading: 'Daily, weekly, and monthly financial management routine',
    checklistIntro:
      'Strong Nigerian SMEs run on predictable financial check-ins rather than reacting to emergencies:',
    dailyChecklist: [
      'Verify daily cash and bank transfer sales match incoming bank alerts and issued digital receipts.',
      'Ensure every stock sale or restock is logged against the exact product SKU.',
      'Log supplier deliveries and vendor bills immediately with clear due dates.',
    ],
    weeklyChecklist: [
      'Review overdue customer invoices and send polite Customer Statements of Account via WhatsApp.',
      'Audit the team Activity Log and check Admin notifications for any stock or transaction edits.',
      'Run a quick stock reconciliation on your top 10 fastest-moving or highest-value products.',
    ],
    monthlyChecklist: [
      'Compare Actual vs Budget across every expense category to spot rising fuel, power, or logistics costs.',
      'Review your Balance Sheet to verify Total Cash against Total Liabilities (payables, loans, taxes).',
      'Inspect 3-month and 6-month Net Profit trends before approving new hires, equipment, or branch expansion.',
    ],
    complianceHeading: 'Why disciplined management records matter for lenders, partners, and CAC/tax compliance',
    complianceParagraphs: [
      'Growing SMEs eventually need larger supplier credit limits, commercial bank facilities, or strategic investors. Every serious financier looks past verbal revenue claims and asks for clean multi-month Profit & Loss statements, a balanced Balance Sheet, and proof of disciplined debtor and inventory control.',
      'Under Nigerian corporate and tax regulations, including the Nigeria Tax Administration Act, 2025 and annual CAC filing duties, maintaining accurate internal records and audit logs also shields directors from compliance penalties and costly year-end accounting cleanups.',
      'When your management workflows and accounting books live together inside RovaFlow, you gain both daily operational control and institutional credibility from day one.',
    ],
    extraFaqs: [
      {
        question: 'When should a Nigerian small business start using formal internal controls?',
        answer:
          'The moment you hire your very first employee or start selling on credit. Putting clean role permissions, digital receipts, and weekly stock reconciliations in place early prevents habits that are painful to fix later.',
      },
      {
        question: 'Can RovaFlow manage multiple departments or staff roles in one account?',
        answer:
          'Yes. You can invite Admins, Accountants, and Staff with tailored permissions so everyone handles their exact responsibilities while sensitive financial totals remain protected.',
      },
    ],
  },

  'Freelancers & Self-Employed': {
    breakdownHeading: 'Essential financial records for Nigerian freelancers and self-employed professionals',
    breakdownIntro:
      'Even as a one-person business, tracking these six core items keeps your personal and professional finances completely clear:',
    breakdownHeaders: ['Freelance Record', 'What Goes In It', 'Why It Matters'],
    breakdownRows: [
      {
        col1: 'Client income register',
        col2: 'Every retainer, milestone deposit, final balance, and consulting fee received',
        col3: 'Proves dependable monthly income for visas, rent, loans, and taxes',
      },
      {
        col1: 'Invoice & receivable log',
        col2: 'Numbered PDF invoices, due dates, partial payments, and unpaid balances',
        col3: 'Ensures you never forget a 50% final project balance',
      },
      {
        col1: 'Deductible work expenses',
        col2: 'Internet, SaaS tools (Figma, Adobe, AI), power/fuel, workspace, client transport',
        col3: 'Shows real net take-home pay and reduces taxable income legally',
      },
      {
        col1: 'Client payment references',
        col2: 'Matching third-party bank transfers and Paystack payouts to client profiles',
        col3: 'Prevents confusion when clients pay from personal or company accounts',
      },
      {
        col1: 'Work equipment register',
        col2: 'Laptops, cameras, phones, monitors, and inverters purchased for work',
        col3: 'Tracks capital assets and business net worth cleanly',
      },
      {
        col1: 'Personal Income Tax (PIT) file',
        col2: 'TIN, annual net income summary, pension/NHIS reliefs, and Tax Clearance Certificate',
        col3: 'Required for corporate retainers, government bids, and embassy visas',
      },
    ],
    comparisonHeading: 'Comparing finance tools for Nigerian freelancers',
    comparisonIntro:
      'See how RovaFlow compares to manual tracking and foreign freelance apps for self-employed Nigerians:',
    comparisonHeaders: ['Tool', 'Best For', 'Pros', 'Cons'],
    comparisonRows: [
      {
        method: 'Bank SMS & mental math',
        bestFor: 'Occasional side gigs',
        pros: 'No setup needed',
        cons: 'Impossible to know true monthly net income or prove earnings for visas/loans',
      },
      {
        method: 'Manual Word invoices + Excel',
        bestFor: 'Freelancers with 1 to 2 clients per month',
        pros: 'Free',
        cons: 'Easy to make VAT/numbering mistakes; no Paystack links or automated tracking',
      },
      {
        method: 'RovaFlow for Freelancers',
        bestFor: 'Full-time freelancers, consultants, creators, and agencies in Nigeria',
        pros: 'Branded Naira PDF invoices, Paystack links, auto bank alerts, WhatsApp AI & PIT reports from ₦3,000/month',
        cons: 'Takes 2 minutes to set up initially',
      },
    ],
    checklistHeading: 'Simple daily, weekly, and monthly freelance finance checklist',
    checklistIntro:
      'Spend less than 15 minutes a week keeping your freelance finances spotless:',
    dailyChecklist: [
      'Issue a numbered PDF invoice before starting or delivering every client milestone.',
      'Log work expenses (data, software renewals, fuel, Uber to client meetings) the same day.',
      'Match incoming bank transfers to the exact client and invoice immediately.',
    ],
    weeklyChecklist: [
      'Check all open and partially paid invoices and send polite reminders on overdue balances.',
      'Send digital receipts to clients who settled their payments during the week.',
    ],
    monthlyChecklist: [
      'Calculate your true Monthly Net Income (cleared client receipts minus work expenses).',
      'Update your 3-month rolling income average to smooth out irregular months.',
      'Transfer a consistent percentage into your Personal Income Tax and emergency savings reserve.',
    ],
    complianceHeading: 'Why clean freelance records matter for Personal Income Tax, visas, and corporate clients',
    complianceParagraphs: [
      'Self-employed professionals in Nigeria are assessed for Personal Income Tax (PIT) by their State Internal Revenue Service (such as LIRS in Lagos or FCT-IRS in Abuja). Keeping clean income and expense records ensures you are taxed only on your genuine net profit after allowable work expenses, rather than an inflated estimated assessment.',
      'Organized freelance records also open major doors. Corporate clients frequently request formal numbered invoices, receipts, and a Tax Clearance Certificate (TCC) before onboarding independent contractors, while embassies and landlords ask for consistent multi-month proof of income.',
      'Using RovaFlow turns your everyday freelance invoices and bank alerts into clean, verifiable financial statements automatically.',
    ],
    extraFaqs: [
      {
        question: 'Do I need a CAC-registered company before using RovaFlow as a freelancer?',
        answer:
          'No. You can sign up as an Unregistered Business in RovaFlow and immediately send branded invoices, track client payments, and log expenses, then add a CAC BN/RC number anytime later.',
      },
      {
        question: 'How do I handle irregular freelance months without running broke?',
        answer:
          'Track your 3-month rolling average net income in RovaFlow, pay yourself a steady personal budget below that average, and keep surplus cash from peak months in a buffer reserve.',
      },
    ],
  },

  'Nigerian Business Taxes': {
    breakdownHeading: 'Overview of Nigerian business tax obligations by registration type',
    breakdownIntro:
      'Understanding how your legal structure maps to Nigerian tax authorities prevents filing errors and unnecessary penalties:',
    breakdownHeaders: ['Business Structure', 'Primary Income Tax & Authority', 'Key Compliance Duties'],
    breakdownRows: [
      {
        col1: 'Unregistered / Freelancer',
        col2: 'Personal Income Tax (PIT) · State Internal Revenue Service',
        col3: 'Get free individual TIN, keep income/expense records, file annual PIT return',
      },
      {
        col1: 'CAC Business Name (BN)',
        col2: 'Personal Income Tax (PIT) · State Internal Revenue Service',
        col3: 'Annual CAC Business Name return + annual State IRS PIT filing + PAYE if employing staff',
      },
      {
        col1: 'Small Limited Company (RC)',
        col2: 'Company Income Tax (CIT) · Federal (FIRS / NRS)',
        col3: 'Qualifies for small-company CIT relief; annual CIT filing, CAC return & financial statements still mandatory',
      },
      {
        col1: 'Medium / Large Company (RC)',
        col2: 'CIT + VAT (7.5%) + WHT + PAYE · Federal & State IRS',
        col3: 'Monthly VAT/WHT/PAYE remittances + annual audited financial statements & CIT self-assessment',
      },
    ],
    comparisonHeading: 'Comparing tax preparation methods for Nigerian SMEs',
    comparisonIntro:
      'See why year-round digital bookkeeping dramatically lowers both tax stress and compliance costs:',
    comparisonHeaders: ['Approach', 'Best For', 'Pros', 'Cons'],
    comparisonRows: [
      {
        method: 'Last-minute year-end reconstruction',
        bestFor: 'Not recommended',
        pros: 'Feels effortless until deadlines hit',
        cons: 'Missing expense receipts cause overpaid taxes, late penalties, and high cleanup fees',
      },
      {
        method: 'Manual Excel tax tracking',
        bestFor: 'Businesses with in-house accountants',
        pros: 'Customizable',
        cons: 'Formula errors and disconnected bank/invoice records create audit risks',
      },
      {
        method: 'RovaFlow Live Ledger + Tax Hub',
        bestFor: 'Nigerian SMEs, founders, and accountants',
        pros: 'Live VAT, WHT, PAYE, CIT & PIT tracking from real double-entry books + optional ₦5,000 filing support',
        cons: 'Requires keeping daily sales and expense records updated',
      },
    ],
    checklistHeading: 'Monthly and annual Nigerian business tax readiness checklist',
    checklistIntro:
      'Stay ahead of Nigerian statutory deadlines with this simple compliance rhythm:',
    dailyChecklist: [
      'Keep every expense receipt and vendor invoice so all legitimate business deductions are provable.',
      'Ensure business inflows and personal family transfers stay in separate bank accounts.',
      'Issue numbered invoices displaying your TIN and 7.5% VAT clearly whenever applicable.',
    ],
    weeklyChecklist: [
      'Reconcile incoming bank alerts so turnover totals match your actual bank statements.',
      'Track any Withholding Tax (WHT) deducted by corporate clients and request WHT credit notes promptly.',
    ],
    monthlyChecklist: [
      'Review monthly VAT output versus allowable input VAT and remit on schedule if applicable.',
      'Run monthly payroll, compute staff PAYE and pension deductions, and remit to your State IRS.',
      'Set aside a monthly tax reserve so annual filings never disrupt business cash flow.',
    ],
    complianceHeading: 'Important note on Nigeria’s 2025/2026 tax reforms, CAC filings, and professional advice',
    complianceParagraphs: [
      'Nigeria’s updated tax framework, including the Nigeria Tax Administration Act, 2025 and unified administration under the Nigeria Revenue Service (NRS), rewards businesses that maintain transparent digital records while enforcing stricter penalties for non-filing and unverified cash flows.',
      'Remember that tax obligations sit alongside yearly Corporate Affairs Commission (CAC) annual return filings for registered Business Names and Limited Companies. Maintaining a single, balanced cloud ledger throughout the year keeps you ready for both statutory authorities.',
      'Speak to a qualified professional: this article provides general educational information for Nigerian business owners and is not formal legal, accounting, or tax advice. Always confirm specific exemptions, rates, and filing deadlines for your entity with a qualified Nigerian tax practitioner or chartered accountant.',
    ],
    extraFaqs: [
      {
        question: 'What happens if a small business in Nigeria fails to file annual tax returns?',
        answer:
          'Even when a business qualifies for 0% tax relief, failing to file on time can attract statutory late-filing penalties, block you from getting a Tax Clearance Certificate (TCC), and trigger estimated tax assessments.',
      },
      {
        question: 'Can RovaFlow help me file my Nigerian tax returns?',
        answer:
          'Yes. RovaFlow tracks VAT, WHT, PAYE, CIT, and PIT live from your ledger, and offers optional one-time tax filing support at ₦5,000 per filing when a return is due.',
      },
    ],
  },
};
