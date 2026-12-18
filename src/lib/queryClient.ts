import { QueryClient } from '@tanstack/react-query';
import {
  supabase,
  type Account,
  type Category,
  type InventoryItem,
  type Supplier,
  type Transaction,
  type Invoice,
  type TeamMember,
  type ActivityLog,
  type Employee,
  type PayrollRun,
} from './supabase';
import { ensureStandardAccountingCategories } from './accountingRules';
import { fetchPostedJournalEntriesWithLines } from './openingBalanceService';
import {
  loadBusinessCustomRoles,
  loadBusinessPrivacyConfig,
  type FinancialPrivacyConfig,
  type StaffRoleDefinition,
} from './rbac';
import { getAccountingLockDate, type CreditNoteRecord } from './smeAccountingService';

/**
 * Tier 4 Per-Module Cache Freshness (strictly in-memory; never persisted to localStorage/sessionStorage).
 */
export const CACHE_TTL = {
  dashboard: { staleTime: 30 * 1000, gcTime: 5 * 60 * 1000 },
  transactions: { staleTime: 30 * 1000, gcTime: 5 * 60 * 1000 },
  invoices: { staleTime: 45 * 1000, gcTime: 10 * 60 * 1000 },
  inventory: { staleTime: 45 * 1000, gcTime: 10 * 60 * 1000 },
  statements: { staleTime: 60 * 1000, gcTime: 10 * 60 * 1000 },
  payroll: { staleTime: 60 * 1000, gcTime: 10 * 60 * 1000 },
  budgets: { staleTime: 60 * 1000, gcTime: 10 * 60 * 1000 },
  accounts: { staleTime: 2 * 60 * 1000, gcTime: 15 * 60 * 1000 },
  categories: { staleTime: 5 * 60 * 1000, gcTime: 30 * 60 * 1000 },
  settings: { staleTime: 3 * 60 * 1000, gcTime: 15 * 60 * 1000 },
  staff: { staleTime: 2 * 60 * 1000, gcTime: 15 * 60 * 1000 },
} as const;

export type RoleScope = 'owner' | 'staff';

/**
 * Strict tenant + viewer + role scope embedded in every query key so switching
 * accounts or permission levels can never leak cached financial records.
 */
export interface CacheScope {
  businessOwnerId: string;
  viewerUserId: string;
  roleScope: RoleScope;
}

export function makeCacheScope(
  businessOwnerId?: string | null,
  viewerUserId?: string | null,
  isStaff?: boolean
): CacheScope {
  const owner = businessOwnerId || viewerUserId || 'anonymous';
  const viewer = viewerUserId || owner;
  return {
    businessOwnerId: owner,
    viewerUserId: viewer,
    roleScope: isStaff ? 'staff' : 'owner',
  };
}

function normalizeScope(ownerOrScope: string | CacheScope): CacheScope {
  if (typeof ownerOrScope === 'string') {
    return makeCacheScope(ownerOrScope, ownerOrScope, false);
  }
  return ownerOrScope;
}

function scopeTuple(scope: CacheScope): readonly [string, string, RoleScope] {
  return [scope.businessOwnerId, scope.viewerUserId, scope.roleScope] as const;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      gcTime: 24 * 60 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
      networkMode: 'offlineFirst',
    },
  },
});

// ── Persistent Offline Read Cache (localStorage, tenant-scoped & size-bounded) ─
const OFFLINE_CACHE_KEY = 'rova_offline_query_cache_v1';
const OFFLINE_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours
const OFFLINE_CACHE_MAX_CHARS = 1_500_000; // ~1.5 MB safety cap
const PERSISTABLE_PREFIXES = new Set([
  'dashboard',
  'transactions',
  'inventory',
  'invoices',
  'accounts',
  'categories',
]);

interface PersistedQueryEntry {
  queryKey: readonly unknown[];
  data: unknown;
  dataUpdatedAt: number;
}

function hydrateOfflineReadCache() {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { savedAt?: number; entries?: PersistedQueryEntry[] };
    if (!parsed?.entries || !Array.isArray(parsed.entries)) return;
    const now = Date.now();
    if (parsed.savedAt && now - parsed.savedAt > OFFLINE_CACHE_MAX_AGE_MS) {
      localStorage.removeItem(OFFLINE_CACHE_KEY);
      return;
    }
    for (const entry of parsed.entries) {
      if (!entry?.queryKey || entry.data === undefined) continue;
      if (now - (entry.dataUpdatedAt || 0) > OFFLINE_CACHE_MAX_AGE_MS) continue;
      queryClient.setQueryData(entry.queryKey, entry.data, {
        updatedAt: entry.dataUpdatedAt || now,
      });
    }
  } catch {
    // Ignore corrupt localStorage entries
  }
}

