import type { Category } from './supabase';

/**
 * Keywords that identify special / non-operating / balance-sheet / transfer categories.
 * These belong at the bottom of category pickers, below everyday operating classes.
 */
const INCOME_SPECIAL_KEYWORDS = [
  'owner capital',
  'capital injection',
  'share capital',
  'loan received',
  'director / shareholder loan',
  'director loan',
  'shareholder loan',
  'asset sale',
  'transfer in',
  'uncategorized in',
  'suspense',
];

const EXPENSE_SPECIAL_KEYWORDS = [
  'fixed asset purchase',
  'asset purchase',
  'owner\'s drawings',
  'owner drawing',
  'drawings',
  'dividends',
  'director\'s withdrawal',
  'director withdrawal',
  'loan repayment',
  'prepayment',
  'transfer out',
  'uncategorized out',
  'suspense',
];

/**
 * Operating categories ranked by semantic family & usage frequency so both
 * ordering and dot colors flow in clean, cohesive visual bands.
 */
const INCOME_OPERATING_PRIORITY = [
  // 1. Core Revenue (Emerald)
  'sales / service revenue',
  'sales',
  'revenue',
  'customer payment',
  // 2. Advances & Unearned Revenue (Teal)
  'unearned revenue',
  'deferred income',
  'customer deposit',
  // 3. Secondary / Passive Income (Cyan)
  'other income',
  'interest income',
  'supplier refund',
];

const EXPENSE_OPERATING_PRIORITY = [
  // 1. Cost of Sales & Inventory (Rose)
  'inventory purchase',
  'purchases',
  'direct costs',
  'cost of sales',
  'cogs',
  // 2. People & Payroll (Violet)
  'salaries & wages',
  'salaries',
  'wages',
  'payroll',
  'staff welfare',
  'commissions paid',
  'training',
  // 3. Premises & Facilities (Amber)
  'rent',
  'utilities',
  'fuel & generator',
  'fuel',
  'repairs & maintenance',
  'repairs',
  'insurance',
  // 4. Tech, Admin & Professional (Indigo)
  'internet & telecoms',
  'internet',
  'software & subscriptions',
  'software',
  'office supplies',
  'professional fees',
  'licences & registration',
  // 5. Growth, Logistics & Travel (Sky)
  'marketing & advertising',
  'marketing',
  'delivery & logistics',
  'delivery',
  'travel & transport',
  'transportation',
  'transport',
  // 6. Banking, Payables & Write-offs (Coral / Slate)
  'supplier payment',
  'bill payment',
  'bank charges',
  'loan interest',
  'bad debt',
  'doubtful debt',
  'customer refund',
  'fines & penalties',
  'miscellaneous',
];

/**
 * Curated, harmonious fintech color palette mapped semantically by category family.
 * Replaces random database hex colors with arranged, consistent visual groups.
 */
const INCOME_COLOR_RULES: { keywords: string[]; color: string }[] = [
  { keywords: ['sales', 'revenue', 'customer payment'], color: '#10b981' }, // Emerald
  { keywords: ['unearned', 'deferred', 'deposit', 'advance'], color: '#14b8a6' }, // Teal
  { keywords: ['other income', 'interest income', 'supplier refund', 'refund'], color: '#06b6d4' }, // Cyan
  { keywords: ['capital', 'equity', 'share'], color: '#8b5cf6' }, // Violet
  { keywords: ['loan', 'director', 'shareholder'], color: '#f59e0b' }, // Amber
  { keywords: ['asset sale', 'transfer'], color: '#0ea5e9' }, // Sky
  { keywords: ['uncategorized', 'suspense'], color: '#94a3b8' }, // Slate
];

