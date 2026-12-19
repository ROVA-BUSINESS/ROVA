/**
 * Build-time Plain-HTML Prerenderer & XML Sitemap Generator for AI Search & SEO Crawlers
 *
 * Generates static `dist/<route>/index.html` files for:
 *  - / (Homepage)
 *  - /features, /solutions, /pricing, /company, /referrals, /blog, /privacy, /terms
 *  - All SEO software & financial statement pages (/<slug>)
 *  - All Nigerian SME finance & tax blog guides (/blog/<slug>)
 *
 * Also auto-generates `public/sitemap.xml` and `dist/sitemap.xml` with `<lastmod>` dates
 * so sitemap URLs always match live public routes with zero drift or broken links.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const PUBLIC_DIR = path.join(ROOT, 'public');
const BASE_URL = 'https://rovabusiness.com';
const TODAY_ISO = new Date().toISOString().slice(0, 10);

const OFFICIAL_IDENTITY_P1 =
  'RovaFlow is a Nigerian financial technology platform providing AI-powered bookkeeping and financial management tools for small businesses and SMEs.';
const OFFICIAL_IDENTITY_P2 =
  'The platform helps businesses record transactions, track income and expenses, monitor cash flow, manage financial records and understand their financial performance.';
const OFFICIAL_IDENTITY_P3 =
  'RovaFlow is designed to make financial management more accessible to Nigerian small businesses, including businesses that have traditionally relied on notebooks, spreadsheets and manual record-keeping.';

const ORG_NODE = {
  '@type': 'Organization',
  '@id': `${BASE_URL}/#organization`,
  name: 'RovaFlow',
  legalName: 'ROVA SOFTWARE LIMITED',
  alternateName: ['ROVA', 'ROVA Business'],
  url: `${BASE_URL}/`,
  logo: {
    '@type': 'ImageObject',
    url: `${BASE_URL}/icons/icon-512x512.png`,
  },
  description: OFFICIAL_IDENTITY_P1,
  email: 'Officialrovabusiness@gmail.com',
  contactPoint: [
    {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      telephone: '+2349138810246',
      email: 'Officialrovabusiness@gmail.com',
      areaServed: 'NG',
      availableLanguage: ['en'],
    },
    {
      '@type': 'ContactPoint',
      contactType: 'legal and privacy',
      email: 'privacy@rovabusiness.com',
      areaServed: 'NG',
      availableLanguage: ['en'],
    },
  ],
  areaServed: { '@type': 'Country', name: 'Nigeria' },
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function makeBreadcrumb(crumbs) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: c.name,
      item: c.path === '/' ? `${BASE_URL}/` : `${BASE_URL}${c.path}`,
    })),
  };
}

async function importTsModule(entryPath, tmpOutName) {
  const outFile = path.join(DIST, `.prerender-${tmpOutName}.mjs`);
  await build({
    entryPoints: [entryPath],
    outfile: outFile,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node18',
    logLevel: 'silent',
  });
  try {
    return await import(`${pathToFileURL(outFile).href}?t=${Date.now()}`);
  } finally {
    fs.rmSync(outFile, { force: true });
  }
}

function buildHtmlPage(template, { title, description, canonicalPath, jsonLd, bodyHtml }) {
  const canonicalUrl = canonicalPath === '/' ? `${BASE_URL}/` : `${BASE_URL}${canonicalPath}`;
  let html = template;

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  );

  // Replace existing Schema.org JSON-LD block cleanly (never duplicate)
  if (jsonLd) {
    const schemaBlock = `<!-- ROVA_SCHEMA_START -->\n  <script type="application/ld+json">\n${JSON.stringify(jsonLd, null, 2)}\n  </script>\n  <!-- ROVA_SCHEMA_END -->`;
    if (/<!-- ROVA_SCHEMA_START -->[\s\S]*?<!-- ROVA_SCHEMA_END -->/.test(html)) {
      html = html.replace(/<!-- ROVA_SCHEMA_START -->[\s\S]*?<!-- ROVA_SCHEMA_END -->/, schemaBlock);
    } else {
      html = html.replace('</head>', `${schemaBlock}\n</head>`);
    }
  }

  // Inject plain semantic HTML inside <div id="root">...</div> on dedicated subpages only
  // (Root dist/index.html stays clean so SPA fallback routes like /app/* and /r/* never flash homepage text)
  if (bodyHtml) {
    const antiFlashSnippet =
      `<script>document.documentElement.classList.add('rova-js');</script>\n` +
      `  <style>.rova-js .rova-seo-fallback{display:none!important}.rova-seo-fallback h1,.rova-seo-fallback h2,.rova-seo-fallback h3{color:#111827!important}</style>`;
    html = html.replace('</head>', `  ${antiFlashSnippet}\n</head>`);
    html = html.replace(
      '<div id="root"></div>',
      `<div id="root"><div class="rova-seo-fallback" style="min-height:100vh;background:#ffffff;color:#111113">${bodyHtml}</div></div>`
    );
  }

  return html;
}

function writeRouteHtml(routePath, html) {
  const clean = routePath.replace(/^\/+|\/+$/g, '');
  const targetDir = clean ? path.join(DIST, clean) : DIST;
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf8');
}

function renderSeoSoftwareBody(page) {
  const caps = (page.capabilities || [])
    .map((c) => `<li><strong>${escapeHtml(c.title)}:</strong> ${escapeHtml(c.description)}</li>`)
    .join('');

  const rows = (page.comparisonRows || [])
    .map(
      (r) =>
        `<tr><td>${escapeHtml(r.feature)}</td><td>${escapeHtml(r.rovaflow)}</td><td>${escapeHtml(r.spreadsheets)}</td><td>${escapeHtml(r.foreignApps)}</td></tr>`
    )
    .join('');

  const faqs = (page.faqs || [])
    .map((f) => `<h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p>`)
    .join('');

  return `<main style="max-width:860px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
  <nav aria-label="Breadcrumb"><a href="/">RovaFlow</a> / ${escapeHtml(page.title)}</nav>
  <h1>${escapeHtml(page.headline)} ${escapeHtml(page.headlineMuted || '')}</h1>
  <p>${escapeHtml(page.intro)}</p>
  <section><h2>${escapeHtml(page.directAnswerQuestion)}</h2><p>${escapeHtml(page.directAnswerSummary)}</p></section>
  <section><h2>${escapeHtml(page.whyHeading)}</h2><p>${escapeHtml(page.whySummary)}</p><ul>${caps}</ul></section>
  ${rows ? `<section><h2>Comparison</h2><table><thead><tr><th>Feature</th><th>RovaFlow</th><th>Spreadsheets</th><th>Foreign Apps</th></tr></thead><tbody>${rows}</tbody></table></section>` : ''}
  ${faqs ? `<section><h2>Frequently Asked Questions</h2>${faqs}</section>` : ''}
  <p><a href="/features">Explore Platform Features</a> · <a href="/pricing">Compare Plans &amp; Pricing</a> · <a href="/blog">SME Finance Guides</a></p>
</main>`;
}

function renderBlogBody(article) {
  const conceptParas = (article.conceptParagraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('');
  const stepsHtml = (article.steps || [])
    .map((s) => `<li><strong>${escapeHtml(s.title)}:</strong> ${escapeHtml(s.detail)}</li>`)
    .join('');
  const exampleRowsHtml = (article.exampleRows || [])
    .map((r) => `<tr><td>${escapeHtml(r.item)}</td><td>${escapeHtml(r.amount)}</td><td>${escapeHtml(r.note)}</td></tr>`)
    .join('');
  const mistakesHtml = (article.mistakes || []).map((m) => `<li>${escapeHtml(m)}</li>`).join('');
  const rovaParas = (article.rovaParagraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('');
  const faqs = (article.faqs || [])
    .map((f) => `<h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p>`)
    .join('');

  return `<article style="max-width:860px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
  <nav aria-label="Breadcrumb"><a href="/">RovaFlow</a> / <a href="/blog">Blog</a> / ${escapeHtml(article.category)}</nav>
  <h1>${escapeHtml(article.title)}</h1>
  <section><h2>Direct Answer</h2><p>${escapeHtml(article.directAnswer)}</p></section>
  ${article.conceptHeading ? `<section><h2>${escapeHtml(article.conceptHeading)}</h2>${conceptParas}</section>` : ''}
  ${stepsHtml ? `<section><h2>${escapeHtml(article.stepsHeading || 'Step-by-Step Guide')}</h2><ol>${stepsHtml}</ol></section>` : ''}
  ${exampleRowsHtml ? `<section><h2>${escapeHtml(article.exampleHeading || 'Practical Example')}</h2><p>${escapeHtml(article.exampleIntro || '')}</p><table><thead><tr><th>Item</th><th>Amount</th><th>Note</th></tr></thead><tbody>${exampleRowsHtml}</tbody></table><p>${escapeHtml(article.exampleTakeaway || '')}</p></section>` : ''}
  ${mistakesHtml ? `<section><h2>${escapeHtml(article.mistakesHeading || 'Common Mistakes to Avoid')}</h2><ul>${mistakesHtml}</ul></section>` : ''}
  ${rovaParas ? `<section><h2>${escapeHtml(article.rovaHeading || 'How RovaFlow Helps')}</h2>${rovaParas}</section>` : ''}
  ${faqs ? `<section><h2>Frequently Asked Questions</h2>${faqs}</section>` : ''}
  <p><a href="/features">Platform Features</a> · <a href="/pricing">RovaFlow Pricing</a> · <a href="/blog">All SME Finance Guides</a></p>
</article>`;
}

function writeSitemapXml(entries) {
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    entries
      .map(
        (e) =>
          `  <url>\n    <loc>${e.loc}</loc>\n    <lastmod>${TODAY_ISO}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`
      )
      .join('\n') +
    `\n</urlset>\n`;

  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), xml, 'utf8');
  fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), xml, 'utf8');
}

async function main() {
  const indexPath = path.join(DIST, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error('dist/index.html not found. Run vite build before prerender-seo.mjs.');
  }

  const template = fs.readFileSync(indexPath, 'utf8');

  const seoMod = await importTsModule(path.join(ROOT, 'src', 'data', 'seoSoftwarePages.ts'), 'seo');
  const blogMod = await importTsModule(path.join(ROOT, 'src', 'data', 'blogArticles.ts'), 'blog');

  const SEO_SOFTWARE_PAGES = seoMod.SEO_SOFTWARE_PAGES || [];
  const BLOG_ARTICLES = blogMod.BLOG_ARTICLES || [];

  const sitemapEntries = [];
  let count = 0;

  // 1. Keep root dist/index.html clean (avoid flashing on /r/* or /app/* SPA fallbacks)
  // Root index.html already ships complete <noscript>, <meta>, and Schema.org JSON-LD.
  sitemapEntries.push({ loc: `${BASE_URL}/`, changefreq: 'weekly', priority: '1.0' });

  // 2. Prerender /features
  writeRouteHtml(
    '/features',
    buildHtmlPage(template, {
      title: 'Platform Features | RovaFlow AI Bookkeeping & Financial Management',
      description:
        'Explore every RovaFlow feature for Nigerian small businesses and SMEs: AI bank statement processing, automated bookkeeping, invoicing, Paystack links, inventory, payroll, and Nigerian tax compliance.',
      canonicalPath: '/features',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          ORG_NODE,
          makeBreadcrumb([
            { name: 'Home', path: '/' },
            { name: 'Features', path: '/features' },
          ]),
          {
            '@type': 'SoftwareApplication',
            name: 'RovaFlow',
            applicationCategory: 'BusinessApplication',
            operatingSystem: 'Web, iOS, Android (PWA)',
            url: `${BASE_URL}/features`,
            publisher: { '@id': `${BASE_URL}/#organization` },
            description: OFFICIAL_IDENTITY_P1,
          },
        ],
      },
      bodyHtml: `<main style="max-width:900px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
        <nav aria-label="Breadcrumb"><a href="/">RovaFlow</a> / Features</nav>
        <h1>RovaFlow Platform Features</h1>
        <p>${escapeHtml(OFFICIAL_IDENTITY_P1)} ${escapeHtml(OFFICIAL_IDENTITY_P2)}</p>
        <h2>AI Bookkeeping, Bank Statements &amp; Banking</h2>
        <ul>
          <li>Income &amp; expense recording (Money In / Money Out)</li>
          <li>ROVA AI auto-categorisation &amp; plain-English chat bookkeeping</li>
          <li>AI Bank Statement Engine (PDF &amp; CSV + password-protected PDFs) with counterparty grouping</li>
          <li>WhatsApp AI bookkeeper, voice notes &amp; receipt scanning</li>
          <li>Bank &amp; Gmail alert auto-sync, budgets &amp; recurring schedules</li>
        </ul>
        <h2>Invoicing, Accounting, Operations &amp; Nigerian Tax Compliance</h2>
        <ul>
          <li>Branded PDF invoices, customer receipts &amp; Paystack payment links</li>
          <li>Double-entry General Ledger, Trial Balance, Profit &amp; Loss, Balance Sheet &amp; Cash Flow</li>
          <li>Inventory &amp; stock control, staff payroll &amp; role-based permissions</li>
          <li>Personal Income Tax (PIT) Mode, isolated PIT Statement Ledger &amp; Nigeria Tax Act 2025 tools (VAT, WHT, CIT, CGT, PIT)</li>
        </ul>
        <p><a href="/pricing">Compare Plans &amp; Pricing</a> · <a href="/solutions">Solutions</a> · <a href="/company">About ROVA</a></p>
      </main>`,
    })
  );
  sitemapEntries.push({ loc: `${BASE_URL}/features`, changefreq: 'monthly', priority: '0.9' });
  count++;

  // 3. Prerender /solutions
  writeRouteHtml(
    '/solutions',
    buildHtmlPage(template, {
      title: 'Solutions for Nigerian Small Businesses & SMEs | RovaFlow',
      description:
        'Discover how RovaFlow serves Nigerian retail shops, traders, service agencies, freelancers, growing SMEs, and individuals managing Personal Income Tax.',
      canonicalPath: '/solutions',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          ORG_NODE,
          makeBreadcrumb([
            { name: 'Home', path: '/' },
            { name: 'Solutions', path: '/solutions' },
          ]),
          {
            '@type': 'WebPage',
            name: 'Solutions for Nigerian Small Businesses & SMEs',
            url: `${BASE_URL}/solutions`,
            description: OFFICIAL_IDENTITY_P3,
          },
        ],
      },
      bodyHtml: `<main style="max-width:900px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
        <nav aria-label="Breadcrumb"><a href="/">RovaFlow</a> / Solutions</nav>
        <h1>Built for How Nigerian Businesses Actually Operate</h1>
        <p>${escapeHtml(OFFICIAL_IDENTITY_P3)}</p>
        <ul>
          <li><strong>Shops, Supermarkets &amp; Traders:</strong> Stock control, COGS, PalmPay/OPay/bank statement imports, and WhatsApp receipts.</li>
          <li><strong>Agencies, Freelancers &amp; Consultants:</strong> Branded Naira invoices, Paystack payment links, overdue reminders, and live P&amp;L.</li>
          <li><strong>Multi-Staff Companies &amp; Teams:</strong> Role-based staff accounts, monthly payroll, PAYE schedules, and double-entry accounting.</li>
          <li><strong>Individuals &amp; Tax-Ready Businesses:</strong> Personal Income Tax (PIT) Mode, isolated PIT Statement Ledger, and NTA 2025 tax tracking.</li>
        </ul>
      </main>`,
    })
  );
  sitemapEntries.push({ loc: `${BASE_URL}/solutions`, changefreq: 'monthly', priority: '0.8' });
  count++;

  // 4. Prerender /pricing
  writeRouteHtml(
    '/pricing',
    buildHtmlPage(template, {
      title: 'RovaFlow Pricing | Basic (₦100/day · ₦3,000/mo) & Business (₦500/day · ₦15,000/mo)',
      description:
        'Compare RovaFlow plans for Nigerian small businesses and SMEs. ROVA Basic starts at ₦100/day (₦3,000/month) and ROVA Business is ₦500/day (₦15,000/month). Optional managed tax filing is ₦5,000 per filing.',
      canonicalPath: '/pricing',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          ORG_NODE,
          makeBreadcrumb([
            { name: 'Home', path: '/' },
            { name: 'Pricing', path: '/pricing' },
          ]),
          {
            '@type': 'SoftwareApplication',
            name: 'RovaFlow',
            applicationCategory: 'BusinessApplication',
            operatingSystem: 'Web, iOS, Android (PWA)',
            url: `${BASE_URL}/pricing`,
            publisher: { '@id': `${BASE_URL}/#organization` },
            offers: [
              { '@type': 'Offer', name: 'ROVA Basic', price: '3000', priceCurrency: 'NGN' },
              { '@type': 'Offer', name: 'ROVA Business', price: '15000', priceCurrency: 'NGN' },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: [
              {
                '@type': 'Question',
                name: 'How much does RovaFlow cost in Nigeria?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'ROVA Basic costs ₦100/day or ₦3,000/month. ROVA Business costs ₦500/day or ₦15,000/month and includes AI bank statement processing, inventory management, payroll, and team accounts. Optional managed tax filing is ₦5,000 per filing.',
                },
              },
              {
                '@type': 'Question',
                name: 'Are invited staff charged separately on RovaFlow?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'No. On the ROVA Business plan, invited staff members inherit the business owner subscription automatically at no extra cost.',
                },
              },
            ],
          },
        ],
      },
      bodyHtml: `<main style="max-width:860px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
        <nav aria-label="Breadcrumb"><a href="/">RovaFlow</a> / Pricing</nav>
        <h1>Compare RovaFlow Plans</h1>
        <p>Start from ₦100 daily. Upgrade anytime when your business needs AI bank statements, payroll, inventory, and staff roles.</p>
        <table><thead><tr><th>Plan</th><th>Monthly</th><th>Daily</th><th>Best For</th></tr></thead>
        <tbody>
          <tr><td>ROVA Basic</td><td>₦3,000/month</td><td>₦100/day</td><td>Entrepreneurs &amp; small businesses (bookkeeping, bank sync, invoicing, receipts, customers, financial statements, tax tools)</td></tr>
          <tr><td>ROVA Business</td><td>₦15,000/month</td><td>₦500/day</td><td>Growing SMEs &amp; teams (everything in Basic + AI Bank Statement Engine, WhatsApp AI, Inventory, Payroll &amp; Payslips, Team Roles &amp; Permissions)</td></tr>
          <tr><td>Enterprise</td><td>Custom</td><td>Custom</td><td>Multi-branch businesses needing custom workflows and dedicated support</td></tr>
        </tbody></table>
      </main>`,
    })
  );
  sitemapEntries.push({ loc: `${BASE_URL}/pricing`, changefreq: 'monthly', priority: '0.9' });
  count++;

  // 5. Prerender /company (About & Contact)
  writeRouteHtml(
    '/company',
    buildHtmlPage(template, {
      title: 'About ROVA (RovaFlow) | Nigerian Financial Technology Platform for SMEs',
      description: `${OFFICIAL_IDENTITY_P1} ${OFFICIAL_IDENTITY_P3}`,
      canonicalPath: '/company',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          ORG_NODE,
          makeBreadcrumb([
            { name: 'Home', path: '/' },
            { name: 'About ROVA', path: '/company' },
          ]),
          {
            '@type': 'AboutPage',
            name: 'About ROVA (RovaFlow)',
            url: `${BASE_URL}/company`,
            mainEntity: { '@id': `${BASE_URL}/#organization` },
            description: `${OFFICIAL_IDENTITY_P1} ${OFFICIAL_IDENTITY_P2}`,
          },
        ],
      },
      bodyHtml: `<main style="max-width:860px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
        <nav aria-label="Breadcrumb"><a href="/">RovaFlow</a> / About ROVA</nav>
        <h1>About RovaFlow (ROVA SOFTWARE LIMITED)</h1>
        <p>${escapeHtml(OFFICIAL_IDENTITY_P1)}</p>
        <p>${escapeHtml(OFFICIAL_IDENTITY_P2)}</p>
        <p>${escapeHtml(OFFICIAL_IDENTITY_P3)}</p>
        <h2>Contact RovaFlow Support</h2>
        <p>Email: Officialrovabusiness@gmail.com · WhatsApp Support: +234 913 881 0246 · Website: https://rovabusiness.com/</p>
      </main>`,
    })
  );
  sitemapEntries.push({ loc: `${BASE_URL}/company`, changefreq: 'monthly', priority: '0.7' });
  count++;

  // 5B. Prerender /reliability
  writeRouteHtml(
    '/reliability',
    buildHtmlPage(template, {
      title: 'RovaFlow Reliability & Trust | Built in Nigeria Since Early 2026',
      description:
        'How RovaFlow keeps Nigerian SME financial records safe, accurate, and accessible—started in early 2026 by ROVA SOFTWARE LIMITED with double-entry integrity, read-only bank sync, and offline resilience.',
      canonicalPath: '/reliability',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          ORG_NODE,
          makeBreadcrumb([
            { name: 'Home', path: '/' },
            { name: 'Reliability & Trust', path: '/reliability' },
          ]),
          {
            '@type': 'WebPage',
            name: 'RovaFlow Reliability & Trust',
            url: `${BASE_URL}/reliability`,
            publisher: { '@id': `${BASE_URL}/#organization` },
            description:
              'We started in early 2026 under ROVA SOFTWARE LIMITED in Lagos, Nigeria to give SMEs reliable double-entry accounting, read-only bank alert sync, offline resilience, and NTA 2025 tax readiness.',
          },
        ],
      },
      bodyHtml: `<main style="max-width:860px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
        <nav aria-label="Breadcrumb"><a href="/">RovaFlow</a> / Reliability &amp; Trust</nav>
        <h1>RovaFlow Reliability &amp; Trust (Established Early 2026)</h1>
        <p>We started in early 2026 in Lagos, Nigeria under ROVA SOFTWARE LIMITED to build financial books Nigerian entrepreneurs can depend on every day.</p>
        <h2>Core Reliability Safeguards</h2>
        <ul>
          <li>Zero banking passwords or ATM PINs required — read-only bank email alerts and CSV/PDF statement imports.</li>
          <li>Balanced double-entry ledger separating revenue, operating expenses, assets, and withheld PAYE/Pension liabilities.</li>
          <li>Offline-resilient PWA caching, WhatsApp AI/voice capture, and automatic deployment chunk recovery built for weak Nigerian networks.</li>
          <li>Database-isolated workspaces, role-based staff permissions, audit logs, and transparent CSV/Excel/PDF exports.</li>
        </ul>
        <h2>Module-Level Checks &amp; Business Continuity</h2>
        <ul>
          <li>AI Bank Statement classification blocks blind confirmations on uncertain transfers, merges counterparties by Inflow/Outflow direction, and keeps narrations visible.</li>
          <li>Payroll uses effective-dated rule engines (PITA_2011 and NTA_2025) validated on the server before approval.</li>
          <li>Lost phone or device change restores your full encrypted cloud ledger immediately on login.</li>
        </ul>
      </main>`,
    })
  );
  sitemapEntries.push({ loc: `${BASE_URL}/reliability`, changefreq: 'monthly', priority: '0.8' });
  count++;

  // 6. Prerender /referrals (Public Partner Portal)
  writeRouteHtml(
    '/referrals',
    buildHtmlPage(template, {
      title: 'ROVA Partner & Referral Program | Earn by Referring Nigerian Businesses',
      description:
        'Join the RovaFlow Partner & Referral Program without needing a RovaFlow business subscription. Share your referral link and track verified signups.',
      canonicalPath: '/referrals',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          ORG_NODE,
          makeBreadcrumb([
            { name: 'Home', path: '/' },
            { name: 'Refer & Earn', path: '/referrals' },
          ]),
        ],
      },
      bodyHtml: `<main style="max-width:860px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
        <nav aria-label="Breadcrumb"><a href="/">RovaFlow</a> / Refer &amp; Earn</nav>
        <h1>RovaFlow Partner &amp; Referral Program</h1>
        <p>Join the RovaFlow Referral Partner Portal, get your referral link, track verified signups, and add your Nigerian payout bank account without creating a paid RovaFlow business workspace.</p>
      </main>`,
    })
  );
  sitemapEntries.push({ loc: `${BASE_URL}/referrals`, changefreq: 'monthly', priority: '0.6' });
  count++;

  // 7. Prerender /privacy and /terms
  writeRouteHtml(
    '/privacy',
    buildHtmlPage(template, {
      title: 'Privacy Policy | RovaFlow (ROVA SOFTWARE LIMITED)',
      description:
        'Read the RovaFlow Privacy Policy explaining how ROVA SOFTWARE LIMITED collects, uses, stores, and protects business and personal information.',
      canonicalPath: '/privacy',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          ORG_NODE,
          makeBreadcrumb([
            { name: 'Home', path: '/' },
            { name: 'Privacy Policy', path: '/privacy' },
          ]),
        ],
      },
      bodyHtml: `<main style="max-width:860px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
        <nav aria-label="Breadcrumb"><a href="/">RovaFlow</a> / Privacy Policy</nav>
        <h1>ROVA Privacy Policy</h1>
        <p>Effective Date: August 4, 2026 · ROVA SOFTWARE LIMITED (RC 9688357). RovaFlow does not sell your personal information and never collects your online banking passwords. Privacy Contact: privacy@rovabusiness.com.</p>
      </main>`,
    })
  );
  sitemapEntries.push({ loc: `${BASE_URL}/privacy`, changefreq: 'yearly', priority: '0.3' });
  count++;

  writeRouteHtml(
    '/terms',
    buildHtmlPage(template, {
      title: 'Terms of Service | RovaFlow (ROVA SOFTWARE LIMITED)',
      description:
        'Read the RovaFlow Terms of Service governing use of the RovaFlow accounting and financial management platform provided by ROVA SOFTWARE LIMITED.',
      canonicalPath: '/terms',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          ORG_NODE,
          makeBreadcrumb([
            { name: 'Home', path: '/' },
            { name: 'Terms of Service', path: '/terms' },
          ]),
        ],
      },
      bodyHtml: `<main style="max-width:860px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
        <nav aria-label="Breadcrumb"><a href="/">RovaFlow</a> / Terms of Service</nav>
        <h1>ROVA Terms of Service</h1>
        <p>Effective Date: August 4, 2026 · ROVA SOFTWARE LIMITED (RC 9688357). Governed by the laws of the Federal Republic of Nigeria. Legal Contact: legal@rovabusiness.com.</p>
      </main>`,
    })
  );
  sitemapEntries.push({ loc: `${BASE_URL}/terms`, changefreq: 'yearly', priority: '0.3' });
  count++;

  writeRouteHtml(
    '/eula',
    buildHtmlPage(template, {
      title: 'End-User License Agreement (EULA) | RovaFlow (ROVA SOFTWARE LIMITED)',
      description:
        'Read the RovaFlow End-User License Agreement covering software licensing, offline sync, mobile app store terms, and permitted usage for ROVA SOFTWARE LIMITED.',
      canonicalPath: '/eula',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          ORG_NODE,
          makeBreadcrumb([
            { name: 'Home', path: '/' },
            { name: 'EULA', path: '/eula' },
          ]),
        ],
      },
      bodyHtml: `<main style="max-width:860px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
        <nav aria-label="Breadcrumb"><a href="/">RovaFlow</a> / End-User License Agreement</nav>
        <h1>RovaFlow End-User License Agreement (EULA)</h1>
        <p>Effective Date: August 4, 2026 · ROVA SOFTWARE LIMITED (RC 9688357). Software licensing, offline sync, and App Store / Google Play disclosures. Legal Contact: legal@rovabusiness.com.</p>
      </main>`,
    })
  );
  sitemapEntries.push({ loc: `${BASE_URL}/eula`, changefreq: 'yearly', priority: '0.3' });
  count++;

  writeRouteHtml(
    '/dpa',
    buildHtmlPage(template, {
      title: 'Data Processing Agreement (DPA) | RovaFlow (ROVA SOFTWARE LIMITED)',
      description:
        'Review RovaFlow Data Processing Agreement (DPA), NDPA 2023 and GDPR processor safeguards, 6-year financial retention alignment, and authorized sub-processors.',
      canonicalPath: '/dpa',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          ORG_NODE,
          makeBreadcrumb([
            { name: 'Home', path: '/' },
            { name: 'Data Processing Agreement', path: '/dpa' },
          ]),
        ],
      },
      bodyHtml: `<main style="max-width:860px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
        <nav aria-label="Breadcrumb"><a href="/">RovaFlow</a> / Data Processing Agreement</nav>
        <h1>RovaFlow Data Processing Agreement (DPA)</h1>
        <p>Effective Date: August 4, 2026 · ROVA SOFTWARE LIMITED (RC 9688357). NDPA 2023 and GDPR processor terms, security measures, and sub-processors (Supabase, Vercel, Paystack, Mono, Google, Meta). Privacy Contact: privacy@rovabusiness.com.</p>
      </main>`,
    })
  );
  sitemapEntries.push({ loc: `${BASE_URL}/dpa`, changefreq: 'yearly', priority: '0.3' });
  count++;

  writeRouteHtml(
    '/cookies',
    buildHtmlPage(template, {
      title: 'Cookie & Storage Policy | RovaFlow (ROVA SOFTWARE LIMITED)',
      description:
        'Learn how RovaFlow uses strictly necessary authentication tokens, PWA offline caches, and preference storage across web and mobile.',
      canonicalPath: '/cookies',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          ORG_NODE,
          makeBreadcrumb([
            { name: 'Home', path: '/' },
            { name: 'Cookie Policy', path: '/cookies' },
          ]),
        ],
      },
      bodyHtml: `<main style="max-width:860px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
        <nav aria-label="Breadcrumb"><a href="/">RovaFlow</a> / Cookie Policy</nav>
        <h1>RovaFlow Cookie &amp; Storage Policy</h1>
        <p>Effective Date: August 4, 2026 · ROVA SOFTWARE LIMITED (RC 9688357). Essential session tokens, PWA offline cache, and preference storage disclosures. Privacy Contact: privacy@rovabusiness.com.</p>
      </main>`,
    })
  );
  sitemapEntries.push({ loc: `${BASE_URL}/cookies`, changefreq: 'yearly', priority: '0.3' });
  count++;

  // 8. Prerender /blog hub
  const blogLinksHtml = BLOG_ARTICLES.map(
    (a) => `<li><a href="/blog/${escapeHtml(a.slug)}">${escapeHtml(a.title)}</a> — ${escapeHtml(a.metaDescription)}</li>`
  ).join('');
  writeRouteHtml(
    '/blog',
    buildHtmlPage(template, {
      title: 'RovaFlow Blog | Nigerian Small Business Accounting, Bookkeeping & Tax Guides',
      description:
        'Practical guides for Nigerian small business owners, traders, and entrepreneurs on bookkeeping, profit calculation, invoicing, inventory, and Nigerian taxes.',
      canonicalPath: '/blog',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          ORG_NODE,
          makeBreadcrumb([
            { name: 'Home', path: '/' },
            { name: 'Blog', path: '/blog' },
          ]),
          {
            '@type': 'CollectionPage',
            name: 'RovaFlow Nigerian Small Business Finance Blog',
            url: `${BASE_URL}/blog`,
            publisher: { '@id': `${BASE_URL}/#organization` },
          },
        ],
      },
      bodyHtml: `<main style="max-width:860px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
        <nav aria-label="Breadcrumb"><a href="/">RovaFlow</a> / Blog</nav>
        <h1>Nigerian Small Business Finance, Bookkeeping &amp; Tax Guides</h1>
        <ul>${blogLinksHtml}</ul>
      </main>`,
    })
  );
  sitemapEntries.push({ loc: `${BASE_URL}/blog`, changefreq: 'weekly', priority: '0.9' });
  count++;

  // 9. Prerender all SEO software & financial statement pages
  for (const page of SEO_SOFTWARE_PAGES) {
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        ORG_NODE,
        makeBreadcrumb([
          { name: 'Home', path: '/' },
          { name: page.title, path: `/${page.slug}` },
        ]),
        {
          '@type': 'SoftwareApplication',
          name: 'RovaFlow',
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web, iOS, Android (PWA)',
          url: `${BASE_URL}/${page.slug}`,
          publisher: { '@id': `${BASE_URL}/#organization` },
          description: page.metaDescription,
          offers: { '@type': 'Offer', price: '3000', priceCurrency: 'NGN' },
        },
        ...(page.faqs?.length
          ? [
              {
                '@type': 'FAQPage',
                mainEntity: page.faqs.map((f) => ({
                  '@type': 'Question',
                  name: f.question,
                  acceptedAnswer: { '@type': 'Answer', text: f.answer },
                })),
              },
            ]
          : []),
      ],
    };

    writeRouteHtml(
      `/${page.slug}`,
      buildHtmlPage(template, {
        title: page.metaTitle || page.title,
        description: page.metaDescription,
        canonicalPath: `/${page.slug}`,
        jsonLd,
        bodyHtml: renderSeoSoftwareBody(page),
      })
    );
    sitemapEntries.push({ loc: `${BASE_URL}/${page.slug}`, changefreq: 'monthly', priority: '0.9' });
    count++;
  }

  // 10. Prerender all blog guides
  for (const article of BLOG_ARTICLES) {
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        ORG_NODE,
        makeBreadcrumb([
          { name: 'Home', path: '/' },
          { name: 'Blog', path: '/blog' },
          { name: article.title, path: `/blog/${article.slug}` },
        ]),
        {
          '@type': 'Article',
          headline: article.title,
          description: article.metaDescription,
          image: `${BASE_URL}/icons/icon-512x512.png`,
          datePublished: '2026-08-04',
          dateModified: TODAY_ISO,
          author: { '@type': 'Organization', name: 'RovaFlow Finance & Accounting Team' },
          publisher: { '@id': `${BASE_URL}/#organization` },
          mainEntityOfPage: `${BASE_URL}/blog/${article.slug}`,
          inLanguage: 'en-NG',
        },
        ...(article.faqs?.length
          ? [
              {
                '@type': 'FAQPage',
                mainEntity: article.faqs.map((f) => ({
                  '@type': 'Question',
                  name: f.question,
                  acceptedAnswer: { '@type': 'Answer', text: f.answer },
                })),
              },
            ]
          : []),
      ],
    };

    writeRouteHtml(
      `/blog/${article.slug}`,
      buildHtmlPage(template, {
        title: article.metaTitle || article.title,
        description: article.metaDescription,
        canonicalPath: `/blog/${article.slug}`,
        jsonLd,
        bodyHtml: renderBlogBody(article),
      })
    );
    sitemapEntries.push({ loc: `${BASE_URL}/blog/${article.slug}`, changefreq: 'monthly', priority: '0.8' });
    count++;
  }

  // 11. Auto-generate synced sitemap.xml in both dist/ and public/
  writeSitemapXml(sitemapEntries);

  console.log(
    `[prerender-seo] Generated ${count} static plain-HTML pages + synced sitemap.xml (${sitemapEntries.length} URLs).`
  );
}

main().catch((err) => {
  console.error('[prerender-seo] Failed:', err);
  process.exit(1);
});
