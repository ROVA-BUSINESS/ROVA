import { supabase, type Transaction } from './supabase';

export const DEFAULT_STAFF_VISIBILITY_LIMIT = 500000;

const SENSITIVE_KEYWORDS = [
  'salary',
  'salaries',
  'wage',
  'wages',
  'payroll',
  'paye',
  'pension',
  'staff welfare',
  'staff bonus',
  'fixed asset',
  'asset purchase',
  'capital expenditure',
  'capex',
  'equipment purchase',
  'machinery',
  'motor vehicle',
  'owner drawing',
  'owners drawing',
  'drawings',
  'capital contribution',
  'owner equity',
  'dividend',
  'director fee',
  'director salary',
];

const SENSITIVE_CLASSIFICATIONS = new Set([
  'asset_purchase',
  'owner_drawings',
  'capital_contribution',
]);

/**
 * Returns true if a transaction contains sensitive business information
 * (fixed assets, payroll/salaries/wages/PAYE/pension, owner equity/drawings,
 * or amounts at/above the configured staff visibility limit) that should be
 * hidden from Staff accounts and excluded from their Money In / Money Out totals.
 */
export function isSensitiveTransactionForStaff(
  tx: Pick<Transaction, 'amount' | 'description' | 'notes'> & {
    classification_type?: string | null;
    category?: { name?: string | null } | null;
  },
  visibilityLimit = DEFAULT_STAFF_VISIBILITY_LIMIT
): boolean {
  const limit = Number(visibilityLimit) > 0 ? Number(visibilityLimit) : DEFAULT_STAFF_VISIBILITY_LIMIT;
  const amount = Math.abs(Number(tx.amount) || 0);
  if (amount >= limit) return true;

  if (tx.classification_type && SENSITIVE_CLASSIFICATIONS.has(tx.classification_type)) {
    return true;
  }

  const haystack = [
    tx.description || '',
    tx.category?.name || '',
    tx.notes || '',
  ]
    .join(' ')
    .toLowerCase();

  return SENSITIVE_KEYWORDS.some((kw) => haystack.includes(kw));
}

/**
 * Returns true if the transaction was created by the given staff member
 * (matching either `created_by` or the `Performed by: Staff (...)` tag in `notes`).
 */
export function isTransactionCreatedByStaff(
  tx: Pick<Transaction, 'notes'> & { created_by?: string | null },
  staffUser: { id: string; email?: string | null } | null | undefined
): boolean {
  if (!staffUser) return false;
  if (tx.created_by && tx.created_by === staffUser.id) return true;
  const notes = (tx.notes || '').toLowerCase();
  if (staffUser.email && notes.includes(`performed by: staff (${staffUser.email.toLowerCase()})`)) {
    return true;
  }
  if (notes.includes(`performed by: staff (${staffUser.id.toLowerCase()})`)) {
    return true;
  }
  return false;
}

/**
 * Staff members may ONLY delete transactions that they themselves created.
 */
export function canStaffDeleteTransaction(
  tx: Pick<Transaction, 'notes'> & { created_by?: string | null },
  staffUser: { id: string; email?: string | null } | null | undefined
): boolean {
  return isTransactionCreatedByStaff(tx, staffUser);
}

/**
 * Sends a notification and activity log entry to the Business Admin
 * whenever a Staff member performs an inventory action.
 */
export async function notifyAdminOfStaffInventoryActivity(params: {
  ownerId: string;
  staffUser: { id: string; email?: string | null };
  action: 'created' | 'updated' | 'deleted' | 'adjusted' | 'audited';
  itemLabel: string;
  details: string;
}) {
  const { ownerId, staffUser, action, itemLabel, details } = params;
  const staffLabel = staffUser.email || 'Staff member';
  const title = `Staff Inventory Activity: ${itemLabel}`;
  const message = `${staffLabel} ${details}`;

  await Promise.allSettled([
    supabase.from('notifications').insert({
      user_id: ownerId,
      type: 'inventory',
      title,
      message,
      is_read: false,
    }),
    supabase.from('activity_logs').insert({
      user_id: staffUser.id,
      owner_id: ownerId,
      action,
      entity_type: 'inventory',
      entity_label: itemLabel,
      metadata: {
        staff_email: staffUser.email || null,
        details,
      },
    }),
  ]);
}
