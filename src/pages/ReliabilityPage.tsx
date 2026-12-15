import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Cloud,
  Database,
  FileCheck2,
  KeyRound,
  Layers,
  Lock,
  Mail,
  Menu,
  MessageSquare,
  RefreshCw,
  Scale,
  Server,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import './LandingPage.css';

const SITE_ORIGIN = 'https://www.rovabusiness.com';

const PILLARS = [
  {
    icon: Lock,
    title: 'Zero Banking Passwords or PINs',
    detail:
      'RovaFlow never asks for your internet banking login, ATM PIN, OTP, or transfer token. Bank syncing works through read-only bank alert emails and uploaded CSV/PDF statements.',
  },
  {
    icon: Database,
    title: 'Balanced Double-Entry Integrity',
    detail:
      'Invoices, expenses, inventory, and approved payroll journals follow double-entry accounting rules—keeping revenue, operating expenses, assets, and withheld tax/pension liabilities cleanly separated.',
  },
  {
    icon: WifiOff,
    title: 'Resilient on Weak Mobile Data',
    detail:
      'Engineered for Nigerian network realities. Smart local caching, installable PWA offline resilience, and seamless live-update recovery ensure unstable data never wipes your work mid-entry.',
  },
  {
    icon: ShieldCheck,
    title: 'Isolated Ledgers & Staff Access Controls',
    detail:
      'Every workspace is protected by database-level isolation, role-based staff permissions, and payroll/document audit logs so staff only see and edit what you authorize.',
  },
  {
    icon: FileCheck2,
    title: 'Honest Statutory & Tax Tracking',
    detail:
      'RovaFlow never fakes government submissions. Every VAT, WHT, PAYE, CIT, PIT, or CAC schedule clearly tracks Prepared through Payment Completed with uploaded receipts, and distinguishes official state formats from working schedules.',
  },
  {
    icon: Cloud,
    title: 'No Lock-In: Full CSV, Excel & PDF Exports',
    detail:
      'Your financial history belongs to you. Export Trial Balance, P&L, Balance Sheet, payslips, payroll workbooks (.xlsx), and transaction ledgers whenever you or your external accountant need them.',
  },
];

const TIMELINE = [
  {
    period: 'Early 2026 · Foundation',
    heading: 'Started in Lagos for Nigerian SMEs',
    summary:
      'We started in early 2026 to replace fragile paper notebooks, broken spreadsheets, and expensive dollar-priced foreign tools with a Naira-native financial operating system built around real Nigerian shop and SME workflows.',
  },
  {
    period: 'Mid 2026 · Automation & Bank Sync',
    heading: 'Nigerian Bank Alerts, AI Statements & WhatsApp',
    summary:
      'Launched multi-channel capture across PalmPay, OPay, Moniepoint, GTBank, Access, Zenith, First Bank, and UBA—combining bank email parsing, AI statement grouping by counterparty, voice entry, and WhatsApp AI.',
  },
  {
    period: 'Late 2026 · Statutory Depth',
    heading: 'NTA 2025 Readiness, Payroll & Audit Controls',
    summary:
      'Expanded into effective-dated NTA 2025 payroll calculations, balanced journal postings, state-specific PAYE exports, 72 statutory/HR templates, and a 30-guide Nigerian SME knowledge base.',
  },
];

const WORKFLOW_SAFEGUARDS = [
  {
    icon: Layers,
    module: 'Bank Statements & AI Classification',
    title: 'AI never guesses silently when unsure',
    points: [
      'Repeated transfers from the same sender are grouped separately for Money In vs. Money Out.',
      'Full bank narrations and sender descriptions stay visible—nothing important is hidden behind summaries.',
      'Low-confidence items block blind Confirm & Apply and highlight suggested options for human verification.',
    ],
  },
  {
    icon: Server,
    module: 'Payroll & NTA 2025 Engine',
    title: 'Server-validated calculations & effective-dated history',
    points: [
      'Payroll deductions (PAYE, 8% employee / 10% employer pension, NHF, Rent Relief) use effective-dated rule versions.',
      'Backend validation verifies totals before approval so browser bugs cannot alter statutory deductions.',
      'Withheld PAYE and Pension post to liability accounts—never double-counted as extra business expenses.',
    ],
  },
  {
    icon: CheckCircle2,
    module: 'Invoices, Receipts & Settlements',
    title: 'Verified cash vs. credit separation',
    points: [
      'Invoices stay tracked under receivables until real payment or verified Paystack settlement arrives.',
      'Receipts, invoices, and credit notes connect cleanly to inventory quantities and customer balances.',
      'No manual cash confusion: walk-in cash, POS settlements, and bank transfers reconcile side by side.',
    ],
  },
  {
    icon: Users,
    module: 'Teams, Permissions & Audit Logs',
    title: 'Accountability across owners, managers, and accountants',
    points: [
      'Invite staff with specific role permissions instead of sharing the business owner password.',
      'Sensitive payroll salaries, edits, approvals, and generated documents maintain traceable audit trails.',
      'Archive departing staff anytime without deleting historical transactions they handled.',
    ],
  },
];

