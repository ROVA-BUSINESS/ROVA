import { supabase, type Transaction } from './supabase';

export type PermissionCategoryKey =
  | 'transactions'
  | 'finance'
  | 'assets'
  | 'payroll'
  | 'inventory'
  | 'settings';

export type PermissionKey =
  // A. Transactions
  | 'transactions.view'
  | 'transactions.create'
  | 'transactions.edit_own'
  | 'transactions.edit_any'
  | 'transactions.delete_own'
  | 'transactions.delete_any'
  | 'transactions.approve'
  | 'transactions.view_attachments'
  | 'transactions.view_amounts'
  // B. Financial Information
  | 'finance.view_money_in'
  | 'finance.view_money_out'
  | 'finance.view_bank_balances'
  | 'finance.view_revenue'
  | 'finance.view_expenses'
  | 'finance.view_profit_loss'
  | 'finance.view_cash_flow'
  | 'finance.view_reports'
  | 'finance.view_high_value'
  // C. Assets
  | 'assets.view'
  | 'assets.create'
  | 'assets.edit'
  | 'assets.delete'
  | 'assets.view_valuations'
  | 'assets.view_depreciation'
  // D. Staff & Payroll
  | 'payroll.view_directory'
  | 'payroll.add_staff'
  | 'payroll.edit_staff'
  | 'payroll.view_salaries'
  | 'payroll.view_wages'
  | 'payroll.create_payroll'
  | 'payroll.edit_payroll'
  | 'payroll.approve_payroll'
  | 'payroll.delete_payroll'
  // E. Inventory
  | 'inventory.view'
  | 'inventory.create'
  | 'inventory.edit'
  | 'inventory.delete'
  | 'inventory.adjust_stock'
  | 'inventory.view_costs'
  | 'inventory.view_prices'
  | 'inventory.view_valuation'
  // F. Business Settings
  | 'settings.view'
  | 'settings.edit'
  | 'settings.manage_staff'
  | 'settings.assign_roles'
  | 'settings.change_permissions'
  | 'settings.manage_integrations';

export type PermissionMap = Record<PermissionKey, boolean>;

export interface PermissionDefinition {
  key: PermissionKey;
  category: PermissionCategoryKey;
  label: string;
  description: string;
  sensitive?: boolean;
}

export interface PermissionCategoryDefinition {
  key: PermissionCategoryKey;
  title: string;
  description: string;
}

