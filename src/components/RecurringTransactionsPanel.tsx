import { useEffect, useState, type FormEvent } from 'react';
import {
  Repeat, Plus, Play, Pause, Trash2, Bell, Check, Edit2, ArrowDownLeft, ArrowUpRight, Sparkles, Clock
} from 'lucide-react';
import { supabase, type Account, type Category } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, formatDate } from '../lib/format';
import {
  listRecurringTransactions,
  createRecurringTransaction,
  updateRecurringTransaction,
  deleteRecurringTransaction,
  postRecurringOccurrence,
  processDueAutoRecurring,
  isScheduleDue,
  RECURRING_TEMPLATES,
  type RecurringTransactionRecord,
  type RecurringFrequency,
  type RecurringExecutionMode,
} from '../lib/recurringTransactionService';
import TransactionCategoryPicker from './TransactionCategoryPicker';
import Card from './ui/Card';
import Button from './ui/Button';
import Badge from './ui/Badge';
import Modal from './ui/Modal';
import Input from './ui/Input';

interface Props {
  onTransactionPosted?: () => void;
}

const FREQUENCY_LABELS: Record<RecurringFrequency, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  biweekly: 'Every 2 Weeks',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
};

export default function RecurringTransactionsPanel({ onTransactionPosted }: Props) {
  const { user, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;

  const [records, setRecords] = useState<RecurringTransactionRecord[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [autoPostedNotice, setAutoPostedNotice] = useState<number>(0);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [endRuleType, setEndRuleType] = useState<'none' | 'date' | 'occurrences'>('none');

  const [form, setForm] = useState({
    name: '',
    description: '',
    type: 'expense' as 'income' | 'expense',
    amount: '',
    category_id: '',
    counterparty: '',
    account_id: '',
    execution_mode: 'reminder' as RecurringExecutionMode,
    frequency: 'monthly' as RecurringFrequency,
    start_date: new Date().toISOString().slice(0, 10),
    end_date: '',
    max_occurrences: '',
  });

  useEffect(() => {
    if (effectiveUserId) void loadAll();
  }, [effectiveUserId]);

  async function loadAll() {
    if (!effectiveUserId) return;
    setLoading(true);
    try {
      const [recList, catRes, accRes] = await Promise.all([
        listRecurringTransactions(effectiveUserId),
        supabase.from('categories').select('*').eq('user_id', effectiveUserId),
        supabase.from('accounts').select('*').eq('user_id', effectiveUserId),
      ]);
      setCategories((catRes.data as Category[]) || []);
      setAccounts((accRes.data as Account[]) || []);

      // Process any due automatic recurring transactions
      const postedCount = await processDueAutoRecurring(effectiveUserId, recList);
      if (postedCount > 0) {
        setAutoPostedNotice(postedCount);
        onTransactionPosted?.();
        const refreshed = await listRecurringTransactions(effectiveUserId);
        setRecords(refreshed);
      } else {
        setRecords(recList);
      }
    } finally {
      setLoading(false);
    }
  }

  function resetForm() {
    setEditingId(null);
    setEndRuleType('none');
    setForm({
      name: '',
      description: '',
      type: 'expense',
      amount: '',
      category_id: '',
      counterparty: '',
      account_id: '',
      execution_mode: 'reminder',
      frequency: 'monthly',
      start_date: new Date().toISOString().slice(0, 10),
      end_date: '',
      max_occurrences: '',
    });
  }

  function openTemplate(tpl: (typeof RECURRING_TEMPLATES)[number]) {
    resetForm();
    const matchedCat = categories.find(
      (c) =>
        (c.type === tpl.type || c.type === 'both') &&
        c.name.toLowerCase().includes(tpl.categoryHint.toLowerCase())
    );
    setForm((p) => ({
      ...p,
      name: tpl.name,
      description: tpl.description,
      type: tpl.type,
      frequency: tpl.frequency,
      execution_mode: tpl.execution_mode,
      category_id: matchedCat?.id || '',
    }));
    setShowModal(true);
  }

  function openEdit(rec: RecurringTransactionRecord) {
    setEditingId(rec.id);
    setEndRuleType(rec.max_occurrences ? 'occurrences' : rec.end_date ? 'date' : 'none');
    setForm({
      name: rec.name,
      description: rec.description || '',
      type: rec.type,
      amount: String(rec.amount),
      category_id: rec.category_id || '',
      counterparty: rec.counterparty || '',
      account_id: rec.account_id || '',
      execution_mode: rec.execution_mode,
      frequency: rec.frequency,
      start_date: rec.start_date,
      end_date: rec.end_date || '',
      max_occurrences: rec.max_occurrences ? String(rec.max_occurrences) : '',
    });
    setShowModal(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!effectiveUserId || !form.name.trim()) return;
    const amt = Number(form.amount);
    if (!amt || amt <= 0) return;

    setSaving(true);
    try {
      const cat = categories.find((c) => c.id === form.category_id);
      const acc = accounts.find((a) => a.id === form.account_id);

      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        type: form.type,
        amount: amt,
        category_id: form.category_id || null,
        category_name: cat?.name || '',
        counterparty: form.counterparty.trim(),
        account_id: form.account_id || null,
        account_name: acc?.name || '',
        execution_mode: form.execution_mode,
        frequency: form.frequency,
        start_date: form.start_date,
        end_date: endRuleType === 'date' && form.end_date ? form.end_date : null,
        max_occurrences:
          endRuleType === 'occurrences' && Number(form.max_occurrences) > 0
            ? Math.floor(Number(form.max_occurrences))
            : null,
      };

      if (editingId) {
        await updateRecurringTransaction(effectiveUserId, editingId, payload);
      } else {
        await createRecurringTransaction(effectiveUserId, payload);
      }

      setShowModal(false);
      resetForm();
      await loadAll();
    } catch (err: any) {
      alert(err?.message || 'Could not save recurring transaction.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmOrRun(rec: RecurringTransactionRecord, skip = false) {
    if (!effectiveUserId) return;
    setBusyId(rec.id);
    try {
      await postRecurringOccurrence(effectiveUserId, rec, skip);
      if (!skip) onTransactionPosted?.();
      await loadAll();
    } catch (err: any) {
      alert(err?.message || 'Failed to process recurring transaction.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleActive(rec: RecurringTransactionRecord) {
    if (!effectiveUserId) return;
    await updateRecurringTransaction(effectiveUserId, rec.id, { is_active: !rec.is_active });
    await loadAll();
  }

  async function handleDelete(id: string) {
    if (!effectiveUserId || !confirm('Delete this recurring transaction schedule?')) return;
    await deleteRecurringTransaction(effectiveUserId, id);
    await loadAll();
  }

  const dueReminders = records.filter((r) => r.execution_mode === 'reminder' && isScheduleDue(r));
  const activeCount = records.filter((r) => r.is_active).length;
  const monthlyExpenseCommitment = records
    .filter((r) => r.is_active && r.type === 'expense' && r.frequency === 'monthly')
    .reduce((s, r) => s + Number(r.amount || 0), 0);
  const monthlyIncomeExpected = records
    .filter((r) => r.is_active && r.type === 'income' && r.frequency === 'monthly')
    .reduce((s, r) => s + Number(r.amount || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header + Action */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Repeat size={18} color="var(--accent-light)" /> Recurring Transactions
          </h2>
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', margin: '4px 0 0' }}>
            Automate repeating income &amp; expenses or receive confirmation reminders when due
          </p>
        </div>
        <Button variant="primary" icon={<Plus size={14} />} onClick={() => { resetForm(); setShowModal(true); }}>
          New Recurring Transaction
        </Button>
      </div>

      {/* Auto-posted notification */}
      {autoPostedNotice > 0 && (
        <div style={{
          padding: '10px 14px', borderRadius: 'var(--radius-md)',
          background: 'var(--success-dim)', border: '1px solid rgba(34,197,94,0.3)',
          color: 'var(--success)', fontSize: 12.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8,
        }}>
          <Check size={15} /> {autoPostedNotice} scheduled automatic transaction{autoPostedNotice > 1 ? 's were' : ' was'} posted to your ledger.
        </div>
      )}

      {/* Due Confirmation Reminders */}
      {dueReminders.length > 0 && (
        <Card style={{ border: '1px solid rgba(245, 158, 11, 0.4)', background: 'rgba(245, 158, 11, 0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, color: 'var(--warning)', fontWeight: 700, fontSize: 13.5 }}>
            <Bell size={15} /> Due for Confirmation ({dueReminders.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {dueReminders.map((rec) => (
              <div
                key={rec.id}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
                  padding: '10px 12px', borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-card)', border: '1px solid var(--bg-border)',
                }}
              >
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {rec.name} {rec.counterparty ? `· ${rec.counterparty}` : ''}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    Due {formatDate(rec.next_run_date)} · {FREQUENCY_LABELS[rec.frequency]} · {rec.category_name || 'Uncategorized'}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: rec.type === 'income' ? 'var(--success)' : 'var(--error)' }}>
                    {rec.type === 'income' ? '+' : '-'}{formatCurrency(rec.amount)}
                  </span>
                  <Button
                    variant="primary"
                    icon={<Check size={13} />}
                    loading={busyId === rec.id}
                    onClick={() => handleConfirmOrRun(rec, false)}
                  >
                    Confirm &amp; Post
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => handleConfirmOrRun(rec, true)}
                    disabled={busyId === rec.id}
                  >
                    Skip
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Summary KPI Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
        <Card>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Active Schedules</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 4, fontFamily: 'Space Grotesk, sans-serif' }}>{activeCount}</div>
        </Card>
        <Card>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Monthly Recurring Expenses</div>
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 4, color: 'var(--error)', fontFamily: 'Space Grotesk, sans-serif' }}>
            {formatCurrency(monthlyExpenseCommitment)}
          </div>
        </Card>
        <Card>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Monthly Recurring Income</div>
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 4, color: 'var(--success)', fontFamily: 'Space Grotesk, sans-serif' }}>
            {formatCurrency(monthlyIncomeExpected)}
          </div>
        </Card>
      </div>

      {/* Quick-Start Templates */}
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 10 }}>
          <Sparkles size={13} color="var(--accent-light)" /> Quick-Add Common Recurring Transactions
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {RECURRING_TEMPLATES.map((tpl) => (
            <button
              key={tpl.name}
              type="button"
              onClick={() => openTemplate(tpl)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '6px 12px', borderRadius: 999, fontSize: 12, fontWeight: 600,
                background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                color: 'var(--text-primary)', cursor: 'pointer', transition: 'all 0.14s ease',
              }}
            >
              <Plus size={12} color={tpl.type === 'income' ? 'var(--success)' : 'var(--accent-light)'} />
              <span>{tpl.name}</span>
            </button>
          ))}
        </div>
      </Card>

      {/* Recurring Schedules List */}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 20 }}>
            {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 58, marginBottom: 8 }} />)}
          </div>
        ) : records.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '44px 20px' }}>
            <Repeat size={30} color="var(--text-disabled)" style={{ margin: '0 auto 10px' }} />
            <p style={{ fontSize: 14, color: 'var(--text-muted)', margin: 0 }}>No recurring transactions configured yet</p>
            <p style={{ fontSize: 12, color: 'var(--text-disabled)', marginTop: 4 }}>
              Pick a quick template above (like Monthly Rent or Staff Salaries) or create a custom schedule.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {records.map((rec, idx) => (
              <div
                key={rec.id}
                style={{
                  padding: '14px 18px',
                  borderTop: idx > 0 ? '1px solid var(--bg-border)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 14,
                  flexWrap: 'wrap',
                  opacity: rec.is_active ? 1 : 0.6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, minWidth: 220, flex: 1 }}>
                  <div style={{
                    width: 34, height: 34, borderRadius: 10, flexShrink: 0,
                    background: rec.type === 'income' ? 'var(--success-dim)' : 'var(--error-dim)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    {rec.type === 'income'
                      ? <ArrowDownLeft size={16} color="var(--success)" />
                      : <ArrowUpRight size={16} color="var(--error)" />}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{rec.name}</span>
                      <Badge variant={rec.execution_mode === 'auto' ? 'purple' : 'warning'}>
                        {rec.execution_mode === 'auto' ? 'Auto-Post' : 'Reminder'}
                      </Badge>
                      <Badge variant={rec.is_active ? 'success' : 'default'}>
                        {rec.is_active ? FREQUENCY_LABELS[rec.frequency] : 'Paused / Done'}
                      </Badge>
                    </div>
                    {rec.description && (
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{rec.description}</div>
                    )}
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                      <span>Next: <strong>{formatDate(rec.next_run_date)}</strong></span>
                      {rec.category_name && <span>Category: {rec.category_name}</span>}
                      {rec.counterparty && <span>{rec.type === 'income' ? 'Customer' : 'Supplier'}: {rec.counterparty}</span>}
                      {rec.account_name && <span>Account: {rec.account_name}</span>}
                      {rec.max_occurrences ? (
                        <span><Clock size={11} style={{ verticalAlign: 'middle' }} /> {rec.occurrences_completed}/{rec.max_occurrences} runs</span>
                      ) : rec.end_date ? (
                        <span>Ends: {formatDate(rec.end_date)}</span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    fontSize: 15, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif',
                    color: rec.type === 'income' ? 'var(--success)' : 'var(--error)',
                  }}>
                    {rec.type === 'income' ? '+' : '-'}{formatCurrency(rec.amount)}
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      title="Post occurrence now"
                      disabled={busyId === rec.id}
                      onClick={() => handleConfirmOrRun(rec, false)}
                      style={{ padding: 6, borderRadius: 6, background: 'var(--success-dim)', color: 'var(--success)', border: 'none', cursor: 'pointer' }}
                    >
                      <Play size={13} />
                    </button>
                    <button
                      type="button"
                      title={rec.is_active ? 'Pause schedule' : 'Resume schedule'}
                      onClick={() => handleToggleActive(rec)}
                      style={{ padding: 6, borderRadius: 6, background: 'var(--bg-elevated)', color: 'var(--text-secondary)', border: '1px solid var(--bg-border)', cursor: 'pointer' }}
                    >
                      {rec.is_active ? <Pause size={13} /> : <Play size={13} />}
                    </button>
                    <button
                      type="button"
                      title="Edit schedule"
                      onClick={() => openEdit(rec)}
                      style={{ padding: 6, borderRadius: 6, background: 'var(--accent-dim)', color: 'var(--accent-light)', border: 'none', cursor: 'pointer' }}
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      type="button"
                      title="Delete schedule"
                      onClick={() => handleDelete(rec.id)}
                      style={{ padding: 6, borderRadius: 6, background: 'var(--error-dim)', color: 'var(--error)', border: 'none', cursor: 'pointer' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Create / Edit Recurring Transaction Modal */}
      <Modal
        open={showModal}
        onClose={() => { setShowModal(false); resetForm(); }}
        title={editingId ? 'Edit Recurring Transaction' : 'New Recurring Transaction'}
        size="md"
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" type="button" onClick={() => { setShowModal(false); resetForm(); }}>Cancel</Button>
            <Button variant="primary" type="submit" form="recurring-tx-form" loading={saving}>
              {editingId ? 'Save Changes' : 'Create Recurring Transaction'}
            </Button>
          </div>
        }
      >
        <form id="recurring-tx-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Income vs Expense */}
          <div style={{ display: 'flex', gap: 8 }}>
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setForm((p) => ({ ...p, type: t, category_id: '' }))}
                style={{
                  flex: 1, padding: '9px', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 600,
                  border: '1px solid', cursor: 'pointer',
                  background: form.type === t ? (t === 'income' ? 'var(--success-dim)' : 'var(--error-dim)') : 'var(--bg-elevated)',
                  color: form.type === t ? (t === 'income' ? 'var(--success)' : 'var(--error)') : 'var(--text-muted)',
                  borderColor: form.type === t ? (t === 'income' ? 'rgba(34,197,94,0.35)' : 'rgba(239,68,68,0.35)') : 'var(--bg-border)',
                }}
              >
                {t === 'income' ? 'Recurring Income' : 'Recurring Expense'}
              </button>
            ))}
          </div>

          <Input
            label="Transaction Name"
            placeholder="e.g. Monthly Office Rent, Staff Salaries, Starlink..."
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            required
          />

          <Input
            label="Description"
            placeholder="Brief details or narration"
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Input
              label="Amount (₦)"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="0.00"
              value={form.amount}
              onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
              required
            />
            <Input
              label={form.type === 'income' ? 'Customer (Optional)' : 'Supplier / Payee (Optional)'}
              placeholder={form.type === 'income' ? 'Customer name' : 'Landlord, ISP, Staff...'}
              value={form.counterparty}
              onChange={(e) => setForm((p) => ({ ...p, counterparty: e.target.value }))}
            />
          </div>

          <TransactionCategoryPicker
            label={form.type === 'income' ? 'Income Category' : 'Expense Category'}
            txType={form.type}
            categories={categories}
            selectedCategoryId={form.category_id}
            onSelectCategory={(catId) => setForm((p) => ({ ...p, category_id: catId }))}
          />

          {/* Payment Account */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Payment Account</label>
            <select
              value={form.account_id}
              onChange={(e) => setForm((p) => ({ ...p, account_id: e.target.value }))}
              style={{
                width: '100%', height: 40, padding: '8px 12px',
                background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                borderRadius: 'var(--radius-md)', color: 'var(--text-primary)', fontSize: 13.5, outline: 'none',
              }}
            >
              <option value="">Select payment account (optional)</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>

          {/* Execution Mode: Auto vs Reminder */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Repeat Behaviour</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, execution_mode: 'reminder' }))}
                style={{
                  padding: '10px', borderRadius: 'var(--radius-md)', textAlign: 'left', cursor: 'pointer',
                  border: `1px solid ${form.execution_mode === 'reminder' ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                  background: form.execution_mode === 'reminder' ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>Reminder for Confirmation</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Prompt me to confirm before posting</div>
              </button>
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, execution_mode: 'auto' }))}
                style={{
                  padding: '10px', borderRadius: 'var(--radius-md)', textAlign: 'left', cursor: 'pointer',
                  border: `1px solid ${form.execution_mode === 'auto' ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                  background: form.execution_mode === 'auto' ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>Repeat Automatically</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Post directly to ledger when due</div>
              </button>
            </div>
          </div>

          {/* Start Date & Frequency */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Input
              label="Start Date"
              type="date"
              value={form.start_date}
              onChange={(e) => setForm((p) => ({ ...p, start_date: e.target.value }))}
              required
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Frequency</label>
              <select
                value={form.frequency}
                onChange={(e) => setForm((p) => ({ ...p, frequency: e.target.value as RecurringFrequency }))}
                style={{
                  width: '100%', height: 40, padding: '8px 12px',
                  background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                  borderRadius: 'var(--radius-md)', color: 'var(--text-primary)', fontSize: 13.5, outline: 'none',
                }}
              >
                {Object.entries(FREQUENCY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
          </div>

          {/* End Rule: None / End Date / Number of Occurrences */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>End Condition</label>
            <div style={{ display: 'flex', gap: 6 }}>
              {([
                { id: 'none', label: 'No End Date' },
                { id: 'date', label: 'End Date' },
                { id: 'occurrences', label: 'Number of Occurrences' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setEndRuleType(opt.id)}
                  style={{
                    flex: 1, padding: '7px 8px', borderRadius: 'var(--radius-sm)', fontSize: 12, fontWeight: 600,
                    border: `1px solid ${endRuleType === opt.id ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                    background: endRuleType === opt.id ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                    color: endRuleType === opt.id ? 'var(--accent-light)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {endRuleType === 'date' && (
              <Input
                label="End Date"
                type="date"
                value={form.end_date}
                onChange={(e) => setForm((p) => ({ ...p, end_date: e.target.value }))}
                required
              />
            )}
            {endRuleType === 'occurrences' && (
              <Input
                label="Number of Occurrences"
                type="number"
                min="1"
                step="1"
                placeholder="e.g. 12"
                value={form.max_occurrences}
                onChange={(e) => setForm((p) => ({ ...p, max_occurrences: e.target.value }))}
                required
              />
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}
