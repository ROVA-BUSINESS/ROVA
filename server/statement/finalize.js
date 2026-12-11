import { verifyStatementAccess } from './_auth.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function computePitSummary(items) {
  const buckets = {
    employment_income: 0,
    business_income: 0,
    other_taxable_income: 0,
    business_expense: 0,
    tax_relief: 0,
    loan: 0,
    personal_transfer: 0,
    capital_contribution: 0,
    refund_non_income: 0,
    expense_excluded: 0,
  };
  let confirmedCount = 0;
  for (const it of items) {
    if (it.classification_status === 'excluded' || it.classification_status === 'duplicate') continue;
    if (it.classification_status === 'confirmed') confirmedCount++;
    const amt = Number(it.amount) || 0;
    const b = it.pit_bucket || (it.direction === 'out' ? 'expense_excluded' : 'other_taxable_income');
    if (b in buckets) buckets[b] += amt;
  }
  const totalTaxableIncome =
    buckets.employment_income + buckets.business_income + buckets.other_taxable_income;
  const totalDeductibleExpenses = buckets.business_expense + buckets.tax_relief;
  const netTaxableIncome = Math.max(0, totalTaxableIncome - totalDeductibleExpenses);
  const totalNonTaxableReceipts =
    buckets.loan + buckets.personal_transfer + buckets.capital_contribution + buckets.refund_non_income;

  return {
    ...buckets,
    totalTaxableIncome: Math.round(totalTaxableIncome * 100) / 100,
    totalDeductibleExpenses: Math.round(totalDeductibleExpenses * 100) / 100,
    netTaxableIncome: Math.round(netTaxableIncome * 100) / 100,
    totalNonTaxableReceipts: Math.round(totalNonTaxableReceipts * 100) / 100,
    confirmedCount,
  };
}

/**
 * Idempotent posting of confirmed statement_import_items into `public.transactions`.
 * - Never duplicates already-posted items (updates category/classification in-place if reclassified).
 * - Checks existing `transactions` by reference AND (date + amount + type) to prevent double-imports.
 * - Excludes internal transfers / excluded / duplicate rows from operating P&L.
 */
