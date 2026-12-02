import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import type { PermissionKey } from './lib/rbac';
import { SubscriptionProvider, useSubscription } from './contexts/SubscriptionContext';
import AppLayout from './components/layout/AppLayout';
import PwaInstallPrompt from './components/pwa/PwaInstallPrompt';

// Route-level code splitting: pages load on-demand instead of bloating the initial bundle
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const SignupPage = lazy(() => import('./pages/auth/SignupPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const PaymentPage = lazy(() => import('./pages/payment/PaymentPage'));
const TransactionsPage = lazy(() => import('./pages/TransactionsPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const TaxPage = lazy(() => import('./pages/TaxPage'));
const NrsCitWizardPage = lazy(() => import('./pages/tax/NrsCitWizardPage'));
const PitWizardPage = lazy(() => import('./pages/tax/PitWizardPage'));
const PitAdminDashboardPage = lazy(() => import('./pages/tax/PitAdminDashboardPage'));
const InvoicesPage = lazy(() => import('./pages/InvoicesPage'));
const ReceiptsPage = lazy(() => import('./pages/ReceiptsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const AccountingHubPage = lazy(() => import('./pages/accounting/AccountingHubPage'));
const GeneralLedgerPage = lazy(() => import('./pages/accounting/GeneralLedgerPage'));
const ChartOfAccountsPage = lazy(() => import('./pages/accounting/ChartOfAccountsPage'));
const JournalEntriesPage = lazy(() => import('./pages/accounting/JournalEntriesPage'));
const TrialBalancePage = lazy(() => import('./pages/accounting/TrialBalancePage'));
const ProfitLossPage = lazy(() => import('./pages/statements/ProfitLossPage'));
const BalanceSheetPage = lazy(() => import('./pages/statements/BalanceSheetPage'));
const CashFlowPage = lazy(() => import('./pages/statements/CashFlowPage'));
const ChangesInEquityPage = lazy(() => import('./pages/statements/ChangesInEquityPage'));
const FinancialNotesPage = lazy(() => import('./pages/statements/FinancialNotesPage'));
const NotesPage = lazy(() => import('./pages/notes/NotesPage'));
const PayrollPage = lazy(() => import('./pages/payroll/PayrollPage'));
const AssistantPage = lazy(() => import('./pages/AssistantPage'));
const InventoryPage = lazy(() => import('./pages/inventory/InventoryPage'));
const TeamPage = lazy(() => import('./pages/team/TeamPage'));
const OnboardingPage = lazy(() => import('./pages/team/OnboardingPage'));
const NotificationsPage = lazy(() => import('./pages/notifications/NotificationsPage'));
const ExpensesPage = lazy(() => import('./pages/ExpensesPage'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const FeaturesPage = lazy(() => import('./pages/FeaturesPage'));
const AcceptInvitePage = lazy(() => import('./pages/auth/AcceptInvitePage'));
const GmailCallbackPage = lazy(() => import('./pages/auth/GmailCallbackPage'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'));
const TermsOfServicePage = lazy(() => import('./pages/TermsOfServicePage'));
const SolutionsPage = lazy(() => import('./pages/SolutionsPage'));
const CompanyPage = lazy(() => import('./pages/CompanyPage'));
const PricingPage = lazy(() => import('./pages/PricingPage'));
const BillingPage = lazy(() => import('./pages/billing/BillingPage'));
const NoSubscriptionPage = lazy(() => import('./pages/billing/NoSubscriptionPage'));
const AutomationStudioPage = lazy(() => import('./pages/admin/AutomationStudioPage'));
const PublicCheckoutPage = lazy(() => import('./pages/payment/PublicCheckoutPage'));
const PublicInvoicePaymentPage = lazy(() => import('./pages/payment/PublicInvoicePaymentPage'));
const SupportPage = lazy(() => import('./pages/SupportPage'));
const CustomersPage = lazy(() => import('./pages/CustomersPage'));
const CreditNotesPage = lazy(() => import('./pages/CreditNotesPage'));
const RecurringSchedulesPage = lazy(() => import('./pages/accounting/RecurringSchedulesPage'));
const FixedAssetsPage = lazy(() => import('./pages/accounting/FixedAssetsPage'));
const BudgetsPage = lazy(() => import('./pages/accounting/BudgetsPage'));
const OpeningBalancesPage = lazy(() => import('./pages/accounting/OpeningBalancesPage'));
const ReferralsPage = lazy(() => import('./pages/ReferralsPage'));
const AdminReferralsPage = lazy(() => import('./pages/admin/AdminReferralsPage'));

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
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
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
  const { isActive, loading } = useSubscription();
  const location = useLocation();
  if (loading) return null;
  // Always allow billing page through
  if (location.pathname === '/app/billing') return <>{children}</>;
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
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Suspense fallback={<RouteLoader />}>
            <Routes>
          {/* Public pages */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/solutions" element={<SolutionsPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/company" element={<CompanyPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsOfServicePage />} />
          <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
          <Route path="/signup" element={<GuestRoute><SignupPage /></GuestRoute>} />
          <Route path="/register" element={<GuestRoute><SignupPage /></GuestRoute>} />
          <Route path="/accept-invite" element={<AcceptInvitePage />} />
          <Route path="/auth/callback/gmail" element={<ProtectedRoute><GmailCallbackPage /></ProtectedRoute>} />
          <Route path="/pay/invoice/:id" element={<PublicInvoicePaymentPage />} />
          <Route path="/invoice/pay/:id" element={<PublicInvoicePaymentPage />} />
          <Route path="/invoice/:id/pay" element={<PublicInvoicePaymentPage />} />
          <Route path="/pay/:slug" element={<PublicCheckoutPage />} />
          <Route path="/referrals" element={<Navigate to="/app/referrals" replace />} />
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
            <Route path="notes" element={<SubscriptionRoute><AdminRoute><NotesPage /></AdminRoute></SubscriptionRoute>} />
            <Route path="settings" element={<SubscriptionRoute><SettingsPage /></SubscriptionRoute>} />
            <Route path="notifications" element={<SubscriptionRoute><AdminRoute><NotificationsPage /></AdminRoute></SubscriptionRoute>} />

            {/* Billing, Referrals & Support — always accessible (no subscription gate) */}
            <Route path="billing" element={<AdminRoute><BillingPage /></AdminRoute>} />
            <Route path="referrals" element={<AdminRoute><ReferralsPage /></AdminRoute>} />
            <Route path="admin/referrals" element={<AdminRoute><AdminReferralsPage /></AdminRoute>} />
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
            <Route path="tax/automation-studio" element={<SubscriptionRoute><AdminRoute><AutomationStudioPage /></AdminRoute></SubscriptionRoute>} />

            {/* Business plan only — RBAC gated */}
            <Route path="payroll" element={<SubscriptionRoute><PermissionRoute permission="payroll.view_salaries"><BusinessRoute><PayrollPage /></BusinessRoute></PermissionRoute></SubscriptionRoute>} />
            <Route path="team" element={<SubscriptionRoute><PermissionRoute permission="settings.manage_staff"><BusinessRoute><TeamPage /></BusinessRoute></PermissionRoute></SubscriptionRoute>} />
            <Route path="team/onboard" element={<SubscriptionRoute><AdminRoute><BusinessRoute><OnboardingPage /></BusinessRoute></AdminRoute></SubscriptionRoute>} />
            <Route path="inventory" element={<SubscriptionRoute><PermissionRoute permission="inventory.view"><BusinessRoute><InventoryPage /></BusinessRoute></PermissionRoute></SubscriptionRoute>} />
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