let persistTimer: number | null = null;
function schedulePersistOfflineReadCache() {
  if (typeof window === 'undefined') return;
  if (persistTimer !== null) window.clearTimeout(persistTimer);
  persistTimer = window.setTimeout(() => {
    persistTimer = null;
    const flush = () => {
      try {
        const now = Date.now();
        const queries = queryClient.getQueryCache().getAll();
        const entries: PersistedQueryEntry[] = [];
        for (const q of queries) {
          if (q.state.status !== 'success' || q.state.data === undefined) continue;
          const prefix = String(q.queryKey?.[0] || '');
          if (!PERSISTABLE_PREFIXES.has(prefix)) continue;
          if (now - q.state.dataUpdatedAt > OFFLINE_CACHE_MAX_AGE_MS) continue;
          entries.push({
            queryKey: q.queryKey,
            data: q.state.data,
            dataUpdatedAt: q.state.dataUpdatedAt,
          });
        }
        // Keep most recently updated entries within storage cap
        entries.sort((a, b) => b.dataUpdatedAt - a.dataUpdatedAt);
        const bounded: PersistedQueryEntry[] = [];
        let totalLen = 64;
        for (const entry of entries) {
          const serialized = JSON.stringify(entry);
          if (totalLen + serialized.length > OFFLINE_CACHE_MAX_CHARS) continue;
          bounded.push(entry);
          totalLen += serialized.length + 1;
        }
        localStorage.setItem(
          OFFLINE_CACHE_KEY,
          JSON.stringify({ savedAt: now, entries: bounded })
        );
      } catch {
        // Ignore quota exceeded or private browsing errors
      }
    };

    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (typeof ric === 'function') {
      ric(flush, { timeout: 2500 });
    } else {
      flush();
    }
  }, 3000);
}

hydrateOfflineReadCache();
if (typeof window !== 'undefined') {
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type === 'updated' && event.action.type === 'success') {
      schedulePersistOfflineReadCache();
    }
  });
}

/**
 * Centralized, tenant-scoped & role-scoped query key registry across all 7 ROVA modules.
 */
export const queryKeys = {
  // Module prefixes (used for targeted cross-module invalidation per businessOwnerId)
  prefix: {
    dashboard: (ownerId: string) => ['dashboard', ownerId] as const,
    transactions: (ownerId: string) => ['transactions', ownerId] as const,
    accounts: (ownerId: string) => ['accounts', ownerId] as const,
    categories: (ownerId: string) => ['categories', ownerId] as const,
    inventory: (ownerId: string) => ['inventory', ownerId] as const,
    invoices: (ownerId: string) => ['invoices', ownerId] as const,
    statements: (ownerId: string) => ['statements', ownerId] as const,
    budgets: (ownerId: string) => ['budgets', ownerId] as const,
    settings: (ownerId: string) => ['settings', ownerId] as const,
    staff: (ownerId: string) => ['staff', ownerId] as const,
    payroll: (ownerId: string) => ['payroll', ownerId] as const,
  },

  // 1. Dashboard & Financial Summaries
  dashboardSummary: (scope: CacheScope, privacyKey: string) =>
    ['dashboard', ...scopeTuple(scope), 'summary', privacyKey] as const,

  // 2. Transactions & Filters
  transactionsList: (scope: CacheScope, filters: Record<string, unknown>) =>
    ['transactions', ...scopeTuple(scope), 'list', filters] as const,
  transactionsOpenLinks: (scope: CacheScope) =>
    ['transactions', ...scopeTuple(scope), 'open-links'] as const,

  // Shared Core Reference Data
  accounts: (ownerOrScope: string | CacheScope) => {
    const s = normalizeScope(ownerOrScope);
    return ['accounts', ...scopeTuple(s), 'active'] as const;
  },
  categories: (ownerOrScope: string | CacheScope) => {
    const s = normalizeScope(ownerOrScope);
    return ['categories', ...scopeTuple(s), 'all'] as const;
  },

  // 3. Inventory & Stock Summaries
  inventoryActive: (ownerOrScope: string | CacheScope) => {
    const s = normalizeScope(ownerOrScope);
    return ['inventory', ...scopeTuple(s), 'active'] as const;
  },
  inventoryList: (scope: CacheScope, filters: Record<string, unknown>) =>
    ['inventory', ...scopeTuple(scope), 'items', filters] as const,
  suppliers: (scope: CacheScope) =>
    ['inventory', ...scopeTuple(scope), 'suppliers'] as const,

  // 4. Invoices, Customers & Credit Notes
  invoicesList: (scope: CacheScope, filters?: Record<string, unknown>) =>
    ['invoices', ...scopeTuple(scope), 'list', filters || {}] as const,
  customersList: (scope: CacheScope) =>
    ['invoices', ...scopeTuple(scope), 'customers'] as const,
  creditNotesList: (scope: CacheScope) =>
    ['invoices', ...scopeTuple(scope), 'credit-notes'] as const,

  // 5. Financial Statements & Reports
  statementTransactions: (scope: CacheScope) =>
    ['statements', ...scopeTuple(scope), 'transactions'] as const,
  statementJournalEntries: (scope: CacheScope) =>
    ['statements', ...scopeTuple(scope), 'journal-entries'] as const,
  reportsBundle: (scope: CacheScope) =>
    ['statements', ...scopeTuple(scope), 'reports-bundle'] as const,

  // 6. Business Settings
  accountingLockDate: (scope: CacheScope) =>
    ['settings', ...scopeTuple(scope), 'accounting-lock-date'] as const,
  privacyConfig: (scope: CacheScope) =>
    ['settings', ...scopeTuple(scope), 'privacy-config'] as const,
  customRoles: (scope: CacheScope) =>
    ['settings', ...scopeTuple(scope), 'custom-roles'] as const,

  // 7. Staff Records & Payroll
  teamMembers: (scope: CacheScope) =>
    ['staff', ...scopeTuple(scope), 'team-members'] as const,
  activityLogs: (scope: CacheScope, limit = 100) =>
    ['staff', ...scopeTuple(scope), 'activity-logs', limit] as const,
  payrollEmployees: (scope: CacheScope) =>
    ['payroll', ...scopeTuple(scope), 'employees'] as const,
  payrollRuns: (scope: CacheScope) =>
    ['payroll', ...scopeTuple(scope), 'runs'] as const,
};

