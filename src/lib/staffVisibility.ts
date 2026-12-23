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
 * Sends a notification, activity log entry, AND automatic email alert to the
 * Business Admin whenever a Staff member performs an inventory action.
 * Reuses the existing `activity_logs` and `notifications` tables.
 */
export async function notifyAdminOfStaffInventoryActivity(params: {
  ownerId: string;
  staffUser: { id: string; email?: string | null; user_metadata?: { full_name?: string; name?: string } };
  action: 'created' | 'updated' | 'deleted' | 'adjusted' | 'audited' | 'counted';
  itemLabel: string;
  details: string;
  entityId?: string;
  changeType?: string;
  previousValue?: string | number | null;
  newValue?: string | number | null;
  eventKey?: string;
  sendEmail?: boolean;
}) {
  const {
    ownerId,
    staffUser,
    action,
    itemLabel,
    details,
    entityId,
    changeType,
    previousValue,
    newValue,
    eventKey,
    sendEmail = true,
  } = params;
  const staffLabel = staffUser.email || 'Staff member';
  const staffName =
    staffUser.user_metadata?.full_name ||
    staffUser.user_metadata?.name ||
    staffUser.email ||
    'Staff member';
  const title = `Staff Inventory Activity: ${itemLabel}`;
  const message = `${staffLabel} ${details}`;
  const actionTimestamp = new Date().toISOString();
  const dedupeKey =
    eventKey ||
    `inv_${action}_${entityId || itemLabel.replace(/\s+/g, '_').toLowerCase()}_${actionTimestamp.slice(0, 16)}`;

  const ops: PromiseLike<any>[] = [
    supabase.from('notifications').insert({
      user_id: ownerId,
      type: 'inventory',
      title,
      message,
      body: message,
      action_url: entityId ? `/app/inventory?item=${entityId}` : '/app/inventory',
      action_label: 'View Item',
      is_read: false,
    }),
    supabase.from('activity_logs').insert({
      user_id: staffUser.id,
      owner_id: ownerId,
      action,
      entity_type: 'inventory',
      entity_id: entityId || '',
      entity_label: itemLabel,
      metadata: {
        staff_email: staffUser.email || null,
        staff_name: staffName,
        change_type: changeType || action,
        previous_value: previousValue ?? null,
        new_value: newValue ?? null,
        details,
        action_timestamp: actionTimestamp,
      },
    }),
  ];

  if (sendEmail) {
    ops.push(
      supabase.functions.invoke('send-admin-security-alert', {
        body: {
          ownerId,
          alertType: 'inventory_change',
          eventKey: dedupeKey,
          staffUserId: staffUser.id,
          staffEmail: staffUser.email || null,
          staffName,
          entityId: entityId || null,
          entityLabel: itemLabel,
          changeType: changeType || action,
          previousValue: previousValue ?? null,
          newValue: newValue ?? null,
          details,
          actionTimestamp,
          linkPath: entityId ? `/app/inventory?item=${entityId}` : '/app/inventory',
        },
      })
    );
  }

  await Promise.allSettled(ops);
}

/**
 * Alerts the Business Admin via in-app notification + email whenever a staff
 * member deletes, cancels, or reverses a transaction.
 */
export async function notifyAdminOfDeletedTransaction(params: {
  ownerId: string;
  staffUser: { id: string; email?: string | null; user_metadata?: { full_name?: string; name?: string } };
  transactionId: string;
  transactionRef?: string;
  transactionAmount?: number;
  transactionDate?: string;
  description?: string;
  reason?: string;
}) {
  const {
    ownerId,
    staffUser,
    transactionId,
    transactionRef,
    transactionAmount,
    transactionDate,
    description,
    reason,
  } = params;
  const staffName =
    staffUser.user_metadata?.full_name ||
    staffUser.user_metadata?.name ||
    staffUser.email ||
    'Staff member';
  const actionTimestamp = new Date().toISOString();
  const amountText = Number.isFinite(Number(transactionAmount))
    ? `₦${Number(transactionAmount).toLocaleString('en-NG')}`
    : '';
  const message = `${staffName} deleted/cancelled transaction ${transactionRef || description || transactionId}${amountText ? ` (${amountText})` : ''}${reason ? ` — Reason: ${reason}` : ''}. Record preserved in audit log.`;

  await Promise.allSettled([
    supabase.from('notifications').insert({
      user_id: ownerId,
      type: 'security_alert',
      severity: 'warning',
      title: `Transaction Deleted: ${transactionRef || description || 'Alert'}`,
      message,
      body: message,
      action_url: '/app/transactions',
      action_label: 'View Transactions',
      is_read: false,
    }),
    supabase.functions.invoke('send-admin-security-alert', {
      body: {
        ownerId,
        alertType: 'transaction_deleted',
        eventKey: `tx_del_${transactionId}`,
        staffUserId: staffUser.id,
        staffEmail: staffUser.email || null,
        staffName,
        entityId: transactionId,
        entityLabel: description || transactionRef || 'Transaction',
        transactionRef: transactionRef || transactionId,
        transactionAmount: transactionAmount ?? null,
        transactionDate: transactionDate || null,
        actionTimestamp,
        reason: reason || null,
        linkPath: '/app/transactions',
      },
    }),
  ]);
}
