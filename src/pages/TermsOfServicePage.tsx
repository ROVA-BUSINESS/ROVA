import { Link } from 'react-router-dom';
import { Mail, MessageSquare } from 'lucide-react';

export default function TermsOfServicePage() {
  const sections = [
    {
      number: '01',
      title: 'Agreement',
      content: (
        <>
          <p>Welcome to ROVA. These Terms of Service (&ldquo;Terms&rdquo;) govern your access to and use of the ROVA website, mobile applications, APIs, and related services (collectively, the &ldquo;Services&rdquo;).</p>
          <p style={{ marginTop: 12 }}>By creating an account or using the Services, you agree to these Terms.</p>
          <p style={{ marginTop: 12, fontWeight: 600, color: '#111113' }}>If you do not agree, do not use the Services.</p>
        </>
      ),
    },
    {
      number: '02',
      title: 'Eligibility',
      content: (
        <>
          <p>You must be at least 18 years old or otherwise legally capable of entering into a binding contract to use ROVA.</p>
          <p style={{ marginTop: 12 }}>If you are using ROVA on behalf of a business, you confirm that you are authorized to act on behalf of that business.</p>
        </>
      ),
    },
    {
      number: '03',
      title: 'Our Services',
      content: (
        <>
          <p>ROVA provides software that helps businesses:</p>
          <ul style={{ marginTop: 10, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              'Record income and expenses',
              'Manage inventory',
              'Create invoices and receipts',
              'Generate accounting reports',
              'Monitor cash flow',
              'Use AI-powered bookkeeping features',
              'Connect with approved third-party financial services',
            ].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p style={{ marginTop: 14, fontWeight: 600, color: '#111113' }}>
            ROVA provides software tools only. Unless expressly stated, ROVA is not a bank, payment processor, investment adviser, tax adviser, or accounting firm.
          </p>
        </>
      ),
    },
    {
      number: '04',
      title: 'User Accounts',
      content: (
        <>
          <p>You are responsible for:</p>
          <ul style={{ marginTop: 10, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              'Providing accurate information',
              'Keeping your password secure',
              'Maintaining the confidentiality of your account',
              'Promptly notifying ROVA of unauthorized access',
            ].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p style={{ marginTop: 14 }}>You are responsible for all activity that occurs under your account.</p>
        </>
      ),
    },
    {
      number: '05',
      title: 'Subscription and Payments',
      content: (
        <>
          <p>Some features require a paid subscription. By purchasing a subscription, you authorize the applicable payment provider to charge the selected payment method.</p>
          <p style={{ marginTop: 12 }}>Subscription fees are non-refundable except where required by law or where ROVA expressly states otherwise.</p>
          <p style={{ marginTop: 12 }}>ROVA may change pricing with reasonable notice before the changes take effect.</p>
        </>
      ),
    },
    {
      number: '06',
      title: 'Third-Party Services',
      content: (
        <>
          <p>ROVA integrates with third-party providers such as payment processors, banks, and open banking services. Your use of those services is subject to their own terms and privacy policies.</p>
          <p style={{ marginTop: 12 }}>ROVA is not responsible for the availability, security, or performance of third-party services.</p>
        </>
      ),
    },
    {
      number: '07',
      title: 'AI Features',
      content: (
        <>
          <p>ROVA may use artificial intelligence to categorize transactions, generate reports, summarize financial information, and provide recommendations.</p>
          <p style={{ marginTop: 12 }}>AI-generated outputs are provided for informational purposes and should be reviewed before making financial, legal, or tax decisions.</p>
          <p style={{ marginTop: 12, fontWeight: 600, color: '#111113' }}>You remain responsible for verifying the accuracy of your records.</p>
        </>
      ),
    },
    {
      number: '08',
      title: 'Acceptable Use',
      content: (
        <>
          <p>You agree not to:</p>
          <ul style={{ marginTop: 10, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              'Use ROVA for unlawful activities.',
              'Upload malicious software.',
              'Attempt unauthorized access to our systems.',
              'Reverse engineer or copy the platform except where permitted by law.',
              "Use the Services to commit fraud or infringe another person's rights.",
            ].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p style={{ marginTop: 14, fontWeight: 600, color: '#111113' }}>
            ROVA may suspend or terminate accounts that violate these Terms.
          </p>
        </>
      ),
    },
    {
      number: '09',
      title: 'Your Data',
      content: (
        <>
          <p>You retain ownership of the information you upload to ROVA.</p>
          <p style={{ marginTop: 12 }}>You grant ROVA a limited license to process, store, and use your data solely to provide, improve, secure, and support the Services.</p>
          <p style={{ marginTop: 12 }}>
            ROVA will handle personal information in accordance with its{' '}
            <Link to="/privacy" style={{ color: '#6d28d9', textDecoration: 'underline', fontWeight: 600 }}>
              Privacy Policy
            </Link>.
          </p>
        </>
      ),
    },
    {
      number: '10',
      title: 'Intellectual Property',
      content: (
        <>
          <p>The ROVA platform, software, trademarks, logos, designs, and content are owned by ROVA SOFTWARE LIMITED or its licensors and are protected by applicable intellectual property laws.</p>
          <p style={{ marginTop: 12 }}>These Terms do not grant you ownership of ROVA&apos;s intellectual property.</p>
        </>
      ),
    },
    {
      number: '11',
      title: 'Service Availability',
      content: (
        <>
          <p>We aim to provide reliable Services but do not guarantee uninterrupted or error-free operation.</p>
          <p style={{ marginTop: 12 }}>We may perform maintenance, upgrades, or emergency work that temporarily affects availability.</p>
        </>
      ),
    },
    {
      number: '12',
      title: 'Disclaimer',
      content: (
        <p>The Services are provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis to the extent permitted by applicable law. ROVA does not guarantee that the Services will meet every business requirement or that all AI-generated results will be error-free.</p>
      ),
    },
    {
      number: '13',
      title: 'Limitation of Liability',
      content: (
        <>
          <p>To the maximum extent permitted by law, ROVA SOFTWARE LIMITED, its directors, employees, and partners will not be liable for indirect, incidental, special, consequential, or punitive damages arising from your use of the Services.</p>
          <p style={{ marginTop: 12 }}>Nothing in these Terms limits liability where such limitation is prohibited by law.</p>
        </>
      ),
    },
    {
      number: '14',
      title: 'Suspension and Termination',
      content: (
        <>
          <p>ROVA may suspend or terminate your account if:</p>
          <ul style={{ marginTop: 10, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              'You violate these Terms.',
              'You use the Services illegally.',
              'Continued access poses a security risk.',
              'We are required to do so by law.',
            ].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p style={{ marginTop: 14 }}>You may stop using the Services and close your account at any time.</p>
        </>
      ),
    },
    {
      number: '15',
      title: 'Changes to These Terms',
      content: (
        <>
          <p>ROVA may update these Terms from time to time.</p>
          <p style={{ marginTop: 12 }}>Material changes will be communicated through the website, application, or by email where appropriate.</p>
          <p style={{ marginTop: 12 }}>Continued use of the Services after the updated Terms take effect constitutes acceptance of the revised Terms.</p>
        </>
      ),
    },
    {
      number: '16',
      title: 'Governing Law',
      content: (
        <>
          <p>These Terms are governed by the laws of the Federal Republic of Nigeria.</p>
          <p style={{ marginTop: 12 }}>Any disputes arising from these Terms shall be subject to the jurisdiction of the competent courts of Nigeria, unless otherwise required by applicable law.</p>
        </>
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
            <Link to="/privacy" style={{ fontSize: 14, fontWeight: 500, color: '#52525b', textDecoration: 'none' }}>Privacy</Link>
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
            Legal
          </div>
          <h1 style={{ fontFamily: "'Instrument Sans', 'Geist', sans-serif", fontSize: 'clamp(30px, 4vw, 44px)', fontWeight: 600, letterSpacing: '-0.03em', margin: '0 0 10px', color: '#111113' }}>
            Terms of Service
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

          {/* Contact Block */}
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
                Questions about these Terms?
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
                href="https://wa.me/2349138810246?text=Hello%20ROVA%2C%20I%20have%20a%20question%20about%20your%20Terms."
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
          <Link to="/privacy" style={{ color: '#52525b', textDecoration: 'underline' }}>Privacy Policy</Link>
        </p>
      </main>
    </div>
  );
}
