import { lazy, Suspense, type ComponentType } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import type { PermissionKey } from './lib/rbac';
import { SubscriptionProvider, useSubscription } from './contexts/SubscriptionContext';
import AppLayout from './components/layout/AppLayout';
import PwaInstallPrompt from './components/pwa/PwaInstallPrompt';
import { triggerChunkReload } from './lib/chunkRecovery';
import { ROUTE_IMPORTS } from './lib/routePrefetch';

// Resilient lazy loader: silently reloads once if a new Vercel deploy replaced an old chunk hash
function lazyWithRetry<T extends ComponentType<any>>(factory: () => Promise<{ default: T }>) {
  return lazy(() =>
    factory()
      .then((mod) => {
        if (!mod || !mod.default) {
          throw new Error('Failed to load page module.');
        }
        return mod;
      })
      .catch((err) => {
        if (triggerChunkReload()) {
          // Keep Suspense fallback visible while the browser completes the reload
          return new Promise<{ default: T }>(() => {});
        }
        throw err;
      })
  );
}

// Route-level code splitting: app routes share factories with routePrefetch for instant sidebar transitions
const LoginPage = lazyWithRetry(() => import('./pages/auth/LoginPage'));
const SignupPage = lazyWithRetry(() => import('./pages/auth/SignupPage'));
const WelcomeOnboardingPage = lazyWithRetry(() => import('./pages/auth/WelcomeOnboardingPage'));
const DashboardPage = lazyWithRetry(ROUTE_IMPORTS['/app/dashboard']);
const PaymentPage = lazyWithRetry(ROUTE_IMPORTS['/app/payment']);
const TransactionsPage = lazyWithRetry(ROUTE_IMPORTS['/app/transactions']);
const ReportsPage = lazyWithRetry(ROUTE_IMPORTS['/app/reports']);
const TaxPage = lazyWithRetry(ROUTE_IMPORTS['/app/tax']);
const NrsCitWizardPage = lazyWithRetry(ROUTE_IMPORTS['/app/tax/cit/new']);
const PitWizardPage = lazyWithRetry(ROUTE_IMPORTS['/app/tax/pit/new']);
const PitAdminDashboardPage = lazyWithRetry(ROUTE_IMPORTS['/app/tax/pit/admin']);
const TaxStatementLedgerPage = lazyWithRetry(ROUTE_IMPORTS['/app/tax/statement-ledger']);
const InvoicesPage = lazyWithRetry(ROUTE_IMPORTS['/app/invoices']);
const ReceiptsPage = lazyWithRetry(ROUTE_IMPORTS['/app/receipts']);
const SettingsPage = lazyWithRetry(ROUTE_IMPORTS['/app/settings']);
const AccountingHubPage = lazyWithRetry(ROUTE_IMPORTS['/app/accounting']);
const GeneralLedgerPage = lazyWithRetry(ROUTE_IMPORTS['/app/ledger']);
const ChartOfAccountsPage = lazyWithRetry(ROUTE_IMPORTS['/app/chart-of-accounts']);
const JournalEntriesPage = lazyWithRetry(ROUTE_IMPORTS['/app/journal-entries']);
const TrialBalancePage = lazyWithRetry(ROUTE_IMPORTS['/app/trial-balance']);
const ProfitLossPage = lazyWithRetry(ROUTE_IMPORTS['/app/profit-loss']);
const BalanceSheetPage = lazyWithRetry(ROUTE_IMPORTS['/app/balance-sheet']);
const CashFlowPage = lazyWithRetry(ROUTE_IMPORTS['/app/cash-flow']);
const ChangesInEquityPage = lazyWithRetry(ROUTE_IMPORTS['/app/changes-in-equity']);
const FinancialNotesPage = lazyWithRetry(ROUTE_IMPORTS['/app/financial-notes']);
const NotesPage = lazyWithRetry(ROUTE_IMPORTS['/app/notes']);
const PayrollPage = lazyWithRetry(ROUTE_IMPORTS['/app/payroll']);
const AssistantPage = lazyWithRetry(ROUTE_IMPORTS['/app/assistant']);
const InventoryPage = lazyWithRetry(ROUTE_IMPORTS['/app/inventory']);
const TeamPage = lazyWithRetry(ROUTE_IMPORTS['/app/team']);
const OnboardingPage = lazyWithRetry(ROUTE_IMPORTS['/app/team/onboard']);
const NotificationsPage = lazyWithRetry(ROUTE_IMPORTS['/app/notifications']);
const ExpensesPage = lazyWithRetry(ROUTE_IMPORTS['/app/expenses']);
const LandingPage = lazyWithRetry(() => import('./pages/LandingPage'));
const FeaturesPage = lazyWithRetry(() => import('./pages/FeaturesPage'));
const AcceptInvitePage = lazyWithRetry(() => import('./pages/auth/AcceptInvitePage'));
const GmailCallbackPage = lazyWithRetry(() => import('./pages/auth/GmailCallbackPage'));
const PrivacyPolicyPage = lazyWithRetry(() => import('./pages/PrivacyPolicyPage'));
const TermsOfServicePage = lazyWithRetry(() => import('./pages/TermsOfServicePage'));
const EulaPage = lazyWithRetry(() => import('./pages/EulaPage'));
const DpaPage = lazyWithRetry(() => import('./pages/DpaPage'));
const CookiePolicyPage = lazyWithRetry(() => import('./pages/CookiePolicyPage'));
const SeoSoftwarePage = lazyWithRetry(() => import('./pages/SeoSoftwarePage'));
const BlogIndexPage = lazyWithRetry(() => import('./pages/BlogIndexPage'));
const BlogArticlePage = lazyWithRetry(() => import('./pages/BlogArticlePage'));
import { SEO_SOFTWARE_PAGES } from './data/seoSoftwarePages';
const SolutionsPage = lazyWithRetry(() => import('./pages/SolutionsPage'));
const CompanyPage = lazyWithRetry(() => import('./pages/CompanyPage'));
const ReliabilityPage = lazyWithRetry(() => import('./pages/ReliabilityPage'));
const PricingPage = lazyWithRetry(() => import('./pages/PricingPage'));
const BillingPage = lazyWithRetry(ROUTE_IMPORTS['/app/billing']);
const NoSubscriptionPage = lazyWithRetry(() => import('./pages/billing/NoSubscriptionPage'));
const SelarActivatePage = lazyWithRetry(() => import('./pages/billing/SelarActivatePage'));
const AutomationStudioPage = lazyWithRetry(ROUTE_IMPORTS['/app/tax/automation-studio']);
const PublicCheckoutPage = lazyWithRetry(() => import('./pages/payment/PublicCheckoutPage'));
const PublicInvoicePaymentPage = lazyWithRetry(() => import('./pages/payment/PublicInvoicePaymentPage'));
const SupportPage = lazyWithRetry(ROUTE_IMPORTS['/app/support']);
const CustomersPage = lazyWithRetry(ROUTE_IMPORTS['/app/customers']);
const CreditNotesPage = lazyWithRetry(ROUTE_IMPORTS['/app/credit-notes']);
const RecurringSchedulesPage = lazyWithRetry(ROUTE_IMPORTS['/app/recurring']);
const FixedAssetsPage = lazyWithRetry(ROUTE_IMPORTS['/app/fixed-assets']);
const BudgetsPage = lazyWithRetry(ROUTE_IMPORTS['/app/budgets']);
const OpeningBalancesPage = lazyWithRetry(ROUTE_IMPORTS['/app/opening-balances']);
const ReferralsPage = lazyWithRetry(ROUTE_IMPORTS['/app/referrals']);
const AdminReferralsPage = lazyWithRetry(ROUTE_IMPORTS['/app/admin/referrals']);
const AdminSelarPage = lazyWithRetry(ROUTE_IMPORTS['/app/admin/selar']);
const PartnerPortalPage = lazyWithRetry(() => import('./pages/partner/PartnerPortalPage'));
const ReferralRedirectPage = lazyWithRetry(() => import('./pages/partner/ReferralRedirectPage'));
import { isReferralSubdomain } from './lib/referralService';

