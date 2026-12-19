import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, MessageSquare, ShieldCheck } from 'lucide-react';

export interface LegalSection {
  number: string;
  title: string;
  content: ReactNode;
}

interface LegalDocumentLayoutProps {
  activePath: '/privacy' | '/terms' | '/eula' | '/dpa' | '/cookies';
  badge: string;
  title: string;
  effectiveDate: string;
  lastUpdated?: string;
  subtitle: string;
  sections: LegalSection[];
  contactTitle?: string;
  contactNote?: string;
}

const LEGAL_NAV_ITEMS: Array<{ path: LegalDocumentLayoutProps['activePath']; label: string }> = [
  { path: '/privacy', label: 'Privacy Policy' },
  { path: '/terms', label: 'Terms of Service' },
  { path: '/eula', label: 'EULA' },
  { path: '/dpa', label: 'DPA' },
  { path: '/cookies', label: 'Cookie Policy' },
];

/**
 * Shared editorial layout for RovaFlow's public legal and compliance documents.
 * Preserves a consistent header, section card rhythm, contact block, and cross-document navigation.
 */
export default function LegalDocumentLayout({
  activePath,
  badge,
  title,
  effectiveDate,
  lastUpdated,
  subtitle,
  sections,
  contactTitle = 'Questions or Privacy Requests?',
  contactNote = 'If you have questions about this document, data rights requests (NDPA / GDPR), or enterprise compliance documentation, reach out to our privacy and legal team directly.',
}: LegalDocumentLayoutProps) {
  return (
    <div className="lg-root">
      <style>{`
        .lg-root {
          min-height: 100vh;
          background: #ffffff;
          color: #111113;
          font-family: 'Geist', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          -webkit-font-smoothing: antialiased;
        }
        .lg-nav {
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
        .lg-nav-inner {
          width: 100%;
          max-width: 1120px;
          padding: 0 24px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        .lg-nav-links {
          display: flex;
          align-items: center;
          gap: 20px;
        }
        .lg-nav-link {
          font-size: 14px;
          font-weight: 500;
          color: #52525b;
          text-decoration: none;
        }
        .lg-nav-link:hover {
          color: #111113;
        }
        .lg-btn-black {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          border-radius: 8px;
          background: #111113;
          color: #ffffff;
          font-size: 13.5px;
          font-weight: 600;
          text-decoration: none;
        }
        .lg-hero {
          background: #fafafa;
          border-bottom: 1px solid #e4e4e7;
          padding: 56px 24px 44px;
        }
        .lg-hero-inner {
          max-width: 860px;
          margin: 0 auto;
        }
        .lg-back {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          font-weight: 500;
          color: #52525b;
          text-decoration: none;
          margin-bottom: 22px;
        }
        .lg-back:hover {
          color: #111113;
        }
        .lg-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: #6d28d9;
          margin-bottom: 12px;
        }
        .lg-h1 {
          margin: 0 0 12px;
          font-family: 'Instrument Sans', 'Geist', sans-serif;
          font-size: clamp(30px, 4.5vw, 44px);
          font-weight: 600;
          letter-spacing: -0.03em;
          line-height: 1.12;
          color: #111113;
        }
        .lg-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 8px 18px;
          font-size: 13.5px;
          color: #52525b;
          margin-bottom: 16px;
        }
        .lg-subtitle {
          margin: 0;
          font-size: 16px;
          line-height: 1.65;
          color: #3f3f46;
          max-width: 68ch;
        }
        .lg-suite-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 26px;
        }
        .lg-tab {
          display: inline-flex;
          align-items: center;
          padding: 7px 13px;
          border-radius: 999px;
          font-size: 13px;
          font-weight: 500;
          border: 1px solid #e4e4e7;
          background: #ffffff;
          color: #3f3f46;
          text-decoration: none;
          transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
        }
        .lg-tab:hover {
          border-color: #6d28d9;
          color: #6d28d9;
        }
        .lg-tab.active {
          background: #6d28d9;
          border-color: #6d28d9;
          color: #ffffff;
        }
        .lg-main {
          max-width: 860px;
          margin: 0 auto;
          padding: 44px 24px 64px;
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        .lg-card {
          padding: 28px;
          border-radius: 14px;
          border: 1px solid #e4e4e7;
          background: #ffffff;
        }
        .lg-card-head {
          display: flex;
          align-items: baseline;
          gap: 12px;
          margin-bottom: 12px;
        }
        .lg-sec-num {
          font-family: 'Geist Mono', ui-monospace, monospace;
          font-size: 12px;
          font-weight: 700;
          color: #6d28d9;
          background: #f5f3ff;
          border: 1px solid #ddd6fe;
          padding: 3px 8px;
          border-radius: 6px;
          flex-shrink: 0;
        }
        .lg-sec-title {
          margin: 0;
          font-size: 18px;
          font-weight: 650;
          letter-spacing: -0.015em;
          color: #111113;
        }
        .lg-sec-body {
          font-size: 14.5px;
          line-height: 1.72;
          color: #3f3f46;
        }
        .lg-sec-body p {
          margin: 0;
        }
        .lg-sec-body p + p {
          margin-top: 10px;
        }
        .lg-sec-body ul {
          margin: 10px 0 0;
          padding-left: 20px;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .lg-sec-body a {
          color: #6d28d9;
          font-weight: 500;
          text-decoration: underline;
          text-underline-offset: 3px;
        }
        .lg-table-wrap {
          margin-top: 14px;
          overflow-x: auto;
          border: 1px solid #e4e4e7;
          border-radius: 10px;
        }
        .lg-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13.5px;
          text-align: left;
        }
        .lg-table th {
          background: #fafafa;
          color: #111113;
          font-weight: 600;
          padding: 10px 14px;
          border-bottom: 1px solid #e4e4e7;
          white-space: nowrap;
        }
        .lg-table td {
          padding: 10px 14px;
          border-bottom: 1px solid #f4f4f5;
          color: #3f3f46;
          vertical-align: top;
        }
        .lg-table tr:last-child td {
          border-bottom: none;
        }
        .lg-contact-card {
          margin-top: 12px;
          padding: 30px;
          border-radius: 16px;
          background: #0a0a0c;
          color: #f4f4f5;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
        }
        .lg-contact-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }
        .lg-btn-white {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 16px;
          border-radius: 8px;
          background: #ffffff;
          color: #111113;
          font-size: 13.5px;
          font-weight: 600;
          text-decoration: none;
        }
        .lg-btn-dark-outline {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 16px;
          border-radius: 8px;
          background: transparent;
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.24);
          font-size: 13.5px;
          font-weight: 600;
          text-decoration: none;
        }
        .lg-footer {
          border-top: 1px solid #e4e4e7;
          background: #fafafa;
          padding: 28px 24px;
        }
        .lg-footer-inner {
          max-width: 860px;
          margin: 0 auto;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          font-size: 13px;
          color: #52525b;
        }
        .lg-footer-links {
          display: flex;
          flex-wrap: wrap;
          gap: 16px;
        }
        .lg-footer-links a {
          color: #52525b;
          text-decoration: none;
        }
        .lg-footer-links a:hover, .lg-footer-links a.active {
          color: #111113;
          font-weight: 600;
        }
        @media (max-width: 680px) {
          .lg-hide-mobile { display: none; }
          .lg-card { padding: 22px 18px; }
          .lg-contact-card { padding: 24px 20px; }
        }
      `}</style>

      <nav className="lg-nav" aria-label="Main navigation">
        <div className="lg-nav-inner">
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 9, textDecoration: 'none' }}>
            <img src="/rova-logo-transparent.png" alt="RovaFlow" style={{ width: 26, height: 26, objectFit: 'contain' }} />
            <span style={{ fontFamily: 'Instrument Sans, Geist, sans-serif', fontSize: 20, fontWeight: 600, color: '#111113', letterSpacing: '-0.03em' }}>
              rova<span style={{ fontWeight: 400, color: '#6b6f7a' }}>flow</span>
            </span>
          </Link>
          <div className="lg-nav-links">
            <Link to="/reliability" className="lg-nav-link cp-hide-mobile lg-hide-mobile">Reliability &amp; Trust</Link>
            <Link to="/pricing" className="lg-nav-link lg-hide-mobile">Pricing</Link>
            <Link to="/login" className="lg-nav-link">Sign in</Link>
            <Link to="/signup" className="lg-btn-black">Get started</Link>
          </div>
        </div>
      </nav>

      <header className="lg-hero">
        <div className="lg-hero-inner">
          <Link to="/" className="lg-back">
            <ArrowLeft size={14} />
            Back to RovaFlow Home
          </Link>
          <div className="lg-badge">
            <ShieldCheck size={14} />
            {badge}
          </div>
          <h1 className="lg-h1">{title}</h1>
          <div className="lg-meta">
            <span><strong>Entity:</strong> ROVA SOFTWARE LIMITED (RC 9688357)</span>
            <span><strong>Effective Date:</strong> {effectiveDate}</span>
            {lastUpdated && <span><strong>Last Updated:</strong> {lastUpdated}</span>}
          </div>
          <p className="lg-subtitle">{subtitle}</p>

          <nav className="lg-suite-tabs" aria-label="Legal & Compliance Documents">
            {LEGAL_NAV_ITEMS.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`lg-tab${activePath === item.path ? ' active' : ''}`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main className="lg-main">
        {sections.map((section) => (
          <section key={section.number} className="lg-card" id={`section-${section.number}`}>
            <div className="lg-card-head">
              <span className="lg-sec-num">{section.number}</span>
              <h2 className="lg-sec-title">{section.title}</h2>
            </div>
            <div className="lg-sec-body">{section.content}</div>
          </section>
        ))}

        <aside className="lg-contact-card" aria-label="Legal and privacy contact">
          <div style={{ maxWidth: 460 }}>
            <h2 style={{ margin: '0 0 6px', fontSize: 19, fontWeight: 650, color: '#ffffff' }}>
              {contactTitle}
            </h2>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: '#a1a1aa' }}>
              {contactNote}
            </p>
            <p style={{ margin: '10px 0 0', fontSize: 13, color: '#d4d4d8' }}>
              ROVA SOFTWARE LIMITED (RC 9688357) · Legal: legal@rovabusiness.com · Privacy: privacy@rovabusiness.com · WhatsApp: +2349138810246
            </p>
          </div>
          <div className="lg-contact-actions">
            <a
              href={
                activePath === '/privacy' || activePath === '/dpa' || activePath === '/cookies'
                  ? 'mailto:privacy@rovabusiness.com'
                  : 'mailto:legal@rovabusiness.com'
              }
              className="lg-btn-white"
            >
              <Mail size={15} />
              {activePath === '/privacy' || activePath === '/dpa' || activePath === '/cookies'
                ? 'Email Privacy Team'
                : 'Email Legal Team'}
            </a>
            <a
              href="https://wa.me/2349138810246"
              target="_blank"
              rel="noopener noreferrer"
              className="lg-btn-dark-outline"
            >
              <MessageSquare size={15} />
              WhatsApp Support
            </a>
          </div>
        </aside>
      </main>

      <footer className="lg-footer">
        <div className="lg-footer-inner">
          <span>&copy; {new Date().getFullYear()} ROVA SOFTWARE LIMITED (RC 9688357). All rights reserved.</span>
          <div className="lg-footer-links">
            {LEGAL_NAV_ITEMS.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={activePath === item.path ? 'active' : undefined}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
