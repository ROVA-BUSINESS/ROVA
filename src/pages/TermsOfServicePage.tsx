import { Link } from 'react-router-dom';
import LegalDocumentLayout, { type LegalSection } from '../components/legal/LegalDocumentLayout';

const TERMS_SECTIONS: LegalSection[] = [
  {
    number: '01',
    title: 'Agreement',
    content: (
      <>
        <p>Welcome to ROVA. These Terms of Service (&ldquo;Terms&rdquo;) govern your access to and use of the ROVA website, mobile applications, APIs, and related services provided by <strong>ROVA SOFTWARE LIMITED</strong> (collectively, the &ldquo;Services&rdquo;).</p>
        <p>By creating an account or using the Services, you agree to these Terms, our <Link to="/eula">End-User License Agreement (EULA)</Link>, our <Link to="/privacy">Privacy Policy</Link>, and our <Link to="/cookies">Cookie Policy</Link>.</p>
        <p style={{ fontWeight: 600, color: '#111113' }}>If you do not agree, do not use the Services.</p>
      </>
    ),
  },
  {
    number: '02',
    title: 'Eligibility',
    content: (
      <>
        <p>You must be at least 18 years old or otherwise legally capable of entering into a binding contract to use ROVA.</p>
        <p>If you are using ROVA on behalf of a business, you confirm that you are authorized to act on behalf of that business.</p>
      </>
    ),
  },
  {
    number: '03',
    title: 'Our Services',
    content: (
      <>
        <p>ROVA provides software that helps businesses:</p>
        <ul>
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
        <ul>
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
        <p>Subscription fees are non-refundable except where required by law or where ROVA expressly states otherwise.</p>
        <p>ROVA may change pricing with reasonable notice before the changes take effect.</p>
      </>
    ),
  },
  {
    number: '06',
    title: 'Third-Party Services',
    content: (
      <>
        <p>ROVA integrates with third-party providers such as payment processors, banks, and open banking services. Your use of those services is subject to their own terms and privacy policies.</p>
        <p>ROVA is not responsible for the availability, security, or performance of third-party services.</p>
      </>
    ),
  },
  {
    number: '07',
    title: 'AI Features',
    content: (
      <>
        <p>ROVA may use artificial intelligence to categorize transactions, generate reports, summarize financial information, and provide recommendations.</p>
        <p>AI-generated outputs are provided for informational purposes and should be reviewed before making financial, legal, or tax decisions.</p>
        <p style={{ fontWeight: 600, color: '#111113' }}>You remain responsible for verifying the accuracy of your records.</p>
      </>
    ),
  },
  {
    number: '08',
    title: 'Acceptable Use',
    content: (
      <>
        <p>You agree not to:</p>
        <ul>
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
        <p>You grant ROVA a limited license to process, store, and use your data solely to provide, improve, secure, and support the Services.</p>
        <p>
          ROVA will handle personal information in accordance with its{' '}
          <Link to="/privacy">Privacy Policy</Link> and, where processing customer employee or third-party personal data on behalf of your business, our{' '}
          <Link to="/dpa">Data Processing Agreement (DPA)</Link>.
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
        <p>These Terms do not grant you ownership of ROVA&apos;s intellectual property.</p>
      </>
    ),
  },
  {
    number: '11',
    title: 'Service Availability',
    content: (
      <>
        <p>We aim to provide reliable Services but do not guarantee uninterrupted or error-free operation.</p>
        <p>We may perform maintenance, upgrades, or emergency work that temporarily affects availability.</p>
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
        <p>Nothing in these Terms limits liability where such limitation is prohibited by law.</p>
      </>
    ),
  },
  {
    number: '14',
    title: 'Suspension and Termination',
    content: (
      <>
        <p>ROVA may suspend or terminate your account if:</p>
        <ul>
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
        <p>Material changes will be communicated through the website, application, or by email where appropriate.</p>
        <p>Continued use of the Services after the updated Terms take effect constitutes acceptance of the revised Terms.</p>
      </>
    ),
  },
  {
    number: '16',
    title: 'Governing Law',
    content: (
      <>
        <p>These Terms are governed by the laws of the Federal Republic of Nigeria.</p>
        <p>Any disputes arising from these Terms shall be subject to the jurisdiction of the competent courts of Nigeria, unless otherwise required by applicable law.</p>
      </>
    ),
  },
];

/**
 * Public Terms of Service page rendered with RovaFlow's shared legal document layout.
 */
export default function TermsOfServicePage() {
  return (
    <LegalDocumentLayout
      activePath="/terms"
      badge="Terms & Service Agreement"
      title="ROVA Terms of Service"
      effectiveDate="August 4, 2026"
      lastUpdated="December 19, 2026"
      subtitle="Commercial terms governing access to and use of RovaFlow accounting, invoicing, payroll, tax tools, and connected financial services."
      sections={TERMS_SECTIONS}
    />
  );
}
