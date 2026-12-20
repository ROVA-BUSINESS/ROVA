import { supabase } from './supabase';

export interface CreateInvoiceInput {
  id?: string;
  invoice_number?: string;
  userId: string;
  client_name: string;
  client_email?: string;
  client_address?: string;
  issue_date?: string;
  due_date: string;
  tax_rate?: number;
  discount_rate?: number;
  notes?: string;
  save_as_draft?: boolean;
  payment_status: 'unpaid' | 'paid_in_full' | 'part_payment';
  amount_paid?: number;
  allow_partial_payments?: boolean;
  partial_payment_type?: 'any' | 'minimum' | 'fixed_deposit';
  minimum_partial_amount?: number | null;
  fixed_deposit_amount?: number | null;
  existingInvoiceNumbers?: string[];
  inventoryItemsCache?: Array<{
    id: string;
    name: string;
    current_stock: number;
    cost_price: number;
  }>;
  items: {
    description: string;
    quantity: number;
    unit_price: number;
    inventory_item_id?: string | null;
  }[];
}

const pendingInvoiceSyncs = new Map<string, Promise<unknown>>();

export function registerInvoiceSync(invoiceId: string, promise: Promise<unknown>) {
  const tracked = promise.finally(() => {
    if (pendingInvoiceSyncs.get(invoiceId) === tracked) {
      pendingInvoiceSyncs.delete(invoiceId);
    }
  });
  pendingInvoiceSyncs.set(invoiceId, tracked);
  return tracked;
}

export async function waitForInvoiceSync(invoiceId: string): Promise<void> {
  const pending = pendingInvoiceSyncs.get(invoiceId);
  if (pending) {
    try {
      await pending;
    } catch {
      // Error is handled by the creator's catch handler
    }
  }
}

export function generateClientUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function computeNextInvoiceNumber(existingNumbers: (string | null | undefined)[]): string {
  let maxInvNum = 0;
  const usedNumbers = new Set<string>();
  for (const num of existingNumbers) {
    if (!num) continue;
    usedNumbers.add(num.toUpperCase());
    const match = num.match(/^INV-(\d+)$/i);
    if (match) {
      const n = parseInt(match[1], 10);
      // Ignore legacy random timestamp/6-digit numbers like INV-949151
      if (n > 0 && n < 10000 && n > maxInvNum) {
        maxInvNum = n;
      }
    }
  }
  let nextNum = maxInvNum + 1;
  let candidate = `INV-${String(nextNum).padStart(3, '0')}`;
  while (usedNumbers.has(candidate.toUpperCase())) {
    nextNum += 1;
    candidate = `INV-${String(nextNum).padStart(3, '0')}`;
  }
  return candidate;
}

export function buildInvoiceRecord(input: CreateInvoiceInput & { id: string; invoice_number: string }) {
  const discountRate = input.discount_rate ?? 0;
  const taxRate = input.tax_rate ?? 0;
  const subtotal = input.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const discountAmount = subtotal * (discountRate / 100);
  const taxAmount = (subtotal - discountAmount) * (taxRate / 100);
  const total = subtotal - discountAmount + taxAmount;
  const todayStr = new Date().toISOString().split('T')[0];

  let initialAmountPaid = 0;
  let status: 'draft' | 'sent' | 'unpaid' | 'partially_paid' | 'paid' | 'overdue' | 'cancelled' = input.save_as_draft ? 'draft' : 'sent';

  if (input.save_as_draft) {
    initialAmountPaid = 0;
    status = 'draft';
  } else if (input.payment_status === 'paid_in_full') {
    initialAmountPaid = total;
    status = 'paid';
  } else if (input.payment_status === 'part_payment') {
    initialAmountPaid = input.amount_paid ?? 0;
    if (initialAmountPaid >= total) {
      status = 'paid';
    } else if (initialAmountPaid > 0) {
      status = 'partially_paid';
    }
  }

  const validItems = input.items.filter(item => item.description && item.unit_price > 0);
  const itemRowsToInsert = validItems.map(item => ({
    invoice_id: input.id,
    description: item.description,
    inventory_item_id: item.inventory_item_id || null,
    quantity: item.quantity,
    unit_price: item.unit_price,
    amount: item.quantity * item.unit_price,
  }));

  return {
    id: input.id,
    user_id: input.userId,
    invoice_number: input.invoice_number,
    client_name: input.client_name,
    client_email: input.client_email || '',
    client_address: input.client_address || '',
    issue_date: input.issue_date || todayStr,
    due_date: input.payment_status === 'paid_in_full' ? todayStr : input.due_date,
    discount_rate: discountRate,
    discount_amount: discountAmount,
    tax_rate: taxRate,
    tax_amount: taxAmount,
    subtotal,
    total,
    amount_paid: initialAmountPaid,
    allow_partial_payments: Boolean(input.allow_partial_payments),
    partial_payment_type: input.partial_payment_type || 'any',
    minimum_partial_amount: input.minimum_partial_amount || null,
    fixed_deposit_amount: input.fixed_deposit_amount || null,
    notes: input.notes || '',
    status,
    currency: 'NGN',
    created_at: new Date().toISOString(),
    items: itemRowsToInsert,
  };
}