export const PERMISSION_CATEGORIES: PermissionCategoryDefinition[] = [
  { key: 'transactions', title: 'Transactions', description: 'Viewing, recording, editing, deleting, and approving daily transactions' },
  { key: 'finance', title: 'Financial Information', description: 'Access to Money In/Out totals, bank balances, P&L, cash flow, and high-value items' },
  { key: 'assets', title: 'Assets', description: 'Fixed asset register, purchase values, valuations, and depreciation schedules' },
  { key: 'payroll', title: 'Staff & Payroll', description: 'Staff directory, individual salaries, wage payments, and payroll runs' },
  { key: 'inventory', title: 'Inventory', description: 'Stock items, stock adjustments, audits, purchase costs, and valuations' },
  { key: 'settings', title: 'Business Settings', description: 'Business profile, team roles, permissions, and bank/app integrations' },
];

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  // A. Transactions
  { key: 'transactions.view', category: 'transactions', label: 'Can view transactions', description: 'See permitted business transactions in the list' },
  { key: 'transactions.create', category: 'transactions', label: 'Can create transactions', description: 'Record new income or expense transactions' },
  { key: 'transactions.edit_own', category: 'transactions', label: 'Can edit own transactions', description: 'Modify transactions created by this staff member' },
  { key: 'transactions.edit_any', category: 'transactions', label: 'Can edit other staff transactions', description: 'Modify transactions created by other staff or admin' },
  { key: 'transactions.delete_own', category: 'transactions', label: 'Can delete own transactions', description: 'Soft-delete transactions created by this staff member' },
  { key: 'transactions.delete_any', category: 'transactions', label: 'Can delete any transaction', description: 'Delete transactions created by other staff or owner', sensitive: true },
  { key: 'transactions.approve', category: 'transactions', label: 'Can approve & verify transactions', description: 'Mark transactions as verified or approved' },
  { key: 'transactions.view_attachments', category: 'transactions', label: 'Can view transaction attachments', description: 'Open receipts and supporting documents on transactions' },
  { key: 'transactions.view_amounts', category: 'transactions', label: 'Can view transaction descriptions & amounts', description: 'See full transaction amounts and descriptions' },

  // B. Financial Information
  { key: 'finance.view_money_in', category: 'finance', label: 'Can view Money In totals', description: 'See aggregated Money In figures on dashboard and transactions' },
  { key: 'finance.view_money_out', category: 'finance', label: 'Can view Money Out totals', description: 'See aggregated Money Out figures on dashboard and transactions' },
  { key: 'finance.view_bank_balances', category: 'finance', label: 'Can view bank account balances', description: 'See connected bank and cash account balances', sensitive: true },
  { key: 'finance.view_revenue', category: 'finance', label: 'Can view business revenue', description: 'See total revenue figures and sales analytics' },
  { key: 'finance.view_expenses', category: 'finance', label: 'Can view business expenses', description: 'See total expense breakdowns and bills' },
  { key: 'finance.view_profit_loss', category: 'finance', label: 'Can view Profit & Loss', description: 'See net profit, margins, and P&L statements', sensitive: true },
  { key: 'finance.view_cash_flow', category: 'finance', label: 'Can view Cash Flow', description: 'See cash flow statements and net cash movement', sensitive: true },
  { key: 'finance.view_reports', category: 'finance', label: 'Can view financial reports', description: 'Access Reports Hub, General Ledger, Trial Balance, and Balance Sheet', sensitive: true },
  { key: 'finance.view_high_value', category: 'finance', label: 'Can view high-value transactions', description: 'See transactions at or above the configured high-value threshold', sensitive: true },

  // C. Assets
  { key: 'assets.view', category: 'assets', label: 'Can view fixed assets', description: 'Access the Fixed Assets register' },
  { key: 'assets.create', category: 'assets', label: 'Can add fixed assets', description: 'Register new equipment, vehicles, or property' },
  { key: 'assets.edit', category: 'assets', label: 'Can edit fixed assets', description: 'Update existing asset records' },
  { key: 'assets.delete', category: 'assets', label: 'Can delete fixed assets', description: 'Remove or dispose of fixed assets', sensitive: true },
  { key: 'assets.view_valuations', category: 'assets', label: 'Can view asset purchase prices & valuations', description: 'See confidential asset purchase costs and net book values', sensitive: true },
  { key: 'assets.view_depreciation', category: 'assets', label: 'Can view asset depreciation', description: 'See depreciation schedules and accumulated depreciation' },

  // D. Staff & Payroll
  { key: 'payroll.view_directory', category: 'payroll', label: 'Can view staff directory', description: 'See list of team members and roles' },
  { key: 'payroll.add_staff', category: 'payroll', label: 'Can add staff members', description: 'Invite or register new staff' },
  { key: 'payroll.edit_staff', category: 'payroll', label: 'Can edit staff information', description: 'Update staff profiles and contact details' },
  { key: 'payroll.view_salaries', category: 'payroll', label: 'Can view individual staff salaries', description: 'See employee base salaries and compensation packages', sensitive: true },
  { key: 'payroll.view_wages', category: 'payroll', label: 'Can view wage & payroll payments', description: 'See salary disbursement and PAYE/pension remittance transactions', sensitive: true },
  { key: 'payroll.create_payroll', category: 'payroll', label: 'Can create payroll records', description: 'Prepare monthly payroll runs', sensitive: true },
  { key: 'payroll.edit_payroll', category: 'payroll', label: 'Can edit payroll records', description: 'Modify payroll amounts and deductions', sensitive: true },
  { key: 'payroll.approve_payroll', category: 'payroll', label: 'Can approve payroll', description: 'Finalise and approve payroll disbursements', sensitive: true },
  { key: 'payroll.delete_payroll', category: 'payroll', label: 'Can delete payroll records', description: 'Delete payroll entries', sensitive: true },

  // E. Inventory
  { key: 'inventory.view', category: 'inventory', label: 'Can view inventory', description: 'View stock levels, products, and suppliers' },
  { key: 'inventory.create', category: 'inventory', label: 'Can add inventory items', description: 'Create new products and suppliers' },
  { key: 'inventory.edit', category: 'inventory', label: 'Can edit inventory items', description: 'Update item details and reorder levels' },
  { key: 'inventory.delete', category: 'inventory', label: 'Can delete inventory items', description: 'Remove products from inventory' },
  { key: 'inventory.adjust_stock', category: 'inventory', label: 'Can adjust stock quantities', description: 'Record stock purchases, sales, write-offs, and monthly audits' },
  { key: 'inventory.view_costs', category: 'inventory', label: 'Can view inventory purchase costs', description: 'See unit cost prices from suppliers', sensitive: true },
  { key: 'inventory.view_prices', category: 'inventory', label: 'Can view selling prices', description: 'See product retail/selling prices' },
  { key: 'inventory.view_valuation', category: 'inventory', label: 'Can view total inventory valuation', description: 'See total stock value across the business', sensitive: true },

  // F. Business Settings
  { key: 'settings.view', category: 'settings', label: 'Can view business settings', description: 'Open the Settings page' },
  { key: 'settings.edit', category: 'settings', label: 'Can edit business settings', description: 'Change business profile and configuration', sensitive: true },
  { key: 'settings.manage_staff', category: 'settings', label: 'Can manage staff accounts', description: 'Invite, disable, or revoke staff access', sensitive: true },
  { key: 'settings.assign_roles', category: 'settings', label: 'Can assign staff roles', description: 'Change which role a staff member holds', sensitive: true },
  { key: 'settings.change_permissions', category: 'settings', label: 'Can change permissions', description: 'Customise role permissions and individual overrides', sensitive: true },
  { key: 'settings.manage_integrations', category: 'settings', label: 'Can manage bank & app integrations', description: 'Connect or disconnect banks, email sync, and integrations', sensitive: true },
];

