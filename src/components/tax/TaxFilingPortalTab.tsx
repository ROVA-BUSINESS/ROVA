import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Landmark,
  MapPin,
  PanelRightOpen,
  ShieldCheck,
} from 'lucide-react';
import { formatCurrency } from '../../lib/format';
import { ALL_STATE_TAX_DIRECTORY } from '../../config/stateTaxDirectory';

interface TaxPortalOption {
  id: string;
  label: string;
  authority: string;
  url: string;
  secondaryLinks?: Array<{ label: string; url: string }>;
  taxTypes: string;
  deadline: string;
  steps: string[];
  usesStateSelector?: boolean;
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
      'Click "Launch Portal Side-by-Side" to open TaxPro-Max beside your RovaFlow figures.',
      'Sign in with your Corporate TIN and navigate to Taxes Due → Company Income Tax (CIT).',
      'Copy your Turnover, Recorded Expenses, and Net/Assessable Profit from the left panel into the return.',
      'Upload your RovaFlow Financial Statements (from Reports Hub), submit, and save the Assessment/RRR.',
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
      'Click "Launch Portal Side-by-Side" to open TaxPro-Max right next to RovaFlow.',
      'Choose "Taxes Due → VAT" or "Withholding Tax Schedule" for the current filing month.',
      'Enter your sales/output VAT and allowable input VAT (or upload your RovaFlow WHT CSV schedule).',
      'Generate your Remita RRR, pay via bank/transfer, and mark the record Paid in RovaFlow.',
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
      'Select your State of Residence / Operation from the dropdown above.',
      'Click "Launch Portal Side-by-Side" to open your official State IRS portal beside RovaFlow.',
      'Log in with your State Payer ID or JTB TIN; upload your RovaFlow PAYE / Form H1 CSV or copy your PIT profit figures from the left.',
      'Generate the payment bill reference, complete remittance, and keep the receipt for 3-Year TCC.',
    ],
  },
  {
    id: 'cgt_stamp',
    label: 'Stamp Duty & CGT',
    authority: 'NRS e-Stamp Duty & Capital Gains',
    url: 'https://stampduty.gov.ng',
    secondaryLinks: [{ label: 'TaxPro-Max (CGT)', url: 'https://taxpromax.firs.gov.ng' }],
    taxTypes: 'Electronic Stamp Duty on Agreements/Instruments & Capital Gains Tax (CGT)',
    deadline: 'Stamp Duty: within 30–40 days of execution · CGT: upon chargeable asset disposal',
    steps: [
      'Click "Launch Portal Side-by-Side" to open stampduty.gov.ng (or TaxPro-Max for corporate CGT).',
      'Sign in or register using your TIN / NIN and select the dutiable instrument or capital disposal.',
      'Enter the transaction/disposal amount calculated in RovaFlow’s Stamp Duty or CGT Calculator.',
      'Pay via RRR and download your electronic Stamp Duty certificate / CGT receipt.',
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
      'Click "Launch Portal Side-by-Side" to open the official JTB TIN Verification portal.',
      'Choose Individual (search by BVN/NIN + Date of Birth) or Non-Individual (CAC RC/BN Number).',
      'Confirm your 10-digit JTB TIN and assigned Tax Office.',
      'Save your verified TIN in RovaFlow Settings → Basics so it auto-fills on every invoice and return.',
    ],
  },
  {
    id: 'cac_returns',
    label: 'CAC Annual Returns',
    authority: 'Corporate Affairs Commission',
    url: 'https://post.cac.gov.ng',
    secondaryLinks: [{ label: 'CAC Pre-Incorporation', url: 'https://pre.cac.gov.ng' }],
    taxTypes: 'Annual Returns for Business Names (BN), Companies (RC) & Trustees (IT)',
    deadline: 'Annually (keeps your CAC status "Active" and avoids late penalties)',
    steps: [
      'Click "Launch Portal Side-by-Side" to open the official CAC Company Registration Portal.',
      'Sign in and go to Post-Incorporation → Annual Returns for your entity.',
      'Copy your Turnover and Net Profit from the left panel (or attach RovaFlow Financial Statements).',
      'Complete payment, download your CAC filing receipt, and update RovaFlow’s Compliance Tracker.',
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
      'Export your monthly statutory schedules from RovaFlow Operations → Payroll.',
      'Click "Launch Portal Side-by-Side" for NSITF (or open FMBN NHF / ITF right next to RovaFlow).',
      'Upload or enter your monthly staff contribution schedule and generate your Remita RRR.',
      'Record the payment in RovaFlow to keep your payroll audit log and clearance certificates up to date.',
    ],
  },
];

