import { supabase, type Bill, type Category, type Invoice } from './supabase';

export interface OpenBillSummary extends Bill {
  paid_amount: number;
  outstanding: number;
}

export function isCustomerPaymentCategory(
  categoryId: string,
  categories: Category[],
  txType: 'income' | 'expense'
): boolean {
  if (txType !== 'income' || !categoryId) return false;
  const cat = categories.find((c) => c.id === categoryId);
  if (!cat) return false;
  const lower = cat.name.toLowerCase();
  return (
    lower.includes('customer payment') ||
    lower.includes('customer pay') ||
    lower.includes('against an invoice')
  );
}

export function isBillPaymentCategory(
  categoryId: string,
  categories: Category[],
  txType: 'income' | 'expense'
): boolean {
  if (txType !== 'expense' || !categoryId) return false;
  const cat = categories.find((c) => c.id === categoryId);
  if (!cat) return false;
  const lower = cat.name.toLowerCase();
  return (
    lower.includes('supplier payment') ||
    lower.includes('against a bill') ||
    lower.includes('bill payment')
  );
}

export async function fetchOpenInvoicesForLinking(userId: string): Promise<Invoice[]> {
  const { data } = await supabase
    .from('invoices')
    .select('id,invoice_number,client_name,client_email,total,amount_paid,status,issue_date,due_date,created_at')
    .eq('user_id', userId)
    .in('status', ['unpaid', 'sent', 'partially_paid', 'overdue'])
    .order('created_at', { ascending: false });

  return ((data || []) as Invoice[]).filter(
    (inv) => Number(inv.total) - Number(inv.amount_paid || 0) > 0
  );
}

