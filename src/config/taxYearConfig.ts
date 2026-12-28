/**
 * Versioned Nigerian Tax Year Configuration (NTA 2025 / NTAA 2025)
 * Single source of truth for all statutory thresholds, rates, deadlines, and workflow state.
 */

export interface PitBandConfig {
  upTo: number | null; // incremental band width in NGN; null = remainder
  rate: number;
}

export interface TaxYearRulesConfig {
  taxYear: number;
  lawReference: string;
  pit: {
    exemptThreshold: number;
    rentReliefRate: number;
    rentReliefCap: number;
    bands: PitBandConfig[];
    annualDeadlineMonth: number; // 0-indexed (2 = March)
    annualDeadlineDay: number;
    annualDeadlineLabel: string;
  };
  cit: {
    smallCompanyTurnoverCeiling: number;
    smallCompanyFixedAssetsCeiling: number;
    smallCompanyRate: number;
    standardRate: number;
    developmentLevyRate: number;
    capitalAllowanceCapRate: number;
    monthsPostFyEnd: number;
    firstTimeMonthsFromInc: number;
  };
  vat: {
    standardRate: number;
    smallBusinessTurnoverCeiling: number;
    monthlyDeadlineDay: number;
  };
  wht: {
    monthlyDeadlineDay: number;
  };
  paye: {
    monthlyDeadlineDay: number;
    formH1Month: number; // 0-indexed (0 = January)
    formH1Day: number;
    formH1Label: string;
  };
  cac: {
    bnDeadlineMonth: number; // 0-indexed (5 = June)
    bnDeadlineDay: number;
    bnDeadlineLabel: string;
    ltdDaysAfterAgm: number;
  };
}

export const TAX_YEAR_CONFIGS: Record<number, TaxYearRulesConfig> = {
  2026: {
    taxYear: 2026,
    lawReference: 'Nigeria Tax Act 2025 (NTA 2025) & NTAA 2025',
    pit: {
      exemptThreshold: 800_000,
      rentReliefRate: 0.2,
      rentReliefCap: 500_000,
      bands: [
        { upTo: 800_000, rate: 0 },
        { upTo: 2_200_000, rate: 0.15 },
        { upTo: 9_000_000, rate: 0.18 },
        { upTo: 13_000_000, rate: 0.21 },
        { upTo: 25_000_000, rate: 0.23 },
        { upTo: null, rate: 0.25 },
      ],
      annualDeadlineMonth: 2,
      annualDeadlineDay: 31,
      annualDeadlineLabel: 'March 31',
    },
    cit: {
      smallCompanyTurnoverCeiling: 100_000_000,
      smallCompanyFixedAssetsCeiling: 250_000_000,
      smallCompanyRate: 0,
      standardRate: 0.3,
      developmentLevyRate: 0.04,
      capitalAllowanceCapRate: 0.6667,
      monthsPostFyEnd: 6,
      firstTimeMonthsFromInc: 18,
    },
    vat: {
      standardRate: 0.075,
      smallBusinessTurnoverCeiling: 100_000_000,
      monthlyDeadlineDay: 21,
    },
    wht: {
      monthlyDeadlineDay: 21,
    },
    paye: {
      monthlyDeadlineDay: 10,
      formH1Month: 0,
      formH1Day: 31,
      formH1Label: 'January 31',
    },
    cac: {
      bnDeadlineMonth: 5,
      bnDeadlineDay: 30,
      bnDeadlineLabel: 'June 30',
      ltdDaysAfterAgm: 42,
    },
  },
};

export function getActiveTaxYearConfig(year = new Date().getFullYear()): TaxYearRulesConfig {
  return TAX_YEAR_CONFIGS[year] || TAX_YEAR_CONFIGS[2026];
}

export function computeProgressivePit(
  chargeableIncome: number,
  cfg: TaxYearRulesConfig = getActiveTaxYearConfig()
): number {
  let remaining = Math.max(0, chargeableIncome);
  let tax = 0;
  for (const band of cfg.pit.bands) {
    if (remaining <= 0) break;
    if (band.upTo === null) {
      tax += remaining * band.rate;
      remaining = 0;
    } else {
      const slice = Math.min(remaining, band.upTo);
      tax += slice * band.rate;
      remaining -= slice;
    }
  }
  return Math.round(tax);
}

