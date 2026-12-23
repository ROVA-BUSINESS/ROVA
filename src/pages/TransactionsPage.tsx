import { useEffect, useRef, useState, useMemo, type FormEvent } from 'react';
import { Plus, Search, ArrowUpRight, ArrowDownRight, ArrowDownLeft, Trash2, Check, Brain, Download, Edit2, Receipt, Clock, Tag, Repeat } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase, type Transaction, type Account, type Category, type InventoryItem, type Invoice } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, formatDate, formatTime, cleanDescription } from '../lib/format';
import { autoClassify } from '../lib/categorise';
import {
  enqueueOfflineTransaction,
  getOfflineQueue,
  removeOfflineQueueItem,
  subscribeOfflineQueue,
  isNetworkError,
  OFFLINE_SYNC_DONE_EVENT,
  type OfflineTransactionItem,
} from '../lib/offlineQueue';
import { classifyTransaction } from '../lib/deepseekClient';
import { downloadCSV } from '../lib/export';
import {
  CACHE_TTL,
  fetchCachedAccounts,
  fetchCachedCategories,
  fetchCachedActiveInventory,
  invalidateOnTransactionMutation,
  makeCacheScope,
  queryClient,
  queryKeys,
} from '../lib/queryClient';
import {
  isSensitiveTransactionForStaff,
  isTransactionCreatedByStaff,
  canStaffDeleteTransaction,
  notifyAdminOfDeletedTransaction,
  DEFAULT_STAFF_VISIBILITY_LIMIT,
} from '../lib/staffVisibility';
import { isTransactionRestrictedByRbac } from '../lib/rbac';
import {
  isSalesCategory,
  buildSalesDescription,
  calcSalesSelectionsTotal,
  recordInventorySalesForTransaction,
} from '../lib/salesInventoryHelper';
import { getPremiumCategoryColor, sortCategoriesByImportance } from '../lib/categoryOrdering';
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
  registerFixedAssetFromTransaction,
  type AssetPurchaseDraft,
  type TransactionClassificationType,
} from '../lib/smeAccountingService';
import SalesItemsPicker, { type SaleItemSelection } from '../components/SalesItemsPicker';
import TransactionCategoryPicker from '../components/TransactionCategoryPicker';
import TransactionClassificationPanel from '../components/TransactionClassificationPanel';
import RecurringTransactionsPanel from '../components/RecurringTransactionsPanel';
import {
  type TransactionReminderConfig,
  DEFAULT_REMINDER_CONFIG,
  getReminderConfig,
  formatTimeDisplay,
} from '../lib/transactionReminder';
import TransactionReminderModal from '../components/TransactionReminderModal';
import { useMobile } from '../hooks/useMobile';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';

type FilterType = 'all' | 'income' | 'expense';



// ── Section 5: Learning from User Corrections ─────────────────────────────────
async function learnUserCategoryPreference(description: string, categoryName: string, userId: string) {
  if (!description || !categoryName || !userId) return;
  const cleanDesc = description
    .replace(/^(?:i\s+)?(?:just\s+)?(?:bought|purchased|paid(?:\s+for)?|spent(?:\s+on)?|sold|received)\s+/i, '')
    .replace(/[\d,]+(?:\.\d+)?/g, '')
    .trim();
  if (cleanDesc.length < 3) return;

  try {
    await supabase.from('rova_memories').insert({
      user_id: userId,
      memory_type: 'preference',
      content: `User classifies transactions for "${cleanDesc}" under "${categoryName}"`,
      importance: 7,
      source_summary: 'Manual user category correction in Transactions table',
    });
  } catch (err) {
    console.warn('Could not save category learning preference:', err);
  }
}

