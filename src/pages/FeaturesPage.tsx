import { Link } from 'react-router-dom';
import { Check, Minus, ArrowRight } from 'lucide-react';

interface FeatureRow {
  label: string;
  basic: string | boolean;
  business: string | boolean;
  enterprise: string | boolean;
}

interface FeatureSection {
  title: string;
  rows: FeatureRow[];
}

const FEATURE_SECTIONS: FeatureSection[] = [
  {
    title: 'Seats, access & collaboration',
    rows: [
      { label: 'User seats included', basic: '1 owner', business: 'Owner + staff seats', enterprise: 'Unlimited seats' },
      { label: 'Role-based staff permissions & financial privacy controls', basic: false, business: true, enterprise: true },
      { label: 'Staff visibility thresholds (hide sensitive totals from staff)', basic: false, business: true, enterprise: true },
      { label: 'Guided staff invite onboarding & activity audit logs', basic: false, business: true, enterprise: true },
      { label: 'Dedicated onboarding & account support', basic: 'Standard', business: 'Priority', enterprise: 'Dedicated advisor' },
    ],
  },
  {
    title: 'AI bookkeeping, voice & banking',
    rows: [
      { label: 'Income & expense recording (Money In / Money Out + Quick Add)', basic: true, business: true, enterprise: true },
      { label: 'Voice dictation & plain-English text transaction logging (ROVA AI)', basic: true, business: true, enterprise: true },
      { label: 'Silent AI auto-categorisation & movable floating AI assistant', basic: true, business: true, enterprise: true },
      { label: 'Receipt & document photo/PDF OCR expense logging', basic: true, business: true, enterprise: true },
      { label: 'Special transaction classifications (Assets, Loans, Drawings, Capital, Transfers)', basic: true, business: true, enterprise: true },
      { label: 'One-click transaction verification checkmarks & large-transaction undo/guard', basic: true, business: true, enterprise: true },
      { label: 'Gmail bank-alert auto-sync (PalmPay, OPay, Moniepoint & Nigerian banks)', basic: true, business: true, enterprise: true },
      { label: 'Mono open-banking connection & protected synced bank balances', basic: true, business: true, enterprise: true },
      { label: 'AI Bank Statement Engine (PDF & CSV + password-protected PDFs)', basic: false, business: true, enterprise: true },
      { label: 'Smart counterparty grouping & internal transfer / loan detection', basic: false, business: true, enterprise: true },
      { label: 'WhatsApp AI bookkeeper, voice notes & receipt scanning', basic: false, business: true, enterprise: true },
    ],
  },
  {
    title: 'Inventory & stock control',
    rows: [
      { label: 'Product & SKU catalog with cost price, selling price & automatic COGS', basic: true, business: true, enterprise: true },
      { label: 'Multi-item Sales Picker linked directly to stock quantities', basic: true, business: true, enterprise: true },
      { label: 'Anti-theft Monthly Stock Audit reconciliation (Opening + Stock-In − Sales vs. Closing)', basic: true, business: true, enterprise: true },
      { label: 'Stock-in expense posting, low-stock alerts & real-time valuation', basic: true, business: true, enterprise: true },
    ],
  },
  {
    title: 'Invoicing, customers & payables',
    rows: [
      { label: 'Branded PDF invoices & official payment receipts (WhatsApp / Email / SMS)', basic: true, business: true, enterprise: true },
      { label: 'Sequential invoice numbering, discounts, VAT & partial payment tracking', basic: true, business: true, enterprise: true },
      { label: 'Auto-deduct incoming customer payments directly from open invoices', basic: true, business: true, enterprise: true },
      { label: 'Paystack online payment links with direct bank settlement', basic: true, business: true, enterprise: true },
      { label: 'Customer CRM directory, purchase history, follow-up reminders & Statements of Account', basic: true, business: true, enterprise: true },
      { label: 'Credit Notes for customer refunds, returns & invoice adjustments', basic: true, business: true, enterprise: true },
      { label: 'Vendor bills, partial bill payments, recurring schedules & overdue reminders', basic: true, business: true, enterprise: true },
      { label: 'SME Budgeting (Actual vs. Budget variance tracking & spending alerts)', basic: true, business: true, enterprise: true },
    ],
  },
  {
    title: 'Accounting & financial statements',
    rows: [
      { label: 'Automated double-entry Journal, General Ledger & Trial Balance', basic: true, business: true, enterprise: true },
      { label: 'Live Profit & Loss, Balance Sheet, Cash Flow, Equity & Financial Notes', basic: true, business: true, enterprise: true },
      { label: 'Complete IFRS/GAAP Chart of Accounts & Opening Balances migration (Auto-Balance)', basic: true, business: true, enterprise: true },
      { label: 'Fixed Asset Register, capitalisation policy & automatic monthly depreciation', basic: true, business: true, enterprise: true },
      { label: 'Accounting period lock & full Excel (.xlsx) / CSV financial workbook exports', basic: true, business: true, enterprise: true },
    ],
  },
  {
    title: 'Payroll & Nigerian tax compliance',
    rows: [
      { label: 'Employee profiles, automated monthly payroll runs & downloadable payslips', basic: false, business: true, enterprise: true },
      { label: 'Automatic Nigerian PAYE & statutory payroll deductions', basic: false, business: true, enterprise: true },
      { label: 'Nigeria Tax Act 2025 tools (VAT, WHT, CIT, CGT & PIT) + Tax Savings Finder', basic: true, business: true, enterprise: true },
      { label: 'Personal Income Tax (PIT) Mode & isolated PIT Statement Ledger', basic: 'With Tax Filing', business: true, enterprise: true },
      { label: 'Managed FIRS / NRS & State IRS Tax Filing service', basic: 'Optional add-on', business: 'Optional add-on', enterprise: 'Dedicated advisor' },
    ],
  },
  {
    title: 'Mobile app, productivity & rewards',
    rows: [
      { label: 'Installable Mobile PWA (Android & iOS) with offline shell caching', basic: true, business: true, enterprise: true },
      { label: 'Scheduled lock-screen Web Push daily transaction reminders', basic: true, business: true, enterprise: true },
      { label: 'Interactive step-by-step contextual feature walkthroughs & replay hub', basic: true, business: true, enterprise: true },
      { label: 'Global quick search across transactions, invoices, customers & reports', basic: true, business: true, enterprise: true },
      { label: 'Dark & Light mode + Partner & Referral Rewards dashboard', basic: true, business: true, enterprise: true },
    ],
  },
];