interface TaxFilingPortalTabProps {
  isDark: boolean;
  businessName: string;
  tin: string;
  defaultState?: string;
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
  totalIncome,
  totalExpenses,
  netProfit,
  estimatedCIT,
  outstandingLiability,
  onOpenStateGuides,
  onGoToBilling,
}: TaxFilingPortalTabProps) {
  const [selectedId, setSelectedId] = useState<string>('cit_nrs');
  const [selectedState, setSelectedState] = useState<string>(() => {
    if (defaultState) {
      const match = ALL_STATE_TAX_DIRECTORY.find(
        (s) => s.stateName.toLowerCase() === defaultState.trim().toLowerCase()
      );
      if (match) return match.stateName;
    }
    return 'Lagos';
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const stateEntry = useMemo(
    () =>
      ALL_STATE_TAX_DIRECTORY.find((s) => s.stateName === selectedState) ||
      ALL_STATE_TAX_DIRECTORY.find((s) => s.stateName === 'Lagos') ||
      ALL_STATE_TAX_DIRECTORY[0],
    [selectedState]
  );

  const basePortal = STATIC_PORTALS.find((p) => p.id === selectedId) || STATIC_PORTALS[0];

  // Dynamically resolve State IRS portal details from ALL_STATE_TAX_DIRECTORY when state_irs is active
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

  function openSideBySide(url: string) {
    const availW = window.screen?.availWidth || 1366;
    const availH = window.screen?.availHeight || 768;
    const width = Math.max(620, Math.floor(availW * 0.52));
    const height = Math.max(680, availH - 40);
    const left = Math.max(0, availW - width);
    window.open(
      url,
      'rova_tax_portal_window',
      `popup=yes,width=${width},height=${height},left=${left},top=0,resizable=yes,scrollbars=yes`
    );
  }

  const copyFields = [
    {
      key: 'businessName',
      label: 'Registered Business Name',
      display: businessName || 'Not set (update in Settings)',
      raw: businessName || '',
    },
    {
      key: 'tin',
      label: basePortal.usesStateSelector && stateEntry ? `${stateEntry.taxIdName}` : 'Tax Identification Number (TIN)',
      display: tin || 'Not set (save in Settings → Basics)',
      raw: tin || '',
    },
    {
      key: 'revenue',
      label: 'Total Revenue / Turnover',
      display: formatCurrency(totalIncome),
      raw: String(Math.round(totalIncome)),
    },
    {
      key: 'expenses',
      label: 'Total Recorded Expenses',
      display: formatCurrency(totalExpenses),
      raw: String(Math.round(totalExpenses)),
    },
    {
      key: 'profit',
      label: 'Net / Assessable Profit',
      display: formatCurrency(netProfit),
      raw: String(Math.round(netProfit)),
    },
    {
      key: 'cit',
      label: 'Estimated CIT (NTA 2025)',
      display: formatCurrency(estimatedCIT),
      raw: String(Math.round(estimatedCIT)),
    },
    {
      key: 'unpaid',
      label: 'Outstanding Unpaid Tax',
      display: formatCurrency(outstandingLiability),
      raw: String(Math.round(outstandingLiability)),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Portal Selector Pills */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
          {STATIC_PORTALS.map((p) => {
            const active = p.id === basePortal.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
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
            onChange={(e) => setSelectedState(e.target.value)}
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

      {/* Split Workspace: Left Copy-Ready Sheet | Right Portal Launcher */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 18,
          alignItems: 'start',
        }}
      >
        {/* Left: Copy-Ready Figures */}
        <div
          style={{
            background: cardBg,
            border: cardBorder,
            borderRadius: 16,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '18px 20px',
              borderBottom: cardBorder,
              background: isDark ? 'rgba(124, 58, 237, 0.08)' : '#faf5ff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: textPrimary }}>
                Copy-Ready Filing Figures
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: 12, color: textSecondary }}>
                1-click copy raw figures cleanly into any .gov.ng tax form
              </p>
            </div>
            <ShieldCheck size={18} color="#a78bfa" />
          </div>

          <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {copyFields.map((field) => {
              const isCopied = copiedKey === field.key;
              return (
                <div
                  key={field.key}
                  style={{
                    padding: '11px 13px',
                    borderRadius: 10,
                    background: subtleBg,
                    border: cardBorder,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11.5, color: textSecondary, fontWeight: 600 }}>{field.label}</div>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
                        color: textPrimary,
                        marginTop: 2,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {field.display}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!field.raw}
                    onClick={() => copyValue(field.key, field.raw)}
                    style={{
                      padding: '6px 11px',
                      borderRadius: 8,
                      background: isCopied ? 'rgba(34, 197, 94, 0.16)' : cardBg,
                      border: isCopied ? '1px solid rgba(34, 197, 94, 0.4)' : cardBorder,
                      color: isCopied ? '#22c55e' : textPrimary,
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: field.raw ? 'pointer' : 'not-allowed',
                      opacity: field.raw ? 1 : 0.45,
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

        {/* Right: Portal Launcher & Checklist */}
        <div
          style={{
            background: cardBg,
            border: cardBorder,
            borderRadius: 16,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '20px 22px',
              borderBottom: cardBorder,
              background: isDark
                ? 'linear-gradient(135deg, rgba(124, 58, 237, 0.12), rgba(17, 17, 20, 0.5))'
                : 'linear-gradient(135deg, #f5f3ff, #ffffff)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Landmark size={19} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800, color: textPrimary }}>
                  {portal.label}
                </h3>
                <div style={{ fontSize: 12, color: textSecondary }}>{portal.authority}</div>
              </div>
            </div>

            <div style={{ fontSize: 12.5, color: textSecondary, marginBottom: 14, lineHeight: 1.5 }}>
              <div><strong style={{ color: textPrimary }}>Covers:</strong> {portal.taxTypes}</div>
              <div><strong style={{ color: textPrimary }}>Deadlines:</strong> {portal.deadline}</div>
              <div style={{ marginTop: 3, fontSize: 11.5 }}>
                <strong style={{ color: textPrimary }}>Official URL:</strong> {portal.url}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => openSideBySide(portal.url)}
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
                <PanelRightOpen size={15} /> Launch Portal Side-by-Side
              </button>

              <a
                href={portal.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: cardBg,
                  border: cardBorder,
                  color: textPrimary,
                  fontSize: 12.5,
                  fontWeight: 600,
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Globe size={14} /> New Tab <ExternalLink size={12} />
              </a>

              {portal.secondaryLinks?.map((sec) => (
                <button
                  key={sec.url}
                  type="button"
                  onClick={() => openSideBySide(sec.url)}
                  style={{
                    padding: '10px 14px',
                    borderRadius: 10,
                    background: cardBg,
                    border: cardBorder,
                    color: textPrimary,
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  {sec.label} <ExternalLink size={12} />
                </button>
              ))}
            </div>

            <div style={{ marginTop: 12, fontSize: 11.5, color: textSecondary }}>
              Note: Nigerian government portals block embedded iframes for security (X-Frame-Options). Side-by-Side mode docks the official portal right beside RovaFlow for 1-click copy &amp; paste.
            </div>
          </div>

          <div style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: textSecondary }}>
              Quick Filing Steps
            </div>
            {portal.steps.map((step, idx) => (
              <div key={step} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <span
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 999,
                    background: 'var(--accent-dim)',
                    color: 'var(--accent-light)',
                    fontSize: 11.5,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    marginTop: 1,
                  }}
                >
                  {idx + 1}
                </span>
                <span style={{ fontSize: 13, color: textPrimary, lineHeight: 1.5 }}>{step}</span>
              </div>
            ))}

            <div
              style={{
                marginTop: 8,
                padding: '13px 15px',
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
                Want our team to prepare &amp; file for you? <strong style={{ color: textPrimary }}>₦5,000 one-time per filing</strong>.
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
    </div>
  );
}
