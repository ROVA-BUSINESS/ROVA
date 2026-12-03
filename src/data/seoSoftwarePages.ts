export interface SeoCapability {
  title: string;
  description: string;
}

export interface SeoWorkflowStep {
  step: string;
  title: string;
  description: string;
}

export interface SeoFaq {
  question: string;
  answer: string;
}

export interface SeoSoftwarePageDef {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string;
  kicker: string;
  headline: string;
  headlineMuted: string;
  intro: string;
  whyHeading: string;
  whySummary: string;
  capabilities: SeoCapability[];
  workflow: SeoWorkflowStep[];
  faqs: SeoFaq[];
}

export const SEO_SOFTWARE_PAGES: SeoSoftwarePageDef[] = [
  {
    slug: 'best-bookkeeping-software-in-nigeria',
    title: 'Best Bookkeeping Software in Nigeria',
    metaTitle: 'Best Bookkeeping Software in Nigeria | RovaFlow',
    metaDescription:
      'Discover why RovaFlow is one of the best bookkeeping software platforms in Nigeria. Automate Nigerian bank alerts, WhatsApp AI entries, and daily books from ₦3,000/month (₦100 daily).',
    keywords: 'best bookkeeping software in Nigeria, bookkeeping software Nigeria, SME bookkeeping Nigeria, RovaFlow',
    kicker: 'ROVAFLOW · BOOKKEEPING SOFTWARE NIGERIA',
    headline: 'Best bookkeeping software in Nigeria.',
    headlineMuted: 'Automated daily books built for Nigerian businesses.',
    intro:
      'RovaFlow is one of the best bookkeeping software platforms in Nigeria for SME owners and accountants who want clean, accurate books without spreadsheets. Every bank alert, sale, and expense flows straight into balanced double-entry records automatically.',
    whyHeading: 'How RovaFlow handles daily bookkeeping automatically',
    whySummary:
      'Stop chasing paper receipts or manually typing transfers at midnight. RovaFlow turns everyday Nigerian bank transfers and WhatsApp messages into organized books in real time.',
    capabilities: [
      {
        title: 'Automatic Nigerian bank alert sync',
        description:
          'Connect your bank or Gmail bank alerts so GTBank, Access, Zenith, UBA, and FirstBank credits and debits are captured and categorized automatically.',
      },
      {
        title: 'AI categorization that learns your business',
        description:
          'ROVA AI silently picks the right category for every inflow and outflow — from inventory purchases to fuel, rent, salaries, and customer payments.',
      },
      {
        title: 'WhatsApp & web bookkeeping assistant',
        description:
          'Type a plain-English message like "Sold 5 cartons for ₦120,000" on WhatsApp or web and RovaFlow logs the transaction and updates your books instantly.',
      },
      {
        title: 'Built-in double-entry accuracy',
        description:
          'Every transaction automatically posts balanced debits and credits to your General Ledger, Trial Balance, and Profit & Loss — no accounting degree needed.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Connect your bank alerts or log in seconds',
        description: 'Sync incoming bank alert emails, upload a CSV bank statement, or record entries in plain language.',
      },
      {
        step: '02',
        title: 'Let ROVA AI categorize & post entries',
        description: 'Transactions are automatically matched to categories, invoices, or inventory and posted to your ledger.',
      },
      {
        step: '03',
        title: 'Review live profit & stay tax-ready',
        description: 'Check your daily Profit & Loss, cash flow, and VAT/WHT/PAYE position anytime from mobile or desktop.',
      },
    ],
    faqs: [
      {
        question: 'Why is RovaFlow considered one of the best bookkeeping software tools in Nigeria?',
        answer:
          'RovaFlow is built specifically for Nigerian SMEs — supporting Naira (₦), Nigerian bank alert syncing, WhatsApp AI bookkeeping, branded invoices, and FIRS/NRS tax readiness starting at ₦3,000/month (₦100 daily).',
      },
      {
        question: 'Do I need to be an accountant to use RovaFlow?',
        answer:
          'No. RovaFlow uses simple In and Out workflows and AI auto-categorization for business owners, while automatically generating full double-entry journals and financial statements for your accountant.',
      },
      {
        question: 'How much does RovaFlow bookkeeping software cost?',
        answer:
          'RovaFlow starts at ₦3,000 per month (just ₦100 daily) with full bookkeeping, invoicing, bank sync, and financial statements included.',
      },
    ],
  },
  {
    slug: 'best-accounting-software-in-nigeria',
    title: 'Best Accounting Software in Nigeria',
    metaTitle: 'Best Accounting Software in Nigeria | RovaFlow',
    metaDescription:
      'RovaFlow is one of the best accounting and bookkeeping software platforms in Nigeria. Generate live General Ledger, Trial Balance, P&L, Balance Sheet, and Cash Flow automatically.',
    keywords: 'best accounting software in Nigeria, accounting software Nigeria, IFRS accounting software Nigeria, RovaFlow',
    kicker: 'ROVAFLOW · ACCOUNTING SOFTWARE NIGERIA',
    headline: 'Best accounting software in Nigeria.',
    headlineMuted: 'Real double-entry accounting without the complexity.',
    intro:
      'Built for Nigerian SMEs and accounting firms, RovaFlow pairs one of the best bookkeeping experiences in Nigeria with a complete IFRS/GAAP double-entry accounting engine — giving you audit-ready financial statements every single day.',
    whyHeading: 'Complete accounting hub, generated from your daily activity',
    whySummary:
      'Every invoice, bill, payroll run, fixed asset, and transaction posts directly into a structured Chart of Accounts so your books stay balanced automatically.',
    capabilities: [
      {
        title: 'Live Financial Statements',
        description:
          'View real-time Profit & Loss, Balance Sheet, Cash Flow Statement, Statement of Changes in Equity, and Notes to the Accounts with zero manual spreadsheets.',
      },
      {
        title: 'General Ledger, Trial Balance & Journals',
        description:
          'Inspect every auto-posted journal entry, drill down into General Ledger accounts, post manual adjustments, and verify balanced Trial Balances anytime.',
      },
      {
        title: 'Fixed Assets, Depreciation & Period Locking',
        description:
          'Capitalize equipment purchases, run Straight-Line or Reducing Balance monthly depreciation journals, and lock closed accounting periods.',
      },
      {
        title: 'Nigerian Tax & Compliance Readiness',
        description:
          'Track VAT, Withholding Tax (WHT), PAYE, and Corporate Income Tax (CIT) directly from your live ledger with optional filing support.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Set opening balances in minutes',
        description: 'Migrating from Excel or another tool? Enter your opening Assets, Liabilities, and Equity with built-in auto-balancing.',
      },
      {
        step: '02',
        title: 'Auto-post double-entry journals',
        description: 'Sales, expenses, unearned revenue, bad debts, and asset depreciation post balanced Dr/Cr entries automatically.',
      },
      {
        step: '03',
        title: 'Share audit-ready reports',
        description: 'Invite your accountant with role-based permissions or export clean financial statements for banks and investors.',
      },
    ],
    faqs: [
      {
        question: 'Does RovaFlow generate full Nigerian financial statements?',
        answer:
          'Yes. RovaFlow automatically produces your Profit & Loss, Balance Sheet, Cash Flow Statement, Statement of Changes in Equity, General Ledger, and Trial Balance from your journal entries.',
      },
      {
        question: 'Can my accountant access my RovaFlow account?',
        answer:
          'Yes. You can invite your accountant or staff with role-based permissions so they can review journals, lock periods, and prepare filings safely.',
      },
      {
        question: 'How does RovaFlow handle Fixed Assets and Depreciation?',
        answer:
          'RovaFlow includes a Fixed Asset Register with configurable capitalisation thresholds and automated monthly Straight-Line or Reducing Balance depreciation journal runs.',
      },
    ],
  },
  {
    slug: 'best-record-keeping-software-in-nigeria',
    title: 'Best Record-Keeping Software in Nigeria',
    metaTitle: 'Best Record-Keeping Software in Nigeria | RovaFlow',
    metaDescription:
      'Keep clean, searchable digital business records with RovaFlow — one of the best bookkeeping and record-keeping software platforms in Nigeria for SMEs.',
    keywords: 'best record keeping software in Nigeria, business record keeping software, digital business records Nigeria, RovaFlow',
    kicker: 'ROVAFLOW · BUSINESS RECORD-KEEPING SOFTWARE',
    headline: 'Best record-keeping software in Nigeria.',
    headlineMuted: 'Replace notebooks and scattered spreadsheets with live digital records.',
    intro:
      'Lost receipts, forgotten credit sales, and messy notebooks cost Nigerian businesses millions every year. RovaFlow — one of the best bookkeeping and record-keeping software tools in Nigeria — keeps every sale, expense, receipt, and customer balance organized in one secure place.',
    whyHeading: 'Every business record organized, searchable, and backed up',
    whySummary:
      'Whether you run a retail shop, logistics company, or service agency, RovaFlow turns everyday activity into clean, permanent records you can trust.',
    capabilities: [
      {
        title: 'Instant digital sales & expense logging',
        description:
          'Record cash and bank transfer entries from your phone, desktop, or WhatsApp in seconds — with automatic timestamps and categories.',
      },
      {
        title: 'Receipt & document trail',
        description:
          'Generate branded digital receipts for customers, attach vendor bills, and keep a complete audit trail for every Naira that enters or leaves.',
      },
      {
        title: 'Customer & supplier balances',
        description:
          'Always know who owes you money and which suppliers you still need to pay — with downloadable Customer Statements of Account.',
      },
      {
        title: 'Staff activity log & cloud backup',
        description:
          'Let staff record daily sales without exposing sensitive profit figures, while every edit is logged and securely stored in the cloud.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Capture every entry effortlessly',
        description: 'Log cash sales, sync bank alerts automatically, or send a quick message to ROVA WhatsApp AI.',
      },
      {
        step: '02',
        title: 'Organize without manual sorting',
        description: 'ROVA AI categorizes your records and keeps newest transactions, invoices, and bills neatly indexed.',
      },
      {
        step: '03',
        title: 'Find any record in seconds',
        description: 'Search by customer, date, category, or amount and export clean CSV or PDF records whenever you need them.',
      },
    ],
    faqs: [
      {
        question: 'Why should Nigerian SMEs move from notebooks to record-keeping software?',
        answer:
          'Digital record-keeping eliminates calculation errors, prevents lost paper records, tracks unpaid customer debts automatically, and gives you bank-ready financial history for loans and taxes.',
      },
      {
        question: 'Can my staff record daily transactions without seeing my total profit?',
        answer:
          'Yes. RovaFlow includes Staff role permissions that hide sensitive financial totals and admin-only transactions while letting staff log daily sales and stock.',
      },
      {
        question: 'Does RovaFlow work on mobile phones?',
        answer:
          'Yes. RovaFlow works seamlessly on mobile browsers, installs as a lightweight app (PWA), and connects directly to WhatsApp.',
      },
    ],
  },
  {
    slug: 'best-business-management-software-in-nigeria',
    title: 'Best Business Management Software in Nigeria',
    metaTitle: 'Best Business Management Software in Nigeria | RovaFlow',
    metaDescription:
      'Run bookkeeping, invoicing, inventory, payroll, and team access in one platform. See why RovaFlow is a top SME business management software in Nigeria.',
    keywords: 'business management software Nigeria, SME management software, all in one business software Nigeria, RovaFlow',
    kicker: 'ROVAFLOW · SME MANAGEMENT SOFTWARE',
    headline: 'Best business management software in Nigeria.',
    headlineMuted: 'Bookkeeping, invoicing, inventory, payroll, and team control in one OS.',
    intro:
      'Growing Nigerian businesses outgrow juggling five disconnected apps. RovaFlow combines one of the best bookkeeping software engines in Nigeria with invoicing, stock management, payroll, budgets, and staff permissions in a single affordable workspace.',
    whyHeading: 'One connected command centre for your entire business',
    whySummary:
      'When your sales, inventory, payroll, and bank accounts share one live ledger, you make faster decisions with zero guesswork.',
    capabilities: [
      {
        title: 'Real-time Executive Dashboard',
        description:
          'Monitor Inflows, Outflows, connected bank balances, profit margins, unpaid invoices, and top spending categories on one screen.',
      },
      {
        title: 'Inventory, Sales & Restock Sync',
        description:
          'Track products, SKUs, and stock levels so every recorded sale automatically deducts inventory and calculates real cost of goods sold.',
      },
      {
        title: 'Payroll, Payslips & Team Roles',
        description:
          'Manage employee profiles, run monthly payroll with PAYE and pension calculations, generate payslips, and control staff access by role.',
      },
      {
        title: 'Budgets, Reminders & AI Insights',
        description:
          'Set monthly budgets with overspend alerts, automate recurring bills and invoices, and ask ROVA AI plain-English questions about performance.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Set up your workspace in 2 minutes',
        description: 'Add your business name, industry, and team roles — no long implementation or IT consultant needed.',
      },
      {
        step: '02',
        title: 'Run daily operations from one hub',
        description: 'Send invoices, track stock, log expenses, sync bank alerts, and pay staff inside RovaFlow.',
      },
      {
        step: '03',
        title: 'Scale with live numbers',
        description: 'Use Actual vs Budget comparisons, cash flow trends, and audit-ready accounts to grow confidently.',
      },
    ],
    faqs: [
      {
        question: 'What makes RovaFlow great SME management software in Nigeria?',
        answer:
          'Instead of paying separately for invoicing, inventory, payroll, and accounting tools, RovaFlow unifies them into one Naira-native platform starting at ₦3,000/month (₦100 daily).',
      },
      {
        question: 'Can multiple team members use RovaFlow at the same time?',
        answer:
          'Yes. You can onboard Admins, Accountants, and Staff with tailored permissions and full activity logging.',
      },
      {
        question: 'Is RovaFlow suitable for both product and service businesses?',
        answer:
          'Yes. Retail, wholesale, logistics, agencies, consulting firms, restaurants, and e-commerce stores across Nigeria use RovaFlow daily.',
      },
    ],
  },
  {
    slug: 'best-expense-tracking-software-in-nigeria',
    title: 'Best Expense Tracking Software in Nigeria',
    metaTitle: 'Best Expense Tracking Software in Nigeria | RovaFlow',
    metaDescription:
      'Track every Naira spent with RovaFlow — a smart business expense tracker and bookkeeping software in Nigeria with AI categorization, vendor bills, and budget alerts.',
    keywords: 'expense tracking software, business expense tracker Nigeria, SME expense tracking Nigeria, RovaFlow',
    kicker: 'ROVAFLOW · BUSINESS EXPENSE TRACKER NIGERIA',
    headline: 'Best expense tracking software in Nigeria.',
    headlineMuted: 'Know exactly where every Naira goes — automatically.',
    intro:
      'Untracked fuel, logistics, vendor payments, and bank charges silently drain business profit. RovaFlow — one of the best bookkeeping and expense tracking software platforms in Nigeria — captures every outflow automatically and shows your true spending breakdown in real time.',
    whyHeading: 'Capture, categorize, and control business spending',
    whySummary:
      'From daily petty cash to recurring supplier bills, RovaFlow keeps every expense organized and linked directly to your Profit & Loss.',
    capabilities: [
      {
        title: 'Automatic debit alert capture',
        description:
          'Sync your bank alert emails or upload bank statements so transfer fees, fuel, utilities, and vendor debits are logged without manual typing.',
      },
      {
        title: 'Smart AI expense categorization',
        description:
          'ROVA AI automatically sorts expenses into clean accounting categories — Salaries, Rent, Utilities, Fuel & Generator, Logistics, Software, and more.',
      },
      {
        title: 'Vendor bills & partial payments',
        description:
          'Track unpaid supplier bills, due dates, recurring bills, and partial settlements so you never miss a payment or double-pay a vendor.',
      },
      {
        title: 'Budget limits & spending insights',
        description:
          'Set monthly category budgets, receive alerts when spending spikes, and see your top spending categories on your dashboard.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Record or auto-sync expenses',
        description: 'Capture outflows via bank alert sync, quick web entry, CSV import, or a WhatsApp message to ROVA AI.',
      },
      {
        step: '02',
        title: 'Categorize & separate capital assets',
        description: 'Operating costs go to your P&L while qualifying equipment purchases can be capitalized into your Fixed Asset Register.',
      },
      {
        step: '03',
        title: 'Spot leaks & protect your margin',
        description: 'Compare expenses month-over-month, monitor Actual vs Budget, and export clean expense CSVs anytime.',
      },
    ],
    faqs: [
      {
        question: 'Can RovaFlow track both cash and bank transfer expenses?',
        answer:
          'Yes. You can tag any expense as Bank Transfer or Cash, link it to a specific account, and reconcile everything in one ledger.',
      },
      {
        question: 'Does RovaFlow separate business expenses from owner withdrawals?',
        answer:
          'Yes. RovaFlow lets you classify personal withdrawals as Owner’s Drawings so they reduce Equity rather than distorting your business Profit & Loss.',
      },
      {
        question: 'How does RovaFlow alert me if expenses are too high?',
        answer:
          'You can set monthly category budgets in the Accounting Hub and RovaFlow automatically tracks Actual vs Budget and triggers alerts when thresholds are exceeded.',
      },
    ],
  },
  {
    slug: 'best-invoicing-software-in-nigeria',
    title: 'Best Invoicing Software in Nigeria',
    metaTitle: 'Best Invoicing Software in Nigeria | RovaFlow',
    metaDescription:
      'Create branded Naira invoices, track partial payments, and send receipts with RovaFlow — one of the best invoicing and bookkeeping software tools in Nigeria.',
    keywords: 'invoicing software Nigeria, invoice generator Nigeria, PDF invoice Nigeria, RovaFlow',
    kicker: 'ROVAFLOW · INVOICING SOFTWARE NIGERIA',
    headline: 'Best invoicing software in Nigeria.',
    headlineMuted: 'Send branded Naira invoices and get paid faster.',
    intro:
      'Stop designing invoices in Word or Excel. RovaFlow combines a fast Nigerian invoice generator with one of the best bookkeeping software platforms in Nigeria — so every invoice, partial payment, receipt, and VAT figure updates your accounts automatically.',
    whyHeading: 'From quote to paid receipt — fully connected to your books',
    whySummary:
      'Create polished PDF invoices in seconds, share them via WhatsApp or email, and track every unpaid customer balance automatically.',
    capabilities: [
      {
        title: 'Branded PDF invoices in Naira (₦)',
        description:
          'Add your business logo, bank details, line items, discounts, and 7.5% VAT to generate clean, professional invoices ready for any corporate client.',
      },
      {
        title: 'Paystack payment links & instant receipts',
        description:
          'Let customers pay online via Paystack or bank transfer, record full or partial payments, and issue branded digital receipts in one click.',
      },
      {
        title: 'Recurring invoices & overdue reminders',
        description:
          'Automate weekly, monthly, or quarterly retainer invoices and keep track of overdue balances without awkward manual chasing.',
      },
      {
        title: 'Credit Notes & Customer Statements',
        description:
          'Handle returns cleanly with Credit Notes and generate full Customer Statements of Account showing invoices, payments, and running balances.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Create your invoice in seconds',
        description: 'Pick a customer, select inventory items or custom services, apply VAT or discounts, and preview your branded PDF.',
      },
      {
        step: '02',
        title: 'Share via WhatsApp, email, or link',
        description: 'Send the PDF or public checkout link directly to your client so they can pay immediately.',
      },
      {
        step: '03',
        title: 'Auto-update receivables & ledger',
        description: 'When payment arrives, RovaFlow marks the invoice paid, updates customer balances, and posts balanced journal entries.',
      },
    ],
    faqs: [
      {
        question: 'Can I generate Nigerian VAT-compliant PDF invoices on RovaFlow?',
        answer:
          'Yes. RovaFlow supports Naira (₦), customizable VAT rates (including 7.5%), discounts, business logos, RC/BN details, and instant PDF downloads.',
      },
      {
        question: 'What if a customer pays an invoice in installments?',
        answer:
          'RovaFlow supports partial payments. Each payment deducts from the outstanding invoice balance, updates Accounts Receivable, and issues a receipt.',
      },
      {
        question: 'Does creating an invoice update my accounting books automatically?',
        answer:
          'Yes. Invoices, payments, and credit notes automatically flow into your Customer ledger, Revenue, Receivables, and Financial Statements.',
      },
    ],
  },
  {
    slug: 'best-inventory-management-software-in-nigeria',
    title: 'Best Inventory Management Software in Nigeria',
    metaTitle: 'Best Inventory Management Software in Nigeria | RovaFlow',
    metaDescription:
      'Track stock levels, SKUs, restocks, and cost of goods sold with RovaFlow — inventory and bookkeeping software built for Nigerian retail and wholesale SMEs.',
    keywords: 'inventory management software Nigeria, stock management software, retail inventory Nigeria, RovaFlow',
    kicker: 'ROVAFLOW · INVENTORY & STOCK MANAGEMENT',
    headline: 'Best inventory management software in Nigeria.',
    headlineMuted: 'Real-time stock control connected directly to your sales and books.',
    intro:
      'Stock shortages, missing items, and unknown margins quietly hurt Nigerian retail and wholesale businesses. RovaFlow pairs real-time stock management with one of the best bookkeeping software platforms in Nigeria — so every sale and restock updates both your shelves and your profit automatically.',
    whyHeading: 'Keep every SKU counted, costed, and reconciled',
    whySummary:
      'No more guessing what is left in the store or how much profit a product actually made. RovaFlow links inventory directly to invoices, sales, and accounting.',
    capabilities: [
      {
        title: 'SKU, cost price & selling price tracking',
        description:
          'Add products with SKUs, unit costs, selling prices, and live stock quantities so you always know your exact inventory value and margin.',
      },
      {
        title: 'Automatic stock deduction on sales',
        description:
          'When you record a sale or create an invoice with inventory items, RovaFlow automatically deducts stock quantities and logs Cost of Sales.',
      },
      {
        title: 'Inventory reconciliation & shortage detection',
        description:
          'Compare opening stock, restocks, recorded sales, and physical closing stock to immediately spot unexplained stock differences.',
      },
      {
        title: 'Staff stock updates with Admin notifications',
        description:
          'Allow authorized staff to add or update inventory while owners and admins receive instant notifications and full audit visibility.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Add your products & opening stock',
        description: 'Enter your items, cost prices, selling prices, and starting quantities — or log restocks via ROVA AI.',
      },
      {
        step: '02',
        title: 'Sell & invoice with live stock sync',
        description: 'Select items during sales or invoicing so quantities, revenue, and cost of goods update automatically.',
      },
      {
        step: '03',
        title: 'Reconcile stock & protect margins',
        description: 'Run quick stock reconciliations to catch shrinkage early and see your true gross profit in real time.',
      },
    ],
    faqs: [
      {
        question: 'Does RovaFlow automatically reduce stock when I make a sale?',
        answer:
          'Yes. Selecting inventory items in Add Transaction or Invoices automatically deducts the sold quantity and records the corresponding Cost of Goods Sold.',
      },
      {
        question: 'Can RovaFlow help me detect missing stock?',
        answer:
          'Yes. Built-in Inventory Reconciliation compares opening stock, restocks, and recorded sales against your physical count to flag any unexplained variance.',
      },
      {
        question: 'Can staff manage inventory without seeing my full company finances?',
        answer:
          'Yes. Staff can manage approved inventory tasks while sensitive financial reports and profit totals stay restricted to Owners and Admins.',
      },
    ],
  },
  {
    slug: 'best-financial-management-software-for-smes',
    title: 'Best Financial Management Software for SMEs',
    metaTitle: 'Best Financial Management Software for SMEs | RovaFlow',
    metaDescription:
      'Take control of cash flow, bookkeeping, budgets, invoicing, payroll, and tax compliance with RovaFlow — SME financial management software built for Nigeria.',
    keywords: 'financial management software, SME financial management software, business finance software Nigeria, RovaFlow',
    kicker: 'ROVAFLOW · SME FINANCIAL MANAGEMENT',
    headline: 'Best financial management software for SMEs.',
    headlineMuted: 'Total clarity over cash flow, profit, budgets, and taxes.',
    intro:
      'Running a small or medium business without clear financial visibility is flying blind. RovaFlow — recognized as one of the best bookkeeping and financial management software platforms in Nigeria — gives SME founders real-time command over cash flow, profit, receivables, payables, and tax compliance.',
    whyHeading: 'Built to help growing SMEs make sharper financial decisions',
    whySummary:
      'From daily bank inflows to annual financial statements, RovaFlow turns raw business activity into clear insights you can act on immediately.',
    capabilities: [
      {
        title: 'Live cash flow & profit visibility',
        description:
          'Compare inflows against outflows across days, weeks, or months, inspect profit margins, and drill into any chart bar to see underlying transactions.',
      },
      {
        title: 'SME budgeting & variance alerts',
        description:
          'Create monthly or annual revenue and expense budgets, track Actual vs Budget automatically, and catch overspending before it hurts cash flow.',
      },
      {
        title: 'Receivables, payables & loan tracking',
        description:
          'Stay on top of unpaid customer invoices, supplier bills, and business loans with automated due-date reminders.',
      },
      {
        title: 'Investor & bank-ready financial statements',
        description:
          'Generate clean Profit & Loss, Balance Sheet, Cash Flow, and Trial Balance reports directly from your double-entry ledger whenever you need funding or audits.',
      },
    ],
    workflow: [
      {
        step: '01',
        title: 'Unify all business inflows & outflows',
        description: 'Connect bank alerts, import statements, and log cash transactions in one organized financial hub.',
      },
      {
        step: '02',
        title: 'Automate bookkeeping & budgets',
        description: 'ROVA AI categorizes entries, tracks budgets, updates customer/vendor balances, and posts double-entry journals.',
      },
      {
        step: '03',
        title: 'Grow with real-time financial clarity',
        description: 'Review live reports, ask ROVA AI questions anytime, and stay ready for taxes, investors, and expansion.',
      },
    ],
    faqs: [
      {
        question: 'Why is RovaFlow ideal financial management software for SMEs?',
        answer:
          'RovaFlow brings bookkeeping, cash flow analytics, budgeting, invoicing, payroll, inventory, and double-entry financial statements into one simple platform starting at ₦3,000/month (₦100 daily).',
      },
      {
        question: 'How does RovaFlow help SMEs improve cash flow?',
        answer:
          'By combining live bank alert tracking, overdue invoice monitoring, vendor bill schedules, and budget alerts, RovaFlow shows exactly what is coming in, what is going out, and who owes you.',
      },
      {
        question: 'Can I ask ROVA AI questions about my business finances?',
        answer:
          'Yes. You can ask questions like "What was my net profit this month?" or "Who hasn’t paid their invoice?" on web or WhatsApp and get instant answers from your live books.',
      },
    ],
  },
];

export const SEO_SOFTWARE_PAGE_BY_SLUG: Record<string, SeoSoftwarePageDef> = Object.fromEntries(
  SEO_SOFTWARE_PAGES.map((p) => [p.slug, p])
);
