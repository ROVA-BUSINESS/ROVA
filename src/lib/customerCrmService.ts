import { supabase, type Invoice, type Receipt, type Transaction } from './supabase';
import type { CustomerRecord, CreditNoteRecord } from './smeAccountingService';

export type CustomerStatus = 'active' | 'vip' | 'inactive' | 'lead';
export type ReminderType = 'outstanding_balance' | 'inactive_followup' | 'general';
export type ReminderStatus = 'pending' | 'completed' | 'dismissed';

export interface CustomerReminder {
  id: string;
  user_id: string;
  customer_id: string;
  reminder_type: ReminderType;
  due_date: string;
  note: string;
  status: ReminderStatus;
  completed_at?: string | null;
  created_at?: string;
}

export interface CustomerActivityItem {
  id: string;
  date: string;
  kind: 'invoice' | 'payment' | 'receipt' | 'sale' | 'credit_note';
  title: string;
  subtitle: string;
  amount: number;
  status?: string;
  reference?: string;
}

export interface EnrichedCustomerProfile {
  customer: CustomerRecord;
  status: CustomerStatus;
  custInvoices: Invoice[];
  custPayments: any[];
  custReceipts: Receipt[];
  custTransactions: Transaction[];
  custCredits: CreditNoteRecord[];
  reminders: CustomerReminder[];
  pendingReminders: CustomerReminder[];
  totalBilled: number;
  totalDirectSales: number;
  totalPurchases: number;
  totalPaid: number;
  totalCredited: number;
  outstanding: number;
  purchaseCount: number;
  lastPurchaseDate: string | null;
  daysSinceLastPurchase: number | null;
  isInactive: boolean;
  activity: CustomerActivityItem[];
  paymentHistory: CustomerActivityItem[];
}

export interface CustomerCrmInsights {
  highestValue: EnrichedCustomerProfile[];
  mostFrequent: EnrichedCustomerProfile[];
  inactiveRecent: EnrichedCustomerProfile[];
  withOutstanding: EnrichedCustomerProfile[];
}

const INACTIVE_THRESHOLD_DAYS = 30;

function normalizeText(value?: string | null): string {
  return (value || '').trim().toLowerCase();
}

function daysBetween(dateStr: string): number {
  const ts = new Date(dateStr).getTime();
  if (Number.isNaN(ts)) return 0;
  return Math.max(0, Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24)));
}

/**
 * Matches invoices, invoice payments, receipts, standalone sales transactions,
 * credit notes, and reminders to a single customer without double-counting.
 */
