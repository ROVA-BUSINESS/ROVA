import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Landmark,
  MapPin,
  PanelRightOpen,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { formatCurrency } from '../../lib/format';
import { ALL_STATE_TAX_DIRECTORY } from '../../config/stateTaxDirectory';
import { openTaxPortalSideBySide } from '../../lib/taxPortalLauncher';

export type PortalId =
  | 'cit_nrs'
  | 'vat_wht_nrs'
  | 'state_irs'
  | 'cgt_stamp'
  | 'jtb_tin'
  | 'cac_returns'
  | 'payroll_statutory';

type CopyFieldKey = 'businessName' | 'tin' | 'revenue' | 'expenses' | 'profit' | 'cit' | 'unpaid';

interface GuidedStep {
  title: string;
  instruction: string;
  tip?: string;
  fields: CopyFieldKey[];
}

interface TaxPortalOption {
  id: PortalId;
  label: string;
  authority: string;
  url: string;
  secondaryLinks?: Array<{ label: string; url: string }>;
  taxTypes: string;
  deadline: string;
  usesStateSelector?: boolean;
  steps: GuidedStep[];
}

const STATIC_PORTALS: TaxPortalOption[] = [
  {
    id: 'cit_nrs',
    label: 'CIT & Dev Levy (NRS)',
    authority: 'Nigeria Revenue Service (NRS / FIRS)',
    url: 'https://tssp.nrs.gov.ng',
    secondaryLinks: [
      { label: 'TaxPro-Max (Legacy)', url: 'https://taxpromax.firs.gov.ng' },
      { label: 'nrs.gov.ng', url: 'https://www.nrs.gov.ng' },
    ],
    taxTypes: 'Company Income Tax (CIT — NTA 2025) & Harmonized Development Levy',
    deadline: 'Within 6 months after financial year-end (June 30 for Dec year-end)',
    steps: [
      {
        title: 'Sign in to NRS Self-Service Portal (TSSP)',
        instruction: 'Open tssp.nrs.gov.ng (or click "TaxPro-Max (Legacy)" above if your company still files on TaxPro-Max) and log in with your Corporate TIN / Tax ID and password.',
        tip: 'Copy your TIN below so you do not mistype a digit.',
        fields: ['tin', 'businessName'],
      },
      {
        title: 'Open "Taxes Due" → Company Income Tax (CIT)',
        instruction: 'From the left menu on NRS Self-Service / TaxPro-Max, click "Taxes Due", find "Company Income Tax (CIT)" for the assessment year, and click "Process" to begin your self-assessment return.',
        fields: [],
      },
      {
        title: 'Confirm Company Profile & Small Company Exemption (NTA 2025)',
        instruction: 'Confirm your registered company name, financial year-end, and turnover band. Under NTA 2025, qualifying small companies (turnover ≤ ₦100M & gross fixed assets ≤ ₦250M, excluding professional firms) pay 0% CIT—but must still file.',
        fields: ['businessName', 'revenue'],
      },
      {
        title: 'Complete Revenue / Turnover Schedule',
        instruction: 'In the Income Statement / Profit & Loss schedule on the NRS portal, paste your exact Total Annual Revenue / Turnover below.',
        tip: 'RovaFlow copies clean raw numbers without ₦ symbols so they paste straight into .gov.ng numeric fields.',
        fields: ['revenue'],
      },
      {
        title: 'Enter Allowable Operating Expenses & Deductions',
        instruction: 'Enter your Total Allowable Business Expenses (cost of sales, rent, salaries, utilities, logistics, depreciation/capital allowances) matching your RovaFlow Profit & Loss.',
        fields: ['expenses'],
      },
      {
        title: 'Review Assessable Profit, CIT & Development Levy',
        instruction: 'Verify the computed Net / Assessable Profit, Estimated CIT, and Development Levy (if applicable) shown on the NRS portal against your RovaFlow figures below.',
        fields: ['profit', 'cit'],
      },
      {
        title: 'Upload Your Financial Statements & Tax Computation',
        instruction: 'Attach your RovaFlow Financial Statements (Profit & Loss, Balance Sheet, Cash Flow, Notes) exported from Reports Hub, plus your Tax Computation schedule.',
        fields: [],
      },
      {
        title: 'Submit Return & Generate Payment Reference / RRR',
        instruction: 'Tick the declaration box and click "Submit". If any tax is payable, the NRS portal generates a payment reference / Remita RRR. If ₦0 (exempt small company), download your Filing Acknowledgement immediately.',
        fields: ['unpaid'],
      },
      {
        title: 'Pay Assessment (If Due) & Mark Filed in RovaFlow',
        instruction: 'Pay your reference / RRR via your business bank app or branch, download the official NRS Payment Receipt, and mark the CIT record as "Filed / Paid" in RovaFlow Tax Records to keep your 3-Year TCC ready.',
        fields: [],
      },
    ],
  },
  {
    id: 'vat_wht_nrs',
    label: 'VAT & WHT (NRS)',
    authority: 'Nigeria Revenue Service (NRS / FIRS)',
    url: 'https://tssp.nrs.gov.ng',
    secondaryLinks: [
      { label: 'TaxPro-Max (Legacy)', url: 'https://taxpromax.firs.gov.ng' },
      { label: 'nrs.gov.ng', url: 'https://www.nrs.gov.ng' },
    ],
    taxTypes: 'Monthly Value Added Tax (7.5% VAT) & Corporate Withholding Tax (WHT)',
    deadline: 'On or before the 21st of every following month',
    steps: [
      {
        title: 'Sign in to NRS Self-Service Portal (TSSP)',
        instruction: 'Open tssp.nrs.gov.ng (or click "TaxPro-Max (Legacy)" above) and log in with your Corporate TIN / Tax ID and password.',
        fields: ['tin', 'businessName'],
      },
      {
        title: 'Open "Taxes Due" → Select VAT or WHT',
        instruction: 'Click "Taxes Due" on the left sidebar, choose "Value Added Tax (VAT)" or "Withholding Tax (WHT)", select the filing month, and click "Process".',
        fields: [],
      },
      {
        title: 'Enter Monthly Sales / Output VAT (or Select Nil Return)',
        instruction: 'For VAT, enter your total monthly vatable sales/turnover (or file a ₦0 Nil Return if you had no vatable sales that month). For WHT, open the WHT Schedule upload tab.',
        fields: ['revenue'],
      },
      {
        title: 'Enter Qualifying Input VAT or Upload WHT CSV Schedule',
        instruction: 'For VAT, enter qualifying input VAT on purchases/stock. For WHT, upload the WHT CSV exported from RovaFlow (with vendor names, TINs, rates & amounts).',
        fields: ['expenses'],
      },
      {
        title: 'Verify Net VAT / WHT Payable',
        instruction: 'Confirm the net amount payable matches your RovaFlow Monthly VAT or WHT schedule before submitting.',
        fields: ['unpaid'],
      },
      {
        title: 'Submit Schedule & Generate Remita RRR',
        instruction: 'Accept the declaration and click "Submit" to lock your monthly return and generate your Remita RRR.',
        fields: [],
      },
      {
        title: 'Remit Payment Before the 21st',
        instruction: 'Pay the generated RRR via your bank app, Remita, or bank branch on or before the 21st of the month to avoid late-filing penalties.',
        fields: [],
      },
      {
        title: 'Download Receipt & Mark Paid in RovaFlow',
        instruction: 'Download the FIRS/NRS Payment Receipt & Filing Acknowledgement (and WHT Credit Notes for vendors), then mark the record "Paid" in RovaFlow.',
        fields: [],
      },
    ],
  },
  {
    id: 'state_irs',
    label: 'State IRS (PIT & PAYE)',
    authority: 'All 36 States + FCT-IRS',
    url: 'https://etax.lirs.net',
    taxTypes: 'Personal Income Tax (PIT), Monthly PAYE, Annual Form H1 & Individual WHT',
    deadline: 'Monthly PAYE: 10th · Annual Form H1: Jan 31 · PIT Self-Assessment: Mar 31',
    usesStateSelector: true,
    steps: [
      {
        title: 'Confirm Your State & Open Official State IRS Portal',
        instruction: 'Make sure your State of Residence / Operation is selected in the dropdown above, then open the official State IRS portal.',
        fields: [],
      },
      {
        title: 'Sign In with State Payer ID or JTB TIN',
        instruction: 'Log in using your State Payer ID (e.g., Lagos Corporate C-xxxxxxx for PAYE or Individual N-xxxxxxx for PIT) or your 10-digit JTB TIN.',
        fields: ['tin', 'businessName'],
      },
      {
        title: 'Choose the Exact Return Type',
        instruction: 'Select "PAYE → Monthly Remittance" (due 10th), "Annual Returns → Form H1" (due Jan 31), or "Direct Assessment / Personal Income Tax (PIT)" (due Mar 31).',
        fields: [],
      },
      {
        title: 'Upload PAYE CSV or Enter PIT Gross Annual Income',
        instruction: 'For PAYE / Form H1, click "Upload CSV" and attach the schedule exported from RovaFlow. For PIT Self-Assessment, paste your Gross Annual Revenue / Income below.',
        fields: ['revenue'],
      },
      {
        title: 'Enter Allowable Expenses & Statutory Reliefs',
        instruction: 'For PIT, enter your Allowable Business Expenses and claim eligible statutory reliefs (8% Pension, NHF, Life Assurance, Rent Relief).',
        fields: ['expenses'],
      },
      {
        title: 'Verify Chargeable / Net Profit & Tax Due',
        instruction: 'Review the portal’s calculated Net / Chargeable Profit and PAYE/PIT assessment against your RovaFlow figures.',
        fields: ['profit'],
      },
      {
        title: 'Generate State Bill Reference / RRR & Pay',
        instruction: 'Submit the return to generate your State IRS Bill Reference (or Remita RRR) and complete payment via bank transfer, card, or bank branch.',
        fields: ['unpaid'],
      },
      {
        title: 'Download Official Receipt for 3-Year TCC',
        instruction: 'Download your State IRS Payment Receipt & Filing Acknowledgement and save it in RovaFlow so your 3-Year Tax Clearance Certificate (TCC) is always ready.',
        fields: [],
      },
    ],
  },
  {
    id: 'cgt_stamp',
    label: 'Stamp Duty & CGT',
    authority: 'NRS e-Stamp Duty & Capital Gains',
    url: 'https://stampduty.gov.ng',
    secondaryLinks: [
      { label: 'NRS Portal (CGT)', url: 'https://tssp.nrs.gov.ng' },
      { label: 'TaxPro-Max (Legacy)', url: 'https://taxpromax.firs.gov.ng' },
    ],
    taxTypes: 'Electronic Stamp Duty on Agreements/Instruments & Capital Gains Tax (CGT)',
    deadline: 'Stamp Duty: within 30–40 days · CGT: upon chargeable asset disposal',
    steps: [
      {
        title: 'Open stampduty.gov.ng (or NRS Portal for Corporate CGT)',
        instruction: 'Open stampduty.gov.ng for leases, contracts, deeds & agreements—or click "NRS Portal (CGT)" above for Capital Gains Tax on disposed assets.',
        fields: [],
      },
      {
        title: 'Sign In or Create Your Taxpayer Profile',
        instruction: 'Log in with your TIN / email and verify your Business Name and contact details.',
        fields: ['tin', 'businessName'],
      },
      {
        title: 'Select Instrument Type or Capital Asset Disposal',
        instruction: 'Pick the exact dutiable instrument (Tenancy/Lease, Contract, Share Capital, Deed) or enter the disposed asset details for CGT.',
        fields: [],
      },
      {
        title: 'Enter Consideration / Disposal Value & Costs',
        instruction: 'Paste the agreement consideration value (or asset disposal proceeds and acquisition/incidental costs calculated in RovaFlow).',
        fields: ['revenue', 'profit'],
      },
      {
        title: 'Verify Calculated Stamp Duty or 10% CGT Payable',
        instruction: 'Confirm the statutory Stamp Duty (fixed or ad-valorem rate) or 10% CGT payable after checking any applicable exemptions.',
        fields: ['unpaid'],
      },
      {
        title: 'Generate Remita RRR & Complete Payment',
        instruction: 'Click Submit to generate your Remita RRR and complete payment via online banking or branch.',
        fields: [],
      },
      {
        title: 'Download Electronic Stamp Certificate / CGT Receipt',
        instruction: 'Download your stamped PDF certificate or CGT receipt and save the record in RovaFlow Tax Records.',
        fields: [],
      },
    ],
  },
  {
    id: 'jtb_tin',
    label: 'JTB TIN Portal',
    authority: 'Joint Tax Board (Nigeria)',
    url: 'https://tinverification.jtb.gov.ng',
    secondaryLinks: [{ label: 'FIRS TIN Lookup', url: 'https://apps.firs.gov.ng/tinverification' }],
    taxTypes: 'Free TIN Verification, NIN/BVN Harmonization & New TIN Registration',
    deadline: 'Required before filing any federal or state tax return',
    steps: [
      {
        title: 'Open the Official JTB TIN Verification Portal',
        instruction: 'Verify the browser address bar shows tinverification.jtb.gov.ng (always confirm .gov.ng and never pay middlemen for a free lookup).',
        fields: [],
      },
      {
        title: 'Choose Individual or Non-Individual',
        instruction: 'Pick "Individual" (for personal/sole-trader TIN using BVN or NIN) or "Non-Individual" (for CAC Limited Companies & Business Names).',
        fields: [],
      },
      {
        title: 'Enter Your Verification Details',
        instruction: 'Type your BVN/NIN + Date of Birth (Individual) or your CAC RC/BN Number and Registered Business Name (Non-Individual).',
        fields: ['businessName', 'tin'],
      },
      {
        title: 'Confirm Your 10-Digit TIN (or Register Free If Not Found)',
        instruction: 'If found, note your exact 10-digit JTB TIN and Tax Office. If "No TIN Found", click "Register for TIN" on the same JTB portal to generate one free.',
        fields: [],
      },
      {
        title: 'Cross-Check Corporate Tax Office on FIRS/NRS Lookup',
        instruction: 'For Limited Companies (RC), click "FIRS TIN Lookup" above to confirm your assigned Medium/Micro & Small Tax Office (MSTO).',
        fields: ['tin'],
      },
      {
        title: 'Save Your Verified TIN in RovaFlow Settings',
        instruction: 'Go to RovaFlow Settings → Basics, paste your verified TIN, and click Save so it appears automatically on every invoice, receipt, and tax schedule.',
        fields: ['tin'],
      },
    ],
  },
  {
    id: 'cac_returns',
    label: 'CAC Annual Returns',
    authority: 'Corporate Affairs Commission',
    url: 'https://post.cac.gov.ng',
    secondaryLinks: [{ label: 'CAC Pre-Incorporation', url: 'https://pre.cac.gov.ng' }],
    taxTypes: 'Annual Returns for Business Names (BN), Companies (RC) & Trustees (IT)',
    deadline: 'June 30 annually (keeps your CAC status ACTIVE)',
    steps: [
      {
        title: 'Open post.cac.gov.ng & Sign In',
        instruction: 'Log in to the CAC Post-Incorporation Portal (post.cac.gov.ng) using your accredited/entity portal account.',
        fields: [],
      },
      {
        title: 'Search & Select Your Registered Entity',
        instruction: 'Search for your entity using your Registered Business Name or BN / RC / IT Registration Number, then open its dashboard.',
        fields: ['businessName', 'tin'],
      },
      {
        title: 'Select "Annual Returns" & Pick Financial Year(s)',
        instruction: 'Click "Annual Returns" in the post-incorporation menu and select the financial year(s) due for filing.',
        fields: [],
      },
      {
        title: 'Verify Proprietors / Directors / Trustees & Address',
        instruction: 'Confirm that your registered office address, proprietor/director/trustee details, and share capital (for RC) are accurate.',
        fields: ['businessName'],
      },
      {
        title: 'Enter Annual Turnover / Gross Income',
        instruction: 'In the Financial Summary section, paste your exact Annual Turnover / Revenue from RovaFlow below.',
        fields: ['revenue'],
      },
      {
        title: 'Enter Total Expenses & Confirm Net Profit Position',
        instruction: 'Paste your Total Expenses and confirm your Net Profit / Financial Position matches your RovaFlow Financial Statement.',
        fields: ['expenses', 'profit'],
      },
      {
        title: 'Review Declaration & Pay Statutory Remita Fee',
        instruction: 'Review the summary, submit the filing, and pay the statutory CAC fee via Remita (₦3,000 for Business Name / ₦5,000 for Small Private Company if on time).',
        fields: [],
      },
      {
        title: 'Download Acknowledgement & Verify "ACTIVE" Status',
        instruction: 'Download your CAC Annual Return Acknowledgement receipt, confirm your entity status shows "ACTIVE" on CAC, and click "Track in Tax Records" in RovaFlow.',
        fields: [],
      },
    ],
  },
  {
    id: 'payroll_statutory',
    label: 'NHF / NSITF / ITF',
    authority: 'Nigerian Statutory Payroll Agencies',
    url: 'https://essp.nsitf.gov.ng',
    secondaryLinks: [
      { label: 'FMBN NHF Portal', url: 'https://portal.fmbn.gov.ng' },
      { label: 'ITF Portal', url: 'https://www.itf.gov.ng' },
    ],
    taxTypes: 'Employer 1% NSITF, 2.5% NHF & 1% ITF Statutory Payroll Remittances',
    deadline: 'Monthly (NSITF / NHF) · Annual (ITF by March 31)',
    steps: [
      {
        title: 'Export Your RovaFlow Statutory Payroll Schedules',
        instruction: 'In RovaFlow Operations → Payroll, export your monthly NSITF (1% employer), NHF (2.5% employee), and ITF (1% annual) contribution schedules.',
        fields: [],
      },
      {
        title: 'Open the Agency Portal & Sign In',
        instruction: 'Open NSITF (essp.nsitf.gov.ng), FMBN NHF (portal.fmbn.gov.ng), or ITF (itf.gov.ng) and sign in with your Employer Registration Code.',
        fields: ['businessName', 'tin'],
      },
      {
        title: 'Select Contribution Period (Monthly / Annual)',
        instruction: 'Choose the exact payroll month (for NSITF/NHF) or assessment year (for ITF) you are remitting.',
        fields: [],
      },
      {
        title: 'Upload Staff Schedule & Confirm Total Payroll',
        instruction: 'Upload your RovaFlow CSV/Excel schedule or enter total gross payroll expenses to compute the statutory contribution.',
        fields: ['expenses'],
      },
      {
        title: 'Review Assessment & Generate Remita RRR',
        instruction: 'Confirm the total employer/employee contribution amount and click Submit to generate your Remita RRR.',
        fields: [],
      },
      {
        title: 'Complete Payment via Bank / Remita',
        instruction: 'Pay the RRR via your business bank account and save the bank payment confirmation.',
        fields: [],
      },
      {
        title: 'Download Agency Receipt & Compliance Certificate',
        instruction: 'Download your official NSITF / NHF / ITF payment receipt (and annual compliance certificate) and log it in RovaFlow.',
        fields: [],
      },
    ],
  },
];

