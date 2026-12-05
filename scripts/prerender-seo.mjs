/**
 * Build-time Plain-HTML Prerenderer for AI Search & SEO Crawlers (GEO)
 *
 * Generates static `dist/<route>/index.html` files for:
 *  - /pricing
 *  - /blog
 *  - All 13 SEO software pages (/<slug>)
 *  - All 25 Nigerian SME finance & tax blog guides (/blog/<slug>)
 *
 * Non-JS crawlers (OAI-SearchBot, PerplexityBot, Bingbot, ClaudeBot, Googlebot)
 * receive complete semantic HTML + canonical tags + JSON-LD Schema directly in HTML,
 * while human browsers seamlessly mount the full interactive Vite React app.
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const BASE_URL = 'https://rovabusiness.com';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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
  const canonicalUrl = `${BASE_URL}${canonicalPath}`;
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

  if (jsonLd) {
    const schemaTag = `<script type="application/ld+json">\n${JSON.stringify(jsonLd)}\n</script>\n</head>`;
    html = html.replace('</head>', schemaTag);
  }

  // Inject plain semantic HTML inside <div id="root">...</div> so non-JS AI crawlers read full content
  html = html.replace(
    '<div id="root"></div>',
    `<div id="root">${bodyHtml}</div>`
  );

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
  <p><a href="/">RovaFlow</a> / ${escapeHtml(page.title)}</p>
  <h1>${escapeHtml(page.headline)} ${escapeHtml(page.headlineMuted || '')}</h1>
  <p>${escapeHtml(page.intro)}</p>
  <section><h2>${escapeHtml(page.directAnswerQuestion)}</h2><p>${escapeHtml(page.directAnswerSummary)}</p></section>
  <section><h2>${escapeHtml(page.whyHeading)}</h2><p>${escapeHtml(page.whySummary)}</p><ul>${caps}</ul></section>
  ${rows ? `<section><h2>Comparison</h2><table><thead><tr><th>Feature</th><th>RovaFlow</th><th>Spreadsheets</th><th>Foreign Apps</th></tr></thead><tbody>${rows}</tbody></table></section>` : ''}
  ${faqs ? `<section><h2>Frequently Asked Questions</h2>${faqs}</section>` : ''}
</main>`;
}

function renderBlogBody(article) {
  const sections = (article.sections || [])
    .map((s) => {
      const paras = (s.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('');
      const bullets = s.bullets?.length
        ? `<ul>${s.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
        : '';
      return `<section><h2>${escapeHtml(s.heading)}</h2>${paras}${bullets}</section>`;
    })
    .join('');

  const faqs = (article.faqs || [])
    .map((f) => `<h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p>`)
    .join('');

  return `<main style="max-width:860px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
  <p><a href="/">RovaFlow</a> / <a href="/blog">Blog</a> / ${escapeHtml(article.category)}</p>
  <h1>${escapeHtml(article.title)}</h1>
  <p>By RovaFlow Finance &amp; Accounting Team · Updated ${escapeHtml(article.lastUpdated)} · ${escapeHtml(article.readTime)}</p>
  <section><h2>${escapeHtml(article.searchQuestion)}</h2><p>${escapeHtml(article.directAnswer)}</p></section>
  ${sections}
  ${faqs ? `<section><h2>Frequently Asked Questions</h2>${faqs}</section>` : ''}
</main>`;
}

async function main() {
  const templatePath = path.join(DIST, 'index.html');
  if (!fs.existsSync(templatePath)) {
    throw new Error('dist/index.html not found. Run vite build first.');
  }
  const template = fs.readFileSync(templatePath, 'utf8');

  const [{ SEO_SOFTWARE_PAGES }, { BLOG_ARTICLES }] = await Promise.all([
    importTsModule(path.join(ROOT, 'src/data/seoSoftwarePages.ts'), 'seo'),
    importTsModule(path.join(ROOT, 'src/data/blogArticles.ts'), 'blog'),
  ]);

  let count = 0;

  // 1. Prerender /pricing
  writeRouteHtml(
    '/pricing',
    buildHtmlPage(template, {
      title: 'RovaFlow Pricing | Compare Plans in Nigeria (From ₦100 Daily)',
      description:
        'Compare RovaFlow plans for Nigerian businesses. Basic starts at ₦100/day or ₦3,000/month. Business is ₦500/day or ₦15,000/month with inventory, payroll, and staff accounts.',
      canonicalPath: '/pricing',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'How much does RovaFlow cost in Nigeria?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'ROVA Basic costs ₦100/day or ₦3,000/month. ROVA Business costs ₦500/day or ₦15,000/month and includes inventory management, payroll, and team accounts. Optional managed tax filing is ₦5,000 per filing.',
            },
          },
        ],
      },
      bodyHtml: `<main style="max-width:860px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
        <h1>Compare RovaFlow Plans</h1>
        <p>Start from ₦100 daily. Upgrade anytime when your team needs payroll, inventory, and staff roles.</p>
        <table><thead><tr><th>Plan</th><th>Monthly</th><th>Daily</th><th>Best For</th></tr></thead>
        <tbody>
          <tr><td>ROVA Basic</td><td>₦3,000/month</td><td>₦100/day</td><td>Solo founders &amp; small businesses (bookkeeping, bank sync, invoicing, receipts, customers, financial statements, tax tools)</td></tr>
          <tr><td>ROVA Business</td><td>₦15,000/month</td><td>₦500/day</td><td>Growing SMEs &amp; teams (everything in Basic + Inventory, Payroll &amp; Payslips, Team Roles &amp; Permissions)</td></tr>
          <tr><td>Enterprise</td><td>Custom</td><td>Custom</td><td>Multi-branch businesses needing custom workflows and dedicated support</td></tr>
        </tbody></table>
      </main>`,
    })
  );
  count++;

  // 2. Prerender /blog hub
  const blogLinksHtml = BLOG_ARTICLES.map(
    (a) => `<li><a href="/blog/${escapeHtml(a.slug)}">${escapeHtml(a.title)}</a> — ${escapeHtml(a.metaDescription)}</li>`
  ).join('');
  writeRouteHtml(
    '/blog',
    buildHtmlPage(template, {
      title: 'RovaFlow Blog | Nigerian Small Business Accounting, Bookkeeping & Tax Guides',
      description:
        'Practical guides for Nigerian small business owners, traders, and freelancers on bookkeeping, profit calculation, invoicing, inventory, and Nigerian taxes.',
      canonicalPath: '/blog',
      bodyHtml: `<main style="max-width:860px;margin:0 auto;padding:32px;font-family:system-ui,sans-serif;color:#111827;line-height:1.65">
        <h1>Nigerian Small Business Finance, Bookkeeping &amp; Tax Guides</h1>
        <ul>${blogLinksHtml}</ul>
      </main>`,
    })
  );
  count++;

  // 3. Prerender all 13 SEO software pages
  for (const page of SEO_SOFTWARE_PAGES) {
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'SoftwareApplication',
          name: 'RovaFlow',
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web, iOS, Android',
          url: `${BASE_URL}/${page.slug}`,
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
    count++;
  }

  // 4. Prerender all 25 blog guides
  for (const article of BLOG_ARTICLES) {
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Article',
          headline: article.title,
          description: article.metaDescription,
          author: { '@type': 'Organization', name: 'RovaFlow Finance & Accounting Team' },
          publisher: { '@type': 'Organization', name: 'RovaFlow', url: BASE_URL },
          mainEntityOfPage: `${BASE_URL}/blog/${article.slug}`,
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
    count++;
  }

  console.log(`[prerender-seo] Generated ${count} static plain-HTML pages for AI & search crawlers.`);
}

main().catch((err) => {
  console.error('[prerender-seo] Failed:', err);
  process.exit(1);
});
