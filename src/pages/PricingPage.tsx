import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Minus, ArrowRight } from 'lucide-react';

type BillingMode = 'monthly' | 'daily';

interface ComparisonRow {
  label: string;
  basic: string | boolean;
  business: string | boolean;
  enterprise: string | boolean;
}

interface ComparisonSection {
  title: string;
  rows: ComparisonRow[];
}

const COMPARISON_SECTIONS: ComparisonSection[] = [
  {
    title: 'Seats and usage',
    rows: [
      { label: 'User seats included', basic: '1 owner', business: 'Owner + staff seats', enterprise: 'Unlimited seats' },
      { label: 'Role-based staff permissions & privacy controls', basic: false, business: true, enterprise: true },
      { label: 'Billing flexibility', basic: '₦100/day or ₦3,000/mo', business: '₦500/day or ₦15,000/mo', enterprise: 'Custom annual / invoice' },
      { label: 'Staff activity audit logs', basic: false, business: true, enterprise: true },
    ],
  },
  {
    title: 'Core bookkeeping & banking',
    rows: [
      { label: 'Income & expense recording (In / Out)', basic: true, business: true, enterprise: true },
      { label: 'ROVA AI auto-categorisation & chat bookkeeping', basic: true, business: true, enterprise: true },
      { label: 'Bank & Gmail alert auto-sync', basic: true, business: true, enterprise: true },
      { label: 'CSV bank statement import', basic: true, business: true, enterprise: true },
      { label: 'Budgets & recurring schedules', basic: true, business: true, enterprise: true },
    ],
  },
  {
    title: 'Invoicing, sales & payables',
    rows: [
      { label: 'Branded invoices & customer receipts (PDF / WhatsApp)', basic: true, business: true, enterprise: true },
      { label: 'Paystack online payment links', basic: true, business: true, enterprise: true },
      { label: 'Customer directory, statements & credit notes', basic: true, business: true, enterprise: true },
      { label: 'Vendor bills & partial payment tracking', basic: true, business: true, enterprise: true },
    ],
  },
  {
    title: 'Accounting & financial statements',
    rows: [
      { label: 'Double-entry Journal, General Ledger & Trial Balance', basic: true, business: true, enterprise: true },
      { label: 'Profit & Loss, Balance Sheet & Cash Flow statements', basic: true, business: true, enterprise: true },
      { label: 'Chart of Accounts, Opening Balances & Fixed Assets', basic: true, business: true, enterprise: true },
      { label: 'Accounting period lock', basic: true, business: true, enterprise: true },
    ],
  },
  {
    title: 'Operations, payroll & tax',
    rows: [
      { label: 'Inventory & stock control (adjustments & COGS)', basic: true, business: true, enterprise: true },
      { label: 'Payroll runs, PAYE calculations & payslips', basic: false, business: true, enterprise: true },
      { label: 'Team onboarding & access management', basic: false, business: true, enterprise: true },
      { label: 'VAT, WHT, CIT & PIT tax compliance tools', basic: true, business: true, enterprise: true },
      { label: 'Managed FIRS / NRS Tax Filing service', basic: '₦5,000 add-on', business: '₦5,000 add-on', enterprise: 'Dedicated advisor' },
    ],
  },
];

