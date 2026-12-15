import { Link } from 'react-router-dom';
import { ArrowRight, Code2, Cpu, HeartHandshake, Mail, MessageSquare, ShieldCheck } from 'lucide-react';

const VALUES = [
  {
    icon: ShieldCheck,
    title: 'Trust & Security First',
    desc: 'We never ask for your online banking passwords. Every record is protected with encrypted cloud infrastructure, strict role permissions, and full audit trails.',
  },
  {
    icon: Cpu,
    title: 'Practical AI, Zero Noise',
    desc: 'Our AI exists to remove repetitive bookkeeping work—grouping bank statement counterparties, scanning receipts, and answering profit questions in plain English.',
  },
  {
    icon: Code2,
    title: 'Built for Nigerian Realities',
    desc: 'Designed from day one for Naira accounting, local banks (PalmPay, OPay, GTBank, Access, Zenith), Paystack payouts, and Nigeria Tax Act 2025 compliance.',
  },
  {
    icon: HeartHandshake,
    title: 'Accessible to Every Entrepreneur',
    desc: 'You should not need an accounting degree or a massive software retainer to understand your profit, pay your team, or stay tax-ready.',
  },
];

export default function CompanyPage() {
  return (
    <div className="cp-root">
      <style>{`
        .cp-root {
          min-height: 100vh;
          background: #ffffff;
          color: #111113;
          font-family: 'Geist', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          -webkit-font-smoothing: antialiased;
        }
        .cp-nav {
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
        .cp-nav-inner {
          width: 100%;
          max-width: 1180px;
          padding: 0 24px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        .cp-nav-links {
          display: flex;
          align-items: center;
          gap: 24px;
        }
        .cp-nav-link {
          font-size: 14px;
          font-weight: 500;
          color: #52525b;
          text-decoration: none;
        }
        .cp-nav-link:hover, .cp-nav-link.active {
          color: #111113;
          font-weight: 600;
        }
        .cp-wrap {
          max-width: 1080px;
          margin: 0 auto;
          padding: 0 24px;
        }
        .cp-hero {
          padding: 76px 0 64px;
          border-bottom: 1px solid #e4e4e7;
        }
        .cp-h1 {
          font-family: 'Instrument Sans', 'Geist', sans-serif;
          font-size: clamp(34px, 4.4vw, 52px);
          font-weight: 600;
          letter-spacing: -0.032em;
          line-height: 1.08;
          color: #111113;
          margin: 0 0 18px;
          max-width: 19ch;
        }
        .cp-h2 {
          font-family: 'Instrument Sans', 'Geist', sans-serif;
          font-size: clamp(24px, 3vw, 34px);
          font-weight: 600;
          letter-spacing: -0.025em;
          line-height: 1.16;
          margin: 0 0 14px;
        }
        .cp-story {
          display: grid;
          grid-template-columns: 1fr 1.35fr;
          gap: 48px;
          padding: 68px 0;
          border-bottom: 1px solid #e4e4e7;
        }
        .cp-values {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 20px;
          margin-top: 32px;
        }
        .cp-value-card {
          padding: 26px;
          border-radius: 14px;
          border: 1px solid #e4e4e7;
          background: #fafafa;
        }
        .cp-dark {
          background: #0a0a0c;
          color: #f8f8fa;
          padding: 68px 0;
        }
        .cp-btn-black {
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
        .cp-btn-white {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 11px 20px;
          border-radius: 8px;
          background: #ffffff;
          color: #111113;
          font-size: 14px;
          font-weight: 600;
          text-decoration: none;
        }
        .cp-btn-dark-outline {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 11px 20px;
          border-radius: 8px;
          background: transparent;
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.22);
          font-size: 14px;
          font-weight: 600;
          text-decoration: none;
        }
        @media (max-width: 820px) {
          .cp-story, .cp-values { grid-template-columns: 1fr; gap: 24px; }
          .cp-hide-mobile { display: none; }
        }
      `}</style>

      {/* Top Navigation */}
      <nav className="cp-nav">
        <div className="cp-nav-inner">
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 9, textDecoration: 'none' }}>
            <img src="/rova-logo-transparent.png" alt="RovaFlow" style={{ width: 26, height: 26, objectFit: 'contain' }} />
            <span style={{ fontFamily: 'Instrument Sans, Geist, sans-serif', fontSize: 20, fontWeight: 600, color: '#111113', letterSpacing: '-0.03em' }}>
              rova<span style={{ fontWeight: 400, color: '#6b6f7a' }}>flow</span>
            </span>
          </Link>
          <div className="cp-nav-links">
            <Link to="/features" className="cp-nav-link cp-hide-mobile">Features</Link>
            <Link to="/solutions" className="cp-nav-link cp-hide-mobile">Solutions</Link>
            <Link to="/pricing" className="cp-nav-link cp-hide-mobile">Pricing</Link>
            <Link to="/reliability" className="cp-nav-link cp-hide-mobile">Reliability</Link>
            <Link to="/company" className="cp-nav-link active">About</Link>
            <Link to="/login" className="cp-nav-link">Sign in</Link>
            <Link to="/signup" className="cp-btn-black" style={{ padding: '8px 16px', fontSize: 13.5 }}>
              Get started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <header className="cp-hero">
        <div className="cp-wrap">
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#6d28d9', marginBottom: 14 }}>
            About ROVA
          </div>
          <h1 className="cp-h1">
            Making clear financial records effortless for every Nigerian business.
          </h1>
          <p style={{ fontSize: 16.5, color: '#52525b', lineHeight: 1.65, maxWidth: '60ch', margin: 0 }}>
            RovaFlow is built by ROVA SOFTWARE LIMITED to give entrepreneurs, shop owners, and growing SMEs proper accounting, invoicing, payroll, and tax readiness—without needing an accounting background.
          </p>
        </div>
      </header>

      <main>
        {/* Story */}
        <section className="cp-wrap">
          <div className="cp-story">
            <div>
              <h2 className="cp-h2">Why we built RovaFlow</h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, fontSize: 15, color: '#3f3f46', lineHeight: 1.75 }}>
              <p style={{ margin: 0 }}>
                Across Nigeria, millions of hardworking business owners run profitable operations every day—yet still struggle to answer basic questions like “What was my real profit this month?”, “Who still owes me money?”, or “How much tax do I actually owe under the Nigeria Tax Act 2025?”.
              </p>
              <p style={{ margin: 0 }}>
                Traditional accounting software was built for foreign markets, priced in dollars, and designed for trained accountants rather than busy entrepreneurs. Spreadsheets break the moment a business starts growing.
              </p>
              <p style={{ margin: 0 }}>
                We built RovaFlow to bridge that gap: an AI-assisted financial operating system that turns bank statements, WhatsApp messages, receipts, and invoices into clean, balanced double-entry books automatically.
              </p>
            </div>
          </div>
        </section>

        {/* Core Principles */}
        <section className="cp-wrap" style={{ padding: '68px 24px' }}>
          <h2 className="cp-h2">What we stand for</h2>
          <p style={{ fontSize: 15, color: '#52525b', maxWidth: '56ch', margin: 0 }}>
            Four principles that guide every feature we ship at RovaFlow.
          </p>

          <div className="cp-values">
            {VALUES.map((val) => {
              const Icon = val.icon;
              return (
                <div key={val.title} className="cp-value-card">
                  <div style={{ width: 38, height: 38, borderRadius: 10, background: '#ffffff', border: '1px solid #e4e4e7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#111113', marginBottom: 14 }}>
                    <Icon size={18} />
                  </div>
                  <h3 style={{ fontFamily: 'Instrument Sans, Geist, sans-serif', fontSize: 18, fontWeight: 600, color: '#111113', margin: '0 0 8px' }}>
                    {val.title}
                  </h3>
                  <p style={{ fontSize: 14, color: '#52525b', lineHeight: 1.65, margin: 0 }}>
                    {val.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Contact & Legal Footer Band */}
        <section className="cp-dark">
          <div className="cp-wrap" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 24 }}>
            <div>
              <h2 className="cp-h2" style={{ color: '#ffffff', marginBottom: 8 }}>
                Talk to the ROVA team.
              </h2>
              <p style={{ margin: 0, color: '#a1a1aa', fontSize: 14.5 }}>
                ROVA SOFTWARE LIMITED · Officialrovabusiness@gmail.com · WhatsApp: 09138810246
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link to="/signup" className="cp-btn-white">
                Get started <ArrowRight size={15} />
              </Link>
              <a
                href="https://wa.me/2349138810246?text=Hello%20ROVA%2C%20I%20have%20a%20question."
                target="_blank"
                rel="noreferrer"
                className="cp-btn-dark-outline"
              >
                <MessageSquare size={15} /> WhatsApp Support
              </a>
              <a href="mailto:Officialrovabusiness@gmail.com" className="cp-btn-dark-outline">
                <Mail size={15} /> Email us
              </a>
            </div>
          </div>
          <div className="cp-wrap" style={{ marginTop: 40, paddingTop: 24, borderTop: '1px solid rgba(255,255,255,0.12)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, fontSize: 12.5, color: '#71717a' }}>
            <span>© 2026 ROVA SOFTWARE LIMITED. All rights reserved.</span>
            <div style={{ display: 'flex', gap: 16 }}>
              <Link to="/reliability" style={{ color: '#a1a1aa', textDecoration: 'none' }}>Reliability &amp; Trust</Link>
              <Link to="/privacy" style={{ color: '#a1a1aa', textDecoration: 'none' }}>Privacy Policy</Link>
              <Link to="/terms" style={{ color: '#a1a1aa', textDecoration: 'none' }}>Terms of Service</Link>
              <Link to="/referrals" style={{ color: '#a1a1aa', textDecoration: 'none' }}>Refer &amp; Earn</Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
