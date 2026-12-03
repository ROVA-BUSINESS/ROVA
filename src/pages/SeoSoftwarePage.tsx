import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, Menu, MessageSquare, X } from 'lucide-react';
import {
  SEO_SOFTWARE_PAGES,
  SEO_SOFTWARE_PAGE_BY_SLUG,
} from '../data/seoSoftwarePages';
import './LandingPage.css';

interface SeoSoftwarePageProps {
  slug: string;
}

const SITE_ORIGIN = 'https://www.rovabusiness.com';

export default function SeoSoftwarePage({ slug }: SeoSoftwarePageProps) {
  const page = SEO_SOFTWARE_PAGE_BY_SLUG[slug] || SEO_SOFTWARE_PAGES[0];
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number>(0);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setOpenFaq(0);
    setMobileOpen(false);
  }, [slug]);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = page.metaTitle;

    const canonicalUrl = `${SITE_ORIGIN}/${page.slug}`;

    const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    setMeta('name', 'description', page.metaDescription);
    setMeta('name', 'keywords', page.keywords);
    setMeta('property', 'og:title', page.metaTitle);
    setMeta('property', 'og:description', page.metaDescription);
    setMeta('property', 'og:url', canonicalUrl);
    setMeta('property', 'og:type', 'website');

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    const prevCanonical = canonical?.getAttribute('href') || null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    const ldScriptId = 'rova-seo-jsonld';
    const existingLd = document.getElementById(ldScriptId);
    if (existingLd) existingLd.remove();

    const ldScript = document.createElement('script');
    ldScript.id = ldScriptId;
    ldScript.type = 'application/ld+json';
    ldScript.text = JSON.stringify([
      {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'RovaFlow',
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web, Android, iOS',
        url: canonicalUrl,
        description: page.metaDescription,
        offers: {
          '@type': 'Offer',
          price: '3000',
          priceCurrency: 'NGN',
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: page.faqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer,
          },
        })),
      },
    ]);
    document.head.appendChild(ldScript);

    return () => {
      document.title = prevTitle;
      const s = document.getElementById(ldScriptId);
      if (s) s.remove();
      if (canonical && prevCanonical) {
        canonical.href = prevCanonical;
      }
    };
  }, [page]);

  const relatedPages = SEO_SOFTWARE_PAGES.filter((p) => p.slug !== page.slug);

  return (
    <div className="rva-page">
      {/* Subtle Top Black Bar */}
      <div className="rva-top-strip">
        RovaFlow brings bookkeeping, invoicing, bank sync, payroll, and 2026 tax readiness into one OS.
        <Link to="/signup">Get started</Link>
      </div>

      {/* Sticky White Navigation */}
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
              <Link to="/solutions">Solutions</Link>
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
            <Link to="/" onClick={() => setMobileOpen(false)} style={{ color: '#111113', textDecoration: 'none' }}>
              Home
            </Link>
            <Link to="/features" onClick={() => setMobileOpen(false)} style={{ color: '#111113', textDecoration: 'none' }}>
              Features
            </Link>
            <Link to="/pricing" onClick={() => setMobileOpen(false)} style={{ color: '#111113', textDecoration: 'none' }}>
              Pricing
            </Link>
            <Link to="/signup" onClick={() => setMobileOpen(false)} style={{ color: '#111113', textDecoration: 'none', fontWeight: 600 }}>
              Sign up
            </Link>
            <Link to="/login" onClick={() => setMobileOpen(false)} style={{ color: '#5e616b', textDecoration: 'none' }}>
              Log in
            </Link>
          </div>
        )}
      </header>

      <main>
        {/* ── 1. WHITE HERO SECTION ── */}
        <section className="rva-sec-white" style={{ padding: '72px 0 64px', borderBottom: '1px solid var(--border-light)' }}>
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
                  color: '#7e22ce',
                  background: 'rgba(155, 56, 207, 0.07)',
                  border: '1px solid rgba(155, 56, 207, 0.16)',
                  padding: '5px 12px',
                  borderRadius: 999,
                  marginBottom: 20,
                }}
              >
                {page.kicker}
              </div>

              <h1 className="rva-h1" style={{ marginBottom: 18 }}>
                {page.headline}
                <span className="rva-h1-muted" style={{ display: 'block', marginTop: 4 }}>
                  {page.headlineMuted}
                </span>
              </h1>

              <p style={{ fontSize: 16.5, color: 'var(--muted-light-bg)', lineHeight: 1.65, maxWidth: '64ch', margin: '0 0 28px' }}>
                {page.intro}
              </p>

              <div className="rva-hero-ctas" style={{ alignItems: 'center' }}>
                <Link to="/signup" className="rva-btn rva-btn-black">
                  Start now
                  <ArrowRight size={15} />
                </Link>
                <Link to="/pricing" className="rva-btn rva-btn-soft">
                  See pricing
                </Link>
                <span style={{ fontSize: 13, color: 'var(--muted-light-bg)', marginLeft: 4 }}>
                  From <strong style={{ color: '#111113' }}>₦3,000/month</strong>{' '}
                  <span style={{ color: '#7e22ce', fontWeight: 500 }}>(₦100 daily)</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ── 2. BLACK CAPABILITIES SECTION ── */}
        <section className="rva-sec-black" style={{ padding: '76px 0' }}>
          <div className="rva-wrap">
            <div style={{ maxWidth: 680, marginBottom: 40 }}>
              <h2 className="rva-h2" style={{ color: '#ffffff', marginBottom: 12 }}>
                {page.whyHeading}
              </h2>
              <p style={{ color: 'var(--muted-dark-bg)', fontSize: 15.5, margin: 0, lineHeight: 1.6 }}>
                {page.whySummary}
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: 16,
              }}
            >
              {page.capabilities.map((cap) => (
                <div
                  key={cap.title}
                  style={{
                    background: '#141418',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    borderRadius: 14,
                    padding: '24px 22px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 999,
                      background: 'rgba(155, 56, 207, 0.16)',
                      border: '1px solid rgba(155, 56, 207, 0.35)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Check size={14} color="#c084fc" />
                  </div>
                  <h3 style={{ fontSize: 17, fontWeight: 600, color: '#ffffff', margin: 0, lineHeight: 1.35 }}>
                    {cap.title}
                  </h3>
                  <p style={{ fontSize: 14.5, color: 'var(--muted-dark-bg)', margin: 0, lineHeight: 1.6 }}>
                    {cap.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── 3. WHITE LONG-FORM EDITORIAL GUIDE (5 PARAGRAPHS) ── */}
        <section className="rva-sec-white" style={{ padding: '76px 0' }}>
          <div className="rva-wrap">
            <article style={{ maxWidth: 800 }}>
              <h2 className="rva-h2" style={{ marginBottom: 22 }}>
                {page.editorialHeading}
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {page.editorialParagraphs.map((paragraph, idx) => (
                  <p
                    key={idx}
                    style={{
                      margin: 0,
                      fontSize: 16,
                      lineHeight: 1.78,
                      color: '#3f424a',
                    }}
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
            </article>
          </div>
        </section>

        {/* ── 4. BLACK BUYER CHECKLIST SECTION ── */}
        <section className="rva-sec-black" style={{ padding: '72px 0' }}>
          <div className="rva-wrap">
            <div style={{ maxWidth: 700, marginBottom: 34 }}>
              <h2 className="rva-h2" style={{ color: '#ffffff', marginBottom: 10 }}>
                {page.checklistHeading}
              </h2>
              <p style={{ color: 'var(--muted-dark-bg)', fontSize: 15.5, margin: 0, lineHeight: 1.65 }}>
                {page.checklistSummary}
              </p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 840 }}>
              {page.checklist.map((item, idx) => (
                <div
                  key={item.title}
                  style={{
                    background: '#141418',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    borderRadius: 14,
                    padding: '20px 22px',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 16,
                  }}
                >
                  <div
                    className="tabular"
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 999,
                      background: 'rgba(155, 56, 207, 0.16)',
                      border: '1px solid rgba(155, 56, 207, 0.35)',
                      color: '#c084fc',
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
                    <h3 style={{ fontSize: 16.5, fontWeight: 600, color: '#ffffff', margin: '0 0 6px' }}>
                      {item.title}
                    </h3>
                    <p style={{ fontSize: 14.5, color: 'var(--muted-dark-bg)', margin: 0, lineHeight: 1.65 }}>
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── 5. WHITE DEEP-DIVE + 3-STEP WORKFLOW + PRICING CALLOUT ── */}
        <section className="rva-sec-white" style={{ padding: '76px 0' }}>
          <div className="rva-wrap">
            <article
              style={{
                maxWidth: 800,
                marginBottom: 56,
                paddingBottom: 48,
                borderBottom: '1px solid var(--border-light)',
              }}
            >
              <h2 className="rva-h2" style={{ marginBottom: 20 }}>
                {page.deepDiveHeading}
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {page.deepDiveParagraphs.map((paragraph, idx) => (
                  <p
                    key={idx}
                    style={{
                      margin: 0,
                      fontSize: 16,
                      lineHeight: 1.78,
                      color: '#3f424a',
                    }}
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
            </article>

            <div style={{ maxWidth: 640, marginBottom: 36 }}>
              <h2 className="rva-h2" style={{ marginBottom: 10 }}>
                How it works in 3 simple steps.
              </h2>
              <p style={{ color: 'var(--muted-light-bg)', fontSize: 15, margin: 0 }}>
                Get started in two minutes with zero accounting jargon and no setup fees.
              </p>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: 18,
                marginBottom: 40,
              }}
            >
              {page.workflow.map((w) => (
                <div
                  key={w.step}
                  style={{
                    background: '#fafafa',
                    border: '1px solid var(--border-light)',
                    borderRadius: 14,
                    padding: '24px 22px',
                  }}
                >
                  <div
                    className="tabular"
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: '#7e22ce',
                      marginBottom: 10,
                      letterSpacing: '0.06em',
                    }}
                  >
                    STEP {w.step}
                  </div>
                  <h3 style={{ fontSize: 17, fontWeight: 600, margin: '0 0 8px', color: '#111113' }}>
                    {w.title}
                  </h3>
                  <p style={{ fontSize: 14.5, color: 'var(--muted-light-bg)', margin: 0, lineHeight: 1.6 }}>
                    {w.description}
                  </p>
                </div>
              ))}
            </div>

            {/* Compact Pricing Strip */}
            <div
              style={{
                border: '1px solid rgba(155, 56, 207, 0.28)',
                borderRadius: 16,
                padding: '26px 28px',
                background: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 20,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: '#9b38cf', marginBottom: 4 }}>
                  ROVA All-in-One
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                  <span className="tabular" style={{ fontSize: 28, fontWeight: 700, color: '#111113' }}>
                    ₦3,000
                  </span>
                  <span style={{ fontSize: 14.5, color: 'var(--muted-light-bg)' }}>/ month</span>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 500,
                      color: '#7e22ce',
                      background: 'rgba(155, 56, 207, 0.07)',
                      border: '1px solid rgba(155, 56, 207, 0.16)',
                      padding: '2px 8px',
                      borderRadius: 999,
                    }}
                  >
                    ₦100 daily
                  </span>
                </div>
                <p style={{ fontSize: 14, color: 'var(--muted-light-bg)', margin: '6px 0 0' }}>
                  Includes bookkeeping, bank alert sync, WhatsApp &amp; web AI, PDF invoices, inventory, and financial statements.
                </p>
              </div>
              <Link to="/signup" className="rva-btn rva-btn-black">
                Create free account
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </section>

        {/* ── 4. BLACK FAQ SECTION ── */}
        <section className="rva-sec-black" style={{ padding: '72px 0' }}>
          <div className="rva-wrap">
            <h2 className="rva-h2" style={{ color: '#ffffff', marginBottom: 28 }}>
              Frequently asked questions
            </h2>
            <div style={{ maxWidth: 820, display: 'flex', flexDirection: 'column' }}>
              {page.faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={faq.question}
                    style={{
                      borderTop: '1px solid rgba(255, 255, 255, 0.12)',
                      borderBottom: idx === page.faqs.length - 1 ? '1px solid rgba(255, 255, 255, 0.12)' : 'none',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      style={{
                        width: '100%',
                        padding: '20px 0',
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
                      <p style={{ margin: '0 0 20px', color: 'var(--muted-dark-bg)', fontSize: 14.5, lineHeight: 1.65 }}>
                        {faq.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── 5. WHITE RELATED GUIDES SECTION (Internal SEO Links) ── */}
        <section className="rva-sec-white" style={{ padding: '64px 0' }}>
          <div className="rva-wrap">
            <div style={{ marginBottom: 24 }}>
              <h2 className="rva-h2" style={{ fontSize: 26, marginBottom: 6 }}>
                Explore more Nigerian SME software guides
              </h2>
              <p style={{ color: 'var(--muted-light-bg)', fontSize: 14.5, margin: 0 }}>
                See how RovaFlow supports every part of your business finances.
              </p>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                gap: 12,
              }}
            >
              {relatedPages.map((rel) => (
                <Link
                  key={rel.slug}
                  to={`/${rel.slug}`}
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
                    transition: 'border-color 0.15s ease',
                  }}
                >
                  <span>{rel.title}</span>
                  <ArrowRight size={14} color="#7e22ce" style={{ flexShrink: 0 }} />
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Dark Footer matching LandingPage */}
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
              <Link to="/signup" className="rva-btn rva-btn-white">
                Start now
              </Link>
              <a
                href="https://wa.me/2348000000000?text=Hello%20ROVA%2C%20I%20would%20like%20to%20get%20started."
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
              <div style={{ display: 'flex', gap: 18, fontSize: 13 }}>
                <Link to="/" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>Home</Link>
                <Link to="/pricing" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>Pricing</Link>
                <Link to="/privacy" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>Privacy</Link>
                <Link to="/terms" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>Terms</Link>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
