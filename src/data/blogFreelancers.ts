import type { BlogArticleDef } from './blogTypes';

export const BLOG_FREELANCER_ARTICLES: BlogArticleDef[] = [
  {
    slug: 'how-freelancers-track-income-and-expenses',
    category: 'Freelancers & Self-Employed',
    searchQuestion: 'How do freelancers track their income and expenses?',
    title: 'How Freelancers Track Income and Expenses in Nigeria',
    metaTitle: 'How Freelancers Track Income and Expenses in Nigeria | RovaFlow',
    metaDescription:
      'Simple system for Nigerian freelancers and consultants to track client payments, deductible work expenses, monthly net income, and taxes using RovaFlow.',
    keywords: 'how freelancers track income and expenses, freelancer bookkeeping Nigeria, self employed expense tracker Nigeria, RovaFlow',
    lastUpdated: 'December 3, 2026',
    readTime: '5 min read',
    directAnswer:
      'Freelancers track income and expenses by using a dedicated bank account for client payouts, logging every project payment and work expense (internet, software, power, equipment, transport) in one bookkeeping app like RovaFlow, issuing numbered invoices, and reviewing monthly net earnings after expenses and tax reserves.',
    conceptHeading: 'Why freelancers need simple bookkeeping even as a team of one',
    conceptParagraphs: [
      'Freelancers in Nigeria, from designers, developers, and writers to photographers, videographers, and consultants, deal with irregular client payments and recurring work expenses like fibre internet, SaaS subscriptions, power/fuel, and laptops. Without clear tracking, it is hard to know your real monthly take-home pay or whether a project was actually profitable.',
      'Clean freelance records also make it easy to prove your income for visa applications, apartment rentals, bank loans, and Personal Income Tax (PIT) compliance.',
    ],
    stepsHeading: 'How do freelancers set up clean income and expense tracking?',
    steps: [
      {
        title: 'Keep freelance payouts in a separate account',
        detail: 'Direct all client bank transfers and Paystack payments into one dedicated account separate from everyday personal spending.',
      },
      {
        title: 'Log every client payment by project and client name',
        detail: 'Record the client, project milestone, date, and amount so you can see who your most valuable clients are.',
      },
      {
        title: 'Track all deductible work expenses',
        detail: 'Log internet, Figma/Adobe/AI subscriptions, electricity/fuel, co-working space fees, transport to client meetings, and work gear.',
      },
      {
        title: 'Review monthly net income and save for taxes',
        detail: 'Subtract work expenses from total client receipts each month and set aside a reserve for Personal Income Tax.',
      },
    ],
    exampleHeading: 'Practical Nigerian freelancer monthly income & expense log',
    exampleIntro:
      'Here is one month for a Lagos freelance product designer:',
    exampleRows: [
      { item: 'UI/UX Retainer (Fintech Client)', amount: '+₦450,000', note: 'Service Revenue (Transfer)' },
      { item: 'Brand Identity Project (Final 50%)', amount: '+₦300,000', note: 'Invoice #024 Settled' },
      { item: 'Fibre Internet & Mobile Data', amount: '-₦42,000', note: 'Internet & Telecoms' },
      { item: 'Figma, Adobe & Cloud Subscriptions', amount: '-₦58,000', note: 'Software & Subscriptions' },
      { item: 'Inverter Fuel, Power & Client Uber', amount: '-₦48,000', note: 'Utilities & Transport' },
      { item: 'Net Monthly Freelance Income', amount: '+₦602,000', note: 'True take-home before PIT' },
    ],
    exampleTakeaway:
      'Tracking ₦148,000 in genuine work costs reveals a true net income of ₦602,000 and keeps deductible expenses documented for Personal Income Tax.',
    mistakesHeading: 'Common tracking mistakes freelancers make',
    mistakes: [
      'Forgetting to track software subscriptions, data, and power costs that eat into project fees.',
      'Not tracking which clients paid deposits versus final milestone balances.',
      'Mixing client payments with personal transfers and family gifts in one account.',
      'Waiting until visa or tax season to reconstruct a full year of freelance income.',
    ],
    rovaHeading: 'How RovaFlow makes freelance bookkeeping effortless',
    rovaParagraphs: [
      'RovaFlow syncs your bank alert emails automatically, lets you send polished PDF invoices with Paystack links, and lets you log work expenses in seconds on mobile or WhatsApp AI.',
      'At ₦3,000 per month (₦100 daily), freelancers get clean monthly income reports, client payment history, and Personal Income Tax readiness without touching a spreadsheet.',
    ],
    faqs: [
      {
        question: 'Can freelancers use RovaFlow without a CAC-registered company?',
        answer: 'Yes. Select Unregistered Business during quick setup and start tracking freelance income, expenses, and invoices immediately.',
      },
      {
        question: 'What expenses can a Nigerian freelancer track as work costs?',
        answer: 'Common deductible work costs include internet and data, software subscriptions, workspace rent, power/fuel for work, client transport, and professional equipment.',
      },
      {
        question: 'Can RovaFlow generate an income summary for visa or loan applications?',
        answer: 'Yes. Your Profit & Loss statement and transaction CSV exports give clear, verifiable proof of monthly freelance earnings.',
      },
    ],
  },
  {
    slug: 'how-to-create-invoices-and-track-unpaid-payments',
    category: 'Freelancers & Self-Employed',
    searchQuestion: 'How do I create invoices and track unpaid payments?',
    title: 'How to Create Professional Invoices and Track Unpaid Payments in Nigeria',
    metaTitle: 'How to Create Invoices & Track Unpaid Payments in Nigeria | RovaFlow',
    metaDescription:
      'Step-by-step guide for freelancers and small businesses in Nigeria to create branded PDF invoices, add payment links, record partial payments, and collect unpaid balances with RovaFlow.',
    keywords: 'create invoices and track unpaid payments, freelance invoice generator Nigeria, track unpaid invoices Nigeria, RovaFlow',
    lastUpdated: 'December 3, 2026',
    readTime: '5 min read',
    directAnswer:
      'Create a professional invoice by including a unique invoice number, issue and due dates, your business details, client details, itemized deliverables, VAT/discounts, and bank or Paystack payment instructions. Track unpaid payments by logging each invoice in RovaFlow so Sent, Partially Paid, Paid, and Overdue statuses update automatically.',
    conceptHeading: 'Why professional invoicing gets you paid faster',
    conceptParagraphs: [
      'Sending a casual chat message saying "my fee is ₦250,000, here is my account number" often leads to slow approvals and forgotten balances, especially with corporate clients. A clean, numbered PDF invoice looks trustworthy, gives finance teams everything they need to process payment, and creates a clear legal record of what is owed.',
      'Pairing every invoice with automated status tracking ensures you never lose sight of who has paid a 50% deposit and who is overdue on the final balance.',
    ],
    stepsHeading: 'How do you create invoices and track unpaid payments in 4 steps?',
    steps: [
      {
        title: 'Include all essential invoice details',
        detail: 'Add your brand name/logo, invoice number (e.g. INV-018), issue date, due date, client details, itemized work, and payment instructions.',
      },
      {
        title: 'Apply discounts or 7.5% VAT where applicable',
        detail: 'Show subtotals, taxes, and the final Naira total clearly so there are zero billing disputes.',
      },
      {
        title: 'Share as a PDF or online Paystack payment link',
        detail: 'Send the invoice directly via WhatsApp or email so the client can pay immediately.',
      },
      {
        title: 'Track partial payments and send polite follow-ups',
        detail: 'Log deposits or installment transfers against the invoice so the remaining balance updates automatically and overdue items stand out.',
      },
    ],
    exampleHeading: 'Example freelance invoice & payment tracking summary',
    exampleIntro:
      'Here is how a freelance web developer tracks three active client invoices in RovaFlow:',
    exampleRows: [
      { item: 'INV-041 · E-commerce Redesign', amount: '₦600,000', note: '₦300,000 deposit paid · ₦300,000 due' },
      { item: 'INV-042 · Monthly Site Maintenance', amount: '₦120,000', note: 'Paid in full · Receipt sent' },
      { item: 'INV-043 · Landing Page Build', amount: '₦250,000', note: 'Overdue 6 days · Reminder sent' },
      { item: 'Total Unpaid Balance to Collect', amount: '₦550,000', note: 'Clearly tracked across 2 invoices' },
    ],
    exampleTakeaway:
      'Tracking invoice statuses centrally ensures ₦550,000 in pending client money never slips through the cracks.',
    mistakesHeading: 'Common invoicing mistakes freelancers and SMEs make',
    mistakes: [
      'Leaving out a clear payment due date, encouraging clients to delay indefinitely.',
      'Reusing the same Word template and accidentally sending the wrong invoice number or client name.',
      'Forgetting to issue a receipt or update the balance after receiving a 50% upfront deposit.',
      'Not following up promptly once an invoice crosses its due date.',
    ],
    rovaHeading: 'How RovaFlow simplifies invoicing and unpaid payment tracking',
    rovaParagraphs: [
      'RovaFlow generates branded Naira PDF invoices in seconds, attaches Paystack checkout links, tracks full and partial payments, and issues matching customer receipts automatically. Every invoice also updates your Customer Statements and accounting ledger with zero double entry.',
      'Start invoicing professionally from ₦3,000 per month (₦100 daily) with full bookkeeping included.',
    ],
    faqs: [
      {
        question: 'What should I do when a client pays only 50% of an invoice upfront?',
        answer: 'Record the 50% payment directly against that invoice in RovaFlow. The status updates to Partially Paid, a receipt is generated, and the remaining 50% stays visible until settled.',
      },
      {
        question: 'Can I send RovaFlow invoices on WhatsApp?',
        answer: 'Yes. Download the branded PDF invoice or share the public Paystack payment link directly with your client over WhatsApp or email.',
      },
      {
        question: 'Can I set up recurring monthly invoices for retainer clients?',
        answer: 'Yes. RovaFlow supports Recurring Invoices on weekly, monthly, quarterly, or annual schedules.',
      },
    ],
  },
  {
    slug: 'how-to-calculate-monthly-income-as-a-freelancer',
    category: 'Freelancers & Self-Employed',
    searchQuestion: 'How do I calculate my monthly income as a freelancer?',
    title: 'How to Calculate Your Monthly Income as a Freelancer (With Irregular Pay)',
    metaTitle: 'How to Calculate Monthly Income as a Freelancer in Nigeria | RovaFlow',
    metaDescription:
      'Learn how freelancers in Nigeria calculate real monthly gross and net income, smooth out irregular months with a rolling average, and track earnings in RovaFlow.',
    keywords: 'calculate monthly income as a freelancer, freelancer income calculation Nigeria, irregular income budgeting Nigeria, RovaFlow',
    lastUpdated: 'December 3, 2026',
    readTime: '5 min read',
    directAnswer:
      'Calculate your monthly freelance income by adding all client payments actually received in the month (Gross Monthly Income), then subtracting all work-related expenses (internet, software, power, transport, subcontractors) to get Net Monthly Income. For budgeting with irregular months, average your last 3 to 6 months of net income.',
    conceptHeading: 'Why freelancers need both Monthly Net Income and a 3-Month Average',
    conceptParagraphs: [
      'Unlike salaried employees who receive the same paycheck every 25th, freelancers might earn ₦950,000 in one busy month and ₦320,000 in the next. Relying on your best month to set living expenses causes financial stress during quieter weeks.',
      'Tracking your exact monthly net income alongside a 3-month or 6-month rolling average gives you a reliable baseline for personal pay, savings, and Personal Income Tax planning.',
    ],
    stepsHeading: 'How do you calculate true monthly freelance income in 4 steps?',
    steps: [
      {
        title: 'Total all cleared client payments for the month',
        detail: 'Sum every bank transfer, Paystack payout, or cash fee actually received between the 1st and last day of the month.',
      },
      {
        title: 'Subtract direct project and operating expenses',
        detail: 'Deduct data, software, subcontractors, equipment upkeep, and client transport to get Net Monthly Income.',
      },
      {
        title: 'Set aside your tax reserve',
        detail: 'Reserve a consistent portion for annual Personal Income Tax (PIT) obligations.',
      },
      {
        title: 'Compute your 3-month rolling average',
        detail: 'Add your last three months of net income and divide by 3 to find your dependable monthly baseline.',
      },
    ],
    exampleHeading: 'Practical Nigerian freelancer 3-month income calculation',
    exampleIntro:
      'Here is how a freelance digital marketer calculates dependable monthly income across one quarter:',
    exampleRows: [
      { item: 'September Net Income', amount: '₦540,000', note: '₦680,000 gross minus ₦140,000 costs' },
      { item: 'October Net Income', amount: '₦820,000', note: '₦980,000 gross minus ₦160,000 costs' },
      { item: 'November Net Income', amount: '₦440,000', note: '₦570,000 gross minus ₦130,000 costs' },
      { item: '3-Month Total Net Income', amount: '₦1,800,000', note: 'Quarter net earnings' },
      { item: 'Dependable Monthly Average', amount: '₦600,000 / month', note: '₦1,800,000 ÷ 3 months' },
    ],
    exampleTakeaway:
      'Living comfortably below the ₦600,000 average and saving surplus cash from strong months like October keeps personal finances stress-free all year.',
    mistakesHeading: 'Common mistakes freelancers make when estimating monthly income',
    mistakes: [
      'Counting unpaid invoices as received income before the client actually pays.',
      'Forgetting to subtract software, data, power, and subcontractor payouts.',
      'Treating a single high-earning month as your new permanent monthly income.',
      'Ignoring foreign exchange conversion charges on international client payouts.',
    ],
    rovaHeading: 'How RovaFlow tracks your monthly freelance income automatically',
    rovaParagraphs: [
      'RovaFlow’s Reports Hub compares your monthly inflows, outflows, and net profit across 3, 6, and 12-month windows automatically, so your real monthly income and rolling trends are always one click away.',
      'Ask ROVA AI on WhatsApp "What was my average monthly net income over the last 3 months?" anytime from ₦3,000/month (₦100 daily).',
    ],
    faqs: [
      {
        question: 'Should freelancers calculate income based on invoices sent or cash received?',
        answer: 'For personal budgeting and cash flow, use cash actually received. For accounting growth tracking, RovaFlow lets you see both cash inflows and unpaid receivables clearly.',
      },
      {
        question: 'How do freelancers handle international USD or GBP payments in Naira books?',
        answer: 'Record the actual Naira amount received into your local bank account after conversion so your ledger matches your bank statement accurately.',
      },
      {
        question: 'Does RovaFlow show 3, 6, and 12-month income comparisons?',
        answer: 'Yes. RovaFlow’s Dashboard and Reports Hub chart your monthly inflows, outflows, and net trends across 3, 6, and 12 months automatically.',
      },
    ],
  },
  {
    slug: 'how-to-keep-records-when-receiving-payments-from-different-clients',
    category: 'Freelancers & Self-Employed',
    searchQuestion: 'How do I keep records when I receive payments from different clients?',
    title: 'How to Keep Clean Records When Receiving Payments from Multiple Clients',
    metaTitle: 'How to Keep Records for Multiple Client Payments in Nigeria | RovaFlow',
    metaDescription:
      'Manage retainers, milestone deposits, and transfers from dozens of clients cleanly. Learn how to tag, match, and reconcile multi-client payments in RovaFlow.',
    keywords: 'keep records payments from different clients, multi client bookkeeping Nigeria, client payment tracking Nigeria, RovaFlow',
    lastUpdated: 'December 3, 2026',
    readTime: '5 min read',
    directAnswer:
      'Keep clean records across multiple clients by maintaining a separate customer profile for every client, issuing uniquely numbered invoices for each project, asking clients to include the invoice number in transfer narrations, and linking every incoming payment to its matching client and invoice inside RovaFlow.',
    conceptHeading: 'Why multi-client payments quickly become confusing without structure',
    conceptParagraphs: [
      'When you serve five, ten, or thirty clients at once, bank alerts rarely tell the full story. A client’s company name might differ from the personal account they used to transfer money, or two clients might send identical ₦150,000 transfers in the same week.',
      'Without a structured client ledger, you risk double-chasing someone who already paid or missing an unpaid milestone completely.',
    ],
    stepsHeading: 'How do you organize payments from multiple clients cleanly?',
    steps: [
      {
        title: 'Create a dedicated customer profile for every client',
        detail: 'Group all invoices, deposits, partial payments, and credit notes under each client’s single profile.',
      },
      {
        title: 'Use clear invoice numbers as payment references',
        detail: 'Ask clients to add your invoice number (e.g. INV-205) in their bank transfer narration for effortless matching.',
      },
      {
        title: 'Match every incoming bank alert to its invoice',
        detail: 'As soon as a transfer arrives, link it to the exact client invoice and mark it Paid or Partially Paid.',
      },
      {
        title: 'Issue instant digital receipts',
        detail: 'Sending a receipt immediately confirms payment to the client and locks in your internal audit trail.',
      },
    ],
    exampleHeading: 'Multi-client payment matching table example',
    exampleIntro:
      'Here is how a Lagos agency keeps five different client transfers crystal clear in one week:',
    exampleRows: [
      { item: 'Transfer from "A. Musa" (GTBank)', amount: '+₦250,000', note: 'Matched to Nova Estates · INV-201' },
      { item: 'Paystack Checkout Settlement', amount: '+₦180,000', note: 'Matched to Pearl Spa · INV-204' },
      { item: 'Access Bank Corporate Transfer', amount: '+₦400,000', note: 'Matched to Kora Foods · 50% Deposit' },
      { item: 'Zenith Transfer (No Narration)', amount: '+₦150,000', note: 'Confirmed & linked to Zenith Salon · INV-198' },
      { item: 'Total Weekly Client Collections', amount: '+₦980,000', note: '100% matched across 4 clients' },
    ],
    exampleTakeaway:
      'Even when a client pays from a personal account with a vague narration, linking it to their customer profile and invoice keeps your books spotless.',
    mistakesHeading: 'Common mistakes when handling multi-client payments',
    mistakes: [
      'Relying only on bank SMS narrations without matching transfers to invoices.',
      'Not recording upfront milestone deposits under the specific client’s account.',
      'Forgetting to send payment confirmation receipts, leading to client confusion later.',
      'Lumping all client revenue into one generic row with no customer breakdown.',
    ],
    rovaHeading: 'How RovaFlow organizes multi-client payments effortlessly',
    rovaParagraphs: [
      'RovaFlow combines a full Customer Directory, numbered PDF Invoicing, Paystack payment links, and one-click invoice linking right inside Add Transaction. Whenever a client pays, you deduct it straight from their open invoice and generate a receipt automatically.',
      'Pull any client’s full history or Statement of Account in seconds from ₦3,000/month (₦100 daily).',
    ],
    faqs: [
      {
        question: 'What if a client pays from someone else’s personal bank account?',
        answer: 'Simply edit the transaction description in RovaFlow to note the client name and link the payment directly to their open invoice so the balance updates accurately.',
      },
      {
        question: 'Can I see total revenue earned from a single client over a year?',
        answer: 'Yes. RovaFlow’s Customers & Statements page shows total billed, total paid, and remaining balance per client across any date range.',
      },
      {
        question: 'How do I record an upfront retainer deposit before finishing a project?',
        answer: 'Record it under Customer Deposit / Unearned Revenue and link it to the client so you know clearly what work is still owed.',
      },
    ],
  },
  {
    slug: 'what-accounting-records-should-self-employed-keep-in-nigeria',
    category: 'Freelancers & Self-Employed',
    searchQuestion: 'What accounting records should a self-employed person keep in Nigeria?',
    title: 'What Accounting Records Should a Self-Employed Person Keep in Nigeria?',
    metaTitle: 'What Accounting Records Should a Self-Employed Person Keep in Nigeria? | RovaFlow',
    metaDescription:
      'Essential accounting and tax records every self-employed Nigerian, freelancer, and sole proprietor should keep for Personal Income Tax (PIT), loans, and clean finances.',
    keywords: 'accounting records self employed person keep Nigeria, sole proprietor bookkeeping Nigeria, Personal Income Tax records Nigeria, RovaFlow',
    lastUpdated: 'December 3, 2026',
    readTime: '5 min read',
    directAnswer:
      'A self-employed person in Nigeria should keep five essential accounting records: a chronological log of all client income and invoices, receipts for deductible work expenses, dedicated business bank statements, records of work equipment/assets, and Personal Income Tax (PIT) filings along with their Tax Identification Number (TIN).',
    conceptHeading: 'Why self-employed Nigerians need clean accounting records',
    conceptParagraphs: [
      'Whether you are a consultant, doctor in private practice, fashion designer, content creator, or sole trader, Nigerian tax law treats self-employed individuals under Direct Assessment for Personal Income Tax (PIT) through your State Internal Revenue Service (such as LIRS in Lagos).',
      'Keeping proper accounting records ensures you pay tax only on your true net profit after legitimate business expenses, rather than facing high "Best of Judgment" estimated assessments from tax officers.',
    ],
    stepsHeading: 'Five accounting records every self-employed Nigerian should maintain',
    steps: [
      {
        title: 'Complete Income & Invoice Register',
        detail: 'Document every client payment, invoice issued, and cash fee earned throughout the tax year.',
      },
      {
        title: 'Deductible Business Expense Receipts',
        detail: 'Keep organized proof of workspace rent, internet, software, materials, power/fuel, transport, and professional fees.',
      },
      {
        title: 'Dedicated Bank Statements',
        detail: 'Archive monthly statements from the bank account used for your self-employed work.',
      },
      {
        title: 'Work Equipment & Asset Records',
        detail: 'Keep purchase receipts for laptops, cameras, machinery, or vehicles used for your trade.',
      },
      {
        title: 'TIN, PIT Filings & Relief Documentation',
        detail: 'Retain your Tax Identification Number (TIN), pension/NHIS/life assurance receipts, and annual tax clearance certificates.',
      },
    ],
    exampleHeading: 'Self-employed Nigerian annual record summary example',
    exampleIntro:
      'Here is how clean records help a self-employed Lagos consultant prepare for annual Personal Income Tax:',
    exampleRows: [
      { item: 'Total Annual Consulting Revenue', amount: '₦9,600,000', note: 'Verified via invoices & bank sync' },
      { item: 'Documented Work Expenses', amount: '-₦2,400,000', note: 'Office, data, software, travel, power' },
      { item: 'Verified Net Business Income', amount: '₦7,200,000', note: 'Clear Profit & Loss Statement' },
      { item: 'Pension & Statutory Relief Docs', amount: 'Saved in Cloud', note: 'Supports lawful tax reliefs' },
      { item: 'Tax Assessment Outcome', amount: 'Fair & Accurate', note: 'Avoids inflated estimated billing' },
    ],
    exampleTakeaway:
      'Proving ₦2,400,000 in genuine work expenses protects the consultant from being taxed unfairly on raw ₦9,600,000 gross turnover.',
    mistakesHeading: 'Common record-keeping mistakes self-employed Nigerians make',
    mistakes: [
      'Failing to keep receipts for work expenses, causing higher taxable income.',
      'Receiving business fees into a personal account mixed with family transfers.',
      'Not tracking annual totals until a tax demand notice arrives.',
      'Ignoring Tax Clearance Certificate (TCC) requirements needed for corporate contracts and visas.',
    ],
    rovaHeading: 'How RovaFlow keeps self-employed accounting records audit-ready',
    rovaParagraphs: [
      'RovaFlow organizes your freelance invoices, bank alerts, deductible expenses, equipment assets, and annual Profit & Loss automatically in one cloud workspace.',
      'With built-in Personal Income Tax (PIT) tracking and optional filing support starting from ₦3,000/month (₦100 daily), self-employed Nigerians stay compliant effortlessly.',
    ],
    faqs: [
      {
        question: 'Do self-employed Nigerians have to pay Personal Income Tax?',
        answer: 'Yes. Self-employed individuals earning taxable income in Nigeria file Personal Income Tax (PIT) annually with their State Internal Revenue Service.',
      },
      {
        question: 'Why does a self-employed person need a Tax Clearance Certificate (TCC)?',
        answer: 'A TCC is often required for corporate contracts, government bids, certain bank loans, and embassy visa applications.',
      },
      {
        question: 'Can RovaFlow track my expenses for Personal Income Tax filing?',
        answer: 'Yes. RovaFlow categorizes deductible work expenses automatically and generates a clean Profit & Loss statement ready for PIT filing.',
      },
    ],
  },
];
