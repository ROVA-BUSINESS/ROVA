import { PIT_JURISDICTIONS, resolvePitJurisdiction, type PitJurisdictionConfig } from './pitJurisdictions';

export type FilingGuideCategory =
  | 'pit_annual'
  | 'paye'
  | 'state_levies'
  | 'federal_taxes'
  | 'cac_returns';

export interface StateTaxDirectoryEntry {
  stateName: string;
  authorityCode: string;
  authorityName: string;
  portalUrl: string;
  portalName: string;
  secondaryUrl?: string;
  taxIdName: string;
  capitalCity: string;
  pitDeepConfig?: PitJurisdictionConfig;
}

export interface ObligationStepGuide {
  id: FilingGuideCategory;
  title: string;
  authority: string;
  portalName: string;
  portalUrl: string;
  deadline: string;
  requiredIds: string[];
  requiredDocuments: string[];
  steps: string[];
  note: string;
}

/**
 * Complete directory of all 36 Nigerian States + FCT Abuja (37 jurisdictions)
 * with verified State Internal Revenue Service names and official portals.
 */
export const ALL_STATE_TAX_DIRECTORY: StateTaxDirectoryEntry[] = [
  {
    stateName: 'Abia',
    authorityCode: 'AIRS',
    authorityName: 'Abia State Internal Revenue Service (AIRS)',
    portalUrl: 'https://abia.tax',
    portalName: 'Abia State Tax Portal',
    secondaryUrl: 'https://services.abiastate.gov.ng',
    taxIdName: 'ABSSIN / JTB TIN',
    capitalCity: 'Umuahia / Aba',
  },
  {
    stateName: 'Adamawa',
    authorityCode: 'ADIRS',
    authorityName: 'Adamawa State Internal Revenue Service (ADIRS)',
    portalUrl: 'https://adirs.net',
    portalName: 'ADIRS Revenue Portal',
    secondaryUrl: 'https://ad-irs.adamawastate.gov.ng',
    taxIdName: 'ADIRS Payer ID / JTB TIN',
    capitalCity: 'Yola',
  },
  {
    stateName: 'Akwa Ibom',
    authorityCode: 'AKIRS',
    authorityName: 'Akwa Ibom State Internal Revenue Service (AKIRS)',
    portalUrl: 'https://akirs.ak.gov.ng',
    portalName: 'AKIRS e-Tax Portal',
    taxIdName: 'AKIRS Payer ID / JTB TIN',
    capitalCity: 'Uyo',
  },
  {
    stateName: 'Anambra',
    authorityCode: 'AIRS',
    authorityName: 'Anambra State Internal Revenue Service (AiRS)',
    portalUrl: 'https://tax.services.an.gov.ng',
    portalName: 'Anambra Tax Services Portal',
    taxIdName: 'ASIN (Anambra State Identification Number) / JTB TIN',
    capitalCity: 'Awka / Onitsha / Nnewi',
  },
  {
    stateName: 'Bauchi',
    authorityCode: 'BIRS',
    authorityName: 'Bauchi State Internal Revenue Service (BIRS)',
    portalUrl: 'https://www.mytax.birs.bu.gov.ng',
    portalName: 'Bauchi MyTax Self-Service Portal',
    taxIdName: 'BIRS Taxpayer ID / JTB TIN',
    capitalCity: 'Bauchi',
  },
  {
    stateName: 'Bayelsa',
    authorityCode: 'BYIRS',
    authorityName: 'Bayelsa State Board of Internal Revenue (BIRS)',
    portalUrl: 'https://etax.bir.by.gov.ng',
    portalName: 'Bayelsa eTax Digital Portal',
    secondaryUrl: 'https://bir.by.gov.ng',
    taxIdName: 'Bayelsa Payer ID / JTB TIN',
    capitalCity: 'Yenagoa',
  },
  {
    stateName: 'Benue',
    authorityCode: 'BIRS',
    authorityName: 'Benue State Internal Revenue Service (BIRS)',
    portalUrl: 'https://birs.be.gov.ng',
    portalName: 'Benue BIRS Portal',
    taxIdName: 'BIRS Payer ID / JTB TIN',
    capitalCity: 'Makurdi',
  },
  {
    stateName: 'Borno',
    authorityCode: 'BOIRS',
    authorityName: 'Borno State Internal Revenue Service (BIRS)',
    portalUrl: 'https://birs.bo.gov.ng',
    portalName: 'Borno IRS Portal',
    secondaryUrl: 'https://borno.osoftpay.net',
    taxIdName: 'Bo-TIN / JTB TIN',
    capitalCity: 'Maiduguri',
  },
  {
    stateName: 'Cross River',
    authorityCode: 'CRIRS',
    authorityName: 'Cross River State Internal Revenue Service (CRIRS)',
    portalUrl: 'https://www.crirs.ng',
    portalName: 'CRIRS Self-Service Portal',
    secondaryUrl: 'https://pay.crossriverstate.gov.ng',
    taxIdName: 'CRIRS Taxpayer ID / JTB TIN',
    capitalCity: 'Calabar',
  },
  {
    stateName: 'Delta',
    authorityCode: 'DSIRS',
    authorityName: 'Delta State Internal Revenue Service (DSIRS)',
    portalUrl: 'https://deltairs.com',
    portalName: 'DSIRS e-Tax Portal',
    secondaryUrl: 'https://dsirs.deltastate.gov.ng',
    taxIdName: 'Delta S-TIN / JTB TIN',
    capitalCity: 'Asaba / Warri',
  },
  {
    stateName: 'Ebonyi',
    authorityCode: 'EBSIRS',
    authorityName: 'Ebonyi State Internal Revenue Service (EBSIRS)',
    portalUrl: 'https://tax.ebsirb.eb.gov.ng',
    portalName: 'EBSIRS Tax Portal',
    secondaryUrl: 'https://irs.ebsgov.org',
    taxIdName: 'EBSIRS Payer ID / JTB TIN',
    capitalCity: 'Abakaliki',
  },
  {
    stateName: 'Edo',
    authorityCode: 'EIRS',
    authorityName: 'Edo State Internal Revenue Service (EIRS)',
    portalUrl: 'https://eirs.gov.ng',
    portalName: 'EIRS ERAS Portal',
    taxIdName: 'ERAS Payer ID / JTB TIN',
    capitalCity: 'Benin City',
  },
  {
    stateName: 'Ekiti',
    authorityCode: 'EKIRS',
    authorityName: 'Ekiti State Internal Revenue Service (EKIRS)',
    portalUrl: 'https://irs.ekitistate.gov.ng',
    portalName: 'EKIRS Taxpayer Portal',
    secondaryUrl: 'https://tax.ekitistaterevenue.com',
    taxIdName: 'EKIRS Taxpayer ID / JTB TIN',
    capitalCity: 'Ado-Ekiti',
  },
  {
    stateName: 'Enugu',
    authorityCode: 'ESIRS',
    authorityName: 'Enugu State Internal Revenue Service (ESIRS)',
    portalUrl: 'https://irs.en.gov.ng',
    portalName: 'ESIRS e-Filing Portal',
    taxIdName: 'ESBN (Enugu State Business Number) / JTB TIN',
    capitalCity: 'Enugu',
  },
  {
    stateName: 'FCT Abuja',
    authorityCode: 'FCT-IRS',
    authorityName: 'Federal Capital Territory Internal Revenue Service (FCT-IRS)',
    portalUrl: 'https://taxporta.fctirs.gov.ng',
    portalName: 'FCT-IRS Self-Service Portal (TaxPorta)',
    secondaryUrl: 'https://fctirs.gov.ng',
    taxIdName: 'JTB TIN / FCT-IRS Payer ID',
    capitalCity: 'Abuja',
    pitDeepConfig: PIT_JURISDICTIONS.FCT,
  },
  {
    stateName: 'Gombe',
    authorityCode: 'GIRS',
    authorityName: 'Gombe State Internal Revenue Service (GIRS)',
    portalUrl: 'https://irs.gm.gov.ng',
    portalName: 'Gombe IRS Portal',
    secondaryUrl: 'https://gombe.paygov.com.ng',
    taxIdName: 'GIRS Taxpayer ID / JTB TIN',
    capitalCity: 'Gombe',
  },
  {
    stateName: 'Imo',
    authorityCode: 'IIRS',
    authorityName: 'Imo State Internal Revenue Service (IIRS)',
    portalUrl: 'https://iirs.im.gov.ng',
    portalName: 'IIRS Self-Service Portal',
    taxIdName: 'IIRS Payer ID / JTB TIN',
    capitalCity: 'Owerri',
  },
  {
    stateName: 'Jigawa',
    authorityCode: 'JIRS',
    authorityName: 'Jigawa State Internal Revenue Service (JIRS)',
    portalUrl: 'https://jsirs.org.ng',
    portalName: 'Jigawa JIGTAS Portal',
    secondaryUrl: 'https://jirs.org.ng',
    taxIdName: 'JIRS Taxpayer ID / JTB TIN',
    capitalCity: 'Dutse',
  },
  {
    stateName: 'Kaduna',
    authorityCode: 'KADIRS',
    authorityName: 'Kaduna State Internal Revenue Service (KADIRS)',
    portalUrl: 'https://kadirs.kdsg.gov.ng',
    portalName: 'KADIRS Taxpayer Portal',
    taxIdName: 'KADIRS Payer ID / JTB TIN',
    capitalCity: 'Kaduna',
  },
  {
    stateName: 'Kano',
    authorityCode: 'KIRS',
    authorityName: 'Kano State Internal Revenue Service (KIRS)',
    portalUrl: 'https://etax.kirs.gov.ng',
    portalName: 'KIRS e-Tax Portal',
    secondaryUrl: 'https://kirs.gov.ng',
    taxIdName: 'KIRS Taxpayer ID / JTB TIN',
    capitalCity: 'Kano',
    pitDeepConfig: PIT_JURISDICTIONS.KANO,
  },
  {
    stateName: 'Katsina',
    authorityCode: 'KT-IRS',
    authorityName: 'Katsina State Internal Revenue Service (KT-IRS)',
    portalUrl: 'https://tms.irs.kt.gov.ng',
    portalName: 'KT-IRS Tax Management System',
    secondaryUrl: 'https://revenue.katsinastate.gov.ng',
    taxIdName: 'KT-IRS Taxpayer ID / JTB TIN',
    capitalCity: 'Katsina',
  },
  {
    stateName: 'Kebbi',
    authorityCode: 'KBIRS',
    authorityName: 'Kebbi State Internal Revenue Service (KBIRS)',
    portalUrl: 'https://irs.kb.gov.ng',
    portalName: 'KBIRS Portal',
    taxIdName: 'KBIRS Payer ID / JTB TIN',
    capitalCity: 'Birnin Kebbi',
  },
  {
    stateName: 'Kogi',
    authorityCode: 'KGIRS',
    authorityName: 'Kogi State Internal Revenue Service (KGIRS)',
    portalUrl: 'https://taxpayers.irs.kg.gov.ng',
    portalName: 'KGIRS Taxpayer Portal',
    taxIdName: 'KGIRS Taxpayer ID / JTB TIN',
    capitalCity: 'Lokoja',
  },
  {
    stateName: 'Kwara',
    authorityCode: 'KWIRS',
    authorityName: 'Kwara State Internal Revenue Service (KWIRS)',
    portalUrl: 'https://www.kwirs.gov.ng',
    portalName: 'KWIRS Self-Service Portal',
    secondaryUrl: 'https://forms.irs.kw.gov.ng',
    taxIdName: 'KWIRS Payer ID / JTB TIN',
    capitalCity: 'Ilorin',
  },
  {
    stateName: 'Lagos',
    authorityCode: 'LIRS',
    authorityName: 'Lagos State Internal Revenue Service (LIRS)',
    portalUrl: 'https://etax.lirs.net',
    portalName: 'LIRS eTax Portal',
    secondaryUrl: 'https://lirs.gov.ng',
    taxIdName: 'LIRS Payer ID (N-... individual / C-... corporate)',
    capitalCity: 'Ikeja / Lagos',
    pitDeepConfig: PIT_JURISDICTIONS.LAGOS,
  },
  {
    stateName: 'Nasarawa',
    authorityCode: 'NSIRS',
    authorityName: 'Nasarawa State Internal Revenue Service (NSIRS)',
    portalUrl: 'https://nasarawa.cbtas.com',
    portalName: 'Nasarawa CBTAS Portal',
    secondaryUrl: 'https://nasarawaigr.com',
    taxIdName: 'NSIRS Taxpayer ID / JTB TIN',
    capitalCity: 'Lafia',
  },
  {
    stateName: 'Niger',
    authorityCode: 'NGSIRS',
    authorityName: 'Niger State Internal Revenue Service (NGSIRS)',
    portalUrl: 'https://ngsirs.gov.ng',
    portalName: 'NGSIRS Portal',
    secondaryUrl: 'https://nigerigr.com',
    taxIdName: 'NGSIRS Payer ID / JTB TIN',
    capitalCity: 'Minna',
  },
  {
    stateName: 'Ogun',
    authorityCode: 'OGIRS',
    authorityName: 'Ogun State Internal Revenue Service (OGIRS)',
    portalUrl: 'https://www.ogunstaterevenue.com',
    portalName: 'OGIRS Self-Service Portal',
    secondaryUrl: 'https://portal.ogetax.ogunstate.gov.ng',
    taxIdName: 'Ogun S-TIN / JTB TIN',
    capitalCity: 'Abeokuta',
  },
  {
    stateName: 'Ondo',
    authorityCode: 'ODIRS',
    authorityName: 'Ondo State Internal Revenue Service (ODIRS)',
    portalUrl: 'https://www.odirs.ng',
    portalName: 'ODIRS Taxpayer Portal',
    secondaryUrl: 'https://odirspaye.ng',
    taxIdName: 'ODIRS Payer ID / JTB TIN',
    capitalCity: 'Akure',
  },
  {
    stateName: 'Osun',
    authorityCode: 'OIRS',
    authorityName: 'Osun State Internal Revenue Service (OIRS)',
    portalUrl: 'https://irs.os.gov.ng',
    portalName: 'OIRS Taxpayer Portal',
    secondaryUrl: 'https://osun.electroniccollectionsecg.com',
    taxIdName: 'OIRS Payer ID / JTB TIN',
    capitalCity: 'Osogbo',
  },
  {
    stateName: 'Oyo',
    authorityCode: 'OYIRS',
    authorityName: 'Oyo State Internal Revenue Service (Oyo-BIR)',
    portalUrl: 'https://selfservice.oyostatebir.com',
    portalName: 'Oyo State BIR Self-Service Portal',
    secondaryUrl: 'https://oyostatebir.com',
    taxIdName: 'Oyo S-TIN / JTB TIN',
    capitalCity: 'Ibadan',
  },
  {
    stateName: 'Plateau',
    authorityCode: 'PSIRS',
    authorityName: 'Plateau State Internal Revenue Service (PSIRS)',
    portalUrl: 'https://piras.psirs.gov.ng',
    portalName: 'PSIRS PIRAS Portal',
    secondaryUrl: 'https://www.psirs.gov.ng',
    taxIdName: 'PSIRS Payer ID / JTB TIN',
    capitalCity: 'Jos',
  },
  {
    stateName: 'Rivers',
    authorityCode: 'RIRS',
    authorityName: 'Rivers State Internal Revenue Service (RIRS)',
    portalUrl: 'https://rivtamis.riversbirs.gov.ng',
    portalName: 'RIVTAMIS Portal',
    secondaryUrl: 'https://riversbirs.gov.ng',
    taxIdName: 'RIVTIN (NIN-verified) / RIRS Payer ID',
    capitalCity: 'Port Harcourt',
    pitDeepConfig: PIT_JURISDICTIONS.RIVERS,
  },
  {
    stateName: 'Sokoto',
    authorityCode: 'SOIRS',
    authorityName: 'Sokoto State Internal Revenue Service (SOIRS)',
    portalUrl: 'https://soirs.igrcollection.com',
    portalName: 'Sokoto E-Tax Portal',
    secondaryUrl: 'https://irs.sk.gov.ng',
    taxIdName: 'SOIRS Taxpayer ID / JTB TIN',
    capitalCity: 'Sokoto',
  },
  {
    stateName: 'Taraba',
    authorityCode: 'TIRS',
    authorityName: 'Taraba State Internal Revenue Service (TIRS)',
    portalUrl: 'https://tarabaitas.ng',
    portalName: 'Taraba ITAS Portal',
    secondaryUrl: 'https://irs.tr.gov.ng',
    taxIdName: 'TIRS Taxpayer ID / JTB TIN',
    capitalCity: 'Jalingo',
  },
  {
    stateName: 'Yobe',
    authorityCode: 'YIRS',
    authorityName: 'Yobe State Internal Revenue Service (YIRS)',
    portalUrl: 'https://irs.yb.gov.ng',
    portalName: 'YIRS Taxpayer Portal',
    secondaryUrl: 'https://payyobe.com',
    taxIdName: 'YIRS Payer ID / JTB TIN',
    capitalCity: 'Damaturu',
  },
  {
    stateName: 'Zamfara',
    authorityCode: 'ZIRS',
    authorityName: 'Zamfara State Internal Revenue Service (ZIRS)',
    portalUrl: 'https://zirs.zm.gov.ng',
    portalName: 'ZIRS Portal',
    secondaryUrl: 'https://www.payzamfara.com',
    taxIdName: 'ZIRS Taxpayer ID / JTB TIN',
    capitalCity: 'Gusau',
  },
];

