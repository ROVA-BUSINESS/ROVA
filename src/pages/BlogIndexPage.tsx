import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Menu, MessageSquare, Search, X } from 'lucide-react';
import { BLOG_ARTICLES, BLOG_CATEGORIES, type BlogCategory } from '../data/blogArticles';
import './LandingPage.css';

const SITE_ORIGIN = 'https://www.rovabusiness.com';

export default function BlogIndexPage() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<BlogCategory | 'All'>('All');
  const [query, setQuery] = useState('');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const prevTitle = document.title;
    document.title = 'RovaFlow Blog | Nigerian Small Business Finance, Bookkeeping & Tax Guides';

    const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const desc =
      `Practical guides answering ${BLOG_ARTICLES.length} essential questions on Nigerian small business bookkeeping, accounting apps, profit calculation, inventory control, freelance finances, and 2026 Nigerian business taxes.`;
    setMeta('name', 'description', desc);
    setMeta('property', 'og:title', document.title);
    setMeta('property', 'og:description', desc);
    setMeta('property', 'og:url', `${SITE_ORIGIN}/blog`);

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    const prevCanonical = canonical?.getAttribute('href') || null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = `${SITE_ORIGIN}/blog`;

    return () => {
      document.title = prevTitle;
      if (canonical && prevCanonical) canonical.href = prevCanonical;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BLOG_ARTICLES.filter((a) => {
      const catOk = selectedCategory === 'All' || a.category === selectedCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.searchQuestion.toLowerCase().includes(q) ||
        a.directAnswer.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, query]);

  return (
    <div className="rva-page rva-blog-index">
      <style>{`
        .rva-blog-index .rva-h1,
        .rva-blog-index .rva-h2 {
          text-align: left !important;
        }
        .rva-blog-index main p {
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
              <Link to="/reliability">Reliability</Link>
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
            <Link to="/features" onClick={() => setMobileOpen(false)} style={{ color: '#111113', textDecoration: 'none' }}>Features</Link>
            <Link to="/pricing" onClick={() => setMobileOpen(false)} style={{ color: '#111113', textDecoration: 'none' }}>Pricing</Link>
            <Link to="/signup" onClick={() => setMobileOpen(false)} style={{ color: '#111113', textDecoration: 'none', fontWeight: 600 }}>Sign up</Link>
            <Link to="/login" onClick={() => setMobileOpen(false)} style={{ color: '#5e616b', textDecoration: 'none' }}>Log in</Link>
          </div>
        )}
      </header>

      <main>
        <section className="rva-sec-white" style={{ padding: '64px 0 48px', borderBottom: '1px solid var(--border-light)' }}>
          <div className="rva-wrap">
            <div style={{ maxWidth: 760 }}>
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
                  marginBottom: 18,
                }}
              >
                ROVAFLOW · NIGERIAN SME KNOWLEDGE HUB
              </div>

              <h1 className="rva-h1" style={{ marginBottom: 14 }}>
                Business finance, bookkeeping, and tax guides.
                <span className="rva-h1-muted" style={{ display: 'block', marginTop: 4 }}>
                  Clear answers to the {BLOG_ARTICLES.length} questions every Nigerian business owner asks.
                </span>
              </h1>

              <p style={{ fontSize: 16, color: 'var(--muted-light-bg)', lineHeight: 1.65, maxWidth: '64ch', margin: '0 0 26px' }}>
                Practical, Naira-native guides written by the RovaFlow Finance &amp; Accounting Team covering daily bookkeeping, profit calculation, inventory control, freelance finances, and 2026 Nigerian business taxes.
              </p>

              {/* Search Input */}
              <div style={{ position: 'relative', maxWidth: 460, marginBottom: 20 }}>
                <Search
                  size={15}
                  style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#868994' }}
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search a question (e.g. profit, TIN, VAT, inventory)..."
                  style={{
                    width: '100%',
                    height: 44,
                    padding: '0 14px 0 38px',
                    borderRadius: 10,
                    border: '1px solid #d4d4d8',
                    background: '#ffffff',
                    color: '#111113',
                    fontSize: 14,
                    outline: 'none',
                  }}
                />
              </div>

              {/* Category Filter Pills */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {(['All', ...BLOG_CATEGORIES] as const).map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      style={{
                        padding: '7px 14px',
                        borderRadius: 999,
                        fontSize: 13,
                        fontWeight: active ? 600 : 500,
                        cursor: 'pointer',
                        border: `1px solid ${active ? '#111113' : '#e4e4e7'}`,
                        background: active ? '#111113' : '#f4f4f6',
                        color: active ? '#ffffff' : '#3f424a',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="rva-sec-white" style={{ padding: '52px 0 80px' }}>
          <div className="rva-wrap">
            {filtered.length === 0 ? (
              <div style={{ padding: '48px 0', color: '#5e616b', fontSize: 15 }}>
                No articles match your search. Try another keyword or select All categories.
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
                  gap: 18,
                }}
              >
                {filtered.map((article) => (
                  <Link
                    key={article.slug}
                    to={`/blog/${article.slug}`}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 14,
                      padding: '22px 22px',
                      borderRadius: 14,
                      border: '1px solid var(--border-light)',
                      background: '#fafafa',
                      textDecoration: 'none',
                      color: '#111113',
                      transition: 'border-color 0.15s ease',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: 11.5,
                          fontWeight: 600,
                          textTransform: 'uppercase',
                          letterSpacing: '0.05em',
                          color: '#5e616b',
                          marginBottom: 10,
                        }}
                      >
                        {article.category}
                      </div>
                      <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 10px', lineHeight: 1.35, color: '#111113' }}>
                        {article.title}
                      </h2>
                      <p style={{ fontSize: 14, color: '#5e616b', margin: 0, lineHeight: 1.6 }}>
                        {article.directAnswer.slice(0, 150)}...
                      </p>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: 13,
                        fontWeight: 600,
                        color: '#111113',
                        paddingTop: 10,
                        borderTop: '1px solid #e4e4e7',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 500, color: '#5e616b' }}>
                        <Clock size={13} />
                        {article.readTime}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        Read guide <ArrowRight size={14} />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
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
                <Link to="/best-bookkeeping-software-in-nigeria" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>Bookkeeping Software</Link>
                <Link to="/pricing" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>Pricing</Link>
                <Link to="/privacy" style={{ color: 'var(--muted-dark-bg)', textDecoration: 'none' }}>Privacy</Link>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