export default function TransactionsPage() {
  const isMobile = useMobile(768);
  const navigate = useNavigate();
  const { user, isStaff, profile, isAdmin, staffData, permissions, privacyConfig, can } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [saleItems, setSaleItems] = useState<SaleItemSelection[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [showModal, setShowModal] = useState(false);
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [reminderConfig, setReminderConfig] = useState<TransactionReminderConfig>(() =>
    effectiveUserId ? getReminderConfig(effectiveUserId) : DEFAULT_REMINDER_CONFIG
  );
  const [dismissUncatBanner, setDismissUncatBanner] = useState(false);
  const [txPageTab, setTxPageTab] = useState<'ledger' | 'recurring'>('ledger');
  const [pendingOfflineTxs, setPendingOfflineTxs] = useState<OfflineTransactionItem[]>(() =>
    getOfflineQueue(effectiveUserId)
  );

  useEffect(() => {
    setPendingOfflineTxs(getOfflineQueue(effectiveUserId));
    const unsub = subscribeOfflineQueue(() => {
      setPendingOfflineTxs(getOfflineQueue(effectiveUserId));
    });
    const onSyncDone = () => {
      setPendingOfflineTxs(getOfflineQueue(effectiveUserId));
      loadData();
    };
    window.addEventListener(OFFLINE_SYNC_DONE_EVENT, onSyncDone);
    return () => {
      unsub();
      window.removeEventListener(OFFLINE_SYNC_DONE_EVENT, onSyncDone);
    };
  }, [effectiveUserId]);

  useEffect(() => {
    if (effectiveUserId) {
      setReminderConfig(getReminderConfig(effectiveUserId));
    }
    const handleReminderUpdated = (e: any) => {
      if (e.detail) setReminderConfig(e.detail);
    };
    window.addEventListener('rova-reminder-settings-updated', handleReminderUpdated);
    return () => window.removeEventListener('rova-reminder-settings-updated', handleReminderUpdated);
  }, [effectiveUserId]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingField, setEditingField] = useState<'description' | 'category' | 'amount' | null>(null);
  const [editValue, setEditValue] = useState('');
  const [expandedDescId, setExpandedDescId] = useState<string | null>(null);
  const [expandedCatId, setExpandedCatId] = useState<string | null>(null);
  const [editTxModal, setEditTxModal] = useState<Transaction | null>(null);
  const [editTxCategoryId, setEditTxCategoryId] = useState<string>('');
  const [editTxDesc, setEditTxDesc] = useState<string>('');
  const [editTxAmount, setEditTxAmount] = useState<string>('');
  const [editTxDate, setEditTxDate] = useState<string>('');
  const [editTxAccountId, setEditTxAccountId] = useState<string>('');
  const [editTxInvoiceId, setEditTxInvoiceId] = useState<string>('');
  const [editTxBillId, setEditTxBillId] = useState<string>('');
  const [editTxSaving, setEditTxSaving] = useState(false);
  const [catSearch, setCatSearch] = useState('');
  const [openInvoices, setOpenInvoices] = useState<Invoice[]>([]);
  const [openBills, setOpenBills] = useState<OpenBillSummary[]>([]);
  const [settlementPrompt, setSettlementPrompt] = useState<{
    tx: Transaction;
    kind: 'invoice' | 'bill';
    selectedId: string;
    applying: boolean;
  } | null>(null);

  function openEditModal(tx: Transaction) {
    setEditTxModal(tx);
    setEditTxCategoryId(tx.category_id || '');
    setEditTxDesc(tx.description || '');
    setEditTxAmount(String(tx.amount || ''));
    setEditTxDate(tx.date || new Date().toISOString().split('T')[0]);
    setEditTxAccountId(tx.account_id || '');
    setEditTxInvoiceId('');
    setEditTxBillId('');
    setCatSearch('');
  }

  async function handleSaveEditTx() {
    if (!editTxModal) return;
    setEditTxSaving(true);
    try {
      const updates: any = {
        category_id: editTxCategoryId || null,
        description: editTxDesc.trim() || editTxModal.description,
        date: editTxDate || editTxModal.date,
        account_id: editTxAccountId || null,
      };
      const oldAmount = editTxModal.amount;
      let amountChanged = false;
      if (editTxAmount && !isNaN(Number(editTxAmount)) && Number(editTxAmount) > 0) {
        updates.amount = Number(editTxAmount);
        if (updates.amount !== oldAmount) {
          amountChanged = true;
        }
      }
      const { error } = await supabase.from('transactions').update(updates).eq('id', editTxModal.id);
      if (!error) {
        const category = categories.find(c => c.id === editTxCategoryId) || undefined;
        if (category && effectiveUserId) {
          learnUserCategoryPreference(updates.description, category.name, effectiveUserId);
        }
        const account = accounts.find(a => a.id === editTxAccountId) || undefined;
        setTransactions(prev => prev.map(t => t.id === editTxModal.id ? {
          ...t,
          ...updates,
          category,
          account: account || t.account,
        } : t));

        // Activity log recording
        if (effectiveUserId) {
          const actionLabel = amountChanged
            ? `${updates.description} — Price updated from ₦${oldAmount?.toLocaleString()} to ₦${updates.amount?.toLocaleString()}`
            : `${updates.description} (₦${(updates.amount || oldAmount)?.toLocaleString()})`;
          try {
            await supabase.from('activity_logs').insert({
              owner_id: effectiveUserId,
              user_id: user?.id || effectiveUserId,
              action: 'updated',
              entity_type: 'transaction',
              entity_id: editTxModal.id,
              entity_label: actionLabel,
              metadata: {
                old_amount: oldAmount,
                new_amount: updates.amount || oldAmount,
                amount_changed: amountChanged,
                description: updates.description,
                date: updates.date,
              },
            });
          } catch (logErr) {
            console.warn('Failed to insert activity log:', logErr);
          }
        }

        // #6 — Deduct from selected Invoice or Bill if classified in Edit Modal
        const effectiveAmt = updates.amount || oldAmount;
        if (effectiveUserId && editTxModal.type === 'income' && editTxInvoiceId && isCustomerPaymentCategory(editTxCategoryId, categories, 'income')) {
          try {
            await deductTransactionFromInvoice({
              userId: effectiveUserId,
              invoiceId: editTxInvoiceId,
              transactionId: editTxModal.id,
              amount: effectiveAmt,
              date: updates.date,
            });
            setOpenInvoices(await fetchOpenInvoicesForLinking(effectiveUserId));
          } catch (invLinkErr) {
            console.error('Failed to deduct transaction from invoice:', invLinkErr);
          }
        }
        if (effectiveUserId && editTxModal.type === 'expense' && editTxBillId && isBillPaymentCategory(editTxCategoryId, categories, 'expense')) {
          try {
            await deductTransactionFromBill({
              userId: effectiveUserId,
              billId: editTxBillId,
              transactionId: editTxModal.id,
              amount: effectiveAmt,
              date: updates.date,
            });
            setOpenBills(await fetchOpenBillsForLinking(effectiveUserId));
          } catch (billLinkErr) {
            console.error('Failed to deduct transaction from bill:', billLinkErr);
          }
        }

        // Also sync inventory if transaction is linked to inventory_transactions (preserve unit_cost = total / qty)
        if (amountChanged && updates.amount) {
          try {
            const { data: linkedInv } = await supabase
              .from('inventory_transactions')
              .select('id, quantity')
              .eq('transaction_id', editTxModal.id);
            if (linkedInv && linkedInv.length === 1) {
              const qty = Number(linkedInv[0].quantity) || 1;
              await supabase
                .from('inventory_transactions')
                .update({
                  total_cost: updates.amount,
                  unit_cost: Math.round((updates.amount / qty) * 100) / 100,
                })
                .eq('id', linkedInv[0].id);
            }
          } catch (invErr) {
            console.warn('Inventory sync error:', invErr);
          }
        }

        invalidateOnTransactionMutation(effectiveUserId, { linkedInventory: true });
        setEditTxModal(null);
      } else {
        alert('Failed to update transaction: ' + error.message);
      }
    } finally {
      setEditTxSaving(false);
    }
  }

  const [form, setForm] = useState({
    description: '', amount: '', type: 'expense' as 'income' | 'expense',
    date: new Date().toISOString().split('T')[0], category_id: '', account_id: '', notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'transfer' | 'cash'>('cash');
  const [isLoan, setIsLoan] = useState(false);
  const [loanDirection, setLoanDirection] = useState<'received' | 'given'>('received');
  const [loanReminderDate, setLoanReminderDate] = useState('');
  const [loanCounterparty, setLoanCounterparty] = useState('');
  const [duplicateReason, setDuplicateReason] = useState<'separate' | 'different_account' | null>(null);
  const [deleteTargetTx, setDeleteTargetTx] = useState<Transaction | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deletingTx, setDeletingTx] = useState(false);
  const [classification, setClassification] = useState<TransactionClassificationType>('ordinary');
  const [assetDraft, setAssetDraft] = useState<AssetPurchaseDraft>({
    asset_name: '',
    asset_class: 'Computer & IT Infrastructure',
    useful_life_months: 36,
    salvage_value: 0,
    depreciation_method: 'straight_line',
    annual_rate_pct: 33.33,
  });
  const [linkedInvoiceId, setLinkedInvoiceId] = useState('');
  const [linkedBillId, setLinkedBillId] = useState('');
  const capThreshold = Number(profile?.capitalisation_threshold) || 100000;

  const similarSyncedTx = useMemo(() => {
    if (paymentMethod !== 'transfer' || !form.amount || isNaN(Number(form.amount)) || Number(form.amount) <= 0) return null;
    const targetAmt = Number(form.amount);
    const targetDate = form.date ? new Date(form.date).getTime() : Date.now();

    return transactions.find(t => {
      const amtMatch = Math.abs(Number(t.amount) - targetAmt) < 1;
      if (!amtMatch) return false;
      const txDate = new Date(t.date).getTime();
      const withinWindow = Math.abs(txDate - targetDate) <= 7 * 24 * 3600 * 1000;
      if (!withinWindow) return false;
      const isSynced = (
        (t.reference && (t.reference.includes('gmail') || t.reference.includes('mono') || t.reference.length > 8)) ||
        (t.notes && (t.notes.toLowerCase().includes('gmail') || t.notes.toLowerCase().includes('sync') || t.notes.toLowerCase().includes('bank')))
      );
      return isSynced;
    });
  }, [paymentMethod, form.amount, form.date, transactions]);

  const [txPageLimit, setTxPageLimit] = useState(200);
  const [hasMoreTxs, setHasMoreTxs] = useState(false);

  const cacheScope = useMemo(
    () => makeCacheScope(effectiveUserId, user?.id, isStaff),
    [effectiveUserId, user?.id, isStaff]
  );

  useEffect(() => {
    if (effectiveUserId) loadData(txPageLimit);
  }, [effectiveUserId, user?.id, isStaff, txPageLimit]);

  async function loadData(limitToFetch = txPageLimit) {
    if (!effectiveUserId) return;
    const staffLimit = privacyConfig.highValueThreshold || profile?.staff_visibility_limit || DEFAULT_STAFF_VISIBILITY_LIMIT;
    const restrictHighValue = Boolean(isStaff && privacyConfig.restrictHighValueTx && !can('finance.view_high_value'));
    const txKey = queryKeys.transactionsList(cacheScope, {
      limit: limitToFetch,
      staffLimit: restrictHighValue ? staffLimit : 'all',
    });
    const cachedTxs = queryClient.getQueryData<{ transactions: Transaction[]; hasMore: boolean }>(txKey);
    if (!cachedTxs) setLoading(true);

    const [txBundle, accs, cats, invs, openInvs, openBillList] = await Promise.all([
      queryClient.fetchQuery({
        queryKey: txKey,
        staleTime: CACHE_TTL.transactions.staleTime,
        gcTime: CACHE_TTL.transactions.gcTime,
        queryFn: async () => {
          const fetchRangeEnd = isStaff ? Math.max(limitToFetch, 2000) : limitToFetch;
          let txQuery = supabase
            .from('transactions')
            .select('id, user_id, description, amount, type, date, created_at, category_id, account_id, notes, reference, is_verified, source, classification_type, category:categories(id, name, color, type), account:accounts(id, name)')
            .eq('user_id', effectiveUserId)
            .order('date', { ascending: false })
            .order('created_at', { ascending: false })
            .range(0, fetchRangeEnd);

          if (restrictHighValue) {
            txQuery = txQuery.lt('amount', staffLimit);
          }

          const { data, error } = await txQuery;
          if (error) throw error;
          const rawTxs = (data || []).filter((tx: any) => !tx.deleted_at);
          if (isStaff) {
            const ownTxs = rawTxs.filter(
              (tx: any) =>
                isTransactionCreatedByStaff(tx, user) &&
                !isTransactionRestrictedByRbac(tx, permissions, privacyConfig) &&
                !(restrictHighValue && isSensitiveTransactionForStaff(tx, staffLimit))
            );
            return {
              transactions: ownTxs.slice(0, limitToFetch) as unknown as Transaction[],
              hasMore: ownTxs.length > limitToFetch,
            };
          }
          const hasMore = rawTxs.length > limitToFetch;
          const pagedTxs = rawTxs.slice(0, limitToFetch);
          return { transactions: pagedTxs as unknown as Transaction[], hasMore };
        },
      }),
      fetchCachedAccounts(cacheScope),
      fetchCachedCategories(cacheScope),
      fetchCachedActiveInventory(cacheScope),
      fetchOpenInvoicesForLinking(effectiveUserId),
      fetchOpenBillsForLinking(effectiveUserId),
    ]);

    setHasMoreTxs(txBundle.hasMore);
    setTransactions(txBundle.transactions);
    setAccounts(accs);
    setCategories(cats);
    setInventoryItems(invs);
    setOpenInvoices(openInvs);
    setOpenBills(openBillList);
    setLoading(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.amount || isNaN(Number(form.amount)) || Number(form.amount) <= 0) {
      setFormError('Please enter a valid amount.');
      return;
    }
    setSaving(true);
    setFormError('');
    const actorText = isStaff
      ? `Staff (${user?.email || user?.id || 'member'})`
      : (profile?.full_name ? `Admin (${profile.full_name})` : 'Admin 1');
    const methodTag = `[Method: ${paymentMethod.toUpperCase()}]`;
    const loanTag = isLoan ? `[Loan: ${loanDirection === 'received' ? 'Borrowed' : 'Lent'} | Due: ${loanReminderDate || 'Unspecified'} | Party: ${loanCounterparty || 'N/A'}]` : '';
    const queryTag = duplicateReason ? `[ROVA Sync Query Verified: ${duplicateReason === 'separate' ? 'Separate transaction' : 'Different account/split'}]` : '';
    const notesWithActor = [form.notes, methodTag, loanTag, queryTag, `Performed by: ${actorText}`].filter(Boolean).join(' | ');

    const currentUserId = effectiveUserId || user?.id;
    if (!currentUserId) {
      setSaving(false);
      setFormError('User session not found. Please refresh and log in again.');
      return;
    }

    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    let resolvedCategoryId: string | null = null;
    if (form.category_id && UUID_RE.test(form.category_id)) {
      resolvedCategoryId = form.category_id;
    } else if (form.category_id) {
      const selectedCat = categories.find(c => c.id === form.category_id);
      if (selectedCat) {
        const realMatch = categories.find(c => UUID_RE.test(c.id) && c.name.toLowerCase() === selectedCat.name.toLowerCase());
        if (realMatch) {
          resolvedCategoryId = realMatch.id;
        } else {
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

    const validAccountId = form.account_id && UUID_RE.test(form.account_id) ? form.account_id : null;
    const basePayload: Record<string, any> = {
      user_id: currentUserId,
      description: form.description.trim() || (form.type === 'income' ? 'Income' : 'Expense'),
      amount: Number(form.amount),
      type: form.type,
      date: form.date || new Date().toISOString().split('T')[0],
      category_id: resolvedCategoryId,
      account_id: validAccountId,
      classification_type: classification,
      notes: notesWithActor,
    };

    // If offline right now, save straight to Offline Queue for automatic sync
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineTransaction(currentUserId, user?.id || currentUserId, basePayload);
      setSaving(false);
      setShowModal(false);
      setSaleItems([]);
      resetForm();
      return;
    }

    let insertedTx: any = null;
    let error: any = null;
    try {
      const res = await supabase
        .from('transactions')
        .insert(basePayload)
        .select()
        .single();
      insertedTx = res.data;
      error = res.error;
    } catch (fetchErr: any) {
      error = fetchErr;
    }

    // Fallback 1: if classification_type column is not yet migrated in DB, retry without it
    if (error && (error.code === '42703' || error.code === 'PGRST204' || /classification_type/i.test(error.message || ''))) {
      const { classification_type: _omit, ...payloadWithoutClass } = basePayload;
      const retryRes = await supabase
        .from('transactions')
        .insert(payloadWithoutClass)
        .select()
        .single();
      insertedTx = retryRes.data;
      error = retryRes.error;
    }

    // Fallback 2: if account balance trigger references unmigrated deleted_at column when account_id is set
    if (error && validAccountId && /deleted_at/i.test(error.message || '')) {
      const accName = accounts.find(a => a.id === validAccountId)?.name;
      const fallbackPayload = {
        ...basePayload,
        account_id: null,
        notes: accName ? `${notesWithActor} | Account: ${accName}` : notesWithActor,
      };
      const retryRes = await supabase
        .from('transactions')
        .insert(fallbackPayload)
        .select()
        .single();
      insertedTx = retryRes.data;
      error = retryRes.error;
    }

    setSaving(false);
    if (error) {
      if (effectiveUserId && isNetworkError(error)) {
        enqueueOfflineTransaction(effectiveUserId, user?.id || effectiveUserId, basePayload);
        setShowModal(false);
        setSaleItems([]);
        resetForm();
        return;
      }
      console.error('Failed to save transaction:', error);
      setFormError(`Failed to save transaction${error.message ? `: ${error.message}` : '.'}`);
      return;
    }

    if (effectiveUserId && insertedTx) {
      if (form.type === 'expense' && classification === 'asset_purchase') {
        try {
          await registerFixedAssetFromTransaction({
            userId: effectiveUserId,
            actorId: user?.id || effectiveUserId,
            transactionId: insertedTx.id,
            date: form.date || new Date().toISOString().split('T')[0],
            cost: Number(form.amount),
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
      if (linkedInvoiceId && form.type === 'income' && isCustomerPaymentCategory(form.category_id, categories, form.type)) {
        try {
          await deductTransactionFromInvoice({
            userId: effectiveUserId,
            invoiceId: linkedInvoiceId,
            transactionId: insertedTx.id,
            amount: Number(form.amount),
            date: form.date || new Date().toISOString().split('T')[0],
            paymentMethod: paymentMethod === 'cash' ? 'Cash' : 'Bank Transfer',
          });
        } catch (invLinkErr) {
          console.error('Failed to deduct transaction from invoice:', invLinkErr);
        }
      }
      if (linkedBillId && form.type === 'expense' && isBillPaymentCategory(form.category_id, categories, form.type)) {
        try {
          await deductTransactionFromBill({
            userId: effectiveUserId,
            billId: linkedBillId,
            transactionId: insertedTx.id,
            amount: Number(form.amount),
            date: form.date || new Date().toISOString().split('T')[0],
            paymentMethod: paymentMethod === 'cash' ? 'Cash' : 'Bank Transfer',
          });
        } catch (billLinkErr) {
          console.error('Failed to deduct transaction from bill:', billLinkErr);
        }
      }
      if (saleItems.length > 0 && isSalesCategory(form.category_id, categories, form.type)) {
        try {
          await recordInventorySalesForTransaction({
            userId: effectiveUserId,
            transactionId: insertedTx.id,
            date: form.date || new Date().toISOString().split('T')[0],
            selections: saleItems,
            items: inventoryItems,
          });
        } catch (invErr) {
          console.error('Failed to record inventory sale:', invErr);
        }
      }
      try {
        await supabase.from('activity_logs').insert({
          owner_id: effectiveUserId,
          user_id: user?.id || effectiveUserId,
          action: 'created',
          entity_type: 'transaction',
          entity_id: insertedTx.id,
          entity_label: `${form.description || 'Transaction'} — Price: ₦${Number(form.amount).toLocaleString()}`,
          metadata: {
            amount: Number(form.amount),
            type: form.type,
            description: form.description,
          },
        });
      } catch (logErr) {
        console.warn('Activity log error:', logErr);
      }
    }
    invalidateOnTransactionMutation(effectiveUserId, {
      linkedInventory: saleItems.length > 0,
      linkedInvoice: Boolean(linkedInvoiceId),
    });
    setShowModal(false);
    setSaleItems([]);
    resetForm();
    loadData();
  }

  async function handleSaveEdit(txId: string, field: 'description' | 'category_id' | 'amount', value: string) {
    if (field === 'description' && !value.trim()) {
      setEditingId(null);
      setEditingField(null);
      return;
    }
    const targetTx = transactions.find(t => t.id === txId);
    let updateValue: any = value || null;

    if (field === 'amount') {
      const num = parseFloat(value.replace(/[^0-9.]/g, ''));
      if (isNaN(num) || num <= 0) {
        setEditingId(null);
        setEditingField(null);
        return;
      }
      updateValue = num;
    }

    const { error } = await supabase.from('transactions').update({ [field]: updateValue }).eq('id', txId);
    if (!error) {
      if (field === 'category_id') {
        const category = categories.find(c => c.id === value) || undefined;
        if (category && targetTx && effectiveUserId) {
          learnUserCategoryPreference(targetTx.description, category.name, effectiveUserId);
        }
        setTransactions(prev => prev.map(t => t.id === txId ? { ...t, category_id: value || null, category } : t));

        // #6 — Prompt user to select Invoice or Bill when classifying inline
        if (targetTx && value && effectiveUserId) {
          if (targetTx.type === 'income' && isCustomerPaymentCategory(value, categories, 'income') && openInvoices.length > 0) {
            setSettlementPrompt({ tx: targetTx, kind: 'invoice', selectedId: '', applying: false });
          } else if (targetTx.type === 'expense' && isBillPaymentCategory(value, categories, 'expense') && openBills.length > 0) {
            setSettlementPrompt({ tx: targetTx, kind: 'bill', selectedId: '', applying: false });
          }
        }
      } else if (field === 'amount') {
        const oldAmount = targetTx?.amount || 0;
        setTransactions(prev => prev.map(t => t.id === txId ? { ...t, amount: updateValue } : t));

        // Log to activity_logs
        if (effectiveUserId) {
          try {
            await supabase.from('activity_logs').insert({
              owner_id: effectiveUserId,
              user_id: user?.id || effectiveUserId,
              action: 'updated',
              entity_type: 'transaction',
              entity_id: txId,
              entity_label: `${targetTx?.description || 'Transaction'} — Price updated to ₦${Number(updateValue).toLocaleString()}`,
              metadata: {
                field: 'amount',
                old_amount: oldAmount,
                new_amount: updateValue,
                description: targetTx?.description,
              },
            });
          } catch (logErr) {
            console.warn('Activity log error:', logErr);
          }
        }

        // Also sync inventory if transaction is linked to inventory_transactions (preserve unit_cost = total / qty)
        try {
          const { data: linkedInv } = await supabase
            .from('inventory_transactions')
            .select('id, quantity')
            .eq('transaction_id', txId);
          if (linkedInv && linkedInv.length === 1) {
            const qty = Number(linkedInv[0].quantity) || 1;
            await supabase
              .from('inventory_transactions')
              .update({
                total_cost: updateValue,
                unit_cost: Math.round((Number(updateValue) / qty) * 100) / 100,
              })
              .eq('id', linkedInv[0].id);
          }
        } catch (invErr) {
          console.warn('Inventory sync error:', invErr);
        }
      } else {
        setTransactions(prev => prev.map(t => t.id === txId ? { ...t, [field]: updateValue } : t));
        if (effectiveUserId && field === 'description') {
          try {
            await supabase.from('activity_logs').insert({
              owner_id: effectiveUserId,
              user_id: user?.id || effectiveUserId,
              action: 'updated',
              entity_type: 'transaction',
              entity_id: txId,
              entity_label: `Updated description: ${updateValue}`,
              metadata: { field: 'description', old_desc: targetTx?.description, new_desc: updateValue },
            });
          } catch (logErr) {
            console.warn('Activity log error:', logErr);
          }
        }
      }
    }
    setEditingId(null);
    setEditingField(null);
  }

  async function handleDelete(id: string) {
    const targetTx = transactions.find(t => t.id === id);
    const canDeleteThis = !isStaff || can('transactions.delete_any') || (can('transactions.delete_own') && !!targetTx && canStaffDeleteTransaction(targetTx, user));
    if (!canDeleteThis) {
      alert('You do not have permission to delete this transaction. Staff can only delete transactions they personally created.');
      return;
    }
    if (!targetTx) return;
    setDeleteReason('');
    setDeleteTargetTx(targetTx);
  }

  async function confirmDeleteTransaction() {
    if (!deleteTargetTx) return;
    const targetTx = deleteTargetTx;
    const id = targetTx.id;
    const reasonText = deleteReason.trim();
    const actionTimestamp = new Date().toISOString();
    setDeletingTx(true);

    try {
      // Always soft-delete first to preserve permanent audit trail
      const { error: softErr } = await supabase
        .from('transactions')
        .update({
          deleted_at: actionTimestamp,
          deleted_by: user?.id || null,
          deletion_reason: reasonText || null,
        } as any)
        .eq('id', id);

      if (softErr) {
        if (isStaff) {
          // Staff must NEVER permanently erase transaction audit history
          alert('Unable to archive this transaction right now. Please contact your administrator so the audit trail can be preserved.');
          return;
        }
        // Admin fallback if deletion_reason column isn't migrated yet
        const { error: retrySoftErr } = await supabase
          .from('transactions')
          .update({ deleted_at: actionTimestamp, deleted_by: user?.id || null } as any)
          .eq('id', id);
        if (retrySoftErr) {
          await supabase.from('transactions').delete().eq('id', id);
        }
      }

      setTransactions(prev => prev.filter(t => t.id !== id));
      invalidateOnTransactionMutation(effectiveUserId, { linkedInventory: true, linkedInvoice: true });

      if (effectiveUserId) {
        const staffName =
          user?.user_metadata?.full_name ||
          user?.user_metadata?.name ||
          user?.email ||
          'Staff member';
        const txRef = targetTx.reference || targetTx.id;

        try {
          await supabase.from('activity_logs').insert({
            owner_id: effectiveUserId,
            user_id: user?.id || effectiveUserId,
            action: 'deleted',
            entity_type: 'transaction',
            entity_id: id,
            entity_label: `${targetTx.description || 'Transaction'} — ₦${targetTx.amount?.toLocaleString()}`,
            metadata: {
              reference: txRef,
              amount: targetTx.amount,
              type: targetTx.type,
              description: targetTx.description,
              transaction_date: targetTx.date,
              action_at: actionTimestamp,
              reason: reasonText || null,
              staff_email: user?.email || null,
              staff_name: staffName,
            },
          });
        } catch (logErr) {
          console.warn('Activity log error:', logErr);
        }

        if (isStaff && user) {
          void notifyAdminOfDeletedTransaction({
            ownerId: effectiveUserId,
            staffUser: user,
            transactionId: id,
            transactionRef: txRef,
            transactionAmount: targetTx.amount,
            transactionDate: targetTx.date,
            description: targetTx.description,
            reason: reasonText || undefined,
          }).catch(() => {});
        }
      }

      setDeleteTargetTx(null);
      setDeleteReason('');
    } finally {
      setDeletingTx(false);
    }
  }

  async function toggleVerify(tx: Transaction) {
    const { error } = await supabase.from('transactions').update({ is_verified: !tx.is_verified }).eq('id', tx.id);
    if (!error) {
      setTransactions(prev => prev.map(t => t.id === tx.id ? { ...t, is_verified: !t.is_verified } : t));
      invalidateOnTransactionMutation(effectiveUserId);
    }
  }

  function handleExportCSV() {
    const rows = filtered.map(tx => [
      formatDate(tx.date), formatTime(tx.created_at), tx.description || '', tx.type,
      (tx.category as any)?.name || '', (tx.account as any)?.name || '',
      tx.type === 'income' ? tx.amount : -tx.amount,
      tx.is_verified ? 'Verified' : 'Pending', tx.notes || '',
    ]);
    downloadCSV(`transactions-${new Date().toISOString().split('T')[0]}.csv`,
      ['Date', 'Time', 'Description', 'Type', 'Category', 'Account', 'Amount (NGN)', 'Status', 'Notes'], rows);
  }

  const manualCategorySelectedRef = useRef(false);
  const aiDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aiRequestSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (aiDebounceRef.current) clearTimeout(aiDebounceRef.current);
    };
  }, []);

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

  function resetForm() {
    manualCategorySelectedRef.current = false;
    aiRequestSeqRef.current += 1;
    if (aiDebounceRef.current) {
      clearTimeout(aiDebounceRef.current);
      aiDebounceRef.current = null;
    }
    setForm({ description: '', amount: '', type: 'expense', date: new Date().toISOString().split('T')[0], category_id: '', account_id: '', notes: '' });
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
    setFormError('');
  }

  function handleDescriptionChange(desc: string) {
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

  const filtered = useMemo(() => {
    return transactions.filter(tx => {
      const matchSearch = !search || tx.description?.toLowerCase().includes(search.toLowerCase()) || (tx.category as any)?.name?.toLowerCase().includes(search.toLowerCase());
      const matchFilter = filter === 'all' || tx.type === filter;
      return matchSearch && matchFilter;
    });
  }, [transactions, search, filter]);

  const incomeTotal = filtered.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenseTotal = filtered.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const uncategorizedCount = useMemo(() => transactions.filter(t => !t.category_id).length, [transactions]);

  return (
    <div className="mobile-p-4" style={{ padding: 24, maxWidth: 1240, margin: '0 auto', animation: 'fadeIn 0.3s ease' }}>
      {/* Tab Switcher: Transactions Ledger | Recurring Transactions */}
      <div style={{ display: 'inline-flex', padding: 3, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-lg)', marginBottom: 18, gap: 3 }}>
        <button
          type="button"
          onClick={() => setTxPageTab('ledger')}
          style={{
            padding: '7px 16px', borderRadius: 'var(--radius-md)', border: 'none', cursor: 'pointer',
            fontSize: 13, fontWeight: 600,
            background: txPageTab === 'ledger' ? 'var(--accent-primary)' : 'transparent',
            color: txPageTab === 'ledger' ? '#ffffff' : 'var(--text-secondary)',
          }}
        >
          Transactions
        </button>
        <button
          type="button"
          onClick={() => setTxPageTab('recurring')}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            padding: '7px 16px', borderRadius: 'var(--radius-md)', border: 'none', cursor: 'pointer',
            fontSize: 13, fontWeight: 600,
            background: txPageTab === 'recurring' ? 'var(--accent-primary)' : 'transparent',
            color: txPageTab === 'recurring' ? '#ffffff' : 'var(--text-secondary)',
          }}
        >
          <Repeat size={14} /> Recurring
        </button>
      </div>

      {txPageTab === 'recurring' ? (
        <RecurringTransactionsPanel onTransactionPosted={() => void loadData()} />
      ) : (
      <>
      <div data-tour="transactions-header" className="mobile-col mobile-gap-4" style={{ marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 22, marginBottom: 4 }}>Transactions</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Track all your in and out transactions</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button
            variant="secondary"
            icon={<Clock size={14} />}
            onClick={() => setShowReminderModal(true)}
            style={{ minWidth: 'fit-content' }}
            title="Configure daily transaction reminder time"
          >
            Reminder: {formatTimeDisplay(reminderConfig.time)} ({reminderConfig.enabled ? 'Active' : 'Off'})
          </Button>
          <Button variant="secondary" icon={<Download size={14} />} onClick={handleExportCSV}>Export CSV</Button>
          <span data-tour="add-transaction-btn">
            <Button variant="primary" icon={<Plus size={14} />} onClick={() => { resetForm(); setShowModal(true); }}>
              Add Transaction
            </Button>
          </span>
        </div>
      </div>

      {uncategorizedCount > 0 && !dismissUncatBanner && (
        <Card style={{
          marginBottom: 20, padding: '12px 16px',
          background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 32, height: 32, borderRadius: 'var(--radius-md)',
              background: 'var(--accent-primary)', color: 'white',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Clock size={16} />
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                {uncategorizedCount} uncategorised transaction{uncategorizedCount > 1 ? 's' : ''} waiting for review
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Daily reminder alerts at {formatTimeDisplay(reminderConfig.time)} to keep your records tax-ready.
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Button variant="secondary" size="sm" onClick={() => setShowReminderModal(true)}>
              Change Time
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setDismissUncatBanner(true)}>
              Dismiss
            </Button>
          </div>
        </Card>
      )}

      <div className="mobile-grid-1 mobile-gap-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 24 }}>
        {[
          { label: 'Total In', value: incomeTotal, color: 'var(--success)' },
          { label: 'Total Out', value: expenseTotal, color: 'var(--error)' },
          { label: 'Net Flow', value: incomeTotal - expenseTotal, color: incomeTotal - expenseTotal >= 0 ? 'var(--success)' : 'var(--error)' },
        ].map(s => (
          <Card key={s.label}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 500 }}>{s.label}</div>
            <div style={{ fontSize: 20, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif', color: s.color }}>
              {formatCurrency(Math.abs(s.value))}
            </div>
          </Card>
        ))}
      </div>

      {pendingOfflineTxs.length > 0 && (
        <Card
          style={{
            marginBottom: 16,
            padding: '12px 16px',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            background: 'rgba(245, 158, 11, 0.06)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#f59e0b' }}>
              Pending Offline Sync ({pendingOfflineTxs.length}) — will upload automatically when connected
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {pendingOfflineTxs.map((item) => {
              const isInc = item.payload.type === 'income';
              return (
                <div
                  key={item.offlineId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: 'var(--bg-card)',
                    border: '1px solid var(--bg-border)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {item.payload.description || 'Offline Transaction'}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {item.payload.date} · Queued offline
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                    <span style={{ fontSize: 13.5, fontWeight: 700, color: isInc ? 'var(--success)' : 'var(--error)' }}>
                      {isInc ? '+' : '-'}{formatCurrency(Number(item.payload.amount || 0))}
                    </span>
                    <button
                      type="button"
                      onClick={() => effectiveUserId && removeOfflineQueueItem(effectiveUserId, item.offlineId)}
                      title="Remove queued transaction"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                        padding: 4,
                        display: 'flex',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <div data-tour="transactions-filters" style={{ padding: '16px 20px', borderBottom: '1px solid var(--bg-border)', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 200, position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search transactions..."
              style={{
                width: '100%', padding: '8px 12px 8px 32px',
                background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                borderRadius: 'var(--radius-md)', color: 'var(--text-primary)', outline: 'none',
              }}
            />
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {(['all', 'income', 'expense'] as FilterType[]).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                style={{
                  padding: '7px 14px', borderRadius: 'var(--radius-md)', fontSize: 12, fontWeight: 500,
                  background: filter === f ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                  color: filter === f ? 'white' : 'var(--text-secondary)',
                  border: '1px solid',
                  borderColor: filter === f ? 'var(--accent-primary)' : 'var(--bg-border)',
                  transition: 'all 0.15s ease', textTransform: 'capitalize',
                }}
              >
                {f === 'all' ? 'All' : f === 'income' ? 'In' : 'Out'}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 20 }}>
            {[1,2,3,4,5].map(i => <div key={i} className="skeleton" style={{ height: 52, marginBottom: 8 }} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px 20px' }}>
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>No transactions found</p>
            <p style={{ color: 'var(--text-disabled)', fontSize: 12, marginTop: 4 }}>
              {transactions.length === 0 ? 'Add your first transaction to get started' : 'Try adjusting your search or filter'}
            </p>
          </div>
        ) : (
          isMobile ? (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {filtered.map((tx, i) => (
              <div
                key={tx.id}
                style={{
                  padding: '14px 16px',
                  borderTop: i > 0 ? '1px solid var(--bg-border)' : 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  transition: 'background 0.15s ease',
                }}
              >
                {/* Row 1: Direction Icon + Description + Amount */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 'var(--radius-sm)',
                        flexShrink: 0,
                        background: tx.type === 'income' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginTop: 1,
                      }}
                    >
                      {tx.type === 'income' ? <ArrowUpRight size={16} color="#10b981" /> : <ArrowDownRight size={16} color="#ef4444" />}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        onClick={() => openEditModal(tx)}
                        style={{
                          fontSize: 14,
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          lineHeight: 1.4,
                          cursor: 'pointer',
                          wordBreak: 'break-word',
                        }}
                      >
                        {cleanDescription(tx.description) || 'No description'}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>
                        {formatDate(tx.date)} {tx.created_at ? `· ${formatTime(tx.created_at)}` : ''}
                      </div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div
                      style={{
                        fontSize: 15,
                        fontWeight: 700,
                        fontFamily: 'Space Grotesk, sans-serif',
                        color: tx.type === 'income' ? 'var(--success)' : 'var(--error)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                    </div>
                    {tx.is_verified && (
                      <div style={{ fontSize: 10.5, color: 'var(--success)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3, marginTop: 3 }}>
                        <Check size={11} /> Verified
                      </div>
                    )}
                  </div>
                </div>

                {/* Row 2: Category Classification Badge (Full Width & Clear!) + Actions */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 2 }}>
                  <button
                    type="button"
                    onClick={() => openEditModal(tx)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '6px 12px',
                      borderRadius: 16,
                      background: (tx.category as any)?.name ? 'var(--bg-elevated)' : 'rgba(245, 158, 11, 0.12)',
                      border: (tx.category as any)?.name ? '1px solid var(--bg-border)' : '1px dashed rgba(245, 158, 11, 0.45)',
                      color: (tx.category as any)?.name ? 'var(--text-primary)' : 'var(--warning)',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                      lineHeight: 1.2,
                      maxWidth: '75%',
                    }}
                    title="Tap to classify or change category"
                  >
                    <Tag size={12} color={(tx.category as any)?.name ? 'var(--accent-primary)' : 'var(--warning)'} style={{ flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {(tx.category as any)?.name || 'Classify Transaction'}
                    </span>
                    <Edit2 size={10} style={{ opacity: 0.6, flexShrink: 0, marginLeft: 2 }} />
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    {tx.type === 'income' && (
                      <button
                        onClick={() => navigate('/app/receipts', { state: { openCreateModal: true, transactionId: tx.id } })}
                        title="Generate Receipt"
                        style={{ padding: 6, borderRadius: 'var(--radius-sm)', color: 'var(--accent-light)', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', cursor: 'pointer' }}
                      >
                        <Receipt size={13} />
                      </button>
                    )}
                    <button
                      onClick={() => openEditModal(tx)}
                      title="Edit Transaction & Classification"
                      style={{ padding: 6, borderRadius: 'var(--radius-sm)', color: 'var(--text-secondary)', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', cursor: 'pointer' }}
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      onClick={() => toggleVerify(tx)}
                      title={tx.is_verified ? 'Mark as unverified' : 'Mark as verified'}
                      style={{ padding: 6, borderRadius: 'var(--radius-sm)', color: tx.is_verified ? 'var(--success)' : 'var(--text-muted)', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', cursor: 'pointer' }}
                    >
                      <Check size={13} />
                    </button>
                    {(!isStaff || canStaffDeleteTransaction(tx, user)) && (
                      <button
                        onClick={() => handleDelete(tx.id)}
                        title="Delete"
                        style={{ padding: 6, borderRadius: 'var(--radius-sm)', color: 'var(--error)', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', cursor: 'pointer' }}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mobile-table-container" style={{ width: '100%', overflowX: 'auto' }}>
            <table className="transaction-table" style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--bg-elevated)' }}>
                {[
                  { label: 'Date', width: '11%' },
                  { label: 'Description', width: '24%' }, 
                  { label: 'Category', hideMobile: true, width: '16%' },
                  { label: 'Account', hideMobile: true, width: '10%' }, 
                  { label: 'Amount', width: '15%' },
                  { label: 'Status', hideMobile: true, width: '10%' },
                  { label: 'Actions', className: 'mobile-actions', align: 'right', width: '14%' }
                ].map((h, idx) => (
                  <th 
                    key={h.label || idx} 
                    className={`${h.hideMobile ? "mobile-hide" : ""} ${h.className || ""}`} 
                    style={{ 
                      padding: '10px 8px', 
                      textAlign: (h as any).align || 'left', 
                      fontSize: 11, 
                      fontWeight: 600, 
                      color: 'var(--text-muted)', 
                      textTransform: 'uppercase', 
                      letterSpacing: '0.5px',
                      whiteSpace: 'nowrap',
                      width: h.width,
                    }}
                  >
                    {h.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((tx, i) => (
                <tr
                  key={tx.id}
                  style={{
                    borderTop: i > 0 ? '1px solid var(--bg-border)' : 'none',
                    transition: 'background 0.1s ease',
                  }}
                  onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)'}
                  onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = 'transparent'}
                >
                  <td className="mobile-tight-td" style={{ padding: '12px 8px', whiteSpace: 'nowrap', overflow: 'hidden' }}>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{formatDate(tx.date)}</div>
                    <div className="mobile-hide" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{formatTime(tx.created_at)}</div>
                  </td>
                  <td className="mobile-tight-td" style={{ padding: '12px 8px', overflow: 'hidden' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{
                        width: 28, height: 28, borderRadius: 'var(--radius-sm)', flexShrink: 0,
                        background: tx.type === 'income' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        {tx.type === 'income' ? <ArrowUpRight size={13} color="#10b981" /> : <ArrowDownRight size={13} color="#ef4444" />}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 0 }}>
                        {editingId === tx.id && editingField === 'description' ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, width: '100%' }}>
                            <input 
                              autoFocus
                              value={editValue} 
                              onChange={e => setEditValue(e.target.value)}
                              onBlur={() => handleSaveEdit(tx.id, 'description', editValue)}
                              onKeyDown={e => { if (e.key === 'Enter') handleSaveEdit(tx.id, 'description', editValue); if (e.key === 'Escape') setEditingId(null); }}
                              style={{ width: '100%', padding: '4px 8px', borderRadius: 4, border: '1px solid var(--accent-primary)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', outline: 'none', fontSize: 13 }}
                            />
                          </div>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%' }}>
                            <div 
                              title={tx.description || ''}
                              onClick={() => setExpandedDescId(expandedDescId === tx.id ? null : tx.id)}
                              style={{ 
                                fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', 
                                overflow: expandedDescId === tx.id ? 'visible' : 'hidden', 
                                textOverflow: expandedDescId === tx.id ? 'clip' : 'ellipsis', 
                                whiteSpace: expandedDescId === tx.id ? 'normal' : 'nowrap', 
                                maxWidth: expandedDescId === tx.id ? 'none' : '160px',
                                cursor: 'pointer',
                                wordBreak: expandedDescId === tx.id ? 'break-word' : 'normal',
                                lineHeight: 1.4
                              }} 
                              className={expandedDescId === tx.id ? "" : "mobile-desc-text"}
                            >
                              {cleanDescription(tx.description) || 'No description'}
                            </div>

                            <button 
                              onClick={() => { setEditingId(tx.id); setEditingField('description'); setEditValue(tx.description || ''); }}
                              style={{ padding: 4, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                              onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
                              onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}
                              title="Edit Description"
                            >
                              <Edit2 size={12} />
                            </button>
                          </div>
                        )}

                        {/* Mobile Visible Category Badge & Tap to Change */}
                        <div className="mobile-only" style={{ marginTop: 4 }}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(tx);
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              padding: '3px 8px',
                              borderRadius: 12,
                              background: (tx.category as any)?.name ? 'var(--bg-elevated)' : 'rgba(245, 158, 11, 0.12)',
                              border: (tx.category as any)?.name ? '1px solid var(--bg-border)' : '1px dashed rgba(245, 158, 11, 0.45)',
                              color: (tx.category as any)?.name ? 'var(--text-secondary)' : 'var(--warning)',
                              fontSize: 11,
                              fontWeight: 500,
                              cursor: 'pointer',
                              lineHeight: 1.2,
                              transition: 'all 0.15s ease',
                              maxWidth: '100%',
                            }}
                            title="Tap to change category"
                          >
                            <Tag size={10} style={{ flexShrink: 0, opacity: 0.7 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 120 }}>
                              {(tx.category as any)?.name || 'Add Category'}
                            </span>
                            <Edit2 size={9} style={{ opacity: 0.6, flexShrink: 0 }} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="mobile-hide" style={{ padding: '12px 8px', overflow: 'hidden' }}>
                    {editingId === tx.id && editingField === 'category' ? (
                      <select
                        autoFocus
                        value={editValue}
                        onChange={e => handleSaveEdit(tx.id, 'category_id', e.target.value)}
                        onBlur={() => setEditingId(null)}
                        style={{ padding: '4px 8px', borderRadius: 4, border: '1px solid var(--accent-primary)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', outline: 'none', fontSize: 12, maxWidth: 120 }}
                      >
                        <option value="">No Category</option>
                        {sortCategoriesByImportance(categories, tx.type === 'income' ? 'income' : 'expense').map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Badge 
                          variant="default"
                          title={(tx.category as any)?.name || ''}
                          onClick={() => setExpandedCatId(expandedCatId === tx.id ? null : tx.id)}
                          style={{
                            cursor: 'pointer',
                            overflow: expandedCatId === tx.id ? 'visible' : 'hidden',
                            textOverflow: expandedCatId === tx.id ? 'clip' : 'ellipsis',
                            whiteSpace: expandedCatId === tx.id ? 'normal' : 'nowrap',
                            maxWidth: expandedCatId === tx.id ? 'none' : 120,
                            wordBreak: expandedCatId === tx.id ? 'break-word' : 'normal',
                            lineHeight: 1.4
                          }}
                        >
                          {(tx.category as any)?.name || '—'}
                        </Badge>
                        {isAdmin && (
                          <button 
                            onClick={() => { setEditingId(tx.id); setEditingField('category'); setEditValue(tx.category_id || ''); }}
                            style={{ padding: 4, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            onMouseEnter={e => e.currentTarget.style.color = 'var(--text-primary)'}
                            onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}
                            title="Edit Category"
                          >
                            <Edit2 size={12} />
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="mobile-hide" style={{ padding: '12px 8px', fontSize: 12, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <div style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{(tx.account as any)?.name || 'General'}</div>
                    <div style={{ fontSize: 10, color: 'var(--accent-light)', marginTop: 2, fontWeight: 500 }}>
                      {tx.notes?.includes('Performed by:')
                        ? tx.notes.split('Performed by:')[1].trim()
                        : (isStaff ? 'Staff' : 'Admin')}
                    </div>
                  </td>
                  <td className="mobile-tight-td" style={{ padding: '12px 8px', fontWeight: 600, fontSize: 13, color: tx.type === 'income' ? 'var(--success)' : 'var(--error)', fontFamily: 'Space Grotesk, sans-serif', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {editingId === tx.id && editingField === 'amount' ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <input
                          autoFocus
                          type="number"
                          step="0.01"
                          value={editValue}
                          onChange={e => setEditValue(e.target.value)}
                          onBlur={() => handleSaveEdit(tx.id, 'amount', editValue)}
                          onKeyDown={e => {
                            if (e.key === 'Enter') handleSaveEdit(tx.id, 'amount', editValue);
                            if (e.key === 'Escape') { setEditingId(null); setEditingField(null); }
                          }}
                          style={{
                            width: 100,
                            padding: '4px 6px',
                            borderRadius: 4,
                            border: '1px solid var(--accent-primary)',
                            background: 'var(--bg-elevated)',
                            color: 'var(--text-primary)',
                            outline: 'none',
                            fontSize: 13,
                          }}
                        />
                      </div>
                    ) : (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span>{tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}</span>
                        {isAdmin && (
                          <button
                            onClick={() => {
                              setEditingId(tx.id);
                              setEditingField('amount');
                              setEditValue(String(tx.amount || ''));
                            }}
                            style={{
                              padding: 3,
                              color: 'var(--text-muted)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              opacity: 0.6,
                            }}
                            onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
                            onMouseLeave={e => (e.currentTarget.style.opacity = '0.6')}
                            title="Edit Price/Amount"
                          >
                            <Edit2 size={11} />
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="mobile-hide" style={{ padding: '12px 8px', overflow: 'hidden' }}>
                    <Badge variant={tx.is_verified ? 'success' : 'default'}>
                      {tx.is_verified ? 'Verified' : 'Pending'}
                    </Badge>
                  </td>
                  <td 
                    className="mobile-tight-td mobile-actions" 
                    style={{ 
                      padding: '12px 8px', 
                      textAlign: 'right',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <div style={{ display: 'flex', gap: 3, justifyContent: 'flex-end', alignItems: 'center' }}>
                      {tx.type === 'income' && (
                        <button
                          onClick={() => navigate('/app/receipts', { state: { openCreateModal: true, transactionId: tx.id } })}
                          title="Generate Receipt"
                          style={{ padding: 6, borderRadius: 'var(--radius-sm)', color: 'var(--accent-light)', transition: 'all 0.15s', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--accent-dim)'; (e.currentTarget as HTMLElement).style.color = 'var(--accent-primary)'; }}
                          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--accent-light)'; }}
                        >
                          <Receipt size={14} />
                        </button>
                      )}
                      <button
                        onClick={() => openEditModal(tx)}
                        title="Edit Transaction & Category"
                        style={{ padding: 6, borderRadius: 'var(--radius-sm)', color: 'var(--text-muted)', transition: 'all 0.15s', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--bg-border)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        onClick={() => toggleVerify(tx)}
                        title={tx.is_verified ? 'Mark as unverified' : 'Mark as verified'}
                        style={{ padding: 6, borderRadius: 'var(--radius-sm)', color: tx.is_verified ? 'var(--success)' : 'var(--text-muted)', transition: 'all 0.15s', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                        onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = 'var(--bg-border)'}
                        onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = 'transparent'}
                      >
                        <Check size={14} />
                      </button>
                      {(!isStaff || canStaffDeleteTransaction(tx, user)) && (
                        <button
                          onClick={() => handleDelete(tx.id)}
                          title="Delete Transaction"
                          style={{ padding: 6, borderRadius: 'var(--radius-sm)', color: 'var(--error)', transition: 'all 0.15s', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--error-dim)'; }}
                          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            </table>
          </div>
        )
        )}
        {hasMoreTxs && !loading && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '14px 16px', borderTop: '1px solid var(--bg-border)' }}>
            <Button variant="secondary" onClick={() => setTxPageLimit(prev => prev + 200)}>
              Load More Transactions
            </Button>
          </div>
        )}
      </Card>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Add Transaction">
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <Input
              label="Description"
              placeholder="e.g. Salary payment, Office rent, MTN data..."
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

          {/* Payment Method Option: Cash or Bank Transfer */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Payment Method</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => setPaymentMethod('transfer')}
                style={{
                  flex: 1, padding: '8px 12px', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 600,
                  border: '1px solid',
                  background: paymentMethod === 'transfer' ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                  color: paymentMethod === 'transfer' ? 'var(--accent-light)' : 'var(--text-muted)',
                  borderColor: paymentMethod === 'transfer' ? 'var(--accent-primary)' : 'var(--bg-border)',
                  cursor: 'pointer', transition: 'all 0.15s',
                }}
              >
                🏦 Bank Transfer
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                style={{
                  flex: 1, padding: '8px 12px', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 600,
                  border: '1px solid',
                  background: paymentMethod === 'cash' ? 'var(--success-dim)' : 'var(--bg-elevated)',
                  color: paymentMethod === 'cash' ? 'var(--success)' : 'var(--text-muted)',
                  borderColor: paymentMethod === 'cash' ? 'var(--success)' : 'var(--bg-border)',
                  cursor: 'pointer', transition: 'all 0.15s',
                }}
              >
                💵 Cash
              </button>
            </div>
          </div>

          {/* ROVA Smart Sync Query Callout when similar transfer exists */}
          {similarSyncedTx && (
            <div style={{
              padding: '12px 14px',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(234, 179, 8, 0.08)',
              border: '1px solid rgba(234, 179, 8, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--warning)', fontWeight: 700, fontSize: 12.5 }}>
                <Brain size={15} /> ROVA Smart Sync Query: Similar Transfer Detected
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                A similar bank/Gmail synced transfer of <strong>{formatCurrency(similarSyncedTx.amount)}</strong> on {similarSyncedTx.date} (<em>{similarSyncedTx.description}</em>) is already recorded.
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                Why is this manual entry being recorded?
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setDuplicateReason('separate')}
                  style={{
                    padding: '5px 10px',
                    borderRadius: 6,
                    background: duplicateReason === 'separate' ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                    color: duplicateReason === 'separate' ? '#fff' : 'var(--text-primary)',
                    border: '1px solid var(--bg-border)',
                    fontSize: 11.5,
                    cursor: 'pointer'
                  }}
                >
                  ✓ Separate transaction
                </button>
                <button
                  type="button"
                  onClick={() => setDuplicateReason('different_account')}
                  style={{
                    padding: '5px 10px',
                    borderRadius: 6,
                    background: duplicateReason === 'different_account' ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                    color: duplicateReason === 'different_account' ? '#fff' : 'var(--text-primary)',
                    border: '1px solid var(--bg-border)',
                    fontSize: 11.5,
                    cursor: 'pointer'
                  }}
                >
                  ✓ Different account / Split
                </button>
              </div>
            </div>
          )}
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
          <TransactionCategoryPicker
            label="Category"
            txType={form.type}
            categories={categories}
            selectedCategoryId={form.category_id}
            classification={classification}
            showSpecialClassifications
            onSelectCategory={(nextCatId) => {
              manualCategorySelectedRef.current = Boolean(nextCatId);
              setClassification('ordinary');
              setForm(p => ({ ...p, category_id: nextCatId }));
              if (!isSalesCategory(nextCatId, categories, form.type)) {
                setSaleItems([]);
              }
              if (!isCustomerPaymentCategory(nextCatId, categories, form.type)) {
                setLinkedInvoiceId('');
              }
              if (!isBillPaymentCategory(nextCatId, categories, form.type)) {
                setLinkedBillId('');
              }
            }}
            onSelectClassification={(next) => {
              manualCategorySelectedRef.current = next !== 'ordinary';
              const findCat = (keywords: string[]) =>
                categories.find((c) => keywords.some((k) => c.name.toLowerCase().includes(k)));
              setClassification(next);
              setSaleItems([]);
              setLinkedInvoiceId('');
              setLinkedBillId('');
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
          {isCustomerPaymentCategory(form.category_id, categories, form.type) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 12px', borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', border: '1px solid var(--accent-border)' }}>
              <label style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                Deduct Payment from Invoice
              </label>
              {openInvoices.length === 0 ? (
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>No unpaid or partially paid invoices found.</span>
              ) : (
                <select
                  value={linkedInvoiceId}
                  onChange={e => setLinkedInvoiceId(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box', height: 40, padding: '9px 12px', background: 'var(--bg-card)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)', color: linkedInvoiceId ? 'var(--text-primary)' : 'var(--text-muted)', outline: 'none', fontSize: 13 }}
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
          {isBillPaymentCategory(form.category_id, categories, form.type) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 12px', borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', border: '1px solid var(--accent-border)' }}>
              <label style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                Deduct Payment from Vendor Bill
              </label>
              {openBills.length === 0 ? (
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>No unpaid or partially paid vendor bills found.</span>
              ) : (
                <select
                  value={linkedBillId}
                  onChange={e => setLinkedBillId(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box', height: 40, padding: '9px 12px', background: 'var(--bg-card)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)', color: linkedBillId ? 'var(--text-primary)' : 'var(--text-muted)', outline: 'none', fontSize: 13 }}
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
          {isSalesCategory(form.category_id, categories, form.type) && (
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
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Account</label>
            <select
              value={form.account_id}
              onChange={e => setForm(p => ({ ...p, account_id: e.target.value }))}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                height: 40,
                padding: '9px 12px', background: 'var(--bg-elevated)',
                border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)',
                color: form.account_id ? 'var(--text-primary)' : 'var(--text-muted)', outline: 'none',
                fontSize: 13.5,
              }}
            >
              <option value="">Select account (optional)</option>
              {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          {/* Loan Option with Repayment Reminder Date */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--bg-border)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={isLoan}
                onChange={e => setIsLoan(e.target.checked)}
                style={{ accentColor: 'var(--accent-primary)', cursor: 'pointer', width: 16, height: 16 }}
              />
              <span>This is a Loan / Debt</span>
            </label>
            {isLoan && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setLoanDirection('received')}
                    style={{
                      flex: 1, padding: '7px 10px', borderRadius: 'var(--radius-md)', fontSize: 12, fontWeight: 600,
                      border: '1px solid',
                      background: loanDirection === 'received' ? 'var(--accent-dim)' : 'var(--bg-base)',
                      color: loanDirection === 'received' ? 'var(--accent-light)' : 'var(--text-muted)',
                      borderColor: loanDirection === 'received' ? 'var(--accent-primary)' : 'var(--bg-border)',
                      cursor: 'pointer',
                    }}
                  >
                    Borrowed (In)
                  </button>
                  <button
                    type="button"
                    onClick={() => setLoanDirection('given')}
                    style={{
                      flex: 1, padding: '7px 10px', borderRadius: 'var(--radius-md)', fontSize: 12, fontWeight: 600,
                      border: '1px solid',
                      background: loanDirection === 'given' ? 'var(--warning-dim)' : 'var(--bg-base)',
                      color: loanDirection === 'given' ? 'var(--warning)' : 'var(--text-muted)',
                      borderColor: loanDirection === 'given' ? 'var(--warning)' : 'var(--bg-border)',
                      cursor: 'pointer',
                    }}
                  >
                    Lent out (Out)
                  </button>
                </div>
                <Input
                  label="Lender / Borrower Name"
                  placeholder="e.g. Bank name, Lender, or Customer"
                  value={loanCounterparty}
                  onChange={e => setLoanCounterparty(e.target.value)}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--warning)' }}>Repayment Reminder Date</label>
                  <input
                    type="date"
                    value={loanReminderDate}
                    onChange={e => setLoanReminderDate(e.target.value)}
                    required={isLoan}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      height: 40,
                      padding: '9px 12px',
                      background: 'var(--bg-base)',
                      border: '1px solid var(--warning)',
                      borderRadius: 'var(--radius-md)',
                      color: 'var(--text-primary)',
                      outline: 'none',
                      fontSize: 13,
                    }}
                  />
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    ROVA will remind you when repayment is due on this loan.
                  </span>
                </div>
              </div>
            )}
          </div>

          <Input
            label="Notes (optional)"
            placeholder="Additional notes..."
            value={form.notes}
            onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
          />
          {formError && (
            <div style={{ padding: '10px 12px', background: 'var(--error-dim)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 'var(--radius-md)', color: 'var(--error)', fontSize: 13 }}>
              {formError}
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
            <Button variant="secondary" onClick={() => setShowModal(false)} type="button">Cancel</Button>
            <Button variant="primary" loading={saving} type="submit">Save Transaction</Button>
          </div>
        </form>
      </Modal>

            {/* Modal: Edit Transaction & Change Category (Mobile & Desktop) */}
      <Modal 
        open={!!editTxModal} 
        onClose={() => setEditTxModal(null)} 
        title="Edit Transaction"
      >
        {editTxModal && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Header Summary */}
            <div style={{
              padding: '12px 16px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--bg-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <div>
                <span style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {editTxModal.type === 'income' ? 'In' : 'Out'}
                </span>
                <div style={{ fontSize: 18, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif', color: editTxModal.type === 'income' ? 'var(--success)' : 'var(--error)' }}>
                  {editTxModal.type === 'income' ? '+' : '-'}{formatCurrency(editTxModal.amount)}
                </div>
              </div>
              <Badge variant={editTxModal.type === 'income' ? 'success' : 'default'}>
                {formatDate(editTxModal.date)}
              </Badge>
            </div>

            {/* Category Selector Section */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Tag size={14} color="var(--accent-primary)" />
                  <span>Category</span>
                </label>
                {editTxCategoryId && (
                  <button
                    type="button"
                    onClick={() => setEditTxCategoryId('')}
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 11, cursor: 'pointer', padding: 0 }}
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Quick Category Search */}
              <input
                type="text"
                placeholder="Search categories..."
                value={catSearch}
                onChange={e => setCatSearch(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--bg-border)',
                  color: 'var(--text-primary)',
                  fontSize: 12.5,
                  outline: 'none',
                }}
              />

              {/* Quick Tap Category Chips */}
              <div style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 6,
                maxHeight: 140,
                overflowY: 'auto',
                padding: '4px 2px',
              }}>
                <button
                  type="button"
                  onClick={() => setEditTxCategoryId('')}
                  style={{
                    padding: '5px 10px',
                    borderRadius: 100,
                    fontSize: 11.5,
                    fontWeight: 500,
                    cursor: 'pointer',
                    border: '1px solid',
                    borderColor: !editTxCategoryId ? 'var(--accent-primary)' : 'var(--bg-border)',
                    background: !editTxCategoryId ? 'var(--accent-dim)' : 'var(--bg-card)',
                    color: !editTxCategoryId ? 'var(--accent-light)' : 'var(--text-muted)',
                  }}
                >
                  Uncategorized
                </button>
                {sortCategoriesByImportance(categories, editTxModal.type === 'income' ? 'income' : 'expense')
                  .filter(c => !catSearch || c.name.toLowerCase().includes(catSearch.toLowerCase()))
                  .map(c => {
                    const isSelected = editTxCategoryId === c.id;
                    const dotColor = getPremiumCategoryColor(c.name, editTxModal.type === 'income' ? 'income' : 'expense');
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setEditTxCategoryId(c.id)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 100,
                          fontSize: 11.5,
                          fontWeight: 500,
                          cursor: 'pointer',
                          border: '1px solid',
                          borderColor: isSelected ? 'var(--accent-primary)' : 'var(--bg-border)',
                          background: isSelected ? 'linear-gradient(135deg, rgba(102, 45, 145, 0.2), rgba(124, 58, 237, 0.15))' : 'var(--bg-card)',
                          color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <span
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            background: dotColor,
                            boxShadow: `0 0 0 2.5px ${dotColor}24`,
                            flexShrink: 0,
                          }}
                        />
                        {isSelected && <Check size={11} color="var(--accent-light)" />}
                        <span>{c.name}</span>
                      </button>
                    );
                  })}
              </div>

              {/* Standard Select Dropdown fallback */}
              <select
                value={editTxCategoryId}
                onChange={e => setEditTxCategoryId(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--bg-border)',
                  color: editTxCategoryId ? 'var(--text-primary)' : 'var(--text-muted)',
                  fontSize: 13,
                  outline: 'none',
                  marginTop: 4,
                }}
              >
                <option value="">No Category (Uncategorized)</option>
                {sortCategoriesByImportance(categories, editTxModal.type === 'income' ? 'income' : 'expense')
                  .map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
              </select>
            </div>

            {/* #6 — Deduct from Invoice / Bill inside Edit Modal */}
            {editTxModal.type === 'income' && isCustomerPaymentCategory(editTxCategoryId, categories, 'income') && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 12px', borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', border: '1px solid var(--accent-border)' }}>
                <label style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                  Deduct Payment from Invoice
                </label>
                {openInvoices.length === 0 ? (
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>No unpaid or partially paid invoices found.</span>
                ) : (
                  <select
                    value={editTxInvoiceId}
                    onChange={e => setEditTxInvoiceId(e.target.value)}
                    style={{ width: '100%', padding: '9px 12px', background: 'var(--bg-card)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)', color: editTxInvoiceId ? 'var(--text-primary)' : 'var(--text-muted)', outline: 'none', fontSize: 13 }}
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

            {editTxModal.type === 'expense' && isBillPaymentCategory(editTxCategoryId, categories, 'expense') && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 12px', borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', border: '1px solid var(--accent-border)' }}>
                <label style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                  Deduct Payment from Vendor Bill
                </label>
                {openBills.length === 0 ? (
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>No unpaid or partially paid vendor bills found.</span>
                ) : (
                  <select
                    value={editTxBillId}
                    onChange={e => setEditTxBillId(e.target.value)}
                    style={{ width: '100%', padding: '9px 12px', background: 'var(--bg-card)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)', color: editTxBillId ? 'var(--text-primary)' : 'var(--text-muted)', outline: 'none', fontSize: 13 }}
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

            {/* Description Input */}
            <div>
              <Input
                label="Description"
                value={editTxDesc}
                onChange={e => setEditTxDesc(e.target.value)}
                placeholder="Transaction description"
              />
            </div>

            {/* Amount & Date side-by-side */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Input
                label="Amount (₦)"
                type="number"
                step="0.01"
                min="0"
                value={editTxAmount}
                onChange={e => setEditTxAmount(e.target.value)}
              />
              <Input
                label="Date"
                type="date"
                value={editTxDate}
                onChange={e => setEditTxDate(e.target.value)}
              />
            </div>

            {/* Account Selector */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Account</label>
              <select
                value={editTxAccountId}
                onChange={e => setEditTxAccountId(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--bg-border)',
                  color: editTxAccountId ? 'var(--text-primary)' : 'var(--text-muted)',
                  fontSize: 13,
                  outline: 'none',
                }}
              >
                <option value="">Select account (optional)</option>
                {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
              {(!isStaff || canStaffDeleteTransaction(editTxModal, user)) ? (
                <Button
                  variant="danger"
                  type="button"
                  icon={<Trash2 size={14} />}
                  onClick={async () => {
                    const idToDelete = editTxModal.id;
                    invalidateOnTransactionMutation(effectiveUserId, { linkedInventory: true });
        setEditTxModal(null);
                    await handleDelete(idToDelete);
                  }}
                >
                  Delete
                </Button>
              ) : (
                <div />
              )}
              <div style={{ display: 'flex', gap: 8 }}>
                <Button variant="secondary" onClick={() => setEditTxModal(null)} type="button">
                  Cancel
                </Button>
                <Button variant="primary" loading={editTxSaving} onClick={handleSaveEditTx}>
                  Save Changes
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

        <TransactionReminderModal
          isOpen={showReminderModal}
          onClose={() => setShowReminderModal(false)}
          userId={effectiveUserId || user?.id || ''}
          onSaved={cfg => setReminderConfig(cfg)}
        />

      <Modal
        open={!!deleteTargetTx}
        onClose={() => { if (!deletingTx) { setDeleteTargetTx(null); setDeleteReason(''); } }}
        title="Delete / Cancel Transaction"
        size="sm"
      >
        {deleteTargetTx && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{
              padding: '12px 14px',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(239,68,68,0.08)',
              border: '1px solid rgba(239,68,68,0.22)',
              fontSize: 13,
              lineHeight: 1.55,
              color: 'var(--text-secondary)',
            }}>
              <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                {deleteTargetTx.description || 'Transaction'}
              </div>
              <div>
                Amount: <strong style={{ color: '#ef4444' }}>{formatCurrency(deleteTargetTx.amount)}</strong> · Date: <strong>{formatDate(deleteTargetTx.date)}</strong>
              </div>
              {deleteTargetTx.reference && (
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Ref: {deleteTargetTx.reference}</div>
              )}
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 6 }}>
                The original record and its activity history will be preserved for audit purposes.{isStaff ? ' The business administrator will be notified by email.' : ''}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                Reason for deletion / cancellation (optional)
              </label>
              <textarea
                rows={2}
                value={deleteReason}
                onChange={e => setDeleteReason(e.target.value)}
                placeholder="e.g. Duplicate entry, wrong amount, customer cancelled..."
                style={{
                  padding: '9px 12px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--bg-border)',
                  color: 'var(--text-primary)',
                  fontSize: 13,
                  outline: 'none',
                  resize: 'vertical',
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <Button variant="secondary" type="button" onClick={() => { setDeleteTargetTx(null); setDeleteReason(''); }} disabled={deletingTx}>
                Cancel
              </Button>
              <Button variant="danger" type="button" loading={deletingTx} onClick={confirmDeleteTransaction}>
                Confirm Delete
              </Button>
            </div>
          </div>
        )}
      </Modal>

        {/* #6 — Inline Category Settlement Prompt Modal */}
        <Modal
          open={!!settlementPrompt}
          onClose={() => setSettlementPrompt(null)}
          title={settlementPrompt?.kind === 'invoice' ? 'Deduct Payment from Invoice' : 'Deduct Payment from Vendor Bill'}
          size="sm"
        >
          {settlementPrompt && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
                Select which {settlementPrompt.kind === 'invoice' ? 'customer invoice' : 'vendor bill'} should have{' '}
                <strong style={{ color: 'var(--text-primary)' }}>{formatCurrency(settlementPrompt.tx.amount)}</strong>{' '}
                deducted from its outstanding balance:
              </p>
              <select
                value={settlementPrompt.selectedId}
                onChange={e => setSettlementPrompt(p => p ? { ...p, selectedId: e.target.value } : null)}
                style={{ width: '100%', padding: '10px 12px', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)', color: 'var(--text-primary)', fontSize: 13, outline: 'none' }}
              >
                <option value="">Select {settlementPrompt.kind === 'invoice' ? 'an invoice' : 'a bill'}...</option>
                {settlementPrompt.kind === 'invoice'
                  ? openInvoices.map(inv => {
                      const balance = Math.max(0, Number(inv.total) - Number(inv.amount_paid || 0));
                      return (
                        <option key={inv.id} value={inv.id}>
                          {inv.invoice_number} — {inv.client_name} (Balance: {formatCurrency(balance)})
                        </option>
                      );
                    })
                  : openBills.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.bill_number} — {b.vendor} (Balance: {formatCurrency(b.outstanding)})
                      </option>
                    ))}
              </select>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <Button variant="secondary" type="button" onClick={() => setSettlementPrompt(null)}>Skip</Button>
                <Button
                  variant="primary"
                  loading={settlementPrompt.applying}
                  disabled={!settlementPrompt.selectedId}
                  onClick={async () => {
                    if (!settlementPrompt || !settlementPrompt.selectedId || !effectiveUserId) return;
                    setSettlementPrompt(p => p ? { ...p, applying: true } : null);
                    try {
                      if (settlementPrompt.kind === 'invoice') {
                        await deductTransactionFromInvoice({
                          userId: effectiveUserId,
                          invoiceId: settlementPrompt.selectedId,
                          transactionId: settlementPrompt.tx.id,
                          amount: Number(settlementPrompt.tx.amount),
                          date: settlementPrompt.tx.date,
                        });
                        setOpenInvoices(await fetchOpenInvoicesForLinking(effectiveUserId));
                      } else {
                        await deductTransactionFromBill({
                          userId: effectiveUserId,
                          billId: settlementPrompt.selectedId,
                          transactionId: settlementPrompt.tx.id,
                          amount: Number(settlementPrompt.tx.amount),
                          date: settlementPrompt.tx.date,
                        });
                        setOpenBills(await fetchOpenBillsForLinking(effectiveUserId));
                      }
                      invalidateOnTransactionMutation(effectiveUserId, { linkedInvoice: true });
                      setSettlementPrompt(null);
                    } catch (err) {
                      console.error('Failed to apply settlement:', err);
                      setSettlementPrompt(p => p ? { ...p, applying: false } : null);
                    }
                  }}
                >
                  Apply Deduction
                </Button>
              </div>
            </div>
          )}
        </Modal>
      </>
      )}
    </div>
  );
}
