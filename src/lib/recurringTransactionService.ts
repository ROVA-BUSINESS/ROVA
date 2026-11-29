import { supabase } from './supabase';

export type RecurringFrequency = 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly';
export type RecurringExecutionMode = 'auto' | 'reminder';

export interface RecurringTransactionRecord {
  id: string;
  user_id: string;
  name: string;
  description: string;
  type: 'income' | 'expense';
  amount: number;
  category_id: string | null;
  category_name: string;
  counterparty: string;
  account_id: string | null;
  account_name: string;
  execution_mode: RecurringExecutionMode;
  frequency: RecurringFrequency;
  start_date: string;
  next_run_date: string;
  end_date: string | null;
  max_occurrences: number | null;
  occurrences_completed: number;
  last_run_at: string | null;
  is_active: boolean;
  created_at?: string;
}

export interface RecurringTransactionInput {
  name: string;
  description: string;
  type: 'income' | 'expense';
  amount: number;
  category_id: string | null;
  category_name: string;
  counterparty: string;
  account_id: string | null;
  account_name: string;
  execution_mode: RecurringExecutionMode;
  frequency: RecurringFrequency;
  start_date: string;
  end_date: string | null;
  max_occurrences: number | null;
}

export const RECURRING_TEMPLATES: {
  name: string;
  description: string;
  type: 'income' | 'expense';
  frequency: RecurringFrequency;
  execution_mode: RecurringExecutionMode;
  counterpartyPlaceholder: string;
  categoryHint: string;
}[] = [
  {
    name: 'Monthly Rent',
    description: 'Monthly office / shop rent payment',
    type: 'expense',
    frequency: 'monthly',
    execution_mode: 'reminder',
    counterpartyPlaceholder: 'Landlord / Property Manager',
    categoryHint: 'rent',
  },
  {
    name: 'Staff Salaries',
    description: 'Monthly payroll & staff salary disbursement',
    type: 'expense',
    frequency: 'monthly',
    execution_mode: 'reminder',
    counterpartyPlaceholder: 'Staff Payroll',
    categoryHint: 'salary',
  },
  {
    name: 'Internet Subscription',
    description: 'Monthly business broadband / data subscription',
    type: 'expense',
    frequency: 'monthly',
    execution_mode: 'auto',
    counterpartyPlaceholder: 'ISP (e.g. Starlink, MTN, Spectranet)',
    categoryHint: 'internet',
  },
  {
    name: 'Electricity Bill',
    description: 'Monthly power / utility bill payment',
    type: 'expense',
    frequency: 'monthly',
    execution_mode: 'reminder',
    counterpartyPlaceholder: 'Utility Provider (e.g. EKEDC, IKEDC)',
    categoryHint: 'utilities',
  },
  {
    name: 'Loan Repayment',
    description: 'Scheduled business loan principal & interest repayment',
    type: 'expense',
    frequency: 'monthly',
    execution_mode: 'reminder',
    counterpartyPlaceholder: 'Bank / Lender Name',
    categoryHint: 'loan',
  },
  {
    name: 'Regular Customer Payment',
    description: 'Recurring retainer or subscription payment from customer',
    type: 'income',
    frequency: 'monthly',
    execution_mode: 'reminder',
    counterpartyPlaceholder: 'Customer Name',
    categoryHint: 'sales',
  },
  {
    name: 'Monthly Service Subscription',
    description: 'Recurring software, cloud, or business service subscription',
    type: 'expense',
    frequency: 'monthly',
    execution_mode: 'auto',
    counterpartyPlaceholder: 'Service Provider',
    categoryHint: 'subscription',
  },
];

const LOCAL_KEY_PREFIX = 'rova_recurring_transactions_v1_';