export const ALL_PERMISSION_KEYS: PermissionKey[] = PERMISSION_DEFINITIONS.map((p) => p.key);

export function createPermissionMap(enabled: PermissionKey[] | 'all' | 'none'): PermissionMap {
  const map = {} as PermissionMap;
  for (const key of ALL_PERMISSION_KEYS) {
    map[key] = enabled === 'all' ? true : enabled === 'none' ? false : enabled.includes(key);
  }
  return map;
}

export interface StaffRoleDefinition {
  id: string;
  key: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: PermissionMap;
}

export const DEFAULT_STAFF_ROLES: StaffRoleDefinition[] = [
  {
    id: 'role_accountant',
    key: 'accountant',
    name: 'Accountant',
    description: 'Full transaction management, financial reports, assets & depreciation. Payroll/salaries require separate authorisation.',
    isSystem: true,
    permissions: createPermissionMap([
      'transactions.view', 'transactions.create', 'transactions.edit_own', 'transactions.edit_any',
      'transactions.delete_own', 'transactions.approve', 'transactions.view_attachments', 'transactions.view_amounts',
      'finance.view_money_in', 'finance.view_money_out', 'finance.view_bank_balances', 'finance.view_revenue',
      'finance.view_expenses', 'finance.view_profit_loss', 'finance.view_cash_flow', 'finance.view_reports', 'finance.view_high_value',
      'assets.view', 'assets.create', 'assets.edit', 'assets.view_valuations', 'assets.view_depreciation',
      'inventory.view', 'inventory.view_costs', 'inventory.view_prices', 'inventory.view_valuation',
      'settings.view',
    ]),
  },
  {
    id: 'role_manager',
    key: 'manager',
    name: 'Manager',
    description: 'Manages operational transactions, approved summaries, staff directory, and inventory. No automatic payroll or confidential P&L.',
    isSystem: true,
    permissions: createPermissionMap([
      'transactions.view', 'transactions.create', 'transactions.edit_own', 'transactions.edit_any',
      'transactions.delete_own', 'transactions.approve', 'transactions.view_attachments', 'transactions.view_amounts',
      'finance.view_money_in', 'finance.view_money_out', 'finance.view_revenue', 'finance.view_expenses',
      'assets.view',
      'payroll.view_directory', 'payroll.add_staff', 'payroll.edit_staff',
      'inventory.view', 'inventory.create', 'inventory.edit', 'inventory.adjust_stock', 'inventory.view_costs', 'inventory.view_prices', 'inventory.view_valuation',
      'settings.view',
    ]),
  },
  {
    id: 'role_sales_rep',
    key: 'sales_rep',
    name: 'Sales Representative',
    description: 'Creates sales transactions and manages permitted sales records & invoices. No payroll, assets, or financial reports.',
    isSystem: true,
    permissions: createPermissionMap([
      'transactions.view', 'transactions.create', 'transactions.edit_own', 'transactions.delete_own',
      'transactions.view_attachments', 'transactions.view_amounts',
      'finance.view_money_in',
      'inventory.view', 'inventory.view_prices',
    ]),
  },
  {
    id: 'role_cashier',
    key: 'cashier',
    name: 'Cashier',
    description: 'Records money received and permitted daily payments. Cannot view business-wide financial reports, profits, or payroll.',
    isSystem: true,
    permissions: createPermissionMap([
      'transactions.view', 'transactions.create', 'transactions.edit_own', 'transactions.delete_own',
      'transactions.view_amounts',
      'finance.view_money_in', 'finance.view_money_out',
      'inventory.view', 'inventory.view_prices',
    ]),
  },
  {
    id: 'role_inventory_officer',
    key: 'inventory_officer',
    name: 'Inventory Officer',
    description: 'Manages stock, purchases, adjustments, and monthly audits. Cannot view payroll or confidential financial reports.',
    isSystem: true,
    permissions: createPermissionMap([
      'inventory.view', 'inventory.create', 'inventory.edit', 'inventory.delete',
      'inventory.adjust_stock', 'inventory.view_costs', 'inventory.view_prices', 'inventory.view_valuation',
      'transactions.create', 'transactions.view', 'transactions.delete_own',
    ]),
  },
  {
    id: 'role_cleaner',
    key: 'cleaner',
    name: 'Cleaner',
    description: 'Operational tasks only. No access to financial information, transactions, assets, or payroll.',
    isSystem: true,
    permissions: createPermissionMap([]),
  },
];

