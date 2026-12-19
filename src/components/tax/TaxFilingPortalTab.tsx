import { useState } from 'react';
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

interface TaxPortalOption {
  id: string;
  label: string;
  authority: string;
  url: string;
  secondaryUrl?: { label: string; url: string };
  taxTypes: string;
  deadline: string;
  steps: string[];
}

const TAX_PORTALS: TaxPortalOption[] = [
  {
    id: 'nrs_taxpromax',
    label: 'NRS / TaxPro-Max',
    authority: 'Nigeria Revenue Service (FIRS / NRS)',
    url: 'https://taxpromax.firs.gov.ng',
    secondaryUrl: { label: 'Open nrs.gov.ng', url: 'https://nrs.gov.ng' },
    taxTypes: 'CIT, Monthly VAT, Corporate WHT & Development Levy',
    deadline: 'VAT/WHT: 21st monthly · CIT: 6 months after year-end',
    steps: [
      'Click "Launch Side-by-Side" to open TaxPro-Max right next to your RovaFlow numbers.',
      'Sign in with your Corporate TIN and password, then select "Taxes Due" or "File Returns".',
      'Copy your Turnover, Allowable Expenses, and Assessable Profit from the left panel and paste directly into the form.',
      'Submit the return, download the Assessment / RRR slip, and record the payment in RovaFlow Tax Records.',
    ],
  },
  {
    id: 'lirs_etax',
    label: 'Lagos LIRS e-Tax',
    authority: 'Lagos State Internal Revenue Service',
    url: 'https://etax.lirs.net',
    taxTypes: 'Monthly PAYE, Annual Form H1 & Personal Income Tax (PIT)',
    deadline: 'Monthly PAYE: 10th · Form H1: Jan 31 · PIT: Mar 31',
    steps: [
      'Click "Launch Side-by-Side" to open etax.lirs.net beside RovaFlow.',
      'Log in with your Corporate Payer ID (C-xxxxxxx) or Individual Payer ID (N-xxxxxxx).',
      'For PAYE / Form H1, upload the LIRS CSV exported from RovaFlow Payroll or paste your PIT income figures from the left.',
      'Generate your bill reference, complete payment, and log your receipt for 3-Year TCC readiness.',
    ],
  },
  {
    id: 'jtb_tin',
    label: 'JTB TIN Portal',
    authority: 'Joint Tax Board (Nigeria)',
    url: 'https://tinverification.jtb.gov.ng',
    taxTypes: 'TIN Verification, NIN/BVN Linking & New TIN Registration',
    deadline: 'Required before filing federal or state returns',
    steps: [
      'Click "Launch Side-by-Side" to open the official JTB TIN Verification portal.',
      'Choose Individual (BVN/NIN + Date of Birth) or Non-Individual (CAC RC/BN Number).',
      'Verify your 10-digit JTB TIN and assigned Tax Office.',
      'Save your verified TIN in RovaFlow Settings → Basics so it appears on every invoice and tax schedule.',
    ],
  },
  {
    id: 'cac_returns',
    label: 'CAC Annual Returns',
    authority: 'Corporate Affairs Commission',
    url: 'https://pre.cac.gov.ng',
    taxTypes: 'Annual Returns for Business Names (BN), Companies (RC) & Trustees (IT)',
    deadline: 'Annually (keep CAC status "Active")',
    steps: [
      'Click "Launch Side-by-Side" to open the official CAC Company Registration Portal.',
      'Sign in to your CAC dashboard and select "Post-Incorporation → Annual Returns".',
      'Use your RovaFlow Revenue, Net Profit, and Financial Statements from Reports Hub to complete the filing.',
      'Download your CAC Annual Return receipt and update your RovaFlow Compliance Tracker.',
    ],
  },
];

interface TaxFilingPortalTabProps {
  isDark: boolean;
  businessName: string;
  tin: string;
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
  totalIncome,
  totalExpenses,
  netProfit,
  estimatedCIT,
  outstandingLiability,
  onOpenStateGuides,
  onGoToBilling,
}: TaxFilingPortalTabProps) {
  const [selectedId, setSelectedId] = useState<string>('nrs_taxpromax');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const portal = TAX_PORTALS.find((p) => p.id === selectedId) || TAX_PORTALS[0];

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
      label: 'Tax Identification Number (TIN)',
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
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
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {TAX_PORTALS.map((p) => {
            const active = p.id === portal.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                style={{
                  padding: '9px 15px',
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
          <MapPin size={14} color="#a78bfa" /> All 37 State IRS Portals
        </button>
      </div>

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

              {portal.secondaryUrl && (
                <button
                  type="button"
                  onClick={() => openSideBySide(portal.secondaryUrl!.url)}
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
                  {portal.secondaryUrl.label} <ExternalLink size={12} />
                </button>
              )}
            </div>

            <div style={{ marginTop: 12, fontSize: 11.5, color: textSecondary }}>
              Note: Nigerian government portals block embedded iframes for security (`X-Frame-Options`). Side-by-Side mode opens the official portal right next to RovaFlow so you can copy &amp; paste seamlessly.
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