export async function createInvoice(input: CreateInvoiceInput) {
  const invoiceId = input.id || generateClientUuid();
  const todayStr = new Date().toISOString().split('T')[0];

  // Sequential chronological invoice number per user starting from INV-001 (ignoring legacy 5-6+ digit random IDs)
  let invoiceNumber = input.invoice_number || 'INV-001';
  if (!input.invoice_number) {
    if (input.existingInvoiceNumbers) {
      invoiceNumber = computeNextInvoiceNumber(input.existingInvoiceNumbers);
    } else {
      try {
        const { data: existingInvs } = await supabase
          .from('invoices')
          .select('invoice_number')
          .eq('user_id', input.userId);
        invoiceNumber = computeNextInvoiceNumber((existingInvs || []).map((i) => i.invoice_number));
      } catch {
        const { count: invCount } = await supabase
          .from('invoices')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', input.userId);
        const nextInvNum = ((invCount ?? 0) + 1).toString().padStart(3, '0');
        invoiceNumber = `INV-${nextInvNum}`;
      }
    }
  }

  const record = buildInvoiceRecord({ ...input, id: invoiceId, invoice_number: invoiceNumber });
  const initialAmountPaid = record.amount_paid;
  const itemRowsToInsert = record.items;
  const validItems = input.items.filter(item => item.description && item.unit_price > 0);

  // Insert invoice (skip RETURNING * overhead since we already have the client UUID and payload)
  const { error: invError } = await supabase.from('invoices').insert({
    id: record.id,
    user_id: record.user_id,
    invoice_number: record.invoice_number,
    client_name: record.client_name,
    client_email: input.client_email || null,
    client_address: input.client_address || null,
    issue_date: record.issue_date,
    due_date: record.due_date,
    discount_rate: record.discount_rate,
    discount_amount: record.discount_amount,
    tax_rate: record.tax_rate,
    tax_amount: record.tax_amount,
    subtotal: record.subtotal,
    total: record.total,
    amount_paid: record.amount_paid,
    allow_partial_payments: record.allow_partial_payments,
    partial_payment_type: record.partial_payment_type,
    minimum_partial_amount: record.minimum_partial_amount,
    fixed_deposit_amount: record.fixed_deposit_amount,
    notes: input.notes || null,
    status: record.status,
  });

  if (invError) throw invError;

  // Run line-item insert, inventory updates, and immediate payment recording in parallel
  const parallelTasks: Promise<unknown>[] = [];

  if (itemRowsToInsert.length > 0) {
    parallelTasks.push(
      (async () => {
        const { error: itemsError } = await supabase.from('invoice_items').insert(itemRowsToInsert);
        if (itemsError) throw itemsError;
      })()
    );

    const linkedItemIds = Array.from(
      new Set(
        validItems
          .map(item => item.inventory_item_id)
          .filter((id): id is string => !!id)
      )
    );

    if (linkedItemIds.length > 0) {
      parallelTasks.push(
        (async () => {
          const cachedMap = new Map(
            (input.inventoryItemsCache || []).map((it) => [it.id, it])
          );
          const missingIds = linkedItemIds.filter((id) => !cachedMap.has(id));
          if (missingIds.length > 0) {
            const { data: fetchedItems } = await supabase
              .from('inventory_items')
              .select('id, name, current_stock, cost_price')
              .in('id', missingIds);
            for (const fetched of fetchedItems || []) {
              cachedMap.set(fetched.id, fetched);
            }
          }

          const qtyByItemId = new Map<string, number>();
          const stockTxRows: Array<Record<string, any>> = [];
          const cogsTxRows: Array<Record<string, any>> = [];

          for (const item of validItems) {
            if (!item.inventory_item_id) continue;
            const invItem = cachedMap.get(item.inventory_item_id);
            if (!invItem) continue;

            qtyByItemId.set(
              item.inventory_item_id,
              (qtyByItemId.get(item.inventory_item_id) || 0) + item.quantity
            );

            stockTxRows.push({
              user_id: input.userId,
              item_id: item.inventory_item_id,
              type: 'sale',
              quantity: item.quantity,
              unit_cost: invItem.cost_price,
              total_cost: item.quantity * invItem.cost_price,
              reference: invoiceNumber,
              notes: `Sold to ${input.client_name}`,
              date: todayStr,
            });

            if (invItem.cost_price > 0) {
              cogsTxRows.push({
                user_id: input.userId,
                amount: item.quantity * invItem.cost_price,
                type: 'expense',
                description: `COGS — ${invItem.name}`,
                date: todayStr,
                notes: `Cost of goods sold for ${invoiceNumber}`,
              });
            }
          }

          const inventoryOps: Promise<unknown>[] = [];
          for (const [itemId, totalQty] of qtyByItemId.entries()) {
            const invItem = cachedMap.get(itemId);
            if (!invItem) continue;
            inventoryOps.push(
              Promise.resolve(
                supabase
                  .from('inventory_items')
                  .update({ current_stock: invItem.current_stock - totalQty })
                  .eq('id', itemId)
              )
            );
          }
          if (stockTxRows.length > 0) {
            inventoryOps.push(
              Promise.resolve(supabase.from('inventory_transactions').insert(stockTxRows))
            );
          }
          if (cogsTxRows.length > 0) {
            inventoryOps.push(
              Promise.resolve(supabase.from('transactions').insert(cogsTxRows))
            );
          }
          await Promise.all(inventoryOps);
        })()
      );
    }
  }

  // Insert payment transactions and invoice_payment entry if paid immediately or part payment
  if (initialAmountPaid > 0) {
    parallelTasks.push(
      (async () => {
        const paymentRef = `INIT-${invoiceNumber}-${Date.now().toString().slice(-4)}`;
        const { data: tx } = await supabase.from('transactions').insert({
          user_id: input.userId,
          amount: initialAmountPaid,
          type: 'income',
          description: `Payment for ${invoiceNumber}`,
          reference: paymentRef,
          date: todayStr,
          is_verified: true,
          ai_category: 'Sales Revenue',
          notes: input.payment_status === 'paid_in_full'
            ? `Full immediate payment from ${input.client_name}`
            : `Initial part payment from ${input.client_name}`,
        }).select('id').maybeSingle();

        await supabase.from('invoice_payments').insert({
          user_id: input.userId,
          invoice_id: record.id,
          amount: initialAmountPaid,
          currency: 'NGN',
          payment_method: 'Direct/Immediate',
          payment_reference: paymentRef,
          payment_date: new Date().toISOString(),
          status: 'verified',
          transaction_id: tx?.id || null,
          payer_name: input.client_name,
          payer_email: input.client_email || null,
          notes: input.payment_status === 'paid_in_full' ? 'Initial payment in full' : 'Initial deposit / partial payment',
        });
      })()
    );
  }

  await Promise.all(parallelTasks);

  return record;
}