interface TaxFilingPortalTabProps {
  isDark: boolean;
  businessName: string;
  tin: string;
  defaultState?: string;
  initialPortalId?: PortalId;
  autoStartStep?: boolean;
  totalIncome: number;
  totalExpenses: number;
  netProfit: number;
  estimatedCIT: number;
  outstandingLiability: number;
  savedCopyFields?: Array<{ key: string; label: string; display: string; raw: string }>;
  onOpenStateGuides: () => void;
  onGoToBilling?: () => void;
  onBack?: () => void;
}

export default function TaxFilingPortalTab({
  isDark,
  businessName,
  tin,
  defaultState,
  initialPortalId,
  autoStartStep = true,
  totalIncome,
  totalExpenses,
  netProfit,
  estimatedCIT,
  outstandingLiability,
  savedCopyFields = [],
  onOpenStateGuides,
  onBack,
}: TaxFilingPortalTabProps) {
  const [selectedId, setSelectedId] = useState<PortalId>(initialPortalId || 'cit_nrs');
  const [selectedState, setSelectedState] = useState<string>(() => {
    if (defaultState) {
      const match = ALL_STATE_TAX_DIRECTORY.find(
        (s) => s.stateName.toLowerCase() === defaultState.trim().toLowerCase()
      );
      if (match) return match.stateName;
    }
    return 'Lagos';
  });
  const [guideActive, setGuideActive] = useState<boolean>(true);
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (initialPortalId) {
      setSelectedId(initialPortalId);
      setCurrentStepIdx(0);
      if (autoStartStep) setGuideActive(true);
    }
  }, [initialPortalId, autoStartStep]);

  useEffect(() => {
    if (defaultState) {
      const match = ALL_STATE_TAX_DIRECTORY.find(
        (s) => s.stateName.toLowerCase() === defaultState.trim().toLowerCase()
      );
      if (match) setSelectedState(match.stateName);
    }
  }, [defaultState]);

  const stateEntry = useMemo(
    () =>
      ALL_STATE_TAX_DIRECTORY.find((s) => s.stateName === selectedState) ||
      ALL_STATE_TAX_DIRECTORY.find((s) => s.stateName === 'Lagos') ||
      ALL_STATE_TAX_DIRECTORY[0],
    [selectedState]
  );

  const basePortal = STATIC_PORTALS.find((p) => p.id === selectedId) || STATIC_PORTALS[0];

  const portal: TaxPortalOption = useMemo(() => {
    if (!basePortal.usesStateSelector || !stateEntry) return basePortal;
    return {
      ...basePortal,
      label: `${stateEntry.stateName} (${stateEntry.authorityCode})`,
      authority: stateEntry.authorityName,
      url: stateEntry.portalUrl,
      secondaryLinks: stateEntry.secondaryUrl
        ? [{ label: 'Alternate State Portal', url: stateEntry.secondaryUrl }]
        : undefined,
    };
  }, [basePortal, stateEntry]);

  const fieldCatalog: Record<CopyFieldKey, { label: string; display: string; raw: string }> = {
    businessName: {
      label: 'Registered Business Name',
      display: businessName || 'Not set (update in Settings)',
      raw: businessName || '',
    },
    tin: {
      label: basePortal.usesStateSelector && stateEntry ? stateEntry.taxIdName : 'Tax Identification Number (TIN)',
      display: tin || 'Not set (save in Settings → Basics)',
      raw: tin || '',
    },
    revenue: {
      label: 'Total Revenue / Turnover',
      display: formatCurrency(totalIncome),
      raw: String(Math.round(totalIncome)),
    },
    expenses: {
      label: 'Total Recorded Expenses',
      display: formatCurrency(totalExpenses),
      raw: String(Math.round(totalExpenses)),
    },
    profit: {
      label: 'Net / Assessable Profit',
      display: formatCurrency(netProfit),
      raw: String(Math.round(netProfit)),
    },
    cit: {
      label: 'Estimated CIT (NTA 2025)',
      display: formatCurrency(estimatedCIT),
      raw: String(Math.round(estimatedCIT)),
    },
    unpaid: {
      label: 'Outstanding Unpaid Tax',
      display: formatCurrency(outstandingLiability),
      raw: String(Math.round(outstandingLiability)),
    },
  };

  const cardBg = isDark ? '#141418' : '#ffffff';
  const cardBorder = isDark ? '1px solid #27272a' : '1px solid #e5e7eb';
  const subtleBg = isDark ? '#1c1c22' : '#f8fafc';
  const textPrimary = isDark ? '#ffffff' : '#0f172a';
  const textSecondary = isDark ? '#a1a1aa' : '#64748b';

  function copyValue(key: string, value: string) {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  function handleOpenPortalAndStart(url: string) {
    setGuideActive(true);
    setCurrentStepIdx(0);
    openTaxPortalSideBySide(url);
  }

  const totalSteps = portal.steps.length;
  const activeStep = portal.steps[Math.min(currentStepIdx, totalSteps - 1)] || portal.steps[0];
  const isLastStep = currentStepIdx >= totalSteps - 1;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Portal Selector Pills */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
          {STATIC_PORTALS.map((p) => {
            const active = p.id === basePortal.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedId(p.id);
                  setCurrentStepIdx(0);
                }}
                style={{
                  padding: '8px 14px',
                  borderRadius: 999,
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: active ? 'linear-gradient(135deg, var(--accent-primary), #7c3aed)' : cardBg,
                  color: active ? '#ffffff' : textPrimary,
                  border: active ? '1px solid transparent' : cardBorder,
                  transition: 'all 0.15s',
                }}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenStateGuides}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '8px 14px',
            borderRadius: 10,
            background: cardBg,
            border: cardBorder,
            color: textPrimary,
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <MapPin size={14} color="#a78bfa" /> Full 37-State Guides
        </button>
      </div>

      {/* State Dropdown when State IRS (PIT & PAYE) is selected */}
      {basePortal.usesStateSelector && (
        <div
          style={{
            padding: '13px 16px',
            borderRadius: 12,
            background: cardBg,
            border: cardBorder,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <MapPin size={16} color="#a78bfa" />
            <span style={{ fontSize: 13, fontWeight: 700, color: textPrimary }}>
              Select State IRS Portal (36 States + FCT):
            </span>
          </div>
          <select
            value={selectedState}
            onChange={(e) => {
              setSelectedState(e.target.value);
              setCurrentStepIdx(0);
            }}
            style={{
              height: 38,
              padding: '0 12px',
              borderRadius: 9,
              background: subtleBg,
              border: cardBorder,
              color: textPrimary,
              fontSize: 13,
              fontWeight: 600,
              minWidth: 230,
              cursor: 'pointer',
            }}
          >
            {ALL_STATE_TAX_DIRECTORY.map((s) => (
              <option key={s.stateName} value={s.stateName}>
                {s.stateName} — {s.authorityCode} ({s.portalName})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Saved Guided Setup Quick Copy-Paste Bar */}
      {savedCopyFields.length > 0 && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 12,
            background: cardBg,
            border: cardBorder,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: textPrimary }}>
            Saved From Your Tax Setup (1-Click Copy &amp; Paste into the Portal)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 8 }}>
            {savedCopyFields.map((item) => {
              const isCopied = copiedKey === `saved_${item.key}`;
              return (
                <div
                  key={item.key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 9,
                    background: subtleBg,
                    border: cardBorder,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 10, fontWeight: 600, color: textSecondary, textTransform: 'uppercase' }}>
                      {item.label}
                    </div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.display}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyValue(`saved_${item.key}`, item.raw)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '5px 9px',
                      borderRadius: 7,
                      border: 'none',
                      background: isCopied ? '#10b981' : 'var(--accent-primary)',
                      color: '#ffffff',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    {isCopied ? <Check size={12} /> : <Copy size={12} />}
                    {isCopied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Guided Filing Card */}
      <div
        style={{
          background: cardBg,
          border: cardBorder,
          borderRadius: 18,
          overflow: 'hidden',
          boxShadow: isDark ? '0 10px 30px rgba(0,0,0,0.35)' : '0 4px 18px rgba(15,23,42,0.06)',
        }}
      >
        {/* Portal Top Bar */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: cardBorder,
            background: isDark
              ? 'linear-gradient(135deg, rgba(124, 58, 237, 0.14), rgba(17, 17, 20, 0.5))'
              : 'linear-gradient(135deg, #f5f3ff, #ffffff)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Landmark size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: textPrimary }}>
                {portal.label}
              </h3>
              <div style={{ fontSize: 12, color: textSecondary, marginTop: 2 }}>
                {portal.authority} · <span style={{ color: textPrimary, fontWeight: 600 }}>{portal.url}</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                style={{
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: subtleBg,
                  color: textPrimary,
                  border: cardBorder,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <ArrowLeft size={14} /> Back
              </button>
            )}
            <button
              type="button"
              onClick={() => handleOpenPortalAndStart(portal.url)}
              style={{
                padding: '10px 18px',
                borderRadius: 10,
                background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
                color: '#ffffff',
                border: 'none',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                boxShadow: '0 4px 14px rgba(102, 45, 145, 0.3)',
              }}
            >
              <PanelRightOpen size={15} />
              {guideActive ? 'Re-open Portal ↗' : 'Start Filing Now ↗'}
            </button>

            {portal.secondaryLinks?.map((sec) => (
              <button
                key={sec.url}
                type="button"
                onClick={() => handleOpenPortalAndStart(sec.url)}
                style={{
                  padding: '10px 13px',
                  borderRadius: 10,
                  background: cardBg,
                  border: cardBorder,
                  color: textPrimary,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                {sec.label} <ExternalLink size={12} />
              </button>
            ))}
          </div>
        </div>

        {/* Step-by-Step Guided Mode (1 Step at a Time + Exact Copy Fields for That Step) */}
        <div style={{ padding: '24px' }}>
          {!guideActive ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ fontSize: 13.5, color: textSecondary, lineHeight: 1.6 }}>
                <div><strong style={{ color: textPrimary }}>Covers:</strong> {portal.taxTypes}</div>
                <div><strong style={{ color: textPrimary }}>Deadlines:</strong> {portal.deadline}</div>
              </div>
              <div
                style={{
                  padding: '18px 20px',
                  borderRadius: 14,
                  background: subtleBg,
                  border: cardBorder,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 14,
                }}
              >
                <div>
                  <div style={{ fontSize: 14.5, fontWeight: 700, color: textPrimary }}>
                    Ready to file on {portal.label}?
                  </div>
                  <div style={{ fontSize: 12.5, color: textSecondary, marginTop: 3 }}>
                    Click below to open the official portal and get guided <strong style={{ color: textPrimary }}>1 step at a time</strong> with 1-tap copy boxes for each field you need to type.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenPortalAndStart(portal.url)}
                  style={{
                    padding: '11px 20px',
                    borderRadius: 10,
                    background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
                    color: '#ffffff',
                    border: 'none',
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  Start Filing (Step 1) <ArrowRight size={15} />
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* Step Progress Bar */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--accent-light)' }}>
                    Step {currentStepIdx + 1} of {totalSteps}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentStepIdx(0)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      fontSize: 11.5,
                      fontWeight: 600,
                      color: textSecondary,
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    <RotateCcw size={12} /> Restart
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${totalSteps}, 1fr)`, gap: 6 }}>
                  {portal.steps.map((s, idx) => (
                    <button
                      key={s.title}
                      type="button"
                      onClick={() => setCurrentStepIdx(idx)}
                      title={`Step ${idx + 1}: ${s.title}`}
                      style={{
                        height: 6,
                        borderRadius: 999,
                        border: 'none',
                        cursor: 'pointer',
                        background:
                          idx <= currentStepIdx
                            ? 'linear-gradient(90deg, var(--accent-primary), #7c3aed)'
                            : (isDark ? '#27272a' : '#e2e8f0'),
                        transition: 'all 0.2s',
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Active Step Instruction Box */}
              <div
                style={{
                  padding: '20px 22px',
                  borderRadius: 14,
                  background: subtleBg,
                  border: '1px solid var(--accent-border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <span
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 999,
                      background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
                      color: '#ffffff',
                      fontSize: 13,
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {currentStepIdx + 1}
                  </span>
                  <h4 style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color: textPrimary }}>
                    {activeStep.title}
                  </h4>
                </div>
                <p style={{ margin: 0, fontSize: 14, color: textPrimary, lineHeight: 1.65 }}>
                  {activeStep.instruction}
                </p>
                {activeStep.tip && (
                  <p style={{ margin: '8px 0 0', fontSize: 12, color: textSecondary }}>
                    Tip: {activeStep.tip}
                  </p>
                )}
              </div>

              {/* Copy Section for THIS Step Only */}
              {activeStep.fields.length > 0 && (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      fontSize: 11.5,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      color: textSecondary,
                      marginBottom: 10,
                    }}
                  >
                    <ShieldCheck size={14} color="#a78bfa" />
                    Information to Copy &amp; Paste for Step {currentStepIdx + 1}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
                    {activeStep.fields.map((fk) => {
                      const f = fieldCatalog[fk];
                      const isCopied = copiedKey === `${currentStepIdx}-${fk}`;
                      return (
                        <div
                          key={fk}
                          style={{
                            padding: '13px 15px',
                            borderRadius: 12,
                            background: subtleBg,
                            border: isCopied ? '1px solid rgba(34, 197, 94, 0.45)' : cardBorder,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 10,
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 11.5, color: textSecondary, fontWeight: 600 }}>{f.label}</div>
                            <div
                              style={{
                                fontSize: 15.5,
                                fontWeight: 800,
                                color: textPrimary,
                                marginTop: 2,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {f.display}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!f.raw}
                            onClick={() => copyValue(`${currentStepIdx}-${fk}`, f.raw)}
                            style={{
                              padding: '8px 14px',
                              borderRadius: 9,
                              background: isCopied ? '#16a34a' : 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
                              border: 'none',
                              color: '#ffffff',
                              fontSize: 12,
                              fontWeight: 700,
                              cursor: f.raw ? 'pointer' : 'not-allowed',
                              opacity: f.raw ? 1 : 0.45,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              flexShrink: 0,
                            }}
                          >
                            {isCopied ? (
                              <>
                                <Check size={13} /> Copied
                              </>
                            ) : (
                              <>
                                <Copy size={13} /> Copy
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Step Navigation Controls */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                  paddingTop: 14,
                  borderTop: cardBorder,
                }}
              >
                <button
                  type="button"
                  disabled={currentStepIdx === 0}
                  onClick={() => setCurrentStepIdx((i) => Math.max(0, i - 1))}
                  style={{
                    padding: '9px 16px',
                    borderRadius: 10,
                    background: cardBg,
                    border: cardBorder,
                    color: textPrimary,
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: currentStepIdx === 0 ? 'not-allowed' : 'pointer',
                    opacity: currentStepIdx === 0 ? 0.45 : 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <ArrowLeft size={14} /> Previous Step
                </button>

                {isLastStep ? (
                  <button
                    type="button"
                    onClick={() => {
                      setGuideActive(false);
                      setCurrentStepIdx(0);
                    }}
                    style={{
                      padding: '10px 20px',
                      borderRadius: 10,
                      background: '#16a34a',
                      color: '#ffffff',
                      border: 'none',
                      fontSize: 13.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                    }}
                  >
                    <CheckCircle2 size={15} /> Done Filing
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCurrentStepIdx((i) => Math.min(totalSteps - 1, i + 1))}
                    style={{
                      padding: '10px 20px',
                      borderRadius: 10,
                      background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
                      color: '#ffffff',
                      border: 'none',
                      fontSize: 13.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                    }}
                  >
                    Next Step ({currentStepIdx + 2}/{totalSteps}) <ArrowRight size={15} />
                  </button>
                )}
              </div>
            </div>
          )}

          {onBack && (
            <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-start' }}>
              <button
                type="button"
                onClick={onBack}
                style={{
                  padding: '9px 16px',
                  borderRadius: 10,
                  background: subtleBg,
                  color: textPrimary,
                  border: cardBorder,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <ArrowLeft size={14} /> Back to Tax Page
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