export function getNextMonthlyDeadline(dayOfMonth: number): { date: Date; label: string; daysLeft: number } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let target = new Date(now.getFullYear(), now.getMonth(), dayOfMonth);
  if (target < today) {
    target = new Date(now.getFullYear(), now.getMonth() + 1, dayOfMonth);
  }
  const daysLeft = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const label = target.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
  return { date: target, label, daysLeft };
}

export function getNextAnnualDeadline(month0: number, day: number): { date: Date; label: string; daysLeft: number } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let target = new Date(now.getFullYear(), month0, day);
  if (target < today) {
    target = new Date(now.getFullYear() + 1, month0, day);
  }
  const daysLeft = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const label = target.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
  return { date: target, label, daysLeft };
}

export function computeCitDeadline(
  isFirstTime: boolean,
  incorporationDateStr?: string,
  fyEndStr?: string,
  cfg: TaxYearRulesConfig = getActiveTaxYearConfig()
): { label: string; daysLeft: number; note: string } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const fyEnd = fyEndStr ? new Date(`${fyEndStr}T00:00:00`) : new Date(now.getFullYear(), 11, 31);
  const sixMonthsPostFy = new Date(fyEnd.getFullYear(), fyEnd.getMonth() + cfg.cit.monthsPostFyEnd, fyEnd.getDate());

  let chosen = sixMonthsPostFy;
  let note = `${cfg.cit.monthsPostFyEnd} months after FY-end`;

  if (isFirstTime && incorporationDateStr) {
    const incDate = new Date(`${incorporationDateStr}T00:00:00`);
    if (!Number.isNaN(incDate.getTime())) {
      const eighteenMonthsFromInc = new Date(
        incDate.getFullYear(),
        incDate.getMonth() + cfg.cit.firstTimeMonthsFromInc,
        incDate.getDate()
      );
      if (eighteenMonthsFromInc < sixMonthsPostFy) {
        chosen = eighteenMonthsFromInc;
        note = `Earlier of ${cfg.cit.firstTimeMonthsFromInc} months from incorporation or ${cfg.cit.monthsPostFyEnd} months post FY-end`;
      }
    }
  }

  const daysLeft = Math.ceil((chosen.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const label = chosen.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
  return { label, daysLeft, note };
}

export function formatCountdownLabel(daysLeft: number): string {
  if (daysLeft < 0) return `${Math.abs(daysLeft)}d overdue`;
  if (daysLeft === 0) return 'Due today';
  if (daysLeft === 1) return 'Due tomorrow';
  return `${daysLeft} days left`;
}

// ── Workflow Category & Answers State Types ────────────────────────────────────

export type TaxWorkflowCategory = 'pit' | 'cit' | 'vat' | 'wht' | 'paye' | 'cac';

export type FinderEntitySetup =
  | 'individual'
  | 'unregistered'
  | 'bn_partnership'
  | 'ltd_plc'
  | 'ngo_it';

export type FinderRevenueTier = 'up_to_800k' | '800k_to_100m' | 'above_100m' | 'dormant';

export type FinderPayerTarget = 'salaried_staff' | 'founders_directors' | 'contractors_vendors' | 'nobody';

export interface TaxFinderAnswers {
  entitySetup: FinderEntitySetup;
  revenueTier: FinderRevenueTier;
  isProfessionalServices: boolean;
  whoDoYouPay: FinderPayerTarget[];
  completed: boolean;
}

export interface TaxRecommendation {
  category: TaxWorkflowCategory;
  title: string;
  reason: string;
}

export interface PitWorkflowAnswers {
  completed: boolean;
  taxpayerName?: string;
  state: string;
  payerId: string;
  earnerCategories?: string[];
  // Optional Uploaded Financial Statement Extracted Figures
  fsFileName?: string;
  fsRevenue?: string;
  fsExpenses?: string;
  fsNetProfit?: string;
  // Tab 1: Statement of Income (Gross Annual Income)
  salary: string;
  commission: string;
  tradeIncome: string;
  allowance: string;
  pension: string;
  annuity: string;
  gratuities: string;
  foreignIncome: string;
  dividend: string;
  interest: string;
  rentIncome: string;
  otherIncome: string;
  // Tab 2: Mandatory Disclosure of Accommodation
  accommAddress: string;
  accommType: string;
  ownershipType: string;
  ownerName: string;
  ownerPayerId: string;
  ownerAddress: string;
  dateStarted: string;
  dateEnded: string;
  // Tab 3: Support Staff
  hasSupportStaff: 'no' | 'yes';
  staffType: string;
  staffRole: string;
  staffFullName: string;
  staffHomeAddress: string;
  staffIncomePaid: string;
  // Tab 4: Assets
  hasAssets: 'no' | 'yes';
  assetType: 'none' | 'property' | 'vehicle' | 'other';
  propertyAddress: string;
  propertyDateAcquired: string;
  propertyValue: string;
  vehicleDatePurchased: string;
  vehicleCost: string;
  vehicleBrand: string;
  vehicleModel: string;
  vehicleYear: string;
  otherAssetDescription: string;
  otherAssetDateAcquired: string;
  otherAssetValue: string;
  // Tab 5: Other Disclosure for Reliefs (Claim Allowances)
  reliefLifeAssurance: 'no' | 'yes';
  lifeAssuranceCompany: string;
  lifeAssurancePolicyName: string;
  lifeAssurancePremium: string;
  reliefNhis: 'no' | 'yes';
  nhisAmount: string;
  reliefNps: 'no' | 'yes';
  npsRsa: string;
  npsPfa: string;
  npsTotalContribution: string;
  reliefNhf: 'no' | 'yes';
  nhfAmount: string;
  reliefOwnerOccupiedInterest: 'no' | 'yes';
  mortgageInstitution: string;
  mortgageCapitalSum: string;
  mortgageTotalInterest: string;
  reliefVoluntaryPension: 'no' | 'yes';
  voluntaryPensionRsa: string;
  voluntaryPensionPfa: string;
  voluntaryPensionTotalContribution: string;
}

export type CitSpecialItem = 'fixed_assets' | 'wht_deducted' | 'prior_losses_ca' | 'none';
export type CitPayerType = 'salaried_employees' | 'founders_directors' | 'contractors_suppliers' | 'none';

export interface CitWorkflowAnswers {
  completed: boolean;
  corporateType: 'ltd_plc' | 'ngo_it';
  ngoHasCommercialIncome: 'no' | 'yes';
  rcNumber: string;
  nrsTaxId: string;
  incorporationDate: string;
  fyEndDate: string;
  isFirstFiling: 'yes' | 'no';
  isActive: 'yes' | 'no';
  isProfessionalServices: 'yes' | 'no';
  specialItems: CitSpecialItem[];
  paysOthers: CitPayerType[];
  director1Name: string;
  director2Name: string;
  boardApprovalDate: string;
  auditorFirm: string;
  auditorFrcNo: string;
}

export interface VatWorkflowAnswers {
  completed: boolean;
  isVatRegisteredOrAboveThreshold: 'yes' | 'no';
  sellsExemptOrZeroRated: 'no' | 'yes';
  monthFiled: boolean;
}

export interface WhtWorkflowAnswers {
  completed: boolean;
  paidEligibleVendorsThisMonth: 'yes' | 'no';
  vendorTypes: Array<'ltd' | 'individual_bn'>;
  monthFiled: boolean;
}

export interface PayeWorkflowAnswers {
  completed: boolean;
  hasPayrollChangesThisMonth: 'same' | 'update';
  monthFiled: boolean;
}

export interface CacWorkflowAnswers {
  completed: boolean;
  alreadyFiledThisYear: 'yes' | 'no';
  entityKind: 'bn' | 'ltd' | 'it';
  agmDate: string;
  proofUploaded: boolean;
}

export interface PitSessionEntry {
  id: string;
  label: string;
  updatedAt: string;
  data: PitWorkflowAnswers;
}

export interface PersistedTaxWorkflowState {
  taxYear: number;
  finder?: TaxFinderAnswers;
  recommendedCategories: TaxWorkflowCategory[];
  recommendationReasons: Partial<Record<TaxWorkflowCategory, string>>;
  pit: PitWorkflowAnswers;
  pitSessions?: PitSessionEntry[];
  activePitSessionId?: string;
  cit: CitWorkflowAnswers;
  vat: VatWorkflowAnswers;
  wht: WhtWorkflowAnswers;
  paye: PayeWorkflowAnswers;
  cac: CacWorkflowAnswers;
}

export function createDefaultTaxWorkflowState(
  taxYear: number,
  profileDefaults?: {
    state?: string;
    tin?: string;
    rcBn?: string;
    registrationType?: string;
  }
): PersistedTaxWorkflowState {
  const defaultState = profileDefaults?.state || 'Lagos';
  const defaultTin = profileDefaults?.tin || '';
  const defaultRcBn = profileDefaults?.rcBn || '';
  const isRc = /^RC/i.test(defaultRcBn);

  return {
    taxYear,
    recommendedCategories: [],
    recommendationReasons: {},
    pit: {
      completed: false,
      state: defaultState,
      payerId: defaultTin,
      salary: '0',
      commission: '0',
      tradeIncome: '',
      allowance: '0',
      pension: '0',
      annuity: '0',
      gratuities: '0',
      foreignIncome: '0',
      dividend: '0',
      interest: '0',
      rentIncome: '0',
      otherIncome: '0',
      accommAddress: '',
      accommType: 'Residential',
      ownershipType: 'Tenant',
      ownerName: '',
      ownerPayerId: '',
      ownerAddress: '',
      dateStarted: `${taxYear - 1}-01-01`,
      dateEnded: `${taxYear - 1}-12-31`,
      hasSupportStaff: 'no',
      staffType: 'Other Support Staff',
      staffRole: '',
      staffFullName: '',
      staffHomeAddress: '',
      staffIncomePaid: '',
      hasAssets: 'no',
      assetType: 'none',
      propertyAddress: '',
      propertyDateAcquired: '',
      propertyValue: '',
      vehicleDatePurchased: '',
      vehicleCost: '',
      vehicleBrand: '',
      vehicleModel: '',
      vehicleYear: '',
      otherAssetDescription: '',
      otherAssetDateAcquired: '',
      otherAssetValue: '',
      reliefLifeAssurance: 'no',
      lifeAssuranceCompany: '',
      lifeAssurancePolicyName: '',
      lifeAssurancePremium: '',
      reliefNhis: 'no',
      nhisAmount: '',
      reliefNps: 'no',
      npsRsa: '',
      npsPfa: '',
      npsTotalContribution: '',
      reliefNhf: 'no',
      nhfAmount: '',
      reliefOwnerOccupiedInterest: 'no',
      mortgageInstitution: '',
      mortgageCapitalSum: '',
      mortgageTotalInterest: '',
      reliefVoluntaryPension: 'no',
      voluntaryPensionRsa: '',
      voluntaryPensionPfa: '',
      voluntaryPensionTotalContribution: '',
    },
    cit: {
      completed: false,
      corporateType: 'ltd_plc',
      ngoHasCommercialIncome: 'no',
      rcNumber: isRc ? defaultRcBn : '',
      nrsTaxId: defaultTin,
      incorporationDate: '',
      fyEndDate: `${taxYear}-12-31`,
      isFirstFiling: 'no',
      isActive: 'yes',
      isProfessionalServices: 'no',
      specialItems: [],
      paysOthers: [],
      director1Name: '',
      director2Name: '',
      boardApprovalDate: '',
      auditorFirm: '',
      auditorFrcNo: '',
    },
    vat: {
      completed: false,
      isVatRegisteredOrAboveThreshold: 'no',
      sellsExemptOrZeroRated: 'no',
      monthFiled: false,
    },
    wht: {
      completed: false,
      paidEligibleVendorsThisMonth: 'no',
      vendorTypes: ['ltd', 'individual_bn'],
      monthFiled: false,
    },
    paye: {
      completed: false,
      hasPayrollChangesThisMonth: 'same',
      monthFiled: false,
    },
    cac: {
      completed: false,
      alreadyFiledThisYear: 'no',
      entityKind: isRc ? 'ltd' : 'bn',
      agmDate: '',
      proofUploaded: false,
    },
  };
}

export function loadTaxWorkflowState(
  userId: string | undefined,
  taxYear: number,
  profileDefaults?: { state?: string; tin?: string; rcBn?: string; registrationType?: string }
): PersistedTaxWorkflowState {
  const fallback = createDefaultTaxWorkflowState(taxYear, profileDefaults);
  if (typeof window === 'undefined' || !userId) return fallback;
  try {
    const raw = window.localStorage.getItem(`rova_tax_workflows_${userId}_${taxYear}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      ...fallback,
      ...parsed,
      pit: { ...fallback.pit, ...(parsed.pit || {}) },
      cit: { ...fallback.cit, ...(parsed.cit || {}) },
      vat: { ...fallback.vat, ...(parsed.vat || {}) },
      wht: { ...fallback.wht, ...(parsed.wht || {}) },
      paye: { ...fallback.paye, ...(parsed.paye || {}) },
      cac: { ...fallback.cac, ...(parsed.cac || {}) },
    };
  } catch {
    return fallback;
  }
}

export function saveTaxWorkflowState(
  userId: string | undefined,
  taxYear: number,
  state: PersistedTaxWorkflowState
): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    window.localStorage.setItem(`rova_tax_workflows_${userId}_${taxYear}`, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function computeFinderRecommendations(
  answers: TaxFinderAnswers,
  cfg: TaxYearRulesConfig = getActiveTaxYearConfig()
): TaxRecommendation[] {
  const recs: TaxRecommendation[] = [];
  const add = (category: TaxWorkflowCategory, title: string, reason: string) => {
    if (!recs.some((r) => r.category === category)) {
      recs.push({ category, title, reason });
    }
  };

  const { entitySetup, revenueTier, isProfessionalServices, whoDoYouPay } = answers;
  const paysStaff = whoDoYouPay.includes('salaried_staff');
  const paysFounders = whoDoYouPay.includes('founders_directors');
  const paysVendors = whoDoYouPay.includes('contractors_vendors');

  if (entitySetup === 'individual' || entitySetup === 'unregistered' || entitySetup === 'bn_partnership') {
    add(
      'pit',
      'Personal Income Tax (PIT - State IRS)',
      revenueTier === 'up_to_800k' || revenueTier === 'dormant'
        ? `Individuals and Business Names file annual Form A by ${cfg.pit.annualDeadlineLabel} (₦0 Nil Return if chargeable income ≤ ₦${(cfg.pit.exemptThreshold / 1000).toLocaleString()}k).`
        : `Required annually by ${cfg.pit.annualDeadlineLabel} with your State IRS for personal, freelance, or Business Name income.`
    );
  }

  if (entitySetup === 'ltd_plc') {
    add(
      'cit',
      'Company Income Tax (CIT - NRS)',
      revenueTier === 'dormant'
        ? 'Dormant Limited Companies must still file a Statement of Affairs & Nil CIT Return with NRS.'
        : revenueTier === 'above_100m' || isProfessionalServices
        ? `Standard CIT (${Math.round(cfg.cit.standardRate * 100)}%) + ${Math.round(cfg.cit.developmentLevyRate * 100)}% Development Levy & external audit apply.`
        : `Qualifies for Small Company 0% CIT & Audit Exemption (≤ ₦${cfg.cit.smallCompanyTurnoverCeiling / 1_000_000}M turnover), but annual CIT filing is still mandatory.`
    );
    if (paysFounders) {
      add(
        'pit',
        'Personal Income Tax (Founder PIT - State IRS)',
        `Founders/Directors taking salary or dividends from an LTD still file personal Form A by ${cfg.pit.annualDeadlineLabel}.`
      );
    }
  }

  if (entitySetup === 'ngo_it') {
    add(
      'cit',
      'NGO / Exempt Entity Annual Return (NRS)',
      'Incorporated Trustees & NGOs file an annual Exempt Income & Expenditure Return with NRS (and CIT only on any commercial arm).'
    );
  }

  if (revenueTier === 'above_100m' || (entitySetup === 'ltd_plc' && isProfessionalServices && revenueTier !== 'dormant')) {
    add(
      'vat',
      `Value Added Tax (VAT - ${cfg.vat.standardRate * 100}% Monthly)`,
      `Required monthly by the ${cfg.vat.monthlyDeadlineDay}st on NRS once above the small-business VAT threshold or VAT-registered.`
    );
  }

  if (paysVendors && revenueTier !== 'dormant') {
    add(
      'wht',
      'Withholding Tax (WHT - Monthly Remittance)',
      `Paying contractors, vendors, or landlords triggers monthly WHT remittance by the ${cfg.wht.monthlyDeadlineDay}st (NRS for LTD vendors, SIRS for individuals/BN).`
    );
  }

  if (paysStaff || (entitySetup === 'ltd_plc' && paysFounders)) {
    add(
      'paye',
      'Monthly PAYE & Annual Form H1 (State IRS)',
      `Paying salaried staff or salaried directors requires monthly PAYE by the ${cfg.paye.monthlyDeadlineDay}th and Annual Form H1 by ${cfg.paye.formH1Label}.`
    );
  }

  if (entitySetup === 'bn_partnership' || entitySetup === 'ltd_plc' || entitySetup === 'ngo_it') {
    add(
      'cac',
      'CAC Annual Returns (Corporate Affairs Commission)',
      entitySetup === 'bn_partnership'
        ? `All registered Business Names must file CAC Annual Returns by ${cfg.cac.bnDeadlineLabel} to stay Active.`
        : `All registered companies & trustees must file CAC Annual Returns (within ${cfg.cac.ltdDaysAfterAgm} days of AGM) to stay Active.`
    );
  }

  return recs;
}
