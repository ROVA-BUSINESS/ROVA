import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckCircle, Check, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { supabase, type Account, type Category, type InventoryItem, type Invoice } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  fetchCachedAccounts,
  fetchCachedCategories,
  fetchCachedActiveInventory,
  makeCacheScope,
  invalidateOnTransactionMutation,
} from '../lib/queryClient';
import { extractAmountFromText } from '../lib/format';
import { enqueueOfflineTransaction, isNetworkError } from '../lib/offlineQueue';
import { autoClassify } from '../lib/categorise';
import { classifyTransaction } from '../lib/deepseekClient';
import {
  isSalesCategory,
  buildSalesDescription,
  calcSalesSelectionsTotal,
  recordInventorySalesForTransaction,
} from '../lib/salesInventoryHelper';
import {
  isCustomerPaymentCategory,
  isBillPaymentCategory,
  fetchOpenInvoicesForLinking,
  fetchOpenBillsForLinking,
  deductTransactionFromInvoice,
  deductTransactionFromBill,
  type OpenBillSummary,
} from '../lib/paymentSettlementLinkHelper';
import {
  getAccountingLockDate,
  isDateLocked,
  getLockErrorMessage,
  registerFixedAssetFromTransaction,
  type AssetPurchaseDraft,
  type TransactionClassificationType,
} from '../lib/smeAccountingService';
import SalesItemsPicker, { type SaleItemSelection } from './SalesItemsPicker';
import TransactionCategoryPicker from './TransactionCategoryPicker';
import TransactionClassificationPanel from './TransactionClassificationPanel';
import ContextualSubfeatureTip from './onboarding/ContextualSubfeatureTip';
import { evaluateAndDispatchBudgetAlerts } from '../lib/budgetService';
import Modal from './ui/Modal';
import Button from './ui/Button';
import Input from './ui/Input';

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function QuickAddModal({ open, onClose }: Props) {
  const { user, profile, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;
  const capThreshold = Number(profile?.capitalisation_threshold) || 100000;
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [saleItems, setSaleItems] = useState<SaleItemSelection[]>([]);
  const [classification, setClassification] = useState<TransactionClassificationType>('ordinary');
  const [assetDraft, setAssetDraft] = useState<AssetPurchaseDraft>({
    asset_name: '',
    asset_class: 'Computer & IT Infrastructure',
    useful_life_months: 36,
    salvage_value: 0,
    depreciation_method: 'straight_line',
    annual_rate_pct: 33.33,
  });
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'transfer' | 'cash'>('cash');
  const [openInvoices, setOpenInvoices] = useState<Invoice[]>([]);
  const [linkedInvoiceId, setLinkedInvoiceId] = useState('');
  const [openBills, setOpenBills] = useState<OpenBillSummary[]>([]);
  const [linkedBillId, setLinkedBillId] = useState('');
  const [isLoan, setIsLoan] = useState(false);
  const [loanDirection, setLoanDirection] = useState<'received' | 'given'>('received');
  const [loanReminderDate, setLoanReminderDate] = useState('');
  const [loanCounterparty, setLoanCounterparty] = useState('');

  const manualCategorySelectedRef = useRef(false);
  const aiDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aiRequestSeqRef = useRef(0);

  const [form, setForm] = useState({
    description: '',
    amount: '',
    type: 'expense' as 'income' | 'expense',
    date: new Date().toISOString().split('T')[0],
    category_id: '',
    account_id: '',
  });

  useEffect(() => {
    return () => {
      if (aiDebounceRef.current) clearTimeout(aiDebounceRef.current);
    };
  }, []);

  useEffect(() => {
    if (open && effectiveUserId) {
      const scope = makeCacheScope(effectiveUserId, user?.id, isStaff);
      Promise.all([
        fetchCachedAccounts(scope),
        fetchCachedCategories(scope),
        fetchCachedActiveInventory(scope),
        fetchOpenInvoicesForLinking(effectiveUserId),
        fetchOpenBillsForLinking(effectiveUserId),
      ]).then(([accs, cats, invs, invList, billList]) => {
        setAccounts(accs);
        setCategories(cats);
        setInventoryItems(invs);
        setOpenInvoices(invList);
        setOpenBills(billList);
      });
    }
    if (!open) {
      manualCategorySelectedRef.current = false;
      aiRequestSeqRef.current += 1;
      if (aiDebounceRef.current) {
        clearTimeout(aiDebounceRef.current);
        aiDebounceRef.current = null;
      }
      setForm({ description: '', amount: '', type: 'expense', date: new Date().toISOString().split('T')[0], category_id: '', account_id: '' });
      setSaleItems([]);
      setClassification('ordinary');
      setLinkedInvoiceId('');
      setLinkedBillId('');
      setAssetDraft({
        asset_name: '',
        asset_class: 'Computer & IT Infrastructure',
        useful_life_months: 36,
        salvage_value: 0,
        depreciation_method: 'straight_line',
        annual_rate_pct: 33.33,
      });
      setPaymentMethod('cash');
      setIsLoan(false);
      setLoanDirection('received');
      setLoanReminderDate('');
      setLoanCounterparty('');
      setError('');
      setSuccess(false);
    }
  }, [open, effectiveUserId]);

  function findMatchingCategory(targetName: string, preferredType: 'income' | 'expense'): Category | undefined {
    const needle = targetName.trim().toLowerCase();
    if (!needle) return undefined;
    const sameType = categories.filter(c => c.type === preferredType);
    return (
      sameType.find(c => c.name.toLowerCase() === needle) ||
      sameType.find(c => c.name.toLowerCase().includes(needle) || needle.includes(c.name.toLowerCase())) ||
      categories.find(c => c.name.toLowerCase() === needle) ||
      categories.find(c => c.name.toLowerCase().includes(needle) || needle.includes(c.name.toLowerCase()))
    );
  }

  function handleDescriptionChange(desc: string) {
    const extractedAmount = extractAmountFromText(desc);
    const trimmed = desc.trim();

    if (aiDebounceRef.current) {
      clearTimeout(aiDebounceRef.current);
      aiDebounceRef.current = null;
    }

    let instantType: 'income' | 'expense' | null = null;
    let instantCatId = '';

    if (!manualCategorySelectedRef.current && trimmed.length >= 3 && categories.length > 0) {
      const localMatch = autoClassify(trimmed);
      if (localMatch.categoryName) {
        const matched = findMatchingCategory(localMatch.categoryName, localMatch.type);
        if (matched) {
          instantType = matched.type === 'income' ? 'income' : 'expense';
          instantCatId = matched.id;
        }
      }
    }

    setForm(prev => {
      const updated = { ...prev, description: desc };
      if (extractedAmount && (!prev.amount || prev.amount === '0' || prev.amount === '')) {
        updated.amount = String(extractedAmount);
      }
      if (instantCatId && !manualCategorySelectedRef.current) {
        updated.type = instantType ?? prev.type;
        updated.category_id = instantCatId;
      }
      return updated;
    });

    if (!manualCategorySelectedRef.current && trimmed.length >= 5 && effectiveUserId && categories.length > 0) {
      const reqSeq = ++aiRequestSeqRef.current;
      aiDebounceRef.current = setTimeout(async () => {
        try {
          const result = await classifyTransaction(
            { description: trimmed, type: instantType ?? form.type },
            effectiveUserId,
            'preview'
          );
          if (reqSeq !== aiRequestSeqRef.current || manualCategorySelectedRef.current) return;
          if (result && result.category && (result.confidence ?? 0) >= 0.65) {
            const targetType: 'income' | 'expense' = result.type === 'income' ? 'income' : 'expense';
            const matched = findMatchingCategory(result.category, targetType);
            if (matched) {
              setForm(prev => (
                manualCategorySelectedRef.current
                  ? prev
                  : { ...prev, type: matched.type === 'income' ? 'income' : 'expense', category_id: matched.id }
              ));
            }
          }
        } catch {
          // Silent fallback — never interrupt typing or show error banners
        }
      }, 700);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const currentUserId = effectiveUserId || user?.id;
    if (!currentUserId) {
      setError('User session not found. Please log in again.');
      return;
    }

    const amt = Number(form.amount);
    if (!form.amount || isNaN(amt) || amt <= 0) {
      setError('Please enter a valid amount greater than 0.');
      return;
    }

    setSaving(true);
    setError('');

    // Enforce Accounting Period Lock Date
    const lockDate = await getAccountingLockDate(currentUserId);
    const txDate = form.date || new Date().toISOString().split('T')[0];
    if (isDateLocked(txDate, lockDate)) {
      setSaving(false);
      setError(getLockErrorMessage(txDate, lockDate!));
      return;
    }

    const actorText = isStaff ? `Staff (${user?.email || user?.id || 'member'})` : 'Admin';

    // Ensure category_id is a valid UUID (never send virtual fallback IDs like "virt_cat_in_sales" to PostgreSQL UUID column)
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    let resolvedCategoryId: string | null = null;
    if (form.category_id && UUID_RE.test(form.category_id)) {
      resolvedCategoryId = form.category_id;
    } else if (form.category_id) {
      const selectedCat = categories.find(c => c.id === form.category_id);
      if (selectedCat) {
        const realMatch = categories.find(
          c => UUID_RE.test(c.id) && c.name.toLowerCase() === selectedCat.name.toLowerCase()
        );
        if (realMatch) {
          resolvedCategoryId = realMatch.id;
        } else {
          // Try matching an existing DB category by name for the business owner or system categories
          const { data: existingCat } = await supabase
            .from('categories')
            .select('id')
            .or(`user_id.eq.${currentUserId},is_system.eq.true`)
            .ilike('name', selectedCat.name)
            .limit(1)
            .maybeSingle();
          resolvedCategoryId = existingCat?.id || null;
        }
      }
    }

    try {
      const validAccountId = form.account_id && UUID_RE.test(form.account_id) ? form.account_id : null;
      const notesText = [
        `[Method: ${paymentMethod.toUpperCase()}]`,
        isLoan ? `[Loan: ${loanDirection === 'received' ? 'Borrowed' : 'Lent'} | Due: ${loanReminderDate || 'Unspecified'} | Party: ${loanCounterparty || 'N/A'}]` : '',
        `Performed by: ${actorText}`
      ].filter(Boolean).join(' | ');

      const basePayload: Record<string, any> = {
        user_id: currentUserId,
        description: form.description.trim() || (form.type === 'income' ? 'Quick Income' : 'Quick Expense'),
        amount: amt,
        type: form.type,
        date: form.date || new Date().toISOString().split('T')[0],
        category_id: resolvedCategoryId,
        account_id: validAccountId,
        classification_type: classification,
        notes: notesText,
      };

      // If offline right now, save straight to the Offline Queue for automatic sync
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        enqueueOfflineTransaction(currentUserId, user?.id || currentUserId, basePayload);
        setSaving(false);
        setSuccess(true);
        setTimeout(() => {
          onClose();
        }, 700);
        return;
      }

      let txData: any = null;
      let err: any = null;
      try {
        const res = await supabase.from('transactions').insert(basePayload).select('id');
        txData = res.data;
        err = res.error;
      } catch (fetchErr: any) {
        err = fetchErr;
      }

      if (err && isNetworkError(err)) {
        enqueueOfflineTransaction(currentUserId, user?.id || currentUserId, basePayload);
        setSaving(false);
        setSuccess(true);
        setTimeout(() => {
          onClose();
        }, 700);
        return;
      }

      if (err && (err.code === '42703' || err.code === 'PGRST204' || /classification_type/i.test(err.message || ''))) {
        const { classification_type: _omit, ...payloadWithoutClass } = basePayload;
        const retryRes = await supabase.from('transactions').insert(payloadWithoutClass).select('id');
        txData = retryRes.data;
        err = retryRes.error;
      }

      if (err && validAccountId && /deleted_at/i.test(err.message || '')) {
        const accName = accounts.find(a => a.id === validAccountId)?.name;
        const retryRes = await supabase.from('transactions').insert({
          ...basePayload,
          account_id: null,
          notes: accName ? `${notesText} | Account: ${accName}` : notesText,
        }).select('id');
        txData = retryRes.data;
        err = retryRes.error;
      }

      if (err) {
        console.error('Error inserting transaction:', err);
        setSaving(false);
        setError(err.message || 'Failed to save transaction. Please try again.');
        return;
      }

      const insertedRecord = txData?.[0];

      // If classified as Asset Purchase, register in Fixed Asset Register + post Dr PPE / Cr Cash-Bank GL
      if (insertedRecord && form.type === 'expense' && classification === 'asset_purchase') {
        try {
          await registerFixedAssetFromTransaction({
            userId: currentUserId,
            actorId: user?.id || currentUserId,
            transactionId: insertedRecord.id,
            date: txDate,
            cost: amt,
            paymentMethod,
            draft: {
              ...assetDraft,
              asset_name: assetDraft.asset_name.trim() || form.description.trim() || 'Fixed Asset',
            },
          });
        } catch (faErr) {
          console.error('Failed to register fixed asset from transaction:', faErr);
        }
      }

      // Deduct inventory stock if items were linked to this Sales transaction
      if (insertedRecord && saleItems.length > 0 && isSalesCategory(form.category_id, categories, form.type)) {
        try {
          await recordInventorySalesForTransaction({
            userId: currentUserId,
            transactionId: insertedRecord.id,
            date: form.date || new Date().toISOString().split('T')[0],
            selections: saleItems,
            items: inventoryItems,
          });
        } catch (invErr) {
          console.error('Failed to record inventory sale:', invErr);
        }
      }

      // Deduct from selected Invoice if classified as Customer Payment (#6)
      if (insertedRecord && linkedInvoiceId && form.type === 'income' && isCustomerPaymentCategory(form.category_id, categories, form.type)) {
        try {
          await deductTransactionFromInvoice({
            userId: currentUserId,
            invoiceId: linkedInvoiceId,
            transactionId: insertedRecord.id,
            amount: amt,
            date: txDate,
            paymentMethod: paymentMethod === 'cash' ? 'Cash' : 'Bank Transfer',
          });
        } catch (invLinkErr) {
          console.error('Failed to deduct transaction from invoice:', invLinkErr);
        }
      }

      // Deduct from selected Bill if classified as Supplier / Bill Payment (#6)
      if (insertedRecord && linkedBillId && form.type === 'expense' && isBillPaymentCategory(form.category_id, categories, form.type)) {
        try {
          await deductTransactionFromBill({
            userId: currentUserId,
            billId: linkedBillId,
            transactionId: insertedRecord.id,
            amount: amt,
            date: txDate,
            paymentMethod: paymentMethod === 'cash' ? 'Cash' : 'Bank Transfer',
          });
        } catch (billLinkErr) {
          console.error('Failed to deduct transaction from bill:', billLinkErr);
        }
      }

      // Record in activity_logs
      if (currentUserId && insertedRecord) {
        try {
          await supabase.from('activity_logs').insert({
            owner_id: currentUserId,
            user_id: user?.id || currentUserId,
            action: 'created',
            entity_type: 'transaction',
            entity_id: insertedRecord.id,
            entity_label: `${form.description.trim() || 'Transaction'} — Price: ₦${amt.toLocaleString()}`,
            metadata: {
              amount: amt,
              type: form.type,
              category_id: form.category_id,
              source: 'quick_add',
            },
          });
        } catch (actErr) {
          console.warn('Activity log error:', actErr);
        }
      }

      // Evaluate budget thresholds in the background (75%, 90%, 100%, Exceeded)
      if (currentUserId && form.type === 'expense') {
        void evaluateAndDispatchBudgetAlerts(currentUserId);
      }

      invalidateOnTransactionMutation(currentUserId, {
        linkedInventory: saleItems.length > 0,
        linkedInvoice: Boolean(linkedInvoiceId),
      });
      setSaving(false);
      setSuccess(true);
      setTimeout(() => { onClose(); }, 900);
    } catch (unexpectedErr: any) {
      console.error('Unexpected error saving transaction:', unexpectedErr);
      setSaving(false);
      setError(unexpectedErr.message || 'An unexpected error occurred.');
    }
  }

  if (success) {
    return (
      <Modal open={open} onClose={onClose} title="Add Transaction" size="sm">
        <div style={{ textAlign: 'center', padding: '24px 0' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
            <CheckCircle size={40} color="var(--success)" />
          </div>
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>Transaction saved!</div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Your transaction has been recorded.</div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title="Quick Add Transaction" size="md">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <Input
            label="Description"
            placeholder="e.g. Salary payment, MTN data, Office rent..."
            value={form.description}
            onChange={e => handleDescriptionChange(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {(['income', 'expense'] as const).map(t => (
                        <button
              key={t}
              type="button"
              onClick={() => { manualCategorySelectedRef.current = false; setForm(p => ({ ...p, type: t, category_id: '' })); setClassification('ordinary'); setLinkedInvoiceId(''); setLinkedBillId(''); }}
              style={{
                flex: 1, padding: '9px', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 600,
                border: '1px solid', cursor: 'pointer',
                background: form.type === t ? (t === 'income' ? 'var(--success-dim)' : 'var(--error-dim)') : 'var(--bg-elevated)',
                color: form.type === t ? (t === 'income' ? 'var(--success)' : 'var(--error)') : 'var(--text-muted)',
                borderColor: form.type === t ? (t === 'income' ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)') : 'var(--bg-border)',
                transition: 'all 0.15s',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                {t === 'income' ? <ArrowDownLeft size={14} /> : <ArrowUpRight size={14} />}
                <span>{t === 'income' ? 'In' : 'Out'}</span>
              </span>
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Input
            label="Amount (₦)"
            type="number"
            placeholder="0.00"
            min="0"
            step="0.01"
            value={form.amount}
            onChange={e => setForm(p => ({ ...p, amount: e.target.value }))}
            required
          />
          <Input
            label="Date"
            type="date"
            value={form.date}
            onChange={e => setForm(p => ({ ...p, date: e.target.value }))}
            required
          />
        </div>

        {/* Payment Method */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Payment Method</label>
          <div style={{ display: 'flex', gap: 8 }}>
            {(['transfer', 'cash'] as const).map(m => (
              <button
                key={m}
                type="button"
                onClick={() => setPaymentMethod(m)}
                style={{
                  flex: 1, padding: '8px', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 600,
                  border: '1px solid', cursor: 'pointer',
                  background: paymentMethod === m ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                  color: paymentMethod === m ? 'var(--accent-light)' : 'var(--text-muted)',
                  borderColor: paymentMethod === m ? 'var(--accent-border)' : 'var(--bg-border)',
                  transition: 'all 0.15s', textTransform: 'capitalize',
                }}
              >
                {m === 'transfer' ? 'Bank Transfer' : 'Cash'}
              </button>
            ))}
          </div>
        </div>

        {/* Category & Accounting Classification (well-spaced organized picker) */}
        <TransactionCategoryPicker
          label="Category"
          txType={form.type}
          categories={categories}
          selectedCategoryId={form.category_id}
          classification={classification}
          showSpecialClassifications
          onSelectCategory={(val) => {
            manualCategorySelectedRef.current = Boolean(val);
            setClassification('ordinary');
            setForm(p => ({ ...p, category_id: val }));
            if (!isSalesCategory(val, categories, form.type)) {
              setSaleItems([]);
            }
            if (!isCustomerPaymentCategory(val, categories, form.type)) {
              setLinkedInvoiceId('');
            }
            if (!isBillPaymentCategory(val, categories, form.type)) {
              setLinkedBillId('');
            }
          }}
          onSelectClassification={(next) => {
            manualCategorySelectedRef.current = next !== 'ordinary';
            const findCat = (keywords: string[]) =>
              categories.find((c) => keywords.some((k) => c.name.toLowerCase().includes(k)));
            setClassification(next);
            setSaleItems([]);
            if (next === 'asset_purchase') {
              const cat = findCat(['equipment', 'asset purchase', 'property', 'ppe', 'fixed asset']);
              if (cat) setForm((p) => ({ ...p, category_id: cat.id }));
              if (!assetDraft.asset_name && form.description.trim()) {
                setAssetDraft((d) => ({ ...d, asset_name: form.description.trim() }));
              }
            } else if (next === 'owner_drawings') {
              const cat = findCat(['owner drawing', 'drawings', 'dividend']);
              if (cat) setForm((p) => ({ ...p, category_id: cat.id }));
            } else if (next === 'capital_contribution') {
              const cat = findCat(['owner capital', 'capital injection', 'share capital']);
              if (cat) setForm((p) => ({ ...p, category_id: cat.id }));
            } else if (next === 'loan') {
              const cat = findCat(['loan received', 'loan repayment', 'loan']);
              if (cat) setForm((p) => ({ ...p, category_id: cat.id }));
            } else if (next === 'transfer') {
              const cat = findCat(['transfer']);
              if (cat) setForm((p) => ({ ...p, category_id: cat.id }));
            }
          }}
        />

        {/* #6 — Deduct Customer Payment from an Open Invoice */}
        {isCustomerPaymentCategory(form.category_id, categories, form.type) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 12px', borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', border: '1px solid var(--accent-border)' }}>
            <label style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
              Deduct Payment from Invoice
            </label>
            {openInvoices.length === 0 ? (
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                No unpaid or partially paid invoices found.
              </span>
            ) : (
              <select
                value={linkedInvoiceId}
                onChange={e => setLinkedInvoiceId(e.target.value)}
                style={{
                  width: '100%', boxSizing: 'border-box' as const, height: 40,
                  padding: '9px 12px', background: 'var(--bg-card)',
                  border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)',
                  color: linkedInvoiceId ? 'var(--text-primary)' : 'var(--text-muted)', outline: 'none', fontSize: 13,
                }}
              >
                <option value="">Select invoice to deduct from (optional)...</option>
                {openInvoices.map(inv => {
                  const balance = Math.max(0, Number(inv.total) - Number(inv.amount_paid || 0));
                  return (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoice_number} — {inv.client_name} (Balance: ₦{balance.toLocaleString()})
                    </option>
                  );
                })}
              </select>
            )}
          </div>
        )}

        {/* #6 — Deduct Supplier / Bill Payment from an Open Bill */}
        {isBillPaymentCategory(form.category_id, categories, form.type) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 12px', borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', border: '1px solid var(--accent-border)' }}>
            <label style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
              Deduct Payment from Vendor Bill
            </label>
            {openBills.length === 0 ? (
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                No unpaid or partially paid vendor bills found.
              </span>
            ) : (
              <select
                value={linkedBillId}
                onChange={e => setLinkedBillId(e.target.value)}
                style={{
                  width: '100%', boxSizing: 'border-box' as const, height: 40,
                  padding: '9px 12px', background: 'var(--bg-card)',
                  border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)',
                  color: linkedBillId ? 'var(--text-primary)' : 'var(--text-muted)', outline: 'none', fontSize: 13,
                }}
              >
                <option value="">Select bill to deduct from (optional)...</option>
                {openBills.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.bill_number} — {b.vendor} (Balance: ₦{b.outstanding.toLocaleString()})
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {/* Inline Asset Purchase form, Equity notice, or Capitalisation Threshold suggestion (only appears when applicable) */}
        <TransactionClassificationPanel
          hideSelector
          txType={form.type}
          classification={classification}
          selectedCategoryName={categories.find(c => c.id === form.category_id)?.name}
          onClassificationChange={(next) => {
            setClassification(next);
            const findCat = (keywords: string[]) =>
              categories.find((c) => keywords.some((k) => c.name.toLowerCase().includes(k)));
            if (next === 'asset_purchase') {
              const cat = findCat(['equipment', 'asset purchase', 'property', 'ppe', 'fixed asset']);
              if (cat) setForm((p) => ({ ...p, category_id: cat.id }));
              if (!assetDraft.asset_name && form.description.trim()) {
                setAssetDraft((d) => ({ ...d, asset_name: form.description.trim() }));
              }
            }
          }}
          description={form.description}
          amount={Number(form.amount) || 0}
          threshold={capThreshold}
          assetDraft={assetDraft}
          onAssetDraftChange={setAssetDraft}
        />

        {/* Multi-Item Inventory Picker when Sales category is selected */}
        {isSalesCategory(form.category_id, categories, form.type) && (
          <>
          <ContextualSubfeatureTip tipKey="sub_sales_inventory" />
          <SalesItemsPicker
            items={inventoryItems}
            selections={saleItems}
            onChange={(next) => {
              setSaleItems(next);
              const total = calcSalesSelectionsTotal(next, inventoryItems);
              const autoDesc = buildSalesDescription(next, inventoryItems);
              setForm(prev => ({
                ...prev,
                amount: total > 0 ? String(total) : prev.amount,
                description: (!prev.description.trim() || prev.description.startsWith('Sale: ')) && autoDesc
                  ? autoDesc
                  : prev.description,
              }));
            }}
          />
          </>
        )}

        {/* Account (full width) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Account</label>
          <select
            value={form.account_id}
            onChange={e => setForm(p => ({ ...p, account_id: e.target.value }))}
            style={{
              width: '100%', boxSizing: 'border-box' as const, height: 40,
              padding: '9px 12px', background: 'var(--bg-elevated)',
              border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)',
              color: form.account_id ? 'var(--text-primary)' : 'var(--text-muted)', outline: 'none',
            }}
          >
            <option value="">Account (optional)</option>
            {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>

        {/* Loan / Debt */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            type="button"
            onClick={() => setIsLoan(p => !p)}
            style={{
              padding: '8px 12px', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 600,
              border: '1px solid', cursor: 'pointer', textAlign: 'left' as const,
              background: isLoan ? 'rgba(245,158,11,0.1)' : 'var(--bg-elevated)',
              color: isLoan ? '#f59e0b' : 'var(--text-muted)',
              borderColor: isLoan ? 'rgba(245,158,11,0.3)' : 'var(--bg-border)',
              transition: 'all 0.15s',
            }}
          >
            {isLoan ? (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Check size={14} color="#f59e0b" />
                <span>Loan / Debt</span>
              </span>
            ) : (
              <span>+ Mark as Loan / Debt</span>
            )}
          </button>
          {isLoan && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '12px', background: 'rgba(245,158,11,0.06)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(245,158,11,0.2)' }}>
              <ContextualSubfeatureTip tipKey="sub_loan_record" />
              <div style={{ display: 'flex', gap: 8 }}>
                {(['received', 'given'] as const).map(d => (
                  <button key={d} type="button" onClick={() => setLoanDirection(d)}
                    style={{
                      flex: 1, padding: '7px', borderRadius: 'var(--radius-md)', fontSize: 12, fontWeight: 600,
                      border: '1px solid', cursor: 'pointer',
                      background: loanDirection === d ? 'rgba(245,158,11,0.2)' : 'var(--bg-elevated)',
                      color: loanDirection === d ? '#f59e0b' : 'var(--text-muted)',
                      borderColor: loanDirection === d ? 'rgba(245,158,11,0.4)' : 'var(--bg-border)',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {d === 'received' ? <ArrowDownLeft size={13} /> : <ArrowUpRight size={13} />}
                      <span>{d === 'received' ? 'Borrowed' : 'Lent'}</span>
                    </span>
                  </button>
                ))}
              </div>
              <input
                type="text"
                placeholder={loanDirection === 'received' ? 'Lender name...' : 'Borrower name...'}
                value={loanCounterparty}
                onChange={e => setLoanCounterparty(e.target.value)}
                style={{
                  width: '100%', boxSizing: 'border-box' as const, height: 40,
                  padding: '9px 12px', background: 'var(--bg-elevated)',
                  border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)',
                  color: 'var(--text-primary)', outline: 'none', fontSize: 13,
                }}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Repayment Reminder Date</label>
                <input
                  type="date"
                  value={loanReminderDate}
                  onChange={e => setLoanReminderDate(e.target.value)}
                  style={{
                    width: '100%', boxSizing: 'border-box' as const, height: 40,
                    padding: '9px 12px', background: 'var(--bg-elevated)',
                    border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)',
                    color: 'var(--text-primary)', outline: 'none', fontSize: 13,
                  }}
                />
              </div>
            </div>
          )}
        </div>
        {error && (
          <div style={{ padding: '10px 12px', background: 'var(--error-dim)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 'var(--radius-md)', color: 'var(--error)', fontSize: 13 }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8, paddingBottom: 12 }}>
          <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={saving} type="submit" style={{ minWidth: 150, fontWeight: 600 }}>
            {saving ? 'Saving...' : 'Save Transaction'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