function readLocal(userId: string): RecurringTransactionRecord[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_KEY_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as RecurringTransactionRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocal(userId: string, rows: RecurringTransactionRecord[]) {
  try {
    localStorage.setItem(`${LOCAL_KEY_PREFIX}${userId}`, JSON.stringify(rows));
  } catch {
    // ignore quota errors
  }
}

export function computeNextRunDate(currentDateStr: string, frequency: RecurringFrequency): string {
  const d = new Date(`${currentDateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);

  switch (frequency) {
    case 'daily':
      d.setDate(d.getDate() + 1);
      break;
    case 'weekly':
      d.setDate(d.getDate() + 7);
      break;
    case 'biweekly':
      d.setDate(d.getDate() + 14);
      break;
    case 'monthly':
      d.setMonth(d.getMonth() + 1);
      break;
    case 'quarterly':
      d.setMonth(d.getMonth() + 3);
      break;
    case 'yearly':
      d.setFullYear(d.getFullYear() + 1);
      break;
  }
  return d.toISOString().slice(0, 10);
}

export function isScheduleDue(rec: RecurringTransactionRecord): boolean {
  if (!rec.is_active) return false;
  const today = new Date().toISOString().slice(0, 10);
  if (rec.next_run_date > today) return false;
  if (rec.end_date && rec.next_run_date > rec.end_date) return false;
  if (rec.max_occurrences !== null && rec.occurrences_completed >= rec.max_occurrences) return false;
  return true;
}

export async function listRecurringTransactions(userId: string): Promise<RecurringTransactionRecord[]> {
  try {
    const { data, error } = await supabase
      .from('recurring_transactions')
      .select('*')
      .eq('user_id', userId)
      .order('next_run_date', { ascending: true });

    if (error) throw error;
    const rows = (data as RecurringTransactionRecord[]) || [];
    writeLocal(userId, rows);
    return rows;
  } catch {
    return readLocal(userId).sort((a, b) => a.next_run_date.localeCompare(b.next_run_date));
  }
}

export async function createRecurringTransaction(
  userId: string,
  input: RecurringTransactionInput
): Promise<RecurringTransactionRecord> {
  const payload = {
    user_id: userId,
    ...input,
    next_run_date: input.start_date,
    occurrences_completed: 0,
    last_run_at: null,
    is_active: true,
  };

  try {
    const { data, error } = await supabase
      .from('recurring_transactions')
      .insert(payload)
      .select('*')
      .single();

    if (error) throw error;
    return data as RecurringTransactionRecord;
  } catch {
    const fallback: RecurringTransactionRecord = {
      id: crypto.randomUUID ? crypto.randomUUID() : `rec-${Date.now()}`,
      ...payload,
      created_at: new Date().toISOString(),
    };
    const existing = readLocal(userId);
    writeLocal(userId, [...existing, fallback]);
    return fallback;
  }
}

export async function updateRecurringTransaction(
  userId: string,
  id: string,
  updates: Partial<RecurringTransactionRecord>
): Promise<void> {
  try {
    const { error } = await supabase
      .from('recurring_transactions')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', userId);
    if (error) throw error;
  } catch {
    const rows = readLocal(userId).map((r) => (r.id === id ? { ...r, ...updates } : r));
    writeLocal(userId, rows);
  }
}

export async function deleteRecurringTransaction(userId: string, id: string): Promise<void> {
  try {
    const { error } = await supabase
      .from('recurring_transactions')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);
    if (error) throw error;
  } catch {
    const rows = readLocal(userId).filter((r) => r.id !== id);
    writeLocal(userId, rows);
  }
}

/**
 * Posts one occurrence of a recurring transaction into `transactions`
 * and advances `next_run_date` & `occurrences_completed`.
 */
export async function postRecurringOccurrence(
  userId: string,
  rec: RecurringTransactionRecord,
  skipPosting = false
): Promise<{ posted: boolean; nextRunDate: string; stillActive: boolean }> {
  const txDate = rec.next_run_date || new Date().toISOString().slice(0, 10);

  if (!skipPosting) {
    const descriptionParts = [rec.name];
    if (rec.counterparty) descriptionParts.push(rec.counterparty);
    if (rec.description && rec.description !== rec.name) descriptionParts.push(rec.description);

    const { error: txErr } = await supabase.from('transactions').insert({
      user_id: userId,
      type: rec.type,
      amount: rec.amount,
      date: txDate,
      description: descriptionParts.join(' — '),
      category_id: rec.category_id || null,
      account_id: rec.account_id || null,
      notes: `[Recurring: ${rec.frequency}${rec.counterparty ? ` | Party: ${rec.counterparty}` : ''}]`,
    });

    if (txErr) throw txErr;
  }

  const nextCompleted = (rec.occurrences_completed || 0) + 1;
  const nextRunDate = computeNextRunDate(txDate, rec.frequency);
  const reachedMax = rec.max_occurrences !== null && nextCompleted >= rec.max_occurrences;
  const passedEnd = Boolean(rec.end_date && nextRunDate > rec.end_date);
  const stillActive = !reachedMax && !passedEnd;

  await updateRecurringTransaction(userId, rec.id, {
    occurrences_completed: nextCompleted,
    next_run_date: nextRunDate,
    last_run_at: new Date().toISOString(),
    is_active: stillActive,
  });

  return { posted: !skipPosting, nextRunDate, stillActive };
}

/**
 * Automatically processes any due 'auto' recurring transactions once on load.
 * Returns count of auto-posted transactions.
 */
export async function processDueAutoRecurring(
  userId: string,
  records: RecurringTransactionRecord[]
): Promise<number> {
  let count = 0;
  for (const rec of records) {
    if (rec.execution_mode === 'auto' && isScheduleDue(rec)) {
      try {
        await postRecurringOccurrence(userId, rec, false);
        count += 1;
      } catch (err) {
        console.warn('Auto recurring post failed:', rec.name, err);
      }
    }
  }
  return count;
}