/**
 * Fetches all payment instalments recorded for an invoice
 */
export async function getInvoicePayments(invoiceId: string) {
  const { data, error } = await supabase
    .from('invoice_payments')
    .select('*')
    .eq('invoice_id', invoiceId)
    .order('payment_date', { ascending: false });

  if (error) {
    console.warn('Error fetching invoice payments:', error.message);
    return [];
  }
  return data || [];
}

/**
 * Executes atomic invoice payment recording
 */
export async function recordInvoicePayment(params: {
  invoiceId: string;
  amount: number;
  paymentReference: string;
  paymentMethod?: string;
  payerName?: string;
  payerEmail?: string;
  notes?: string;
  rawPayload?: any;
}) {
  const { data, error } = await supabase.rpc('record_invoice_payment_atomic', {
    p_invoice_id: params.invoiceId,
    p_amount: params.amount,
    p_payment_reference: params.paymentReference,
    p_payment_method: params.paymentMethod || 'Paystack',
    p_payer_name: params.payerName || null,
    p_payer_email: params.payerEmail || null,
    p_notes: params.notes || null,
    p_raw_payload: params.rawPayload || {},
  });

  if (error) throw error;
  if (!data?.success) {
    throw new Error(data?.error || 'Failed to record invoice payment');
  }
  return data;
}

export type PublicInvoiceResponse = Awaited<ReturnType<typeof getPublicInvoice>>;

/**
 * Fetches invoice and its line items for public or authenticated payment checkout
 */
