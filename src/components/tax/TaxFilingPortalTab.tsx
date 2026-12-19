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
    authority: 'Nigeria Revenue Service (FIRS / NRS)',
    url: 'https://taxpromax.firs.gov.ng',
    secondaryLinks: [{ label: 'Open nrs.gov.ng', url: 'https://nrs.gov.ng' }],
    taxTypes: 'Company Income Tax (CIT — NTA 2025) & Harmonized Development Levy',
    deadline: 'Within 6 months after financial year-end (June 30 for Dec year-end)',
    steps: [
      {
        title: 'Sign in to TaxPro-Max',
        instruction: 'Log in to taxpromax.firs.gov.ng using your Corporate TIN and password, then click "Taxes Due" → "Company Income Tax (CIT)".',
        tip: 'Copy your TIN below so you do not mistype a digit.',
        fields: ['tin', 'businessName'],
      },
      {
        title: 'Enter Annual Turnover & Allowable Expenses',
        instruction: 'In the Income Statement / Profit & Loss section of the CIT return, paste your Total Revenue (Turnover) and Total Recorded Expenses.',
        tip: 'RovaFlow copies raw numbers without ₦ symbols so they paste cleanly into .gov.ng boxes.',
        fields: ['revenue', 'expenses'],
      },
      {
        title: 'Confirm Assessable Profit & Estimated CIT',
        instruction: 'Verify the computed Net / Assessable Profit and check whether your company qualifies for the 0% Small Company CIT exemption under NTA 2025.',
        fields: ['profit', 'cit'],
      },
      {
        title: 'Submit Return & Save Your RRR / Receipt',
        instruction: 'Click Submit on TaxPro-Max, download your Filing Acknowledgement & Remita RRR (if any tax is payable), then mark your return Filed in RovaFlow.',
        fields: ['unpaid'],
      },
    ],
  },
  {
    id: 'vat_wht_nrs',
    label: 'VAT & WHT (TaxPro-Max)',
    authority: 'Nigeria Revenue Service (FIRS / NRS)',
    url: 'https://taxpromax.firs.gov.ng',
    secondaryLinks: [{ label: 'Open nrs.gov.ng', url: 'https://nrs.gov.ng' }],
    taxTypes: 'Monthly Value Added Tax (7.5% VAT) & Corporate Withholding Tax (WHT)',
    deadline: 'On or before the 21st of every following month',
    steps: [
      {
        title: 'Log in & Select Monthly VAT or WHT',
        instruction: 'Sign in to TaxPro-Max with your Corporate TIN, open "Taxes Due", and choose "VAT" or "Withholding Tax" for the month you are filing.',
        fields: ['tin', 'businessName'],
      },
      {
        title: 'Enter Monthly Sales & Purchase Figures',
        instruction: 'Paste your sales/turnover figure for Output VAT (or upload the CSV schedule exported from RovaFlow’s Monthly VAT / WHT tool) and enter qualifying purchase expenses.',
        fields: ['revenue', 'expenses'],
      },
      {
        title: 'Review Net Payable & Generate RRR',
        instruction: 'Confirm the net VAT or WHT payable (or ₦0 for a Nil Return), submit the schedule, and generate your Remita RRR.',
        fields: ['unpaid'],
      },
      {
        title: 'Complete Payment & Update RovaFlow',
        instruction: 'Pay via bank transfer/branch using the RRR, download your receipt, and mark the record Paid in RovaFlow Tax Records.',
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
        title: 'Sign in to Your State IRS Portal',
        instruction: 'Log in using your State Payer ID (e.g. Lagos C-xxxxxxx / N-xxxxxxx) or JTB TIN, then select PAYE Remittance, Annual Form H1, or Direct Assessment (PIT).',
        fields: ['tin', 'businessName'],
      },
      {
        title: 'Enter Gross Income & Business Expenses',
        instruction: 'For PIT Self-Assessment, paste your Total Revenue and Allowable Business Expenses. For PAYE / Form H1, upload the CSV exported from RovaFlow.',
        fields: ['revenue', 'expenses'],
      },
      {
        title: 'Verify Taxable / Net Profit',
        instruction: 'Confirm your Net Profit figure and any statutory reliefs (pension, rent relief, NHF) before submitting the assessment.',
        fields: ['profit'],
      },
      {
        title: 'Generate Bill Reference & Save Receipt',
        instruction: 'Generate your State IRS payment reference, pay via bank/transfer, and save the receipt for your 3-Year Tax Clearance Certificate (TCC).',
        fields: ['unpaid'],
      },
    ],
  },
  {
    id: 'cgt_stamp',
    label: 'Stamp Duty & CGT',
    authority: 'NRS e-Stamp Duty & Capital Gains',
    url: 'https://stampduty.gov.ng',
    secondaryLinks: [{ label: 'TaxPro-Max (CGT)', url: 'https://taxpromax.firs.gov.ng' }],
    taxTypes: 'Electronic Stamp Duty on Agreements/Instruments & Capital Gains Tax (CGT)',
    deadline: 'Stamp Duty: within 30–40 days · CGT: upon chargeable asset disposal',
    steps: [
      {
        title: 'Log in to stampduty.gov.ng (or TaxPro-Max for CGT)',
        instruction: 'Sign in with your TIN / email and select the dutiable agreement/instrument (or Capital Gains Tax on TaxPro-Max).',
        fields: ['tin', 'businessName'],
      },
      {
        title: 'Enter Instrument or Disposal Value',
        instruction: 'Enter the agreement value or asset disposal proceeds computed in RovaFlow’s Stamp Duty / CGT Calculator.',
        fields: ['revenue', 'profit'],
      },
      {
        title: 'Pay via RRR & Download Certificate',
        instruction: 'Generate your Remita RRR, complete payment, and download your e-Stamp Duty Certificate or CGT receipt.',
        fields: ['unpaid'],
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
        title: 'Choose Individual or Non-Individual Lookup',
        instruction: 'On tinverification.jtb.gov.ng, select Individual (BVN/NIN + DOB) or Non-Individual (CAC RC/BN Number).',
        fields: ['businessName', 'tin'],
      },
      {
        title: 'Verify & Save Your TIN in RovaFlow',
        instruction: 'Copy your confirmed 10-digit JTB TIN and assigned Tax Office, then save it in RovaFlow Settings → Basics.',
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
        title: 'Log in to post.cac.gov.ng',
        instruction: 'Sign in to the CAC Post-Incorporation Portal, search your registered entity, and click "Annual Returns".',
        fields: ['businessName', 'tin'],
      },
      {
        title: 'Enter Annual Turnover & Total Expenses',
        instruction: 'In the Financial Summary section of your CAC Annual Return, paste your Annual Turnover and Total Expenses below.',
        fields: ['revenue', 'expenses'],
      },
      {
        title: 'Confirm Net Profit Position',
        instruction: 'Verify your Net Profit Position matches your RovaFlow Financial Statement, then proceed to review.',
        fields: ['profit'],
      },
      {
        title: 'Pay Remita Fee & Save Acknowledgement',
        instruction: 'Complete the statutory CAC Remita payment, download your Annual Return acknowledgement, and track it in RovaFlow.',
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
        title: 'Sign in to NSITF / FMBN NHF / ITF Portal',
        instruction: 'Log in using your Employer Registration Code and Business Name, and select Monthly/Annual Contribution Schedule.',
        fields: ['businessName', 'tin'],
      },
      {
        title: 'Upload Your RovaFlow Payroll Schedule',
        instruction: 'Upload the statutory schedule exported from RovaFlow Operations → Payroll and confirm total payroll amounts.',
        fields: ['expenses'],
      },
      {
        title: 'Pay via RRR & Save Clearance Receipt',
        instruction: 'Generate your Remita RRR, complete payment, and record the payment in RovaFlow for audit compliance.',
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
  onOpenStateGuides: () => void;
  onGoToBilling: () => void;
}

export default function TaxFilingPortalTab({
  isDark,
  businessName,
  tin,
  defaultState,
  initialPortalId,
  autoStartStep = false,
  totalIncome,
  totalExpenses,
  netProfit,
  estimatedCIT,
  outstandingLiability,
  onOpenStateGuides,
  onGoToBilling,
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
  const [guideActive, setGuideActive] = useState<boolean>(autoStartStep);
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
              {guideActive ? 'Re-open Portal ↗' : 'Open Portal & Start Step-by-Step'}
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
                  Open Portal &amp; Start Step 1 <ArrowRight size={15} />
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

          {/* Managed Tax Filing Shortcut */}
          <div
            style={{
              marginTop: 20,
              padding: '13px 16px',
              borderRadius: 12,
              background: subtleBg,
              border: cardBorder,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 12.5, color: textSecondary }}>
              Prefer us to handle it for you? <strong style={{ color: textPrimary }}>Managed Tax Filing is ₦5,000 one-time per filing</strong>.
            </div>
            <button
              type="button"
              onClick={onGoToBilling}
              style={{
                padding: '7px 14px',
                borderRadius: 8,
                background: isDark ? '#ffffff' : '#111827',
                color: isDark ? '#111827' : '#ffffff',
                border: 'none',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Request Managed Filing →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