export function resolveStateTaxGuide(input: string): StateTaxDirectoryEntry {
  const norm = (input || '').trim().toLowerCase();
  if (!norm) {
    return ALL_STATE_TAX_DIRECTORY.find((s) => s.stateName === 'Lagos')!;
  }

  const deepMatch = resolvePitJurisdiction(input);
  if (deepMatch) {
    const entry = ALL_STATE_TAX_DIRECTORY.find((s) => s.pitDeepConfig?.stateCode === deepMatch.stateCode);
    if (entry) return entry;
  }

  const exact = ALL_STATE_TAX_DIRECTORY.find(
    (s) =>
      s.stateName.toLowerCase() === norm ||
      s.authorityCode.toLowerCase() === norm ||
      `${s.stateName} state`.toLowerCase() === norm ||
      (norm === 'abuja' && s.stateName === 'FCT Abuja') ||
      (norm === 'fct' && s.stateName === 'FCT Abuja')
  );
  if (exact) return exact;

  const partial = ALL_STATE_TAX_DIRECTORY.find(
    (s) => s.stateName.toLowerCase().includes(norm) || norm.includes(s.stateName.toLowerCase())
  );
  return partial || ALL_STATE_TAX_DIRECTORY.find((s) => s.stateName === 'Lagos')!;
}