function RouteLoader() {
  return (
    <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{
        width: 32, height: 32,
        border: '3px solid var(--bg-border)',
        borderTopColor: 'var(--accent-primary)',
        borderRadius: '50%',
        animation: 'spin 0.8s linear infinite',
      }} />
    </div>
  );
}

// ── Auth guards ──────────────────────────────────────────────
function shouldShowNewUserOnboarding(user: any, isStaff: boolean): boolean {
  if (!user || isStaff) return false;
  if (user.user_metadata?.rova_onboarding_completed) return false;
  try {
    if (localStorage.getItem(`rova_onboarding_done_${user.id}`) === '1') return false;
  } catch {
    // ignore storage errors
  }
  const createdMs = user.created_at ? new Date(user.created_at).getTime() : 0;
  if (!createdMs || Number.isNaN(createdMs)) return false;
  // Trigger only for freshly created accounts (e.g., unused Gmail via Google OAuth or email signup)
  return Date.now() - createdMs < 5 * 60 * 1000;
}

function ProtectedRoute({ children, allowOnboarding = false }: { children: React.ReactNode; allowOnboarding?: boolean }) {
  const { user, isStaff, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-base)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <div style={{
            width: 40, height: 40,
            background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-light))',
            borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 0 24px var(--accent-border)', animation: 'spin 1.5s linear infinite',
          }} />
          <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading ROVA...</span>
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!allowOnboarding && location.pathname !== '/onboarding' && shouldShowNewUserOnboarding(user, isStaff)) {
    return <Navigate to="/onboarding" replace />;
  }
  return <>{children}</>;
}

function GuestRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/app" replace />;
  return <>{children}</>;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { isAdmin, loading } = useAuth();
  if (loading) return null;
  if (!isAdmin) return <Navigate to="/app" replace />;
  return <>{children}</>;
}

function PermissionRoute({ permission, children }: { permission: PermissionKey; children: React.ReactNode }) {
  const { isAdmin, can, loading } = useAuth();
  if (loading) return null;
  if (!isAdmin && !can(permission)) return <Navigate to="/app/dashboard" replace />;
  return <>{children}</>;
}

// ── Subscription guards ──────────────────────────────────────

/** Gates all app pages behind an active subscription.
 *  The billing page itself is always accessible so users can subscribe. */
function SubscriptionRoute({ children }: { children: React.ReactNode }) {
  const { isActive, hasTaxFilingPayment, loading } = useSubscription();
  const location = useLocation();
  if (loading) return null;
  // Always allow billing page through
  if (location.pathname === '/app/billing') return <>{children}</>;
  // Allow Tax Hub & PIT Statement Ledger routes for users who paid the ₦5,000 Tax Filing fee
  const isTaxRoute = location.pathname === '/app/tax' || location.pathname.startsWith('/app/tax/');
  if (hasTaxFilingPayment && isTaxRoute) return <>{children}</>;
  if (!isActive) return <NoSubscriptionPage />;
  return <>{children}</>;
}