const FAQ = [
  {
    q: 'What is the difference between Basic and Business?',
    a: 'ROVA Basic (₦100/day or ₦3,000/month) gives entrepreneurs full bookkeeping, inventory & stock control, bank/email sync, invoicing, receipts, expenses, accounting statements, and tax tools. ROVA Business (₦500/day or ₦15,000/month) adds Payroll & Payslips, Team Accounts with role-based permissions, and priority support.',
  },
  {
    q: 'Can I switch between daily and monthly billing?',
    a: 'Yes. Monthly plans are paid once for 30 days of full access with no automatic renewal. Daily plans renew automatically every day via Paystack until cancelled. You can switch or cancel anytime from Billing.',
  },
  {
    q: 'Are invited staff charged separately?',
    a: 'No. On the Business plan, invited staff members inherit the business owner subscription automatically and are never asked to pay.',
  },
  {
    q: 'How does the optional Tax Filing service work?',
    a: 'Tax Filing is a separate one-time add-on (₦5,000 per filing) that you can request anytime from your Billing page regardless of whether you are on Basic or Business.',
  },
  {
    q: 'Is payment secure?',
    a: 'Yes. All payments are processed securely by Paystack. RovaFlow never stores your card details.',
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

export default function PricingPage() {
  const [billingMode, setBillingMode] = useState<BillingMode>('monthly');

  return (
    <div className="tp-root">
      <style>{`
        .tp-root {
          min-height: 100vh;
          background: #f8fafc;
          color: #111827;
          font-family: 'Inter', 'Geist', sans-serif;
          overflow-x: hidden;
        }
        .tp-nav {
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
        .tp-nav-inner {
          width: 100%;
          max-width: 1180px;
          padding: 0 24px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        .tp-nav-links {
          display: flex;
          align-items: center;
          gap: 24px;
        }
        .tp-nav-link {
          font-size: 14px;
          font-weight: 500;
          color: #4b5563;
          text-decoration: none;
          transition: color 0.15s;
        }
        .tp-nav-link:hover, .tp-nav-link.active {
          color: #111827;
          font-weight: 600;
        }
        .tp-hero-band {
          background: linear-gradient(135deg, #060b16 0%, #0d162c 55%, #16183c 100%);
          padding: 52px 20px 180px;
        }
        .tp-sheet-wrap {
          max-width: 1160px;
          margin: -145px auto 0;
          padding: 0 20px 80px;
          position: relative;
          z-index: 2;
        }
        .tp-sheet {
          background: #ffffff;
          border-radius: 16px;
          border: 1px solid #e5e7eb;
          box-shadow: 0 20px 50px rgba(15, 23, 42, 0.08);
          overflow: hidden;
        }
        .tp-scroll-x {
          width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }
        .tp-grid-head {
          display: grid;
          grid-template-columns: 1.35fr 1fr 1fr 1fr;
          min-width: 780px;
          border-bottom: 1px solid #eef0f4;
        }
        .tp-col-intro {
          padding: 36px 28px;
          border-right: 1px solid #f1f3f7;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 20px;
        }
        .tp-serif {
          font-family: 'Geist', 'Inter', sans-serif;
          font-weight: 700;
          letter-spacing: -0.03em;
        }
        .tp-col-plan {
          padding: 36px 24px;
          border-right: 1px solid #f1f3f7;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
        }
        .tp-col-plan:last-child {
          border-right: none;
        }
        .tp-pill {
          display: inline-block;
          padding: 4px 14px;
          border-radius: 999px;
          font-size: 12.5px;
          font-weight: 600;
          margin-bottom: 18px;
        }
        .tp-pill-purple {
          background: #ede9fe;
          color: #6d28d9;
        }
        .tp-pill-neutral {
          background: #f3f4f6;
          color: #374151;
        }
        .tp-price {
          font-family: 'Space Grotesk', 'Geist', 'Inter', sans-serif;
          font-size: 38px;
          line-height: 1.05;
          font-weight: 700;
          letter-spacing: -0.03em;
          color: #111827;
          margin-bottom: 10px;
        }
        .tp-caption {
          font-size: 12.5px;
          line-height: 1.5;
          color: #6b7280;
          min-height: 40px;
          margin-bottom: 20px;
          max-width: 190px;
        }
        .tp-btn-primary {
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
          margin-bottom: 22px;
        }
        .tp-btn-primary:hover {
          background: #5b21b6;
        }
        .tp-btn-outline {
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
          margin-bottom: 22px;
        }
        .tp-btn-outline:hover {
          background: #f9fafb;
          border-color: #9ca3af;
        }
        .tp-plan-blurb {
          font-size: 13px;
          line-height: 1.55;
          color: #6b7280;
          max-width: 210px;
          margin: 0;
        }
        .tp-toggle {
          display: inline-flex;
          background: #f3f4f6;
          padding: 3px;
          border-radius: 8px;
          border: 1px solid #e5e7eb;
          width: fit-content;
        }
        .tp-toggle-btn {
          border: none;
          background: transparent;
          color: #4b5563;
          font-size: 12.5px;
          font-weight: 600;
          padding: 6px 12px;
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.15s;
        }
        .tp-toggle-btn.active {
          background: #ffffff;
          color: #111827;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
        }
        .tp-section-row {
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
        .tp-feature-row {
          display: grid;
          grid-template-columns: 1.35fr 1fr 1fr 1fr;
          min-width: 780px;
          border-bottom: 1px solid #f1f3f7;
          align-items: center;
        }
        .tp-feature-row:last-child {
          border-bottom: none;
        }
        .tp-feature-label {
          padding: 15px 28px;
          font-family: 'Inter', 'Geist', sans-serif;
          font-size: 13.5px;
          font-weight: 400;
          color: #374151;
          border-right: 1px solid #f1f3f7;
        }
        .tp-feature-cell {
          padding: 15px 16px;
          text-align: center;
          border-right: 1px solid #f1f3f7;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .tp-feature-cell:last-child {
          border-right: none;
        }
        .tp-addon-banner {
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
        .tp-faq-wrap {
          margin-top: 56px;
          max-width: 820px;
          margin-left: auto;
          margin-right: auto;
        }
        .tp-faq-item {
          padding: 20px 0;
          border-bottom: 1px solid #e5e7eb;
        }
        @media (max-width: 768px) {
          .tp-nav-links { gap: 14px; }
          .tp-hide-mobile { display: none; }
          .tp-hero-band { padding: 36px 16px 150px; }
          .tp-sheet-wrap { margin-top: -125px; padding: 0 12px 60px; }
        }
      `}</style>

      {/* Top White Navigation Bar */}
      <nav className="tp-nav">
        <div className="tp-nav-inner">
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
            <img src="/rova.png" alt="RovaFlow" style={{ height: 34, width: 'auto' }} />
            <span style={{ fontSize: 18, fontWeight: 800, color: '#111827', letterSpacing: '-0.03em' }}>rovaflow</span>
          </Link>
          <div className="tp-nav-links">
            <Link to="/features" className="tp-nav-link tp-hide-mobile">Features</Link>
            <Link to="/solutions" className="tp-nav-link tp-hide-mobile">Solutions</Link>
            <Link to="/pricing" className="tp-nav-link active">Pricing</Link>
            <Link to="/blog" className="tp-nav-link tp-hide-mobile">Blog</Link>
            <Link to="/login" className="tp-nav-link">Sign in</Link>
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
      <div className="tp-hero-band" />

      {/* Elevated White Comparison Sheet */}
      <div className="tp-sheet-wrap">
        <div className="tp-sheet">
          <div className="tp-scroll-x">
            {/* Header Row: Compare plans + 3 Plan Columns */}
            <div className="tp-grid-head">
              {/* Left Intro Column */}
              <div className="tp-col-intro">
                <div>
                  <h1 className="tp-serif" style={{ fontSize: 32, margin: '0 0 12px', color: '#111827', lineHeight: 1.15 }}>
                    Compare plans
                  </h1>
                  <p style={{ fontSize: 14, lineHeight: 1.6, color: '#6b7280', margin: 0 }}>
                    Start from ₦100 daily. Upgrade anytime when your team needs payroll and staff roles.
                  </p>
                </div>

                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 600, color: '#6b7280', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Billing cycle
                  </div>
                  <div className="tp-toggle" role="tablist" aria-label="Billing interval">
                    <button
                      type="button"
                      className={`tp-toggle-btn ${billingMode === 'monthly' ? 'active' : ''}`}
                      onClick={() => setBillingMode('monthly')}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      className={`tp-toggle-btn ${billingMode === 'daily' ? 'active' : ''}`}
                      onClick={() => setBillingMode('daily')}
                    >
                      Daily
                    </button>
                  </div>
                </div>
              </div>

              {/* Column 2: Basic (Featured) */}
              <div className="tp-col-plan">
                <span className="tp-pill tp-pill-purple">Basic</span>
                <div className="tp-price">
                  {billingMode === 'monthly' ? '₦3,000' : '₦100'}
                </div>
                <div className="tp-caption">
                  {billingMode === 'monthly'
                    ? 'per month · ₦100 daily equivalent. One-time 30-day access.'
                    : 'per day · Billed daily via Paystack. Cancel anytime.'}
                </div>
                <Link to="/signup" className="tp-btn-primary">
                  Get started
                </Link>
                <p className="tp-plan-blurb">
                  Entrepreneurs &amp; small businesses tracking daily cash flow, inventory, invoices, and statements.
                </p>
              </div>

              {/* Column 3: Business */}
              <div className="tp-col-plan">
                <span className="tp-pill tp-pill-neutral">Business</span>
                <div className="tp-price">
                  {billingMode === 'monthly' ? '₦15,000' : '₦500'}
                </div>
                <div className="tp-caption">
                  {billingMode === 'monthly'
                    ? 'per month · ₦500 daily equivalent. Includes staff seats.'
                    : 'per day · Billed daily via Paystack. Cancel anytime.'}
                </div>
                <Link to="/signup" className="tp-btn-outline">
                  Get started
                </Link>
                <p className="tp-plan-blurb">
                  Growing SMEs &amp; teams running payroll, multi-staff permissions, and priority support.
                </p>
              </div>

              {/* Column 4: Enterprise */}
              <div className="tp-col-plan">
                <span className="tp-pill tp-pill-neutral">Enterprise</span>
                <div className="tp-price">Custom</div>
                <div className="tp-caption">
                  Volume, multi-branch entities and support tailored to you.
                </div>
                <a href="mailto:support@rovabusiness.com?subject=RovaFlow%20Enterprise%20Inquiry" className="tp-btn-outline">
                  Talk to sales
                </a>
                <p className="tp-plan-blurb">
                  Custom onboarding, dedicated account manager, and support for larger teams.
                </p>
              </div>
            </div>

            {/* Grouped Feature Comparison Sections */}
            {COMPARISON_SECTIONS.map((section) => (
              <div key={section.title}>
                <div className="tp-section-row">{section.title}</div>
                {section.rows.map((row) => (
                  <div key={row.label} className="tp-feature-row">
                    <div className="tp-feature-label">{row.label}</div>
                    <div className="tp-feature-cell">{renderCellValue(row.basic, true)}</div>
                    <div className="tp-feature-cell">{renderCellValue(row.business, false)}</div>
                    <div className="tp-feature-cell">{renderCellValue(row.enterprise, false)}</div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Optional Managed Tax Filing Add-On */}
        <div className="tp-addon-banner">
          <div style={{ maxWidth: 640 }}>
            <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#6d28d9', marginBottom: 6 }}>
              Optional Add-On · Available on Any Plan
            </div>
            <h2 className="tp-serif" style={{ fontSize: 24, margin: '0 0 8px', color: '#111827' }}>
              Managed Tax Filing — ₦5,000 one-time per filing
            </h2>
            <p style={{ fontSize: 14, color: '#6b7280', margin: 0, lineHeight: 1.6 }}>
              Need help submitting your FIRS / NRS returns? Request our managed tax filing service anytime directly from your Billing page without changing your plan.
            </p>
          </div>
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
              flexShrink: 0,
            }}
          >
            Start with RovaFlow <ArrowRight size={15} />
          </Link>
        </div>

        {/* FAQ Section */}
        <div className="tp-faq-wrap">
          <h2 className="tp-serif" style={{ fontSize: 28, textAlign: 'center', margin: '0 0 28px', color: '#111827' }}>
            Frequently asked questions
          </h2>
          {FAQ.map((item) => (
            <div key={item.q} className="tp-faq-item">
              <div style={{ fontSize: 15.5, fontWeight: 700, color: '#111827', marginBottom: 6 }}>
                {item.q}
              </div>
              <div style={{ fontSize: 14, color: '#4b5563', lineHeight: 1.65 }}>
                {item.a}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
