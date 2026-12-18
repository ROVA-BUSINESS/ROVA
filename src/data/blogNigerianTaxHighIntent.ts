import type { BlogArticleDef } from './blogTypes';

export const BLOG_NIGERIAN_TAX_HIGH_INTENT_ARTICLES: BlogArticleDef[] = [
  // 2. How to check my TIN number online
  {
    slug: 'how-to-check-and-verify-your-tin-number-online-in-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'How do I check my TIN number online in Nigeria?',
    title: 'How to Check and Verify Your TIN Number Online in Nigeria (JTB, FIRS & CAC Lookup)',
    metaTitle: 'How to Check Your TIN Number Online in Nigeria (Free Lookup) | RovaFlow',
    metaDescription:
      'Forgot your Tax Identification Number or want to confirm if one already exists for your NIN, BVN, or CAC business? Step-by-step free online lookup via JTB and FIRS TaxPro-Max.',
    keywords:
      'how to check my TIN number online Nigeria, verify TIN JTB portal, retrieve forgotten TIN Nigeria BVN NIN, FIRS TIN verification',
    lastUpdated: 'December 18, 2026',
    readTime: '4 min read',
    directAnswer:
      'You can check and verify your Nigerian Tax Identification Number (TIN) free online through the official **Joint Tax Board (JTB) TIN Verification Portal** (`tinverification.jtb.gov.ng`) or the **FIRS / NRS TaxPro-Max TIN Lookup** page (`apps.firs.gov.ng/tinverification`). Individuals can search with their **BVN, NIN, or phone number and date of birth**, while registered businesses can search with their **CAC RC or BN registration number**.',
    conceptHeading: 'Why you might already have a TIN without knowing it',
    conceptParagraphs: [
      'Many Nigerians apply for a second TIN unnecessarily without realizing that recent **CAC Limited Company incorporations** auto-generate a corporate TIN immediately upon registration, and many bank BVN/NIN onboarding records already have a linked **10-digit Joint Tax Board (JTB) TIN**.',
      'Checking online first avoids creating duplicate tax profiles or paying third-party middlemen for a lookup that takes under two minutes.',
    ],
    stepsHeading: 'How to check or verify your Nigerian TIN in 4 steps',
    steps: [
      {
        title: '1. Check your CAC Certificate or Status Report first (for companies)',
        detail:
          'For recently incorporated Limited Liability Companies (RC), look at the bottom of your CAC Certificate of Incorporation—your corporate TIN is often printed directly on it.',
      },
      {
        title: '2. Open the official JTB TIN Verification portal',
        detail:
          'Go to **tinverification.jtb.gov.ng** (always check the `.gov.ng` domain) and pick **Individual** (search by BVN or NIN + Date of Birth) or **Non-Individual** (search by CAC RC/BN Number).',
      },
      {
        title: '3. Cross-check corporate status on FIRS / NRS TIN Lookup',
        detail:
          'For Limited Companies, Business Names, or vendor verification, confirm tax office mapping on **apps.firs.gov.ng/tinverification** using your RC/BN number or exact registered name.',
      },
      {
        title: '4. Save the exact tax office name & TIN cleanly',
        detail:
          'Screenshot or note your verified TIN and assigned Tax Office (e.g., MSTO Ikeja or State IRS) and enter it into your invoicing and accounting profile.',
      },
    ],
    exampleHeading: 'Which details retrieve which TIN in Nigeria',
    exampleIntro: 'Use the right identifier for fast search results:',
    exampleRows: [
      { item: 'Individual / Freelancer / Employee', amount: 'BVN or NIN + DOB', note: 'Returns 10-digit JTB TIN on tinverification.jtb.gov.ng' },
      { item: 'Limited Company (RC)', amount: 'CAC RC Number', note: 'Works on both FIRS TIN Verification & JTB Non-Individual lookup' },
      { item: 'Business Name (BN)', amount: 'BN Number or Owner BVN', note: 'Verify exact registered name spelling on CAC' },
    ],
    exampleTakeaway:
      'Checking `.gov.ng` verification portals takes two minutes and saves you from duplicate TIN errors.',
    mistakesHeading: 'Common lookup mistakes in Nigeria',
    mistakes: [
      'Searching with "RC 123456" vs "123456" when a portal expects digits without prefixes (or vice versa—try both formats).',
      'Typing your personal nickname instead of the exact name printed on your NIN/BVN or CAC certificate.',
      'Entering personal BVN/NIN details on fake non-`.gov.ng` clone websites.',
    ],
    rovaHeading: 'Store your verified TIN on all RovaFlow invoices and tax records',
    rovaParagraphs: [
      'Once verified, enter your TIN once in RovaFlow Settings → Business Profile so every PDF invoice, receipt, WHT deduction schedule, and tax export carries the exact government identifier.',
    ],
    faqs: [
      {
        question: 'My NIN/BVN shows "No TIN Found" on the JTB portal—what next?',
        answer:
          'Simply click Individual (or Non-Individual) TIN Registration on the same JTB portal to generate a free TIN, or walk into the nearest State IRS / NRS tax office.',
      },
      {
        question: 'Does checking my TIN online cost any money?',
        answer:
          'No—JTB and FIRS/NRS TIN verification portals are 100% free public government tools.',
      },
    ],
  },

  // 3. How to link NIN to TIN
  {
    slug: 'how-to-link-nin-to-tin-in-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'How do I link my NIN to my TIN in Nigeria?',
    title: 'How to Link Your NIN to Your TIN in Nigeria (JTB, LIRS & Bank Sync Guide)',
    metaTitle: 'How to Link NIN to TIN in Nigeria (Step-by-Step 2026 Guide) | RovaFlow',
    metaDescription:
      'Need to link your National Identification Number (NIN) to your Tax Identification Number (TIN) or State Payer ID in Nigeria? Follow this official JTB, e-Tax, and tax office verification guide.',
    keywords:
      'how to link NIN to TIN Nigeria, link NIN to JTB TIN online, link NIN to LIRS Payer ID eTax, NIN BVN TIN harmonization Nigeria',
    lastUpdated: 'December 18, 2026',
    readTime: '5 min read',
    directAnswer:
      'To link your **NIN to your TIN** in Nigeria, first verify whether your 10-digit JTB TIN is already mapped to your NIN/BVN on **tinverification.jtb.gov.ng**. If your older TIN or State Payer ID (like Lagos LIRS `N-` ID) is unlinked, update your profile online via the **JTB Portal** or your **State IRS portal** (such as **etax.lirs.net → Update Profile / Link NIN**), or visit any nearby State IRS / NRS tax desk with your NIN slip and TIN so name and date-of-birth records harmonize cleanly.',
    conceptHeading: 'Why Nigerian banks and tax portals now require NIN–TIN harmonization',
    conceptParagraphs: [
      'Under Nigeria’s digital identity and tax administration alignment, NIMC (NIN), CBN bank verification (BVN), CAC registrations, and tax profiles (JTB / NRS / State IRS) are increasingly matched automatically. If your older tax profile was created years ago without an 11-digit NIN, portals can block TCC generation or bank account upgrades.',
      'Even more common: minor differences between your **NIN record** (such as middle name order or date of birth) and your old **Payer ID** prevent automatic linking until harmonized.',
    ],
    stepsHeading: 'How to link your NIN to your TIN step by step',
    steps: [
      {
        title: '1. Confirm your exact NIN details match your TIN profile',
        detail:
          'Check that your First Name, Middle Name, Surname, and Date of Birth on your NIMC NIN slip match your bank BVN and tax registration.',
      },
      {
        title: '2. Test JTB Verification using your NIN first',
        detail:
          'Visit **tinverification.jtb.gov.ng** and search using your NIN. If your existing TIN pops up, your NIN and JTB TIN are already linked!',
      },
      {
        title: '3. Update via State IRS e-Tax (e.g., Lagos LIRS) or JTB Profile',
        detail:
          'Log into your State IRS taxpayer portal (on LIRS e-Tax, navigate to Taxpayer Profile → NIN/BVN Update) and verify with OTP sent to your registered NIN/BVN phone number.',
      },
      {
        title: '4. Visit a tax desk only if there is a name/DOB mismatch',
        detail:
          'If online OTP validation fails because your old tax profile had a typo or maiden name, take your NIN slip, TIN printout, and valid ID to the tax office for instant data merging.',
      },
    ],
    exampleHeading: 'Quick NIN-to-TIN troubleshooting scenarios',
    exampleIntro: 'Check which scenario fits your profile:',
    exampleRows: [
      { item: 'TIN Retrieved When Searching NIN on JTB', amount: 'Already Linked', note: 'No further action needed—you are harmonized' },
      { item: 'Old State Payer ID Missing NIN', amount: 'Portal Profile Update', note: 'Link NIN inside State e-Tax portal with OTP' },
      { item: 'Name Order / DOB Differs Between NIN & TIN', amount: 'Manual Desk Harmonization', note: 'Bring NIN slip + ID to State IRS / MSTO office' },
    ],
    exampleTakeaway:
      'Fixing NIN–TIN mismatches early avoids sudden holds on Tax Clearance Certificates and corporate bank upgrades.',
    mistakesHeading: 'Avoid these NIN–TIN linking mistakes',
    mistakes: [
      'Registering a brand-new duplicate TIN because your old one didn’t show under NIN yet (always check by BVN + Name first!).',
      'Trying to use a personal individual NIN/TIN instead of a Limited Company’s corporate TIN on corporate portals.',
      'Sharing your NIN slip and OTP with unauthorized online "agents" on social media.',
    ],
    rovaHeading: 'Keep harmonized employee & company TINs cleanly tracked in RovaFlow',
    rovaParagraphs: [
      'Inside RovaFlow Payroll & Settings, employers store each employee’s verified TIN/Payer ID, State of Tax Residence, and PFA RSA number cleanly—ensuring Monthly PAYE and Form H1 uploads never bounce for unlinked IDs.',
    ],
    faqs: [
      {
        question: 'Does a Limited Liability Company have an NIN?',
        answer:
          'No—companies use their CAC **RC Number** and corporate TIN, though the company’s individual directors/shareholders link their personal NIN/BVN on CAC and individual tax records.',
      },
      {
        question: 'How much does linking NIN to TIN cost?',
        answer:
          'Zero naira—all official identity harmonization on JTB and State/NRS tax portals is completely free.',
      },
    ],
  },

  // 7. New tax law in Nigeria: what changes for workers
  {
    slug: 'new-nigerian-tax-law-what-changes-for-workers-and-salary-earners',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'What changes for salary workers under the new tax law in Nigeria?',
    title: 'New Tax Law in Nigeria (2026): What Actually Changes for Workers & Salary Earners?',
    metaTitle: 'New Nigerian Tax Law (2026): What Changes for Salary Workers | RovaFlow',
    metaDescription:
      'Exact breakdown of how Nigeria’s 2026 tax reform (Nigeria Tax Act 2025) affects monthly salary earners: ₦800k tax-free band, minimum-wage PAYE exemption, Rent Relief up to ₦500k, and progressive take-home pay.',
    keywords:
      'new tax law Nigeria what changes for workers, Nigeria Tax Act 2025 salary workers, PAYE changes 2026 Nigeria, Rent Relief 500000 Nigeria',
    lastUpdated: 'December 18, 2026',
    readTime: '6 min read',
    directAnswer:
      'Under Nigeria’s 2026 tax law (Nigeria Tax Act 2025), **low- and middle-income salary workers receive substantial tax relief**: (1) full-time earners at or below the national minimum wage pay **₦0 PAYE**; (2) the first **₦800,000** of annual chargeable income is taxed at **0%**; (3) the old Consolidated Relief Allowance (CRA) is replaced by simpler exempt bands plus verified **Rent Relief (20% of annual rent paid, capped at ₦500,000/year)** alongside tax-exempt Pension (8%), NHF, and NHIS; and (4) only very high earners enter top progressive tax brackets.',
    conceptHeading: 'How 2026 PAYE differs from the old PITA 2011 rules for Nigerian employees',
    conceptParagraphs: [
      'For over a decade, Nigerian payroll teams computed PAYE using the 2011 Personal Income Tax Act formula (Consolidated Relief Allowance of ₦200k/1% + 20% gross, followed by narrow bands from 7% up to 24%). Under that old rule, even low-paid clerks earning ₦80,000–₦120,000/month saw PAYE deducted every payday.',
      'The 2026 framework simplifies and updates the relief structure dramatically: a generous **₦800,000 tax-free chargeable band**, minimum-wage protection, and targeted **Rent Relief** mean typical junior and mid-level staff see noticeably lower monthly PAYE—while higher executives bear progressive rates fairly.',
    ],
    stepsHeading: 'Five concrete changes workers see on their 2026 payslip',
    steps: [
      {
        title: '1. Minimum wage earners pay ₦0 PAYE',
        detail:
          'Workers earning at or below the national minimum wage (₦70,000/month) are explicitly exempt from income tax deductions.',
      },
      {
        title: '2. First ₦800,000 of chargeable income is 0% Tax-Free',
        detail:
          'After subtracting employee pension (8%), NHF, NHIS, and eligible Rent Relief, the first ₦800,000/year carries zero tax.',
      },
      {
        title: '3. Tenants gain Rent Relief up to ₦500,000/year',
        detail:
          'Renters can deduct 20% of annual rent paid (up to ₦500,000 maximum relief) against taxable income when tenancy proof is submitted to HR.',
      },
      {
        title: '4. Pension (8%), NHF (2.5% of Basic) & NHIS stay 100% tax-exempt',
        detail:
          'Statutory retirement, housing, and health insurance deductions still come off before progressive tax bands apply.',
      },
      {
        title: '5. Minimum wage & small bonus increases stay protected cleanly',
        detail:
          'Clear progressive tax slabs mean earning a promotion never leaves you taking home less net cash than before.',
      },
    ],
    exampleHeading: 'Old PITA 2011 vs New 2026 Worker Rule comparison',
    exampleIntro: 'Key shifts employees and HR managers should verify on payroll:',
    exampleRows: [
      { item: 'Minimum Wage Salary (≤ ₦70k/mo)', amount: '₦0 PAYE', note: 'Fully protected from monthly PAYE' },
      { item: 'Tax-Free Chargeable Income Band', amount: 'First ₦800,000 (0%)', note: 'Significantly shields entry & mid-level earners' },
      { item: 'Housing Allowance / Rent Support', amount: '20% Rent (Cap ₦500k)', note: 'Submit signed tenancy agreement + payment proof to HR' },
      { item: 'Employee Pension Contribution', amount: '8% Tax-Exempt', note: 'Deducted before computing progressive PAYE' },
    ],
    exampleTakeaway:
      'Give HR your verified tenancy agreement and check that your company’s 2026 payroll engine applies both the ₦800k 0% band and Rent Relief—otherwise you may overpay PAYE every month.',
    mistakesHeading: 'Payroll & payslip mistakes hurting Nigerian workers in 2026',
    mistakes: [
      'Employers continuing to use outdated 2024/2025 Excel PAYE formulas that still deduct tax on minimum wage or ignore the ₦800k 0% band.',
      'Renters never submitting tenancy receipts to HR, losing up to ₦500,000 in annual tax-deductible Rent Relief.',
      'Staff never checking whether deducted PAYE actually lands under their State Payer ID.',
    ],
    rovaHeading: 'Effective-dated 2025 vs 2026 PAYE rules automated in RovaFlow',
    rovaParagraphs: [
      'RovaFlow’s Payroll Engine includes **effective-dated Nigerian tax rules**: 2025 runs preserve PITA 2011 logic for audit reproducibility, while 2026+ payroll runs automatically apply NTA 2025 minimum-wage exemptions, ₦800k tax-free band, Pension/NHF deductions, and capped Rent Relief.',
    ],
    faqs: [
      {
        question: 'Will my take-home pay drop in 2026 if I earn ₦150,000 or ₦250,000/month?',
        answer:
          'No—under the ₦800,000 tax-free band, pension/NHF exemptions, and Rent Relief, low- and modest-income salary earners generally pay less tax (and sometimes ₦0) compared with old thresholds.',
      },
      {
        question: 'How does my employer apply Rent Relief to my monthly payslip?',
        answer:
          'Submit a valid tenancy agreement and rent payment receipt to HR/Payroll so your verified annual rent relief (20% up to ₦500,000) is entered in your payroll profile.',
      },
    ],
  },

  // 8 & 10. Is my salary taxable + Tax-free income threshold
  {
    slug: 'is-my-salary-taxable-in-nigeria-tax-free-income-threshold-explained',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'Is my salary taxable in Nigeria, and what is the tax-free income threshold?',
    title: 'Is My Salary Taxable in Nigeria? (Exact 2026 Tax-Free Income Threshold Explained)',
    metaTitle: 'Is My Salary Taxable in Nigeria? 2026 Tax-Free Threshold | RovaFlow',
    metaDescription:
      'Find out the exact 2026 tax-free salary threshold in Nigeria: why ₦800,000 chargeable income is 0%, how Pension (8%) & Rent Relief raise your tax-free gross pay above ₦1M/year, and when PAYE kicks in.',
    keywords:
      'is my salary taxable in Nigeria, tax free income threshold Nigeria 2026, 800000 tax free Nigeria, minimum salary for PAYE Nigeria',
    lastUpdated: 'December 18, 2026',
    readTime: '5 min read',
    directAnswer:
      'Under Nigeria’s 2026 personal tax rules, **not every salary owes PAYE tax**: full-time workers earning at or below the national minimum wage (**₦70,000/month**) owe **₦0 PAYE**, and the first **₦800,000 of annual chargeable income** for all individuals is **0% tax-free**. Because statutory Pension (8%), NHF (2.5% of Basic), and Rent Relief (up to ₦500,000) are deducted first, an employee paying pension and rent can easily earn roughly **₦90,000–₦115,000+/month** gross and still pay ₦0—or tiny—monthly PAYE.',
    conceptHeading: 'Chargeable income vs Gross Salary: why the tax-free threshold is higher than you think',
    conceptParagraphs: [
      'Many workers read "₦800,000 annual tax-free threshold" (about ₦66,667/month) and assume anyone earning ₦75,000 or ₦90,000/month gets hit with steep income tax immediately. That misses a vital step in PAYE calculation: **₦800,000 applies to CHARGEABLE income AFTER statutory exemptions are removed**, not raw gross salary!',
      'Before testing the ₦800,000 band, your employer subtracts employee Pension (8%), NHF (if applicable), NHIS, life insurance, and verified Rent Relief (20% of rent up to ₦500,000). What remains after those deductions is your Chargeable Income.',
    ],
    stepsHeading: 'How to check if your monthly salary owes PAYE in 2026',
    steps: [
      {
        title: 'Check 1: Is total monthly pay ≤ ₦70,000 (minimum wage)?',
        detail:
          'If yes, you are **100% exempt**—monthly PAYE deduction must be **₦0**.',
      },
      {
        title: 'Check 2: Subtract Pension (8%), NHF & verified Rent Relief for the year',
        detail:
          'Multiply monthly gross by 12, then subtract annual employee pension, NHF/NHIS, and 20% of your annual rent (capped at ₦500k).',
      },
      {
        title: 'Check 3: Compare remaining Chargeable Income to ₦800,000',
        detail:
          'If Annual Chargeable Income ≤ ₦800,000, your annual PAYE is **₦0**! Only the slice *above* ₦800,000 is taxed progressively.',
      },
    ],
    exampleHeading: 'Worked example: Earning ₦100,000/month (₦1,200,000/yr) in Lagos',
    exampleIntro: 'Assume 8% pension (₦96k/yr) + ₦1.2M annual rent shared/paid (say 20% relief = ₦240k):',
    exampleRows: [
      { item: 'Annual Gross Salary (₦100k × 12)', amount: '₦1,200,000', note: 'Total annual package' },
      { item: 'Less: Employee Pension (8%)', amount: '-₦96,000', note: 'Statutory PFA deduction' },
      { item: 'Less: Verified Rent Relief (20% of ₦1.2M)', amount: '-₦240,000', note: 'Within ₦500k annual cap' },
      { item: 'Chargeable Income', amount: '₦864,000', note: 'First ₦800,000 is taxed at 0%!' },
      { item: 'Taxable Slice Above ₦800,000', amount: '₦64,000', note: 'Only ₦64,000/yr enters first progressive band!' },
    ],
    exampleTakeaway:
      'Because ₦800,000 sits *after* pension and rent deductions, a ₦100,000/month salaried worker pays minimal annual tax—not tax on ₦1.2M.',
    mistakesHeading: 'Salary tax misconceptions in Nigeria',
    mistakes: [
      'Assuming "basic salary only" is taxable while allowances like Housing, Transport, or 13th-month bonus are magically tax-free (false—cash allowances form part of gross emoluments before statutory reliefs).',
      'Employers calculating ₦800,000 threshold BEFORE subtracting pension and rent relief.',
    ],
    rovaHeading: 'Exact gross-to-net PAYE payslips in RovaFlow',
    rovaParagraphs: [
      'RovaFlow computes exact monthly PAYE, Pension, NHF, and Rent Relief automatically on every employee payslip—showing workers clearly why every naira of tax was or wasn’t deducted.',
    ],
    faqs: [
      {
        question: 'Are overtime pay, commission, and 13th-month bonuses taxable in Nigeria?',
        answer:
          'Yes—regular cash bonuses, commissions, and overtime earned from employment form part of annual gross income for PAYE calculation.',
      },
      {
        question: 'What if I earn ₦65,000/month at two different part-time jobs?',
        answer:
          'Each minimum-wage role might deduct ₦0 independently, though under annual PIT rules total combined income across multiple jobs above ₦800,000 chargeable income is consolidated annually.',
      },
    ],
  },

  // 12 & 13. Foreign income & dollar payments from clients abroad
  {
    slug: 'how-foreign-income-and-dollar-payments-are-taxed-in-nigeria',
    category: 'Freelancers & Self-Employed',
    searchQuestion: 'How is foreign income and dollar payment from clients abroad taxed in Nigeria?',
    title: 'How Is Foreign Income & Dollar (USD/GBP/EUR) Client Payments Taxed in Nigeria?',
    metaTitle: 'How Foreign Income & USD Client Payments Are Taxed in Nigeria (2026) | RovaFlow',
    metaDescription:
      'Earning USD, GBP, or EUR from foreign clients while living in Nigeria? Understand worldwide income residency rules, CBN/official Naira FX conversion, 0% exported service VAT rules, and expense deductions.',
    keywords:
      'how is foreign income taxed in Nigeria, dollar payments from clients abroad tax Nigeria, USD invoice VAT export service Nigeria, CBN exchange rate tax Nigeria',
    lastUpdated: 'December 18, 2026',
    readTime: '6 min read',
    directAnswer:
      'If you live in Nigeria (Nigerian tax resident for **183+ days in a year**), foreign income—including USD, GBP, or EUR retainers and dollar client invoices—is **taxable in Nigeria under Personal Income Tax (or Corporate CIT if billed through your Nigerian Ltd company)**, converted into **Naira** at the official/prevailing market exchange rate on receipt, **after deducting verifiable work expenses and FX transfer charges**. Notably, genuine **exported services** consumed outside Nigeria qualify for special **0% / VAT-exempt export treatment**.',
    conceptHeading: 'Two key rules for Nigerian residents earning in foreign currency',
    conceptParagraphs: [
      'Nigerian law taxes residents on **worldwide income** regardless of whether payment lands in GTBank Domiciliary, Payoneer, Grey, Wise, or UBA Naira—unless an applicable Double Taxation Agreement modifies treatment or tax was validly paid abroad under tax-credit rules.',
      'However, earning dollars does **NOT** mean paying 7.5% Nigerian VAT to US/UK clients OR calculating tax at arbitrary black-market guesses without deducting software, FX conversion losses, and contractor costs.',
    ],
    stepsHeading: 'How to handle foreign-currency client payments cleanly in Nigeria',
    steps: [
      {
        title: '1. Convert USD/GBP/EUR inflows consistently into Naira',
        detail:
          'Log the Naira equivalent using the official/CBN market rate on the date funds arrived (or actual Naira settlement value if converted cleanly into your Naira business account), plus any intermediary bank charges.',
      },
      {
        title: '2. Keep exported service proof for VAT relief',
        detail:
          'Services supplied by a Nigerian resident/company and consumed wholly outside Nigeria by foreign clients generally qualify as exported services—never slap 7.5% domestic VAT randomly onto a US invoice without confirming export VAT rules.',
      },
      {
        title: '3. Deduct global SaaS, contractors, internet, power & equipment costs',
        detail:
          'Subscriptions paid in USD (AWS, Adobe, Figma, ChatGPT, Upwork connects), virtual assistants, laptop depreciation, and inverter/solar workspace expenses come off gross income first.',
      },
      {
        title: '4. Claim credit if foreign tax was legally withheld abroad',
        detail:
          'If a treaty country client withheld source tax and issued an official foreign tax deduction certificate, consult a practitioner regarding applicable treaty/foreign tax credit documentation.',
      },
    ],
    exampleHeading: 'USD Consulting Income example ($12,000/yr while resident in Abuja)',
    exampleIntro: 'Illustrating net Naira profit after FX fees and SaaS/workspace costs:',
    exampleRows: [
      { item: 'Gross Foreign Invoices Paid ($12,000)', amount: 'Naira Eqv. on Receipt', note: 'Tracked cleanly per payout date + reference' },
      { item: 'Less: Intermediary Bank / Conversion Fees', amount: 'Deductible Cost', note: 'SWIFT/platform payout charges subtracted' },
      { item: 'Less: USD SaaS Tools, Internet & Subcontractors', amount: 'Deductible Cost', note: 'Directly supports earning foreign revenue' },
      { item: 'Exported Service VAT', amount: '0% / Export Rules', note: 'Consumed outside Nigeria by foreign corporate buyer' },
    ],
    exampleTakeaway:
      'Consistent Naira conversion on receipt dates plus logging USD software/FX costs prevents messy year-end guesses.',
    mistakesHeading: 'Common foreign-income mistakes in Nigeria',
    mistakes: [
      'Assuming money kept inside a domiciliary USD account without swapping to Naira isn’t reportable income.',
      'Adding 7.5% Nigerian VAT onto invoices sent to UK or US remote clients who don’t consume services in Nigeria.',
      'Forgetting to log Naira-losing FX spread fees and SWIFT charges ($25–$50 per wire) as expenses.',
    ],
    rovaHeading: 'Track invoices, FX fees & expenses cleanly in RovaFlow',
    rovaParagraphs: [
      'RovaFlow supports **NGN, USD, GBP, and EUR** invoicing alongside clean Naira ledger accounting, expense tracking, and Direct Assessment PIT / Corporate CIT readiness—turning foreign client payouts into tidy financial statements.',
    ],
    faqs: [
      {
        question: 'If I leave my USD earnings inside my Nigerian Domiciliary Account and never convert to Naira, is it still taxable?',
        answer:
          'Yes—income is taxable when earned/received by a Nigerian tax resident (measured in Naira equivalent at receipt), whether kept in a USD domiciliary account or swapped immediately.',
      },
      {
        question: 'What if I am only abroad on a 3-month work trip?',
        answer:
          'Short trips under 183 days generally keep you Nigerian tax resident; staying outside Nigeria continuously for 183+ days/year under non-resident conditions shifts your status.',
      },
    ],
  },

  // 16. Tax on Payoneer, Wise, or Grey transfers in Nigeria
  {
    slug: 'tax-on-payoneer-wise-grey-and-domiciliary-transfers-in-nigeria',
    category: 'Freelancers & Self-Employed',
    searchQuestion: 'Do I pay tax on Payoneer, Wise, Geegpay, or Grey transfers in Nigeria?',
    title: 'Tax on Payoneer, Wise, Grey, Geegpay & Cleva Transfers in Nigeria: What You Must Know',
    metaTitle: 'Tax on Payoneer, Wise & Grey Transfers in Nigeria (2026) | RovaFlow',
    metaDescription:
      'Receive Upwork, Fiverr, remote salary, or foreign payouts via Payoneer, Wise, Grey, or Geegpay into Nigeria? Learn why platform withdrawals themselves aren’t taxed twice—only net underlying earnings are.',
    keywords:
      'tax on Payoneer transfers Nigeria, Wise Grey Geegpay tax Nigeria, remote freelance fintech withdrawal tax Nigeria',
    lastUpdated: 'December 18, 2026',
    readTime: '5 min read',
    directAnswer:
      'Payoneer, Wise, Grey, Geegpay, and Cleva are **payment channels—NOT separate taxable events**. You do **NOT** pay extra tax when moving money from your own Payoneer/Grey wallet into your Nigerian GTBank or OPay account; instead, **your underlying freelance or remote work profit is assessed ONCE under Personal Income Tax (PIT)** (when earned by a Nigerian resident), **excluding self-transfers and platform conversion fees**.',
    conceptHeading: 'Avoiding the biggest mistake: double-counting Payoneer + Nigerian bank inflows',
    conceptParagraphs: [
      'Suppose a Lagos product designer earns **$1,000** on Upwork → receives it in **Payoneer/Grey** → converts it to Naira → transfers the Naira into **GTBank** → and moves half to **Kuda** for bills. Looking casually at all three statements might make it look like money arrived three separate times!',
      'Legally, you earned income **ONCE**. Moving your own converted dollars from Grey/Payoneer into your local Nigerian bank account is strictly a **Self-Transfer (Contra Entry)**—never new revenue. Even better: the platform withdrawal fees and spread costs you paid along the way reduce your taxable income.',
    ],
    stepsHeading: 'How to document Payoneer, Wise & Grey cleanly for Nigerian taxes',
    steps: [
      {
        title: '1. Log revenue ONCE when client pays your Payoneer/Grey/Wise wallet',
        detail:
          'Download monthly PDF/CSV payout statements from Payoneer/Grey showing the original client or marketplace payment ($ value and date).',
      },
      {
        title: '2. Mark Payoneer/Grey → GTBank/OPay withdrawals as "Self-Transfer"',
        detail:
          'Whenever you import your GTBank, Access, or OPay statement, tag transfers arriving from your own Grey/Payoneer/Geegpay name as **Non-Income Self-Transfer** (if you already logged the underlying payout) OR match the Naira settlement directly so nothing is counted twice!',
      },
      {
        title: '3. Deduct platform withdrawal fees, card fees & conversion costs',
        detail:
          'Grey swap fees, Payoneer 2% withdrawal fees, and virtual dollar card expenses for work software (Figma/AWS) reduce taxable net profit.',
      },
      {
        title: '4. Exclude non-income reimbursements or personal gifts received via Wise/Payoneer',
        detail:
          'If a cousin abroad used Wise/LemFi to send birthday upkeep, label that transfer clearly as a non-taxable family gift.',
      },
    ],
    exampleHeading: 'How a single $1,000 Grey/Payoneer payout should appear in your books',
    exampleIntro: 'Seeing why double-counting destroys accuracy:',
    exampleRows: [
      { item: 'Client Pays $1,000 into Grey/Payoneer', amount: 'Earned Revenue (Logged Once)', note: 'Converted to Naira value at receipt/swap' },
      { item: 'Platform Fee ($20)', amount: '-Deductible Expense', note: 'Reduces net income cleanly' },
      { item: 'You Withdraw Net Naira to GTBank / OPay', amount: 'Self-Transfer (₦0 Extra Tax)', note: 'Never count local bank deposit as a second sale!' },
    ],
    exampleTakeaway:
      'Count the original earning once, deduct platform/software fees, and mark local withdrawals from your own virtual account as non-taxable self-transfers.',
    mistakesHeading: 'Fintech cross-border record mistakes',
    mistakes: [
      'Counting both the USD receipt in Payoneer AND the Naira withdrawal landing in GTBank as two incomes.',
      'Throwing away Grey/Payoneer statements and having no proof of platform fees or source.',
      'Mixing family dollar remittances from cousins with client freelance payouts.',
    ],
    rovaHeading: 'Tag self-transfers from Grey, Payoneer & OPay automatically in RovaFlow',
    rovaParagraphs: [
      'Inside RovaFlow’s Bank Statement Engine, repeated counterparties and transfers carrying your own name are grouped cleanly so you can mark **Self-Transfer (Non-Taxable)** across multiple rows at once—preventing duplicate revenue inflation before filing PIT.',
    ],
    faqs: [
      {
        question: 'Can Grey, Payoneer, or Wise automatically deduct Nigerian PIT for me?',
        answer:
          'No—cross-border fintechs process payouts and FX conversions; they do not compute or remit Nigerian State Personal Income Tax on your behalf.',
      },
      {
        question: 'What if I am a remote worker receiving a monthly salary through Deel, Remote.com, or Wise?',
        answer:
          'Because the foreign employer has no local Nigerian payroll deducting State PAYE, you report your annual net salary via Self-Assessment / Direct Assessment in your State IRS.',
      },
    ],
  },

  // 17. How to pay tax as a remote worker in Nigeria
  {
    slug: 'how-to-pay-tax-as-a-remote-worker-in-nigeria-step-by-step',
    category: 'Freelancers & Self-Employed',
    searchQuestion: 'How do I pay tax as a remote worker in Nigeria when my foreign employer does not deduct PAYE?',
    title: 'How to Pay Tax as a Remote Worker in Nigeria (When Your Employer Is Abroad)',
    metaTitle: 'How to Pay Tax as a Remote Worker in Nigeria (2026 Self-Filing) | RovaFlow',
    metaDescription:
      'Work remotely from Nigeria for a US, UK, or European company via Deel, Remote, or wire transfer without local PAYE deductions? Step-by-step guide to State Direct Assessment PIT, Pension, Rent Relief & TCC.',
    keywords:
      'how to pay tax as a remote worker in Nigeria, Deel Remote.com tax Nigeria, Direct Assessment LIRS remote worker, remote worker TCC Nigeria',
    lastUpdated: 'December 18, 2026',
    readTime: '6 min read',
    directAnswer:
      'When you live in Nigeria and work remotely for a foreign company that does not operate a Nigerian payroll entity, your employer doesn’t deduct Nigerian **PAYE** automatically. Instead, you register a free **Individual JTB TIN / State Payer ID** in the state where you live (e.g., LIRS in Lagos, FCT-IRS in Abuja), calculate your annual net income (less allowable work expenses if contracted, plus voluntary pension & Rent Relief), and file **Direct Assessment (Personal Income Tax)** on your State IRS portal by **March 31** each year.',
    conceptHeading: 'Why remote workers in Nigeria still need Direct Assessment & a TCC',
    conceptParagraphs: [
      'Even if your foreign employer pays you smoothly via Deel, Oyster, Wise, or wire transfer, having zero official Nigerian tax filings eventually hurts you: UK/Schengen/Canadian embassies, Nigerian mortgage banks, and corporate clients regularly ask for a **3-year Tax Clearance Certificate (TCC)**.',
      'Filing Direct Assessment proactively also lets you structure voluntary **Pension (PFA)** contributions and verified **Rent Relief (up to ₦500,000/yr)** legally—lowering your tax bill while building real tax compliance.',
    ],
    stepsHeading: 'Step-by-step tax filing guide for Nigerian remote workers',
    steps: [
      {
        title: '1. Confirm your State of Residence IRS',
        detail:
          'You pay PIT strictly in the Nigerian state where **you live** (e.g., Lagos → etax.lirs.net; Abuja → fctirs.gov.ng; Ogun → OGIRS; Kano → KIRS).',
      },
      {
        title: '2. Generate your free Individual JTB TIN & State Payer ID',
        detail:
          'Use your NIN and BVN on `tinverification.jtb.gov.ng` and your State IRS portal to activate your personal taxpayer profile.',
      },
      {
        title: '3. Tally annual Naira inflows, voluntary Pension, NHF & Rent Relief',
        detail:
          'Sum 12 months of converted net receipts, subtract documented independent contractor work expenses (if EOR/contractor structure applies), voluntary PFA contributions, and 20% annual Rent Relief (max ₦500k) + the ₦800,000 0% band.',
      },
      {
        title: '4. Submit Direct Assessment by March 31 & pay via official Bill Reference',
        detail:
          'File on your State portal, settle only via official EBS-RCM / Remita bill reference, and keep receipts toward your 3-year TCC.',
      },
    ],
    exampleHeading: 'Remote worker annual compliance checklist',
    exampleIntro: 'Keep these 4 items tidy all year:',
    exampleRows: [
      { item: 'Contract & Pay Stubs (Deel / Employer)', amount: 'Keep PDFs', note: 'Proves source & whether EOR deducted local PAYE' },
      { item: 'Tenancy Agreement + Rent Receipts', amount: 'Up to ₦500k Relief', note: '20% annual rent relief cuts chargeable income' },
      { item: 'Voluntary Pension (RSA Statement)', amount: '100% Tax-Exempt', note: 'Legal tax shelter + retirement wealth' },
      { item: 'Annual Direct Assessment Deadline', amount: 'March 31', note: 'Filed on your residential State IRS portal' },
    ],
    exampleTakeaway:
      'Setting aside a small monthly tax reserve (and funding your own RSA pension) makes March 31 filing effortless.',
    mistakesHeading: 'Mistakes Nigerian remote workers make',
    mistakes: [
      'Paying taxes in Lagos when living permanently in Ogun, Enugu, or Abuja.',
      'Assuming a "Deel contractor invoice" means someone in Nigeria is already remitting PAYE for you (check carefully—EOR vs Independent Contractor differ!).',
      'Applying for a UK/US visa or mortgage loan with 3 years of high bank inflows and zero tax filings.',
    ],
    rovaHeading: 'Dedicated Remote Worker & Freelancer PIT tools inside RovaFlow',
    rovaParagraphs: [
      'RovaFlow computes your exact 2026 **Direct Assessment PIT**, applies Pension and capped Rent Relief automatically, reconciles bank statements cleanly, and shows exact filing steps for all 37 Nigerian states inside the Tax Hub.',
    ],
    faqs: [
      {
        question: 'My employer uses Deel / Remote EOR in Nigeria—do I still file Direct Assessment?',
        answer:
          'If a local Nigerian Employer-of-Record (EOR) entity is actually running Nigerian payroll and issuing payslips showing **monthly PAYE remitted to your State IRS**, check your State e-Tax ledger to confirm—otherwise independent contractors file Direct Assessment themselves.',
      },
      {
        question: 'Can I pay my Nigerian PIT in monthly instalments instead of one March lump sum?',
        answer:
          'Many State IRS offices permit structured payments or proactive advance/monthly savings; generate portal assessments cleanly and confirm instalment windows with your state tax desk.',
      },
    ],
  },

  // 20. How to register for VAT in Nigeria
  {
    slug: 'how-to-register-for-vat-in-nigeria-step-by-step',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'How do I register for VAT in Nigeria?',
    title: 'How to Register for VAT in Nigeria (When Required, TaxPro-Max Steps & Thresholds)',
    metaTitle: 'How to Register for VAT in Nigeria (2026 TaxPro-Max Guide) | RovaFlow',
    metaDescription:
      'Need to register your Nigerian business for Value Added Tax (VAT)? Learn when registration is mandatory vs optional for small businesses, required CAC/TIN documents, and TaxPro-Max activation steps.',
    keywords:
      'how to register for VAT in Nigeria, FIRS NRS VAT registration TaxPro-Max, VAT certificate Nigeria, small business VAT registration threshold',
    lastUpdated: 'December 18, 2026',
    readTime: '5 min read',
    directAnswer:
      'You register for **Value Added Tax (VAT)** in Nigeria at **₦0 official fee** through **FIRS / NRS TaxPro-Max** or your nearest **Medium/Micro & Small Tax Office (MSTO)** using your **Corporate or Business Name TIN, CAC documents, and business email**. However, qualifying small businesses *below* Nigeria’s statutory VAT turnover threshold are **exempt from compulsory VAT registration** unless they voluntarily opt in (for example, to win large B2B contracts requiring VAT invoices).',
    conceptHeading: 'Check BEFORE registering: Do you actually need VAT registration yet?',
    conceptParagraphs: [
      'A common trap for early-stage Nigerian businesses is rushing to turn ON VAT registration before checking turnover thresholds. Once your TIN is registered and active for VAT, FIRS/NRS expects a **monthly VAT filing every single month by the 21st**—even if you earned ₦0 (Nil Return)!',
      'Register for VAT immediately if (1) your annual taxable turnover meets or exceeds Nigeria’s statutory VAT threshold, OR (2) a major corporate/government client strictly requires VAT-compliant invoicing and you intentionally opt in.',
    ],
    stepsHeading: 'How to complete VAT registration in Nigeria cleanly',
    steps: [
      {
        title: '1. Confirm your TIN and TaxPro-Max profile are active',
        detail:
          'Verify your corporate TIN (for Limited Companies) or Business Name TIN via `apps.firs.gov.ng/tinverification` and ensure your official company email is linked to TaxPro-Max.',
      },
      {
        title: '2. Gather CAC & business address documents',
        detail:
          'Prepare Certificate of Incorporation (or CAC Status Report / BN Certificate), Board Resolution or formal application letter (on company letterhead if visiting MSTO), utility bill, and director ID.',
      },
      {
        title: '3. Request VAT activation via TaxPro-Max or assigned Tax Office (MSTO)',
        detail:
          'Check your TaxPro-Max dashboard under Active Taxes—for many newly incorporated RC companies, VAT can be activated via formal request/application at your assigned MSTO tax office or online TaxPro-Max workflow.',
      },
      {
        title: '4. Configure 7.5% VAT on invoices & diarize the 21st monthly',
        detail:
          'Once active, start showing your TIN + separate 7.5% VAT line on taxable customer invoices and mark the **21st of every month** for filing (including Nil returns).',
      },
    ],
    exampleHeading: 'VAT Registration decision matrix for Nigerian SMEs',
    exampleIntro: 'Check before activating VAT on your TIN:',
    exampleRows: [
      { item: 'Turnover Above Statutory Small VAT Limit', amount: 'Mandatory Registration', note: 'Must register, charge 7.5% & file monthly by 21st' },
      { item: 'Below Threshold (Pure Retail/SME)', amount: 'Exempt (Optional)', note: 'Do NOT charge VAT unless formally opted in' },
      { item: 'Selling 100% VAT-Exempt Items (Raw Food/Drugs)', amount: 'Confirm Status', note: 'Verify filing/exemption obligations on TaxPro-Max' },
      { item: 'Official Registration Fee', amount: '₦0 (Free)', note: 'Processed via assigned FIRS/NRS office & TaxPro-Max' },
    ],
    exampleTakeaway:
      'Only activate VAT when legally required or commercially necessary—and once active, never miss the 21st filing date.',
    mistakesHeading: 'VAT registration mistakes to avoid',
    mistakes: [
      'Charging customers 7.5% VAT on invoices when you are NOT registered for VAT.',
      'Registering for VAT just to bid for a tender, losing the bid, and forgetting to file monthly Nil VAT returns afterward.',
      'Losing login access to the email address tied to your TaxPro-Max account.',
    ],
    rovaHeading: 'Track VAT thresholds and monthly schedules effortlessly in RovaFlow',
    rovaParagraphs: [
      'RovaFlow monitors your rolling annual turnover automatically in the Tax Hub, lets you toggle **7.5% VAT** per invoice only when applicable, separates Output VAT from Input VAT cleanly, and reminds you before the 21st monthly deadline.',
    ],
    faqs: [
      {
        question: 'Can a CAC Business Name (BN) register for VAT if its turnover crosses the threshold?',
        answer:
          'Yes—VAT depends on **annual turnover of taxable supplies**, not whether you are a Business Name or Limited Company. Any business crossing the VAT threshold must register.',
      },
      {
        question: 'How long does VAT activation take at FIRS/NRS?',
        answer:
          'Once your TIN, CAC documents, and TaxPro-Max email verification are clean, tax offices typically activate VAT within a few working days.',
      },
    ],
  },

  // 22. What items are VAT exempt in Nigeria?
  {
    slug: 'what-items-and-services-are-vat-exempt-in-nigeria',
    category: 'Nigerian Business Taxes',
    searchQuestion: 'What items and services are VAT exempt in Nigeria?',
    title: 'What Items and Services Are VAT Exempt (0% VAT) in Nigeria? (2026 SME List)',
    metaTitle: 'What Items & Services Are VAT Exempt in Nigeria? (2026 List) | RovaFlow',
    metaDescription:
      'Complete 2026 guide to VAT-exempt and zero-rated goods and services in Nigeria: basic food items, medical care & medicines, educational tuition/books, baby products, residential rent, and exported services.',
    keywords:
      'VAT exempt items in Nigeria 2026, 0% VAT food medical education Nigeria, zero rated VAT Nigeria Tax Act 2025, exported services VAT Nigeria',
    lastUpdated: 'December 18, 2026',
    readTime: '6 min read',
    directAnswer:
      'In Nigeria, statutory VAT exemptions and 0% (zero-rated) protections cover everyday essentials so households and key social sectors aren’t burdened by 7.5% VAT—including **basic/unprocessed food items**, **medical and pharmaceutical products & healthcare services**, **educational books, tuition, and learning materials**, **baby products**, **residential rent & public passenger road transport**, **agricultural inputs/equipment**, and qualifying **exported goods and exported services**.',
    conceptHeading: 'Exempt vs Zero-Rated (0%) VAT: what Nigerian SMEs should understand',
    conceptParagraphs: [
      'Both "VAT-exempt" and "Zero-rated (0%)" items mean **the final customer pays ₦0 VAT on the invoice**. Under Nigeria’s modernized 2026 VAT rules, expanding 0% treatment on essential food, health, and education inputs helps keep prices fairer across supply chains because genuine producers can avoid cascading unrecoverable VAT.',
      'For everyday shops, supermarkets, pharmacies, and restaurants, the critical operational task is keeping **mixed inventory separated cleanly**—so you never illegally charge 7.5% VAT on exempted staples while properly charging 7.5% on non-exempt commercial items if registered.',
    ],
    stepsHeading: 'Main categories protected from 7.5% VAT in Nigeria',
    steps: [
      {
        title: '1. Basic Food Items & Agricultural Staples',
        detail:
          'Unprocessed staple food items (rice, beans, garri, yam, maize, bread, milk, cooking oil essentials, fresh meat/fish, water/fruits) and core farming inputs like seeds and fertilizers.',
      },
      {
        title: '2. Medical Care, Hospital Services & Pharmaceuticals',
        detail:
          'Doctor consultations, hospital treatments, diagnostic tests, prescription drugs, vaccines, sanitary products, and medical equipment.',
      },
      {
        title: '3. Education, Tuition & Learning Materials',
        detail:
          'Nursery, primary, secondary, and tertiary school/university tuition fees, textbooks, exercise books, and educational publications.',
      },
      {
        title: '4. Residential Rent, Public Road Transport & Exported Services',
        detail:
          'Residential housing leases, shared public passenger road transit, baby care essentials, and verified exported goods/services consumed wholly abroad.',
      },
    ],
    exampleHeading: 'Vatable (7.5%) vs Protected (0% / Exempt) examples in Nigeria',
    exampleIntro: 'Check typical real-world business items (when business is VAT-registered):',
    exampleRows: [
      { item: 'Tuition Fees, Textbooks & Prescription Medicines', amount: '0% / Exempt', note: 'Never charge 7.5% VAT to parents or patients' },
      { item: 'Basic Unprocessed Food (Rice, Beans, Bread, Raw Produce)', amount: '0% / Exempt', note: 'Protected consumer essentials' },
      { item: 'Electronics, Furniture, Software SaaS, Consulting, Cosmetics', amount: '7.5% VAT', note: 'Charged when registered above VAT threshold' },
      { item: 'Restaurant Dine-In Meals & Bottled Sodas/Alcohol', amount: '7.5% VAT', note: 'Prepared catering/hospitality & commercial drinks carry VAT' },
      { item: 'Software/Design Service Sold to UK/US Client Abroad', amount: '0% Export Rules', note: 'Keep foreign invoice & receipt documentation' },
    ],
    exampleTakeaway:
      'Mixed retailers (like supermarkets and pharmacies) should configure item-level VAT toggles rather than applying a blanket 7.5% to every cart.',
    mistakesHeading: 'VAT exemption mistakes Nigerian SMEs make',
    mistakes: [
      'A supermarket charging 7.5% VAT across ALL shelf items including raw bread, baby milk, and rice.',
      'Confusing "processed restaurant dine-in food" (generally vatable) with "basic grocery food staples" (exempt).',
      'Small businesses below the VAT threshold adding 7.5% to vatable furniture or fashion sales without registering.',
    ],
    rovaHeading: 'Flexible per-invoice and per-item VAT control in RovaFlow',
    rovaParagraphs: [
      'RovaFlow lets supermarkets, pharmacies, consultants, and agencies turn **7.5% VAT** ON or OFF cleanly per invoice—while tracking Output VAT vs Input VAT automatically inside your accounting ledger.',
    ],
    faqs: [
      {
        question: 'Does a small business below the VAT threshold have to worry about which items are vatable?',
        answer:
          'While below the statutory small-business VAT threshold and unregistered, you charge 0% VAT across your sales—just keep tracking turnover so you know if you grow past the threshold.',
      },
      {
        question: 'Are sanitary pads and baby diapers VAT exempt in Nigeria?',
        answer:
          'Yes—Nigeria explicitly protects locally/essential sanitary hygiene and baby care essentials under VAT exemptions.',
      },
    ],
  },
];