export async function getPublicInvoice(idOrSlug: string) {
  // Support lookup by UUID or invoice_number
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
  let invQuery = supabase.from('invoices').select('*');
  if (isUUID) {
    invQuery = invQuery.eq('id', idOrSlug);
  } else {
    invQuery = invQuery.ilike('invoice_number', idOrSlug);
  }

  const { data: inv, error: invError } = await invQuery.maybeSingle();
  if (invError || !inv) {
    throw new Error('Invoice not found.');
  }

  const [itemsRes, paymentsRes, profileRes] = await Promise.all([
    supabase.from('invoice_items').select('*').eq('invoice_id', inv.id),
    supabase.from('invoice_payments').select('*').eq('invoice_id', inv.id).order('payment_date', { ascending: false }),
    supabase.from('profiles').select('business_name, full_name, phone').eq('id', inv.user_id).maybeSingle(),
  ]);

  return {
    ...inv,
    items: itemsRes.data || [],
    payments: paymentsRes.data || [],
    merchant_name: profileRes.data?.business_name || profileRes.data?.full_name || 'ROVA Business Merchant',
    merchant_phone: profileRes.data?.phone || '',
  };
}

export interface UpdateInvoiceInput {
  invoiceId: string;
  userId: string;
  client_name: string;
  client_email?: string;
  client_address?: string;
  issue_date?: string;
  due_date: string;
  tax_rate?: number;
  discount_rate?: number;
  notes?: string;
  allow_partial_payments?: boolean;
  partial_payment_type?: 'any' | 'minimum' | 'fixed_deposit';
  minimum_partial_amount?: number | null;
  fixed_deposit_amount?: number | null;
  items: {
    description: string;
    quantity: number;
    unit_price: number;
    inventory_item_id?: string | null;
  }[];
}

/**
 * Edits an existing invoice's header fields, totals, and line items.
 */
export async function updateInvoice(input: UpdateInvoiceInput) {
  const discountRate = input.discount_rate ?? 0;
  const taxRate = input.tax_rate ?? 0;
  const subtotal = input.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const discountAmount = subtotal * (discountRate / 100);
  const taxAmount = (subtotal - discountAmount) * (taxRate / 100);
  const total = subtotal - discountAmount + taxAmount;

  const { data: existing } = await supabase
    .from('invoices')
    .select('amount_paid, status')
    .eq('id', input.invoiceId)
    .eq('user_id', input.userId)
    .maybeSingle();

  const amountPaid = Number(existing?.amount_paid || 0);
  let nextStatus = existing?.status || 'sent';
  if (nextStatus !== 'cancelled' && nextStatus !== 'draft') {
    if (amountPaid >= total && total > 0) {
      nextStatus = 'paid';
    } else if (amountPaid > 0 && amountPaid < total) {
      nextStatus = 'partially_paid';
    }
  }

  const updatePayload: Record<string, any> = {
    client_name: input.client_name,
    client_email: input.client_email || null,
    client_address: input.client_address || null,
    due_date: input.due_date,
    discount_rate: discountRate,
    discount_amount: discountAmount,
    tax_rate: taxRate,
    tax_amount: taxAmount,
    subtotal,
    total,
    status: nextStatus,
    allow_partial_payments: Boolean(input.allow_partial_payments),
    partial_payment_type: input.partial_payment_type || 'any',
    minimum_partial_amount: input.minimum_partial_amount || null,
    fixed_deposit_amount: input.fixed_deposit_amount || null,
    notes: input.notes || null,
  };
  if (input.issue_date) {
    updatePayload.issue_date = input.issue_date;
  }

  const [{ data: updatedInv, error: invError }] = await Promise.all([
    supabase
      .from('invoices')
      .update(updatePayload)
      .eq('id', input.invoiceId)
      .eq('user_id', input.userId)
      .select()
      .maybeSingle(),
    supabase.from('invoice_items').delete().eq('invoice_id', input.invoiceId),
  ]);

  if (invError) throw invError;
  if (!updatedInv) throw new Error('Failed to update invoice.');

  const validItems = input.items.filter(item => item.description && item.unit_price > 0);
  const itemRowsToInsert = validItems.map(item => ({
    invoice_id: input.invoiceId,
    description: item.description,
    inventory_item_id: item.inventory_item_id || null,
    quantity: item.quantity,
    unit_price: item.unit_price,
    amount: item.quantity * item.unit_price,
  }));
  if (itemRowsToInsert.length > 0) {
    const { error: itemsError } = await supabase.from('invoice_items').insert(itemRowsToInsert);
    if (itemsError) throw itemsError;
  }

  return { ...updatedInv, items: itemRowsToInsert };
}
