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
 * Operating categories ranked from most frequently used / important to least.
 */
const INCOME_OPERATING_PRIORITY = [
  'sales / service revenue',
  'sales',
  'revenue',
  'customer payment',
  'customer deposit',
  'other income',
  'interest income',
  'supplier refund',
];

const EXPENSE_OPERATING_PRIORITY = [
  'inventory purchase',
  'purchases',
  'direct costs',
  'cost of sales',
  'cogs',
  'salaries & wages',
  'salaries',
  'wages',
  'payroll',
  'rent',
  'utilities',
  'internet & telecoms',
  'internet',
  'fuel & generator',
  'fuel',
  'delivery & logistics',
  'delivery',
  'transport',
  'marketing & advertising',
  'marketing',
  'office supplies',
  'repairs & maintenance',
  'repairs',
  'software & subscriptions',
  'software',
  'travel & transport',
  'bank charges',
  'supplier payment',
  'bill payment',
  'staff welfare',
  'professional fees',
  'commissions paid',
  'insurance',
  'training',
  'licences & registration',
  'loan interest',
  'customer refund',
  'fines & penalties',
  'miscellaneous',
];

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

