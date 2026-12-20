import type { BlogArticleDef } from './blogTypes';

export const BLOG_TAX_POPULAR_QUESTIONS_ARTICLES: BlogArticleDef[] = [
  {
    slug: 'how-do-i-calculate-vat-in-nigeria-inclusive-vs-exclusive',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'How do I calculate 7.5% VAT in Nigeria (inclusive vs. exclusive)?',
    title: 'How to Calculate 7.5% VAT in Nigeria (VAT-Inclusive vs. VAT-Exclusive Formula)',
    metaTitle: 'How to Calculate 7.5% VAT in Nigeria (Inclusive vs Exclusive) | RovaFlow',
    metaDescription:
      'Learn the exact formulas to add 7.5% VAT to an invoice (VAT-exclusive) or extract 7.5% VAT from a final price (VAT-inclusive) in Nigeria with worked Naira examples.',
    keywords: 'how to calculate VAT Nigeria, 7.5% VAT formula Nigeria, VAT inclusive vs VAT exclusive, add VAT to price Nigeria, RovaFlow',
    lastUpdated: 'December 20, 2026',
    readTime: '5 min read',
    directAnswer:
      'To add 7.5% VAT to a net price (VAT-exclusive), multiply by 0.075 to get the VAT and by 1.075 to get the total. To extract 7.5% VAT already inside a final price (VAT-inclusive), divide the total by 1.075 to get the net price, then subtract it from the total—never simply multiply a VAT-inclusive price by 7.5%.',
    conceptHeading: 'VAT-Exclusive vs. VAT-Inclusive pricing explained',
    conceptParagraphs: [
      'When quoting B2B corporate clients, Nigerian businesses usually quote VAT-exclusive prices ("₦100,000 + 7.5% VAT = ₦107,500"). When selling retail items to everyday consumers, prices on the shelf are typically VAT-inclusive ("₦10,750 total, VAT included").',
      'Mixing up the two formulas is one of the most common invoicing errors: multiplying a VAT-inclusive price of ₦107,500 by 7.5% gives ₦8,062.50 instead of the true ₦7,500 VAT—causing you to overpay NRS.',
    ],
    stepsHeading: 'How to calculate 7.5% VAT correctly every time',
    steps: [
      {
        title: 'Adding VAT (VAT-Exclusive → Total)',
        detail: 'VAT Amount = Net Price × 0.075. Total Invoice = Net Price × 1.075.',
      },
      {
        title: 'Extracting VAT (VAT-Inclusive → Net & VAT)',
        detail: 'Net Price = Gross Price ÷ 1.075. VAT Amount = Gross Price − Net Price (or Gross Price × 7.5 ÷ 107.5).',
      },
      {
        title: 'Check whether the item is VAT-exempt or zero-rated',
        detail: 'Under NTA 2025, basic food items, medical/pharmaceutical products, educational materials, and qualifying exports are VAT-exempt or zero-rated—do not charge 7.5% on exempt goods.',
      },
      {
        title: 'Subtract Input VAT before remitting',
        detail: 'Monthly VAT payable to NRS = Output VAT collected on sales minus qualifying Input VAT paid on business purchases.',
      },
    ],
    exampleHeading: 'Worked 7.5% VAT calculation examples in Naira',
    exampleIntro:
      'Compare adding VAT vs. extracting VAT on a ₦200,000 sale:',
    exampleRows: [
      { item: 'VAT-Exclusive Quote: ₦200,000 + 7.5% VAT', amount: 'VAT ₦15,000 | Total ₦215,000', note: '₦200,000 × 0.075 = ₦15,000' },
      { item: 'VAT-Inclusive Price: ₦215,000 (VAT Included)', amount: 'Net ₦200,000 | VAT ₦15,000', note: '₦215,000 ÷ 1.075 = ₦200,000' },
      { item: 'Monthly Output VAT − Input VAT (₦6,000)', amount: 'Net VAT to Remit: ₦9,000', note: 'Due on tssp.nrs.gov.ng by 21st' },
    ],
    exampleTakeaway:
      'Always divide by 1.075 when backing VAT out of a VAT-inclusive price so you never remit more VAT than you actually collected.',
    mistakesHeading: 'Common VAT calculation mistakes in Nigeria',
    mistakes: [
      'Multiplying a VAT-inclusive retail price by 7.5% instead of dividing by 1.075.',
      'Charging 7.5% VAT when you are below the statutory small-business VAT threshold or selling VAT-exempt basic food items.',
      'Treating VAT collected from customers as business profit instead of setting it aside for the 21st of next month.',
    ],
    rovaHeading: 'Automatic 7.5% VAT calculation on invoices and returns in RovaFlow',
    rovaParagraphs: [
      'RovaFlow computes 7.5% VAT automatically on every invoice, separates Output VAT from revenue, lets you log Input VAT on bills, and prepares your monthly NRS VAT schedule with one click.',
    ],
    faqs: [
      {
        question: 'What is the current VAT rate in Nigeria in 2026?',
        answer: 'Nigeria’s standard Value Added Tax (VAT) rate is 7.5% on taxable goods and services, with basic food, medical, and educational essentials exempt.',
      },
      {
        question: 'When is monthly VAT due in Nigeria?',
        answer: 'Monthly VAT returns and payments are due on or before the 21st day of the following month on the NRS Self-Service Portal.',
      },
      {
        question: 'Do small businesses under ₦100M turnover have to charge VAT?',
        answer: 'Qualifying small businesses below the statutory threshold under NTA 2025 are exempt from charging and filing monthly VAT, though once registered or above threshold you must file every month.',
      },
    ],
  },
  {
    slug: 'can-firs-nrs-freeze-my-bank-account-in-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'Can FIRS / NRS or State IRS freeze my bank account in Nigeria?',
    title: 'Can FIRS / NRS or State IRS Freeze My Bank Account in Nigeria? (Your Rights & How to Prevent It)',
    metaTitle: 'Can FIRS / NRS Freeze Your Bank Account in Nigeria? | RovaFlow',
    metaDescription:
      'Learn when Nigerian tax authorities (NRS/FIRS or State IRS) can legally issue a bank substitution/lien order, your legal rights, and how to unfreeze or prevent a freeze.',
    keywords: 'can FIRS freeze bank account Nigeria, NRS bank lien Nigeria, power of substitution tax Nigeria, tax debt bank freeze, RovaFlow',
    lastUpdated: 'December 20, 2026',
    readTime: '6 min read',
    directAnswer:
      'Yes—under Nigerian tax law ("Power of Substitution"), NRS or a State IRS can appoint your bank as a collecting agent to freeze or debit unpaid tax ONLY AFTER a valid assessment has been served, became final and conclusive (no objection filed within 30 days), and formal demand notices were ignored. They cannot legally freeze your account randomly without prior notice.',
    conceptHeading: 'How Power of Substitution works under Nigerian tax law',
    conceptParagraphs: [
      'Many Nigerian business owners panic when they hear rumors that tax authorities can suddenly sweep money out of any bank account. In law, Power of Substitution is a last-resort enforcement tool used against taxpayers who ignore multiple statutory notices and refuse to file or pay an established, undisputed tax debt.',
      'Before a bank lien can lawfully happen, the tax authority must have assessed the taxpayer, served a formal notice of assessment, allowed the statutory 30-day objection window to lapse (or resolved any appeal), and issued a demand notice.',
    ],
    stepsHeading: 'How to protect your business bank account from tax liens',
    steps: [
      {
        title: 'File your statutory returns on time (even nil returns)',
        detail: 'Most enforcement actions start because a business went completely silent for years and triggered an automated Best-of-Judgment assessment.',
      },
      {
        title: 'Never ignore an email or letter from NRS or State IRS',
        detail: 'Always respond in writing within 30 days if you receive an assessment you disagree with—an active objection pauses enforcement.',
      },
      {
        title: 'Keep clean financial statements and bank reconciliations',
        detail: 'If an audit happens, presenting reconciled Profit & Loss and Balance Sheet records resolves disputes quickly and fairly.',
      },
      {
        title: 'If a lien happens, engage immediately for reconciliation',
        detail: 'Contact the issuing tax office with your TIN, filed returns, and bank statements to reconcile the true liability or agree on an instalment plan so they issue a lift-of-lien letter to your bank.',
      },
    ],
    exampleHeading: 'Timeline before a tax bank freeze can happen',
    exampleIntro:
      'Here are the stages where you can easily stop enforcement long before a bank lien:',
    exampleRows: [
      { item: 'Stage 1: Missed Filing Deadline', amount: 'Low Risk', note: 'File late return + penalty immediately to close gap' },
      { item: 'Stage 2: Estimated Assessment Issued', amount: '30-Day Window', note: 'Submit written objection + actual financial statements' },
      { item: 'Stage 3: Final Demand Notice Ignored', amount: 'High Risk', note: 'Tax office may initiate Power of Substitution' },
      { item: 'Stage 4: Reconciliation & Lift Letter', amount: 'Account Unfrozen', note: 'Bank lifts restriction once NRS/IRS sends clearance' },
    ],
    exampleTakeaway:
      'Consistent filing and responding within 30 days virtually eliminates any risk of a surprise bank account restriction.',
    mistakesHeading: 'Mistakes that trigger aggressive tax enforcement',
    mistakes: [
      'Ignoring official tax notices hoping they will disappear.',
      'Operating for 3–5 years with active bank inflows and zero filed returns.',
      'Keeping personal and business funds tangled in one account with no bookkeeping proof.',
    ],
    rovaHeading: 'Stay ahead of every deadline with RovaFlow',
    rovaParagraphs: [
      'RovaFlow tracks all your statutory filing deadlines (CIT, PIT, VAT, WHT, PAYE, CAC) with live reminders and maintains clean, audit-ready financial statements so your business never falls behind or triggers estimated enforcement.',
    ],
    faqs: [
      {
        question: 'Can NRS freeze my personal account for my Limited Company’s tax debt?',
        answer: 'A Limited Liability Company is a separate legal entity, so corporate tax enforcement targets the company’s bank accounts unless personal director liability or fraud is proven.',
      },
      {
        question: 'How fast is a bank account unfrozen once tax is settled or reconciled?',
        answer: 'Once you reconcile or pay and obtain an official lift-of-lien / clearance letter from NRS or the State IRS, banks typically remove the restriction within 24–72 business hours.',
      },
      {
        question: 'Will filing a ₦0 nil return protect me from estimated assessments?',
        answer: 'Yes. Filing accurate nil returns on time proves active compliance and prevents the tax authority from guessing your income.',
      },
    ],
  },
  {
    slug: 'what-is-tax-audit-in-nigeria-how-to-prepare-and-survive',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'What happens during a tax audit in Nigeria, and how do I prepare?',
    title: 'Tax Audit in Nigeria: What Happens & How Small Businesses Prepare Safely',
    metaTitle: 'Tax Audit in Nigeria: How to Prepare & Survive Safely | RovaFlow',
    metaDescription:
      'Received a tax audit or desk review notice from NRS or LIRS? Learn what documents auditors request, how long an audit covers, and how clean bookkeeping protects you.',
    keywords: 'tax audit Nigeria, NRS tax audit, LIRS tax audit, desk review Nigeria, how to prepare for tax audit, RovaFlow',
    lastUpdated: 'December 20, 2026',
    readTime: '6 min read',
    directAnswer:
      'A tax audit in Nigeria is an official review by NRS (federal taxes) or your State IRS (PIT/PAYE) to verify that the returns you filed match your actual bank statements, invoices, payroll, and financial statements—typically covering up to the last 6 years. Businesses with organized digital bookkeeping and receipts pass audits smoothly with minimal or zero additional liability.',
    conceptHeading: 'Desk review vs. Field tax audit in Nigeria',
    conceptParagraphs: [
      'A Desk Review is lighter: the tax office reviews the returns you already submitted and sends written questions asking for specific schedules (like VAT invoices or PAYE receipts). A Field Audit involves tax auditors examining your full accounting records—bank statements, General Ledger, payroll registers, vendor invoices, and asset schedules—for 1 to 6 prior years.',
      'Being selected for a tax audit does NOT mean you committed a crime; audits are often triggered randomly, by industry sweeps, or by mismatches between your bank inflows and declared revenue.',
    ],
    stepsHeading: 'How to prepare for a Nigerian tax audit step by step',
    steps: [
      {
        title: 'Read the audit notice carefully and confirm the exact scope',
        detail: 'Check which tax years and which tax types (e.g., PAYE/WHT by State IRS vs. CIT/VAT by NRS) are listed—auditors can only examine taxes under their jurisdiction.',
      },
      {
        title: 'Assemble your core audit pack',
        detail: 'Prepare Financial Statements (P&L, Balance Sheet, Trial Balance), full bank statements for all business accounts, sales invoices, expense vouchers, payroll schedules, and prior Remita tax receipts.',
      },
      {
        title: 'Reconcile bank inflows against declared sales before the meeting',
        detail: 'Clearly identify non-revenue inflows (owner capital injections, loans, refunds, inter-account transfers) so auditors do not mistakenly tax them as hidden sales.',
      },
      {
        title: 'Respond professionally and document every submission',
        detail: 'Keep a signed transmittal list of every document provided and review the draft audit report carefully before agreeing to any additional assessment.',
      },
      {
        title: 'Exercise your 30-day objection right if figures are wrong',
        detail: 'If an audit report overstates your tax, submit a formal written objection with evidence within 30 days.',
      },
    ],
    exampleHeading: 'Top items Nigerian tax auditors check first',
    exampleIntro:
      'Prepare these five reconciliations before any NRS or State IRS review:',
    exampleRows: [
      { item: 'Bank Inflows vs. Declared Turnover', amount: 'Reconciliation Required', note: 'Explain loans, transfers & refunds clearly' },
      { item: 'Staff Salaries vs. Remitted PAYE & Form H1', amount: 'Payroll Check', note: 'Verify every employee’s monthly deduction' },
      { item: 'Vendor Payments vs. WHT Deducted', amount: 'WHT Schedule', note: 'Check rent, consultancy & contract payments' },
      { item: 'Expense Claims vs. Receipts/Invoices', amount: 'Allowable Proof', note: 'Remove any personal spending' },
    ],
    exampleTakeaway:
      'Nine out of ten painful audit bills happen because businesses could not explain non-revenue bank inflows or produce receipts for real expenses.',
    mistakesHeading: 'Audit mistakes that cost businesses millions',
    mistakes: [
      'Handing over raw bank statements without reconciling inter-bank transfers and loans first.',
      'Failing to separate personal spending from company accounts.',
      'Missing the 30-day deadline to object to an erroneous audit assessment.',
    ],
    rovaHeading: 'Stay permanently audit-ready with RovaFlow',
    rovaParagraphs: [
      'RovaFlow stores your complete General Ledger, Trial Balance, Profit & Loss, Balance Sheet, invoices, receipts, and payroll history in one searchable cloud workspace—so generating a clean audit pack takes minutes instead of weeks.',
    ],
    faqs: [
      {
        question: 'How many years back can NRS or LIRS audit my business?',
        answer: 'Generally up to 6 prior assessment years—unless fraud or willful default is proven, in which case there is no time limit.',
      },
      {
        question: 'Can State IRS audit my Company Income Tax or VAT?',
        answer: 'No. State IRS only has jurisdiction over Personal Income Tax, PAYE, state WHT (for individuals/unincorporated entities), and state levies. CIT and VAT belong exclusively to NRS.',
      },
      {
        question: 'Do I have to pay an audit assessment immediately if I disagree?',
        answer: 'No. File a formal written notice of objection with supporting records within 30 days of receiving the assessment.',
      },
    ],
  },
  {
    slug: 'how-do-i-register-my-business-for-tax-in-nigeria-step-by-step',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'How do I register my business for tax in Nigeria?',
    title: 'How to Register Your Business for Tax in Nigeria (2026 Step-by-Step Guide)',
    metaTitle: 'How to Register Your Business for Tax in Nigeria (2026) | RovaFlow',
    metaDescription:
      'Step-by-step guide to registering your new Business Name or Limited Company for tax in Nigeria—TIN verification, NRS portal activation, and State IRS Payer ID setup.',
    keywords: 'register business for tax Nigeria, tax registration Nigeria, NRS registration, LIRS registration, new company tax registration, RovaFlow',
    lastUpdated: 'December 20, 2026',
    readTime: '6 min read',
    directAnswer:
      'To register your business for tax in Nigeria after CAC incorporation: (1) confirm your auto-generated TIN via the JTB/CAC portal (or apply if not yet issued), (2) activate your federal tax profile on the NRS Self-Service Portal (tssp.nrs.gov.ng) if you are a Limited Company or VAT-applicable, and (3) register for a State IRS Payer ID (such as LIRS eTax) for Personal Income Tax and staff PAYE.',
    conceptHeading: 'CAC registration vs. Tax registration: Why you need both',
    conceptParagraphs: [
      'Incorporating a Business Name or Limited Company with the Corporate Affairs Commission (CAC) creates your legal entity—and modern CAC certificates now automatically print a Tax Identification Number (TIN) on incorporation.',
      'However, having a TIN printed on your CAC certificate is only step one. You still need to activate your online filing profile with NRS (for Limited Companies) and/or your State IRS (for Business Names and any business with employees) so you can file returns and obtain a Tax Clearance Certificate.',
    ],
    stepsHeading: 'How to complete business tax registration in 4 steps',
    steps: [
      {
        title: 'Verify your TIN on the JTB / NRS portal',
        detail: 'Check your CAC Certificate of Incorporation for your TIN, or verify it online using your RC/BN number or NIN.',
      },
      {
        title: 'Activate your Federal NRS profile (Limited Companies)',
        detail: 'Visit tssp.nrs.gov.ng (or your assigned NRS Micro/Small Tax Office) with your CAC certificate, MEMART, status report, and director ID to activate online CIT, VAT, and WHT filing.',
      },
      {
        title: 'Register with your State IRS (Business Names & Employers)',
        detail: 'Create your Payer ID on your State IRS portal (e.g., etax.lirs.net in Lagos) for Personal Income Tax (Direct Assessment) and monthly staff PAYE.',
      },
      {
        title: 'Add your TIN to your invoices and bookkeeping app',
        detail: 'Display your TIN on business invoices so corporate clients can remit WHT credit notes under your exact tax profile.',
      },
    ],
    exampleHeading: 'Where each Nigerian business type registers for tax',
    exampleIntro:
      'Follow this quick routing table right after CAC registration:',
    exampleRows: [
      { item: 'Solo Business Name (No Staff)', amount: 'State IRS Only', note: 'Register for personal Payer ID / PIT' },
      { item: 'Business Name (With Staff)', amount: 'State IRS (PIT + PAYE)', note: 'Register Employer ID for monthly PAYE' },
      { item: 'Limited Liability Company (Ltd)', amount: 'NRS + State IRS (if staff)', note: 'NRS for CIT/VAT/WHT + State IRS for PAYE' },
      { item: 'Incorporated Trustee / NGO', amount: 'NRS (Zero-Rated/Exempt)', note: 'Still requires TIN & annual nil/compliance returns' },
    ],
    exampleTakeaway:
      'Registering within your first 6 months of incorporation avoids late-registration penalties and keeps your business ready for corporate contracts and bank loans.',
    mistakesHeading: 'Common new-business tax registration mistakes',
    mistakes: [
      'Assuming CAC incorporation automatically activates your NRS or LIRS online filing login.',
      'Registering a Limited Company with State IRS for company profit tax instead of NRS.',
      'Waiting until a corporate client demands a Tax Clearance Certificate before registering for tax.',
    ],
    rovaHeading: 'Set up your tax compliance profile inside RovaFlow',
    rovaParagraphs: [
      'Enter your TIN, registration type (BN, RC, or IT), and state inside RovaFlow once—and RovaFlow automatically tailors your Tax Hub deadlines, guided portal walkthroughs, and invoice templates for your exact structure.',
    ],
    faqs: [
      {
        question: 'How much does it cost to register for tax in Nigeria?',
        answer: 'Tax registration and obtaining a TIN from NRS, JTB, or State IRS is completely free of government charge.',
      },
      {
        question: 'How soon after CAC registration must a company register with NRS?',
        answer: 'Within 6 months of incorporation (or before commencing business operations if VAT-applicable).',
      },
      {
        question: 'Can I register for tax if I haven’t made any sales yet?',
        answer: 'Yes—and registering early lets you file clean nil returns from day one so your TCC clock starts ticking immediately.',
      },
    ],
  },
  {
    slug: 'do-small-businesses-need-audited-accounts-to-file-tax-in-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'Do small businesses need audited accounts to file taxes in Nigeria?',
    title: 'Do Small Businesses Need Audited Accounts to File Taxes in Nigeria? (2026 Rules)',
    metaTitle: 'Do Small Businesses Need Audited Accounts for Tax in Nigeria? | RovaFlow',
    metaDescription:
      'Find out which Nigerian businesses need statutory audited accounts vs. simple financial statements under CAMA 2020 and NTA 2025—and how to prepare clean accounts cheaply.',
    keywords: 'do small businesses need audited accounts Nigeria, CAMA 2020 audit exemption, small company financial statements Nigeria, CIT filing accounts, RovaFlow',
    lastUpdated: 'December 20, 2026',
    readTime: '5 min read',
    directAnswer:
      'Under CAMA 2020, qualifying small companies (and Business Names/sole proprietors) are exempt from mandatory statutory external audits—HOWEVER, Limited Companies must still attach structured financial statements (Profit & Loss and Balance Sheet) when filing annual CIT returns with NRS, and banks or large corporate tenders may still request signed accounts.',
    conceptHeading: 'Financial statements vs. Audited financial statements',
    conceptParagraphs: [
      'Many founders confuse "financial statements" with "audited accounts". Every business needs financial statements—a Profit & Loss Statement (Income Statement) and a Balance Sheet (Statement of Financial Position) showing revenue, expenses, assets, liabilities, and equity.',
      'An "audit" is an extra step where an independent licensed chartered accountant (ICAN/ANAN) examines those financial statements and signs a formal audit opinion. Under CAMA 2020, qualifying small private companies are exempted from hiring an external auditor, saving substantial annual fees—provided their underlying bookkeeping and financial statements are properly prepared.',
    ],
    stepsHeading: 'What your business actually needs at year-end',
    steps: [
      {
        title: 'Business Names & Sole Proprietors',
        detail: 'No statutory audit required—submit a clean Income & Expense Statement (Profit & Loss) and bank summary with your annual State IRS PIT return.',
      },
      {
        title: 'Small Limited Companies (Qualifying under CAMA & NTA 2025)',
        detail: 'Prepare clean annual Financial Statements (Profit & Loss, Balance Sheet, and Notes) to attach to your annual NRS CIT return and CAC Annual Return.',
      },
      {
        title: 'Medium & Large Limited Companies',
        detail: 'Must file full statutory audited financial statements signed by a licensed external auditor with both NRS and CAC.',
      },
      {
        title: 'Keep clean digital books all year regardless of size',
        detail: 'Even if you later need an audit for a bank loan or investor, handing an auditor reconciled digital books cuts audit costs dramatically.',
      },
    ],
    exampleHeading: 'Year-end account requirements by business size in Nigeria',
    exampleIntro:
      'Check what applies to your business structure:',
    exampleRows: [
      { item: 'Freelancer / Business Name (BN)', amount: 'Simple P&L / Income Summary', note: 'No audit needed; file PIT by March 31' },
      { item: 'Small Private Ltd Company', amount: 'Management Financial Statements', note: 'Audit-exempt under CAMA 2020; file CIT & CAC' },
      { item: 'Medium / Large Ltd Company', amount: 'Full Audited Accounts (ICAN/ANAN)', note: 'Mandatory statutory audit sign-off' },
    ],
    exampleTakeaway:
      'Even when you are exempt from paying for an external audit, you still need accurate Profit & Loss and Balance Sheet statements every year.',
    mistakesHeading: 'Common year-end financial statement mistakes',
    mistakes: [
      'Thinking "audit exemption" means you do not need to keep books or file annual CIT returns.',
      'Submitting an unbalanced Balance Sheet (where Assets ≠ Liabilities + Equity) to NRS.',
      'Waiting until June to reconstruct 12 months of missing receipts.',
    ],
    rovaHeading: 'Generate clean, balanced financial statements automatically in RovaFlow',
    rovaParagraphs: [
      'RovaFlow automatically builds your Profit & Loss Statement, Balance Sheet, Cash Flow Statement, Trial Balance, and Financial Notes directly from your daily bookkeeping—ready to attach to filings or hand straight to an accountant.',
    ],
    faqs: [
      {
        question: 'Can a small Limited Company file a 0% CIT return using RovaFlow financial statements?',
        answer: 'Yes. Keeping clean daily records in RovaFlow produces the exact Profit & Loss, Balance Sheet, and Trial Balance figures needed for your annual CIT filing.',
      },
      {
        question: 'What if a bank asks my small company for audited accounts for a loan?',
        answer: 'Banks can still request audited statements as a lending condition—exporting your clean Trial Balance and General Ledger from RovaFlow makes getting an audit sign-off fast and affordable.',
      },
      {
        question: 'Do Business Names need a Balance Sheet for CAC Annual Returns?',
        answer: 'No. Business Names file a simple annual turnover and net financial position summary on post.cac.gov.ng by June 30 each year.',
      },
    ],
  },
  {
    slug: 'what-is-the-difference-between-vat-and-wht-in-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'What is the difference between VAT and Withholding Tax (WHT) in Nigeria?',
    title: 'VAT vs. Withholding Tax (WHT) in Nigeria: Simple Side-by-Side Guide',
    metaTitle: 'VAT vs. Withholding Tax (WHT) in Nigeria Explained Simply | RovaFlow',
    metaDescription:
      'Confused between VAT (7.5%) and Withholding Tax (WHT 2%–10%) in Nigeria? Learn who pays each, how they appear on invoices, and why WHT is not an extra tax.',
    keywords: 'difference between VAT and WHT Nigeria, VAT vs Withholding Tax Nigeria, WHT vs VAT invoice Nigeria, RovaFlow',
    lastUpdated: 'December 20, 2026',
    readTime: '5 min read',
    directAnswer:
      'VAT (Value Added Tax at 7.5%) is a consumption tax ADDED on top of your invoice that the customer pays and you remit to NRS. Withholding Tax (WHT at 2%–10%) is an advance income tax DEDUCTED from your invoice by a corporate customer and remitted to the tax authority on your behalf as a credit note toward your own CIT or PIT.',
    conceptHeading: 'Why business owners mix up VAT and WHT on corporate invoices',
    conceptParagraphs: [
      'When you invoice a corporate client in Nigeria, both VAT and WHT can show up on the exact same transaction—which is why many founders get confused when the client pays slightly less than the invoice total.',
      'VAT increases the invoice total (you collect +7.5% and pass it to NRS). WHT reduces the cash the client transfers to you (they hold back 2%–10% of the net subtotal—NEVER on the VAT portion—and remit it to NRS/State IRS so you get a WHT Credit Note).',
    ],
    stepsHeading: 'How VAT and WHT work on a single corporate invoice',
    steps: [
      {
        title: 'Calculate your base service/product subtotal',
        detail: 'Start with your agreed net price before any taxes (e.g., ₦1,000,000).',
      },
      {
        title: 'Add 7.5% VAT (if VAT-applicable)',
        detail: 'Add ₦75,000 VAT → Total Invoice = ₦1,075,000.',
      },
      {
        title: 'Client deducts WHT on the base subtotal ONLY',
        detail: 'If WHT is 5% (e.g., professional/consultancy services), client deducts 5% of ₦1,000,000 = ₦50,000 (never 5% of ₦1,075,000).',
      },
      {
        title: 'Client pays you the net cash and gives you a WHT credit note',
        detail: 'Client transfers ₦1,025,000 to your bank (₦1,075,000 − ₦50,000 WHT). You remit the ₦75,000 VAT and keep the ₦50,000 WHT Credit Note to offset your own annual CIT/PIT.',
      },
    ],
    exampleHeading: 'Side-by-side comparison: VAT vs. WHT in Nigeria',
    exampleIntro:
      'See every key difference at a glance:',
    exampleRows: [
      { item: 'Nature of Tax', amount: 'VAT: Consumption Tax | WHT: Advance Income Tax', note: 'WHT is a credit, not a separate extra tax' },
      { item: 'Standard Rate', amount: 'VAT: Flat 7.5% | WHT: 2%–10% by service', note: '2% for supply/construction, 5%–10% for services/rent' },
      { item: 'Effect on Invoice Cash', amount: 'VAT: Added (+) | WHT: Deducted (−)', note: 'WHT is always calculated on VAT-exclusive base' },
      { item: 'Monthly Remittance Deadline', amount: 'Both due by 21st of next month', note: 'Remitted to NRS (companies) or State IRS (individuals)' },
    ],
    exampleTakeaway:
      'Always check that corporate clients calculate WHT on your VAT-exclusive subtotal and send you the WHT remittance receipt with your correct TIN.',
    mistakesHeading: 'Common VAT vs. WHT mistakes',
    mistakes: [
      'Allowing a client to deduct WHT on the VAT-inclusive total instead of the base subtotal.',
      'Recording the net cash received after WHT as your full revenue (which hides your WHT credit note!).',
      'Forgetting to collect WHT credit notes so you end up paying full CIT/PIT twice.',
    ],
    rovaHeading: 'Manage VAT and WHT schedules cleanly in RovaFlow',
    rovaParagraphs: [
      'RovaFlow’s Tax Hub includes dedicated Monthly VAT Return and WHT Schedule tools so you can track Output/Input VAT, calculate WHT deductions accurately, export NRS-ready CSV schedules, and never lose track of a WHT credit note.',
    ],
    faqs: [
      {
        question: 'Can a small business exempt from VAT still have WHT deducted by corporate clients?',
        answer: 'Yes—unless exempt under specific small-transaction WHT thresholds (e.g., single-month transactions ≤ ₦2,000,000 with a valid TIN under updated WHT regulations), corporate clients may deduct WHT.',
      },
      {
        question: 'Is WHT an extra cost to my business?',
        answer: 'No, as long as you collect your WHT Credit Note and apply it against your annual CIT or PIT return, it is simply an advance payment of your income tax.',
      },
      {
        question: 'Who is responsible for remitting WHT?',
        answer: 'The payer (the customer/company that deducted WHT from the invoice) is legally responsible for remitting it by the 21st of the following month.',
      },
    ],
  },
  {
    slug: 'how-to-close-or-deregister-a-dormant-company-for-tax-in-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'Do I still pay or file tax on a dormant or inactive company in Nigeria?',
    title: 'Dormant Company Tax in Nigeria: Do Inactive Businesses Still Have to File?',
    metaTitle: 'Dormant Company Tax in Nigeria: Filing Rules & How to Close Cleanly | RovaFlow',
    metaDescription:
      'Registered a Nigerian company that never started operating or stopped trading? Learn why dormant companies still owe nil returns, how penalties build up, and how to close cleanly.',
    keywords: 'dormant company tax Nigeria, inactive company tax filing Nigeria, nil return dormant company, close company tax Nigeria, RovaFlow',
    lastUpdated: 'December 20, 2026',
    readTime: '5 min read',
    directAnswer:
      'Yes—an inactive or dormant Nigerian company owes ₦0 in tax, but it is STILL legally required to file annual nil CIT returns with NRS and annual returns with CAC until it is formally struck off or wound up. Ignoring a dormant company allows late-filing penalties to pile up quietly for years.',
    conceptHeading: 'Why ignoring a dormant company is an expensive trap',
    conceptParagraphs: [
      'Many entrepreneurs register a Limited Liability Company with CAC, pause the idea, and forget about it for three years. When they later try to use the company for a contract or bank account, they discover CAC has marked it "Inactive" and NRS has accumulated hundreds of thousands of Naira in late-filing penalties.',
      'As long as a company remains on the CAC register, tax authorities treat it as an active legal person required to report whether it made ₦0 or ₦100,000,000.',
    ],
    stepsHeading: 'How to handle a dormant or inactive Nigerian company properly',
    steps: [
      {
        title: 'Option A (Keeping it for future use): File annual nil returns',
        detail: 'Submit a simple Statement of Affairs / Nil CIT return on tssp.nrs.gov.ng (₦0 tax payable) and file CAC Annual Returns so it stays "Active" and penalty-free.',
      },
      {
        title: 'File monthly nil VAT returns ONLY if registered for VAT',
        detail: 'If the company previously activated VAT, either file monthly nil VAT returns by the 21st or apply in writing to NRS to deactivate VAT while dormant.',
      },
      {
        title: 'Option B (Permanently closing): Formally notify NRS and CAC',
        detail: 'Submit a formal Notice of Cessation of Business to NRS along with final accounts, and apply to CAC for voluntary striking off / winding up.',
      },
      {
        title: 'Close unused business bank accounts cleanly',
        detail: 'Avoid stray bank maintenance fees or accidental personal transfers hitting a dormant company account.',
      },
    ],
    exampleHeading: 'Cost of ignoring a dormant company vs. filing nil returns',
    exampleIntro:
      'Compare two dormant companies over 3 years of zero sales:',
    exampleRows: [
      { item: 'Company A: Files Annual Nil CIT + CAC Returns', amount: '₦0 Tax + ~₦5k/yr CAC fee', note: 'Status stays Active; TCC ready anytime' },
      { item: 'Company B: Ignores NRS & CAC for 3 Years', amount: '₦250,000+ in Late Penalties', note: 'CAC marked Inactive; bank & contracts blocked' },
    ],
    exampleTakeaway:
      'Filing a 10-minute annual nil return costs ₦0 in tax and protects you from years of compounding statutory penalties.',
    mistakesHeading: 'Mistakes founders make with dormant companies',
    mistakes: [
      'Assuming "no sales" means "no filing required".',
      'Using a dormant company’s bank account for personal transfers, making it look active to auditors.',
      'Abandoning an old company without formally notifying NRS or CAC.',
    ],
    rovaHeading: 'Track dormant or active company filings effortlessly in RovaFlow',
    rovaParagraphs: [
      'RovaFlow’s Tax Hub and CAC Annual Returns Tracker remind you of annual nil-return and CAC deadlines so even a quiet company stays 100% Active and penalty-free.',
    ],
    faqs: [
      {
        question: 'Does a dormant company with zero revenue pay Company Income Tax?',
        answer: 'No—tax payable is ₦0. However, filing the nil return on time is still mandatory to avoid late-filing penalties.',
      },
      {
        question: 'Can I reactivate a CAC "Inactive" company later?',
        answer: 'Yes, by filing all outstanding CAC Annual Returns and paying the accrued late-filing fees on post.cac.gov.ng.',
      },
      {
        question: 'What is a Statement of Affairs for a dormant company?',
        answer: 'It is a brief financial summary showing the company’s share capital, minimal assets/liabilities, and ₦0 trading activity, submitted with a nil CIT return.',
      },
    ],
  },
  {
    slug: 'how-much-is-company-income-tax-in-nigeria-2026-rates',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'How much is Company Income Tax (CIT) in Nigeria in 2026?',
    title: 'How Much Is Company Income Tax (CIT) in Nigeria in 2026? (NTA 2025 Rates)',
    metaTitle: 'Company Income Tax (CIT) Rates in Nigeria (2026 NTA 2025 Guide) | RovaFlow',
    metaDescription:
      'See the exact 2026 Company Income Tax (CIT) and Development Levy rates in Nigeria under the Nigeria Tax Act 2025—0% for small companies ≤ ₦100M, 30% for larger companies.',
    keywords: 'how much is company income tax in Nigeria, CIT rate Nigeria 2026, NTA 2025 CIT rate, small company 0% CIT Nigeria, Development Levy Nigeria, RovaFlow',
    lastUpdated: 'December 20, 2026',
    readTime: '5 min read',
    directAnswer:
      'Under the Nigeria Tax Act 2025 (effective 2026), qualifying small companies with annual gross turnover of ₦100 million or less AND total fixed assets not exceeding ₦250 million pay 0% Company Income Tax (CIT) and 0% Development Levy. Non-small (medium and large) companies pay 30% CIT plus a 4% Development Levy on assessable profit.',
    conceptHeading: 'How NTA 2025 simplified Company Income Tax in Nigeria',
    conceptParagraphs: [
      'Previously, Nigeria had three CIT tiers (0% under ₦25M, 20% for ₦25M–₦100M, and 30% above ₦100M) plus separate Tertiary Education Tax, NASENI, and NITDA levies. Under the Nigeria Tax Act 2025, the small-company exemption threshold jumped dramatically to ₦100,000,000 in annual turnover (with fixed assets ≤ ₦250M), while multiple overlapping levies were consolidated into a single 4% Development Levy for non-small companies.',
      'Crucially, CIT is always charged on net taxable profit—never on gross turnover. And even companies taxed at 0% must still file annual returns with NRS.',
    ],
    stepsHeading: 'How to check which 2026 CIT rate applies to your company',
    steps: [
      {
        title: 'Confirm you are a Limited Liability Company (Ltd/Plc)',
        detail: 'CIT applies only to incorporated companies; Business Names and sole proprietors pay Personal Income Tax (PIT), not CIT.',
      },
      {
        title: 'Check your annual gross turnover and fixed assets',
        detail: 'If gross turnover ≤ ₦100M AND fixed assets ≤ ₦250M (and you are not in an excluded professional services category), your CIT rate is 0%.',
      },
      {
        title: 'Calculate Assessable / Taxable Profit',
        detail: 'Start with net accounting profit, add back disallowed expenses, and deduct capital allowances.',
      },
      {
        title: 'Apply 30% CIT + 4% Development Levy (if above small threshold)',
        detail: 'Offset any verified WHT Credit Notes before paying the net balance via Remita RRR on tssp.nrs.gov.ng.',
      },
    ],
    exampleHeading: '2026 Nigerian CIT & Development Levy Rate Table',
    exampleIntro:
      'Summary of corporate income tax rates under NTA 2025:',
    exampleRows: [
      { item: 'Small Company (Turnover ≤ ₦100M & Fixed Assets ≤ ₦250M)', amount: '0% CIT | 0% Dev Levy', note: 'Must still file annual CIT return with accounts' },
      { item: 'Non-Small Company (Turnover > ₦100M or Assets > ₦250M)', amount: '30% CIT | 4% Dev Levy', note: 'Calculated on taxable/assessable profit' },
      { item: 'Filing Deadline (Existing Company)', amount: '6 Months After Year-End', note: 'June 30 for Dec 31 financial year-end' },
      { item: 'Filing Deadline (New Company)', amount: '18 Months From Inc.', note: 'Or 6 months after first accounting period' },
    ],
    exampleTakeaway:
      'Most Nigerian SMEs incorporated as Limited Companies now qualify for 0% CIT—making clean bookkeeping and timely nil filing a massive legal advantage.',
    mistakesHeading: 'Common CIT misconceptions in Nigeria',
    mistakes: [
      'Believing 0% small-company CIT means you do not have to file an annual CIT return.',
      'Using the old ₦25M small-company threshold instead of the updated ₦100M NTA 2025 threshold.',
      'Forgetting that director salaries paid out of a 0% CIT company are still subject to personal PAYE.',
    ],
    rovaHeading: 'Auto-compute your 2026 CIT position in RovaFlow',
    rovaParagraphs: [
      'RovaFlow’s NRS CIT Wizard checks your live turnover, fixed assets, and net profit automatically against NTA 2025 rules, generates your Profit & Loss and Balance Sheet, and guides you step by step through filing on tssp.nrs.gov.ng.',
    ],
    faqs: [
      {
        question: 'Does a 0% small company still pay the 4% Development Levy?',
        answer: 'No. Qualifying small companies are exempt from both CIT (0%) and the 4% Development Levy under NTA 2025.',
      },
      {
        question: 'When is Company Income Tax due if my year ends December 31?',
        answer: 'Your annual CIT return and financial statements are due on or before June 30 of the following year.',
      },
      {
        question: 'Do Business Names pay Company Income Tax?',
        answer: 'No. Business Names (BN) are unincorporated and pay Personal Income Tax (PIT) to their State IRS instead of CIT.',
      },
    ],
  },
  {
    slug: 'how-to-apply-for-tax-exemption-certificate-in-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'How do small businesses or NGOs get a Tax Exemption Certificate in Nigeria?',
    title: 'Tax Exemption Certificate in Nigeria: Who Qualifies & How to Apply (2026)',
    metaTitle: 'How to Get a Tax Exemption Certificate in Nigeria (2026) | RovaFlow',
    metaDescription:
      'Learn who qualifies for tax exemption in Nigeria—NGOs, charities, qualifying small companies, and pioneer startups—and how to get official proof from NRS.',
    keywords: 'tax exemption certificate Nigeria, NGO tax exemption Nigeria, small company tax exemption proof, NRS exemption letter, RovaFlow',
    lastUpdated: 'December 20, 2026',
    readTime: '5 min read',
    directAnswer:
      'In Nigeria, NGOs, charities, religious bodies, and educational institutions apply to NRS for a Tax Exemption Status letter / TCC after registering their TIN and filing annual accounts showing non-commercial charitable operations. Qualifying small companies (≤ ₦100M turnover) do not need a special certificate—their 0% CIT exemption is automatic when they file their annual CIT return and obtain a standard TCC.',
    conceptHeading: 'Automatic statutory exemption vs. Formal Exemption Certificate',
    conceptParagraphs: [
      'Small business owners often ask how to apply for a "Tax Exemption Certificate" because they heard small companies pay 0% CIT. For small commercial companies, the exemption is built directly into the Nigeria Tax Act 2025: you prove it simply by filing your annual CIT return showing turnover ≤ ₦100M and receiving your standard Tax Clearance Certificate (TCC) showing ₦0 CIT.',
      'By contrast, Incorporated Trustees (NGOs, foundations, churches, associations) and Pioneer Status startups apply formally to NRS (and NIPC for Pioneer Status) with their constitution, CAC documents, and financial statements to obtain formal exemption confirmation.',
    ],
    stepsHeading: 'How to secure proof of tax exemption in Nigeria',
    steps: [
      {
        title: 'Confirm your entity type and exemption basis',
        detail: 'Check whether you are a qualifying small company (automatic 0% CIT), an NGO/charity (charitable exemption), or a labeled startup/pioneer enterprise.',
      },
      {
        title: 'Ensure your TIN is active and returns are up to date',
        detail: 'NRS will not issue an exemption letter or TCC to any organization with unfiled prior-year returns.',
      },
      {
        title: 'Prepare your financial statements',
        detail: 'Show clear revenue, expenses, and—for NGOs—proof that surplus funds are used strictly for charitable objects rather than distributed to trustees.',
      },
      {
        title: 'Submit via tssp.nrs.gov.ng or your NRS tax office',
        detail: 'Small companies simply file their annual return and request their e-TCC; NGOs submit a formal exemption/TCC application with CAC Incorporated Trustee documents.',
      },
    ],
    exampleHeading: 'Tax exemption proof by organization type',
    exampleIntro:
      'Know the exact document you need to show banks, donors, or corporate clients:',
    exampleRows: [
      { item: 'Small Limited Company (≤ ₦100M)', amount: 'Standard NRS e-TCC', note: 'Shows 0% CIT once annual return is filed' },
      { item: 'NGO / Foundation / Charity (IT)', amount: 'NRS Exemption / NGO TCC', note: 'Requires constitution, CAC IT & annual accounts' },
      { item: 'Labeled Startup / Pioneer Business', amount: 'NIPC / NITDA Certificate', note: 'Grants multi-year tax holiday on approval' },
    ],
    exampleTakeaway:
      'In every single case, filing clean annual financial statements is the key that unlocks your official exemption proof.',
    mistakesHeading: 'Common tax exemption mistakes',
    mistakes: [
      'Assuming an NGO does not need to deduct and remit PAYE for its paid staff (NGOs MUST remit staff PAYE!).',
      'Paying middlemen for fake "exemption certificates" instead of filing your free annual return for an official e-TCC.',
      'Running commercial side-businesses inside an NGO without separating taxable trading income.',
    ],
    rovaHeading: 'Keep your NGO or small company accounts ready for TCC & exemption',
    rovaParagraphs: [
      'RovaFlow supports Business Names, Limited Companies, and Incorporated Trustees (NGOs)—producing clean annual financial statements, PAYE payroll schedules, and 3-year TCC readiness packs in one place.',
    ],
    faqs: [
      {
        question: 'Are NGOs exempt from paying staff PAYE in Nigeria?',
        answer: 'No. While an NGO’s charitable income is exempt from CIT, any salaried employees of the NGO are still subject to monthly PAYE remittance to the State IRS.',
      },
      {
        question: 'How does a small company prove to clients it is tax-compliant if it pays ₦0 CIT?',
        answer: 'By presenting its official NRS Tax Clearance Certificate (e-TCC), which is issued after filing its annual CIT returns even when tax payable is ₦0.',
      },
      {
        question: 'Does a Tax Exemption Certificate waive CAC Annual Returns?',
        answer: 'No. CAC Annual Returns are a separate corporate registry requirement and must still be filed every year on post.cac.gov.ng.',
      },
    ],
  },
  {
    slug: 'what-happens-if-i-lose-my-tin-or-forget-my-tax-portal-password-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'How do I recover a lost TIN or reset my NRS / LIRS tax portal password?',
    title: 'Lost Your TIN or Tax Portal Password in Nigeria? Quick Recovery Guide (2026)',
    metaTitle: 'Recover Lost TIN or Reset NRS & LIRS Portal Password | RovaFlow',
    metaDescription:
      'Forgot your Nigerian Tax Identification Number (TIN) or locked out of tssp.nrs.gov.ng or LIRS eTax? Follow this quick step-by-step recovery guide.',
    keywords: 'recover lost TIN Nigeria, retrieve TIN online Nigeria, reset NRS password, reset LIRS eTax password, forgot TIN Nigeria, RovaFlow',
    lastUpdated: 'December 20, 2026',
    readTime: '4 min read',
    directAnswer:
      'You can retrieve a lost Nigerian TIN online in under 2 minutes on the Joint Tax Board (JTB) TIN verification portal (tinverification.jtb.gov.ng) using your NIN/BVN (for individuals) or CAC RC/BN number (for businesses). To reset a forgotten NRS (tssp.nrs.gov.ng) or LIRS eTax password, use the portal’s "Forgot Password" email link—or email/visit your assigned tax office if the registered email is outdated.',
    conceptHeading: 'Why you should never register a duplicate TIN',
    conceptParagraphs: [
      'When business owners misplace their TIN or lose access to an old email address used by a former consultant, the worst mistake is trying to create a brand-new TIN. Duplicate TINs split your payment history and WHT credit notes across two accounts and cause serious TCC delays.',
      'Your TIN is permanently linked to your NIN (individuals) or CAC RC/BN registration number (businesses), so retrieving the original number is fast and free.',
    ],
    stepsHeading: 'How to recover your TIN and portal access step by step',
    steps: [
      {
        title: 'Retrieve your TIN online via JTB Verification',
        detail: 'Go to tinverification.jtb.gov.ng, select Individual (using NIN/date of birth) or Non-Individual (using CAC RC/BN number), and view your existing TIN instantly.',
      },
      {
        title: 'Reset your password on tssp.nrs.gov.ng or State IRS eTax',
        detail: 'Click "Forgot Password" on the login screen and enter your registered TIN and email address to receive a password reset link.',
      },
      {
        title: 'If your registered email belongs to an old consultant or staff',
        detail: 'Write a short letter on your company letterhead (attaching CAC Certificate + Director ID) to your assigned NRS/State IRS office requesting an official portal email update.',
      },
      {
        title: 'Store your TIN securely in your business profile',
        detail: 'Save your TIN inside RovaFlow Settings so it appears automatically on your invoices, tax wizards, and compliance records.',
      },
    ],
    exampleHeading: 'Quick recovery directory for Nigerian taxpayers',
    exampleIntro:
      'Use the right official recovery channel for your issue:',
    exampleRows: [
      { item: 'Forgot Individual or Company TIN', amount: 'tinverification.jtb.gov.ng', note: 'Free instant lookup with NIN or CAC number' },
      { item: 'Locked Out of NRS Portal (CIT/VAT/WHT)', amount: 'tssp.nrs.gov.ng', note: 'Use Forgot Password or update email at tax office' },
      { item: 'Locked Out of Lagos LIRS eTax (PIT/PAYE)', amount: 'etax.lirs.net', note: 'Reset via Payer ID + registered email/phone' },
    ],
    exampleTakeaway:
      'Always keep your tax portal email under your own business-controlled inbox rather than a third-party consultant’s personal email.',
    mistakesHeading: 'Recovery mistakes to avoid',
    mistakes: [
      'Registering a second TIN instead of retrieving your existing one.',
      'Allowing an external consultant to register your tax portal under their personal Gmail address.',
      'Sharing your portal password over unsecured public chats without changing it afterward.',
    ],
    rovaHeading: 'Keep your TIN and tax history safely organized in RovaFlow',
    rovaParagraphs: [
      'Save your TIN, CAC number, and every filed tax record inside RovaFlow so your core compliance credentials and filing history are always one click away.',
    ],
    faqs: [
      {
        question: 'Can I retrieve my TIN using my NIN in Nigeria?',
        answer: 'Yes. Individual TINs in Nigeria are linked to NIN and can be retrieved online via the JTB TIN verification portal.',
      },
      {
        question: 'Is there any fee to recover a lost TIN or reset a tax portal password?',
        answer: 'No—TIN lookup, password resets, and email updates at official NRS or State IRS offices are free.',
      },
      {
        question: 'What if I accidentally have two different TINs?',
        answer: 'Visit your assigned NRS or State IRS office with both TINs, your CAC/NIN documents, and any payment receipts to request a formal TIN merge so your credits stay intact.',
      },
    ],
  },
];