const RECOVERY_SCENARIOS = [
  {
    icon: Smartphone,
    scenario: 'Your phone is stolen, broken, or resets',
    protection:
      'Your ledger is safely stored in encrypted cloud infrastructure, not trapped in one handset. Sign in on another phone or laptop and your full history, debtors, and stock reappear immediately.',
  },
  {
    icon: WifiOff,
    scenario: 'Network drops in the shop or power goes out',
    protection:
      'Local PWA caching keeps core screens responsive, voice/text & WhatsApp AI let you record quickly on minimal data, and bank email alerts + CSV statements catch up any missed afternoon entries.',
  },
  {
    icon: AlertTriangle,
    scenario: 'A RovaFlow software update deploys mid-workday',
    protection:
      'Automatic chunk-recovery detects old cached scripts after live updates and refreshes smoothly—preventing broken white screens or stuck login errors.',
  },
  {
    icon: FileCheck2,
    scenario: 'You switch accountants or leave RovaFlow',
    protection:
      'Zero data lock-in. Export your Trial Balance, General Ledger, P&L, Balance Sheet, payslips, payroll Excel (.xlsx) workbook, and state PAYE CSVs cleanly anytime.',
  },
];

const SERVICE_COMPONENTS = [
  {
    subsystem: 'Core Web App & Mobile PWA',
    role: 'Dashboard, invoicing, inventory, ledger & reports',
    control: 'Edge CDN delivery, local shell caching & automatic versioned chunk recovery',
    verification: 'Built cleanly via Vite + React with error boundary fallback',
  },
  {
    subsystem: 'Database & Workspace Isolation',
    role: 'Transactions, journals, customers, payroll & tax records',
    control: 'PostgreSQL Row-Level Security (RLS) isolating every business workspace by auth ID',
    verification: 'TLS encrypted transit + per-table user-scoped policies',
  },
  {
    subsystem: 'Bank Sync & AI Statement Parser',
    role: 'Alert email ingestion + CSV/PDF statement classification',
    control: 'Read-only access (zero banking passwords), direction-aware counterparty grouping',
    verification: 'Explicit human confirmation required on low-confidence items',
  },
  {
    subsystem: 'Paystack Checkout & Webhooks',
    role: 'Subscription billing & public invoice payment links',
    control: 'PCI-DSS card/transfer processing delegated directly to Paystack',
    verification: 'Cryptographic signature verification & duplicate-reference protection',
  },
  {
    subsystem: 'Payroll & NTA 2025 Compliance Engine',
    role: 'Employee salaries, PAYE, Pension (8%/10%), NHF, NSITF, ITF & 72 docs',
    control: 'Effective-dated rules (PITA_2011 & NTA_2025) + backend calculation validation',
    verification: 'Balanced double-entry COA journal posting + audit logs',
  },
  {
    subsystem: 'Multi-Channel Capture (WhatsApp AI & Voice)',
    role: 'Low-data sales/expense logging & quick balance questions',
    control: 'Lightweight mobile & messaging paths so slow 3G/4G never stalls shop capture',
    verification: 'Synced into the same central ledger as web & bank statements',
  },
];

const DATA_GOVERNANCE = [
  {
    icon: Lock,
    title: 'Encryption in Transit & Zero Credential Custody',
    detail:
      'All communication between your device, RovaFlow APIs, and cloud storage runs over HTTPS/TLS encryption. RovaFlow never requests, sees, or stores your bank internet login password, ATM PIN, or transfer token.',
  },
  {
    icon: KeyRound,
    title: 'Database-Enforced Least Privilege (RLS + RBAC)',
    detail:
      'Row-Level Security policies ensure Workspace A can never read or modify Workspace B. Within Business accounts, role-based access controls restrict sensitive payroll salaries, tax tools, and owner settings.',
  },
  {
    icon: Scale,
    title: 'NDPA Privacy Alignment & 6-Year Record Retention',
    detail:
      'Built for Nigerian statutory record-keeping expectations: keep financial statements, invoices, receipts, and payroll archives accessible and exportable for multi-year Nigerian tax & CAC audits in line with our Privacy Policy.',
  },
  {
    icon: ShieldAlert,
    title: 'Responsible Security & Issue Escalation',
    detail:
      'If you suspect unauthorized account access, spot a calculation discrepancy, or need to report a security concern, our engineering team investigates reports sent to Officialrovabusiness@gmail.com.',
  },
];