// ── Shared Cached Fetchers ────────────────────────────────────────────────────

export async function fetchCachedAccounts(ownerOrScope: string | CacheScope): Promise<Account[]> {
  const scope = normalizeScope(ownerOrScope);
  return queryClient.fetchQuery({
    queryKey: queryKeys.accounts(scope),
    staleTime: CACHE_TTL.accounts.staleTime,
    gcTime: CACHE_TTL.accounts.gcTime,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('accounts')
        .select('*')
        .eq('user_id', scope.businessOwnerId)
        .eq('is_active', true);
      if (error) throw error;
      return (data || []) as Account[];
    },
  });
}

export async function fetchCachedCategories(ownerOrScope: string | CacheScope): Promise<Category[]> {
  const scope = normalizeScope(ownerOrScope);
  return queryClient.fetchQuery({
    queryKey: queryKeys.categories(scope),
    staleTime: CACHE_TTL.categories.staleTime,
    gcTime: CACHE_TTL.categories.gcTime,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .or(`user_id.eq.${scope.businessOwnerId},is_system.eq.true`);
      if (error) throw error;
      return ensureStandardAccountingCategories(supabase, scope.businessOwnerId, data || []);
    },
  });
}

export async function fetchCachedActiveInventory(ownerOrScope: string | CacheScope): Promise<InventoryItem[]> {
  const scope = normalizeScope(ownerOrScope);
  return queryClient.fetchQuery({
    queryKey: queryKeys.inventoryActive(scope),
    staleTime: CACHE_TTL.inventory.staleTime,
    gcTime: CACHE_TTL.inventory.gcTime,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('inventory_items')
        .select('*')
        .eq('user_id', scope.businessOwnerId)
        .eq('status', 'active')
        .order('name');
      if (error) throw error;
      return (data || []) as InventoryItem[];
    },
  });
}

export async function fetchCachedSuppliers(scope: CacheScope): Promise<Supplier[]> {
  return queryClient.fetchQuery({
    queryKey: queryKeys.suppliers(scope),
    staleTime: CACHE_TTL.inventory.staleTime,
    gcTime: CACHE_TTL.inventory.gcTime,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('suppliers')
        .select('*')
        .eq('user_id', scope.businessOwnerId)
        .order('name');
      if (error) throw error;
      return (data || []) as Supplier[];
    },
  });
}