export function buildEnrichedCustomerProfile(params: {
  customer: CustomerRecord;
  invoices: Invoice[];
  payments: any[];
  receipts: Receipt[];
  transactions: Transaction[];
  creditNotes: CreditNoteRecord[];
  reminders: CustomerReminder[];
}): EnrichedCustomerProfile {
  const { customer, invoices, payments, receipts, transactions, creditNotes, reminders } = params;
  const cName = normalizeText(customer.name);
  const cCompany = normalizeText(customer.company_name);
  const cEmail = normalizeText(customer.email);

  // 1. Invoices (Sales & AR)
  const custInvoices = invoices.filter((inv) => {
    if (inv.status === 'cancelled') return false;
    if ((inv as any).customer_id === customer.id) return true;
    const invName = normalizeText(inv.client_name);
    if (cName && invName === cName) return true;
    if (cCompany && invName === cCompany) return true;
    if (cEmail && normalizeText(inv.client_email) === cEmail) return true;
    return false;
  });

  const invIds = new Set(custInvoices.map((i) => i.id));
  const invNumbers = new Set(
    custInvoices.map((i) => normalizeText(i.invoice_number)).filter(Boolean)
  );

  // 2. Invoice Payments
  const custPayments = payments.filter((p) => invIds.has(p.invoice_id));
  const paymentTxIds = new Set(
    custPayments.map((p) => p.transaction_id).filter(Boolean)
  );

  // 3. Receipts (direct sales / customer receipts) — exclude cancelled and invoice-linked receipts from double-counting
  const custReceipts = receipts.filter((rcpt) => {
    if (rcpt.status === 'cancelled') return false;
    const rName = normalizeText(rcpt.customer_name);
    const rEmail = normalizeText(rcpt.customer_email);
    return (
      (cName && rName === cName) ||
      (cCompany && rName === cCompany) ||
      (cEmail && rEmail === cEmail)
    );
  });

  const receiptTxIds = new Set(
    custReceipts.map((r) => r.transaction_id).filter(Boolean)
  );

  // Standalone receipts (not already represented by an invoice)
  const standaloneReceipts = custReceipts.filter((r) => {
    const ref = normalizeText(r.payment_reference);
    const desc = normalizeText(r.description);
    for (const invNum of invNumbers) {
      if (invNum && (ref.includes(invNum) || desc.includes(invNum))) {
        return false;
      }
    }
    return true;
  });

  // 4. Standalone Income Transactions mentioning this customer (not already linked to an invoice payment or receipt)
  const custTransactions = transactions.filter((tx) => {
    if (tx.type !== 'income') return false;
    if (paymentTxIds.has(tx.id) || receiptTxIds.has(tx.id)) return false;
    const hay = `${normalizeText(tx.description)} ${normalizeText(tx.notes)} ${normalizeText(tx.reference)}`;
    // Avoid matching invoice-number transactions already captured via custInvoices
    for (const invNum of invNumbers) {
      if (invNum && hay.includes(invNum)) return false;
    }
    if (cName && cName.length >= 3 && hay.includes(cName)) return true;
    if (cCompany && cCompany.length >= 3 && hay.includes(cCompany)) return true;
    if (cEmail && hay.includes(cEmail)) return true;
    return false;
  });

  // 5. Credit Notes
  const custCredits = creditNotes.filter(
    (cn) =>
      cn.status !== 'void' &&
      cn.status !== 'draft' &&
      (cn.customer_id === customer.id ||
        (cn.invoice_id && invIds.has(cn.invoice_id)) ||
        (cName && normalizeText(cn.customer_name) === cName))
  );

  // 6. Reminders
  const custReminders = reminders
    .filter((r) => r.customer_id === customer.id)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const pendingReminders = custReminders.filter((r) => r.status === 'pending');

  // 7. Financial Totals
  const totalBilled = custInvoices.reduce((s, i) => s + (Number(i.total) || 0), 0);
  const totalPaidFromPayments = custPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const totalPaidFromInvoices = custInvoices.reduce((s, i) => s + (Number(i.amount_paid) || 0), 0);
  const invoicePaid = Math.max(totalPaidFromPayments, totalPaidFromInvoices);

  const receiptSalesTotal = standaloneReceipts.reduce((s, r) => s + (Number((r as any).total_amount ?? (r as any).amount) || 0), 0);
  const txSalesTotal = custTransactions.reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const totalDirectSales = receiptSalesTotal + txSalesTotal;

  const totalPurchases = Math.round((totalBilled + totalDirectSales) * 100) / 100;
  const totalPaid = Math.round((invoicePaid + totalDirectSales) * 100) / 100;
  const totalCredited = custCredits.reduce((s, cn) => s + (Number(cn.total) || 0), 0);
  const outstanding = Math.max(0, Math.round((totalBilled - invoicePaid - totalCredited) * 100) / 100);

  const purchaseCount = custInvoices.length + standaloneReceipts.length + custTransactions.length;

  // 8. Activity Timeline & Payment History
  const activity: CustomerActivityItem[] = [];
  const paymentHistory: CustomerActivityItem[] = [];

  for (const inv of custInvoices) {
    activity.push({
      id: `inv-${inv.id}`,
      date: inv.issue_date || inv.created_at?.slice(0, 10) || '',
      kind: 'invoice',
      title: `Invoice ${inv.invoice_number}`,
      subtitle: inv.due_date ? `Due ${inv.due_date}` : 'Invoice issued',
      amount: Number(inv.total) || 0,
      status: inv.status,
      reference: inv.invoice_number,
    });
  }

  for (const p of custPayments) {
    const linkedInv = custInvoices.find((i) => i.id === p.invoice_id);
    const item: CustomerActivityItem = {
      id: `pay-${p.id}`,
      date: p.payment_date || p.created_at?.slice(0, 10) || '',
      kind: 'payment',
      title: `Payment${linkedInv ? ` for ${linkedInv.invoice_number}` : ''}`,
      subtitle: p.payment_method || 'Payment received',
      amount: Number(p.amount) || 0,
      status: 'paid',
      reference: p.payment_reference || linkedInv?.invoice_number,
    };
    activity.push(item);
    paymentHistory.push(item);
  }

  // Fallback for invoices marked paid without an invoice_payments row
  if (custPayments.length === 0) {
    for (const inv of custInvoices) {
      const paidAmt = Number(inv.amount_paid) || (inv.status === 'paid' ? Number(inv.total) || 0 : 0);
      if (paidAmt > 0) {
        paymentHistory.push({
          id: `inv-paid-${inv.id}`,
          date: inv.issue_date || inv.created_at?.slice(0, 10) || '',
          kind: 'payment',
          title: `Payment for ${inv.invoice_number}`,
          subtitle: inv.status === 'paid' ? 'Paid in full' : 'Partial payment',
          amount: paidAmt,
          status: 'paid',
          reference: inv.invoice_number,
        });
      }
    }
  }

  for (const r of standaloneReceipts) {
    const item: CustomerActivityItem = {
      id: `rcpt-${r.id}`,
      date: r.receipt_date || r.created_at?.slice(0, 10) || '',
      kind: 'receipt',
      title: `Receipt ${r.receipt_number}`,
      subtitle: r.description || r.payment_method || 'Direct sale',
      amount: Number((r as any).total_amount ?? (r as any).amount) || 0,
      status: 'paid',
      reference: r.receipt_number,
    };
    activity.push(item);
    paymentHistory.push(item);
  }

  for (const tx of custTransactions) {
    const item: CustomerActivityItem = {
      id: `tx-${tx.id}`,
      date: tx.date || tx.created_at?.slice(0, 10) || '',
      kind: 'sale',
      title: tx.description || 'Direct Sale / Income',
      subtitle: 'Recorded transaction',
      amount: Number(tx.amount) || 0,
      status: 'paid',
      reference: tx.reference || undefined,
    };
    activity.push(item);
    paymentHistory.push(item);
  }

  for (const cn of custCredits) {
    activity.push({
      id: `cn-${cn.id}`,
      date: cn.issue_date || cn.created_at?.slice(0, 10) || '',
      kind: 'credit_note',
      title: `Credit Note ${cn.credit_note_number}`,
      subtitle: cn.reason || 'Credit issued',
      amount: Number(cn.total) || 0,
      status: cn.status,
      reference: cn.credit_note_number,
    });
  }

  activity.sort((a, b) => b.date.localeCompare(a.date));
  paymentHistory.sort((a, b) => b.date.localeCompare(a.date));

  const purchaseDates = [
    ...custInvoices.map((i) => i.issue_date || i.created_at?.slice(0, 10) || ''),
    ...standaloneReceipts.map((r) => r.receipt_date || r.created_at?.slice(0, 10) || ''),
    ...custTransactions.map((t) => t.date || t.created_at?.slice(0, 10) || ''),
  ].filter(Boolean);

  purchaseDates.sort((a, b) => b.localeCompare(a));
  const lastPurchaseDate = purchaseDates[0] || null;
  const daysSinceLastPurchase = lastPurchaseDate ? daysBetween(lastPurchaseDate) : null;

  const isInactive =
    daysSinceLastPurchase !== null
      ? daysSinceLastPurchase >= INACTIVE_THRESHOLD_DAYS
      : customer.created_at
      ? daysBetween(customer.created_at) >= INACTIVE_THRESHOLD_DAYS
      : false;

  const explicitStatus = (customer.status as CustomerStatus) || 'active';

  return {
    customer,
    status: explicitStatus,
    custInvoices,
    custPayments,
    custReceipts: standaloneReceipts,
    custTransactions,
    custCredits,
    reminders: custReminders,
    pendingReminders,
    totalBilled,
    totalDirectSales,
    totalPurchases,
    totalPaid,
    totalCredited,
    outstanding,
    purchaseCount,
    lastPurchaseDate,
    daysSinceLastPurchase,
    isInactive,
    activity,
    paymentHistory,
  };
}