const EXPENSE_COLOR_RULES: { keywords: string[]; color: string }[] = [
  { keywords: ['inventory', 'purchase', 'direct cost', 'cost of sales', 'cogs'], color: '#f43f5e' }, // Rose
  { keywords: ['salar', 'wage', 'payroll', 'welfare', 'commission', 'training'], color: '#8b5cf6' }, // Violet
  { keywords: ['rent', 'housing', 'utilit', 'electricity', 'water', 'fuel', 'generator', 'repair', 'maintenance', 'insurance'], color: '#f59e0b' }, // Amber
  { keywords: ['internet', 'telecom', 'software', 'subscription', 'office', 'stationery', 'professional', 'legal', 'audit', 'licence', 'license', 'registration'], color: '#6366f1' }, // Indigo
  { keywords: ['marketing', 'advert', 'delivery', 'logistics', 'travel', 'transport'], color: '#0ea5e9' }, // Sky
  { keywords: ['supplier payment', 'bill payment', 'bank charge', 'loan interest', 'bad debt', 'doubtful', 'customer refund', 'fine', 'penalt'], color: '#fb7185' }, // Soft Coral
  { keywords: ['fixed asset', 'asset purchase', 'equipment'], color: '#a78bfa' }, // Soft Purple
  { keywords: ['drawing', 'dividend', 'withdrawal'], color: '#f59e0b' }, // Amber
  { keywords: ['loan repayment', 'prepayment', 'transfer'], color: '#38bdf8' }, // Light Sky
  { keywords: ['uncategorized', 'suspense', 'misc'], color: '#94a3b8' }, // Slate
];

export function getPremiumCategoryColor(name: string, txType: 'income' | 'expense'): string {
  const lower = name.trim().toLowerCase();
  const rules = txType === 'income' ? INCOME_COLOR_RULES : EXPENSE_COLOR_RULES;
  const match = rules.find((r) => r.keywords.some((k) => lower.includes(k)));
  if (match) return match.color;
  return txType === 'income' ? '#10b981' : '#94a3b8';
}

export function isSpecialCategoryName(name: string, txType: 'income' | 'expense'): boolean {
  const lower = name.trim().toLowerCase();
  const keywords = txType === 'income' ? INCOME_SPECIAL_KEYWORDS : EXPENSE_SPECIAL_KEYWORDS;
  return keywords.some((k) => lower.includes(k));
}

function getOperatingPriorityIndex(name: string, txType: 'income' | 'expense'): number {
  const lower = name.trim().toLowerCase();
  const list = txType === 'income' ? INCOME_OPERATING_PRIORITY : EXPENSE_OPERATING_PRIORITY;
  const idx = list.findIndex((k) => lower.includes(k));
  return idx === -1 ? list.length : idx;
}

/**
 * Deduplicates categories for a given transaction direction and splits them into:
 * - `operating`: sorted by importance & likely usage frequency
 * - `special`: non-operating / balance-sheet / transfer / suspense categories (placed at bottom)
 */
export function partitionAndSortCategories(
  categories: Category[],
  txType: 'income' | 'expense'
): { operating: Category[]; special: Category[] } {
  const filtered = categories.filter((c) => c.type === txType || c.type === 'both');

  // Deduplicate by normalized lowercase name
  const seen = new Set<string>();
  const unique: Category[] = [];
  for (const cat of filtered) {
    const key = cat.name.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(cat);
  }

  const operating: Category[] = [];
  const special: Category[] = [];

  for (const cat of unique) {
    if (isSpecialCategoryName(cat.name, txType)) {
      special.push(cat);
    } else {
      operating.push(cat);
    }
  }

  operating.sort((a, b) => {
    const pa = getOperatingPriorityIndex(a.name, txType);
    const pb = getOperatingPriorityIndex(b.name, txType);
    if (pa !== pb) return pa - pb;
    return a.name.localeCompare(b.name);
  });

  special.sort((a, b) => a.name.localeCompare(b.name));

  return { operating, special };
}

/**
 * Single flat list: popular operating categories first, special/non-operating categories at bottom.
 */
export function sortCategoriesByImportance(
  categories: Category[],
  txType: 'income' | 'expense'
): Category[] {
  const { operating, special } = partitionAndSortCategories(categories, txType);
  return [...operating, ...special];
}