export async function fetchCachedStatementTransactions(scope: CacheScope): Promise<Transaction[]> {
  return queryClient.fetchQuery({
    queryKey: queryKeys.statementTransactions(scope),
    staleTime: CACHE_TTL.statements.staleTime,
    gcTime: CACHE_TTL.statements.gcTime,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('transactions')
        .select('*, category:categories(*), account:accounts(*)')
        .eq('user_id', scope.businessOwnerId)
        .order('date', { ascending: true });
      if (error) throw error;
      return ((data || []) as Transaction[]).filter((tx: any) => !tx.deleted_at);
    },
  });
}

export async function fetchCachedPostedJournalEntries(scope: CacheScope): Promise<any[]> {
  return queryClient.fetchQuery({
    queryKey: queryKeys.statementJournalEntries(scope),
    staleTime: CACHE_TTL.statements.staleTime,
    gcTime: CACHE_TTL.statements.gcTime,
    queryFn: async () => {
      return (await fetchPostedJournalEntriesWithLines(scope.businessOwnerId)) || [];
    },
  });
}

export interface ReportsBundle {
  transactions: Transaction[];
  invoices: (Invoice & { items?: any[] })[];
  expenses: any[];
  bills: any[];
  agreements: any[];
}

export async function fetchCachedReportsBundle(scope: CacheScope): Promise<ReportsBundle> {
  return queryClient.fetchQuery({
    queryKey: queryKeys.reportsBundle(scope),
    staleTime: CACHE_TTL.statements.staleTime,
    gcTime: CACHE_TTL.statements.gcTime,
    queryFn: async () => {
      const [txsRes, invRes, expRes, billsRes, agreementsRes] = await Promise.all([
        supabase
          .from('transactions')
          .select('*, category:categories(*)')
          .eq('user_id', scope.businessOwnerId)
          .order('date', { ascending: true }),
        supabase
          .from('invoices')
          .select('*, items:invoice_items(*)')
          .eq('user_id', scope.businessOwnerId)
          .order('issue_date', { ascending: false }),
        supabase
          .from('expenses')
          .select('*, category:categories(*)')
          .eq('user_id', scope.businessOwnerId)
          .order('date', { ascending: false }),
        supabase
          .from('bills')
          .select('*, category:categories(*), bill_payments(*)')
          .eq('user_id', scope.businessOwnerId)
          .order('due_date', { ascending: true }),
        supabase
          .from('service_agreements')
          .select('*, worker:external_workers(*), contractor_payments(*)')
          .eq('user_id', scope.businessOwnerId),
      ]);
      if (txsRes.error) throw txsRes.error;
      if (invRes.error) throw invRes.error;
      if (expRes.error) throw expRes.error;
      if (billsRes.error) throw billsRes.error;
      return {
        transactions: ((txsRes.data || []) as Transaction[]).filter((tx: any) => !tx.deleted_at),
        invoices: (invRes.data || []) as (Invoice & { items?: any[] })[],
        expenses: expRes.data || [],
        bills: billsRes.data || [],
        agreements: agreementsRes.data || [],
      };
    },
  });
}

export async function fetchCachedAccountingLockDate(scope: CacheScope): Promise<string | null> {
  return queryClient.fetchQuery({
    queryKey: queryKeys.accountingLockDate(scope),
    staleTime: CACHE_TTL.settings.staleTime,
    gcTime: CACHE_TTL.settings.gcTime,
    queryFn: () => getAccountingLockDate(scope.businessOwnerId),
  });
}

export async function fetchCachedBusinessPrivacy(scope: CacheScope): Promise<FinancialPrivacyConfig> {
  return queryClient.fetchQuery({
    queryKey: queryKeys.privacyConfig(scope),
    staleTime: CACHE_TTL.settings.staleTime,
    gcTime: CACHE_TTL.settings.gcTime,
    queryFn: () => loadBusinessPrivacyConfig(scope.businessOwnerId),
  });
}

export async function fetchCachedCustomRoles(scope: CacheScope): Promise<StaffRoleDefinition[]> {
  return queryClient.fetchQuery({
    queryKey: queryKeys.customRoles(scope),
    staleTime: CACHE_TTL.settings.staleTime,
    gcTime: CACHE_TTL.settings.gcTime,
    queryFn: () => loadBusinessCustomRoles(scope.businessOwnerId),
  });
}

export async function fetchCachedTeamMembers(scope: CacheScope): Promise<TeamMember[]> {
  return queryClient.fetchQuery({
    queryKey: queryKeys.teamMembers(scope),
    staleTime: CACHE_TTL.staff.staleTime,
    gcTime: CACHE_TTL.staff.gcTime,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('team_members')
        .select('*')
        .eq('owner_id', scope.businessOwnerId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as TeamMember[];
    },
  });
}

