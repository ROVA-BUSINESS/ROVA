import { Link } from 'react-router-dom';
import LegalDocumentLayout, { type LegalSection } from '../components/legal/LegalDocumentLayout';

const EULA_SECTIONS: LegalSection[] = [
  {
    number: '01',
    title: 'Agreement & Scope',
    content: (
      <p>
        This End-User License Agreement (&ldquo;EULA&rdquo;) is a legal agreement between you (either an individual or a business entity, &ldquo;You&rdquo;) and <strong>ROVA SOFTWARE LIMITED</strong> (&ldquo;ROVA&rdquo;) governing your download, installation, access, and use of the <strong>RovaFlow</strong> web application, progressive web app (PWA), mobile application, offline sync client, and related documentation (collectively, the &ldquo;Software&rdquo;). By creating an account, installing, or using the Software, you agree to be bound by this EULA, our <Link to="/terms">Terms of Service</Link>, and our <Link to="/privacy">Privacy Policy</Link>.
      </p>
    ),
  },
  {
    number: '02',
    title: 'Grant of License',
    content: (
      <p>
        Subject to your timely payment of applicable subscription fees and compliance with this EULA and the Terms of Service, ROVA grants you a limited, revocable, non-exclusive, non-transferable, non-sublicensable license to access and run the Software solely for your internal business bookkeeping, invoicing, payroll, inventory, and financial management operations across your authorized devices and permitted workspace seats.
      </p>
    ),
  },
  {
    number: '03',
    title: 'License Restrictions',
    content: (
      <>
        <p>You agree that you will not, and will not permit any third party to:</p>
        <ul>
          <li>Copy, modify, adapt, translate, or create derivative works based on the Software or its user interface;</li>
          <li>Reverse engineer, decompile, disassemble, or attempt to derive the source code, algorithms, or database schema of the Software, except to the extent expressly permitted by mandatory law;</li>
          <li>Rent, lease, sell, sublicense, white-label, or commercially redistribute access to the Software as a service bureau outside your authorized organization;</li>
          <li>Circumvent subscription seat limits, role-based access controls, authentication checks, or security boundaries;</li>
          <li>Use automated scrapers, bots, or stress-testing tools against RovaFlow endpoints without written permission from ROVA;</li>
          <li>Remove or obscure copyright, trademark, or proprietary notices belonging to ROVA SOFTWARE LIMITED.</li>
        </ul>
      </>
    ),
  },
  {
    number: '04',
    title: 'Intellectual Property & Ownership',
    content: (
      <>
        <p>
          The Software is licensed, not sold. All right, title, and interest in and to RovaFlow&mdash;including source code, AI workflows, visual design, brand marks, and templates&mdash;remain the exclusive property of <strong>ROVA SOFTWARE LIMITED</strong> and its licensors.
        </p>
        <p>
          You retain 100% ownership of your business records, invoices, uploaded receipts, bank statements, payroll spreadsheets, and customer data entered into your workspace.
        </p>
      </>
    ),
  },
  {
    number: '05',
    title: 'Updates, Offline Sync & Availability',
    content: (
      <p>
        ROVA may periodically deploy bug fixes, security patches, tax rule updates, or feature improvements automatically to the web platform, service worker cache, and mobile builds. Certain features support offline transaction drafting queued locally on your device and synced automatically once connectivity resumes; you are responsible for maintaining periodic internet access so pending changes synchronize reliably.
      </p>
    ),
  },
  {
    number: '06',
    title: 'Mobile App Store Terms (Apple & Google Play)',
    content: (
      <>
        <p>If you download the RovaFlow mobile application from the Apple App Store or Google Play Store, you acknowledge that:</p>
        <ul>
          <li>This EULA is concluded strictly between you and <strong>ROVA SOFTWARE LIMITED</strong>, not Apple Inc. or Google LLC;</li>
          <li>Neither Apple nor Google has any obligation to furnish maintenance, technical support, warranty fulfillment, or legal claims handling relating to the Software;</li>
          <li>Your use of the mobile Software must also comply with the applicable App Store or Google Play Terms of Service and usage rules;</li>
          <li>For Apple iOS downloads, your license is limited to a non-transferable right to use the Software on Apple-branded devices owned or controlled by you under the Usage Rules in the Apple Media Services Terms and Conditions.</li>
        </ul>
      </>
    ),
  },
  {
    number: '07',
    title: 'Data Protection & Third-Party Services',
    content: (
      <p>
        Data collected and processed through the Software is governed by our <Link to="/privacy">Privacy Policy</Link> and, for business customer data, our <Link to="/dpa">Data Processing Agreement (DPA)</Link>. Integrations with third-party providers (such as Paystack, Mono, Gmail, and WhatsApp) are also subject to those providers&rsquo; respective terms and security controls.
      </p>
    ),
  },
  {
    number: '08',
    title: 'Term & Termination',
    content: (
      <p>
        This EULA remains effective until terminated by you or ROVA. ROVA may suspend or terminate your license immediately if you materially breach these terms, engage in fraudulent activity, or fail to pay overdue subscription fees after notice. Upon termination, you must cease using the Software and uninstall any local client copies; subject to our Terms of Service and 6-year statutory retention framework, you may export your accounting records prior to workspace closure.
      </p>
    ),
  },
  {
    number: '09',
    title: 'Disclaimer of Warranties & Limitation of Liability',
    content: (
      <p>
        To the maximum extent permitted by applicable law, the Software is provided on an &ldquo;AS IS&rdquo; and &ldquo;AS AVAILABLE&rdquo; basis. ROVA does not warrant that tax calculations, AI suggestions, or automated categorizations replace professional legal or chartered accounting review. In no event shall ROVA SOFTWARE LIMITED be liable for indirect, incidental, special, consequential, or punitive damages, or loss of profits or data, exceeding the total subscription fees actually paid by you to ROVA in the twelve (12) months preceding the claim.
      </p>
    ),
  },
  {
    number: '10',
    title: 'Governing Law & Dispute Resolution',
    content: (
      <p>
        This EULA is governed by and construed in accordance with the laws of the <strong>Federal Republic of Nigeria</strong>, without regard to conflict-of-law principles. Any dispute arising out of or relating to this EULA that cannot be resolved amicably within 30 days shall be submitted to the competent courts of Nigeria.
      </p>
    ),
  },
];

/**
 * Public End-User License Agreement (EULA) for RovaFlow web, PWA, and mobile software.
 */
export default function EulaPage() {
  return (
    <LegalDocumentLayout
      activePath="/eula"
      badge="Software License"
      title="End-User License Agreement (EULA)"
      effectiveDate="August 4, 2026"
      lastUpdated="December 19, 2026"
      subtitle="Software licensing terms, permitted usage scope, offline sync rules, intellectual property ownership, and mobile app store disclosures for RovaFlow."
      sections={EULA_SECTIONS}
    />
  );
}