export interface FinancialPrivacyConfig {
  highValueThreshold: number;
  restrictedDisplayMode: 'hide' | 'blur';
  restrictFixedAssets: boolean;
  restrictSalariesPayroll: boolean;
  restrictBankBalances: boolean;
  restrictHighValueTx: boolean;
  restrictProfitLoss: boolean;
}

export const DEFAULT_FINANCIAL_PRIVACY: FinancialPrivacyConfig = {
  highValueThreshold: 500000,
  restrictedDisplayMode: 'hide',
  restrictFixedAssets: true,
  restrictSalariesPayroll: true,
  restrictBankBalances: true,
  restrictHighValueTx: true,
  restrictProfitLoss: true,
};

export function resolveEffectivePermissions(params: {
  isOwner: boolean;
  roleKey?: string | null;
  customRoles?: StaffRoleDefinition[];
  individualOverrides?: Partial<PermissionMap> | null;
}): PermissionMap {
  if (params.isOwner) {
    return createPermissionMap('all');
  }

  const normalizedKey = (params.roleKey || 'cashier').toLowerCase().trim();
  // Legacy 'staff' maps cleanly to cashier + inventory view/adjust so existing staff keep working
  if (normalizedKey === 'staff') {
    const base = createPermissionMap([
      'transactions.view', 'transactions.create', 'transactions.edit_own', 'transactions.delete_own',
      'transactions.view_amounts',
      'finance.view_money_in', 'finance.view_money_out',
      'inventory.view', 'inventory.create', 'inventory.edit', 'inventory.adjust_stock', 'inventory.view_prices',
    ]);
    return { ...base, ...(params.individualOverrides || {}) };
  }
  if (normalizedKey === 'admin') {
    const mgr = DEFAULT_STAFF_ROLES.find((r) => r.key === 'manager')!;
    return { ...mgr.permissions, ...(params.individualOverrides || {}) };
  }

  const allRoles = [...DEFAULT_STAFF_ROLES, ...(params.customRoles || [])];
  const matchedRole = allRoles.find(
    (r) => r.key.toLowerCase() === normalizedKey || r.id === params.roleKey || r.name.toLowerCase() === normalizedKey
  );

  const basePerms = matchedRole ? { ...matchedRole.permissions } : createPermissionMap([]);
  return { ...basePerms, ...(params.individualOverrides || {}) };
}

export function getSensitivePermissionsHeld(perms: PermissionMap): PermissionDefinition[] {
  return PERMISSION_DEFINITIONS.filter((def) => def.sensitive && perms[def.key]);
}

