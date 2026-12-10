import type { BlogArticleDef } from './blogTypes';

export const BLOG_NIGERIAN_BUSINESS_ARTICLES: BlogArticleDef[] = [
  {
    slug: 'how-do-i-reconcile-my-bank-statement-with-my-business-records',
    category: 'Business Finances & Bookkeeping',
    searchQuestion: 'How do I reconcile my bank statement with my business records?',
    title: 'How to Reconcile Your Bank Statement With Your Business Records in Nigeria',
    metaTitle: 'How to Reconcile a Nigerian Bank Statement With Your Books | RovaFlow',
    metaDescription:
      'Step-by-step guide to reconciling GTBank, Access, Zenith, PalmPay, and OPay statements with your business records—catching missing entries, duplicates, and bank charges.',
    keywords: 'reconcile bank statement Nigeria, bank reconciliation small business, PalmPay OPay statement reconciliation, RovaFlow',
    lastUpdated: 'December 10, 2026',
    readTime: '6 min read',
    directAnswer:
      'Reconcile your bank statement by comparing every credit and debit on your monthly bank PDF/CSV against your recorded ledger: match existing transactions, add missing bank charges or transfers, exclude internal self-transfers and duplicates, and confirm your closing book balance matches your bank closing balance.',
    conceptHeading: 'Why bank reconciliation catches silent errors',
    conceptParagraphs: [
      'Even careful business owners miss SMS charges, stamp duties, reversed transfers, or a busy Saturday bank alert. Reconciling your bank statement once a week or month guarantees your books match real money in the bank.',
    ],
    stepsHeading: '5-step bank statement reconciliation process',
    steps: [
      { title: 'Download your official bank statement (PDF or CSV)', detail: 'Export from GTBank, Access, Zenith, Kuda, PalmPay, or OPay for the exact month.' },
      { title: 'Ignore opening/closing summary lines', detail: 'Ensure your opening balance is never accidentally counted as new income.' },
      { title: 'Match recorded sales & expenses and flag duplicates', detail: 'Check Transaction IDs/References so already-recorded alerts are skipped.' },
      { title: 'Record missing bank charges, stamp duties & reversals', detail: 'Capture small statutory levies and tag refunds/reversals accurately.' },
      { title: 'Verify closing balance matches', detail: 'Once all items are classified, your book bank balance should match the statement closing balance.' },
    ],
    exampleHeading: 'Common differences found during reconciliation',
    exampleIntro: 'Why a book balance (₦812,400) differed from the bank statement (₦804,150):',
    exampleRows: [
      { item: 'Unrecorded Stamp Duty & SMS Charges', amount: '-₦4,250', note: 'Added as Bank Charges' },
      { item: 'Forgotten Dispatch Transfer (Friday night)', amount: '-₦4,000', note: 'Added as Logistics Expense' },
      { item: 'Duplicate Entry of ₦25,000 Sale', amount: 'Skipped', note: 'Caught by reference check' },
      { item: 'Reconciled Closing Balance', amount: '₦804,150', note: 'Exact match with bank' },
    ],
    exampleTakeaway:
      'Reconciliation takes minutes with AI and gives you 100% confidence in your financial statements.',
    mistakesHeading: 'Reconciliation mistakes',
    mistakes: [
      'Importing the same statement twice without duplicate reference protection.',
      'Counting transfers between your own two accounts as revenue and expense.',
    ],
    rovaHeading: 'Reconcile 30+ page bank statements in minutes with RovaFlow',
    rovaParagraphs: [
      'RovaFlow’s AI Bank Statement Engine unlocks password-protected PDFs (without saving passwords), groups repeated counterparties, auto-skips duplicate Transaction IDs, excludes opening balances and internal transfers, and posts confirmed classifications straight into your ledger.',
    ],
    faqs: [
      { question: 'Does RovaFlow support PalmPay and OPay PDF statements?', answer: 'Yes. RovaFlow supports PalmPay, OPay, GTBank, Access, Zenith, and other Nigerian PDF and CSV bank statements—including password-protected PDFs.' },
    ],
  },
  {
    slug: 'how-do-i-keep-track-of-pos-transactions-in-my-business',
    category: 'Business Finances & Bookkeeping',
    searchQuestion: 'How do I keep track of POS transactions in my business?',
    title: 'How to Keep Track of POS Transactions and Settlements in Your Business',
    metaTitle: 'How to Track POS Transactions & Charges in Nigeria | RovaFlow',
    metaDescription:
      'Learn how to record POS terminal sales, settlement delays, failed debits, and POS commission charges cleanly in Nigeria (Moniepoint, OPay, PalmPay, Paystack).',
    keywords: 'track POS transactions business Nigeria, Moniepoint OPay POS bookkeeping, POS charges accounting, RovaFlow',
    lastUpdated: 'December 10, 2026',
    readTime: '5 min read',
    directAnswer:
      'Track POS transactions by printing or saving your daily End-of-Day (EOD) terminal summary, recording the gross sale amount as Sales Revenue, logging the POS provider’s commission fee separately as Bank/POS Charges, and matching the net settlement to your bank account.',
    conceptHeading: 'Always record Gross Sale + POS Fee—not just the net payout',
    conceptParagraphs: [
      'When a customer pays ₦50,000 on your Moniepoint, OPay, or bank POS terminal and the provider deducts ₦250 leaving ₦49,750 in your wallet, your true sale was ₦50,000 and your Bank/POS Charge was ₦250.',
      'Separating the two keeps your sales totals aligned with your receipts and captures every deductible POS fee.',
    ],
    stepsHeading: 'How to manage POS bookkeeping cleanly',
    steps: [
      { title: 'Print or screenshot the daily POS End-of-Day report', detail: 'Check total approved transactions vs. failed/reversed attempts.' },
      { title: 'Record gross POS sales', detail: 'Log the full customer amount under Sales Revenue (POS).' },
      { title: 'Record POS charges separately', detail: 'Log transaction fees and terminal maintenance under Bank Charges.' },
      { title: 'Verify failed/reversed transactions', detail: 'Never count a declined or reversed POS slip as a completed sale.' },
    ],
    exampleHeading: 'Daily POS settlement breakdown',
    exampleIntro: 'Reconciling 12 POS transactions totaling ₦240,000:',
    exampleRows: [
      { item: 'Gross Approved POS Sales (12 cards)', amount: '+₦240,000', note: 'Sales Revenue' },
      { item: 'POS Transaction Commissions', amount: '-₦1,400', note: 'Bank Charges (Expense)' },
      { item: 'Net Amount Settled to Bank/Wallet', amount: '₦238,600', note: 'Matches bank credit' },
    ],
    exampleTakeaway:
      'Recording gross sales and POS fees separately keeps both your revenue and bank balance 100% matched.',
    mistakesHeading: 'POS bookkeeping mistakes',
    mistakes: [
      'Ignoring POS fees (which silently add up to ₦30,000–₦100,000+ a year).',
      'Failing to cross-check staff POS slips against actual wallet settlements.',
    ],
    rovaHeading: 'Track POS settlements & fees effortlessly in RovaFlow',
    rovaParagraphs: [
      'RovaFlow imports Moniepoint, OPay, PalmPay, and Paystack settlements cleanly and automatically tags POS/bank charges so your daily EOD reconciliation takes minutes.',
    ],
    faqs: [
      { question: 'What if my POS settles the next morning instead of same day?', answer: 'Record the sale on the day the customer bought, then match the next-morning bank settlement to clear the balance without double-counting.' },
    ],
  },
  {
    slug: 'how-do-i-manage-business-finances-when-customers-pay-through-different-bank-accounts',
    category: 'Business Finances & Bookkeeping',
    searchQuestion: 'How do I manage business finances when customers pay through different bank accounts?',
    title: 'How to Manage Finances When Customers Pay Into Different Bank Accounts',
    metaTitle: 'Managing Multiple Business Bank Accounts in Nigeria | RovaFlow',
    metaDescription:
      'Use PalmPay, OPay, GTBank, and Access Bank together without losing track of profit or double-counting transfers between your own accounts.',
    keywords: 'customers pay different bank accounts Nigeria, multiple bank accounts bookkeeping, manage OPay GTBank Moniepoint, RovaFlow',
    lastUpdated: 'December 10, 2026',
    readTime: '5 min read',
    directAnswer:
      'Manage multiple receiving accounts by adding each bank/fintech account inside one unified bookkeeping dashboard, consolidating every sale into one Profit & Loss report, and always tagging transfers between your own accounts as Internal Transfers so they are never counted as income twice.',
    conceptHeading: 'Multiple bank accounts are normal in Nigeria—fragmented records are the problem',
    conceptParagraphs: [
      'Because of bank network downtime, many Nigerian businesses keep 2 or 3 receiving accounts (for example, a traditional bank plus Moniepoint, OPay, or PalmPay). The danger comes when you move money from OPay to GTBank and forget—or never combine all three accounts into one monthly total.',
    ],
    stepsHeading: 'How to keep multiple business accounts clean',
    steps: [
      { title: 'Add all active business accounts into one ledger', detail: 'Track each bank and wallet balance side by side in one dashboard.' },
      { title: 'Tag sweeps between your own accounts as Internal Transfers', detail: 'Moving ₦300,000 from PalmPay to GTBank is a transfer—not an expense on PalmPay and not income on GTBank.' },
      { title: 'Pick one primary settlement account for Paystack & invoices', detail: 'Simplifies reconciliation and supplier payouts.' },
      { title: 'Reconcile all accounts at month-end', detail: 'Upload statements from each active account so your total business profit reflects 100% of sales.' },
    ],
    exampleHeading: 'Consolidating 3 accounts without double-counting',
    exampleIntro: 'Weekly inflow across GTBank, OPay, and PalmPay:',
    exampleRows: [
      { item: 'GTBank Customer Transfers', amount: '+₦420,000', note: 'Sales Revenue' },
      { item: 'OPay POS & Transfer Sales', amount: '+₦290,000', note: 'Sales Revenue' },
      { item: 'Sweep from OPay → GTBank', amount: '₦250,000', note: 'Internal Transfer (Excluded from P&L)' },
      { item: 'True Combined Weekly Revenue', amount: '₦710,000', note: 'Zero double-counting' },
    ],
    exampleTakeaway:
      'One unified ledger gives you total cash across all banks plus true combined profit.',
    mistakesHeading: 'Multi-account mistakes',
    mistakes: [
      'Counting inter-account sweeps as new sales.',
      'Forgetting to include one secondary fintech account when calculating monthly revenue or tax.',
    ],
    rovaHeading: 'Consolidate all your Nigerian accounts in RovaFlow',
    rovaParagraphs: [
      'RovaFlow tracks multiple bank accounts and cash in one place, auto-detects own-name transfers when importing statements, and gives you one accurate Profit & Loss and Balance Sheet.',
    ],
    faqs: [
      { question: 'Does RovaFlow prevent double-counting when I transfer between my own accounts?', answer: 'Yes. RovaFlow automatically identifies own-name transfers and internal savings wallet moves so they never inflate income or expenses.' },
    ],
  },
  {
    slug: 'how-do-i-calculate-profit-when-the-price-of-goods-keeps-changing',
    category: 'Business Management & Growth',
    searchQuestion: 'How do I calculate profit when the price of goods keeps changing?',
    title: 'How to Calculate Profit When Supplier Prices Keep Changing in Nigeria',
    metaTitle: 'Calculate Profit When Supplier Prices Keep Changing | RovaFlow',
    metaDescription:
      'Protect your business capital during rapid price changes in Nigeria by tracking weighted-average / FIFO cost and pricing off replacement cost.',
    keywords: 'calculate profit when prices keep changing Nigeria, replacement cost pricing, inflation profit margin Nigeria, RovaFlow',
    lastUpdated: 'December 10, 2026',
    readTime: '5 min read',
    directAnswer:
      'When supplier prices keep changing, record every restock batch at its exact purchase cost (including waybill) to calculate true accounting profit—and set your selling prices based on today’s *replacement cost* so every sale funds the next restock plus a real profit margin.',
    conceptHeading: 'Accounting profit vs. replacement-cost survival',
    conceptParagraphs: [
      'Suppose you bought a carton for ₦20,000 last month and sold it today for ₦24,000. On paper, you made ₦4,000 profit. But if the supplier now sells that same carton for ₦25,000, you just lost ₦1,000 of real purchasing power!',
      'Tracking each restock batch chronologically lets you see both historical cost and current replacement cost.',
    ],
    stepsHeading: 'How to price and calculate profit accurately when prices move',
    steps: [
      { title: 'Log every restock batch with its exact unit cost', detail: 'Never overwrite old costs blindly—record each batch’s date, quantity, and unit price.' },
      { title: 'Check current wholesale price before quoting big orders', detail: 'Confirm today’s supplier cost before locking in large customer quotes.' },
      { title: 'Add your target margin on top of replacement cost', detail: 'If replacement cost is ₦25,000 and you need 25% gross margin, sell at ₦33,500.' },
      { title: 'Review top-selling SKUs every 2 weeks', detail: 'Update shelf prices promptly when supplier invoices rise.' },
    ],
    exampleHeading: 'Old-cost pricing vs. replacement-cost pricing',
    exampleIntro: 'Selling 10 cartons when wholesale cost rose from ₦20,000 to ₦25,000:',
    exampleRows: [
      { item: 'Selling at old price (₦24,000 × 10)', amount: '₦240,000', note: 'Cannot even buy 10 new cartons (₦250k)!' },
      { item: 'Selling at replacement-adjusted price (₦31,000 × 10)', amount: '₦310,000', note: 'Covers ₦250k restock + ₦60k true margin' },
    ],
    exampleTakeaway:
      'Pricing off current replacement cost protects your stock capital from silently shrinking.',
    mistakesHeading: 'Inflation pricing mistakes',
    mistakes: [
      'Keeping old prices for weeks out of fear of losing buyers while quietly losing capital.',
      'Not tracking unit cost changes per restock batch.',
    ],
    rovaHeading: 'Track chronological restock costs and margins in RovaFlow',
    rovaParagraphs: [
      'RovaFlow’s Inventory module records every restock batch chronologically with exact unit costs and selling margins so you immediately spot shrinking margins when supplier prices jump.',
    ],
    faqs: [
      { question: 'How often should I check my product margins in Nigeria?', answer: 'Review your top 20 fast-moving products every time you receive a new supplier invoice.' },
    ],
  },
  {
    slug: 'how-do-i-know-if-i-am-selling-my-products-at-a-loss',
    category: 'Business Management & Growth',
    searchQuestion: 'How do I know if I am selling my products at a loss?',
    title: 'How to Know If You Are Selling Your Products at a Loss',
    metaTitle: 'How to Know If You Are Selling Products at a Loss | RovaFlow',
    metaDescription:
      'Use the true landed-cost + overhead check to spot hidden loss-making products in your shop or online store before they drain your capital.',
    keywords: 'selling products at a loss Nigeria, product profitability check, unit economics small business, RovaFlow',
    lastUpdated: 'December 10, 2026',
    readTime: '5 min read',
    directAnswer:
      'You are selling a product at a loss whenever its Selling Price is lower than its Landed Cost (wholesale price + waybill + packaging) plus its share of selling costs (delivery subsidy, POS/Paystack fee, ads, and shop overhead).',
    conceptHeading: 'Hidden costs that turn "profitable" items into silent losses',
    conceptParagraphs: [
      'A product bought for ₦8,000 and sold for ₦10,000 looks like a ₦2,000 profit—until you subtract ₦600 waybill, ₦500 branded bag, ₦1,000 "free delivery" promo, and ₦300 ad cost. Suddenly every unit sold loses ₦400!',
    ],
    stepsHeading: '4-step product profitability test',
    steps: [
      { title: 'Calculate full Landed Cost per unit', detail: 'Wholesale price + transport/waybill ÷ number of units.' },
      { title: 'Add direct selling costs per order', detail: 'Include packaging, POS/Paystack fees, sales commissions, and any subsidized delivery.' },
      { title: 'Factor in your overhead percentage', detail: 'If overhead is 15% of sales, every item needs a gross margin well above 15% to produce net profit.' },
      { title: 'Audit your top 10 sellers first', detail: 'Fixing a loss-making bestseller transforms your cash flow overnight.' },
    ],
    exampleHeading: 'Spotting a hidden loss-making product',
    exampleIntro: 'True unit math on an online fashion item sold for ₦15,000:',
    exampleRows: [
      { item: 'Selling Price', amount: '+₦15,000', note: 'Customer pays' },
      { item: 'Wholesale Cost + Waybill Share', amount: '-₦11,500', note: 'Landed stock cost' },
      { item: 'Packaging + Free Delivery Promo + Ads', amount: '-₦4,100', note: 'Direct order costs' },
      { item: 'True Profit per Unit Sold', amount: '-₦600 LOSS', note: 'Losing money on every order!' },
    ],
    exampleTakeaway:
      'Either raise the price to ₦18,500+, charge delivery separately, or bundle items to protect your margin.',
    mistakesHeading: 'Pricing blind spots',
    mistakes: [
      'Offering "free delivery" without building the dispatch fee into your product price.',
      'Matching a competitor’s price without checking your own landed cost.',
    ],
    rovaHeading: 'See real unit costs and profit margins in RovaFlow',
    rovaParagraphs: [
      'RovaFlow tracks product cost price, selling price, and live Profit & Loss margins so you never keep selling an item that quietly drains your business.',
    ],
    faqs: [
      { question: 'Is it ever okay to sell one product at cost?', answer: 'Only intentionally as a short-term loss-leader when customers reliably buy high-margin add-ons in the same order.' },
    ],
  },
  {
    slug: 'how-do-i-manage-my-business-finances-during-inflation',
    category: 'Business Management & Growth',
    searchQuestion: 'How do I manage my business finances during inflation?',
    title: 'How to Manage Your Small Business Finances During Inflation in Nigeria',
    metaTitle: 'How to Manage Business Finances During Inflation in Nigeria | RovaFlow',
    metaDescription:
      '7 practical financial strategies for Nigerian SMEs to protect margins, preserve working capital, control costs, and stay profitable during inflation.',
    keywords: 'manage business finances during inflation Nigeria, protect margins inflation SME, Nigerian business survival, RovaFlow',
    lastUpdated: 'December 10, 2026',
    readTime: '6 min read',
    directAnswer:
      'To survive and grow during inflation in Nigeria, re-price regularly based on replacement cost, shorten customer credit terms, focus capital on fast-moving high-margin goods, cut avoidable overhead (like fuel waste), and track weekly cash flow and net margins closely.',
    conceptHeading: 'Why inflation punishes slow record-keeping',
    conceptParagraphs: [
      'In an inflationary environment, yesterday’s cost numbers are already outdated. Businesses that only review their books once a year wake up to find their working capital has shrunk in half.',
    ],
    stepsHeading: '6 inflation-proof financial habits for Nigerian SMEs',
    steps: [
      { title: 'Review selling prices every 2–4 weeks', detail: 'Small, regular adjustments based on replacement cost are easier for customers than sudden 40% jumps.' },
      { title: 'Shorten credit periods', detail: 'Money paid 60 days late buys less stock than money collected today—use deposits and Paystack links.' },
      { title: 'Prioritize fast-moving stock', detail: 'Keep cash turning over quickly instead of locking capital in slow-selling items.' },
      { title: 'Audit energy & logistics costs', detail: 'Batch customer deliveries and track fuel/power spending with strict monthly budgets.' },
      { title: 'Offer smaller value packs or bundles', detail: 'Protect margins while keeping products affordable for budget-conscious buyers.' },
      { title: 'Monitor real-time Profit & Loss weekly', detail: 'Spot margin compression immediately and act.' },
    ],
    exampleHeading: 'Protecting capital during 25% annual cost inflation',
    exampleIntro: 'Key levers that protect a ₦2M/month retail business:',
    exampleRows: [
      { item: 'Shortening credit from 30 days → 7 days', amount: 'Faster turnover', note: 'Preserves restock purchasing power' },
      { item: 'Monthly replacement-cost price review', amount: '+8% margin saved', note: 'Stops silent capital erosion' },
      { item: 'Category budgets on fuel & dispatch', amount: '₦95,000/mo saved', note: 'Direct boost to net profit' },
    ],
    exampleTakeaway:
      'Fast financial visibility is your strongest defense against inflation.',
    mistakesHeading: 'Inflation mistakes',
    mistakes: [
      'Holding excess cash idle without a plan while supplier prices climb.',
      'Offering long 45–60 day credit terms without inflation clauses or deposits.',
    ],
    rovaHeading: 'Stay ahead of rising costs with RovaFlow',
    rovaParagraphs: [
      'RovaFlow gives Nigerian SMEs live Profit & Loss margins, category budgets, fast Paystack invoice collection, and inventory cost tracking so you adapt faster than rising costs.',
    ],
    faqs: [
      { question: 'Should I bulk-buy stock to beat inflation?', answer: 'Only for fast-moving items with guaranteed demand—never drain your essential operating cash reserve to hoard slow-moving stock.' },
    ],
  },
  {
    slug: 'how-do-i-prepare-financial-records-for-my-small-business-in-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'How do I prepare financial records for my small business in Nigeria?',
    title: 'How to Prepare Proper Financial Records for Your Small Business in Nigeria',
    metaTitle: 'Prepare Financial Records for a Small Business in Nigeria | RovaFlow',
    metaDescription:
      'Complete guide to preparing bank-ready, investor-ready, and Nigeria Tax Act 2025 (NRS/FIRS) compliant financial records for Nigerian small businesses.',
    keywords: 'prepare financial records small business Nigeria, financial statements Nigeria SME, NTA 2025 records, RovaFlow',
    lastUpdated: 'December 10, 2026',
    readTime: '6 min read',
    directAnswer:
      'To prepare proper financial records in Nigeria, maintain a complete log of daily sales and expenses backed by invoices, receipts, and reconciled bank statements, and generate four core statements: General Ledger, Trial Balance, Profit & Loss (Income Statement), and Balance Sheet (plus Cash Flow).',
    conceptHeading: 'What banks, investors, and Nigerian tax authorities expect',
    conceptParagraphs: [
      'Whether you are applying for a commercial bank loan, CAC annual return, grant funding, or filing taxes under the Nigeria Tax Act 2025 (NTA 2025), raw bank statements alone are not enough. Institutions want organized, balanced financial statements backed by verifiable transaction trails.',
    ],
    stepsHeading: '5 steps to prepare audit-ready financial records in Nigeria',
    steps: [
      { title: 'Gather all business bank statements & cash records', detail: 'Include every bank, PalmPay, OPay, and Moniepoint account used for business.' },
      { title: 'Classify every inflow and outflow accurately', detail: 'Separate sales revenue from loans, capital contributions, refunds, and internal transfers.' },
      { title: 'Record unpaid invoices, vendor bills & fixed assets', detail: 'Ensure receivables, payables, inventory, and equipment appear accurately on your Balance Sheet.' },
      { title: 'Generate balanced financial statements', detail: 'Produce your Trial Balance, Profit & Loss, Balance Sheet, and Cash Flow Statement.' },
      { title: 'Store supporting documents for 6 years', detail: 'Keep digital copies of invoices, receipts, and bank statements backed up in the cloud.' },
    ],
    exampleHeading: 'Core financial record pack for a Nigerian SME',
    exampleIntro: 'The 5 documents that make your business loan-ready and tax-ready:',
    exampleRows: [
      { item: '1. Profit & Loss Statement', amount: 'Revenue & Net Profit', note: 'Proves business profitability' },
      { item: '2. Balance Sheet', amount: 'Assets, Debts & Equity', note: 'Proves financial health' },
      { item: '3. Cash Flow Statement', amount: 'Cash Movement', note: 'Shows real liquidity' },
      { item: '4. Trial Balance & General Ledger', amount: 'Balanced Debits/Credits', note: 'Accountant & audit verification' },
      { item: '5. Tax & Supporting Docs Pack', amount: 'VAT, CIT, WHT, PIT', note: 'Ready for NRS / State IRS' },
    ],
    exampleTakeaway:
      'Maintaining these records continuously throughout the year eliminates year-end panic and expensive accounting cleanups.',
    mistakesHeading: 'Record preparation mistakes',
    mistakes: [
      'Waiting until a bank or tax deadline to reconstruct 12 months of missing records.',
      'Submitting raw bank statements where loans and self-transfers look like taxable income.',
    ],
    rovaHeading: 'Generate all 5 financial statements automatically in RovaFlow',
    rovaParagraphs: [
      'RovaFlow is a Nigerian financial technology platform providing AI-powered bookkeeping and financial management tools for small businesses and SMEs. Upload your bank statements, record daily operations, and export balanced General Ledger, Trial Balance, Profit & Loss, Balance Sheet, and Cash Flow statements anytime.',
    ],
    faqs: [
      { question: 'Can RovaFlow prepare records for both registered companies and unregistered small businesses?', answer: 'Yes. RovaFlow works for sole proprietors, CAC Business Names, Limited Liability Companies, and individuals tracking Personal Income Tax.' },
    ],
  },
];
