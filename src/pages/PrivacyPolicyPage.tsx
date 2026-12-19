import { Link } from 'react-router-dom';
import LegalDocumentLayout, { type LegalSection } from '../components/legal/LegalDocumentLayout';

const PRIVACY_SECTIONS: LegalSection[] = [
  {
    number: '01',
    title: 'Scope & Data Controller',
    content: (
      <>
        <p>
          This Privacy Policy explains how <strong>ROVA SOFTWARE LIMITED</strong> (&ldquo;ROVA&rdquo;, &ldquo;RovaFlow&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;, or &ldquo;our&rdquo;) collects, uses, stores, transfers, and protects personal data when you visit <strong>rovabusiness.com</strong>, use the RovaFlow web application, progressive web app (PWA), mobile application, or WhatsApp AI bookkeeping assistant.
        </p>
        <p>
          Where ROVA determines the purposes and means of processing (such as your account credentials, billing details, and workspace administration), ROVA SOFTWARE LIMITED acts as a <strong>Data Controller</strong> under the <strong>Nigeria Data Protection Act 2023 (NDPA)</strong> and, where applicable to residents of the EEA or UK, the <strong>GDPR / UK GDPR</strong>. Where you upload third-party employee, customer, or vendor records into your workspace, you act as the Data Controller and ROVA processes that data on your behalf as a <strong>Data Processor</strong> under our <Link to="/dpa">Data Processing Agreement (DPA)</Link>.
        </p>
      </>
    ),
  },
  {
    number: '02',
    title: 'Information We Collect',
    content: (
      <>
        <p>We collect only the information needed to operate, secure, and improve RovaFlow:</p>
        <ul>
          <li><strong>Account &amp; Profile Information:</strong> Full name, email address, phone number, business name, CAC/TIN registration details (if entered), role permissions, and password or OAuth identifiers.</li>
          <li><strong>Financial, Accounting &amp; Tax Records:</strong> Bank statements (PDF/CSV), transaction descriptions, invoices, receipts, customer/supplier directories, inventory items, fixed assets, journal entries, and statutory tax schedules (VAT, WHT, PAYE, CIT, PIT).</li>
          <li><strong>Payroll &amp; HR Data:</strong> Staff profiles, salary structures, pension/NHF/NSITF/ITF identifiers, and payslips uploaded or generated within your workspace.</li>
          <li><strong>Connected Integrations:</strong> Read-only bank feed metadata synced via <strong>Mono</strong> (with your explicit authorization), payment and payout webhook confirmations via <strong>Paystack</strong>, optional <strong>Gmail</strong> transaction-alert forwarding emails, and messages or voice notes sent to our <strong>WhatsApp</strong> AI channel.</li>
          <li><strong>Technical &amp; Usage Telemetry:</strong> IP address, browser/device type, operating system, session identifiers, error logs, and feature performance telemetry.</li>
        </ul>
      </>
    ),
  },
  {
    number: '03',
    title: 'Lawful Bases for Processing (NDPA 2023 & GDPR)',
    content: (
      <>
        <p>We rely on the following lawful bases to process personal data:</p>
        <ul>
          <li><strong>Contractual Necessity:</strong> To create and maintain your RovaFlow workspace, execute bookkeeping, invoicing, payroll, and bank reconciliation workflows, and deliver customer support.</li>
          <li><strong>Legal &amp; Statutory Obligation:</strong> To comply with Nigerian tax, corporate, accounting, anti-money-laundering, and regulatory record-keeping obligations (including statutory tax audit windows).</li>
          <li><strong>Consent:</strong> When you optionally connect Gmail bank-alert forwarding, Mono Open Banking feeds, WhatsApp AI channels, push notifications, or marketing communications. You may withdraw consent at any time without affecting prior lawful processing.</li>
          <li><strong>Legitimate Interests:</strong> To prevent fraud, enforce security, maintain service reliability, debug technical issues, and improve core product ergonomics in ways that do not override your fundamental privacy rights.</li>
        </ul>
      </>
    ),
  },
  {
    number: '04',
    title: 'How We Use Personal Information',
    content: (
      <>
        <p>Your information is used strictly to:</p>
        <ul>
          <li>Provide, personalize, and maintain RovaFlow&rsquo;s accounting, invoicing, inventory, payroll, and tax readiness features;</li>
          <li>Authenticate users, enforce multi-tenant workspace isolation, and process subscription payments;</li>
          <li>Automate transaction categorization, receipt OCR, counterparty grouping, and voice-to-bookkeeping workflows;</li>
          <li>Communicate transactional notices, security alerts, compliance reminders, and support responses;</li>
          <li>Monitor stability, prevent abuse or unauthorized access, and comply with enforceable legal requests.</li>
        </ul>
        <p>We do <strong>not</strong> sell, rent, or trade your personal or financial data to third-party data brokers or advertisers.</p>
      </>
    ),
  },
  {
    number: '05',
    title: 'Bank Connections, Payments & Google API Limited Use',
    content: (
      <>
        <p>
          <strong>Open Banking (Mono):</strong> When you link a bank account via Mono, ROVA receives read-only transaction history and balance snapshots authorized through Mono&rsquo;s regulated widget. ROVA never asks for or stores your online banking passwords or transaction PINs.
        </p>
        <p>
          <strong>Payments (Paystack):</strong> Subscription billing and customer invoice settlements are processed by Paystack in accordance with PCI-DSS standards. ROVA stores payment references and settlement status, not raw card numbers or CVV codes.
        </p>
        <p>
          <strong>Google Workspace / Gmail API Services:</strong> If you enable optional Gmail bank-alert ingestion, RovaFlow&rsquo;s use and transfer to any other app of information received from Google APIs will adhere to the <strong>Google API Services User Data Policy</strong>, including the <strong>Limited Use requirements</strong>. Gmail data is used solely to extract user-authorized bank/payment alerts into your ledger and is never used for advertising or shared with third-party data brokers.
        </p>
      </>
    ),
  },
  {
    number: '06',
    title: 'AI Features & Automated Processing',
    content: (
      <p>
        RovaFlow offers AI-assisted categorization, receipt extraction, bank statement parsing, and conversational financial insights. Inputs sent to AI features are processed strictly to return results to your workspace. We do not permit external AI model providers used via our commercial APIs to train public foundation models on your workspace financial records, and no legal or credit decisions having solely automated legal effect are made about you without human review controls inside your ledger.
      </p>
    ),
  },
  {
    number: '07',
    title: 'Third-Party Sub-Processors & Data Sharing',
    content: (
      <>
        <p>
          We share personal data only with vetted infrastructure and integration partners bound by confidentiality and data-processing obligations: cloud hosting and database providers (Supabase, Vercel), payment processors (Paystack), regulated open-banking partners (Mono), messaging/email providers (Meta WhatsApp Cloud API, Google Gmail APIs when enabled), and AI inference providers.
        </p>
        <p>
          A current list of sub-processors and processing safeguards is maintained in our <Link to="/dpa">Data Processing Agreement (DPA)</Link>. We may also disclose data where strictly required by Nigerian law, court order, or valid regulatory mandate.
        </p>
      </>
    ),
  },
  {
    number: '08',
    title: 'International Data Transfers & Safeguards',
    content: (
      <p>
        RovaFlow operates globally distributed cloud infrastructure (such as Supabase, Vercel, and integrated APIs), which means personal data originating in Nigeria, the EEA, or the UK may be processed in jurisdictions outside your country of residence. Whenever we transfer personal data internationally, ROVA implements appropriate safeguards required under the <strong>NDPA 2023</strong> (adequate protection assessments or binding contractual safeguards) and, where GDPR/UK GDPR applies, <strong>Standard Contractual Clauses (SCCs)</strong>, encryption in transit (TLS 1.2+) and at rest (AES-256), and strict workspace access controls.
      </p>
    ),
  },
  {
    number: '09',
    title: 'Data Security Measures',
    content: (
      <p>
        We implement technical and organizational safeguards including TLS encryption in transit, encrypted database storage at rest, row-level multi-tenant workspace isolation, role-based staff access permissions, audit trails on payroll and financial edits, and regular security reviews. While no internet service can guarantee absolute immunity, we maintain incident-response procedures to detect, investigate, and notify affected customers and regulators without undue delay where legally required.
      </p>
    ),
  },
  {
    number: '10',
    title: 'Data Retention Schedule (6-Year Standard)',
    content: (
      <>
        <p>We retain data only as long as necessary for the purpose collected and to satisfy statutory accounting obligations:</p>
        <ul>
          <li><strong>Financial, Accounting &amp; Tax Records:</strong> Retained for up to <strong>6 years</strong> from the relevant financial year to support statutory Nigerian tax and corporate audit obligations unless you initiate an earlier verified deletion request not restricted by law.</li>
          <li><strong>Active Account &amp; Profile Data:</strong> Retained for the lifetime of your active RovaFlow account.</li>
          <li><strong>Cancelled Accounts &amp; Deletion Requests:</strong> Following workspace closure or verified erasure request, active workspace data is queued for deletion or irreversible anonymization within <strong>30–90 days</strong> (subject to any mandatory legal hold or statutory retention requirement).</li>
          <li><strong>Security &amp; Audit Logs:</strong> Retained for security monitoring and fraud prevention for up to 12–24 months.</li>
        </ul>
      </>
    ),
  },
  {
    number: '11',
    title: 'Your Privacy Rights (NDPA 2023 & GDPR)',
    content: (
      <>
        <p>Subject to applicable data protection law (including the Nigeria Data Protection Act 2023 and GDPR/UK GDPR), you have the right to:</p>
        <ul>
          <li><strong>Right of Access:</strong> Request confirmation of whether we process your personal data and obtain a copy of it.</li>
          <li><strong>Right to Rectification:</strong> Request correction of inaccurate or incomplete personal information.</li>
          <li><strong>Right to Erasure (&ldquo;Right to be Forgotten&rdquo;):</strong> Request deletion of your personal data where no overriding legal retention requirement applies.</li>
          <li><strong>Right to Restrict or Object to Processing:</strong> Request limitation of processing or object to processing based on legitimate interests or direct marketing.</li>
          <li><strong>Right to Data Portability:</strong> Export your accounting, invoice, payroll, and ledger data in structured formats (CSV, Excel `.xlsx`, PDF).</li>
          <li><strong>Right to Withdraw Consent:</strong> Disconnect Mono, Gmail forwarding, or optional notifications at any time from Settings.</li>
          <li><strong>Right to Lodge a Complaint:</strong> File a complaint with the <strong>Nigeria Data Protection Commission (NDPC)</strong> or, for EEA/UK users, your local data protection supervisory authority.</li>
        </ul>
        <p>
          To exercise any right, email <a href="mailto:privacy@rovabusiness.com">privacy@rovabusiness.com</a> with the subject line &ldquo;Privacy Rights Request&rdquo;. We respond to verified requests within <strong>30 days</strong>.
        </p>
      </>
    ),
  },
  {
    number: '12',
    title: 'Cookies & Local Storage Technologies',
    content: (
      <p>
        RovaFlow uses essential authentication cookies, service worker caches, and local storage to keep you signed in, enable offline bookkeeping sync, and remember interface preferences. Full details on categories and browser controls are available in our <Link to="/cookies">Cookie Policy</Link>.
      </p>
    ),
  },
  {
    number: '13',
    title: "Children's Privacy",
    content: (
      <p>
        RovaFlow is built strictly for businesses, founders, and authorized adult personnel (18 years or older, or the age of majority in your jurisdiction). We do not knowingly collect personal information from minors. If you believe a minor has provided personal data to us, contact us immediately so we can delete it.
      </p>
    ),
  },
  {
    number: '14',
    title: 'Changes to This Policy & Contact',
    content: (
      <p>
        We may update this Privacy Policy to reflect product, regulatory, or sub-processor changes. Material updates will be posted on this page with an updated date and, where appropriate, notified inside the app or by email. For all privacy or Data Protection enquiries, contact <strong>ROVA SOFTWARE LIMITED (RC 9688357)</strong> at <a href="mailto:privacy@rovabusiness.com">privacy@rovabusiness.com</a> (or <a href="mailto:legal@rovabusiness.com">legal@rovabusiness.com</a>) or +2349138810246.
      </p>
    ),
  },
];

/**
 * Public Privacy Policy page aligned with NDPA 2023 and GDPR disclosure requirements.
 */
export default function PrivacyPolicyPage() {
  return (
    <LegalDocumentLayout
      activePath="/privacy"
      badge="Privacy & Data Protection"
      title="RovaFlow Privacy Policy"
      effectiveDate="August 4, 2026"
      lastUpdated="December 19, 2026"
      subtitle="How ROVA SOFTWARE LIMITED collects, secures, processes, and protects your business and personal information under the Nigeria Data Protection Act 2023 (NDPA) and GDPR standards."
      sections={PRIVACY_SECTIONS}
      contactTitle="Privacy & Data Protection Officer Contact"
      contactNote="Submit NDPA/GDPR data access, export, correction, or deletion requests directly to ROVA SOFTWARE LIMITED. Verified requests are processed within 30 days."
    />
  );
}
