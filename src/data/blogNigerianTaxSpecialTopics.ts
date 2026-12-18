import type { BlogArticleDef } from './blogTypes';

export const BLOG_NIGERIAN_TAX_SPECIAL_TOPICS_ARTICLES: BlogArticleDef[] = [
  // 23. How to file VAT returns online
  {
    slug: 'how-to-file-monthly-vat-returns-online-on-taxpro-max-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'How do I file monthly VAT returns online in Nigeria?',
    title: 'How to File Monthly VAT Returns Online in Nigeria (Step-by-Step TaxPro-Max Guide)',
    metaTitle: 'How to File Monthly VAT Returns Online on TaxPro-Max Nigeria | RovaFlow',
    metaDescription:
      'Step-by-step walkthrough to filing your monthly 7.5% VAT return online on FIRS/NRS TaxPro-Max before the 21st deadline: sales schedule, allowable Input VAT claims, RRR payment, and download receipt.',
    keywords:
      'how to file VAT returns online Nigeria, TaxPro-Max monthly VAT filing steps, Output VAT Input VAT schedule TaxPro-Max, pay VAT Remita RRR',
    lastUpdated: 'December 18, 2026',
    readTime: '6 min read',
    directAnswer:
      'To file monthly VAT returns online in Nigeria, log into **FIRS / NRS TaxPro-Max** between the **1st and 21st** of the following month, open **Taxes Due → Value Added Tax (VAT)** for the closed month, enter or upload your **Sales Schedule (Output VAT 7.5%)** and **Purchases Schedule (Input VAT backed by supplier TINs & valid VAT invoices)**, let the portal compute Net VAT Payable (Output minus Input VAT), submit to generate your **Remita RRR**, pay directly via your corporate bank app/branch, and download your official **Filing Acknowledgement & Payment Receipt**.',
    conceptHeading: 'Reconciling Output VAT vs Input VAT before logging onto TaxPro-Max',
    conceptParagraphs: [
      'Trying to calculate VAT numbers inside TaxPro-Max while the clock ticks on the 20th of the month is the main cause of filing errors. Always close your prior month’s Sales & Purchases ledger first so three numbers are rock-solid before you log in: **Total Taxable Sales (Output VAT 7.5%)**, **Exempt/Zero-Rated Sales**, and **Qualifying Purchases with Supplier TINs (Input VAT)**.',
      'Under Nigeria’s modernized 2026 VAT rules, businesses registered for VAT can recover verifiable Input VAT much more cleanly across stock, business services, and qualifying business assets—so keeping supplier TINs and invoices organized directly lowers the net VAT check you remit.',
    ],
    stepsHeading: 'Step-by-step TaxPro-Max monthly VAT filing workflow',
    steps: [
      {
        title: '1. Prepare prior month’s Sales & Supplier Purchase CSV/figures',
        detail:
          'Summarize total vatable sales (Output VAT = 7.5%), exempt/exported sales (0%), and valid VAT-charged supplier bills with each vendor’s TIN and invoice number.',
      },
      {
        title: '2. Sign into TaxPro-Max & select the pending VAT month',
        detail:
          'Log in at your assigned FIRS/NRS TaxPro-Max portal, choose **Taxes Due**, and click the open VAT assessment for the just-ended month (always before the 21st).',
      },
      {
        title: '3. Enter Sales & Purchases Schedules (or process Nil Return if ₦0)',
        detail:
          'Confirm vatable vs exempt turnover and attach supplier Input VAT entries cleanly. Review the Net VAT Payable summary carefully before clicking Submit.',
      },
      {
        title: '4. Pay the Remita RRR & store your stamped PDF receipt',
        detail:
          'Click Pay to generate your unique Remita RRR, settle immediately through corporate banking, return to TaxPro-Max to confirm status = Paid, and download your official PDF receipt.',
      },
    ],
    exampleHeading: 'Sample monthly VAT filing calculation before opening portal',
    exampleIntro: 'Always verify this 4-line summary from your accounting ledger first:',
    exampleRows: [
      { item: 'Total Taxable Sales (Net of VAT)', amount: '₦4,000,000', note: 'Output VAT collected = ₦300,000 (7.5%)' },
      { item: 'Exempt Sales (e.g., Basic Food/Export)', amount: '₦1,000,000', note: 'Reported cleanly as exempt/0% slice' },
      { item: 'Vatable Business Purchases (Valid Vendor TINs)', amount: '₦1,600,000', note: 'Input VAT recoverable = ₦120,000 (7.5%)' },
      { item: 'Net VAT Remitted via Remita RRR (Due 21st)', amount: '₦180,000', note: '₦300,000 Output minus ₦120,000 Input VAT' },
    ],
    exampleTakeaway:
      'Every missing supplier VAT invoice with a valid TIN costs your business 7.5% in lost Input VAT recovery.',
    mistakesHeading: 'Common monthly online VAT filing mistakes',
    mistakes: [
      'Waiting until the afternoon of the 21st when bank/portal traffic peaks and missing the cutoff.',
      'Claiming Input VAT from unregistered vendors who don’t have a valid TIN on their receipt.',
      'Forgetting to reconcile WHT vs VAT lines properly on supplier invoices.',
    ],
    rovaHeading: 'Prepare monthly Output & Input VAT figures in seconds with RovaFlow',
    rovaParagraphs: [
      'RovaFlow’s **Monthly VAT Schedule** tool inside Tax & Compliance computes your exact Output VAT, Input VAT, and Net VAT Payable automatically from paid invoices and categorized bills—saving hours before you submit on TaxPro-Max.',
    ],
    faqs: [
      {
        question: 'What happens if my Input VAT is higher than my Output VAT in a month (excess Input VAT)?',
        answer:
          'When Input VAT exceeds Output VAT on valid business purchases, you owe ₦0 cash VAT for that month and the verified excess Input VAT credit carries forward cleanly (or follows statutory refund/offset rules).',
      },
      {
        question: 'What if the 21st falls on a weekend or public holiday?',
        answer:
          'Under TaxPro-Max practice, filing early (15th–19th) eliminates any ambiguity around weekend bank settlements or holiday cutoffs.',
      },
    ],
  },

  // 25. Tax incentives for startups in Nigeria
  {
    slug: 'tax-incentives-and-exemptions-for-startups-in-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'What tax incentives and exemptions exist for startups in Nigeria?',
    title: 'Tax Incentives & Exemptions for Startups in Nigeria (Small Company 0% CIT & Startup Act)',
    metaTitle: 'Tax Incentives & Exemptions for Nigerian Startups (2026 Guide) | RovaFlow',
    metaDescription:
      'Building a tech, fintech, logistics, or commerce startup in Nigeria? Learn every legal tax incentive available: Small Company 0% CIT & 0% Dev Levy, Nigeria Startup Act Label tax holidays, VAT thresholds & R&D reliefs.',
    keywords:
      'tax incentives for startups in Nigeria, Nigeria Startup Act tax holiday, labeled startup tax exemption Nigeria, small company 0% CIT startup',
    lastUpdated: 'December 18, 2026',
    readTime: '6 min read',
    directAnswer:
      'Nigerian startups benefit from two powerful legal tax shields: (1) **Small Company Exemption (automatic without special application)**—any qualifying incorporated Nigerian startup below statutory small-company thresholds pays **0% Company Income Tax (CIT)** and **0% Development Levy**, plus small-business VAT exemptions; and (2) **Nigeria Startup Act (Startup Label) Incentives**—labeled innovative tech/tech-enabled startups can apply for **Pioneer Status / Economic Development Tax Incentives (tax holidays)**, **R&D expense deductions**, and angel/VC capital gains reliefs.',
    conceptHeading: 'Startups often don’t realize they already qualify for 0% CIT before Pioneer Status',
    conceptParagraphs: [
      'Early-stage Nigerian founders spend months trying to apply for complicated "Pioneer Status tax holidays" when they haven’t even crossed small-company revenue ceilings yet! If your startup is an incorporated Limited Company with clean books falling within statutory **Small Company** limits, you **already pay 0% CIT and 0% Development Levy automatically**—simply by filing clean annual TaxPro-Max returns.',
      'Then, as your venture scales toward venture rounds and larger turnovers, obtaining the official **Startup Label** under the **Nigeria Startup Act** opens specialized tax holidays, export-zone benefits, and R&D deductions designed for high-growth tech companies.',
    ],
    stepsHeading: 'How Nigerian startups claim every lawful tax incentive',
    steps: [
      {
        title: '1. Incorporate properly as a Nigerian Limited Liability Company (RC)',
        detail:
          'Business Names do NOT get Small Company 0% CIT—incorporate an Ltd company early if raising investor capital or scaling software.',
      },
      {
        title: '2. File clean annual CIT returns to enjoy automatic 0% Small Company CIT',
        detail:
          'Even with ₦0 profit or pre-revenue MVP burn, file annual Profit & Loss and Balance Sheet statements on TaxPro-Max so early losses carry forward cleanly and small-company relief holds.',
      },
      {
        title: '3. Apply for the Nigeria Startup Portal Label (startup.gov.ng)',
        detail:
          'Tech or tech-enabled startups incorporated in Nigeria for ≤ 10 years developing innovative digital products/processes can apply on Nigeria’s Startup Portal to unlock labeled startup incentives and Pioneer/EDTI tax relief pathways.',
      },
      {
        title: '4. Document R&D, software engineering payroll & exported SaaS revenue cleanly',
        detail:
          'Proper accounting classifies R&D engineering costs, cloud infrastructure, and foreign B2B SaaS export sales separately so every qualifying deduction and 0% export VAT rule sticks under audit.',
      },
    ],
    exampleHeading: 'Startup Tax Incentive Stack in Nigeria (2026)',
    exampleIntro: 'Matching incentives to your startup growth stage:',
    exampleRows: [
      { item: 'Pre-Revenue / Early Small Startup (Ltd)', amount: '0% CIT + 0% Dev Levy', note: 'Automatic under Small Company thresholds (must still file)' },
      { item: 'Losses While Building MVP', amount: 'Loss Carry-Forward', note: 'Documented Year 1–2 losses offset future profitable years' },
      { item: 'Exported SaaS / Remote Tech Services', amount: '0% Export VAT Rules', note: 'Sales strictly consumed abroad by foreign firms' },
      { item: 'Labeled Startup (Startup Act)', amount: 'Incentive Access', note: 'Eligible for labeled pioneer/EDTI reliefs & investor incentives' },
    ],
    exampleTakeaway:
      'Investors demand due diligence—clean GAAP/IFRS books and timely ₦0 annual filings keep both your tax exemptions and next funding round safe.',
    mistakesHeading: 'Startup tax mistakes that scare off investors during due diligence',
    mistakes: [
      'Raising pre-seed/angel money and leaving 2 years of TaxPro-Max CIT and VAT returns completely unfiled.',
      'Paying engineers without clear PAYE vs contractor WHT classification (major red flag in VC legal diligence!).',
      'Spending investor capital directly from a personal founder bank account.',
    ],
    rovaHeading: 'Investor-ready double-entry books for early-stage Nigerian startups',
    rovaParagraphs: [
      'RovaFlow gives startups full double-entry General Ledger, **P&L / Balance Sheet / Cash Flow**, **Staff Payroll + PAYE**, **WHT schedules**, and **NRS Small Company CIT Wizard** from just ₦3,000–₦15,000/month—keeping every due-diligence folder clean from day one.',
    ],
    faqs: [
      {
        question: 'If my startup raised ₦50M in equity funding from an angel investor, is that investment taxed as revenue?',
        answer:
          'No—paid-in equity share capital and SAFE/convertible equity investments sit on your Balance Sheet under Equity/Capital, NEVER as taxable sales revenue on your P&L!',
      },
      {
        question: 'Do startups still pay staff PAYE even when the company enjoys 0% CIT or Pioneer Status?',
        answer:
          'Yes—corporate tax holidays shield company profit, NOT employee salary PAYE. Always deduct and remit staff PAYE by the 10th monthly.',
      },
    ],
  },

  // 28. Penalty for late tax filing in Nigeria
  {
    slug: 'penalty-for-late-tax-filing-in-nigeria-cit-vat-paye-wht',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'What is the penalty for late tax filing in Nigeria?',
    title: 'Penalty for Late Tax Filing in Nigeria (2026 Rules Across CIT, VAT, PAYE & Form H1)',
    metaTitle: 'Penalties for Late Tax Filing in Nigeria (2026 CIT, VAT & PAYE Fines) | RovaFlow',
    metaDescription:
      'Missed your CIT, VAT, PAYE, PIT, or Form H1 deadline in Nigeria? Understand statutory late-filing administrative fines, monthly compounding penalties, 10% late-payment penalty, and CBN-linked interest.',
    keywords:
      'penalty for late tax filing in Nigeria 2026, late VAT filing penalty Nigeria, Form H1 late penalty 500000 LIRS, CIT late filing fine NTAA 2025',
    lastUpdated: 'December 18, 2026',
    readTime: '6 min read',
    directAnswer:
      'In Nigeria, **late tax filing** and **late tax payment** trigger **two separate penalties**—meaning even if your company owes **₦0** tax, filing late still attracts mandatory **statutory administrative fines** that grow for every month a return stays unfiled under Nigeria’s tax administration rules (NTAA 2025 / CITA / VATA / PITA). Where cash tax is unpaid late, an extra **late-payment penalty (commonly 10%) plus annual commercial interest tied to CBN MPR** accrues from the due date until settled.',
    conceptHeading: 'Why "I made zero profit" does NOT stop late-filing penalties',
    conceptParagraphs: [
      'A costly shock for Nigerian founders is receiving a ₦250,000 or ₦600,000 late-filing penalty bill on a dormant or low-profit company that owed **₦0 tax**! Tax laws separate the **duty to submit returns on time** from the **amount of tax owed**.',
      'Under Nigeria’s updated **Nigeria Tax Administration Act 2025 (NTAA 2025)**, administrative penalties for non-filing across federal returns (CIT, VAT, WHT) and state returns (PAYE, Form H1, Direct Assessment PIT) are significantly stricter and automatically tracked by digital portals like TaxPro-Max and LIRS e-Tax.',
    ],
    stepsHeading: 'How late penalties build across Nigeria’s main tax types',
    steps: [
      {
        title: '1. Monthly VAT & WHT Returns (Due 21st)',
        detail:
          'Missing the 21st triggers an immediate fixed administrative penalty in the first month plus an additional recurring penalty for **each subsequent month** the return remains unfiled—even for a Nil VAT month!',
      },
      {
        title: '2. Annual Company Income Tax / CIT (Due 6 Months Post Year-End)',
        detail:
          'Filing annual accounts late attracts statutory first-month and recurring subsequent-month penalties until uploaded on TaxPro-Max (even for qualifying 0% Small Companies).',
      },
      {
        title: '3. Annual Employer PAYE Form H1 (Due January 31)',
        detail:
          'Employers failing to upload Form H1 by January 31 face heavy statutory corporate penalties (historically ₦500,000 for companies / ₦50,000 for individuals under LIRS enforcement).',
      },
      {
        title: '4. Unpaid Tax Principal (Late Payment Interest + Penalty)',
        detail:
          'Any unpaid VAT, PAYE, PIT, or CIT past deadline adds a percentage penalty (typically 10%) plus interest linked to CBN Monetary Policy Rate (MPR) per annum.',
      },
    ],
    exampleHeading: 'Summary of Filing vs Payment Consequences in Nigeria',
    exampleIntro: 'Notice why filing on time (even Nil) saves thousands:',
    exampleRows: [
      { item: 'Filed On Time with ₦0 Tax Due', amount: '₦0 Penalty', note: 'Clean TaxPro-Max / e-Tax status & TCC intact' },
      { item: 'Filed Late (Even with ₦0 Tax Due)', amount: 'Monthly Administrative Fines', note: 'Compounds per month unfiled across VAT / CIT / WHT' },
      { item: 'Unpaid Tax Past Deadline', amount: '10% Penalty + MPR Interest', note: 'Interest continues running until RRR is paid' },
      { item: 'Missed Employer Form H1 (Jan 31)', amount: 'Up to ₦500k Corp Fine', note: 'Blocks employees’ Tax Clearance Certificates too' },
    ],
    exampleTakeaway:
      'Always file on time—even if you are still sorting cash flow to pay an installment later, timely filing eliminates recurring late-filing fines.',
    mistakesHeading: 'Penalties SMEs walk into accidentally',
    mistakes: [
      'Not filing a Nil VAT return on the 21st when a newly formed company had ₦0 sales.',
      'Missing January 31 Form H1 because payroll lived in messy disconnected Excel tabs.',
      'Delaying filing an annual return because cash isn’t ready yet—turning one late-payment issue into double penalties.',
    ],
    rovaHeading: 'Stop late-filing fines permanently with RovaFlow deadline alerts',
    rovaParagraphs: [
      'RovaFlow puts live countdown reminders on your Tax Hub and Payroll Compliance Tracker for the **10th (PAYE)**, **21st (VAT & WHT)**, **Jan 31 (Form H1)**, **Mar 31 (PIT & Form H3)**, and **Jun 30 (CIT)**—keeping clean schedules ready weeks before every deadline.',
    ],
    faqs: [
      {
        question: 'Can FIRS/NRS or LIRS waive a late-filing penalty if I had a genuine emergency?',
        answer:
          'You can file your overdue returns immediately and submit a formal written application for **waiver/remission of penalty and interest** explaining genuine mitigating grounds—authorities consider discretionary waivers after compliance is brought up to date.',
      },
      {
        question: 'Does filing a return on time without paying immediately prevent late-filing fines?',
        answer:
          'Yes—submitting accurate returns on or before deadline avoids non-filing administrative fines, leaving only statutory interest/late-payment consideration on unpaid balances.',
      },
    ],
  },

  // 29. Deadline for filing tax returns in Nigeria
  {
    slug: 'deadlines-for-filing-tax-returns-in-nigeria-complete-calendar',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'What are all the deadlines for filing tax returns in Nigeria?',
    title: 'Complete Nigerian Tax Filing Deadlines Calendar (2026 Monthly & Annual Dates)',
    metaTitle: 'Nigerian Tax Filing Deadlines Calendar (2026 PAYE, VAT, WHT, PIT, CIT & CAC) | RovaFlow',
    metaDescription:
      'Never miss a statutory deadline in Nigeria! Complete monthly and annual calendar for PAYE (10th), Pension (7 working days), VAT & WHT (21st), Form H1 (Jan 31), PIT (Mar 31), CIT (Jun 30), and CAC.',
    keywords:
      'deadline for filing tax returns in Nigeria 2026, PAYE deadline 10th, VAT WHT deadline 21st, PIT March 31 CIT June 30 Nigeria',
    lastUpdated: 'December 18, 2026',
    readTime: '6 min read',
    directAnswer:
      'Nigeria’s core monthly statutory deadlines are: **Staff Pension** within **7 working days** of salary payment; **Monthly PAYE** on the **10th** of the next month; and **Monthly VAT & WHT** on the **21st** of the next month. Core annual deadlines are: **Form H1 Employer PAYE Return** by **January 31**; **Personal Income Tax (PIT Direct Assessment)** and **Form H3** by **March 31**; **Company Income Tax (CIT)** within **6 months after financial year-end** (**June 30** for Dec 31 companies); and **ITF** by **April 1** where applicable.',
    conceptHeading: 'One printable calendar for founders, HR, and accountants',
    conceptParagraphs: [
      'Most Nigerian SMEs don’t miss taxes out of dishonesty—they miss deadlines because Nigerian monthly and annual filings sit across **three separate portals** (`TaxPro-Max` for NRS Federal taxes, `State e-Tax` for State IRS PIT/PAYE, and `CAC CRP` for corporate maintenance) with different dates every month.',
      'Pinning these monthly and annual dates into one recurring calendar eliminates 95% of late penalties overnight.',
    ],
    stepsHeading: 'Monthly vs Annual Nigerian Statutory Calendar',
    steps: [
      {
        title: 'Every Month — 7 Working Days After Payday: Staff Pension',
        detail:
          'Remit deducted 8% employee + 10% employer pension contributions to each staff member’s PFA (mandatory for 15+ staff; optional/good practice below).',
      },
      {
        title: 'Every Month — 10th of Next Month: Monthly PAYE Remittance',
        detail:
          'Remit employee PAYE deducted from prior month’s salaries to each employee’s **State of Residence IRS** (e.g., LIRS, FCT-IRS, OGIRS, KIRS).',
      },
      {
        title: 'Every Month — 21st of Next Month: VAT & WHT Returns',
        detail:
          'File monthly **VAT** (even Nil returns if registered) on TaxPro-Max AND remit deducted **Withholding Tax (WHT)** to FIRS/NRS (for corporate vendors) or State IRS (for individuals/Business Names).',
      },
      {
        title: 'Annual Q1–Q2 Deadlines: Jan 31 (Form H1) · Mar 31 (PIT) · Apr 1 (ITF) · Jun 30 (CIT)',
        detail:
          'File Employer Form H1 by Jan 31; Self-Employed/Individual Direct Assessment PIT & Form H3 by Mar 31; ITF by Apr 1 (if 5+ staff / ₦50M+); and Dec 31 year-end CIT returns by Jun 30 (plus annual CAC Returns!).',
      },
    ],
    exampleHeading: '2026 Nigeria SME Master Compliance Schedule',
    exampleIntro: 'Bookmark this exact table for your business year:',
    exampleRows: [
      { item: 'Staff Pension (PFA)', amount: '7 Working Days', note: 'Counted from monthly salary payday' },
      { item: 'Monthly PAYE', amount: '10th of Next Month', note: 'State IRS where each employee resides' },
      { item: 'Monthly VAT & WHT', amount: '21st of Next Month', note: 'TaxPro-Max (VAT & Corp WHT) + State IRS (Indiv. WHT)' },
      { item: 'Annual Employer PAYE (Form H1)', amount: 'January 31', note: 'Reconciles Jan–Dec employee pay & tax paid' },
      { item: 'Personal Income Tax (Direct Assessment)', amount: 'March 31', note: 'Freelancers, Business Names & Sole Traders' },
      { item: 'ITF Training Levy (If ≥5 staff or ₦50M+)', amount: 'April 1', note: '1% of annual payroll where applicable' },
      { item: 'Company Income Tax (Dec 31 Year-End)', amount: 'June 30', note: 'Within 6 months of accounting year-end (new firms: 18 mos / 6 mos rule)' },
    ],
    exampleTakeaway:
      'Set internal prep reminders 5 days BEFORE each date (5th for PAYE, 16th for VAT/WHT, Jan 20 for Form H1) so portal slowdowns never catch you.',
    mistakesHeading: 'Deadline traps in Nigeria',
    mistakes: [
      'Using June 30 automatically even when your company’s CAC accounting year-end is March 31 or September 30 (your CIT deadline is strictly 6 months after YOUR financial year-end!).',
      'Applying March 31 to Limited Companies (March 31 is PIT/Direct Assessment; CIT follows the 6-month accounting year-end rule).',
      'Missing newly incorporated company first-CIT deadline (within 18 months of incorporation or 6 months after first accounting period, whichever comes FIRST).',
    ],
    rovaHeading: 'Live deadline reminders built directly into RovaFlow',
    rovaParagraphs: [
      'RovaFlow’s **Tax Deadline Banner** and **Payroll Compliance Tracker** track every monthly and annual statutory date automatically—linking straight to the CSV schedule or filing wizard you need before the due date.',
    ],
    faqs: [
      {
        question: 'Can a company change its accounting year-end if June 30 is inconvenient?',
        answer:
          'Yes—companies can formally notify FIRS/NRS and CAC when changing an accounting date under statutory rules (note transitional assessment rules apply during a year-end change).',
      },
      {
        question: 'Are CAC Annual Returns due on the same day as CIT?',
        answer:
          'No—Business Names file CAC Annual Returns in their Jan–Jun window while Limited Companies generally file within 42 days after their Annual General Meeting (exempt in first 18 months of incorporation).',
      },
    ],
  },

  // 32. How to get tax relief or an amnesty in Nigeria
  {
    slug: 'how-to-get-tax-relief-penalty-waiver-or-amnesty-in-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'How do I get tax relief, a penalty waiver, or tax amnesty in Nigeria?',
    title: 'How to Get Tax Relief, a Penalty Waiver, or Voluntary Disclosure Relief in Nigeria',
    metaTitle: 'How to Get Tax Relief or Penalty Waivers in Nigeria (2026) | RovaFlow',
    metaDescription:
      'Need to cut your tax bill legally or resolve years of accumulated penalties in Nigeria? Learn every statutory relief (₦800k 0% PIT, Rent Relief, Pension, 0% Small Ltd CIT) and how discretionary penalty/interest waivers work.',
    keywords:
      'how to get tax relief in Nigeria, tax penalty waiver application FIRS LIRS, voluntary tax disclosure amnesty Nigeria, Rent Relief pension tax relief Nigeria',
    lastUpdated: 'December 18, 2026',
    readTime: '6 min read',
    directAnswer:
      'Reducing your tax burden in Nigeria legally works in two ways: (1) **Automatic Statutory Tax Reliefs** claimed directly in your returns—such as the **₦800,000 0% PIT band**, **Rent Relief (up to ₦500k)**, **8% Pension / 2.5% NHF / NHIS deductions**, **0% Small Company CIT**, and full **WREN business expenses**; and (2) **Penalty & Interest Waiver Applications**—when back penalties accrued, file all overdue returns cleanly first, settle undisputed principal tax (or propose an instalment plan), and submit a formal written application for **remission/waiver of penalties and interest** to FIRS/NRS or your State IRS.',
    conceptHeading: 'Why you don’t need a "national tax amnesty window" to lower unfair tax pain',
    conceptParagraphs: [
      'Years ago, Nigeria ran a temporary tax amnesty called VAIDS. Today, while broad blanket amnesties aren’t always open year-round, tax laws still give both **built-in statutory reliefs** (so low earners and small businesses legally owe far less than they think) AND **discretionary administrative waivers** when honest taxpayers voluntarily come forward to clean up back records.',
      'Revenue agencies rarely punish voluntary regularization nearly as harshly as evasion discovered during enforcement audits—provided you bring **clean financial statements** and cooperate proactively.',
    ],
    stepsHeading: 'Two practical paths: Everyday Tax Relief vs Resolving Old Penalties',
    steps: [
      {
        title: '1. Maximize Everyday Statutory Tax Reliefs (2026)',
        detail:
          'Claim verified **Rent Relief** (20% of rent, cap ₦500k/yr), **Pension (8%)**, **NHF / NHIS / Life Assurance**, **100% WREN business expenses**, **WHT Credit Notes**, and **0% Small Company CIT** if incorporated and eligible.',
      },
      {
        title: '2. Voluntary Regularization: Organize Back Years First',
        detail:
          'Before asking a tax office for mercy, convert missing years of bank statements into accurate Profit & Loss accounts—often proving your real principal tax across prior years was much smaller than portal defaults!',
      },
      {
        title: '3. Submit a Formal Written Waiver / Installment Request',
        detail:
          'File all outstanding returns, pay the verified principal tax (or request an installment plan), and submit a polite written application citing genuine mitigating factors for discretionary **penalty & interest remission**.',
      },
      {
        title: '4. Watch Official FIRS/NRS & State IRS Circulars',
        detail:
          'Whenever Federal or State authorities announce temporary interest/penalty waiver windows for MSMEs or transition periods, act before the closing cutoff date.',
      },
    ],
    exampleHeading: 'Summary of Lawful Tax Reliefs in Nigeria (2026)',
    exampleIntro: 'Check every relief before filing:',
    exampleRows: [
      { item: '₦800,000 Annual Tax-Free Band', amount: '0% PIT', note: 'Automatic on first ₦800k chargeable income' },
      { item: 'Residential Rent Relief', amount: 'Up to ₦500,000/yr', note: '20% of verified annual rent paid (with tenancy proof)' },
      { item: 'Approved PFA Pension + NHF + NHIS', amount: '100% Exempt', note: 'Deducted before computing personal income tax' },
      { item: 'Qualifying Small Limited Company', amount: '0% CIT + 0% Dev Levy', note: 'Must file annual accounts on time on TaxPro-Max' },
      { item: 'Back Penalties & Interest', amount: 'Discretionary Waiver App', note: 'Requires clean filing of arrears + written remission request' },
    ],
    exampleTakeaway:
      'Most Nigerian SMEs leave massive legal tax savings untouched simply because they don’t track expenses, pension, Rent Relief, or WHT credits.',
    mistakesHeading: 'Relief & waiver mistakes to avoid',
    mistakes: [
      'Asking a tax office to waive penalties BEFORE uploading the missing tax returns and financial accounts.',
      'Paying bribes verbally instead of applying cleanly for official portal waivers and Remita payment plans.',
      'Overlooking built-in **Tax Savings** (pension, rent relief, equipment capital allowances, WHT credit notes).',
    ],
    rovaHeading: 'Discover missed deductions automatically with RovaFlow Tax Savings Finder',
    rovaParagraphs: [
      'RovaFlow’s built-in **Tax Savings Finder** scans your ledger for overlooked deductions—including unclaimed Rent Relief, pension exemptions, WHT credit notes, and Small Company 0% reliefs—while our Bank Statement Engine lets you rebuild overdue back periods fast.',
    ],
    faqs: [
      {
        question: 'Can a small business get 100% tax relief if its turnover is small?',
        answer:
          'Qualifying incorporated small companies enjoy **0% CIT and 0% Development Levy**, while sole proprietors earning ≤ ₦800,000/yr chargeable profit pay **0% PIT**—provided returns are still filed accurately.',
      },
      {
        question: 'Does voluntary disclosure protect me from criminal tax prosecution?',
        answer:
          'Voluntarily regularizing unpaid filings with accurate financial accounts and genuine payment arrangements is standard administrative compliance practice—engage a qualified practitioner if multi-year back audits exist.',
      },
    ],
  },

  // 35. Tax on dividends and interest in Nigeria
  {
    slug: 'tax-on-dividends-savings-interest-and-investments-in-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'How are dividends, savings interest, T-bills, and investments taxed in Nigeria?',
    title: 'Tax on Dividends, Savings Interest, Treasury Bills & Bonds in Nigeria Explained',
    metaTitle: 'Tax on Dividends, Bank Interest & Treasury Bills in Nigeria (2026) | RovaFlow',
    metaDescription:
      'Understand investment taxes in Nigeria: 10% Withholding Tax on company dividends & bank savings interest (as final tax), why Federal Govt Treasury Bills & Bonds enjoy exemptions, and franked investment income.',
    keywords:
      'tax on dividends in Nigeria 10% WHT, savings account interest tax Nigeria, Treasury Bills tax exempt Nigeria, franked investment income Nigeria',
    lastUpdated: 'December 18, 2026',
    readTime: '5 min read',
    directAnswer:
      'In Nigeria, cash **company dividends** and **commercial bank savings/fixed-deposit interest** generally carry a **10% Withholding Tax (WHT)** deducted directly at source before hitting your account—which normally serves as **final tax** for Nigerian individuals (meaning you do not pay a second layer of PIT on that already-taxed dividend!). Meanwhile, interest on qualifying **Federal Government Treasury Bills & FGN Bonds** enjoys statutory income tax exemptions under Nigerian law.',
    conceptHeading: 'Why you don’t get taxed twice on NGX stock dividends or bank interest',
    conceptParagraphs: [
      'If you buy shares of a Nigerian bank on the NGX or hold shares in your own private Limited Company and receive a ₦500,000 dividend payout, you’ll notice **₦450,000** arrives in your bank account—because the paying company withheld **10% WHT (₦50,000)** and remitted it straight to revenue authorities.',
      'Under Nigerian law, that dividend counts as **Franked Investment Income**: for individuals (and companies redistributing dividends), the 10% WHT is treated cleanly as **final tax** so the same dividend isn’t stacked back on top of your salary PAYE to push you into a 24% bracket!',
    ],
    stepsHeading: 'How common Nigerian investments are taxed',
    steps: [
      {
        title: '1. NGX & Private Limited Company Dividends → 10% WHT (Final Tax)',
        detail:
          'Paying company deducts 10% WHT before crediting your bank (or CSCS/registrar). Treated as final tax—no additional PIT owed by individuals on those dividends.',
      },
      {
        title: '2. Bank Savings, Fixed Deposits & Money Market Interest → 10% WHT',
        detail:
          'Commercial banks and fintech savings vaults automatically withhold 10% WHT solely on the **interest earned** (never on your savings principal!).',
      },
      {
        title: '3. FGN Treasury Bills & Federal Government Bonds',
        detail:
          'Interest earned on Federal Government sovereign securities (FGN Bonds, Sukuk, Nigerian Treasury Bills) carries specific statutory tax-exempt status under applicable government debt exemption rules.',
      },
      {
        title: '4. Foreign Dividends & Foreign Brokerage Interest (e.g., US Stocks)',
        detail:
          'Dividends from US/foreign brokerages may suffer foreign source withholding abroad (e.g., 30% US WHT on non-treaty accounts); record net receipts accurately under worldwide rules if remitted/resident.',
      },
    ],
    exampleHeading: 'Tax treatment across popular Nigerian investment assets',
    exampleIntro: 'Check what hits your account vs what is taxed:',
    exampleRows: [
      { item: 'NGX / Ltd Company Dividend (₦100,000)', amount: '₦10,000 (10% WHT)', note: 'Deducted at source; final tax for individuals' },
      { item: 'Fixed Deposit / Bank Interest (₦100,000)', amount: '₦10,000 (10% WHT)', note: 'Applies to interest earned ONLY, never principal' },
      { item: 'FGN Bonds / Sovereign T-Bills', amount: 'Exempt Rules', note: 'Statutory sovereign securities tax exemption applies' },
      { item: 'Re-Sold Investment Property / Shares Profit', amount: 'CGT Rules Apply', note: 'Check Capital Gains thresholds on profit above cost' },
    ],
    exampleTakeaway:
      'Keep registrar dividend warrants and bank interest certificates so already-taxed dividends aren’t accidentally double-counted on your PIT form.',
    mistakesHeading: 'Investment tax mistakes Nigerians make',
    mistakes: [
      'Stacking already-WHT-taxed dividends back into taxable salary/business revenue during manual PIT filing (paying tax twice!).',
      'Withdrawing profits from your own Limited Company via "informal cash transfers" instead of formal payroll salary or declared dividends (with 10% WHT).',
    ],
    rovaHeading: 'Keep dividends, interest, and owner drawings separate in RovaFlow',
    rovaParagraphs: [
      'RovaFlow’s Chart of Accounts tracks **Dividend Payouts, Interest Income, and Owner Equity Drawings** distinctly from daily business sales—so your Profit & Loss and tax filings stay crisp and double-tax free.',
    ],
    faqs: [
      {
        question: 'If my Small Limited Company pays me a dividend, does the company still deduct 10% dividend WHT?',
        answer:
          'Check current NTA 2025 small-company dividend withholding thresholds and exemptions with your accountant—generally corporate dividend distributions follow formal resolution and WHT rules unless covered by small-company exemptions.',
      },
      {
        question: 'Do PiggyVest or Cowrywise mutual funds get taxed?',
        answer:
          'Fixed-income/money-market funds typically manage underlying instrument exemptions or deduct applicable statutory WHT on taxable corporate interest/distributions at fund level—verify your annual fund tax statement.',
      },
    ],
  },

  // 36. Tax when selling land or a house in Nigeria
  {
    slug: 'tax-when-selling-land-or-a-house-in-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'What taxes apply when selling land or a house in Nigeria?',
    title: 'Tax When Selling Land or a House in Nigeria: CGT, Home Exemption, Stamp Duty & Consent',
    metaTitle: 'Taxes When Selling Land or a House in Nigeria (2026 Property Guide) | RovaFlow',
    metaDescription:
      'Selling land, an apartment, or a commercial building in Lagos, Abuja, or anywhere in Nigeria? Learn Capital Gains Tax on net profit, Principal Residence exemption, Stamp Duty, and Governor’s Consent fees.',
    keywords:
      'tax when selling land or house in Nigeria, Capital Gains Tax real estate Nigeria, principal residence CGT exemption Nigeria, stamp duty Governor consent Lagos',
    lastUpdated: 'December 18, 2026',
    readTime: '6 min read',
    directAnswer:
      'When selling land or a building in Nigeria, the seller’s primary tax question is **Capital Gains Tax (CGT)** on the **net profit** (selling price minus original buy cost, documented renovation costs, and legal/agency selling fees)—unless the sale qualifies for the **sole Principal Private Residence (owner-occupied home) exemption**. Meanwhile, the buyer typically budgets for **Stamp Duty, Governor’s Consent / Perfection fees, and Registration charges** at the State Land Registry (and note: full-time property developers flipping houses as trade stock pay **CIT/PIT** on trading profits rather than CGT).',
    conceptHeading: 'Why keeping your original purchase Deed & building receipts saves millions',
    conceptParagraphs: [
      'Suppose you bought a plot in Sangotedo in 2019 for **₦8,000,000**, spent **₦3,000,000** sand-filling, fencing, and obtaining survey/title perfection, and sold it in 2026 for **₦22,000,000**. You did NOT make ₦22M profit—your gain after documented costs and 5% agency fees (₦1.1M) is **₦9,900,000**.',
      'Crucially, if the property sold is the **one home you genuinely live in as your personal residence** (not a rental investment or commercial flipping plot), Nigerian law provides a clear **Principal Private Residence exemption**!',
    ],
    stepsHeading: 'Real estate tax checklist before closing a Nigerian land or house sale',
    steps: [
      {
        title: '1. Confirm if the house qualifies as your Principal Private Residence',
        detail:
          'Selling your sole owner-occupied residential home (within statutory curtilage limits) qualifies for CGT exemption—keep utility bills and residency proof.',
      },
      {
        title: '2. Assemble full Cost Basis proof for investment land or second properties',
        detail:
          'Collect original Deed of Assignment, bank transfer proof of original purchase, receipted fence/construction bills, survey fees, and broker/legal closing invoices.',
      },
      {
        title: '3. Distinguish Investor Sale (CGT) vs Property Flipping Business (CIT/PIT)',
        detail:
          'Buying land/houses regularly to develop and resell as your main trade is real-estate trading revenue (subject to CIT/PIT on profit), whereas disposing of a long-term capital property falls under CGT.',
      },
      {
        title: '4. Agree in writing who pays Stamp Duty & Governor’s Consent (normally Buyer)',
        detail:
          'In Nigerian property conveyancing, Stamp Duty and State Land Registry Governor’s Consent/Registration fees are customarily borne by the purchaser unless contracted otherwise.',
      },
    ],
    exampleHeading: 'Worked example: Selling an investment plot vs personal family home',
    exampleIntro: 'Seeing how exemptions and cost deductions work in practice:',
    exampleRows: [
      { item: 'Selling Sole Owner-Occupied Residence', amount: 'Exempt (Principal Home)', note: 'Protected under Principal Private Residence relief' },
      { item: 'Investment Land Sold for ₦20M (Bought ₦10M + ₦2M Fence/Agent)', amount: 'Net Gain = ₦8M', note: 'CGT applies ONLY to ₦8M gain, never ₦20M gross' },
      { item: 'Property Development Company Building 10 Flats for Sale', amount: 'CIT / PIT Trading Profit', note: 'Assessed as regular corporate/business income' },
    ],
    exampleTakeaway:
      'Never sign a Deed of Assignment inflating or under-stating consideration falsely—keep true purchase and renovation invoices so tax computation is cleanly protected.',
    mistakesHeading: 'Real estate tax mistakes in Nigeria',
    mistakes: [
      'Paying informal cash to artisans during building renovation without keeping material/transfer records—losing millions in deductible cost basis on later resale.',
      'Assuming every property sale pays tax on total selling price instead of net gain.',
      'Forgetting that commercial property companies owe **10% WHT / CIT/VAT considerations** differently from an individual selling one personal home.',
    ],
    rovaHeading: 'Track real-estate project costs and fixed assets in RovaFlow',
    rovaParagraphs: [
      'Whether you hold investment buildings on your company **Fixed Assets Register** or manage property development projects with stage-by-stage cement, iron-rod, and artisan contractor expenses, RovaFlow tracks every naira of acquisition and improvement cost automatically.',
    ],
    faqs: [
      {
        question: 'Is land and building sales subject to 7.5% VAT in Nigeria?',
        answer:
          'Land and residential buildings carry exempt VAT treatment under Nigerian VAT law—though related agency brokerage fees, legal services, and commercial construction contracts have separate VAT rules.',
      },
      {
        question: 'What if I sell inherited family land?',
        answer:
          'Verify inheritance probate/vesting valuation and applicable CGT exemption/cost-basis rules with a Nigerian real estate lawyer or tax practitioner before closing.',
      },
    ],
  },

  // 38. Double taxation agreements Nigeria has with other countries
  {
    slug: 'double-taxation-agreements-nigeria-has-with-other-countries',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'What Double Taxation Agreements (DTAs) does Nigeria have with other countries?',
    title: 'Double Taxation Agreements (DTAs) Nigeria Has With Other Countries (How Relief Works)',
    metaTitle: 'Nigeria Double Taxation Agreements (DTAs): List & How Relief Works | RovaFlow',
    metaDescription:
      'Working cross-border or investing between Nigeria and the UK, Canada, South Africa, France, Netherlands, China, or UAE/Europe? Learn how Nigeria’s Double Taxation Agreements prevent paying full income tax twice.',
    keywords:
      'Double Taxation Agreements Nigeria countries list, DTA Nigeria UK Canada South Africa, avoid double tax remote work dividends Nigeria',
    lastUpdated: 'December 18, 2026',
    readTime: '6 min read',
    directAnswer:
      'Nigeria maintains active **Double Taxation Agreements (DTAs)** with several major partner countries—including the **United Kingdom, Canada, France, the Netherlands, Belgium, Pakistan, Romania, South Africa, China, Czech Republic, Philippines, Slovakia, Spain, and Singapore** (among ratified/gazetted treaty partners). These treaties prevent the exact same income from being taxed at full domestic rates twice, by allocating taxing rights (via tie-breaker residency rules), capping cross-border Withholding Tax rates on dividends/interest/royalties, and granting **Foreign Tax Credits** for tax legitimately paid in the treaty partner country.',
    conceptHeading: 'How Nigeria prevents cross-border double taxation',
    conceptParagraphs: [
      'Cross-border founders, diaspora investors, and remote contractors often worry: *"If UK or South African tax was already deducted on income derived there, will Nigeria charge me full tax a second time?"* Double Taxation Agreements (DTAs) exist precisely to stop two countries from taxing the same naira twice.',
      'Even where a partner country (such as the **United States**) does NOT have a full ratified bilateral income tax treaty in force with Nigeria, domestic foreign tax credit or deduction reliefs and **non-resident exclusions** (for genuine diaspora living outside Nigeria 183+ days/year) still prevent ordinary foreign salaries from being double-taxed.',
    ],
    stepsHeading: 'How individuals and companies use Nigerian DTA protections properly',
    steps: [
      {
        title: '1. Confirm Tax Residency Tie-Breaker Rules First',
        detail:
          'If both Nigeria and a treaty country (e.g., UK or Canada) claim you as tax resident in the same year, the DTA’s **permanent home / center of vital interests / habitual abode** test assigns primary residency to ONE country.',
      },
      {
        title: '2. Obtain a Certificate of Tax Residence Before Cross-Border Invoicing',
        detail:
          'To claim reduced treaty WHT rates (on corporate dividends, interest, or royalties between treaty partners), the recipient provides an official Tax Residency Certificate issued by their home revenue authority.',
      },
      {
        title: '3. Collect Official Foreign Tax Deduction Receipts',
        detail:
          'You cannot claim foreign tax credit using an Excel note—always save official foreign tax withholding certificates / assessment receipts showing exact tax paid abroad.',
      },
      {
        title: '4. Consult a Cross-Border Tax Practitioner for Treaty Claims',
        detail:
          'Ratification and domestic gazetting status of newer bilateral treaties evolve; always confirm your specific treaty article with a Nigerian chartered tax practitioner before filing.',
      },
    ],
    exampleHeading: 'Common Cross-Border Scenarios for Nigerians',
    exampleIntro: 'Notice the difference between treaty partners, diaspora status, and non-treaty countries:',
    exampleRows: [
      { item: 'UK / Canada / South Africa Resident Working Locally There', amount: 'DTA Protected', note: 'Non-resident diaspora foreign salaries are NOT taxed by Nigeria' },
      { item: 'UK / France / Netherlands / China Investor Receiving NG Dividends', amount: 'Treaty WHT Caps', note: 'Eligible treaty rates require Tax Residency Certificate' },
      { item: 'Lagos Resident Freelancing for a US Firm (No US–NG Treaty)', amount: 'Resident PIT Applies', note: 'Nigeria taxes resident income; submit W-8BEN abroad to avoid unnecessary 30% US backup withholding on non-US work!' },
    ],
    exampleTakeaway:
      'For remote Nigerians working for US companies, filing a simple **W-8BEN** form with your US client proves you performed the work outside the United States—stopping automatic 30% US IRS withholding cleanly.',
    mistakesHeading: 'Cross-border tax mistakes Nigerians make',
    mistakes: [
      'Freelancing from Lagos for a US startup and failing to sign **W-8BEN**—losing 30% of cash to US withholding unnecessarily.',
      'Assuming a signed treaty memo on the news is immediately enforceable before checking domestic ratification/gazetting.',
      'Losing official tax certificates paid abroad when trying to claim credits.',
    ],
    rovaHeading: 'Keep clean multi-currency records ready for cross-border accountants',
    rovaParagraphs: [
      'RovaFlow exports clean USD/GBP/EUR invoices alongside complete Naira-ledger P&L statements and supporting document archives—giving cross-border CPAs and CIT/PIT tax advisors everything needed in minutes.',
    ],
    faqs: [
      {
        question: 'Does Nigeria have a Double Taxation Agreement with the United States?',
        answer:
          'Nigeria does not currently operate a comprehensive ratified bilateral income tax treaty with the United States—which is why Nigerian remote workers billing US clients file **IRS Form W-8BEN** (showing work is performed physically in Nigeria) to prevent unnecessary US withholding before reporting PIT cleanly in Nigeria.',
      },
      {
        question: 'If I am a UK resident owning rental property in Lagos, which country taxes the Lagos rent first?',
        answer:
          'Under international treaty rules and the UK–Nigeria DTA, immovable real estate income is taxed first in the country where the property physically sits (Nigeria)—and your UK Self Assessment grants foreign tax credit relief for Nigerian tax properly paid.',
      },
    ],
  },

  // 40. NRS vs FIRS: which tax office do I deal with?
  {
    slug: 'nrs-vs-firs-which-tax-office-do-i-deal-with-in-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'NRS vs FIRS vs State IRS: which tax office do I deal with in Nigeria?',
    title: 'NRS vs FIRS vs State IRS: Which Tax Office Do I Deal With in Nigeria? (2026 Clear Map)',
    metaTitle: 'NRS vs FIRS vs State IRS in Nigeria: Which Tax Office Do You Use? | RovaFlow',
    metaDescription:
      'Confused by FIRS transitioning to Nigeria Revenue Service (NRS) alongside Lagos LIRS, FCT-IRS, and other State IRS offices? See the exact 2026 map showing which portal and authority handles CIT, VAT, PIT, PAYE & WHT.',
    keywords:
      'NRS vs FIRS Nigeria, Nigeria Revenue Service vs LIRS State IRS, which tax office do I deal with Nigeria, TaxPro-Max NRS 2026',
    lastUpdated: 'December 18, 2026',
    readTime: '5 min read',
    directAnswer:
      'In Nigeria’s 2026 tax system, **FIRS (Federal Inland Revenue Service)** transitions into the unified **Nigeria Revenue Service (NRS)** as Nigeria’s **Federal** tax agency—handling **Company Income Tax (CIT)** for Limited Companies, **VAT**, **Development Levy**, and **Corporate Withholding Tax (WHT)** via **TaxPro-Max**. Meanwhile, **State Internal Revenue Services** (such as **LIRS** in Lagos, **FCT-IRS** in Abuja, **KIRS** in Kano, and **OGIRS** in Ogun) remain separate state authorities handling **Personal Income Tax (PIT Direct Assessment)**, **Staff PAYE**, and **Individual/Business Name WHT**.',
    conceptHeading: 'Two main tiers—and why knowing the split stops wasted trips and wrong payments',
    conceptParagraphs: [
      'A classic Nigerian business mistake is walking into a Lagos LIRS office to ask about VAT, or logging onto TaxPro-Max trying to remit employee PAYE for Lagos workers! Even after the transition from **FIRS** to the modernized **Nigeria Revenue Service (NRS)**, Nigeria’s constitutional split between **Federal taxes** and **State taxes** stays crystal clear.',
      'Your TIN and portal depend strictly on *which tax* you are filing: Federal corporate/consumption taxes stay on **NRS / TaxPro-Max**, while State personal/employee taxes stay on your **State IRS portal** (such as `etax.lirs.net`).',
    ],
    stepsHeading: 'Quick rule of thumb: Federal (NRS / formerly FIRS) vs State IRS',
    steps: [
      {
        title: 'Deal with NRS (formerly FIRS · TaxPro-Max) for Federal Taxes',
        detail:
          'Limited Liability Company **CIT**, monthly **VAT (7.5%)**, Corporate **Development Levy**, and **WHT deducted from Limited Companies (Ltd)**.',
      },
      {
        title: 'Deal with Your State IRS (e.g., LIRS, FCT-IRS, KIRS, OGIRS) for Personal & Staff Taxes',
        detail:
          'Employee **Monthly PAYE** & Annual **Form H1**, Freelancer/Business Name **PIT (Direct Assessment)**, **WHT deducted from Individuals/Landlords/Business Names**, and State Development/Consumption levies.',
      },
      {
        title: 'Deal with CAC (Corporate Affairs Commission) for Registry Updates',
        detail:
          'Company name registration, director updates, and **CAC Annual Returns**—handled purely at `cac.gov.ng`, separate from both NRS and State IRS.',
      },
      {
        title: 'FCT Abuja Exception to Know',
        detail:
          'In Abuja, **FCT-IRS** handles Abuja residents’ PIT & staff PAYE (just like a State IRS), while **NRS** handles Federal CIT and VAT.',
      },
    ],
    exampleHeading: 'Nigeria Tax Authority Cheat Sheet (2026)',
    exampleIntro: 'Check who owns every filing before generating a payment bill:',
    exampleRows: [
      { item: 'Company Income Tax (CIT) & Dev Levy', amount: 'NRS (Federal)', note: 'Formerly FIRS · Filed on TaxPro-Max' },
      { item: 'Value Added Tax (VAT 7.5%)', amount: 'NRS (Federal)', note: 'Filed monthly by 21st on TaxPro-Max' },
      { item: 'WHT Deducted From a Limited Company', amount: 'NRS (Federal)', note: 'Remitted federally to vendor’s corporate TIN' },
      { item: 'WHT Deducted From an Individual / Business Name', amount: 'State IRS', note: 'Remitted to the payee’s State of Residence IRS' },
      { item: 'Monthly Staff PAYE, Form H1 & PIT', amount: 'State IRS', note: 'e.g., LIRS, FCT-IRS, OGIRS, KIRS, RIRS' },
      { item: 'CAC Business Name / Ltd Annual Returns', amount: 'CAC Portal', note: 'Corporate registry maintenance, not tax' },
    ],
    exampleTakeaway:
      'Think of NRS as your updated Federal tax authority (replacing the FIRS name/mandate), while your State IRS continues collecting all Personal Income Tax and employee PAYE.',
    mistakesHeading: 'Authority confusion mistakes SMEs make',
    mistakes: [
      'Paying individual landlord rent WHT into TaxPro-Max (NRS) instead of the landlord’s State IRS.',
      'Assuming a Business Name (BN) must file annual Company Income Tax on TaxPro-Max (only Ltd/RC companies file CIT; Business Names file PIT with State IRS!).',
      'Searching for Lagos State e-Tax on FIRS/NRS portals.',
    ],
    rovaHeading: 'Every Nigerian authority mapped automatically inside RovaFlow',
    rovaParagraphs: [
      'RovaFlow routes every tax workflow to the exact right authority automatically—CIT & VAT tools target **NRS TaxPro-Max**, while PIT, PAYE Form H1, and State Tax Guides map across **all 36 States + FCT Abuja** inside one clear Tax & Compliance Hub.',
    ],
    faqs: [
      {
        question: 'Do I have to apply for a brand-new TIN because FIRS transitioned to NRS?',
        answer:
          'No—existing valid JTB and corporate TINs carry over seamlessly under Nigeria’s unified tax administration framework.',
      },
      {
        question: 'If I run a Business Name (BN) above the VAT threshold, do I deal with BOTH NRS and my State IRS?',
        answer:
          'Yes! Your Personal Income Tax (PIT) and staff PAYE stay with your **State IRS**, while monthly **VAT** (since VAT is a Federal tax) is filed with **NRS** via TaxPro-Max.',
      },
    ],
  },
];