async function postItemsToMainTransactions({ supabase, effectiveOwnerId, importRow, items }) {
  const { data: existingTxs } = await supabase
    .from('transactions')
    .select('id, reference, date, amount, type')
    .eq('user_id', effectiveOwnerId)
    .order('date', { ascending: false })
    .limit(2000);

  const existingByRef = new Set(
    (existingTxs || [])
      .map((t) => String(t.reference || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const existingSignature = new Set(
    (existingTxs || []).map(
      (t) => `${String(t.date || '').slice(0, 10)}|${Number(t.amount || 0).toFixed(2)}|${t.type}`
    )
  );

  let inserted = 0;
  let updated = 0;
  let skippedDuplicates = 0;
  let skippedExcluded = 0;

  for (const item of items) {
    if (
      item.classification_status === 'excluded' ||
      item.classification_status === 'duplicate' ||
      item.classification_status !== 'confirmed'
    ) {
      skippedExcluded++;
      continue;
    }

    const txType = item.direction === 'in' ? 'income' : 'expense';
    const validCatId = item.category_id && UUID_RE.test(item.category_id) ? item.category_id : null;
    const validAccId = importRow.account_id && UUID_RE.test(importRow.account_id) ? importRow.account_id : null;
    const classType = item.is_internal_transfer ? 'transfer' : (item.classification_type || 'ordinary');

    // If already posted before, update in-place (zero duplicates on reclassification!)
    if (item.posted_transaction_id) {
      await supabase
        .from('transactions')
        .update({
          category_id: validCatId,
          classification_type: classType,
          notes: `[Bank Statement: ${importRow.bank_name || importRow.file_name}] ${item.user_explanation || item.category_name || ''}`.trim(),
        })
        .eq('id', item.posted_transaction_id)
        .eq('user_id', effectiveOwnerId);
      updated++;
      continue;
    }

    const normRef = String(item.reference || '').trim().toLowerCase();
    const sig = `${String(item.tx_date || '').slice(0, 10)}|${Number(item.amount || 0).toFixed(2)}|${txType}`;

    if ((normRef && existingByRef.has(normRef)) || existingSignature.has(sig)) {
      await supabase
        .from('statement_import_items')
        .update({
          is_duplicate: true,
          classification_status: 'duplicate',
          duplicate_reason: normRef && existingByRef.has(normRef)
            ? 'Matching Transaction ID already exists in Transactions'
            : 'Matching date, amount & direction already exists in Transactions',
        })
        .eq('id', item.id);
      skippedDuplicates++;
      continue;
    }

    const { data: newTx, error: txErr } = await supabase
      .from('transactions')
      .insert({
        user_id: effectiveOwnerId,
        description: item.description || item.counterparty || 'Bank Statement Transaction',
        amount: Number(item.amount) || 0,
        type: txType,
        date: item.tx_date,
        category_id: validCatId,
        account_id: validAccId,
        classification_type: classType,
        reference: item.reference || `STMT-${item.id.slice(0, 8)}`,
        source: 'statement_import',
        is_verified: true,
        notes: `[AI Statement Import: ${importRow.bank_name || importRow.file_name}${item.counterparty ? ` | ${item.counterparty}` : ''}]${item.user_explanation ? ` ${item.user_explanation}` : ''}`,
      })
      .select('id')
      .single();

    if (!txErr && newTx?.id) {
      if (normRef) existingByRef.add(normRef);
      existingSignature.add(sig);
      await supabase
        .from('statement_import_items')
        .update({ posted_transaction_id: newTx.id, updated_at: new Date().toISOString() })
        .eq('id', item.id);
      inserted++;
    }
  }

  return { inserted, updated, skippedDuplicates, skippedExcluded };
}

export default async function finalizeHandler(req, res, isExportToBooks = false) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = await verifyStatementAccess(req);
  if (!auth.ok) {
    return res.status(auth.status).json({ error: auth.error });
  }

  const { supabase, effectiveOwnerId, access } = auth;
  const { importId } = req.body || {};
  if (!importId || !UUID_RE.test(importId)) {
    return res.status(400).json({ error: 'Valid importId is required.' });
  }

  const { data: importRow, error: impErr } = await supabase
    .from('statement_imports')
    .select('*')
    .eq('id', importId)
    .eq('user_id', effectiveOwnerId)
    .single();

  if (impErr || !importRow) {
    return res.status(404).json({ error: 'Statement import not found.' });
  }

  if (isExportToBooks) {
    if (!access.canUseFinancialRecords) {
      return res.status(403).json({
        error: 'Exporting to the Main Accounting Hub requires an active ROVA Business subscription (₦15,000/month or ₦500/day).',
      });
    }
  } else if (importRow.mode === 'financial_records' && !access.canUseFinancialRecords) {
    return res.status(403).json({ error: 'Financial Records Mode requires ROVA Business.' });
  } else if (importRow.mode === 'pit' && !access.canUsePitMode) {
    return res.status(403).json({ error: 'Personal Income Tax Mode requires ROVA Business or ₦5,000 Tax Filing.' });
  }

  const { data: items, error: itemsErr } = await supabase
    .from('statement_import_items')
    .select('*')
    .eq('import_id', importId)
    .eq('user_id', effectiveOwnerId)
    .order('row_index', { ascending: true });

  if (itemsErr) {
    return res.status(500).json({ error: 'Failed to read statement items.' });
  }

  const nowIso = new Date().toISOString();

  // Mode B: Personal Income Tax Mode finalize -> writes to separate PIT Statement Ledger (does NOT touch main books unless exported)
  if (!isExportToBooks && importRow.mode === 'pit') {
    const pitSummary = computePitSummary(items || []);
    await supabase
      .from('statement_imports')
      .update({
        status: 'finalized',
        pit_summary: pitSummary,
        finalized_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', importId);

    await supabase.from('statement_audit_logs').insert({
      user_id: effectiveOwnerId,
      import_id: importId,
      action: 'finalized_pit_ledger',
      details: pitSummary,
    });

    return res.status(200).json({
      success: true,
      mode: 'pit',
      pitSummary,
    });
  }

  // Mode A (Financial Records Mode) OR PIT -> Export to Main Accounting Hub
  const postStats = await postItemsToMainTransactions({
    supabase,
    effectiveOwnerId,
    importRow,
    items: items || [],
  });

  await supabase
    .from('statement_imports')
    .update({
      status: 'finalized',
      ...(isExportToBooks ? { exported_to_main_books: true, exported_at: nowIso } : { finalized_at: nowIso }),
      updated_at: nowIso,
    })
    .eq('id', importId);

  await supabase.from('statement_audit_logs').insert({
    user_id: effectiveOwnerId,
    import_id: importId,
    action: isExportToBooks ? 'exported_pit_to_main_books' : 'finalized_financial_records',
    details: postStats,
  });

  return res.status(200).json({
    success: true,
    mode: importRow.mode,
    exportedToMainBooks: isExportToBooks,
    ...postStats,
  });
}