export function buildCustomerCrmInsights(profiles: EnrichedCustomerProfile[]): CustomerCrmInsights {
  const highestValue = [...profiles]
    .filter((p) => p.totalPurchases > 0)
    .sort((a, b) => b.totalPurchases - a.totalPurchases)
    .slice(0, 5);

  const mostFrequent = [...profiles]
    .filter((p) => p.purchaseCount > 0)
    .sort((a, b) => b.purchaseCount - a.purchaseCount || b.totalPurchases - a.totalPurchases)
    .slice(0, 5);

  const inactiveRecent = [...profiles]
    .filter((p) => p.isInactive)
    .sort((a, b) => (b.daysSinceLastPurchase ?? 9999) - (a.daysSinceLastPurchase ?? 9999));

  const withOutstanding = [...profiles]
    .filter((p) => p.outstanding > 0)
    .sort((a, b) => b.outstanding - a.outstanding);

  return {
    highestValue,
    mostFrequent,
    inactiveRecent,
    withOutstanding,
  };
}

// ── Follow-Up Reminder CRUD ──────────────────────────────────────────────────

export async function createCustomerReminder(params: {
  userId: string;
  customerId: string;
  reminderType: ReminderType;
  dueDate: string;
  note: string;
}): Promise<CustomerReminder> {
  const { data, error } = await supabase
    .from('customer_reminders')
    .insert({
      user_id: params.userId,
      customer_id: params.customerId,
      reminder_type: params.reminderType,
      due_date: params.dueDate,
      note: params.note.trim(),
      status: 'pending',
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as CustomerReminder;
}

export async function updateCustomerReminderStatus(
  reminderId: string,
  status: ReminderStatus
): Promise<void> {
  const { error } = await supabase
    .from('customer_reminders')
    .update({
      status,
      completed_at: status === 'completed' ? new Date().toISOString() : null,
    })
    .eq('id', reminderId);
  if (error) throw error;
}

export async function deleteCustomerReminder(reminderId: string): Promise<void> {
  const { error } = await supabase
    .from('customer_reminders')
    .delete()
    .eq('id', reminderId);
  if (error) throw error;
}
