import { Link } from 'react-router-dom';
import { Mail, MessageSquare } from 'lucide-react';

export default function PrivacyPolicyPage() {
  const sections = [
    {
      number: '01',
      title: 'Introduction',
      content: (
        <>
          <p>Welcome to ROVA. ROVA is an AI-powered accounting and business management platform designed to help businesses manage invoices, inventory, expenses, payments, and financial records.</p>
          <p style={{ marginTop: 12 }}>Your privacy is important to us. This Privacy Policy explains how we collect, use, store, and protect your information.</p>
        </>
      ),
    },
    {
      number: '02',
      title: 'Information We Collect',
      content: (
        <>
          <p>We may collect:</p>
          <ul style={{ marginTop: 10, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              'Full name', 'Email address', 'Phone number', 'Business name', 'Business address',
              'User account credentials', 'Accounting records', 'Sales and purchase transactions',
              'Inventory information', 'Invoice and receipt data', 'Device information',
              'IP address', 'Browser information', 'Usage analytics',
            ].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p style={{ marginTop: 14 }}>With your permission, we may also receive financial transaction information through secure third-party providers such as open banking services.</p>
          <p style={{ marginTop: 10, fontWeight: 600, color: '#111113' }}>ROVA does not collect your online banking passwords.</p>
        </>
      ),
    },
    {
      number: '03',
      title: 'Google API & OAuth Disclosures',
      content: (
        <>
          <p style={{ fontWeight: 600, color: '#111113' }}>Gmail OAuth Synchronization Scopes &amp; Security</p>
          <p style={{ marginTop: 10 }}>ROVA offers an optional feature that synchronizes with your Google account via OAuth. By linking your Google Account, you grant ROVA permission to read emails matching specific transaction patterns (such as receipt confirmations, bank alerts, and invoices) from your designated corporate mailbox.</p>
          <ul style={{ marginTop: 10, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <li><strong style={{ color: '#111113' }}>Minimal Scope Access:</strong> We request the minimum OAuth scope (<code>https://www.googleapis.com/auth/gmail.readonly</code>) necessary to read bank transaction alert emails from user-selected Nigerian bank senders.</li>
            <li><strong style={{ color: '#111113' }}>Data Accessed &amp; Used:</strong> ROVA accesses only read-only email metadata and message bodies matching your configured bank sender addresses to extract transaction amount, debit/credit type, date, reference, and account balance into your accounting ledger.</li>
            <li><strong style={{ color: '#111113' }}>Limited Use Compliance:</strong> The use of raw or derived user data received from Google Workspace APIs will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy#key-requirements" target="_blank" rel="noreferrer" style={{ color: '#6d28d9', textDecoration: 'underline' }}>Google API Services User Data Policy</a>, including the Limited Use requirements.</li>
            <li><strong style={{ color: '#111113' }}>AI/ML Model Training Restrictions:</strong> ROVA does not use raw or aggregated/anonymized data obtained from Google Workspace APIs (including Gmail) to develop, improve, or train generalized AI/ML models, nor do we transfer such data to third-party AI/ML services for model training.</li>
            <li><strong style={{ color: '#111113' }}>No Third-Party Distribution:</strong> We strictly do not share, sell, or rent any data fetched from Google APIs with marketing channels, ad networks, or data brokers, and we do not use it for targeted advertising or lending purposes.</li>
            <li><strong style={{ color: '#111113' }}>Data Protection, Retention &amp; Deletion:</strong> Gmail OAuth refresh tokens are encrypted at rest and used solely for automated bookkeeping sync. You can disconnect your Google Account inside ROVA Settings or revoke access via Google&apos;s Third-party Apps permissions page at any time; disconnecting deletes the stored OAuth token and stops all Gmail access, and you may request deletion of imported records at any time.</li>
          </ul>
        </>
      ),
    },
    {
      number: '04',
      title: 'Bank Sync Disclosures (Mono Integration)',
      content: (
        <>
          <p>To display a unified operational dashboard, ROVA integrates with bank aggregation protocols (such as Mono.co).</p>
          <ul style={{ marginTop: 10, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <li><strong style={{ color: '#111113' }}>Read-Only Transaction Pulls:</strong> Bank credentials are never saved or stored directly by ROVA. All connections are routed through the secure, licensed aggregation partner (Mono), which provides read-only token keys.</li>
            <li><strong style={{ color: '#111113' }}>Bookkeeping Automation:</strong> Synced banking data is solely used to automate double-entry bookkeeping ledger logs, map profit and loss charts, and flag pending invoices.</li>
          </ul>
        </>
      ),
    },
    {
      number: '05',
      title: 'How We Use Your Information',
      content: (
        <>
          <p>We use your information to:</p>
          <ul style={{ marginTop: 10, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              'Create and manage your account',
              'Generate invoices and receipts',
              'Maintain accounting records',
              'Produce financial reports',
              'Provide AI-powered bookkeeping assistance',
              'Improve our services',
              'Prevent fraud',
              'Protect user accounts',
              'Comply with legal obligations',
            ].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </>
      ),
    },
    {
      number: '06',
      title: 'Sharing Information',
      content: (
        <>
          <p style={{ fontWeight: 600, color: '#111113' }}>We do not sell your personal information.</p>
          <p style={{ marginTop: 10 }}>We may share information with:</p>
          <ul style={{ marginTop: 10, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              'Payment service providers',
              'Banking integration partners',
              'Cloud hosting providers',
              'Analytics providers',
              'Government authorities where legally required',
            ].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p style={{ marginTop: 12 }}>All partners are expected to maintain appropriate security standards.</p>
        </>
      ),
    },
    {
      number: '07',
      title: 'Data Security',
      content: (
        <>
          <p>We use reasonable technical and organizational measures to protect your information, including:</p>
          <ul style={{ marginTop: 10, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              'Encryption where appropriate',
              'Secure authentication',
              'Access controls',
              'Secure cloud infrastructure',
              'Continuous monitoring',
            ].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p style={{ marginTop: 12 }}>No system is completely secure, but we continuously improve our security practices.</p>
        </>
      ),
    },
    {
      number: '08',
      title: 'Data Retention',
      content: (
        <p>We retain your information only as long as necessary to provide our services, comply with legal obligations, resolve disputes, and enforce our agreements.</p>
      ),
    },
    {
      number: '09',
      title: 'Your Rights',
      content: (
        <>
          <p>Depending on applicable law, you may have the right to:</p>
          <ul style={{ marginTop: 10, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              'Access your information',
              'Correct inaccurate information',
              'Request deletion of your information',
              'Withdraw consent where applicable',
              'Request a copy of your data',
            ].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </>
      ),
    },
    {
      number: '10',
      title: 'Cookies',
      content: (
        <p>ROVA uses cookies and similar technologies to improve user experience, maintain secure sessions, analyze website performance, and remember preferences.</p>
      ),
    },
    {
      number: '11',
      title: "Children's Privacy",
      content: (
        <p>ROVA is intended for businesses and individuals who are legally permitted to use our services. We do not knowingly collect personal information from children.</p>
      ),
    },
    {
      number: '12',
      title: 'Changes to this Policy',
      content: (
        <p>We may update this Privacy Policy from time to time. Significant changes will be communicated through our website or application.</p>
      ),
    },
  ];

  return (
    <div style={{ minHeight: '100vh', background: '#ffffff', color: '#111113', fontFamily: "'Geist', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif", WebkitFontSmoothing: 'antialiased' }}>
      {/* Top White Nav */}
      <nav style={{
        height: 68, background: 'rgba(255,255,255,0.96)', backdropFilter: 'blur(12px)',
        borderBottom: '1px solid #e4e4e7', position: 'sticky', top: 0, zIndex: 60,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <div style={{ width: '100%', maxWidth: 1180, padding: '0 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 9, textDecoration: 'none' }}>
            <img src="/rova-logo-transparent.png" alt="RovaFlow" style={{ width: 26, height: 26, objectFit: 'contain' }} />
            <span style={{ fontFamily: "'Instrument Sans', 'Geist', sans-serif", fontSize: 20, fontWeight: 600, color: '#111113', letterSpacing: '-0.03em' }}>
              rova<span style={{ fontWeight: 400, color: '#6b6f7a' }}>flow</span>
            </span>
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <Link to="/features" style={{ fontSize: 14, fontWeight: 500, color: '#52525b', textDecoration: 'none' }}>Features</Link>
            <Link to="/pricing" style={{ fontSize: 14, fontWeight: 500, color: '#52525b', textDecoration: 'none' }}>Pricing</Link>
            <Link to="/terms" style={{ fontSize: 14, fontWeight: 500, color: '#52525b', textDecoration: 'none' }}>Terms</Link>
            <Link to="/signup" style={{ padding: '8px 16px', borderRadius: 8, background: '#111113', color: '#ffffff', fontSize: 13.5, fontWeight: 600, textDecoration: 'none' }}>
              Get started
            </Link>
          </div>
        </div>
      </nav>

      {/* Editorial Header */}
      <header style={{ borderBottom: '1px solid #e4e4e7', padding: '64px 24px 48px', background: '#fafafa' }}>
        <div style={{ maxWidth: 820, margin: '0 auto' }}>
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#6d28d9', marginBottom: 12 }}>
            Privacy &amp; Data Protection
          </div>
          <h1 style={{ fontFamily: "'Instrument Sans', 'Geist', sans-serif", fontSize: 'clamp(30px, 4vw, 44px)', fontWeight: 600, letterSpacing: '-0.03em', margin: '0 0 10px', color: '#111113' }}>
            Privacy Policy
          </h1>
          <p style={{ color: '#52525b', fontSize: 14.5, margin: 0 }}>
            Effective Date: <strong style={{ color: '#111113' }}>August 4, 2026</strong> · ROVA SOFTWARE LIMITED
          </p>
        </div>
      </header>

      {/* Sections */}
      <main style={{ maxWidth: 820, margin: '0 auto', padding: '44px 24px 84px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {sections.map((section) => (
            <section key={section.number} style={{
              background: '#ffffff',
              border: '1px solid #e4e4e7',
              borderRadius: 12,
              padding: '26px 28px',
            }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 12 }}>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: '#6d28d9', fontFamily: "'Space Grotesk', monospace" }}>
                  {section.number}
                </span>
                <h2 style={{ fontFamily: "'Instrument Sans', 'Geist', sans-serif", fontSize: 18, fontWeight: 600, margin: 0, color: '#111113', letterSpacing: '-0.015em' }}>
                  {section.title}
                </h2>
              </div>
              <div style={{ fontSize: 14.5, lineHeight: 1.75, color: '#3f3f46' }}>
                {section.content}
              </div>
            </section>
          ))}

          {/* Contact Section */}
          <div style={{
            background: '#0a0a0c',
            color: '#ffffff',
            borderRadius: 12,
            padding: '28px 32px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 16,
          }}>
            <div>
              <div style={{ fontFamily: "'Instrument Sans', 'Geist', sans-serif", fontSize: 18, fontWeight: 600, marginBottom: 4 }}>
                13 · Contact Us
              </div>
              <div style={{ fontSize: 13.5, color: '#a1a1aa' }}>
                ROVA SOFTWARE LIMITED · Officialrovabusiness@gmail.com · 09138810246
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <a
                href="mailto:Officialrovabusiness@gmail.com"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 16px', borderRadius: 8, background: '#ffffff', color: '#111113', fontSize: 13.5, fontWeight: 600, textDecoration: 'none' }}
              >
                <Mail size={14} /> Email us
              </a>
              <a
                href="https://wa.me/2349138810246?text=Hello%20ROVA%2C%20I%20have%20a%20privacy%20question."
                target="_blank"
                rel="noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 16px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.22)', color: '#ffffff', fontSize: 13.5, fontWeight: 600, textDecoration: 'none' }}
              >
                <MessageSquare size={14} /> WhatsApp Support
              </a>
            </div>
          </div>
        </div>

        <p style={{ textAlign: 'center', marginTop: 40, fontSize: 12.5, color: '#71717a' }}>
          © 2026 ROVA SOFTWARE LIMITED. All rights reserved. ·{' '}
          <Link to="/terms" style={{ color: '#52525b', textDecoration: 'underline' }}>Terms of Service</Link>
        </p>
      </main>
    </div>
  );
}