const RELIABILITY_COMPARISON = [
  {
    area: 'Survives phone loss, fire, or water damage',
    paper: 'No — records lost permanently',
    excel: 'Only if manually backed up',
    foreign: 'Yes (cloud hosted)',
    rova: 'Yes — encrypted cloud ledger + instant restore',
  },
  {
    area: 'OPay, PalmPay, Moniepoint & Nigerian bank alerts',
    paper: 'No — manual writing',
    excel: 'Manual copy & paste',
    foreign: 'Mostly unsupported in Nigeria',
    rova: 'Built-in alert guides + CSV/PDF AI grouping',
  },
  {
    area: 'Weak Nigerian mobile data resilience',
    paper: 'Offline only',
    excel: 'Hard to edit on phone',
    foreign: 'Heavy pages fail on slow 3G/4G',
    rova: 'PWA cache + WhatsApp AI + voice + CSV sync',
  },
  {
    area: 'True double-entry & NTA 2025 / PAYE readiness',
    paper: 'No double-entry or tax math',
    excel: 'Formulas break easily',
    foreign: 'Foreign tax logic (IRS / HMRC)',
    rova: 'Balanced COA + NTA 2025 rules & LIRS/State exports',
  },
];

const RELIABILITY_FAQS = [
  {
    question: 'When did RovaFlow start, and who operates it?',
    answer:
      'We started in early 2026 in Lagos, Nigeria under ROVA SOFTWARE LIMITED. From day one, our engineering and accounting workflows were built specifically around Nigerian Naira operations, local bank alerts, Paystack settlements, and Nigeria Tax Act 2025 compliance.',
  },
  {
    question: 'What happens to my business records if my phone is lost, damaged, or stolen?',
    answer:
      'Your ledger does not live only on one phone. Once synced, your transactions, invoices, customer balances, inventory, and payroll runs are stored in encrypted cloud databases—sign back in on any phone or laptop and everything is intact.',
  },
  {
    question: 'Can RovaFlow still be trusted if my MTN, Airtel, or Glo network is slow or unstable?',
    answer:
      'Yes. RovaFlow uses local caching, lightweight mobile pages, and WhatsApp/voice capture options so temporary network drops in shops, warehouses, or transit do not disrupt daily record-keeping.',
  },
  {
    question: 'Does RovaFlow move money out of my bank account or store my bank password?',
    answer:
      'No. RovaFlow is read-only for bank tracking—we never ask for or store your online banking password, debit card PIN, or bank OTP. Payments from customers are collected directly through verified Paystack settlement links.',
  },
  {
    question: 'How does RovaFlow prevent accounting mistakes in payroll and tax filings?',
    answer:
      'Core calculations use effective-dated rule engines validated on the backend, employee tax/pension withholdings post as liabilities rather than double-counted business expenses, and statutory trackers require explicit user verification and proof before marking any return filed or paid.',
  },
  {
    question: 'What if the AI is not sure how to classify a bank statement transfer?',
    answer:
      'RovaFlow never forces blind automation on uncertain transfers. When AI confidence is uncertain, it leaves confirmation explicit, shows the bank narrations alongside grouped counterparties, and keeps Money In and Money Out separate so you stay in control.',
  },
  {
    question: 'Can multiple staff members record sales at the same time without seeing sensitive salaries?',
    answer:
      'Yes. On RovaFlow Business, owners assign role-based permissions so shop staff can log daily transactions or view allowed modules while financial reports, settings, and payroll salaries remain restricted.',
  },
  {
    question: 'Will historical 2025 payroll or tax records change when new 2026 rules apply?',
    answer:
      'No. Payroll calculations resolve by effective-date rule version (preserving historical PITA_2011 rules alongside NTA_2025 rules), so past runs remain reproducible for audits.',
  },
];

