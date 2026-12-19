import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Menu,
  MessageSquare,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BLOG_ARTICLES, BLOG_ARTICLE_BY_SLUG } from '../data/blogArticles';
import { CATEGORY_DEEP_CONTENT } from '../data/blogDeepContent';
import './LandingPage.css';

const SITE_ORIGIN = 'https://www.rovabusiness.com';

export default function BlogArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const article = slug ? BLOG_ARTICLE_BY_SLUG[slug] : undefined;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number>(0);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setOpenFaq(0);
    setMobileOpen(false);
  }, [slug]);

  const deep = article ? CATEGORY_DEEP_CONTENT[article.category] : undefined;
  const allFaqs = article ? [...article.faqs, ...(deep?.extraFaqs || [])] : [];

  useEffect(() => {
    if (!article) return;
    const prevTitle = document.title;
    document.title = article.metaTitle;

    const canonicalUrl = `${SITE_ORIGIN}/blog/${article.slug}`;

    const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    setMeta('name', 'description', article.metaDescription);
    setMeta('name', 'keywords', article.keywords);
    setMeta('property', 'og:title', article.metaTitle);
    setMeta('property', 'og:description', article.metaDescription);
    setMeta('property', 'og:url', canonicalUrl);
    setMeta('property', 'og:type', 'article');

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    const prevCanonical = canonical?.getAttribute('href') || null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    const ldScriptId = 'rova-blog-jsonld';
    const existingLd = document.getElementById(ldScriptId);
    if (existingLd) existingLd.remove();

    const ldScript = document.createElement('script');
    ldScript.id = ldScriptId;
    ldScript.type = 'application/ld+json';
    ldScript.text = JSON.stringify([
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'RovaFlow',
        url: SITE_ORIGIN,
        logo: `${SITE_ORIGIN}/rova-logo-transparent.png`,
        email: 'Officialrovabusiness@gmail.com',
        areaServed: 'NG',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: article.title,
        description: article.metaDescription,
        datePublished: '2026-12-03',
        dateModified: '2026-12-03',
        mainEntityOfPage: canonicalUrl,
        articleSection: article.category,
        author: {
          '@type': 'Organization',
          name: 'RovaFlow Finance & Accounting Editorial Team',
          url: `${SITE_ORIGIN}/company`,
        },
        publisher: {
          '@type': 'Organization',
          name: 'RovaFlow',
          logo: {
            '@type': 'ImageObject',
            url: `${SITE_ORIGIN}/rova-logo-transparent.png`,
          },
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'HowTo',
        name: article.stepsHeading,
        description: article.directAnswer,
        step: article.steps.map((s, idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          name: s.title,
          text: s.detail,
        })),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: allFaqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer,
          },
        })),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_ORIGIN}/blog` },
          { '@type': 'ListItem', position: 3, name: article.title, item: canonicalUrl },
        ],
      },
    ]);
    document.head.appendChild(ldScript);

    return () => {
      document.title = prevTitle;
      const s = document.getElementById(ldScriptId);
      if (s) s.remove();
      if (canonical && prevCanonical) canonical.href = prevCanonical;
    };
  }, [article]);

  if (!article) {
    return <Navigate to="/blog" replace />;
  }

  const sameCategoryRelated = BLOG_ARTICLES.filter(
    (a) => a.category === article.category && a.slug !== article.slug
  );
  const otherRelated = BLOG_ARTICLES.filter(
    (a) => a.category !== article.category && a.slug !== article.slug
  ).slice(0, Math.max(0, 6 - sameCategoryRelated.length));
  const relatedArticles = [...sameCategoryRelated, ...otherRelated].slice(0, 6);

  return (
    <div className="rva-page rva-blog-article">
      <style>{`
        .rva-blog-article .rva-h1,
        .rva-blog-article .rva-h2 {
          text-align: left !important;
        }
        .rva-blog-article main p,
        .rva-blog-article main li span,
        .rva-blog-article .rva-mistake-text,
        .rva-blog-article .rva-author-box {
          text-align: justify !important;
          text-justify: inter-word;
        }
      `}</style>
      <div className="rva-top-strip">
        RovaFlow brings bookkeeping, invoicing, bank sync, payroll, and 2026 tax readiness into one OS.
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
              <Link to="/#platform">Platform</Link>
              <Link to="/features">Features</Link>
              <Link to="/pricing">Pricing</Link>
              <Link to="/blog" style={{ color: '#111113', fontWeight: 600 }}>Blog</Link>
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
            <Link to="/blog" onClick={() => setMobileOpen(false)} style={{ color: '#111113', textDecoration: 'none' }}>All Blog Guides</Link>
            <Link to="/pricing" onClick={() => setMobileOpen(false)} style={{ color: '#111113', textDecoration: 'none' }}>Pricing</Link>
            <Link to="/signup" onClick={() => setMobileOpen(false)} style={{ color: '#111113', textDecoration: 'none', fontWeight: 600 }}>Sign up</Link>
            <Link to="/login" onClick={() => setMobileOpen(false)} style={{ color: '#5e616b', textDecoration: 'none' }}>Log in</Link>
          </div>
        )}
      </header>

      <main>
        {/* 1. WHITE HERO + E-E-A-T BYLINE + DIRECT AI OVERVIEW ANSWER BOX */}
        <section className="rva-sec-white" style={{ padding: '58px 0 56px', borderBottom: '1px solid var(--border-light)' }}>
          <div className="rva-wrap">
            <div style={{ maxWidth: 820, margin: '0 auto' }}>
              <nav aria-label="Breadcrumb" style={{ fontSize: 12.5, color: 'var(--muted-light-bg)', marginBottom: 16 }}>
                <Link to="/" style={{ color: 'var(--muted-light-bg)', textDecoration: 'none' }}>Home</Link>
                <span style={{ margin: '0 8px' }}>/</span>
                <Link to="/blog" style={{ color: 'var(--muted-light-bg)', textDecoration: 'none' }}>Blog</Link>
                <span style={{ margin: '0 8px' }}>/</span>
                <span style={{ color: '#111113', fontWeight: 500 }}>{article.category}</span>
              </nav>

              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  fontSize: 11.5,
                  fontWeight: 600,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                  color: '#111113',
                  background: '#f4f4f6',
                  border: '1px solid #e4e4e7',
                  padding: '5px 12px',
                  borderRadius: 999,
                  marginBottom: 16,
                }}
              >
                {article.category}
              </div>

              <h1 className="rva-h1" style={{ marginBottom: 16 }}>
                {article.title}
              </h1>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 14,
                  fontSize: 13,
                  color: 'var(--muted-light-bg)',
                  marginBottom: 24,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#111113', fontWeight: 500 }}>
                  <ShieldCheck size={14} color="#111113" />
                  By <Link to="/company" style={{ color: '#111113', textDecoration: 'underline', textUnderlineOffset: 3 }}>RovaFlow Finance &amp; Accounting Team</Link>
                </span>
                <span>·</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Clock size={13} />
                  Last updated: {article.lastUpdated}
                </span>
                <span>·</span>
                <span>8 min read</span>
              </div>

              {/* Direct 40-60 Word AI-Extractable Answer Box */}
              <div
                style={{
                  background: '#fafafa',
                  border: '1px solid var(--border-light)',
                  borderRadius: 12,
                  padding: '20px 22px',
                }}
              >
                <h2 style={{ fontSize: 16, fontWeight: 700, color: '#111113', margin: '0 0 8px' }}>
                  {article.searchQuestion}
                </h2>
                <p style={{ fontSize: 15, lineHeight: 1.7, color: '#3f424a', margin: 0 }}>
                  {article.directAnswer}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. WHITE MAIN ARTICLE BODY: CONCEPT + STEPS + PRACTICAL NIGERIAN EXAMPLE TABLE */}
        <section className="rva-sec-white" style={{ padding: '64px 0' }}>
          <div className="rva-wrap">
            <article style={{ maxWidth: 820, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 48 }}>
              {/* Core Concept */}
              <div>
                <h2 className="rva-h2" style={{ fontSize: 28, marginBottom: 16 }}>
                  {article.conceptHeading}
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {article.conceptParagraphs.map((p, idx) => (
                    <p key={idx} style={{ margin: 0, fontSize: 16, lineHeight: 1.78, color: '#3f424a' }}>
                      {p}
                    </p>
                  ))}
                </div>
              </div>

              {/* Structured Core Breakdown Table */}
              {deep && (
                <div>
                  <h2 className="rva-h2" style={{ fontSize: 28, marginBottom: 12 }}>
                    {deep.breakdownHeading}
                  </h2>
                  <p style={{ fontSize: 15.5, color: '#3f424a', lineHeight: 1.7, margin: '0 0 18px' }}>
                    {deep.breakdownIntro}
                  </p>
                  <div style={{ overflowX: 'auto', border: '1px solid var(--border-light)', borderRadius: 12 }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 14 }}>
                      <thead>
                        <tr style={{ background: '#fafafa', borderBottom: '1px solid var(--border-light)' }}>
                          <th style={{ padding: '13px 16px', fontWeight: 700, color: '#111113' }}>{deep.breakdownHeaders[0]}</th>
                          <th style={{ padding: '13px 16px', fontWeight: 700, color: '#111113' }}>{deep.breakdownHeaders[1]}</th>
                          <th style={{ padding: '13px 16px', fontWeight: 600, color: '#5e616b' }}>{deep.breakdownHeaders[2]}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {deep.breakdownRows.map((row, idx) => (
                          <tr
                            key={row.col1}
                            style={{
                              borderBottom: idx === deep.breakdownRows.length - 1 ? 'none' : '1px solid var(--border-light)',
                              background: '#ffffff',
                            }}
                          >
                            <td style={{ padding: '12px 16px', fontWeight: 600, color: '#111113', whiteSpace: 'nowrap' }}>{row.col1}</td>
                            <td style={{ padding: '12px 16px', color: '#3f424a' }}>{row.col2}</td>
                            <td style={{ padding: '12px 16px', color: '#5e616b' }}>{row.col3}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Step-by-Step Breakdown */}
              <div>
                <h2 className="rva-h2" style={{ fontSize: 28, marginBottom: 18 }}>
                  {article.stepsHeading}
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {article.steps.map((s, idx) => (
                    <div
                      key={s.title}
                      style={{
                        background: '#fafafa',
                        border: '1px solid var(--border-light)',
                        borderRadius: 12,
                        padding: '18px 20px',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 14,
                      }}
                    >
                      <div
                        className="tabular"
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 999,
                          background: '#111113',
                          color: '#ffffff',
                          fontSize: 12,
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          marginTop: 2,
                        }}
                      >
                        {idx + 1}
                      </div>
                      <div>
                        <h3 style={{ fontSize: 16.5, fontWeight: 600, color: '#111113', margin: '0 0 6px' }}>
                          {s.title}
                        </h3>
                        <p style={{ fontSize: 14.5, color: '#5e616b', margin: 0, lineHeight: 1.65 }}>
                          {s.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Practical Nigerian Business Example Table */}
              <div>
                <h2 className="rva-h2" style={{ fontSize: 28, marginBottom: 12 }}>
                  {article.exampleHeading}
                </h2>
                <p style={{ fontSize: 15.5, color: '#3f424a', lineHeight: 1.7, margin: '0 0 18px' }}>
                  {article.exampleIntro}
                </p>
                <div style={{ overflowX: 'auto', border: '1px solid var(--border-light)', borderRadius: 12, marginBottom: 16 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 14 }}>
                    <thead>
                      <tr style={{ background: '#fafafa', borderBottom: '1px solid var(--border-light)' }}>
                        <th style={{ padding: '13px 16px', fontWeight: 700, color: '#111113' }}>Item</th>
                        <th style={{ padding: '13px 16px', fontWeight: 700, color: '#111113' }}>Amount / Status</th>
                        <th style={{ padding: '13px 16px', fontWeight: 600, color: '#5e616b' }}>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {article.exampleRows.map((row, idx) => {
                        const isLast = idx === article.exampleRows.length - 1;
                        return (
                          <tr
                            key={row.item}
                            style={{
                              borderBottom: isLast ? 'none' : '1px solid var(--border-light)',
                              background: isLast ? '#f8f8fa' : '#ffffff',
                            }}
                          >
                            <td style={{ padding: '12px 16px', fontWeight: isLast ? 700 : 500, color: '#111113' }}>
                              {row.item}
                            </td>
                            <td className="tabular" style={{ padding: '12px 16px', fontWeight: 700, color: '#111113', whiteSpace: 'nowrap' }}>
                              {row.amount}
                            </td>
                            <td style={{ padding: '12px 16px', color: '#5e616b' }}>{row.note}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p style={{ fontSize: 14.5, color: '#3f424a', lineHeight: 1.65, margin: 0, fontWeight: 500 }}>
                  {article.exampleTakeaway}
                </p>
              </div>

              {/* Methods / Options Comparison Table */}
              {deep && (
                <div>
                  <h2 className="rva-h2" style={{ fontSize: 28, marginBottom: 12 }}>
                    {deep.comparisonHeading}
                  </h2>
                  <p style={{ fontSize: 15.5, color: '#3f424a', lineHeight: 1.7, margin: '0 0 18px' }}>
                    {deep.comparisonIntro}
                  </p>
                  <div style={{ overflowX: 'auto', border: '1px solid var(--border-light)', borderRadius: 12 }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 14 }}>
                      <thead>
                        <tr style={{ background: '#fafafa', borderBottom: '1px solid var(--border-light)' }}>
                          <th style={{ padding: '13px 16px', fontWeight: 700, color: '#111113' }}>{deep.comparisonHeaders[0]}</th>
                          <th style={{ padding: '13px 16px', fontWeight: 700, color: '#111113' }}>{deep.comparisonHeaders[1]}</th>
                          <th style={{ padding: '13px 16px', fontWeight: 700, color: '#111113' }}>{deep.comparisonHeaders[2]}</th>
                          <th style={{ padding: '13px 16px', fontWeight: 600, color: '#5e616b' }}>{deep.comparisonHeaders[3]}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {deep.comparisonRows.map((row, idx) => {
                          const isLast = idx === deep.comparisonRows.length - 1;
                          return (
                            <tr
                              key={row.method}
                              style={{
                                borderBottom: isLast ? 'none' : '1px solid var(--border-light)',
                                background: isLast ? '#f8f8fa' : '#ffffff',
                              }}
                            >
                              <td style={{ padding: '12px 16px', fontWeight: 600, color: '#111113' }}>{row.method}</td>
                              <td style={{ padding: '12px 16px', color: '#3f424a' }}>{row.bestFor}</td>
                              <td style={{ padding: '12px 16px', color: '#3f424a' }}>{row.pros}</td>
                              <td style={{ padding: '12px 16px', color: '#5e616b' }}>{row.cons}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Daily, Weekly & Monthly Action Checklist */}
              {deep && (
                <div>
                  <h2 className="rva-h2" style={{ fontSize: 28, marginBottom: 12 }}>
                    {deep.checklistHeading}
                  </h2>
                  <p style={{ fontSize: 15.5, color: '#3f424a', lineHeight: 1.7, margin: '0 0 20px' }}>
                    {deep.checklistIntro}
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
                    {[
                      { label: 'Every Day', items: deep.dailyChecklist },
                      { label: 'Every Week', items: deep.weeklyChecklist },
                      { label: 'Every Month', items: deep.monthlyChecklist },
                    ].map((group) => (
                      <div
                        key={group.label}
                        style={{
                          background: '#fafafa',
                          border: '1px solid var(--border-light)',
                          borderRadius: 12,
                          padding: '20px 18px',
                        }}
                      >
                        <h3 style={{ fontSize: 15.5, fontWeight: 700, color: '#111113', margin: '0 0 12px' }}>
                          {group.label}
                        </h3>
                        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                          {group.items.map((text) => (
                            <li key={text} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 14, color: '#3f424a', lineHeight: 1.55 }}>
                              <Check size={14} color="#111113" style={{ flexShrink: 0, marginTop: 4 }} />
                              <span>{text}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </article>
          </div>
        </section>

        {/* 3. BLACK SECTION: COMMON MISTAKES */}
        <section className="rva-sec-black" style={{ padding: '68px 0' }}>
          <div className="rva-wrap">
            <div style={{ maxWidth: 820, margin: '0 auto' }}>
              <h2 className="rva-h2" style={{ color: '#ffffff', marginBottom: 24 }}>
                {article.mistakesHeading}
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {article.mistakes.map((m) => (
                  <div
                    key={m}
                    style={{
                      background: '#141418',
                      border: '1px solid rgba(255, 255, 255, 0.12)',
                      borderRadius: 12,
                      padding: '16px 18px',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 12,
                    }}
                  >
                    <AlertCircle size={17} color="#e4e4e7" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span className="rva-mistake-text" style={{ fontSize: 15, color: '#e4e4e7', lineHeight: 1.6 }}>{m}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4. WHITE SECTION: HOW ROVAFLOW HELPS + PRICING + AUTHOR BOX */}
        <section className="rva-sec-white" style={{ padding: '68px 0' }}>
          <div className="rva-wrap">
            <div style={{ maxWidth: 820, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 40 }}>
              {/* Why Good Records Matter for Nigerian Tax, CAC & Finance */}
              {deep && (
                <div style={{ paddingBottom: 32, borderBottom: '1px solid var(--border-light)' }}>
                  <h2 className="rva-h2" style={{ fontSize: 28, marginBottom: 16 }}>
                    {deep.complianceHeading}
                  </h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {deep.complianceParagraphs.map((p, idx) => (
                      <p key={idx} style={{ margin: 0, fontSize: 16, lineHeight: 1.78, color: '#3f424a' }}>
                        {p}
                      </p>
                    ))}
                  </div>
                  <p style={{ margin: '18px 0 0', fontSize: 13.5, color: '#5e616b', fontStyle: 'italic' }}>
                    Speak to a professional: this guide provides general educational information for Nigerian business owners and is not formal tax, legal, or financial advice.
                  </p>
                </div>
              )}

              <div>
                <h2 className="rva-h2" style={{ fontSize: 28, marginBottom: 16 }}>
                  {article.rovaHeading}
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {article.rovaParagraphs.map((p, idx) => (
                    <p key={idx} style={{ margin: 0, fontSize: 16, lineHeight: 1.78, color: '#3f424a' }}>
                      {p}
                    </p>
                  ))}
                </div>
              </div>

              {/* Clean Monochrome Pricing & CTA Strip */}
              <div
                style={{
                  border: '1px solid var(--border-light)',
                  borderRadius: 16,
                  padding: '24px 26px',
                  background: '#fafafa',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 20,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ maxWidth: 520 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                    <span className="tabular" style={{ fontSize: 26, fontWeight: 700, color: '#111113' }}>
                      ₦3,000
                    </span>
                    <span style={{ fontSize: 14, color: 'var(--muted-light-bg)' }}>/ month</span>
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 500,
                        color: '#111113',
                        background: '#ffffff',
                        border: '1px solid #e4e4e7',
                        padding: '2px 8px',
                        borderRadius: 999,
                      }}
                    >
                      ₦100 daily
                    </span>
                  </div>
                  <p style={{ fontSize: 14, color: '#5e616b', margin: 0, lineHeight: 1.6 }}>
                    Automate bank alerts, daily bookkeeping, branded PDF invoices, and double-entry financial statements in minutes.
                  </p>
                </div>
                <Link to="/signup" className="rva-btn rva-btn-black">
                  Start now
                  <ArrowRight size={15} />
                </Link>
              </div>

              {/* E-E-A-T Author Credentials Box */}
              <div
                className="rva-author-box"
                style={{
                  background: '#ffffff',
                  border: '1px solid var(--border-light)',
                  borderRadius: 12,
                  padding: '18px 20px',
                  fontSize: 13.5,
                  color: '#5e616b',
                  lineHeight: 1.6,
                }}
              >
                <strong style={{ color: '#111113' }}>About the Author:</strong> Written and reviewed by the{' '}
                <Link to="/company" style={{ color: '#111113', textDecoration: 'underline', textUnderlineOffset: 3, fontWeight: 600 }}>
                  RovaFlow Finance &amp; Accounting Editorial Team
                </Link>{' '}
                in Lagos, Nigeria. Reviewed for Nigerian SME bookkeeping accuracy, IFRS standards, and 2026 FIRS/NRS tax guidance. Last updated {article.lastUpdated}.
              </div>
            </div>
          </div>
        </section>

        {/* 5. BLACK FAQ SECTION */}
        <section className="rva-sec-black" style={{ padding: '68px 0' }}>
          <div className="rva-wrap">
            <div style={{ maxWidth: 820, margin: '0 auto' }}>
              <h2 className="rva-h2" style={{ color: '#ffffff', marginBottom: 24 }}>
                Frequently asked questions
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
              {allFaqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={faq.question}
                    style={{
                      borderTop: '1px solid rgba(255, 255, 255, 0.12)',
                      borderBottom: idx === allFaqs.length - 1 ? '1px solid rgba(255, 255, 255, 0.12)' : 'none',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      style={{
                        width: '100%',
                        padding: '19px 0',
                        background: 'transparent',
                        border: 'none',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 16,
                        textAlign: 'left',
                        fontSize: 16,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <span>{faq.question}</span>
                      <ChevronDown
                        size={17}
                        style={{
                          flexShrink: 0,
                          color: 'var(--muted-dark-bg)',
                          transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                          transition: 'transform 0.2s ease',
                        }}
                      />
                    </button>
                    {isOpen && (
                      <p style={{ margin: '0 0 19px', color: 'var(--muted-dark-bg)', fontSize: 14.5, lineHeight: 1.65 }}>
                        {faq.answer}
                      </p>
                    )}
                  </div>
                );
              })}
              </div>
            </div>
          </div>
        </section>

        {/* 6. WHITE RELATED ARTICLES SECTION */}
        <section className="rva-sec-white" style={{ padding: '64px 0' }}>
          <div className="rva-wrap">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 22 }}>
              <div>
                <h2 className="rva-h2" style={{ fontSize: 25, marginBottom: 4 }}>
                  Related business finance &amp; tax guides
                </h2>
                <p style={{ color: 'var(--muted-light-bg)', fontSize: 14, margin: 0 }}>
                  Continue reading practical guides for Nigerian SMEs and founders.
                </p>
              </div>
              <Link
                to="/blog"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 14,
                  fontWeight: 600,
                  color: '#111113',
                  textDecoration: 'none',
                }}
              >
                <ArrowLeft size={14} /> All {BLOG_ARTICLES.length} guides
              </Link>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: 12,
              }}
            >
              {relatedArticles.map((rel) => (
                <Link
                  key={rel.slug}
                  to={`/blog/${rel.slug}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '15px 18px',
                    borderRadius: 12,
                    border: '1px solid var(--border-light)',
                    background: '#fafafa',
                    color: '#111113',
                    textDecoration: 'none',
                    fontSize: 14,
                    fontWeight: 600,
                  }}
                >
                  <span>{rel.title}</span>
                  <ArrowRight size={14} color="#111113" style={{ flexShrink: 0 }} />
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="rva-footer">
        <div className="rva-wrap">
          <div className="rva-footer-cta">
            <div>
              <h2 className="rva-h2" style={{ color: '#ffffff', maxWidth: '24ch', marginBottom: 8 }}>
                Time is money. Keep both clear.
              </h2>
              <p style={{ margin: 0, color: 'var(--muted-dark-bg)', fontSize: 15 }}>
                Start now in two minutes and run your bookkeeping, invoicing, payroll, and taxes in one place.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link to="/signup" className="rva-btn rva-btn-white">Start now</Link>
              <a
                href="https://wa.me/2349138810246?text=Hello%20ROVA%2C%20I%20would%20like%20to%20get%20started."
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
                © {new Date().getFullYear()} RovaFlow. Built for Nigerian businesses.
              </span>
              <div style={{ display: 'flex', gap: 18, fontSize: 13, flexWrap: 'wrap' }}>
                <Link to="/" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>Home</Link>
                <Link to="/reliability" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>Reliability</Link>
                <Link to="/blog" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>Blog</Link>
                <Link to="/best-bookkeeping-software-in-nigeria" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>Bookkeeping Software</Link>
                <Link to="/pricing" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>Pricing</Link>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