export async function fetchOpenBillsForLinking(userId: string): Promise<OpenBillSummary[]> {
  const { data } = await supabase
    .from('bills')
    .select('*, bill_payments(amount)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  return ((data || []) as any[])
    .map((b) => {
      const paid = (b.bill_payments || []).reduce((s: number, p: any) => s + Number(p.amount || 0), 0);
      const outstanding = Math.max(0, Number(b.amount || 0) - paid);
      return { ...b, paid_amount: paid, outstanding } as OpenBillSummary;
    })
    .filter((b) => b.outstanding > 0);
}

/**
 * Deducts a customer payment transaction amount from an invoice's outstanding balance
 * and logs a matching `invoice_payments` row linked via `transaction_id`.
 * Guards against duplicate deductions for the same `transactionId`.
 */
export async function deductTransactionFromInvoice(params: {
  userId: string;
  invoiceId: string;
  transactionId: string;
  amount: number;
  date: string;
  paymentMethod?: string;
}): Promise<boolean> {
  const { userId, invoiceId, transactionId, amount, date, paymentMethod = 'Bank Transfer' } = params;
  if (!invoiceId || !transactionId || amount <= 0) return false;

  // Prevent duplicate deduction for the same transaction
  const { data: existingLink } = await supabase
    .from('invoice_payments')
    .select('id')
    .eq('transaction_id', transactionId)
    .limit(1);
  if (existingLink && existingLink.length > 0) return false;

  const { data: inv, error: invErr } = await supabase
    .from('invoices')
    .select('id, invoice_number, client_name, client_email, total, amount_paid')
    .eq('id', invoiceId)
    .single();
  if (invErr || !inv) return false;

  const prevPaid = Number(inv.amount_paid || 0);
  const total = Number(inv.total || 0);
  const newPaid = Math.min(prevPaid + amount, total > 0 ? total : prevPaid + amount);
  const newStatus = newPaid >= total && total > 0 ? 'paid' : 'partially_paid';

  const { error: updErr } = await supabase
    .from('invoices')
    .update({
      amount_paid: newPaid,
      status: newStatus,
      updated_at: new Date().toISOString(),
    })
    .eq('id', invoiceId);
  if (updErr) throw updErr;

  const paymentRef = `TX-${transactionId.slice(0, 8)}-${Date.now().toString().slice(-4)}`;
  const paymentIsoDate = date ? new Date(`${date}T12:00:00Z`).toISOString() : new Date().toISOString();

  await supabase.from('invoice_payments').insert({
    user_id: userId,
    invoice_id: invoiceId,
    amount,
    currency: 'NGN',
    payment_method: paymentMethod,
    payment_reference: paymentRef,
    payment_date: paymentIsoDate,
    status: 'verified',
    transaction_id: transactionId,
    payer_name: inv.client_name,
    payer_email: inv.client_email || null,
    notes: `Deducted via Customer Payment transaction (${inv.invoice_number})`,
  });

  return true;
}

/**
 * Deducts a supplier/bill payment transaction amount from a vendor bill's outstanding balance
 * by inserting a `bill_payments` row linked via `transaction_id` and updating bill status.
 * Guards against duplicate deductions for the same `transactionId`.
 */
export async function deductTransactionFromBill(params: {
  userId: string;
  billId: string;
  transactionId: string;
  amount: number;
  date: string;
  paymentMethod?: string;
}): Promise<boolean> {
  const { userId, billId, transactionId, amount, date, paymentMethod = 'Bank Transfer' } = params;
  if (!billId || !transactionId || amount <= 0) return false;

  // Prevent duplicate deduction for the same transaction
  const { data: existingLink } = await supabase
    .from('bill_payments')
    .select('id')
    .eq('transaction_id', transactionId)
    .limit(1);
  if (existingLink && existingLink.length > 0) return false;

  const { data: bill, error: billErr } = await supabase
    .from('bills')
    .select('id, bill_number, amount, due_date, bill_payments(amount)')
    .eq('id', billId)
    .single();
  if (billErr || !bill) return false;

  const prevPaid = ((bill as any).bill_payments || []).reduce(
    (s: number, p: any) => s + Number(p.amount || 0),
    0
  );
  const billTotal = Number(bill.amount || 0);
  const newPaid = prevPaid + amount;
  const today = new Date().toISOString().split('T')[0];

  const newStatus =
    newPaid >= billTotal
      ? 'paid'
      : bill.due_date && bill.due_date < today
        ? 'overdue'
        : 'partially_paid';

  const { error: bpErr } = await supabase.from('bill_payments').insert({
    user_id: userId,
    bill_id: billId,
    payment_date: date || today,
    amount,
    payment_method: paymentMethod,
    reference_number: bill.bill_number || null,
    notes: `Deducted via Supplier Payment transaction`,
    transaction_id: transactionId,
  });
  if (bpErr) throw bpErr;

  await supabase.from('bills').update({ status: newStatus }).eq('id', billId);
  return true;
}

/**
 * Generates sequential chronological bill numbers (BILL-0001, BILL-0002, ...).
 * Ignores legacy 6-digit timestamp suffixes (>= 100000) when determining the next
 * clean sequence, while avoiding any collision with existing bill numbers.
 */
export async function getNextBillNumber(
  userId: string,
  knownBills?: { bill_number?: string }[]
): Promise<string> {
  let rows = knownBills;
  if (!rows) {
    const { data } = await supabase
      .from('bills')
      .select('bill_number')
      .eq('user_id', userId);
    rows = data || [];
  }

  const existingSet = new Set<string>();
  let maxSeq = 0;

  for (const b of rows) {
    const num = (b.bill_number || '').trim().toUpperCase();
    if (!num) continue;
    existingSet.add(num);
    const match = num.match(/^BILL-(\d+)$/);
    if (match) {
      const parsed = parseInt(match[1], 10);
      // Skip legacy timestamp-based 6-digit numbers so new bills stay clean & chronological
      if (parsed > 0 && parsed < 100000 && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }

  let next = maxSeq + 1;
  let candidate = `BILL-${String(next).padStart(4, '0')}`;
  while (existingSet.has(candidate)) {
    next += 1;
    candidate = `BILL-${String(next).padStart(4, '0')}`;
  }
  return candidate;
}
