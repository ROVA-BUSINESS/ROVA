import type { BlogArticleDef } from './blogTypes';

export const BLOG_NIGERIAN_TAX_COMPLIANCE_ARTICLES: BlogArticleDef[] = [
  // 16. What Is Company Income Tax (CIT), and Which Nigerian Businesses Must Pay It?
  {
    slug: 'what-is-company-income-tax-cit-which-nigerian-businesses-pay-it',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'What is Company Income Tax (CIT), and which Nigerian businesses must pay it?',
    title: 'What Is Company Income Tax (CIT), and Which Nigerian Businesses Must Pay It?',
    metaTitle: 'What Is Company Income Tax (CIT) in Nigeria? (2026 Rules) | RovaFlow',
    metaDescription:
      'Complete 2026 guide to Nigerian Company Income Tax (CIT): why Limited Companies (Ltd/PLC) file with FIRS/NRS while Business Names do not, small-company 0% CIT exemption, and deadlines.',
    keywords:
      'what is Company Income Tax Nigeria, CIT rate Nigeria 2026, which businesses pay CIT Nigeria, TaxPro-Max CIT filing',
    lastUpdated: 'December 16, 2026',
    readTime: '6 min read',
    directAnswer:
      'Company Income Tax (CIT) is a federal tax levied on the annual taxable profits of Limited Liability Companies (Ltd and PLC) incorporated in Nigeria or deriving profits in Nigeria, administered by FIRS / NRS via TaxPro-Max. Business Names, sole proprietors, and partnerships do NOT pay CIT (they pay Personal Income Tax). Qualifying small Limited Companies pay 0% CIT under 2026 thresholds, though annual filing remains mandatory.',
    conceptHeading: 'Who pays Company Income Tax vs who does not',
    conceptParagraphs: [
      'Company Income Tax (CIT) applies strictly to incorporated corporate entities—businesses registered with CAC as Limited Liability Companies ("Ltd", "Limited", or "PLC"). Because an incorporated company is a separate legal person from its owners, the company calculates its own revenue, deducts allowable operating costs and capital allowances, and files corporate returns with the federal revenue service.',
      'Under Nigeria’s 2026 tax framework (Nigeria Tax Act 2025), qualifying small companies enjoy 0% CIT to help SMEs reinvest profits and scale—unlike medium and large companies whose corporate profits face standard CIT and Development Levy obligations.',
    ],
    stepsHeading: 'What every Nigerian Limited Company must do for CIT compliance',
    steps: [
      {
        title: 'Confirm whether you are an RC (Ltd) entity',
        detail:
          'If your CAC registration starts with "RC" (Private or Public Limited Company), CIT applies. If your certificate starts with "BN" (Business Name), you file Personal Income Tax instead.',
      },
      {
        title: 'Keep double-entry financial statements all year',
        detail:
          'CIT filings on TaxPro-Max require a balanced Profit & Loss account, Balance Sheet (Statement of Financial Position), and tax computation adjustments.',
      },
      {
        title: 'Check small-company turnover and asset thresholds',
        detail:
          'Small companies qualifying under statutory limits pay 0% CIT, while larger companies apply standard corporate rates plus applicable levies.',
      },
      {
        title: 'File on TaxPro-Max within 6 months of financial year-end',
        detail:
          'Existing companies file within 6 months after accounting year-end (June 30 for December 31 year-ends); new companies file within 18 months of incorporation or 6 months of first year-end, whichever is earlier.',
      },
    ],
    exampleHeading: '2026 CIT structure by business type',
    exampleIntro: 'Quick check of CIT applicability in Nigeria:',
    exampleRows: [
      { item: 'Small Limited Company (Qualifying)', amount: '0% CIT', note: 'Must still file annual return + financial statements' },
      { item: 'Standard / Large Limited Company', amount: '27.5% – 30% CIT', note: 'Plus applicable Development Levy on assessable profit' },
      { item: 'CAC Business Name (BN)', amount: 'Not Applicable', note: 'Files Personal Income Tax with State IRS instead' },
      { item: 'Freelancer / Sole Trader', amount: 'Not Applicable', note: 'Files Personal Income Tax with State IRS instead' },
    ],
    exampleTakeaway:
      'Incorporating a Limited Company gives you liability protection and 0% small-company CIT relief—as long as you file accurate accounts on time.',
    mistakesHeading: 'Common CIT mistakes Nigerian Limited Companies make',
    mistakes: [
      'Believing small companies with 0% CIT rate can skip annual TaxPro-Max returns.',
      'Confusing gross revenue with taxable profit when preparing CIT self-assessments.',
      'Mixing founder personal expenses into company accounts without director loan or salary classification.',
    ],
    rovaHeading: 'Prepare CIT statements and schedules smoothly with RovaFlow',
    rovaParagraphs: [
      'RovaFlow includes a full NRS Company Income Tax (CIT) Filing Wizard alongside an IFRS-aligned General Ledger, Trial Balance, Profit & Loss, Balance Sheet, Cash Flow, and Financial Notes.',
      'Your figures stay audit-ready all year—with optional FIRS/NRS filing assistance available at ₦5,000 per return.',
    ],
    faqs: [
      {
        question: 'When is Company Income Tax due if my financial year ends December 31?',
        answer:
          'Your annual CIT return and audited/financial statements are due by June 30 of the following year on FIRS/NRS TaxPro-Max.',
      },
      {
        question: 'Can I deduct director salary when calculating company profit for CIT?',
        answer:
          'Yes—reasonable, documented director/staff salaries paid through payroll (with appropriate PAYE remitted) are legitimate business expenses.',
      },
    ],
  },

  // 17. What Is VAT in Nigeria, and Should Small Businesses Charge Customers VAT?
  {
    slug: 'what-is-vat-in-nigeria-should-small-businesses-charge-vat',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'What is VAT in Nigeria, and should small businesses charge customers VAT?',
    title: 'What Is VAT in Nigeria, and Should Small Businesses Charge Customers VAT?',
    metaTitle: 'What Is VAT in Nigeria & Should Small Businesses Charge It? (2026) | RovaFlow',
    metaDescription:
      'Plain-English guide to Nigeria’s 7.5% Value Added Tax (VAT): how output minus input VAT works, small-business VAT exemptions, exempt food/medical items, and monthly 21st deadline.',
    keywords:
      'what is VAT in Nigeria 7.5, should small businesses charge VAT in Nigeria, VAT threshold Nigeria 2026, monthly VAT return TaxPro-Max',
    lastUpdated: 'December 16, 2026',
    readTime: '6 min read',
    directAnswer:
      'Value Added Tax (VAT) is a 7.5% consumption tax added to taxable goods and services in Nigeria, collected by businesses for the government and filed monthly by the 21st of the following month. Small businesses below the statutory VAT turnover threshold—and businesses selling VAT-exempt essentials like basic unprocessed food, medical items, and educational materials—do NOT need to charge customers VAT.',
    conceptHeading: 'How VAT actually works (and why VAT is never your profit or cost)',
    conceptParagraphs: [
      'When VAT-registered businesses sell taxable items, they add 7.5% VAT to the customer’s invoice (**Output VAT**). When they buy business inputs or inventory from VAT-registered suppliers, they pay 7.5% VAT (**Input VAT**). Under Nigeria’s modernized VAT rules, you only remit Output VAT minus allowable Input VAT—and Input VAT recovery extends broadly to business services and assets.',
      'Crucially, if your business is below the statutory small-business VAT threshold, you should NOT charge customers VAT unless you have formally opted into VAT registration—charging VAT without authority and keeping it is illegal.',
    ],
    stepsHeading: 'How to handle VAT cleanly in your Nigerian business',
    steps: [
      {
        title: '1. Verify whether your annual turnover requires VAT registration',
        detail:
          'Track your trailing 12-month sales continuously so you register before crossing the statutory small-business VAT threshold.',
      },
      {
        title: '2. Check if your products are VAT-exempt or zero-rated',
        detail:
          'Basic food items, medical/pharmaceutical products, educational books/materials, and exported services enjoy exemptions or 0% treatment under Nigerian VAT law.',
      },
      {
        title: '3. Show 7.5% VAT clearly on invoices when registered',
        detail:
          'Never hide VAT inside one lump-sum line item—display Subtotal, 7.5% VAT, and Invoice Total separately alongside your TIN.',
      },
      {
        title: '4. File monthly VAT returns by the 21st',
        detail:
          'Even if a VAT-registered business made zero taxable sales in a month, submit a monthly Nil VAT return by the 21st to prevent late penalties.',
      },
    ],
    exampleHeading: 'Monthly VAT remittance calculation example (registered SME)',
    exampleIntro:
      'Assume a registered supplier sells ₦2,000,000 of vatable office equipment and pays ₦800,000 for vatable stock inputs:',
    exampleRows: [
      { item: 'Taxable Sales (Subtotal)', amount: '₦2,000,000', note: 'Business revenue before VAT' },
      { item: 'Output VAT Charged (7.5%)', amount: '₦150,000', note: 'Collected from customers' },
      { item: 'Input VAT Paid on Stock (7.5% of ₦800k)', amount: '-₦60,000', note: 'Backed by valid VAT invoices' },
      { item: 'Net VAT Remitted to NRS / FIRS', amount: '₦90,000', note: 'Output VAT minus Input VAT (due 21st)' },
    ],
    exampleTakeaway:
      'VAT passes through your business cleanly when you separate Output VAT collected from Input VAT paid.',
    mistakesHeading: 'Common Nigerian VAT mistakes',
    mistakes: [
      'Small businesses below the VAT threshold illegally charging 7.5% VAT on receipts without registering or remitting.',
      'Treating collected 7.5% VAT as profit and spending it before the 21st remittance date.',
      'Forgetting to file a monthly Nil VAT return in slow months after VAT registration.',
    ],
    rovaHeading: 'Automated 7.5% VAT tracking on every invoice and ledger entry',
    rovaParagraphs: [
      'RovaFlow lets you toggle 7.5% VAT per invoice or bill when applicable, automatically separates Output VAT and recoverable Input VAT in your General Ledger, and computes monthly net VAT payable inside the Tax Hub.',
      'You always know what belongs to your business versus what is held for the 21st remittance.',
    ],
    faqs: [
      {
        question: 'When is the monthly VAT filing deadline in Nigeria?',
        answer:
          'Monthly VAT returns and payments are due on or before the 21st day of the month following the transaction month.',
      },
      {
        question: 'If my business is VAT-exempt, can I still get penalized if I mistakenly registered for VAT?',
        answer:
          'Once a business is actively registered for VAT, monthly returns (even Nil returns) are expected until officially deregistered or confirmed exempt—check your TaxPro-Max status.',
      },
    ],
  },

  // 18. What Is Withholding Tax (WHT), and Why Is Money Deducted From My Payment?
  {
    slug: 'what-is-withholding-tax-wht-why-money-deducted-from-payment-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'What is Withholding Tax (WHT), and why is money deducted from my payment?',
    title: 'What Is Withholding Tax (WHT), and Why Is Money Deducted From My Payment?',
    metaTitle: 'What Is Withholding Tax (WHT) in Nigeria? (Deductions & Credit Notes) | RovaFlow',
    metaDescription:
      'Understand Withholding Tax (WHT) in Nigeria: why corporate clients deduct 2%–10% from invoices, why it is an advance tax credit (not an extra tax), small-business WHT exemptions, and credit notes.',
    keywords:
      'what is Withholding Tax WHT Nigeria, why client deducted WHT from invoice Nigeria, WHT credit note TaxPro-Max, small business WHT exemption Nigeria',
    lastUpdated: 'December 16, 2026',
    readTime: '6 min read',
    directAnswer:
      'Withholding Tax (WHT) is NOT a separate additional tax—it is an advance income tax deduction (usually 2% to 10%) taken at source when a corporate client, government agency, or eligible entity pays you for contracts, consultancy, services, rent, or dividends. The client remits that deducted amount to FIRS/NRS or State IRS in your name and TIN, generating a WHT Credit Note you use to reduce your annual CIT or PIT bill.',
    conceptHeading: 'Why your client paid you 95% or 90% instead of 100%',
    conceptParagraphs: [
      'Many new Nigerian freelancers and agency owners get shocked when they send a ₦1,000,000 invoice to a bank or corporate buyer and receive ₦950,000 or ₦900,000 in their bank account. Under Nigerian tax law, corporate buyers are legally mandated as collection agents to withhold a percentage at source and remit it to the revenue authority.',
      'Updated WHT regulations also protect genuine small businesses: qualifying small businesses with a valid TIN and lower monthly transaction values enjoy targeted WHT exemptions on eligible supply contracts, while suppliers WITHOUT a TIN risk double the normal deduction rate!',
    ],
    stepsHeading: 'How to protect your money whenever WHT is deducted',
    steps: [
      {
        title: '1. Always put your correct TIN on every invoice',
        detail:
          'Corporate finance teams link WHT remittances directly to your TIN. Without a TIN, you risk higher deduction rates and cannot claim your credit.',
      },
      {
        title: '2. Request your WHT Credit Note / TaxPro-Max receipt',
        detail:
          'Follow up with the client’s finance department 2–4 weeks after payment (after the 21st remittance deadline) to obtain your WHT Credit Note number.',
      },
      {
        title: '3. Record the deduction properly—do NOT mark it as a discount or bad debt',
        detail:
          'Record full invoice value as revenue and book the withheld portion as "WHT Receivable / Advance Tax Credit" so it offsets your year-end CIT or PIT.',
      },
      {
        title: '4. Remit WHT when YOU deduct from contractors or landlords',
        detail:
          'If your company pays rent or hires consultants/contractors where WHT applies, deduct the applicable rate and remit by the 21st to FIRS/NRS (for Ltd vendors) or State IRS (for individuals/Business Names).',
      },
    ],
    exampleHeading: 'Worked example: ₦1,000,000 service invoice with 5% WHT deducted',
    exampleIntro: 'How WHT flows into cash and year-end tax savings:',
    exampleRows: [
      { item: 'Gross Invoice Amount', amount: '₦1,000,000', note: 'Full revenue recognized on P&L' },
      { item: 'Less: 5% WHT Deducted by Client', amount: '-₦50,000', note: 'Advance tax remitted in your TIN' },
      { item: 'Cash Paid to Your Bank', amount: '₦950,000', note: 'Net settlement received' },
      { item: 'Year-End Benefit', amount: '₦50,000 Tax Credit', note: 'Offsets your annual PIT or CIT bill' },
    ],
    exampleTakeaway:
      'WHT is your advance tax money already sitting with government—collecting your WHT Credit Note lets you avoid paying tax twice.',
    mistakesHeading: 'Costly WHT mistakes SMEs make',
    mistakes: [
      'Never asking corporate clients for WHT Credit Notes and losing years of advance tax credits.',
      'Recording only the ₦950,000 cash received and forgetting to track the ₦50,000 credit on the balance sheet.',
      'Remitting contractor WHT to FIRS when the contractor is an individual/Business Name (which goes to State IRS) or vice versa.',
    ],
    rovaHeading: 'Track WHT deducted and WHT payable inside RovaFlow',
    rovaParagraphs: [
      'RovaFlow’s Tax Hub includes a dedicated Withholding Tax (WHT) Schedule generator that separates Federal (FIRS/NRS) corporate WHT from State IRS individual/Business Name WHT, alongside clean credit tracking on invoices.',
      'Your accountant or RovaFlow’s optional tax filing service has every naira of advance credit ready when filing annual CIT or PIT.',
    ],
    faqs: [
      {
        question: 'Can a small business exempt from 0% CIT get a refund or credit on WHT?',
        answer:
          'Even for small businesses, keeping valid WHT credit notes ensures full reconciliation on TaxPro-Max or State IRS profiles and offsets future or other income tax liabilities.',
      },
      {
        question: 'When is WHT remittance due when I deduct it from a vendor or landlord?',
        answer:
          'WHT deducted during a month must be remitted by the 21st of the following month to FIRS/NRS (for Limited Companies) or State IRS (for individuals/Business Names).',
      },
    ],
  },

  // 19. What Is the Difference Between Personal Income Tax and Company Income Tax?
  {
    slug: 'personal-income-tax-vs-company-income-tax-in-nigeria-2026-guide',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'What is the difference between Personal Income Tax and Company Income Tax?',
    title: 'Personal Income Tax vs Company Income Tax in Nigeria: Complete 2026 Breakdown',
    metaTitle: 'Personal Income Tax vs Company Income Tax in Nigeria (2026) | RovaFlow',
    metaDescription:
      'Side-by-side 2026 comparison of Personal Income Tax (PIT) and Company Income Tax (CIT) in Nigeria: legal entities, rates, State IRS vs NRS/FIRS, founder salaries, and choosing the right structure.',
    keywords:
      'difference between Personal Income Tax and Company Income Tax Nigeria 2026, PIT vs CIT comparison, Business Name vs Ltd tax Nigeria',
    lastUpdated: 'December 16, 2026',
    readTime: '6 min read',
    directAnswer:
      'Personal Income Tax (PIT) taxes the net income of individuals, salaried staff (PAYE), freelancers, and Business Names (BN) through your **State Internal Revenue Service** using progressive bands (0% on the first ₦800,000). Company Income Tax (CIT) taxes the corporate profits of incorporated **Limited Liability Companies (RC)** through federal **FIRS / NRS** (0% for qualifying small companies; standard corporate rates above small-company thresholds).',
    conceptHeading: 'Legal identity decides which tax system governs your business',
    conceptParagraphs: [
      'In Nigeria, tax law follows CAC legal personality strictly. An unregistered business or CAC Business Name ("BN") is legally fused with its owner—so all business profit counts as the owner’s personal income and is filed under PIT in your state of residence.',
      'A Limited Liability Company ("RC" / Ltd) is legally distinct from its founders. Company profits fall under federal CIT, while any monthly salary you pay yourself as founder/managing director falls under employee PAYE (State PIT).',
    ],
    stepsHeading: 'Four checks to tell PIT and CIT apart instantly',
    steps: [
      {
        title: '1. Look at your CAC prefix: BN vs RC',
        detail:
          'Unregistered & Business Name (BN) = Personal Income Tax (PIT). Private/Public Limited Company (RC) = Company Income Tax (CIT).',
      },
      {
        title: '2. Check the collecting authority and portal',
        detail:
          'PIT goes to your State IRS (e.g., LIRS e-Tax, FCT-IRS, KIRS). CIT goes federally to FIRS / NRS on TaxPro-Max.',
      },
      {
        title: '3. Check how rates & exemptions apply in 2026',
        detail:
          'PIT gives individuals ₦800,000 tax-free chargeable income + Rent Relief + progressive bands. CIT grants 0% tax to qualifying small companies.',
      },
      {
        title: '4. Remember both require annual filing',
        detail:
          'PIT Direct Assessment returns are typically due by March 31 annually; CIT returns are due within 6 months of your company’s accounting year-end.',
      },
    ],
    exampleHeading: 'Same ₦18M turnover / ₦4M profit: Business Name (PIT) vs Small Ltd (CIT)',
    exampleIntro: 'Notice why growing founders eventually incorporate a Limited Company:',
    exampleRows: [
      { item: 'Entity Type', amount: 'Business Name (BN)', note: 'Taxed as owner’s Personal Income Tax' },
      { item: 'Entity Tax Authority', amount: 'State IRS (e.g. LIRS)', note: 'Progressive rates apply to ₦4M minus reliefs' },
      { item: 'Entity Type (Incorporated)', amount: 'Small Limited Company (RC)', note: 'Qualifies under Small Company CIT rules' },
      { item: 'Corporate CIT Rate', amount: '0% CIT', note: 'Owner only pays PAYE on salary drawn personally' },
    ],
    exampleTakeaway:
      'Small profitable businesses often gain substantial tax flexibility under Small Company CIT—provided they keep proper accounts and pay founder salaries transparently.',
    mistakesHeading: 'Common PIT vs CIT traps',
    mistakes: [
      'A Business Name trying to apply small-company 0% CIT exemption (that relief applies ONLY to incorporated Ltd companies!).',
      'A Limited Company founder taking cash freely out of the company bank without payroll or dividend documentation.',
      'Filing only federal CIT while forgetting employee PAYE for staff living in Lagos, Ogun, or Abuja.',
    ],
    rovaHeading: 'Switch seamlessly or manage both inside RovaFlow',
    rovaParagraphs: [
      'RovaFlow has built-in filing wizards and bank-statement classification modes specifically tailored for both **Personal Income Tax (PIT)** and **Company Income Tax (CIT)**.',
      'Whether you start as a solo trader or run a multi-staff Limited Company with payroll, your ledger automatically matches Nigerian statutory rules.',
    ],
    faqs: [
      {
        question: 'Does a Business Name qualify for the 0% small company CIT exemption?',
        answer:
          'No. The 0% Small Company CIT exemption applies specifically to incorporated Limited Liability Companies; Business Names are taxed under progressive Personal Income Tax bands (where the first ₦800,000 chargeable income is 0%).',
      },
      {
        question: 'If I own a Limited Company and pay myself zero salary, do I still file personal PIT?',
        answer:
          'Directors are still individuals with personal residency obligations—keep proper records of any director loans, dividends, or personal income and file your State personal return cleanly.',
      },
    ],
  },

  // 20. How Do I File Annual Returns for My Business in Nigeria?
  {
    slug: 'how-do-i-file-annual-returns-for-my-business-in-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'How do I file annual returns for my business in Nigeria?',
    title: 'How Do I File Annual Returns for My Business in Nigeria? (CAC + Tax Annual Returns)',
    metaTitle: 'How to File Annual Returns in Nigeria (CAC & Tax Returns 2026) | RovaFlow',
    metaDescription:
      'Complete guide to filing annual returns in Nigeria without missing anything: CAC Post-Incorporation Annual Returns, Annual CIT (TaxPro-Max), Annual PIT Direct Assessment, and Employer Form H1.',
    keywords:
      'how to file annual returns in Nigeria, CAC annual returns portal fee, annual CIT TaxPro-Max filing, Form H1 LIRS annual return',
    lastUpdated: 'December 16, 2026',
    readTime: '7 min read',
    directAnswer:
      'In Nigeria, "Annual Returns" refers to **two distinct statutory filings** every year: (1) **CAC Annual Returns** on the Corporate Affairs Commission portal to keep your Business Name or Limited Company legal status ACTIVE, and (2) **Annual Tax Returns**—which means CIT + financial statements on TaxPro-Max (for Limited Companies), Direct Assessment PIT on your State IRS portal (for individuals/Business Names), and Form H1 employer PAYE returns by January 31 if you have staff.',
    conceptHeading: 'Why founders accidentally miss half of their "Annual Returns"',
    conceptParagraphs: [
      'When an accountant tells a Nigerian SME owner to "file your annual returns," they may mean CAC corporate maintenance, annual income tax filing, or both! Every year, thousands of companies pay their CAC Annual Return fee and get shocked later when FIRS/NRS penalizes them for missing annual CIT returns—or vice versa, file taxes while CAC marks their company "INACTIVE".',
      'Both tracks rely directly on the same foundation: clean, closed annual financial statements (Profit & Loss and Balance Sheet) covering your 12-month financial year.',
    ],
    stepsHeading: 'Annual compliance checklist for Nigerian businesses every year',
    steps: [
      {
        title: '1. Employer Annual PAYE Return (Form H1) — Due January 31',
        detail:
          'If you employ staff, submit your Form H1 schedule showing total annual emoluments and PAYE remitted per employee on your State IRS portal (plus Form H3 projection where required).',
      },
      {
        title: '2. Personal Income Tax Direct Assessment (PIT) — Due March 31',
        detail:
          'Sole proprietors, Business Names, and self-employed founders submit annual personal income & Profit & Loss declarations to their State IRS portal by March 31.',
      },
      {
        title: '3. CAC Annual Returns — Due Annually (Check Filing Window)',
        detail:
          'Business Names file via CAC post-incorporation portal (covering the preceding calendar year, typically Jan 1–June 30); Limited Companies file within 42 days after their AGM using turnover and net asset figures.',
      },
      {
        title: '4. Company Income Tax Return (CIT) — Due 6 Months After Year-End',
        detail:
          'For December 31 year-end Limited Companies, submit financial statements, capital allowance schedules, and CIT self-assessment on TaxPro-Max by June 30.',
      },
    ],
    exampleHeading: 'Annual returns calendar for a December 31 financial year business',
    exampleIntro: 'Keep these 4 dates on your calendar so nothing lapses:',
    exampleRows: [
      { item: 'Employer PAYE Return (Form H1)', amount: 'By Jan 31', note: 'State IRS portal (for businesses with employees)' },
      { item: 'PIT Direct Assessment Return', amount: 'By Mar 31', note: 'State IRS (Individuals, Freelancers & Business Names)' },
      { item: 'CAC Business Name / Ltd Annual Return', amount: 'Annual Window', note: 'CAC CRP Portal (keeps status ACTIVE)' },
      { item: 'Company Income Tax (CIT) Return', amount: 'By Jun 30', note: 'FIRS / NRS TaxPro-Max (Limited Companies)' },
    ],
    exampleTakeaway:
      'One clean set of annual financial statements feeds your CAC return, Form H1, PIT, and CIT simultaneously.',
    mistakesHeading: 'Annual return mistakes that trigger heavy penalties',
    mistakes: [
      'Filing CAC Annual Returns without filing annual Tax Returns (or vice versa).',
      'Ignoring CAC annual returns for 2–3 years until CAC flags your company INACTIVE and banks freeze corporate profiles.',
      'Waiting until June 28 or March 29 to organize 12 months of bank statements and missing receipts.',
    ],
    rovaHeading: 'All annual schedules and state guides in one RovaFlow hub',
    rovaParagraphs: [
      'RovaFlow compiles your Profit & Loss, Balance Sheet, CAC Annual Return financial summary, Form H1 / H3 annual employer PAYE schedules, and PIT/CIT wizards automatically from your live books.',
      'Plus, our 37-State Tax & Annual Returns Guide walks you step-by-step through the exact portal for your state.',
    ],
    faqs: [
      {
        question: 'Does a newly registered Limited Company file CAC Annual Return in its very first year?',
        answer:
          'Under CAMA, newly incorporated companies are not required to hold an AGM/file CAC annual returns in their first 18 months—check your exact incorporation date inside RovaFlow’s CAC Readiness check.',
      },
      {
        question: 'Can small Limited Companies file CIT without an expensive external audit?',
        answer:
          'Small companies qualifying under statutory exemptions enjoy simplified audit/reporting rules under CAMA and NTA frameworks—confirm eligibility in RovaFlow or with a practitioner.',
      },
    ],
  },

  // 21. What Happens If I Don't Pay My Taxes in Nigeria?
  {
    slug: 'what-happens-if-i-dont-pay-my-taxes-in-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: "What happens if I don't pay my taxes in Nigeria?",
    title: "What Happens If I Don't Pay My Taxes in Nigeria? (Penalties, Interest & Liens)",
    metaTitle: "What Happens If You Don't Pay Taxes in Nigeria? (2026 Penalties Explained) | RovaFlow",
    metaDescription:
      'Learn the real consequences of unpaid or unfiled taxes in Nigeria: statutory late penalties, compounding CBN-linked interest, denial of Tax Clearance Certificates, bank substitution notices, and recovery actions.',
    keywords:
      'what happens if you dont pay tax in Nigeria, late tax filing penalty Nigeria 2026, interest on unpaid tax Nigeria, TCC denial consequences',
    lastUpdated: 'December 16, 2026',
    readTime: '6 min read',
    directAnswer:
      'If you fail to file or pay due taxes in Nigeria, penalties and interest accrue automatically month by month—often making late fees larger than the original tax—alongside Best of Judgment (BOJ) assessments, denial of Tax Clearance Certificates (blocking contracts, loans, and some licenses), and legal recovery tools such as bank lien/substitution orders against persistent defaulters.',
    conceptHeading: 'Two different problems: unpaid tax vs unfiled returns',
    conceptParagraphs: [
      'Even when a small business legitimately owes **₦0** tax, failing to submit the annual return triggers automatic **late-filing administrative penalties** every single month it stays unfiled. Under Nigeria’s modernized tax administration framework (NTAA 2025), non-filing fines are enforced strictly to promote digital compliance.',
      'Where tax is actually payable (such as unremitted VAT, collected staff PAYE, or overdue CIT/PIT), failure to remit attracts both a percentage penalty (commonly 10%) plus commercial interest tied to CBN lending rates until cleared.',
    ],
    stepsHeading: 'Progressive escalation when Nigerian taxes stay unpaid or unfiled',
    steps: [
      {
        title: 'Stage 1: Automatic late-filing penalties & daily/monthly interest',
        detail:
          'Penalties begin immediately after the filing/payment due date passes and grow every additional month returns remain outstanding.',
      },
      {
        title: 'Stage 2: Tax Clearance Certificate (TCC) & contract lockouts',
        detail:
          'Without 3 consecutive years of up-to-date filings and payments, you cannot get a TCC for government tenders, CBN/commercial loans, customs, or corporate procurement.',
      },
      {
        title: 'Stage 3: Best of Judgment (BOJ) & audit escalation',
        detail:
          'Tax authorities may issue estimated assessments based on total bank deposits and demand immediate objection or settlement within 30 days.',
      },
      {
        title: 'Stage 4: Enforcement notices & power of substitution on bank accounts',
        detail:
          'After formal demand notices expire unanswered, FIRS/NRS and State IRS hold statutory power to appoint your bank as collecting agent ("power of substitution") or seal premises for persistent unpaid assessments.',
      },
    ],
    exampleHeading: 'Cost of ignoring a simple filing vs staying compliant',
    exampleIntro: 'Why ignoring even a ₦0 return creates unnecessary debt:',
    exampleRows: [
      { item: 'Timely Return for Exempt Small Ltd', amount: '₦0 Tax + ₦0 Penalty', note: 'Clean compliance & instant TCC eligibility' },
      { item: 'Unfiled Return for 12 Months', amount: 'Growing Monthly Fines', note: 'Mandatory administrative penalty despite ₦0 profit' },
      { item: 'Unremitted Collected VAT / PAYE', amount: 'Principal + Penalty + Interest', note: 'Remitting staff/customer taxes is high-risk if delayed' },
    ],
    exampleTakeaway:
      'Most severe tax crises in Nigeria start not from high tax rates, but from leaving simple returns unfiled until penalties multiply.',
    mistakesHeading: 'Mistakes when businesses fall behind on tax payments',
    mistakes: [
      'Hiding from tax demand letters instead of opening dialogue or filing a supported objection within 30 days.',
      'Prioritizing expansion spending with collected VAT or staff PAYE cash.',
      'Waiting years to regularize past returns without organized financial accounts.',
    ],
    rovaHeading: 'Never miss a Nigerian tax deadline again with RovaFlow',
    rovaParagraphs: [
      'RovaFlow alerts you right inside the Tax Hub before monthly PAYE (10th), VAT/WHT (21st), Form H1 (Jan 31), PIT (Mar 31), and CIT (Jun 30) deadlines hit.',
      'And if you ever fall behind, RovaFlow’s statement importer and double-entry ledger let you reconstruct accurate accounts quickly so you settle fairly instead of paying inflated estimates.',
    ],
    faqs: [
      {
        question: 'Can I request a payment instalment plan if I owe back taxes?',
        answer:
          'Yes—once you file accurate financial accounts and agree on the true liability, tax offices often permit structured instalment schedules upon formal application.',
      },
      {
        question: 'Can tax officers freeze my bank account without warning?',
        answer:
          'Statutory recovery actions typically follow assessment notices, objection windows, and formal final demand notices—never ignore official notices if they arrive.',
      },
    ],
  },

  // 22. How Do I File My Taxes If I Have Never Paid Tax Before?
  {
    slug: 'how-do-i-file-taxes-if-i-have-never-paid-tax-before-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'How do I file my taxes if I have never paid tax before?',
    title: 'How Do I File My Taxes in Nigeria If I Have Never Paid Tax Before? (First-Time Roadmap)',
    metaTitle: 'How to File Taxes in Nigeria for the First Time (Step-by-Step) | RovaFlow',
    metaDescription:
      'Never filed taxes before in Nigeria? Follow this calm 5-step first-timer roadmap: confirm PIT vs CIT, get your free TIN, organize 12 months of bank inflows & expenses, and file online cleanly.',
    keywords:
      'how to file tax for the first time in Nigeria, never paid tax before Nigeria, first time tax return LIRS TaxPro-Max, catch up back taxes Nigeria',
    lastUpdated: 'December 16, 2026',
    readTime: '6 min read',
    directAnswer:
      'If you have never paid or filed tax before in Nigeria, follow five simple steps: (1) confirm whether you file **Personal Income Tax** (individuals, freelancers, Business Names) or **Company Income Tax** (Limited Companies), (2) retrieve/register your free **TIN**, (3) activate your **State IRS portal** or **TaxPro-Max**, (4) turn the last 12 months of bank statements and expense receipts into a clean Profit & Loss summary, and (5) submit your return and keep the official filing acknowledgement.',
    conceptHeading: 'Starting tax compliance for the first time does not have to be intimidating',
    conceptParagraphs: [
      'Many capable Nigerian entrepreneurs, doctors, designers, and shop owners work for years without ever filing a tax return—simply because nobody explained the starting point clearly. When they suddenly need a **Tax Clearance Certificate (TCC)** for a visa, corporate vendor onboarding, or bank facility, they panic.',
      'Voluntary first-time compliance is completely normal. Revenue offices register thousands of first-time taxpayers every week. The single secret to paying only what is fair (instead of paying tax on every bank deposit) is organizing your past 12 months of numbers before walking in or logging onto the portal.',
    ],
    stepsHeading: 'Your 5-step first-time Nigerian tax filing roadmap',
    steps: [
      {
        title: 'Step 1: Know your taxpayer path (PIT vs CIT)',
        detail:
          'Individual, freelancer, salaried worker, or Business Name (BN) → State IRS (Personal Income Tax). Limited Company (RC) → FIRS / NRS (Company Income Tax).',
      },
      {
        title: 'Step 2: Verify or generate your free TIN',
        detail:
          'Search tinverification.jtb.gov.ng using your NIN/BVN or CAC number first. If none exists, register free online on JTB or at your State IRS office.',
      },
      {
        title: 'Step 3: Organize 12 months of inflows & deductible expenses',
        detail:
          'Export your bank/fintech statements, mark family gifts/loans/self-transfers as non-taxable, and categorize genuine business expenses and rent/pension reliefs.',
      },
      {
        title: 'Step 4: Register & log into your tax portal',
        detail:
          'Create/activate your State IRS profile (e.g., LIRS e-Tax, FCT-IRS, KIRS) for PIT or FIRS TaxPro-Max for CIT/VAT.',
      },
      {
        title: 'Step 5: Submit return, pay if applicable, and archive acknowledgement',
        detail:
          'Always pay ONLY through official generated portal/Remita bill references (never private personal accounts) and save your official receipt for 3-year TCC tracking.',
      },
    ],
    exampleHeading: 'First-time filing checklist at a glance',
    exampleIntro: 'Gather these 4 items before starting:',
    exampleRows: [
      { item: 'Identity & Address', amount: 'NIN + BVN + Utility Bill', note: 'Proves identity and State of Residence' },
      { item: 'Registration (If Applicable)', amount: 'CAC Cert (BN or RC)', note: 'Not required for solo unregistered earners' },
      { item: 'Tax ID', amount: '10-Digit JTB / Corporate TIN', note: 'Free online verification/generation' },
      { item: 'Financial Summary', amount: '12-Month Bank Statements + P&L', note: 'Generated cleanly inside RovaFlow' },
    ],
    exampleTakeaway:
      'Organizing your financial summary first ensures you enter your first filing with confidence and lawful deductions intact.',
    mistakesHeading: 'Common first-timer traps to avoid',
    mistakes: [
      'Handing cash directly to unverified individuals outside official portal bill references.',
      'Declaring gross bank deposits without removing loans, family transfers, and business costs.',
      'Forgetting prior employer PAYE receipts (if you switched from salary employment into business).',
    ],
    rovaHeading: 'RovaFlow guides first-time filers step by step in all 37 states',
    rovaParagraphs: [
      'Never filed before? Use RovaFlow’s Tax Hub to upload your bank statement into PIT/CIT mode, automatically exclude non-taxable personal transfers, calculate your lawful deductions, and open our State-by-State Filing Guide showing the exact portal URL and steps for your state.',
      'Want extra peace of mind? RovaFlow also offers optional managed tax filing support for ₦5,000 per return.',
    ],
    faqs: [
      {
        question: 'Will I owe huge back taxes if I register voluntarily after working for 2 years?',
        answer:
          'You will typically be asked to regularize recent active assessment years based on your verifiable income and deductions—organized Profit & Loss records ensure you aren’t over-assessed.',
      },
      {
        question: 'How many years of tax payments do I need before getting a Tax Clearance Certificate (TCC)?',
        answer:
          'A standard Nigerian Tax Clearance Certificate covers the immediately preceding **three (3) assessment years**.',
      },
    ],
  },

  // 23. Can the Government Tax Money in My Personal Bank Account?
  {
    slug: 'can-government-tax-money-in-my-personal-bank-account-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'Can the government tax money in my personal bank account?',
    title: 'Can the Government Tax Money in My Personal Bank Account in Nigeria? (Truth vs Rumours)',
    metaTitle: 'Can Nigerian Government Tax Money in Your Personal Bank Account? | RovaFlow',
    metaDescription:
      'Separate fact from viral myths: Nigeria does NOT tax your existing bank savings or deduct automatic income tax on bank balances—tax applies only to taxable income earned (plus minimal stamp/EMTL transfer duties).',
    keywords:
      'can government tax money in my personal bank account Nigeria, bank balance tax rumour Nigeria 2026, EMTL stamp duty vs income tax Nigeria',
    lastUpdated: 'December 16, 2026',
    readTime: '5 min read',
    directAnswer:
      'No—the Nigerian government does NOT charge an annual tax on money already sitting in your personal savings or checking balance. Income tax applies only to **taxable income earned** (profits, salaries, rents, or taxable interest), while bank accounts themselves only face statutory transaction levies like the ₦50 Electronic Money Transfer Levy (EMTL) / Stamp Duty on qualifying transfers of ₦10,000+—NOT a cut of your savings.',
    conceptHeading: 'Clearing up Nigeria’s biggest viral banking & tax rumour',
    conceptParagraphs: [
      'Every few months, alarming voice notes circulate claiming government will "automatically debit 15% or 25% of whatever money is in your personal bank account." That is completely false under Nigeria Tax Act 2025 and Nigeria Tax Administration Act 2025.',
      'Your savings already represent after-tax money (or non-taxable capital/gifts). Tax authorities look at bank statements **during audits or assessments** only to verify whether undisclosed business/freelance income flowed into a personal account—not to tax your principal savings balance.',
    ],
    stepsHeading: 'How to understand what actually gets charged on a Nigerian bank account',
    steps: [
      {
        title: '1. Existing savings balance → Not taxed',
        detail:
          'Holding ₦500,000 or ₦10,000,000 of already-earned savings in your personal bank does NOT trigger an annual wealth tax on the balance.',
      },
      {
        title: '2. Electronic Money Transfer Levy (EMTL) / Stamp Duty → Flat ₦50 on ₦10k+',
        detail:
          'Qualifying electronic transfers of ₦10,000 and above attract a flat statutory ₦50 duty—which is a transaction stamp charge, never an income tax.',
      },
      {
        title: '3. Bank interest earned → 10% Withholding Tax (on interest ONLY)',
        detail:
          'If a fixed deposit or savings account earns ₦50,000 bank interest, the bank deducts 10% (₦5,000) WHT on the *interest profit alone*—never your principal.',
      },
      {
        title: '4. Undisclosed business sales in a personal account → Keep clear separation',
        detail:
          'If you receive business sales inside a personal account, document business expenses and family transfers clearly so only net business profit is ever taxed.',
      },
    ],
    exampleHeading: 'Truth check: What happens to ₦2,000,000 sitting in a personal account?',
    exampleIntro: 'Seeing the exact difference between savings, bank interest, and new business profit:',
    exampleRows: [
      { item: 'Existing Savings Balance (₦2,000,000)', amount: '₦0 Income Tax', note: 'Principal balance is never taxed annually' },
      { item: 'Transfer Inflow ≥ ₦10,000', amount: '₦50 Flat Duty', note: 'Statutory transfer stamp duty / EMTL only' },
      { item: 'Bank Pays ₦100,000 Annual Interest', amount: '₦10,000 WHT (10%)', note: 'Applies solely to the new interest earned' },
      { item: 'New Undeclared Sales Deposited', amount: 'Assessed on Net Profit', note: 'Requires clean separation from personal gifts' },
    ],
    exampleTakeaway:
      'Government taxes new taxable income—not your bank savings balance. Keeping business flows out of your personal account removes audit confusion completely.',
    mistakesHeading: 'Bank account habits that invite unnecessary tax scrutiny',
    mistakes: [
      'Using one personal savings account for customer POS/transfers, family upkeep, and cooperative thrift without labels.',
      'Believing tax enforcement cannot check linked BVN/NIN bank inflows when reviewing high-volume traders.',
      'Panicking over viral rumours and pulling cash out of banks into risky cash-at-home storage.',
    ],
    rovaHeading: 'Keep your personal and business money cleanly separated with RovaFlow',
    rovaParagraphs: [
      'RovaFlow connects your business bank alerts, invoices, and statements into one clean double-entry workspace—while our PIT Statement Mode tags family gifts, self-transfers, and pocket money separately from business sales.',
      'That way your bank records remain 100% transparent, calm, and audit-proof.',
    ],
    faqs: [
      {
        question: 'Can tax authorities ask my bank for statements without telling me?',
        answer:
          'Under formal tax audit or power-of-substitution recovery procedures, revenue authorities hold statutory powers to request banking information regarding unpaid/disputed tax matters—another reason clean separation between business and personal accounts matters.',
      },
      {
        question: 'Do I pay income tax when moving money from my savings to another personal bank app?',
        answer:
          'No. Moving your own money between accounts you own is a non-taxable self-transfer (only standard bank/transfer fees or ₦50 EMTL where applicable apply).',
      },
    ],
  },

  // 24. How Do I Know Which State I Should Pay My Personal Income Tax To?
  {
    slug: 'how-do-i-know-which-state-to-pay-personal-income-tax-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'How do I know which state I should pay my Personal Income Tax to?',
    title: 'How Do I Know Which State I Should Pay My Personal Income Tax (or Staff PAYE) To?',
    metaTitle: 'Which State Do You Pay Personal Income Tax To in Nigeria? (Residency Rules) | RovaFlow',
    metaDescription:
      'Learn Nigeria’s official State of Residence rule for Personal Income Tax and PAYE: why Lagos vs Ogun vs Abuja matters, where remote workers pay, and how employers handle cross-state staff.',
    keywords:
      'which state do I pay Personal Income Tax in Nigeria, PAYE state of residence rule Nigeria, live in Ogun work in Lagos tax, LIRS vs OGIRS PAYE',
    lastUpdated: 'December 16, 2026',
    readTime: '6 min read',
    directAnswer:
      'In Nigeria, Personal Income Tax (PIT) and employee PAYE are always paid to the **State Internal Revenue Service where the individual is RESIDENT** (your principal home / ordinary place of residence in the tax year, typically on January 1 for employees)—NOT the state where your employer’s office or customer sits. For example, if you work in Victoria Island, Lagos, but live permanently in Mowe, Ogun State, your PIT/PAYE legally belongs to **OGIRS (Ogun State)**.',
    conceptHeading: 'Why residency—not office address—controls Nigerian state tax',
    conceptParagraphs: [
      'One of the biggest multi-state tax disputes in Nigeria happens along border corridors like **Lagos vs Ogun** (Ikeja/VI commuters living in Sango-Ota, Magboro, or Ibafo) and **Abuja FCT vs Nasarawa** (commuters living in Mararaba or Karu), as well as remote tech teams hired by a Lagos startup while living in Enugu, Kano, or Rivers.',
      'Under Nigerian Personal Income Tax residency rules, states provide roads, schools, healthcare, and housing where taxpayers *live*—so the law assigns PIT and PAYE strictly to the **taxpayer’s State of Residence**, even if their employer pays salaries out of a bank branch in another state.',
    ],
    stepsHeading: 'How to determine the right State IRS for yourself or your employees',
    steps: [
      {
        title: '1. Fixed Resident Individuals & Sole Proprietors',
        detail:
          'Identify where you have your principal home (residential utility bills, tenancy agreement). File Direct Assessment with that state’s IRS (e.g., LIRS for Lagos, FCT-IRS for Abuja, KIRS for Kano).',
      },
      {
        title: '2. Commuters Living in One State and Working in Another',
        detail:
          'Check your residential home address (not office street). An employee sleeping at home in Ogun State and commuting to Lagos falls under Ogun IRS (OGIRS).',
      },
      {
        title: '3. Remote & Multi-State Company Staff',
        detail:
          'If your company is registered in Lagos but hires 3 developers living in Enugu, Kaduna, and Rivers, group monthly PAYE by each employee’s residential state and remit to each state IRS.',
      },
      {
        title: '4. Multiple Homes During the Year',
        detail:
          'Where an individual splits time across two states, Nigerian residency rules look to your **Principal Place of Residence** (the primary home/family base, or place closest to principal work if residences are equal).',
      },
    ],
    exampleHeading: 'Common Nigerian residency scenarios',
    exampleIntro: 'Quick lookup table for individuals and HR/payroll managers:',
    exampleRows: [
      { item: 'Lives in Ikeja, Works in Lagos', amount: 'LIRS (Lagos)', note: 'Both residence and workplace in Lagos' },
      { item: 'Lives in Arepo (Ogun), Works in VI (Lagos)', amount: 'OGIRS (Ogun)', note: 'Residency state governs PIT/PAYE' },
      { item: 'Remote Designer Living in Kano (Foreign/Lagos Client)', amount: 'KIRS (Kano)', note: 'Individual resides in Kano State' },
      { item: 'Lives in Wuse II, Works in Abuja', amount: 'FCT-IRS (Abuja)', note: 'Federal Capital Territory IRS' },
    ],
    exampleTakeaway:
      'Never let an employer or payroll spreadsheet send your PAYE to the wrong state—claiming a Tax Clearance Certificate later requires proof from your true state of residence.',
    mistakesHeading: 'Multi-state residency mistakes to avoid',
    mistakes: [
      'Remitting 100% of company staff PAYE to Lagos LIRS even though half your team lives in Ogun or works remotely in Abuja/Rivers.',
      'Not updating HR records when an employee relocates permanently to another state mid-year or before Jan 1.',
      'Applying for a Lagos TCC while holding residential utility bills in Ogun without resolving residency.',
    ],
    rovaHeading: 'Multi-state PAYE routing + 37-State Guides inside RovaFlow',
    rovaParagraphs: [
      'RovaFlow stores every employee’s **State of Tax Residence** individually inside Payroll, grouping Monthly PAYE and Form H1 remittance totals accurately by each state—not one hardcoded state.',
      'Inside the Tax Hub, our **State Filing Guides (37 States)** give exact portal links and filing steps for LIRS, FCT-IRS, OGIRS, KIRS, RIRS, and every Nigerian State IRS.',
    ],
    faqs: [
      {
        question: 'Which state handles Company Income Tax (CIT) and VAT?',
        answer:
          'Neither CIT nor VAT is paid to State IRS—both are **Federal taxes** administered nationwide by FIRS / NRS via TaxPro-Max regardless of which state your office is in.',
      },
      {
        question: 'If I move from Abuja to Lagos in July, which state gets my PIT that year?',
        answer:
          'Residency is typically anchored to your place of residence on January 1 for employees (or principal place of residence during the assessment year for self-employed individuals)—confirm transitions cleanly when updating your JTB/State IRS profile.',
      },
    ],
  },

  // 25. What Are the New Nigerian Tax Laws, and How Will They Affect Individuals and Small Businesses?
  {
    slug: 'new-nigerian-tax-laws-2026-how-they-affect-individuals-and-small-businesses',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'What are the new Nigerian tax laws, and how will they affect individuals and small businesses?',
    title: 'What Are the New Nigerian Tax Laws (2026), and How Do They Affect Individuals & Small Businesses?',
    metaTitle: 'New Nigerian Tax Laws (2026): Impact on Individuals & SMEs | RovaFlow',
    metaDescription:
      'Complete 2026 plain-English guide to Nigeria’s tax reform Acts (NTA 2025, NTAA 2025 & NRS): ₦800k tax-free personal band, Rent Relief, 0% small-company CIT, VAT input recovery, and digital filing enforcement.',
    keywords:
      'new Nigerian tax laws 2026 individuals and small businesses, Nigeria Tax Act 2025 summary, Nigeria Tax Administration Act 2025, NRS 2026 tax reform',
    lastUpdated: 'December 16, 2026',
    readTime: '8 min read',
    directAnswer:
      'Nigeria’s new 2026 tax framework—anchored by the **Nigeria Tax Act 2025 (NTA 2025)**, **Nigeria Tax Administration Act 2025 (NTAA 2025)**, and transition to the unified **Nigeria Revenue Service (NRS)**—protects low-income earners (₦800,000 annual 0% tax-free PIT band, minimum-wage PAYE exemption, Rent Relief up to ₦500,000) and shields qualifying small companies with 0% CIT and broader VAT exemptions/input recovery, while replacing overlapping nuisance levies with strict digital record-keeping and mandatory filing.',
    conceptHeading: 'Why Nigeria overhauled decades-old tax laws into one modern system',
    conceptParagraphs: [
      'Before this reform, Nigerian taxpayers navigated scattered statutes (PITA, CITA, VATA, CGTA, Stamp Duties) written decades before mobile banking, SaaS startups, or remote work existed. Small businesses also suffered from dozens of overlapping federal, state, and local charges.',
      'The reform consolidates core tax rules cleanly, establishes clearer protections for low earners and small SMEs, expands input VAT recoverability on business services/assets so businesses stop absorbing hidden cascading VAT costs, and tightens digital compliance for larger companies and unfiled returns.',
    ],
    stepsHeading: 'Five concrete changes affecting individuals and small businesses in 2026',
    steps: [
      {
        title: '1. Individuals & Employees: ₦800k Tax-Free Band + Rent Relief',
        detail:
          'Minimum-wage earners (₦70,000/month) pay ₦0 PAYE, the first ₦800,000 of annual chargeable income is 0% tax-free, and tenants can deduct Rent Relief (20% of annual rent paid, capped at ₦500,000/year with proof) alongside pension/NHF.',
      },
      {
        title: '2. Qualifying Small Companies: 0% Company Income Tax',
        detail:
          'Incorporated small businesses meeting statutory small-company criteria pay 0% CIT—preserving cash inside growing SMEs, though annual self-assessment returns remain mandatory.',
      },
      {
        title: '3. VAT Relief & Broader Input VAT Claims',
        detail:
          'Small enterprises below statutory VAT turnover thresholds stay exempt from charging VAT; larger VAT-registered companies can recover Input VAT much more cleanly across business inputs, services, and capital assets.',
      },
      {
        title: '4. Streamlined Levies & WHT Small-Business Protections',
        detail:
          'Consolidated Development Levy structures simplify corporate add-on levies, while Withholding Tax exemptions protect qualifying small suppliers (provided you supply a valid TIN!).',
      },
      {
        title: '5. Stricter Digital Compliance & Mandatory Nil Filing',
        detail:
          'Exemptions protect money in your pocket, NOT excuses for missing paperwork. Administrative penalties for late or unfiled returns make clean digital bookkeeping mandatory.',
      },
    ],
    exampleHeading: 'Before vs After under Nigeria’s 2026 Tax Reforms',
    exampleIntro: 'Summary of what changes on the ground for everyday Nigerians and SMEs:',
    exampleRows: [
      { item: 'Tax-Free Personal Income Band', amount: 'First ₦800,000 (0%)', note: 'Major relief for lower & middle-income earners' },
      { item: 'Minimum Wage Salary PAYE', amount: '0% Exempt', note: 'Protects full-time minimum-wage staff' },
      { item: 'Tenant Housing Deduction', amount: '20% Rent (Cap ₦500k)', note: 'Replaces old flat CRA structure cleanly' },
      { item: 'Qualifying Small Company CIT', amount: '0% CIT Rate', note: 'Requires annual filing + clean financial accounts' },
      { item: 'Federal Tax Agency', amount: 'NRS (Unified)', note: 'Modernized digital tax administration' },
    ],
    exampleTakeaway:
      'If you keep clean digital books, supply your TIN, and file on time, Nigeria’s 2026 tax laws generally reduce burden on low earners and small businesses rather than increasing it.',
    mistakesHeading: 'Biggest myths about Nigeria’s 2026 tax laws',
    mistakes: [
      'Believing family bank transfers or savings balances will suddenly be taxed at 25%. (False—personal gifts and savings remain non-taxable).',
      'Thinking qualifying small businesses no longer need financial statements or annual returns. (False—filing proves your 0% exemption).',
      'Forgetting to update payroll templates to reflect NTA 2025 PAYE bands and Rent Relief rules.',
    ],
    rovaHeading: 'RovaFlow is built from the ground up for Nigeria’s 2026 Tax Laws',
    rovaParagraphs: [
      'Started in early 2026 in Lagos by ROVA SOFTWARE LIMITED, RovaFlow ships with effective-dated **NTA 2025 & PITA 2011** payroll/PAYE rules, live **Small Company CIT readiness**, **PIT Self-Filing & Statement Mode**, **WHT & VAT schedules**, and **37-State IRS guides** built right into one affordable workspace.',
      'For ₦3,000/month (₦100 daily) on Basic or ₦15,000/month (₦500 daily) on Business, your Nigerian business stays effortlessly compliant under the 2026 laws.',
    ],
    faqs: [
      {
        question: 'Does the new tax law tax money friends send to me on OPay or GTBank?',
        answer:
          'No. Genuine gifts, family support, loans, and transfers between your own accounts are NOT taxable income—just separate them cleanly from business sales.',
      },
      {
        question: 'When do the Nigeria Tax Act 2025 rules apply in RovaFlow?',
        answer:
          'RovaFlow uses an effective-dated tax rule engine that automatically applies historical PITA rules to 2025/prior periods and NTA 2025 rules from 2026 onward.',
      },
    ],
  },
];
