import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Calculator,
  Check,
  FileSpreadsheet,
  Landmark,
  MessageSquare,
  Package,
  Receipt,
  Users,
} from 'lucide-react';

const SOLUTIONS = [
  {
    tag: 'Retail & Trading',
    title: 'Shops, Supermarkets & Traders',
    icon: Package,
    summary:
      'Keep daily sales, supplier restocks, stock levels, and cash vs. transfer inflows aligned without end-of-day guesswork.',
    points: [
      'Track product stock, cost of goods sold (COGS) & reorder alerts',
      'Import PalmPay, OPay & bank PDF statements in minutes',
      'Send instant branded receipts via WhatsApp or PDF',
      'Separate supplier payments, loans & personal drawings cleanly',
    ],
  },
  {
    tag: 'Services & Agencies',
    title: 'Agencies, Freelancers & Consultants',
    icon: Receipt,
    summary:
      'Send professional Naira invoices with Paystack payment links, chase overdue balances automatically, and see project margins live.',
    points: [
      'Branded PDF invoices & instant Paystack checkout links',
      'Automatic overdue invoice reminders & customer statements',
      'Log expenses on the go via WhatsApp text or voice notes',
      'Real-time Profit & Loss, Balance Sheet & Cash Flow',
    ],
  },
  {
    tag: 'Growing SMEs',
    title: 'Multi-Staff Companies & Teams',
    icon: Users,
    summary:
      'Delegate sales, inventory, and expense recording to staff while protecting sensitive profit, tax, and bank data with role permissions.',
    points: [
      'Owner + staff accounts with granular role-based permissions',
      'Automated monthly payroll, PAYE schedules & payslips',
      'Double-entry General Ledger, Trial Balance & period lock',
      'Full staff activity audit trail & accountant read-only access',
    ],
  },
  {
    tag: 'Tax & Personal Income',
    title: 'Individuals & Tax-Ready Businesses',
    icon: Landmark,
    summary:
      'Stay ready for the Nigeria Tax Act 2025 (NTA 2025) without overpaying tax on loans, refunds, or transfers between your own accounts.',
    points: [
      'Personal Income Tax (PIT) Mode & isolated PIT Statement Ledger',
      'Auto-separation of taxable income vs. loans & personal transfers',
      'VAT, CIT, WHT, CGT & PAYE tracking built directly from your books',
      'Optional managed FIRS / NRS & State IRS filing support',
    ],
  },
];

const WORKFLOW_PILLARS = [
  {
    icon: FileSpreadsheet,
    title: 'AI Bank Statement Engine',
    desc: 'Upload digital or password-protected PDF/CSV statements. RovaFlow groups repeated senders so 40 transfers take one click.',
  },
  {
    icon: Bot,
    title: 'WhatsApp & Web AI Bookkeeper',
    desc: 'Record sales, snap paper receipts, or ask for your monthly profit and unpaid invoices in plain English.',
  },
  {
    icon: Calculator,
    title: 'Accountant-Grade Double Entry',
    desc: 'Every entry posts balanced debits and credits behind the scenes—so your financial statements are always ready for banks or audits.',
  },
];