/** Further restricts a route to Business plan holders only. */
function BusinessRoute({ children }: { children: React.ReactNode }) {
  const { isBusiness, isActive, loading } = useSubscription();
  if (loading) return null;
  if (!isActive) return <NoSubscriptionPage />;
  if (!isBusiness) {
    return (
      <div style={{ minHeight: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
        <div style={{ maxWidth: 420, textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>⭐</div>
          <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 12 }}>Business Plan Required</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.65, marginBottom: 24 }}>
            This feature is available on the ROVA Business plan (₦500/day or ₦15,000/month). Upgrade to unlock WhatsApp AI, payroll, staff accounts, and more.
          </p>
          <a href="/app/billing" style={{
            display: 'inline-flex', alignItems: 'center', gap: 8, padding: '12px 28px',
            background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
            color: 'white', borderRadius: 'var(--radius-lg)', fontWeight: 700, fontSize: 14, textDecoration: 'none',
          }}>
            Upgrade to Business
          </a>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

export default function App() {
  const onReferralSubdomain = isReferralSubdomain();

  if (onReferralSubdomain) {
    return (
      <QueryClientProvider client={queryClient}>
        <BrowserRouter unstable_useTransitions={false}>
          <AuthProvider>
            <Suspense fallback={<RouteLoader />}>
              <Routes>
                <Route path="/" element={<PartnerPortalPage />} />
                <Route path="/r/:code" element={<ReferralRedirectPage />} />
                <Route path="/partner" element={<PartnerPortalPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter unstable_useTransitions={false}>
        <AuthProvider>
          <Suspense fallback={<RouteLoader />}>
            <Routes>
          {/* Public pages */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/partner" element={<PartnerPortalPage />} />
          <Route path="/r/:code" element={<ReferralRedirectPage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/solutions" element={<SolutionsPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/company" element={<CompanyPage />} />
          <Route path="/reliability" element={<ReliabilityPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsOfServicePage />} />
          <Route path="/eula" element={<EulaPage />} />
          <Route path="/dpa" element={<DpaPage />} />
          <Route path="/cookies" element={<CookiePolicyPage />} />
          {SEO_SOFTWARE_PAGES.map((seoPage) => (
            <Route
              key={seoPage.slug}
              path={`/${seoPage.slug}`}
              element={<SeoSoftwarePage slug={seoPage.slug} />}
            />
          ))}
          <Route path="/blog" element={<BlogIndexPage />} />
          <Route path="/blog/:slug" element={<BlogArticlePage />} />
          <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
          <Route path="/signup" element={<GuestRoute><SignupPage /></GuestRoute>} />
          <Route path="/register" element={<GuestRoute><SignupPage /></GuestRoute>} />
          <Route path="/accept-invite" element={<AcceptInvitePage />} />
          <Route path="/selar/activate" element={<SelarActivatePage />} />
          <Route path="/onboarding" element={<ProtectedRoute allowOnboarding><WelcomeOnboardingPage /></ProtectedRoute>} />
          <Route path="/auth/callback/gmail" element={<ProtectedRoute><GmailCallbackPage /></ProtectedRoute>} />
          <Route path="/pay/invoice/:id" element={<PublicInvoicePaymentPage />} />
          <Route path="/invoice/pay/:id" element={<PublicInvoicePaymentPage />} />
          <Route path="/invoice/:id/pay" element={<PublicInvoicePaymentPage />} />
          <Route path="/pay/:slug" element={<PublicCheckoutPage />} />
          <Route path="/referrals" element={<PartnerPortalPage />} />
          <Route path="/admin/referrals" element={<Navigate to="/app/admin/referrals" replace />} />

          {/* Protected app — wrapped in SubscriptionProvider */}
          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <SubscriptionProvider>
                  <AppLayout />
                </SubscriptionProvider>
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/app/dashboard" replace />} />

            {/* These pages check subscription status */}
            <Route path="dashboard" element={<SubscriptionRoute><DashboardPage /></SubscriptionRoute>} />
            <Route path="payment" element={<SubscriptionRoute><PaymentPage /></SubscriptionRoute>} />
            <Route path="transactions" element={<SubscriptionRoute><TransactionsPage /></SubscriptionRoute>} />
            <Route path="invoices" element={<SubscriptionRoute><InvoicesPage /></SubscriptionRoute>} />
            <Route path="receipts" element={<SubscriptionRoute><ReceiptsPage /></SubscriptionRoute>} />
            <Route path="customers" element={<SubscriptionRoute><CustomersPage /></SubscriptionRoute>} />
            <Route path="credit-notes" element={<SubscriptionRoute><CreditNotesPage /></SubscriptionRoute>} />
            <Route path="recurring" element={<SubscriptionRoute><AdminRoute><RecurringSchedulesPage /></AdminRoute></SubscriptionRoute>} />
            <Route path="fixed-assets" element={<SubscriptionRoute><PermissionRoute permission="assets.view"><FixedAssetsPage /></PermissionRoute></SubscriptionRoute>} />
            <Route path="budgets" element={<SubscriptionRoute><AdminRoute><BudgetsPage /></AdminRoute></SubscriptionRoute>} />
            <Route path="opening-balances" element={<SubscriptionRoute><AdminRoute><OpeningBalancesPage /></AdminRoute></SubscriptionRoute>} />
            <Route path="expenses" element={<SubscriptionRoute><PermissionRoute permission="finance.view_expenses"><ExpensesPage /></PermissionRoute></SubscriptionRoute>} />
            <Route path="bills" element={<Navigate to="/app/expenses?tab=bills" replace />} />
            <Route path="assistant" element={<SubscriptionRoute><AssistantPage /></SubscriptionRoute>} />
            <Route path="voice" element={<Navigate to="/app/assistant?mode=voice" replace />} />
            <Route path="notes" element={<SubscriptionRoute><AdminRoute><NotesPage /></AdminRoute></SubscriptionRoute>} />
            <Route path="settings" element={<SubscriptionRoute><SettingsPage /></SubscriptionRoute>} />
            <Route path="notifications" element={<SubscriptionRoute><AdminRoute><NotificationsPage /></AdminRoute></SubscriptionRoute>} />

            {/* Billing, Referrals & Support — always accessible (no subscription gate) */}
            <Route path="billing" element={<AdminRoute><BillingPage /></AdminRoute>} />
            <Route path="referrals" element={<AdminRoute><ReferralsPage /></AdminRoute>} />
            <Route path="admin/referrals" element={<AdminRoute><AdminReferralsPage /></AdminRoute>} />
            <Route path="admin/selar" element={<AdminRoute><AdminSelarPage /></AdminRoute>} />
            <Route path="support" element={<SupportPage />} />

            {/* Financial Reports & Accounting — Owner or authorized Accountant */}
            <Route path="reports" element={<SubscriptionRoute><PermissionRoute permission="finance.view_reports"><ReportsPage /></PermissionRoute></SubscriptionRoute>} />
            <Route path="accounting" element={<SubscriptionRoute><PermissionRoute permission="finance.view_reports"><AccountingHubPage /></PermissionRoute></SubscriptionRoute>} />
            <Route path="ledger" element={<SubscriptionRoute><PermissionRoute permission="finance.view_reports"><GeneralLedgerPage /></PermissionRoute></SubscriptionRoute>} />
            <Route path="chart-of-accounts" element={<SubscriptionRoute><PermissionRoute permission="finance.view_reports"><ChartOfAccountsPage /></PermissionRoute></SubscriptionRoute>} />
            <Route path="journal-entries" element={<SubscriptionRoute><PermissionRoute permission="finance.view_reports"><JournalEntriesPage /></PermissionRoute></SubscriptionRoute>} />
            <Route path="trial-balance" element={<SubscriptionRoute><PermissionRoute permission="finance.view_reports"><TrialBalancePage /></PermissionRoute></SubscriptionRoute>} />
            <Route path="profit-loss" element={<SubscriptionRoute><PermissionRoute permission="finance.view_profit_loss"><ProfitLossPage /></PermissionRoute></SubscriptionRoute>} />
            <Route path="balance-sheet" element={<SubscriptionRoute><PermissionRoute permission="finance.view_reports"><BalanceSheetPage /></PermissionRoute></SubscriptionRoute>} />
            <Route path="cash-flow" element={<SubscriptionRoute><PermissionRoute permission="finance.view_cash_flow"><CashFlowPage /></PermissionRoute></SubscriptionRoute>} />
            <Route path="changes-in-equity" element={<SubscriptionRoute><PermissionRoute permission="finance.view_reports"><ChangesInEquityPage /></PermissionRoute></SubscriptionRoute>} />
            <Route path="financial-notes" element={<SubscriptionRoute><PermissionRoute permission="finance.view_reports"><FinancialNotesPage /></PermissionRoute></SubscriptionRoute>} />
            <Route path="tax" element={<SubscriptionRoute><AdminRoute><TaxPage /></AdminRoute></SubscriptionRoute>} />
            <Route path="tax/cit/new" element={<SubscriptionRoute><AdminRoute><NrsCitWizardPage /></AdminRoute></SubscriptionRoute>} />
            <Route path="tax/cit/:filingId" element={<SubscriptionRoute><AdminRoute><NrsCitWizardPage /></AdminRoute></SubscriptionRoute>} />
            <Route path="tax/pit/new" element={<SubscriptionRoute><AdminRoute><PitWizardPage /></AdminRoute></SubscriptionRoute>} />
            <Route path="tax/pit/admin" element={<SubscriptionRoute><AdminRoute><PitAdminDashboardPage /></AdminRoute></SubscriptionRoute>} />
            <Route path="tax/statement-ledger" element={<SubscriptionRoute><AdminRoute><TaxStatementLedgerPage /></AdminRoute></SubscriptionRoute>} />
            <Route path="tax/automation-studio" element={<SubscriptionRoute><AdminRoute><AutomationStudioPage /></AdminRoute></SubscriptionRoute>} />

            {/* Included in both Basic & Business plans — RBAC gated */}
            <Route path="inventory" element={<SubscriptionRoute><PermissionRoute permission="inventory.view"><InventoryPage /></PermissionRoute></SubscriptionRoute>} />

            {/* Business plan only — RBAC gated */}
            <Route path="payroll" element={<SubscriptionRoute><PermissionRoute permission="payroll.view_salaries"><BusinessRoute><PayrollPage /></BusinessRoute></PermissionRoute></SubscriptionRoute>} />
            <Route path="team" element={<SubscriptionRoute><PermissionRoute permission="settings.manage_staff"><BusinessRoute><TeamPage /></BusinessRoute></PermissionRoute></SubscriptionRoute>} />
            <Route path="team/onboard" element={<SubscriptionRoute><AdminRoute><BusinessRoute><OnboardingPage /></BusinessRoute></AdminRoute></SubscriptionRoute>} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          <PwaInstallPrompt />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