const PAYROLL_KEYWORDS = [
  'salary', 'salaries', 'wage', 'wages', 'payroll', 'paye', 'pension',
  'staff welfare', 'staff bonus', 'director fee', 'director salary',
];

const ASSET_KEYWORDS = [
  'fixed asset', 'asset purchase', 'capital expenditure', 'capex',
  'equipment purchase', 'machinery', 'motor vehicle', 'depreciation',
];

const EQUITY_KEYWORDS = [
  'owner drawing', 'owners drawing', 'drawings', 'capital contribution',
  'owner equity', 'dividend',
];

/**
 * Evaluates whether a transaction is restricted for a staff member based on
 * BOTH their granular RBAC permissions AND the business's Financial Privacy settings.
 * Restricted transactions MUST be excluded from Money In, Money Out, Dashboard summaries,
 * charts, search results, and CSV exports.
 */
export function isTransactionRestrictedByRbac(
  tx: Pick<Transaction, 'amount' | 'description' | 'notes' | 'type'> & {
    classification_type?: string | null;
    category?: { name?: string | null } | null;
    deleted_at?: string | null;
  },
  perms: PermissionMap,
  privacy: FinancialPrivacyConfig
): boolean {
  if (tx.deleted_at) return true;
  if (!perms['transactions.view']) return true;

  const amount = Math.abs(Number(tx.amount) || 0);
  const haystack = [tx.description || '', tx.category?.name || '', tx.notes || ''].join(' ').toLowerCase();

  // 1. High-value threshold restriction
  if (privacy.restrictHighValueTx && !perms['finance.view_high_value'] && amount >= (privacy.highValueThreshold || 500000)) {
    return true;
  }

  // 2. Payroll / Salaries / Wages restriction
  if (
    privacy.restrictSalariesPayroll &&
    !perms['payroll.view_salaries'] &&
    !perms['payroll.view_wages'] &&
    PAYROLL_KEYWORDS.some((kw) => haystack.includes(kw))
  ) {
    return true;
  }

  // 3. Fixed Assets restriction
  if (
    privacy.restrictFixedAssets &&
    !perms['assets.view_valuations'] &&
    (tx.classification_type === 'asset_purchase' || ASSET_KEYWORDS.some((kw) => haystack.includes(kw)))
  ) {
    return true;
  }

  // 4. Owner Equity / Drawings / Confidential P&L items
  if (
    privacy.restrictProfitLoss &&
    !perms['finance.view_profit_loss'] &&
    (tx.classification_type === 'owner_drawings' ||
      tx.classification_type === 'capital_contribution' ||
      EQUITY_KEYWORDS.some((kw) => haystack.includes(kw)))
  ) {
    return true;
  }

  // 5. Money In / Money Out directional visibility
  if (tx.type === 'income' && !perms['finance.view_money_in']) return true;
  if (tx.type === 'expense' && !perms['finance.view_money_out']) return true;

  return false;
}

// ── Persistence helpers (Supabase + resilient local fallback) ──