/**
 * Generates step-by-step filing guidance across all 5 major tax & annual return categories
 * tailored specifically to the user's chosen Nigerian State.
 */
export function buildStateFilingGuides(stateInput: string): Record<FilingGuideCategory, ObligationStepGuide> {
  const entry = resolveStateTaxGuide(stateInput);
  const deep = entry.pitDeepConfig;
  const hostDisplay = entry.portalUrl.replace(/^https?:\/\//, '');

  const pitGuide: ObligationStepGuide = deep
    ? {
        id: 'pit_annual',
        title: `Personal Income Tax (PIT) & Annual Form A (${entry.stateName})`,
        authority: deep.authorityName,
        portalName: deep.portalName,
        portalUrl: deep.portalUrl,
        deadline: deep.statutoryDeadline,
        requiredIds: [deep.individualTaxIdRequirement.idName, 'BVN / NIN'],
        requiredDocuments: deep.requiredSupportingDocuments.business_name,
        steps: deep.filingProcedureSteps,
        note: `Both salaried employees and Business Name / sole-trader owners resident in ${entry.stateName} file Annual Form A with ${entry.authorityCode} (not FIRS/NRS).`,
      }
    : {
        id: 'pit_annual',
        title: `Personal Income Tax (PIT) & Annual Form A (${entry.stateName})`,
        authority: entry.authorityName,
        portalName: entry.portalName,
        portalUrl: entry.portalUrl,
        deadline: 'March 31 of each assessment year (covering Jan 1 – Dec 31 of the preceding year)',
        requiredIds: [entry.taxIdName, 'NIN / BVN'],
        requiredDocuments: [
          `Active ${entry.taxIdName} registered with ${entry.authorityCode}`,
          'Income Statement (P&L) or ROVA Bank Statement Summary for the assessment year',
          'Payslips / Salary Schedule (for employees) or CAC Business Name Certificate (for sole traders)',
          'Supporting relief evidence: PFA Pension statement, Rent receipts (for 2026+ NTA Rent Relief), NHF/NHIS & Life Assurance receipts',
        ],
        steps: [
          `Open ${hostDisplay} (or visit the nearest ${entry.authorityCode} tax station in ${entry.capitalCity}) to obtain or activate your ${entry.taxIdName} using your NIN/BVN.`,
          `Log in to ${entry.portalName} and navigate to Self-Assessment / Annual Returns (Form A — Direct Assessment).`,
          'Select the Assessment Year and declare your total revenue, allowable business expenses, or employment salary using your ROVA Statement / PIT Wizard figures.',
          'Upload supporting PDF financial statements and relief receipts (Rent, Pension, NHF), submit Form A, and generate your official assessment invoice/RRR.',
          `Pay only through ${entry.authorityCode}-approved channels/banks, download your submission acknowledgement & payment receipt, and apply for e-TCC after 3 consecutive years of clearance.`,
        ],
        note: `If ${entry.portalName} asks you to link your tax station in ${entry.stateName}, select the nearest LGA / Area Tax Office to your residential or shop address.`,
      };

  const payeGuide: ObligationStepGuide = {
    id: 'paye',
    title: `Monthly PAYE Remittance & Annual Form H1 (${entry.stateName})`,
    authority: entry.authorityName,
    portalName: entry.portalName,
    portalUrl: entry.portalUrl,
    deadline: 'Monthly PAYE: 10th of following month · Annual Employer Return (Form H1): January 31',
    requiredIds: [`Corporate ${entry.taxIdName}`, 'Employer Registration Code'],
    requiredDocuments: [
      entry.stateName === 'Lagos'
        ? 'ROVA Lagos LIRS 23-Column Monthly PAYE CSV & 14-Column Form H1 CSV (available in ROVA Payroll / Tax Hub)'
        : `ROVA PAYE Schedule (.csv / .xlsx) mapped via ROVA's ${entry.authorityCode} State Template Mapper (or ROVA Standard Schedule)`,
      'Employee list with each staff member’s Taxpayer ID / TIN and residential state (tax goes to state of residence)',
      'Supporting PFA Pension (8% employee / 10% employer) & Rent Relief / NHF schedule',
    ],
    steps: [
      `Log in to ${hostDisplay} using your Employer / Corporate ${entry.authorityCode} profile.`,
      'Before monthly remittance, verify each employee’s state of residence — under Nigerian law, PAYE is remitted to the State IRS where the employee lives.',
      entry.stateName === 'Lagos'
        ? 'In ROVA Payroll → PAYE & Tax (or Tax Hub), download the official 23-column LIRS Monthly PAYE CSV (by 10th) or 14-column Form H1 CSV (by Jan 31).'
        : `In ROVA Payroll → PAYE & Tax, select ${entry.stateName} (${entry.authorityCode}). If ${entry.authorityCode} requires an official blank template, upload it once in the ROVA Column Mapper to export matching headers; otherwise export ROVA's Standard PAYE Schedule as your computation sheet.`,
      `Upload or transcribe your monthly PAYE schedule on ${entry.portalName}, generate your assessment reference / RRR, and complete payment by the 10th of the next month.`,
      'Upload the official payment receipt inside ROVA Compliance Tracker (`Prepared` -> `Payment Completed`) to build your audit & TCC trail.',
    ],
    note: 'Remember: Even if a company pays 0% CIT as a Small Company, employers must still deduct PAYE from taxable salaries and file Annual Employer Return (Form H1) by January 31.',
  };

  const stateLeviesGuide: ObligationStepGuide = {
    id: 'state_levies',
    title: `State WHT (Individuals/Landlords), Development & Business Premises (${entry.stateName})`,
    authority: `${entry.authorityName} / Local Government`,
    portalName: entry.portalName,
    portalUrl: entry.portalUrl,
    deadline: 'State WHT: 21st of following month · Business Premises / Development Levy: Annually as billed',
    requiredIds: [entry.taxIdName, 'CAC Registration (if Business Name)'],
    requiredDocuments: [
      'ROVA Withholding Tax (WHT) Schedule CSV',
      'Vendor / Landlord full name, Taxpayer ID, invoice amount & WHT rate (2%–10%)',
      'Official State IRS demand notice / assessment bill (for Business Premises or Development Levy)',
    ],
    steps: [
      `Distinguish payee entity before remitting WHT: WHT deducted from Individuals, Landlords, and Business Names goes to ${entry.authorityCode} (${entry.stateName}); WHT deducted from Limited Companies (RC/Ltd) goes federally to FIRS/NRS TaxPro-Max.`,
      'Use ROVA Tax Hub → Open WHT Schedule to calculate exact deductions (e.g., 5%/10% rent, 2%/5% contracts, 5%/10% professional fees) and export your CSV.',
      `Sign in at ${hostDisplay} and generate the WHT Remittance / Business Premises / Development Levy assessment bill.`,
      'Pay via approved bank or online gateway before the 21st of the following month (for WHT) and record the WHT credit note / receipt for your supplier or TCC file.',
    ],
    note: 'For micro/informal shops without full audited accounts (≤ ₦25M turnover), check ROVA Presumptive Tax Estimator and confirm the annual informal-sector flat levy notice issued by your State IRS.',
  };

  const federalGuide: ObligationStepGuide = {
    id: 'federal_taxes',
    title: `Federal Taxes in ${entry.stateName}: CIT, VAT, Corporate WHT & Stamp Duties`,
    authority: 'Federal Inland Revenue Service / Nigeria Revenue Service (FIRS / NRS)',
    portalName: 'FIRS TaxPro-Max Portal',
    portalUrl: 'https://taxpromax.firs.gov.ng',
    deadline: 'Monthly VAT & Corporate WHT: 21st of following month · Annual CIT: Within 6 months of year-end (Jun 30 for Dec FYE)',
    requiredIds: ['Company TIN (FIRS/JTB)', 'CAC RC Number (for Ltd/PLC)'],
    requiredDocuments: [
      'ROVA Monthly VAT Return CSV (7.5% Output VAT − Input VAT, or Nil Return if zero VATable sales)',
      'ROVA WHT Schedule CSV (for corporate vendors/suppliers)',
      'ROVA Income Statement (P&L), Balance Sheet & CIT Self-Assessment workbook (CIT_template_2026.xlsx)',
      'Stamp duty agreements / transfer logs (paid via https://www.stampduty.gov.ng)',
    ],
    steps: [
      `Regardless of operating in ${entry.stateName}, Limited Liability Companies (RC / Ltd) file CIT, VAT, and Corporate WHT federally on https://taxpromax.firs.gov.ng.`,
      'For Monthly VAT (even registered businesses with zero VATable sales must file a Nil VAT return): open ROVA Tax Hub → Monthly VAT Return, export your schedule, log in to TaxPro-Max → Taxes Due → Value Added Tax, enter Output/Input VAT before the 21st, and submit.',
      'For Annual CIT (Small Companies ≤ ₦100M annual turnover pay 0% CIT under NTA 2025, but must still file returns): open ROVA CIT Wizard (/app/tax/cit/new), export your Profit & Loss, Balance Sheet, and CIT_template_2026.xlsx, upload on TaxPro-Max → Companies Income Tax before the 6-month deadline, and download the acknowledgement.',
      'For Stamp Duties on tenancy leases, contracts, or share capital increases, compute in ROVA Stamp Duty Calculator and pay at https://www.stampduty.gov.ng.',
    ],
    note: 'Business Names (BN) and Sole Proprietors do NOT file CIT—they file Personal Income Tax / Direct Assessment with their State IRS instead. Both BN and Ltd companies file VAT if turnover ≥ ₦25M.',
  };

  const cacGuide: ObligationStepGuide = {
    id: 'cac_returns',
    title: `CAC Annual Returns for Entities Registered in ${entry.stateName}`,
    authority: 'Corporate Affairs Commission (CAC — Federal Nationwide)',
    portalName: 'CAC Post-Incorporation Portal',
    portalUrl: 'https://post.cac.gov.ng',
    deadline: 'Business Names (BN) & Incorporated Trustees (IT): June 30 · Companies (RC/Ltd): Within 42 days after AGM',
    requiredIds: ['CAC BN / RC / IT Number', 'CAC Portal Accredited or Entity Account'],
    requiredDocuments: [
      'ROVA Auto-Prepared CAC Financial Summary (Annual Turnover, Total Expenses & Net Profit Position from CAC Annual Returns Modal)',
      'Statement of Financial Position summary (for Small Private Companies)',
      'Trustees list & Income/Expenditure summary (for Incorporated Trustees / NGOs)',
    ],
    steps: [
      'Open ROVA Tax Hub → Prepare CAC Annual Return and choose your entity type: Business Name (BN), Small Private Company (RC / Ltd), or Incorporated Trustees (IT / NGO).',
      'Confirm your Auto-Prepared Financial Summary (Turnover, Expenses, Net Profit) and export the CAC Summary CSV.',
      'Log in to https://post.cac.gov.ng, search your entity by BN/RC/IT number, and open Annual Returns.',
      'Select the pending Financial Year(s), copy your ROVA Turnover/Net Position figures (no external audit needed for qualifying Small Companies or Business Names), pay the Remita filing fee, and download your CAC acknowledgement to keep your status ACTIVE.',
    ],
    note: 'Keeping CAC Annual Returns up to date prevents your entity from being marked Inactive—which commercial banks check before opening corporate accounts or granting loans.',
  };

  return {
    pit_annual: pitGuide,
    paye: payeGuide,
    state_levies: stateLeviesGuide,
    federal_taxes: federalGuide,
    cac_returns: cacGuide,
  };
}