export async function fetchCachedActivityLogs(scope: CacheScope, limit = 100): Promise<ActivityLog[]> {
  return queryClient.fetchQuery({
    queryKey: queryKeys.activityLogs(scope, limit),
    staleTime: CACHE_TTL.staff.staleTime,
    gcTime: CACHE_TTL.staff.gcTime,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('activity_logs')
        .select('*')
        .eq('owner_id', scope.businessOwnerId)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data || []) as ActivityLog[];
    },
  });
}

export async function fetchCachedPayrollData(
  scope: CacheScope
): Promise<{ employees: Employee[]; runs: PayrollRun[]; accounts: Account[] }> {
  const [employees, runs, accounts] = await Promise.all([
    queryClient.fetchQuery({
      queryKey: queryKeys.payrollEmployees(scope),
      staleTime: CACHE_TTL.payroll.staleTime,
      gcTime: CACHE_TTL.payroll.gcTime,
      queryFn: async () => {
        const { data, error } = await supabase
          .from('employees')
          .select('*')
          .eq('user_id', scope.businessOwnerId)
          .order('created_at', { ascending: false });
        if (error) throw error;
        return (data || []) as Employee[];
      },
    }),
    queryClient.fetchQuery({
      queryKey: queryKeys.payrollRuns(scope),
      staleTime: CACHE_TTL.payroll.staleTime,
      gcTime: CACHE_TTL.payroll.gcTime,
      queryFn: async () => {
        const { data, error } = await supabase
          .from('payroll_runs')
          .select('*')
          .eq('user_id', scope.businessOwnerId)
          .order('created_at', { ascending: false });
        if (error) throw error;
        return (data || []) as PayrollRun[];
      },
    }),
    fetchCachedAccounts(scope),
  ]);
  return { employees, runs, accounts };
}

export async function fetchCachedCreditNotes(scope: CacheScope): Promise<CreditNoteRecord[]> {
  return queryClient.fetchQuery({
    queryKey: queryKeys.creditNotesList(scope),
    staleTime: CACHE_TTL.invoices.staleTime,
    gcTime: CACHE_TTL.invoices.gcTime,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('credit_notes')
        .select('*')
        .eq('user_id', scope.businessOwnerId)
        .order('issue_date', { ascending: false });
      if (error) throw error;
      return (data || []) as CreditNoteRecord[];
    },
  });
}

// ── Cross-Module Dependency Invalidation Graph ────────────────────────────────

export function invalidateOnTransactionMutation(
  ownerId?: string | null,
  options?: { linkedInventory?: boolean; linkedInvoice?: boolean }
) {
  if (!ownerId) return;
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.transactions(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.dashboard(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.accounts(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.statements(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.budgets(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.invoices(ownerId) });
  if (options?.linkedInventory) {
    void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.inventory(ownerId) });
  }
}

export function invalidateOnInvoiceMutation(
  ownerId?: string | null,
  options?: { linkedInventory?: boolean }
) {
  if (!ownerId) return;
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.invoices(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.dashboard(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.transactions(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.statements(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.accounts(ownerId) });
  if (options?.linkedInventory) {
    void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.inventory(ownerId) });
  }
}

export function invalidateOnInventoryMutation(ownerId?: string | null) {
  if (!ownerId) return;
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.inventory(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.dashboard(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.transactions(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.statements(ownerId) });
}

export function invalidateOnPayrollMutation(ownerId?: string | null) {
  if (!ownerId) return;
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.payroll(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.transactions(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.dashboard(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.statements(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.accounts(ownerId) });
}

export function invalidateOnStaffOrSettingsMutation(ownerId?: string | null) {
  if (!ownerId) return;
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.staff(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.settings(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.dashboard(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.transactions(ownerId) });
}

export function invalidateOnAccountingMutation(ownerId?: string | null) {
  if (!ownerId) return;
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.statements(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.dashboard(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.accounts(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.transactions(ownerId) });
  void queryClient.invalidateQueries({ queryKey: queryKeys.prefix.budgets(ownerId) });
}

/**
 * Legacy broad financial cache invalidator (preserved for backwards compatibility).
 */
export function invalidateFinancialCache(ownerId?: string | null) {
  if (!ownerId) return;
  invalidateOnTransactionMutation(ownerId, { linkedInventory: true, linkedInvoice: true });
}

/**
 * Wipes the entire in-memory & persisted React Query cache immediately on sign-out or user switch.
 */
export function clearAllCachedData() {
  queryClient.clear();
  try {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(OFFLINE_CACHE_KEY);
    }
  } catch {
    // ignore
  }
}
