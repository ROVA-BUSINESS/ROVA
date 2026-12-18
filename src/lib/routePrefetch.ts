/**
 * Centralized route dynamic-import registry and prefetch helpers.
 * Shared by App.tsx (lazyWithRetry) and Sidebar/AppLayout (hover/idle prefetching)
 * so sidebar clicks resolve instantaneously instead of blocking on cold chunk downloads.
 */

export const ROUTE_IMPORTS = {
  '/app/dashboard': () => import('../pages/DashboardPage'),
  '/app/payment': () => import('../pages/payment/PaymentPage'),
  '/app/transactions': () => import('../pages/TransactionsPage'),
  '/app/invoices': () => import('../pages/InvoicesPage'),
  '/app/receipts': () => import('../pages/ReceiptsPage'),
  '/app/customers': () => import('../pages/CustomersPage'),
  '/app/credit-notes': () => import('../pages/CreditNotesPage'),
  '/app/recurring': () => import('../pages/accounting/RecurringSchedulesPage'),
  '/app/fixed-assets': () => import('../pages/accounting/FixedAssetsPage'),
  '/app/budgets': () => import('../pages/accounting/BudgetsPage'),
  '/app/opening-balances': () => import('../pages/accounting/OpeningBalancesPage'),
  '/app/expenses': () => import('../pages/ExpensesPage'),
  '/app/assistant': () => import('../pages/AssistantPage'),
  '/app/notes': () => import('../pages/notes/NotesPage'),
  '/app/settings': () => import('../pages/SettingsPage'),
  '/app/notifications': () => import('../pages/notifications/NotificationsPage'),
  '/app/billing': () => import('../pages/billing/BillingPage'),
  '/app/referrals': () => import('../pages/ReferralsPage'),
  '/app/admin/referrals': () => import('../pages/admin/AdminReferralsPage'),
  '/app/admin/selar': () => import('../pages/admin/AdminSelarPage'),
  '/app/support': () => import('../pages/SupportPage'),
  '/app/reports': () => import('../pages/ReportsPage'),
  '/app/accounting': () => import('../pages/accounting/AccountingHubPage'),
  '/app/ledger': () => import('../pages/accounting/GeneralLedgerPage'),
  '/app/chart-of-accounts': () => import('../pages/accounting/ChartOfAccountsPage'),
  '/app/journal-entries': () => import('../pages/accounting/JournalEntriesPage'),
  '/app/trial-balance': () => import('../pages/accounting/TrialBalancePage'),
  '/app/profit-loss': () => import('../pages/statements/ProfitLossPage'),
  '/app/balance-sheet': () => import('../pages/statements/BalanceSheetPage'),
  '/app/cash-flow': () => import('../pages/statements/CashFlowPage'),
  '/app/changes-in-equity': () => import('../pages/statements/ChangesInEquityPage'),
  '/app/financial-notes': () => import('../pages/statements/FinancialNotesPage'),
  '/app/tax': () => import('../pages/TaxPage'),
  '/app/tax/cit/new': () => import('../pages/tax/NrsCitWizardPage'),
  '/app/tax/pit/new': () => import('../pages/tax/PitWizardPage'),
  '/app/tax/pit/admin': () => import('../pages/tax/PitAdminDashboardPage'),
  '/app/tax/statement-ledger': () => import('../pages/tax/TaxStatementLedgerPage'),
  '/app/tax/automation-studio': () => import('../pages/admin/AutomationStudioPage'),
  '/app/inventory': () => import('../pages/inventory/InventoryPage'),
  '/app/payroll': () => import('../pages/payroll/PayrollPage'),
  '/app/team': () => import('../pages/team/TeamPage'),
  '/app/team/onboard': () => import('../pages/team/OnboardingPage'),
} as const;

export type AppRoutePath = keyof typeof ROUTE_IMPORTS;

const prefetchedPaths = new Set<string>();

/**
 * Prefetches the JS chunk for a route path at most once per session.
 */
export function prefetchRoute(path: string): void {
  if (typeof window === 'undefined') return;
  const cleanPath = path.split(/[?#]/)[0];
  if (prefetchedPaths.has(cleanPath)) return;
  const loader = ROUTE_IMPORTS[cleanPath as AppRoutePath];
  if (!loader) return;

  prefetchedPaths.add(cleanPath);
  void loader().catch(() => {
    // Allow retry if a transient network error occurred
    prefetchedPaths.delete(cleanPath);
  });
}

const CORE_PREFETCH_BATCHES: AppRoutePath[][] = [
  ['/app/payment', '/app/invoices', '/app/expenses'],
  ['/app/transactions', '/app/reports', '/app/accounting'],
  ['/app/assistant', '/app/inventory', '/app/settings'],
  ['/app/tax', '/app/payroll', '/app/notes', '/app/billing'],
];

/**
 * Gently pre-warms primary sidebar route chunks during browser idle time
 * so first-time clicks respond immediately without stealing initial render bandwidth.
 */
export function scheduleCoreRoutePrefetch(isStaff = false): () => void {
  if (typeof window === 'undefined') return () => {};
  const conn = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
    return () => {};
  }

  let cancelled = false;
  const timerIds: number[] = [];

  const runBatch = (batchIdx: number) => {
    if (cancelled || batchIdx >= CORE_PREFETCH_BATCHES.length) return;
    const batch = CORE_PREFETCH_BATCHES[batchIdx].filter((p) =>
      !isStaff || (p !== '/app/tax' && p !== '/app/billing' && p !== '/app/notes')
    );
    batch.forEach((route) => prefetchRoute(route));

    const scheduleNext = () => {
      if (cancelled) return;
      const t = window.setTimeout(() => runBatch(batchIdx + 1), 650);
      timerIds.push(t);
    };

    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (typeof ric === 'function') {
      ric(scheduleNext, { timeout: 2000 });
    } else {
      scheduleNext();
    }
  };

  const initialDelay = window.setTimeout(() => runBatch(0), 1400);
  timerIds.push(initialDelay);

  return () => {
    cancelled = true;
    timerIds.forEach((id) => window.clearTimeout(id));
  };
}
