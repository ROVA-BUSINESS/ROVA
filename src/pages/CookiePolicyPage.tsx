import { Link } from 'react-router-dom';
import LegalDocumentLayout, { type LegalSection } from '../components/legal/LegalDocumentLayout';

const STORAGE_ITEMS = [
  {
    name: 'sb-*-auth-token',
    type: 'Strictly Necessary (Cookie / Local Storage)',
    purpose: 'Maintains your authenticated Supabase user session, workspace security token, and safe sign-out state.',
    duration: 'Session / Refresh lifetime',
  },
  {
    name: 'rova-pwa-v9 / Service Worker Cache',
    type: 'Strictly Necessary (Cache API)',
    purpose: 'Caches core application shell and immutable static assets so pages and offline tools load instantly.',
    duration: 'Persistent until app update or browser cache clear',
  },
  {
    name: 'ROVA_QUERY_CACHE / Offline Queue',
    type: 'Strictly Necessary (Local Storage)',
    purpose: 'Stores recent read-only ledger snapshots and pending offline transactions locally until connectivity syncs.',
    duration: 'Persistent / Cleared on logout',
  },
  {
    name: 'UI & Preference Keys (theme, sidebar, workspace)',
    type: 'Functional Preference',
    purpose: 'Remembers your dark/light theme preference, active business workspace ID, and navigation layout state.',
    duration: 'Persistent until changed',
  },
  {
    name: 'Paystack & Mono Session Tokens',
    type: 'Third-Party Functional (When Triggered)',
    purpose: 'Used exclusively when you open the Paystack payment sheet or Mono open-banking connection modal.',
    duration: 'Transaction / Connection session',
  },
];

const COOKIE_SECTIONS: LegalSection[] = [
  {
    number: '01',
    title: 'What Are Cookies & Local Storage Technologies?',
    content: (
      <p>
        Cookies are small text files placed on your browser when you visit a website. Modern web applications like RovaFlow also rely on secure browser storage mechanisms&mdash;such as <strong>Local Storage</strong>, <strong>Session Storage</strong>, and <strong>Service Worker Caches</strong>&mdash;to keep you signed in, remember workspace settings, and let you record transactions reliably even over unstable mobile networks.
      </p>
    ),
  },
  {
    number: '02',
    title: 'How RovaFlow Uses Cookies & Browser Storage',
    content: (
      <>
        <p>We keep tracking minimal and purposeful. RovaFlow does <strong>not</strong> run third-party behavioral advertising networks or cross-site ad retargeting pixels inside the accounting application. Storage keys fall into three categories:</p>
        <ul>
          <li><strong>Strictly Necessary Authentication &amp; Offline Sync:</strong> Essential to keep your session authenticated, enforce multi-tenant workspace isolation, and store offline entries safely until synced.</li>
          <li><strong>Functional Preferences:</strong> Remembers your selected business branch/workspace, currency or UI preferences, and sidebar state.</li>
          <li><strong>Third-Party Payment &amp; Banking Widgets:</strong> Temporarily set by regulated partners (such as Paystack or Mono) only when you actively open a payment checkout or bank-linking flow.</li>
        </ul>
      </>
    ),
  },
  {
    number: '03',
    title: 'Cookie & Storage Inventory',
    content: (
      <div className="lg-table-wrap">
        <table className="lg-table">
          <thead>
            <tr>
              <th>Key / Identifier</th>
              <th>Category</th>
              <th>Purpose</th>
              <th>Retention</th>
            </tr>
          </thead>
          <tbody>
            {STORAGE_ITEMS.map((item) => (
              <tr key={item.name}>
                <td><code>{item.name}</code></td>
                <td>{item.type}</td>
                <td>{item.purpose}</td>
                <td>{item.duration}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ),
  },
  {
    number: '04',
    title: 'Managing or Clearing Cookies & Site Data',
    content: (
      <>
        <p>
          Most web browsers allow you to view, block, or delete cookies and site storage at any time through browser Settings (Privacy &amp; Security &rarr; Cookies and site data). Please note that blocking strictly necessary authentication tokens or local storage will prevent you from remaining signed in or using RovaFlow&rsquo;s offline bookkeeping queue.
        </p>
        <p>
          When you sign out of RovaFlow on a shared device, our authentication client clears active session tokens automatically. For more details on how personal information is handled, review our <Link to="/privacy">Privacy Policy</Link>.
        </p>
      </>
    ),
  },
  {
    number: '05',
    title: 'Updates to This Cookie Policy',
    content: (
      <p>
        ROVA SOFTWARE LIMITED may update this Cookie Policy if we introduce new storage keys, diagnostics, or third-party integrations. Material changes will be reflected by updating the &ldquo;Last Updated&rdquo; date at the top of this page.
      </p>
    ),
  },
];

/**
 * Public Cookie & Browser Storage Policy for RovaFlow.
 */
export default function CookiePolicyPage() {
  return (
    <LegalDocumentLayout
      activePath="/cookies"
      badge="Cookies & Local Storage"
      title="Cookie & Storage Policy"
      effectiveDate="August 4, 2026"
      lastUpdated="December 19, 2026"
      subtitle="Transparent breakdown of how RovaFlow uses essential authentication tokens, PWA offline caches, and preference storage."
      sections={COOKIE_SECTIONS}
    />
  );
}