export default function SolutionsPage() {
  return (
    <div className="sp-root">
      <style>{`
        .sp-root {
          min-height: 100vh;
          background: #ffffff;
          color: #111113;
          font-family: 'Geist', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          -webkit-font-smoothing: antialiased;
        }
        .sp-nav {
          height: 68px;
          background: rgba(255, 255, 255, 0.96);
          backdrop-filter: blur(12px);
          border-bottom: 1px solid #e4e4e7;
          position: sticky;
          top: 0;
          z-index: 60;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .sp-nav-inner {
          width: 100%;
          max-width: 1180px;
          padding: 0 24px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        .sp-nav-links {
          display: flex;
          align-items: center;
          gap: 24px;
        }
        .sp-nav-link {
          font-size: 14px;
          font-weight: 500;
          color: #52525b;
          text-decoration: none;
        }
        .sp-nav-link:hover, .sp-nav-link.active {
          color: #111113;
          font-weight: 600;
        }
        .sp-wrap {
          max-width: 1140px;
          margin: 0 auto;
          padding: 0 24px;
        }
        .sp-hero {
          padding: 76px 0 64px;
          border-bottom: 1px solid #e4e4e7;
        }
        .sp-h1 {
          font-family: 'Instrument Sans', 'Geist', sans-serif;
          font-size: clamp(34px, 4.4vw, 52px);
          font-weight: 600;
          letter-spacing: -0.032em;
          line-height: 1.08;
          color: #111113;
          margin: 0 0 18px;
          max-width: 18ch;
        }
        .sp-h2 {
          font-family: 'Instrument Sans', 'Geist', sans-serif;
          font-size: clamp(26px, 3vw, 36px);
          font-weight: 600;
          letter-spacing: -0.025em;
          line-height: 1.15;
          margin: 0;
        }
        .sp-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 24px;
          padding: 64px 0;
        }
        .sp-card {
          border: 1px solid #e4e4e7;
          border-radius: 14px;
          background: #ffffff;
          padding: 32px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 20px;
          transition: border-color 0.15s ease;
        }
        .sp-card:hover {
          border-color: #111113;
        }
        .sp-dark-band {
          background: #0a0a0c;
          color: #f8f8fa;
          padding: 76px 0;
        }
        .sp-pillars {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 20px;
          margin-top: 36px;
        }
        .sp-pillar {
          background: #141418;
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 12px;
          padding: 24px;
        }
        .sp-btn-black {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 11px 20px;
          border-radius: 8px;
          background: #111113;
          color: #ffffff;
          font-size: 14px;
          font-weight: 600;
          text-decoration: none;
        }
        .sp-btn-black:hover { background: #27272a; }
        .sp-btn-outline {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 11px 20px;
          border-radius: 8px;
          background: #ffffff;
          color: #111113;
          border: 1px solid #d4d4d8;
          font-size: 14px;
          font-weight: 600;
          text-decoration: none;
        }
        .sp-btn-outline:hover { background: #f4f4f5; }
        @media (max-width: 860px) {
          .sp-grid, .sp-pillars { grid-template-columns: 1fr; }
          .sp-hide-mobile { display: none; }
        }
      `}</style>

      {/* Top Navigation */}
      <nav className="sp-nav">
        <div className="sp-nav-inner">
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 9, textDecoration: 'none' }}>
            <img src="/rova-logo-transparent.png" alt="RovaFlow" style={{ width: 26, height: 26, objectFit: 'contain' }} />
            <span style={{ fontFamily: 'Instrument Sans, Geist, sans-serif', fontSize: 20, fontWeight: 600, color: '#111113', letterSpacing: '-0.03em' }}>
              rova<span style={{ fontWeight: 400, color: '#6b6f7a' }}>flow</span>
            </span>
          </Link>
          <div className="sp-nav-links">
            <Link to="/features" className="sp-nav-link sp-hide-mobile">Features</Link>
            <Link to="/solutions" className="sp-nav-link active">Solutions</Link>
            <Link to="/pricing" className="sp-nav-link sp-hide-mobile">Pricing</Link>
            <Link to="/company" className="sp-nav-link sp-hide-mobile">About</Link>
            <Link to="/login" className="sp-nav-link">Sign in</Link>
            <Link to="/signup" className="sp-btn-black" style={{ padding: '8px 16px', fontSize: 13.5 }}>
              Get started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <header className="sp-hero">
        <div className="sp-wrap">
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#6d28d9', marginBottom: 14 }}>
            Solutions
          </div>
          <h1 className="sp-h1">
            Built for how Nigerian businesses actually operate.
          </h1>
          <p style={{ fontSize: 16.5, color: '#52525b', lineHeight: 1.65, maxWidth: '58ch', margin: '0 0 28px' }}>
            Whether you run a busy retail shop, a service agency, a growing multi-staff company, or manage Personal Income Tax, RovaFlow keeps your records clean without accounting jargon.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/signup" className="sp-btn-black">
              Start with RovaFlow <ArrowRight size={15} />
            </Link>
            <Link to="/features" className="sp-btn-outline">
              Explore all features
            </Link>
          </div>
        </div>
      </header>

      {/* 4 Solutions Grid */}
      <main>
        <section className="sp-wrap">
          <div className="sp-grid">
            {SOLUTIONS.map((sol) => {
              const Icon = sol.icon;
              return (
                <article key={sol.title} className="sp-card">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
                      <span style={{ fontSize: 12, fontWeight: 600, color: '#6d28d9', background: '#f5f3ff', padding: '4px 10px', borderRadius: 999 }}>
                        {sol.tag}
                      </span>
                      <div style={{ width: 38, height: 38, borderRadius: 10, background: '#f4f4f5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#111113' }}>
                        <Icon size={18} />
                      </div>
                    </div>
                    <h2 style={{ fontFamily: 'Instrument Sans, Geist, sans-serif', fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em', margin: '0 0 10px', color: '#111113' }}>
                      {sol.title}
                    </h2>
                    <p style={{ fontSize: 14.5, color: '#52525b', lineHeight: 1.6, margin: '0 0 20px' }}>
                      {sol.summary}
                    </p>
                    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {sol.points.map((pt) => (
                        <li key={pt} style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: 13.5, color: '#27272a', lineHeight: 1.45 }}>
                          <Check size={15} color="#6d28d9" style={{ flexShrink: 0, marginTop: 2 }} />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div style={{ paddingTop: 14, borderTop: '1px solid #f4f4f5' }}>
                    <Link to="/signup" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 600, color: '#111113', textDecoration: 'none' }}>
                      Get started <ArrowRight size={14} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Matte Black Core Engine Band */}
        <section className="sp-dark-band">
          <div className="sp-wrap">
            <h2 className="sp-h2" style={{ color: '#ffffff', maxWidth: '24ch' }}>
              One financial engine powering every workflow.
            </h2>
            <p style={{ color: '#a1a1aa', fontSize: 15, marginTop: 12, maxWidth: '58ch', lineHeight: 1.6 }}>
              No jumping between spreadsheets, bank apps, and invoicing tools. Everything writes to the same balanced ledger.
            </p>

            <div className="sp-pillars">
              {WORKFLOW_PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="sp-pillar">
                    <div style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', marginBottom: 16 }}>
                      <Icon size={18} />
                    </div>
                    <h3 style={{ fontFamily: 'Instrument Sans, Geist, sans-serif', fontSize: 17, fontWeight: 600, color: '#ffffff', margin: '0 0 8px' }}>
                      {item.title}
                    </h3>
                    <p style={{ fontSize: 13.5, color: '#a1a1aa', lineHeight: 1.6, margin: 0 }}>
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Clean CTA Footer */}
        <section style={{ padding: '68px 0', borderTop: '1px solid #e4e4e7' }}>
          <div className="sp-wrap" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 20 }}>
            <div>
              <h2 className="sp-h2" style={{ color: '#111113', marginBottom: 8 }}>
                Ready to see your numbers clearly?
              </h2>
              <p style={{ margin: 0, color: '#52525b', fontSize: 15 }}>
                Create your workspace in two minutes or chat with our support team on WhatsApp.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link to="/signup" className="sp-btn-black">
                Create free account <ArrowRight size={15} />
              </Link>
              <a
                href="https://wa.me/2349138810246?text=Hello%20ROVA%2C%20I%20would%20like%20to%20learn%20more."
                target="_blank"
                rel="noreferrer"
                className="sp-btn-outline"
              >
                <MessageSquare size={15} /> WhatsApp Support
              </a>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