export async function loadBusinessCustomRoles(ownerId: string): Promise<StaffRoleDefinition[]> {
  try {
    const { data, error } = await supabase
      .from('staff_roles')
      .select('*')
      .eq('owner_id', ownerId)
      .order('created_at', { ascending: true });
    if (!error && data) {
      const roles: StaffRoleDefinition[] = data.map((row: any) => ({
        id: row.id,
        key: row.slug || row.id,
        name: row.name,
        description: row.description || '',
        isSystem: false,
        permissions: { ...createPermissionMap('none'), ...(row.permissions || {}) },
      }));
      try {
        localStorage.setItem(`rova_custom_roles_${ownerId}`, JSON.stringify(roles));
      } catch { /* ignore */ }
      return roles;
    }
  } catch { /* fallback below */ }

  try {
    const raw = localStorage.getItem(`rova_custom_roles_${ownerId}`);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

export async function saveBusinessCustomRole(
  ownerId: string,
  role: Omit<StaffRoleDefinition, 'id' | 'isSystem'> & { id?: string }
): Promise<StaffRoleDefinition> {
  const slug = role.key || role.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `custom_${Date.now()}`;
  let savedRole: StaffRoleDefinition = {
    id: role.id || `custom_${Date.now()}`,
    key: slug,
    name: role.name.trim(),
    description: role.description.trim(),
    isSystem: false,
    permissions: role.permissions,
  };

  try {
    if (role.id && !role.id.startsWith('custom_')) {
      const { data, error } = await supabase
        .from('staff_roles')
        .update({
          name: savedRole.name,
          slug: savedRole.key,
          description: savedRole.description,
          permissions: savedRole.permissions,
          updated_at: new Date().toISOString(),
        })
        .eq('id', role.id)
        .eq('owner_id', ownerId)
        .select()
        .single();
      if (!error && data) savedRole.id = data.id;
    } else {
      const { data, error } = await supabase
        .from('staff_roles')
        .insert({
          owner_id: ownerId,
          name: savedRole.name,
          slug: savedRole.key,
          description: savedRole.description,
          permissions: savedRole.permissions,
        })
        .select()
        .single();
      if (!error && data) savedRole.id = data.id;
    }
  } catch { /* keep local fallback */ }

  // Sync local cache
  try {
    const existing: StaffRoleDefinition[] = JSON.parse(localStorage.getItem(`rova_custom_roles_${ownerId}`) || '[]');
    const idx = existing.findIndex((r) => r.id === savedRole.id || r.key === savedRole.key);
    if (idx >= 0) existing[idx] = savedRole;
    else existing.push(savedRole);
    localStorage.setItem(`rova_custom_roles_${ownerId}`, JSON.stringify(existing));
  } catch { /* ignore */ }

  return savedRole;
}

export async function deleteBusinessCustomRole(ownerId: string, roleId: string): Promise<void> {
  try {
    if (!roleId.startsWith('custom_')) {
      await supabase.from('staff_roles').delete().eq('id', roleId).eq('owner_id', ownerId);
    }
  } catch { /* ignore */ }
  try {
    const existing: StaffRoleDefinition[] = JSON.parse(localStorage.getItem(`rova_custom_roles_${ownerId}`) || '[]');
    localStorage.setItem(`rova_custom_roles_${ownerId}`, JSON.stringify(existing.filter((r) => r.id !== roleId)));
  } catch { /* ignore */ }
}

export async function loadBusinessPrivacyConfig(ownerId: string): Promise<FinancialPrivacyConfig> {
  try {
    const { data, error } = await supabase
      .from('business_privacy_settings')
      .select('*')
      .eq('owner_id', ownerId)
      .maybeSingle();
    if (!error && data) {
      const cfg: FinancialPrivacyConfig = {
        highValueThreshold: Number(data.high_value_threshold) || 500000,
        restrictedDisplayMode: data.restricted_display_mode === 'blur' ? 'blur' : 'hide',
        restrictFixedAssets: data.restrict_fixed_assets !== false,
        restrictSalariesPayroll: data.restrict_salaries_payroll !== false,
        restrictBankBalances: data.restrict_bank_balances !== false,
        restrictHighValueTx: data.restrict_high_value_tx !== false,
        restrictProfitLoss: data.restrict_profit_loss !== false,
      };
      try {
        localStorage.setItem(`rova_privacy_cfg_${ownerId}`, JSON.stringify(cfg));
      } catch { /* ignore */ }
      return cfg;
    }
  } catch { /* fallback below */ }

  try {
    const raw = localStorage.getItem(`rova_privacy_cfg_${ownerId}`);
    if (raw) return { ...DEFAULT_FINANCIAL_PRIVACY, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { ...DEFAULT_FINANCIAL_PRIVACY };
}

export async function saveBusinessPrivacyConfig(ownerId: string, cfg: FinancialPrivacyConfig): Promise<void> {
  try {
    localStorage.setItem(`rova_privacy_cfg_${ownerId}`, JSON.stringify(cfg));
  } catch { /* ignore */ }

  try {
    await supabase.from('business_privacy_settings').upsert(
      {
        owner_id: ownerId,
        high_value_threshold: cfg.highValueThreshold,
        restricted_display_mode: cfg.restrictedDisplayMode,
        restrict_fixed_assets: cfg.restrictFixedAssets,
        restrict_salaries_payroll: cfg.restrictSalariesPayroll,
        restrict_bank_balances: cfg.restrictBankBalances,
        restrict_high_value_tx: cfg.restrictHighValueTx,
        restrict_profit_loss: cfg.restrictProfitLoss,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'owner_id' }
    );
  } catch { /* local fallback persisted */ }
}