function renderCellValue(val: string | boolean, highlight = false) {
  if (val === true) {
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 22,
          height: 22,
          borderRadius: '50%',
          background: highlight ? '#ede9fe' : '#f3f4f6',
          color: highlight ? '#6d28d9' : '#111827',
        }}
        aria-label="Included"
      >
        <Check size={13} strokeWidth={2.6} />
      </span>
    );
  }
  if (val === false) {
    return (
      <span style={{ color: '#cbd5e1', display: 'inline-flex', alignItems: 'center' }} aria-label="Not included">
        <Minus size={15} />
      </span>
    );
  }
  return <span style={{ fontSize: 13, fontWeight: 500, color: '#374151' }}>{val}</span>;
}

export default function FeaturesPage() {
  return (
    <div className="fp-root">
      <style>{`
        .fp-root {
          min-height: 100vh;
          background: #f8fafc;
          color: #111827;
          font-family: 'Inter', 'Geist', sans-serif;
          overflow-x: hidden;
        }
        .fp-nav {
          height: 68px;
          background: #ffffff;
          border-bottom: 1px solid #eef0f4;
          position: sticky;
          top: 0;
          z-index: 100;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .fp-nav-inner {
          width: 100%;
          max-width: 1180px;
          padding: 0 24px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        .fp-nav-links {
          display: flex;
          align-items: center;
          gap: 24px;
        }
        .fp-nav-link {
          font-size: 14px;
          font-weight: 500;
          color: #4b5563;
          text-decoration: none;
          transition: color 0.15s;
        }
        .fp-nav-link:hover, .fp-nav-link.active {
          color: #111827;
          font-weight: 600;
        }
        .fp-hero-band {
          background: linear-gradient(135deg, #060b16 0%, #0d162c 55%, #16183c 100%);
          padding: 52px 20px 180px;
        }
        .fp-sheet-wrap {
          max-width: 1160px;
          margin: -145px auto 0;
          padding: 0 20px 80px;
          position: relative;
          z-index: 2;
        }
        .fp-sheet {
          background: #ffffff;
          border-radius: 16px;
          border: 1px solid #e5e7eb;
          box-shadow: 0 20px 50px rgba(15, 23, 42, 0.08);
          overflow: hidden;
        }
        .fp-scroll-x {
          width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }
        .fp-grid-head {
          display: grid;
          grid-template-columns: 1.35fr 1fr 1fr 1fr;
          min-width: 780px;
          border-bottom: 1px solid #eef0f4;
        }
        .fp-col-intro {
          padding: 36px 28px;
          border-right: 1px solid #f1f3f7;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 20px;
        }
        .fp-serif {
          font-family: 'Geist', 'Inter', sans-serif;
          font-weight: 700;
          letter-spacing: -0.03em;
        }
        .fp-col-tier {
          padding: 36px 24px;
          border-right: 1px solid #f1f3f7;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
        }
        .fp-col-tier:last-child {
          border-right: none;
        }
        .fp-pill {
          display: inline-block;
          padding: 4px 14px;
          border-radius: 999px;
          font-size: 12.5px;
          font-weight: 600;
          margin-bottom: 16px;
        }
        .fp-pill-purple {
          background: #ede9fe;
          color: #6d28d9;
        }
        .fp-pill-neutral {
          background: #f3f4f6;
          color: #374151;
        }
        .fp-tier-title {
          font-family: 'Space Grotesk', 'Geist', 'Inter', sans-serif;
          font-size: 24px;
          line-height: 1.15;
          font-weight: 700;
          letter-spacing: -0.025em;
          color: #111827;
          margin: 0 0 10px;
        }
        .fp-caption {
          font-size: 13px;
          line-height: 1.55;
          color: #6b7280;
          min-height: 46px;
          margin-bottom: 20px;
          max-width: 210px;
        }
        .fp-btn-primary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          max-width: 210px;
          height: 44px;
          border-radius: 8px;
          background: #6d28d9;
          color: #ffffff;
          font-size: 14px;
          font-weight: 600;
          text-decoration: none;
          border: none;
          cursor: pointer;
          transition: background 0.15s;
        }
        .fp-btn-primary:hover {
          background: #5b21b6;
        }
        .fp-btn-outline {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          max-width: 210px;
          height: 44px;
          border-radius: 8px;
          background: #ffffff;
          color: #111827;
          font-size: 14px;
          font-weight: 600;
          text-decoration: none;
          border: 1px solid #d1d5db;
          cursor: pointer;
          transition: background 0.15s, border-color 0.15s;
        }
        .fp-btn-outline:hover {
          background: #f9fafb;
          border-color: #9ca3af;
        }
        .fp-section-row {
          padding: 16px 28px;
          background: #fafafa;
          border-bottom: 1px solid #eef0f4;
          font-family: 'Geist', 'Inter', sans-serif;
          font-size: 14px;
          font-weight: 600;
          letter-spacing: -0.01em;
          color: #111827;
          min-width: 780px;
        }
        .fp-feature-row {
          display: grid;
          grid-template-columns: 1.35fr 1fr 1fr 1fr;
          min-width: 780px;
          border-bottom: 1px solid #f1f3f7;
          align-items: center;
        }
        .fp-feature-row:last-child {
          border-bottom: none;
        }
        .fp-feature-label {
          padding: 15px 28px;
          font-family: 'Inter', 'Geist', sans-serif;
          font-size: 13.5px;
          font-weight: 400;
          color: #374151;
          border-right: 1px solid #f1f3f7;
        }
        .fp-feature-cell {
          padding: 15px 16px;
          text-align: center;
          border-right: 1px solid #f1f3f7;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .fp-feature-cell:last-child {
          border-right: none;
        }
        .fp-addon-banner {
          margin-top: 32px;
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 14px;
          padding: 28px 32px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 24px;
          flex-wrap: wrap;
        }
        @media (max-width: 768px) {
          .fp-nav-links { gap: 14px; }
          .fp-hide-mobile { display: none; }
          .fp-hero-band { padding: 36px 16px 150px; }
          .fp-sheet-wrap { margin-top: -125px; padding: 0 12px 60px; }
        }
      `}</style>

      {/* Top White Navigation Bar */}
      <nav className="fp-nav">
        <div className="fp-nav-inner">
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
            <img src="/rova.png" alt="RovaFlow" style={{ height: 34, width: 'auto' }} />
            <span style={{ fontSize: 18, fontWeight: 800, color: '#111827', letterSpacing: '-0.03em' }}>rovaflow</span>
          </Link>
          <div className="fp-nav-links">
            <Link to="/features" className="fp-nav-link active">Features</Link>
            <Link to="/solutions" className="fp-nav-link tp-hide-mobile fp-hide-mobile">Solutions</Link>
            <Link to="/pricing" className="fp-nav-link fp-hide-mobile">Pricing</Link>
            <Link to="/blog" className="fp-nav-link fp-hide-mobile">Blog</Link>
            <Link to="/login" className="fp-nav-link">Sign in</Link>
            <Link
              to="/signup"
              style={{
                padding: '8px 16px',
                borderRadius: 8,
                background: '#111827',
                color: '#ffffff',
                fontSize: 13.5,
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              Get started
            </Link>
          </div>
        </div>
      </nav>

      {/* Dark Navy Gradient Top Band */}
      <div className="fp-hero-band" />

      {/* Elevated White Feature Sheet (No Prices) */}
      <div className="fp-sheet-wrap">
        <div className="fp-sheet">
          <div className="fp-scroll-x">
            {/* Header Row: Platform Features + 3 Capability Tiers (No Prices) */}
            <div className="fp-grid-head">
              {/* Left Intro Column */}
              <div className="fp-col-intro">
                <div>
                  <h1 className="fp-serif" style={{ fontSize: 32, margin: '0 0 12px', color: '#111827', lineHeight: 1.15 }}>
                    Platform features
                  </h1>
                  <p style={{ fontSize: 14, lineHeight: 1.6, color: '#6b7280', margin: 0 }}>
                    Every tool Nigerian founders, SMEs, and accountants need—from AI bank statements and invoicing to payroll, inventory, and 2026 tax readiness.
                  </p>
                </div>

                <div>
                  <Link
                    to="/pricing"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 13.5,
                      fontWeight: 600,
                      color: '#6d28d9',
                      textDecoration: 'none',
                    }}
                  >
                    Compare plan pricing <ArrowRight size={14} />
                  </Link>
                </div>
              </div>

              {/* Column 2: Basic */}
              <div className="fp-col-tier">
                <span className="fp-pill fp-pill-neutral">Basic</span>
                <h2 className="fp-tier-title">Entrepreneurs</h2>
                <div className="fp-caption">
                  Daily bookkeeping, voice &amp; text AI, inventory, invoicing, bank sync, financial statements &amp; tax tools.
                </div>
                <Link to="/signup" className="fp-btn-outline">
                  Get started
                </Link>
              </div>

              {/* Column 3: Business (Featured) */}
              <div className="fp-col-tier">
                <span className="fp-pill fp-pill-purple">Business · Most Popular</span>
                <h2 className="fp-tier-title">Growing Teams</h2>
                <div className="fp-caption">
                  Adds AI Bank Statement processing, WhatsApp AI, payroll, PAYE payslips &amp; multi-staff roles.
                </div>
                <Link to="/signup" className="fp-btn-primary">
                  Get started
                </Link>
              </div>

              {/* Column 4: Enterprise */}
              <div className="fp-col-tier">
                <span className="fp-pill fp-pill-neutral">Enterprise</span>
                <h2 className="fp-tier-title">Multi-Branch SMEs</h2>
                <div className="fp-caption">
                  Unlimited seats, custom onboarding, dedicated advisor &amp; multi-entity support.
                </div>
                <a href="mailto:support@rovabusiness.com?subject=RovaFlow%20Enterprise%20Inquiry" className="fp-btn-outline">
                  Talk to sales
                </a>
              </div>
            </div>

            {/* Grouped Feature Matrix Sections */}
            {FEATURE_SECTIONS.map((section) => (
              <div key={section.title}>
                <div className="fp-section-row">{section.title}</div>
                {section.rows.map((row) => (
                  <div key={row.label} className="fp-feature-row">
                    <div className="fp-feature-label">{row.label}</div>
                    <div className="fp-feature-cell">{renderCellValue(row.basic, false)}</div>
                    <div className="fp-feature-cell">{renderCellValue(row.business, true)}</div>
                    <div className="fp-feature-cell">{renderCellValue(row.enterprise, false)}</div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Optional Managed Tax Filing Highlight (No Price) */}
        <div className="fp-addon-banner">
          <div style={{ maxWidth: 640 }}>
            <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#6d28d9', marginBottom: 6 }}>
              Optional Add-On · Available on Any Plan
            </div>
            <h2 className="fp-serif" style={{ fontSize: 24, margin: '0 0 8px', color: '#111827' }}>
              Managed Nigerian Tax Filing &amp; PIT Statement Hub
            </h2>
            <p style={{ fontSize: 14, color: '#6b7280', margin: 0, lineHeight: 1.6 }}>
              Prepare and submit FIRS / NRS &amp; State IRS returns directly from your live RovaFlow ledger—including Personal Income Tax Mode with an isolated PIT Statement Ledger.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link
              to="/pricing"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '12px 20px',
                borderRadius: 8,
                background: '#ffffff',
                border: '1px solid #d1d5db',
                color: '#111827',
                fontSize: 14,
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              See Pricing
            </Link>
            <Link
              to="/signup"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '12px 22px',
                borderRadius: 8,
                background: '#111827',
                color: '#ffffff',
                fontSize: 14,
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              Start with RovaFlow <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