export default function ReliabilityPage() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number>(0);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const prevTitle = document.title;
    document.title = 'RovaFlow Reliability & Trust | Built in Nigeria Since Early 2026';

    const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const desc =
      'How RovaFlow keeps Nigerian SME financial records safe, accurate, and accessible—started in early 2026 by ROVA SOFTWARE LIMITED with double-entry integrity, read-only bank sync, and offline resilience.';
    setMeta('name', 'description', desc);
    setMeta('property', 'og:title', document.title);
    setMeta('property', 'og:description', desc);
    setMeta('property', 'og:url', `${SITE_ORIGIN}/reliability`);

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    const prevCanonical = canonical?.getAttribute('href') || null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = `${SITE_ORIGIN}/reliability`;

    const ldId = 'rova-reliability-jsonld';
    const existingLd = document.getElementById(ldId);
    if (existingLd) existingLd.remove();
    const ldScript = document.createElement('script');
    ldScript.id = ldId;
    ldScript.type = 'application/ld+json';
    ldScript.text = JSON.stringify([
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: 'RovaFlow Reliability & Trust',
        description: desc,
        url: `${SITE_ORIGIN}/reliability`,
        publisher: {
          '@type': 'Organization',
          name: 'ROVA SOFTWARE LIMITED',
          foundingDate: '2026',
          url: SITE_ORIGIN,
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: RELIABILITY_FAQS.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: { '@type': 'Answer', text: f.answer },
        })),
      },
    ]);
    document.head.appendChild(ldScript);

    return () => {
      document.title = prevTitle;
      if (canonical && prevCanonical) canonical.href = prevCanonical;
      const el = document.getElementById(ldId);
      if (el) el.remove();
    };
  }, []);

  return (
    <div className="rva-page">
      <div className="rva-top-strip">
        Started in early 2026 in Lagos — reliable Nigerian SME bookkeeping, payroll, and 2026 tax readiness.
        <Link to="/signup">Get started</Link>
      </div>

      <header className="rva-nav-wrap">
        <div className="rva-wrap rva-nav">
          <div className="rva-nav-left">
            <Link to="/" className="rva-brand" aria-label="RovaFlow Home">
              <img
                src="/rova-logo-transparent.png"
                alt=""
                style={{ width: 26, height: 26, objectFit: 'contain', display: 'block' }}
              />
              <span style={{ display: 'inline-flex', alignItems: 'baseline' }}>
                <span>rova</span>
                <span style={{ fontSize: '0.82em', fontWeight: 400, color: '#6b6f7a', letterSpacing: '-0.01em' }}>
                  flow
                </span>
              </span>
            </Link>

            <nav className="rva-nav-links" aria-label="Main navigation">
              <Link to="/features">Features</Link>
              <Link to="/pricing">Pricing</Link>
              <Link to="/blog">Blog</Link>
              <Link to="/reliability" style={{ color: '#111113', fontWeight: 600 }}>Reliability</Link>
              <Link to="/company">About</Link>
            </nav>
          </div>

          <div className="rva-nav-actions">
            <Link to="/signup" className="rva-btn rva-btn-outline rva-nav-desktop">
              Sign up
            </Link>
            <Link to="/login" className="rva-btn rva-btn-black">
              Log in
            </Link>
            <button
              type="button"
              className="rva-mobile-btn"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMobileOpen((v) => !v)}
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div
            style={{
              padding: '16px 24px 22px',
              background: '#ffffff',
              borderTop: '1px solid #e4e4e7',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <Link to="/" onClick={() => setMobileOpen(false)} style={{ color: '#111113', textDecoration: 'none' }}>Home</Link>
            <Link to="/features" onClick={() => setMobileOpen(false)} style={{ color: '#111113', textDecoration: 'none' }}>Features</Link>
            <Link to="/pricing" onClick={() => setMobileOpen(false)} style={{ color: '#111113', textDecoration: 'none' }}>Pricing</Link>
            <Link to="/blog" onClick={() => setMobileOpen(false)} style={{ color: '#111113', textDecoration: 'none' }}>Blog</Link>
            <Link to="/company" onClick={() => setMobileOpen(false)} style={{ color: '#111113', textDecoration: 'none' }}>About</Link>
            <Link to="/signup" onClick={() => setMobileOpen(false)} style={{ color: '#111113', textDecoration: 'none', fontWeight: 600 }}>Sign up</Link>
          </div>
        )}
      </header>

      <main>
        {/* Hero */}
        <section className="rva-sec-white" style={{ padding: '72px 0 56px', borderBottom: '1px solid var(--border-light)' }}>
          <div className="rva-wrap">
            <div style={{ maxWidth: 780 }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 11.5,
                  fontWeight: 600,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                  color: '#5b21b6',
                  background: '#f5f3ff',
                  border: '1px solid #ddd6fe',
                  padding: '5px 12px',
                  borderRadius: 999,
                  marginBottom: 18,
                }}
              >
                <ShieldCheck size={14} />
                ROVAFLOW RELIABILITY · ESTABLISHED EARLY 2026
              </div>

              <h1 className="rva-h1" style={{ marginBottom: 16 }}>
                Financial books you can depend on, every single day.
                <span className="rva-h1-muted" style={{ display: 'block', marginTop: 6 }}>
                  Built in Lagos since early 2026 for real Nigerian business conditions.
                </span>
              </h1>

              <p style={{ fontSize: 16.5, color: 'var(--muted-light-bg)', lineHeight: 1.65, maxWidth: '64ch', margin: '0 0 28px' }}>
                When a bookkeeping app drops numbers, loses records during bad mobile data, or hides errors behind fake automation, trust breaks immediately. RovaFlow was built from the ground up with isolated cloud ledgers, read-only bank alert syncing, balanced double-entry accounting, and transparent Nigerian tax workflows.
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <Link to="/signup" className="rva-btn rva-btn-black">
                  Start with RovaFlow <ArrowRight size={15} />
                </Link>
                <Link to="/blog/are-bookkeeping-and-accounting-apps-safe-in-nigeria" className="rva-btn rva-btn-outline">
                  Read safety &amp; bank-sync guide
                </Link>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 8,
                  marginTop: 22,
                  paddingTop: 18,
                  borderTop: '1px solid #e4e4e7',
                  fontSize: 12.5,
                }}
              >
                {[
                  { href: '#track-record', label: 'Early 2026 Track Record' },
                  { href: '#architecture', label: 'Architecture Pillars' },
                  { href: '#module-safeguards', label: 'Module Safeguards' },
                  { href: '#service-matrix', label: 'Service Matrix & Governance' },
                  { href: '#recovery', label: 'Recovery & Comparison' },
                  { href: '#reliability-faq', label: 'FAQ & Disclosure' },
                ].map((anchor) => (
                  <a
                    key={anchor.href}
                    href={anchor.href}
                    style={{
                      padding: '5px 11px',
                      borderRadius: 999,
                      background: '#f4f4f6',
                      border: '1px solid #e4e4e7',
                      color: '#27272a',
                      textDecoration: 'none',
                      fontWeight: 500,
                    }}
                  >
                    {anchor.label}
                  </a>
                ))}
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 14,
                marginTop: 44,
              }}
            >
              {[
                { label: 'Founded', value: 'Early 2026', note: 'ROVA SOFTWARE LIMITED · Lagos' },
                { label: 'Bank Access Model', value: 'Read-Only', note: 'Zero online banking passwords or PINs' },
                { label: 'Accounting Engine', value: 'Double-Entry', note: 'Balanced debits, credits & liabilities' },
                { label: 'Data Portability', value: '100% Yours', note: 'Export CSV, Excel (.xlsx) & PDF anytime' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  style={{
                    padding: '18px 20px',
                    borderRadius: 14,
                    background: '#fafafa',
                    border: '1px solid #e4e4e7',
                  }}
                >
                  <div style={{ fontSize: 11.5, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#6b6f7a' }}>
                    {stat.label}
                  </div>
                  <div style={{ fontFamily: 'Instrument Sans, Geist, sans-serif', fontSize: 24, fontWeight: 700, color: '#111113', margin: '6px 0 4px' }}>
                    {stat.value}
                  </div>
                  <div style={{ fontSize: 13, color: '#52525b' }}>{stat.note}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Origin & Timeline */}
        <section id="track-record" className="rva-sec-black" style={{ padding: '68px 0' }}>
          <div className="rva-wrap">
            <div style={{ maxWidth: 720, marginBottom: 34 }}>
              <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#c4b5fd', marginBottom: 10 }}>
                Our Track Record
              </div>
              <h2 className="rva-h2" style={{ color: '#ffffff', marginBottom: 12 }}>
                We started in early 2026 with one rule: never lose a business owner&apos;s numbers.
              </h2>
              <p style={{ color: 'var(--muted-dark-bg)', fontSize: 15.5, lineHeight: 1.7, margin: 0 }}>
                We started in early 2026 after seeing Nigerian merchants, clinics, pharmacies, logistics teams, and freelancers struggle between damaged paper ledgers and foreign tools that ignore Nigerian banks and tax rules. Every release since has focused on accuracy, data durability, and clarity.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: 16,
              }}
            >
              {TIMELINE.map((item) => (
                <div
                  key={item.period}
                  style={{
                    padding: '24px 22px',
                    borderRadius: 16,
                    background: '#16161b',
                    border: '1px solid rgba(255,255,255,0.12)',
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#c4b5fd', marginBottom: 8 }}>
                    {item.period}
                  </div>
                  <h3 style={{ fontSize: 18, fontWeight: 600, color: '#ffffff', margin: '0 0 10px' }}>
                    {item.heading}
                  </h3>
                  <p style={{ fontSize: 14, color: 'var(--muted-dark-bg)', lineHeight: 1.65, margin: 0 }}>
                    {item.summary}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Architecture & Reliability Pillars */}
        <section id="architecture" className="rva-sec-white" style={{ padding: '72px 0' }}>
          <div className="rva-wrap">
            <div style={{ maxWidth: 680, marginBottom: 34 }}>
              <h2 className="rva-h2" style={{ marginBottom: 10 }}>
                How RovaFlow protects accuracy, security, and uptime
              </h2>
              <p style={{ color: 'var(--muted-light-bg)', fontSize: 15.5, margin: 0, lineHeight: 1.65 }}>
                Reliability in financial software means both system stability and accounting honesty—these six engineering safeguards run across every RovaFlow account.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                gap: 18,
              }}
            >
              {PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    style={{
                      padding: '24px 22px',
                      borderRadius: 14,
                      background: '#fafafa',
                      border: '1px solid #e4e4e7',
                    }}
                  >
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 10,
                        background: '#ffffff',
                        border: '1px solid #e4e4e7',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#111113',
                        marginBottom: 14,
                      }}
                    >
                      <Icon size={18} />
                    </div>
                    <h3 style={{ fontSize: 18, fontWeight: 600, color: '#111113', margin: '0 0 8px' }}>
                      {pillar.title}
                    </h3>
                    <p style={{ fontSize: 14, color: '#52525b', lineHeight: 1.65, margin: 0 }}>
                      {pillar.detail}
                    </p>
                  </div>
                );
              })}
            </div>

            <div
              style={{
                marginTop: 28,
                padding: '18px 22px',
                borderRadius: 14,
                background: '#f5f3ff',
                border: '1px solid #ddd6fe',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <RefreshCw size={18} color="#5b21b6" style={{ flexShrink: 0 }} />
                <span style={{ fontSize: 14, color: '#27272a', lineHeight: 1.55 }}>
                  <strong>Automatic Deployment Resilience:</strong> When RovaFlow ships live improvements, stale browser sessions automatically recover cleanly without crashing users onto blank screens.
                </span>
              </div>
              <Link to="/blog" style={{ fontSize: 13.5, fontWeight: 700, color: '#5b21b6', textDecoration: 'none', whiteSpace: 'nowrap' }}>
                Explore SME Guides <ArrowRight size={14} style={{ verticalAlign: 'middle' }} />
              </Link>
            </div>
          </div>
        </section>

        {/* Workflow-Level Operational Reliability (Black) */}
        <section id="module-safeguards" className="rva-sec-black" style={{ padding: '72px 0' }}>
          <div className="rva-wrap">
            <div style={{ maxWidth: 720, marginBottom: 34 }}>
              <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#c4b5fd', marginBottom: 10 }}>
                Module-by-Module Safeguards
              </div>
              <h2 className="rva-h2" style={{ color: '#ffffff', marginBottom: 12 }}>
                Built-in accuracy checks across every RovaFlow module
              </h2>
              <p style={{ color: 'var(--muted-dark-bg)', fontSize: 15.5, lineHeight: 1.65, margin: 0 }}>
                Software reliability is only half the story—financial reliability means every naira across banking, invoicing, payroll, and taxes adds up cleanly without silent errors.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
                gap: 18,
              }}
            >
              {WORKFLOW_SAFEGUARDS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.module}
                    style={{
                      padding: '24px 22px',
                      borderRadius: 16,
                      background: '#16161b',
                      border: '1px solid rgba(255,255,255,0.12)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 10,
                          background: 'rgba(196,181,253,0.12)',
                          border: '1px solid rgba(196,181,253,0.28)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#c4b5fd',
                          flexShrink: 0,
                        }}
                      >
                        <Icon size={17} />
                      </div>
                      <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#c4b5fd' }}>
                        {item.module}
                      </span>
                    </div>
                    <h3 style={{ fontSize: 18, fontWeight: 600, color: '#ffffff', margin: 0 }}>
                      {item.title}
                    </h3>
                    <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8, color: 'var(--muted-dark-bg)', fontSize: 13.8, lineHeight: 1.6 }}>
                      {item.points.map((pt) => (
                        <li key={pt}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Platform Component Matrix & Security Governance (White -> Black alternating via cards + clean layout) */}
        <section id="service-matrix" className="rva-sec-white" style={{ padding: '72px 0', borderBottom: '1px solid var(--border-light)' }}>
          <div className="rva-wrap">
            <div style={{ maxWidth: 740, marginBottom: 28 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: '#5b21b6', marginBottom: 8 }}>
                <Activity size={14} /> Platform Architecture &amp; Controls
              </div>
              <h2 className="rva-h2" style={{ marginBottom: 10 }}>
                Service coverage matrix &amp; data governance standards
              </h2>
              <p style={{ color: 'var(--muted-light-bg)', fontSize: 15.5, margin: 0, lineHeight: 1.65 }}>
                Every subsystem inside RovaFlow is designed around isolation, verifiable calculations, and zero credential custody.
              </p>
            </div>

            <div style={{ overflowX: 'auto', borderRadius: 14, border: '1px solid #e4e4e7', marginBottom: 42 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5, minWidth: 720 }}>
                <thead>
                  <tr style={{ background: '#f4f4f6', textAlign: 'left', color: '#111113' }}>
                    <th style={{ padding: '13px 16px', fontWeight: 700, borderBottom: '1px solid #e4e4e7' }}>Platform Component</th>
                    <th style={{ padding: '13px 16px', fontWeight: 600, borderBottom: '1px solid #e4e4e7' }}>What It Handles</th>
                    <th style={{ padding: '13px 16px', fontWeight: 600, borderBottom: '1px solid #e4e4e7' }}>Reliability &amp; Isolation Control</th>
                    <th style={{ padding: '13px 16px', fontWeight: 600, borderBottom: '1px solid #e4e4e7' }}>Verification Standard</th>
                  </tr>
                </thead>
                <tbody>
                  {SERVICE_COMPONENTS.map((comp) => (
                    <tr key={comp.subsystem} style={{ background: '#ffffff' }}>
                      <td style={{ padding: '13px 16px', fontWeight: 600, color: '#111113', borderBottom: '1px solid #e4e4e7' }}>{comp.subsystem}</td>
                      <td style={{ padding: '13px 16px', color: '#52525b', borderBottom: '1px solid #e4e4e7' }}>{comp.role}</td>
                      <td style={{ padding: '13px 16px', color: '#52525b', borderBottom: '1px solid #e4e4e7' }}>{comp.control}</td>
                      <td style={{ padding: '13px 16px', color: '#111113', fontWeight: 500, background: '#faf5ff', borderBottom: '1px solid #e4e4e7' }}>{comp.verification}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: 16,
              }}
            >
              {DATA_GOVERNANCE.map((gov) => {
                const Icon = gov.icon;
                return (
                  <div
                    key={gov.title}
                    style={{
                      padding: '22px 20px',
                      borderRadius: 14,
                      background: '#fafafa',
                      border: '1px solid #e4e4e7',
                    }}
                  >
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 10,
                        background: '#ffffff',
                        border: '1px solid #e4e4e7',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#5b21b6',
                        marginBottom: 12,
                      }}
                    >
                      <Icon size={18} />
                    </div>
                    <h3 style={{ fontSize: 16.5, fontWeight: 600, color: '#111113', margin: '0 0 8px' }}>
                      {gov.title}
                    </h3>
                    <p style={{ fontSize: 13.8, color: '#52525b', lineHeight: 1.65, margin: 0 }}>
                      {gov.detail}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Failure Recovery & Comparison Table */}
        <section id="recovery" className="rva-sec-white" style={{ padding: '72px 0' }}>
          <div className="rva-wrap">
            <div style={{ maxWidth: 700, marginBottom: 32 }}>
              <h2 className="rva-h2" style={{ marginBottom: 10 }}>
                What happens when things go wrong in real life?
              </h2>
              <p style={{ color: 'var(--muted-light-bg)', fontSize: 15.5, margin: 0, lineHeight: 1.65 }}>
                Devices break, power goes out, and teams change. RovaFlow is designed so real-world disruptions in Nigeria never erase your financial records.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: 16,
                marginBottom: 48,
              }}
            >
              {RECOVERY_SCENARIOS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.scenario}
                    style={{
                      padding: '22px 20px',
                      borderRadius: 14,
                      background: '#fafafa',
                      border: '1px solid #e4e4e7',
                    }}
                  >
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 10,
                        background: '#ffffff',
                        border: '1px solid #e4e4e7',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#5b21b6',
                        marginBottom: 12,
                      }}
                    >
                      <Icon size={18} />
                    </div>
                    <h3 style={{ fontSize: 16.5, fontWeight: 600, color: '#111113', margin: '0 0 8px' }}>
                      {item.scenario}
                    </h3>
                    <p style={{ fontSize: 13.8, color: '#52525b', lineHeight: 1.6, margin: 0 }}>
                      {item.protection}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Side-by-side Reliability Comparison */}
            <div style={{ marginBottom: 14 }}>
              <h3 style={{ fontFamily: 'Instrument Sans, Geist, sans-serif', fontSize: 22, fontWeight: 600, color: '#111113', margin: '0 0 6px' }}>
                How RovaFlow compares on day-to-day Nigerian reliability
              </h3>
              <p style={{ color: '#52525b', fontSize: 14.5, margin: '0 0 18px' }}>
                Comparing everyday dependability across paper notebooks, spreadsheets, foreign USD software, and RovaFlow.
              </p>
            </div>
            <div style={{ overflowX: 'auto', borderRadius: 14, border: '1px solid #e4e4e7' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5, minWidth: 680 }}>
                <thead>
                  <tr style={{ background: '#f4f4f6', textAlign: 'left', color: '#111113' }}>
                    <th style={{ padding: '13px 16px', fontWeight: 700, borderBottom: '1px solid #e4e4e7' }}>Reliability Area</th>
                    <th style={{ padding: '13px 16px', fontWeight: 600, borderBottom: '1px solid #e4e4e7' }}>Paper Books</th>
                    <th style={{ padding: '13px 16px', fontWeight: 600, borderBottom: '1px solid #e4e4e7' }}>Spreadsheets</th>
                    <th style={{ padding: '13px 16px', fontWeight: 600, borderBottom: '1px solid #e4e4e7' }}>Foreign USD Apps</th>
                    <th style={{ padding: '13px 16px', fontWeight: 700, borderBottom: '1px solid #e4e4e7', color: '#5b21b6' }}>RovaFlow</th>
                  </tr>
                </thead>
                <tbody>
                  {RELIABILITY_COMPARISON.map((row) => (
                    <tr key={row.area} style={{ background: '#ffffff' }}>
                      <td style={{ padding: '13px 16px', fontWeight: 600, color: '#111113', borderBottom: '1px solid #e4e4e7' }}>{row.area}</td>
                      <td style={{ padding: '13px 16px', color: '#52525b', borderBottom: '1px solid #e4e4e7' }}>{row.paper}</td>
                      <td style={{ padding: '13px 16px', color: '#52525b', borderBottom: '1px solid #e4e4e7' }}>{row.excel}</td>
                      <td style={{ padding: '13px 16px', color: '#52525b', borderBottom: '1px solid #e4e4e7' }}>{row.foreign}</td>
                      <td style={{ padding: '13px 16px', fontWeight: 600, color: '#111113', background: '#faf5ff', borderBottom: '1px solid #e4e4e7' }}>{row.rova}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Reliability FAQ */}
        <section id="reliability-faq" className="rva-sec-black" style={{ padding: '68px 0' }}>
          <div className="rva-wrap" style={{ maxWidth: 860 }}>
            <h2 className="rva-h2" style={{ color: '#ffffff', marginBottom: 10 }}>
              Common questions about RovaFlow reliability
            </h2>
            <p style={{ color: 'var(--muted-dark-bg)', fontSize: 15, margin: '0 0 28px' }}>
              Straightforward answers on how we started in early 2026, how your data is protected, and what happens offline.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {RELIABILITY_FAQS.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={faq.question}
                    style={{
                      borderRadius: 12,
                      border: '1px solid rgba(255,255,255,0.14)',
                      background: isOpen ? '#18181f' : '#121216',
                      overflow: 'hidden',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      style={{
                        width: '100%',
                        padding: '16px 20px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 14,
                        background: 'transparent',
                        border: 'none',
                        color: '#ffffff',
                        fontSize: 15,
                        fontWeight: 600,
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      <span>{faq.question}</span>
                      <ChevronDown
                        size={17}
                        style={{
                          flexShrink: 0,
                          transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                          transition: 'transform 0.15s ease',
                        }}
                      />
                    </button>
                    {isOpen && (
                      <div style={{ padding: '0 20px 18px', fontSize: 14, color: 'var(--muted-dark-bg)', lineHeight: 1.7 }}>
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div
              style={{
                marginTop: 28,
                padding: '22px 24px',
                borderRadius: 14,
                background: '#16161b',
                border: '1px solid rgba(255,255,255,0.14)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 16,
              }}
            >
              <div style={{ maxWidth: 520 }}>
                <div style={{ fontSize: 15.5, fontWeight: 600, color: '#ffffff' }}>
                  Need to verify a security control or report an issue?
                </div>
                <div style={{ fontSize: 13.5, color: 'var(--muted-dark-bg)', marginTop: 5, lineHeight: 1.6 }}>
                  Reach our Lagos team via WhatsApp (09138810246) or email <strong style={{ color: '#e4e4e7' }}>Officialrovabusiness@gmail.com</strong>. Full legal terms and privacy commitments live in our{' '}
                  <Link to="/privacy" style={{ color: '#c4b5fd', textDecoration: 'underline' }}>Privacy Policy</Link> and{' '}
                  <Link to="/terms" style={{ color: '#c4b5fd', textDecoration: 'underline' }}>Terms of Service</Link>.
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <a
                  href="mailto:Officialrovabusiness@gmail.com?subject=Security%20%26%20Reliability%20Inquiry%20-%20RovaFlow"
                  className="rva-btn"
                  style={{ borderColor: 'rgba(255,255,255,0.22)', color: '#ffffff' }}
                >
                  <Mail size={14} /> Report / Inquire
                </a>
                <Link to="/blog" className="rva-btn rva-btn-white">
                  Read SME Guides
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="rva-footer">
        <div className="rva-wrap">
          <div className="rva-footer-cta">
            <div>
              <h2 className="rva-h2" style={{ color: '#ffffff', maxWidth: '24ch', marginBottom: 8 }}>
                Clean books that never get lost.
              </h2>
              <p style={{ margin: 0, color: 'var(--muted-dark-bg)', fontSize: 15 }}>
                Start in two minutes with RovaFlow—trusted by Nigerian businesses since early 2026.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link to="/signup" className="rva-btn rva-btn-white">Start now</Link>
              <a
                href="https://wa.me/2349138810246?text=Hello%20ROVA%2C%20I%20have%20a%20question%20about%20reliability."
                target="_blank"
                rel="noreferrer"
                className="rva-btn"
                style={{ borderColor: 'rgba(255,255,255,0.2)', color: '#ffffff' }}
              >
                <MessageSquare size={15} />
                Chat on WhatsApp
              </a>
            </div>
          </div>

          <div className="rva-footer-legal" style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, width: '100%' }}>
              <span style={{ color: 'var(--muted-dark-bg)', fontSize: 13 }}>
                © 2026 ROVA SOFTWARE LIMITED. Started early 2026 in Lagos, Nigeria.
              </span>
              <div style={{ display: 'flex', gap: 18, fontSize: 13, flexWrap: 'wrap' }}>
                <Link to="/" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>Home</Link>
                <Link to="/company" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>About ROVA</Link>
                <Link to="/blog" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>Blog</Link>
                <Link to="/pricing" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>Pricing</Link>
                <Link to="/privacy" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>Privacy</Link>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
