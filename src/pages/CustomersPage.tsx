import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, Plus, Search, FileText, Printer, Share2, Edit2, Trash2, Mail, Phone,
  Bell, CheckCircle2, Clock, TrendingUp, Repeat, AlertTriangle, Sparkles,
  MapPin, Calendar, CreditCard, Receipt as ReceiptIcon, ArrowUpRight,
} from 'lucide-react';
import { supabase, type Invoice, type Receipt, type Transaction } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, formatDate } from '../lib/format';
import {
  type CustomerRecord,
  type CreditNoteRecord,
  buildCustomerStatement,
  openPrintableStatement,
  logActivity,
} from '../lib/smeAccountingService';
import {
  type CustomerStatus,
  type CustomerReminder,
  type EnrichedCustomerProfile,
  type ReminderType,
  buildEnrichedCustomerProfile,
  buildCustomerCrmInsights,
  createCustomerReminder,
  updateCustomerReminderStatus,
  deleteCustomerReminder,
} from '../lib/customerCrmService';
import {
  CACHE_TTL,
  invalidateOnInvoiceMutation,
  makeCacheScope,
  queryClient,
  queryKeys,
} from '../lib/queryClient';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import WhatsAppIcon from '../components/ui/WhatsAppIcon';

type CrmViewTab = 'directory' | 'insights' | 'reminders';
type DirectoryFilter = 'all' | 'owing' | 'vip' | 'inactive' | 'active' | 'lead';
type DirectorySort = 'spend' | 'frequent' | 'outstanding' | 'name';
type ProfileModalTab = 'activity' | 'payments' | 'reminders';

const STATUS_META: Record<CustomerStatus, { label: string; color: string; bg: string }> = {
  active: { label: 'Active', color: '#10b981', bg: 'rgba(16,185,129,0.12)' },
  vip: { label: 'VIP', color: '#a855f7', bg: 'rgba(168,85,247,0.16)' },
  lead: { label: 'Lead', color: '#3b82f6', bg: 'rgba(59,130,246,0.12)' },
  inactive: { label: 'Inactive', color: '#f59e0b', bg: 'rgba(245,158,11,0.14)' },
};

const REMINDER_TYPE_LABELS: Record<ReminderType, string> = {
  outstanding_balance: 'Outstanding Balance',
  inactive_followup: 'Inactive Check-in',
  general: 'General Follow-up',
};

function defaultReminderDate(daysFromNow = 3): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

function openWhatsAppMessage(phone: string | undefined, message: string) {
  if (!phone) return;
  const digits = phone.replace(/\D/g, '');
  const formatted = digits.startsWith('0') && digits.length === 11 ? `234${digits.slice(1)}` : digits;
  window.open(`https://wa.me/${formatted}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
}

export default function CustomersPage() {
  const navigate = useNavigate();
  const { user, profile, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;

  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [creditNotes, setCreditNotes] = useState<CreditNoteRecord[]>([]);
  const [reminders, setReminders] = useState<CustomerReminder[]>([]);
  const [loading, setLoading] = useState(true);

  // CRM View & Filter States
  const [crmTab, setCrmTab] = useState<CrmViewTab>('directory');
  const [search, setSearch] = useState('');
  const [dirFilter, setDirFilter] = useState<DirectoryFilter>('all');
  const [dirSort, setDirSort] = useState<DirectorySort>('spend');

  // Add/Edit Customer Modal
  const [showModal, setShowModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    company_name: '',
    email: '',
    phone: '',
    address: '',
    tax_id: '',
    status: 'active' as CustomerStatus,
    notes: '',
  });

  // Customer Profile Modal
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [profileTab, setProfileTab] = useState<ProfileModalTab>('activity');
  const [profileNotesDraft, setProfileNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  // Follow-Up Reminder Modal
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [savingReminder, setSavingReminder] = useState(false);
  const [reminderForm, setReminderForm] = useState({
    customer_id: '',
    reminder_type: 'outstanding_balance' as ReminderType,
    due_date: defaultReminderDate(3),
    note: '',
  });

  // Statement of Account Modal
  const [stmtCustomer, setStmtCustomer] = useState<CustomerRecord | null>(null);
  const [stmtStart, setStmtStart] = useState(() => `${new Date().getFullYear()}-01-01`);
  const [stmtEnd, setStmtEnd] = useState(() => new Date().toISOString().slice(0, 10));

  const cacheScope = useMemo(
    () => makeCacheScope(effectiveUserId, user?.id, isStaff),
    [effectiveUserId, user?.id, isStaff]
  );

  useEffect(() => {
    if (effectiveUserId) loadData(false);
  }, [effectiveUserId, user?.id, isStaff]);

  async function loadData(forceRefresh = false) {
    if (!effectiveUserId) return;
    if (forceRefresh) invalidateOnInvoiceMutation(effectiveUserId);
    const key = queryKeys.customersList(cacheScope);
    const cached = queryClient.getQueryData<any>(key);
    if (cached && !forceRefresh) {
      setCustomers(cached.customers || []);
      setInvoices(cached.invoices || []);
      setPayments(cached.payments || []);
      setReceipts(cached.receipts || []);
      setTransactions(cached.transactions || []);
      setCreditNotes(cached.creditNotes || []);
      setReminders(cached.reminders || []);
      setLoading(false);
    } else if (!cached) {
      setLoading(true);
    }

    const bundle = await queryClient.fetchQuery({
      queryKey: key,
      staleTime: CACHE_TTL.invoices.staleTime,
      gcTime: CACHE_TTL.invoices.gcTime,
      queryFn: async () => {
        const [custRes, invRes, payRes, rcptRes, txRes, cnRes, remRes] = await Promise.all([
          supabase.from('customers').select('*').eq('user_id', effectiveUserId).order('name'),
          supabase.from('invoices').select('*').eq('user_id', effectiveUserId).order('issue_date', { ascending: false }),
          supabase.from('invoice_payments').select('*').eq('user_id', effectiveUserId),
          supabase.from('receipts').select('*').eq('user_id', effectiveUserId).order('receipt_date', { ascending: false }),
          supabase
            .from('transactions')
            .select('id, user_id, description, amount, type, date, created_at, notes, reference')
            .eq('user_id', effectiveUserId)
            .eq('type', 'income')
            .order('date', { ascending: false })
            .limit(400),
          supabase.from('credit_notes').select('*').eq('user_id', effectiveUserId),
          Promise.resolve(
            supabase
              .from('customer_reminders')
              .select('*')
              .eq('user_id', effectiveUserId)
              .order('due_date', { ascending: true })
          ).catch(() => ({ data: [] as CustomerReminder[], error: null })),
        ]);
        if (custRes.error) throw custRes.error;
        if (invRes.error) throw invRes.error;
        return {
          customers: (custRes.data as CustomerRecord[]) || [],
          invoices: (invRes.data as Invoice[]) || [],
          payments: payRes.data || [],
          receipts: (rcptRes.data as Receipt[]) || [],
          transactions: ((txRes.data as Transaction[]) || []).filter((t: any) => !t.deleted_at),
          creditNotes: (cnRes.data as CreditNoteRecord[]) || [],
          reminders: ((remRes as any)?.data as CustomerReminder[]) || [],
        };
      },
    });
    setCustomers(bundle.customers);
    setInvoices(bundle.invoices);
    setPayments(bundle.payments);
    setReceipts(bundle.receipts);
    setTransactions(bundle.transactions);
    setCreditNotes(bundle.creditNotes);
    setReminders(bundle.reminders);
    setLoading(false);
  }

  // Enrich all customers with purchases, payments, outstanding, activity, insights & reminders
  const allProfiles = useMemo<EnrichedCustomerProfile[]>(() => {
    return customers.map((customer) =>
      buildEnrichedCustomerProfile({
        customer,
        invoices,
        payments,
        receipts,
        transactions,
        creditNotes,
        reminders,
      })
    );
  }, [customers, invoices, payments, receipts, transactions, creditNotes, reminders]);

  const insights = useMemo(() => buildCustomerCrmInsights(allProfiles), [allProfiles]);

  const filteredProfiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allProfiles.filter((p) => {
      if (q) {
        const hay = `${p.customer.name} ${p.customer.company_name || ''} ${p.customer.email || ''} ${p.customer.phone || ''} ${p.customer.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (dirFilter === 'owing') return p.outstanding > 0;
      if (dirFilter === 'vip') return p.status === 'vip';
      if (dirFilter === 'inactive') return p.isInactive || p.status === 'inactive';
      if (dirFilter === 'active') return p.status === 'active';
      if (dirFilter === 'lead') return p.status === 'lead';
      return true;
    });

    return [...list].sort((a, b) => {
      if (dirSort === 'spend') return b.totalPurchases - a.totalPurchases || a.customer.name.localeCompare(b.customer.name);
      if (dirSort === 'frequent') return b.purchaseCount - a.purchaseCount || b.totalPurchases - a.totalPurchases;
      if (dirSort === 'outstanding') return b.outstanding - a.outstanding || b.totalPurchases - a.totalPurchases;
      return a.customer.name.localeCompare(b.customer.name);
    });
  }, [allProfiles, search, dirFilter, dirSort]);

  const selectedProfile = useMemo(
    () => allProfiles.find((p) => p.customer.id === selectedCustomerId) || null,
    [allProfiles, selectedCustomerId]
  );

  const totals = useMemo(() => {
    return allProfiles.reduce(
      (acc, r) => ({
        purchases: acc.purchases + r.totalPurchases,
        paid: acc.paid + r.totalPaid,
        outstanding: acc.outstanding + r.outstanding,
        owingCount: acc.owingCount + (r.outstanding > 0 ? 1 : 0),
        vipCount: acc.vipCount + (r.status === 'vip' ? 1 : 0),
      }),
      { purchases: 0, paid: 0, outstanding: 0, owingCount: 0, vipCount: 0 }
    );
  }, [allProfiles]);

  const pendingReminders = useMemo(
    () => reminders.filter((r) => r.status === 'pending').sort((a, b) => a.due_date.localeCompare(b.due_date)),
    [reminders]
  );

  const completedReminders = useMemo(
    () => reminders.filter((r) => r.status === 'completed').sort((a, b) => (b.completed_at || '').localeCompare(a.completed_at || '')),
    [reminders]
  );

  const customerMap = useMemo(() => {
    const m = new Map<string, EnrichedCustomerProfile>();
    allProfiles.forEach((p) => m.set(p.customer.id, p));
    return m;
  }, [allProfiles]);

  // Statement of Account calculation
  const activeStatement = useMemo(() => {
    if (!stmtCustomer) return null;
    const p = customerMap.get(stmtCustomer.id);
    if (!p) return null;
    return buildCustomerStatement({
      invoices: p.custInvoices,
      payments: p.custPayments,
      creditNotes: p.custCredits,
      startDate: stmtStart,
      endDate: stmtEnd,
    });
  }, [stmtCustomer, stmtStart, stmtEnd, customerMap]);

  function openNew() {
    setEditingCustomer(null);
    setForm({ name: '', company_name: '', email: '', phone: '', address: '', tax_id: '', status: 'active', notes: '' });
    setShowModal(true);
  }

  function openEdit(c: CustomerRecord) {
    setEditingCustomer(c);
    setForm({
      name: c.name || '',
      company_name: c.company_name || '',
      email: c.email || '',
      phone: c.phone || '',
      address: c.address || '',
      tax_id: c.tax_id || '',
      status: (c.status as CustomerStatus) || 'active',
      notes: c.notes || '',
    });
    setShowModal(true);
  }

  function openProfile(p: EnrichedCustomerProfile) {
    setSelectedCustomerId(p.customer.id);
    setProfileTab('activity');
    setProfileNotesDraft(p.customer.notes || '');
  }

  function openReminderModalFor(p?: EnrichedCustomerProfile, suggestedType?: ReminderType) {
    const type: ReminderType =
      suggestedType ||
      (p && p.outstanding > 0
        ? 'outstanding_balance'
        : p && p.isInactive
        ? 'inactive_followup'
        : 'general');

    const defaultNote =
      p && type === 'outstanding_balance'
        ? `Follow up on outstanding balance of ${formatCurrency(p.outstanding)}`
        : p && type === 'inactive_followup'
        ? `Check in with ${p.customer.name} — no recent purchase`
        : '';

    setReminderForm({
      customer_id: p?.customer.id || customers[0]?.id || '',
      reminder_type: type,
      due_date: defaultReminderDate(type === 'outstanding_balance' ? 2 : 5),
      note: defaultNote,
    });
    setShowReminderModal(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !effectiveUserId) return;
    setSaving(true);
    try {
      const payload: Record<string, any> = {
        user_id: effectiveUserId,
        name: form.name.trim(),
        company_name: form.company_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        tax_id: form.tax_id.trim(),
        status: form.status,
        notes: form.notes.trim(),
        updated_at: new Date().toISOString(),
      };

      if (editingCustomer) {
        let { error } = await supabase.from('customers').update(payload).eq('id', editingCustomer.id);
        if (error && /status/i.test(error.message || '')) {
          const { status: _omit, ...fallback } = payload;
          const retry = await supabase.from('customers').update(fallback).eq('id', editingCustomer.id);
          error = retry.error;
        }
        if (error) throw error;
        await logActivity(effectiveUserId, user?.id || effectiveUserId, 'updated', 'customer', editingCustomer.id, `Updated customer ${payload.name}`);
      } else {
        let { data, error } = await supabase.from('customers').insert(payload).select('id').single();
        if (error && /status/i.test(error.message || '')) {
          const { status: _omit, ...fallback } = payload;
          const retry = await supabase.from('customers').insert(fallback).select('id').single();
          data = retry.data;
          error = retry.error;
        }
        if (error) throw error;
        await logActivity(effectiveUserId, user?.id || effectiveUserId, 'created', 'customer', data?.id || '', `Added customer ${payload.name}`);
      }

      setShowModal(false);
      await loadData(true);
    } catch (err: any) {
      alert('Failed to save customer: ' + (err.message || 'Unknown error'));
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStatusChange(customerId: string, newStatus: CustomerStatus) {
    setCustomers((prev) => prev.map((c) => (c.id === customerId ? { ...c, status: newStatus } : c)));
    const { error } = await supabase
      .from('customers')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', customerId);
    if (error) {
      console.error('Status update error:', error);
    } else if (effectiveUserId) {
      invalidateOnInvoiceMutation(effectiveUserId);
    }
  }

  async function handleSaveProfileNotes() {
    if (!selectedProfile || !effectiveUserId) return;
    setSavingNotes(true);
    try {
      const cleanNotes = profileNotesDraft.trim();
      const { error } = await supabase
        .from('customers')
        .update({ notes: cleanNotes, updated_at: new Date().toISOString() })
        .eq('id', selectedProfile.customer.id);
      if (error) throw error;
      setCustomers((prev) =>
        prev.map((c) => (c.id === selectedProfile.customer.id ? { ...c, notes: cleanNotes } : c))
      );
      invalidateOnInvoiceMutation(effectiveUserId);
    } catch (err: any) {
      alert('Failed to save notes: ' + (err.message || 'Unknown error'));
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleCreateReminder(e: FormEvent) {
    e.preventDefault();
    if (!effectiveUserId || !reminderForm.customer_id || !reminderForm.due_date) return;
    setSavingReminder(true);
    try {
      const created = await createCustomerReminder({
        userId: effectiveUserId,
        customerId: reminderForm.customer_id,
        reminderType: reminderForm.reminder_type,
        dueDate: reminderForm.due_date,
        note: reminderForm.note,
      });
      setReminders((prev) => [...prev, created]);
      invalidateOnInvoiceMutation(effectiveUserId);
      setShowReminderModal(false);
    } catch (err: any) {
      alert('Failed to create reminder: ' + (err.message || 'Unknown error'));
    } finally {
      setSavingReminder(false);
    }
  }

  async function handleToggleReminder(rem: CustomerReminder) {
    const nextStatus = rem.status === 'completed' ? 'pending' : 'completed';
    setReminders((prev) =>
      prev.map((r) =>
        r.id === rem.id
          ? { ...r, status: nextStatus, completed_at: nextStatus === 'completed' ? new Date().toISOString() : null }
          : r
      )
    );
    try {
      await updateCustomerReminderStatus(rem.id, nextStatus);
      if (effectiveUserId) invalidateOnInvoiceMutation(effectiveUserId);
    } catch (err) {
      console.error('Failed to update reminder:', err);
    }
  }

  async function handleDeleteReminder(remId: string) {
    setReminders((prev) => prev.filter((r) => r.id !== remId));
    try {
      await deleteCustomerReminder(remId);
      if (effectiveUserId) invalidateOnInvoiceMutation(effectiveUserId);
    } catch (err) {
      console.error('Failed to delete reminder:', err);
    }
  }

  async function handleDelete(c: CustomerRecord) {
    if (!window.confirm(`Delete customer "${c.name}"? Existing invoices will remain intact.`)) return;
    await supabase.from('customers').delete().eq('id', c.id);
    setCustomers((prev) => prev.filter((x) => x.id !== c.id));
    if (selectedCustomerId === c.id) setSelectedCustomerId(null);
    if (effectiveUserId) invalidateOnInvoiceMutation(effectiveUserId);
  }

  function handleShareStatement() {
    if (!stmtCustomer || !activeStatement) return;
    const biz = profile?.business_name || profile?.full_name || 'ROVA Business';
    const text = [
      `Statement of Account — ${biz}`,
      `Customer: ${stmtCustomer.name}`,
      `Period: ${formatDate(stmtStart)} to ${formatDate(stmtEnd)}`,
      `Opening Balance: ${formatCurrency(activeStatement.openingBalance)}`,
      `Total Billed: ${formatCurrency(activeStatement.totalBilled)}`,
      `Paid & Credited: ${formatCurrency(activeStatement.totalPaid + activeStatement.totalCredited)}`,
      `Balance Due: ${formatCurrency(activeStatement.closingBalance)}`,
    ].join('\n');

    if (navigator.share) {
      navigator.share({ title: `Statement — ${stmtCustomer.name}`, text }).catch(() => {});
    } else if (stmtCustomer.phone) {
      openWhatsAppMessage(stmtCustomer.phone, text);
    } else {
      navigator.clipboard.writeText(text);
      alert('Statement summary copied to clipboard!');
    }
  }

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <div className="mobile-p-4" style={{ padding: 24, maxWidth: 1200, margin: '0 auto', animation: 'fadeIn 0.25s ease' }}>
      {/* Top Sub-Navigation Pill (Existing Sales & Receivables Group) */}
      <div style={{ display: 'inline-flex', padding: 3, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-lg)', marginBottom: 20, flexWrap: 'wrap', gap: 2 }}>
        {[
          { label: 'Invoices', to: '/app/invoices' },
          { label: 'Receipts', to: '/app/receipts' },
          { label: 'Customers', to: '/app/customers', active: true },
          { label: 'Credit Notes', to: '/app/credit-notes' },
        ].map((tab) => (
          <button
            key={tab.label}
            type="button"
            onClick={() => !tab.active && navigate(tab.to)}
            style={{
              padding: '6px 16px',
              borderRadius: 'var(--radius-md)',
              background: tab.active ? 'var(--accent-primary)' : 'transparent',
              color: tab.active ? '#ffffff' : 'var(--text-secondary)',
              fontWeight: tab.active ? 600 : 500,
              fontSize: 13,
              border: 'none',
              cursor: 'pointer',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Header */}
      <div className="mobile-col mobile-gap-4" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22, flexWrap: 'wrap', gap: 14 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 4px' }}>Customers</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: 0 }}>
            Customer profiles, purchase &amp; payment tracking, insights, and follow-up reminders synced with your books.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="secondary" icon={<Bell size={14} />} onClick={() => openReminderModalFor()} disabled={customers.length === 0}>
            Set Reminder
          </Button>
          <Button variant="primary" icon={<Plus size={14} />} onClick={openNew}>
            Add Customer
          </Button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="mobile-grid-1 mobile-gap-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14, marginBottom: 22 }}>
        <Card>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, marginBottom: 6 }}>Customers</div>
          <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif' }}>{allProfiles.length}</div>
          <div style={{ fontSize: 11.5, color: 'var(--accent-light)', marginTop: 4 }}>
            {totals.vipCount} VIP · {insights.inactiveRecent.length} inactive (30d+)
          </div>
        </Card>
        <Card>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, marginBottom: 6 }}>Total Purchases</div>
          <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif' }}>{formatCurrency(totals.purchases)}</div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>Invoices, receipts &amp; linked sales</div>
        </Card>
        <Card>
          <div style={{ fontSize: 11, color: 'var(--success)', textTransform: 'uppercase', fontWeight: 600, marginBottom: 6 }}>Amount Paid</div>
          <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: 'var(--success)' }}>{formatCurrency(totals.paid)}</div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>Collected across all customers</div>
        </Card>
        <Card>
          <div style={{ fontSize: 11, color: 'var(--error)', textTransform: 'uppercase', fontWeight: 600, marginBottom: 6 }}>Outstanding Balance</div>
          <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: totals.outstanding > 0 ? 'var(--error)' : 'var(--text-primary)' }}>
            {formatCurrency(totals.outstanding)}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
            {totals.owingCount} customer{totals.owingCount === 1 ? '' : 's'} with balance due
          </div>
        </Card>
      </div>

      {/* CRM View Switcher */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
          {[
            { id: 'directory' as CrmViewTab, label: 'Customer Directory', icon: Users, count: allProfiles.length },
            { id: 'insights' as CrmViewTab, label: 'Insights', icon: TrendingUp },
            { id: 'reminders' as CrmViewTab, label: 'Follow-Up Reminders', icon: Bell, count: pendingReminders.length },
          ].map((t) => {
            const Icon = t.icon;
            const active = crmTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setCrmTab(t.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '8px 14px',
                  borderRadius: 10,
                  fontSize: 13,
                  fontWeight: active ? 700 : 500,
                  cursor: 'pointer',
                  background: active ? 'var(--accent-dim)' : 'var(--bg-card)',
                  color: active ? 'var(--accent-light)' : 'var(--text-secondary)',
                  border: `1px solid ${active ? 'var(--accent-border)' : 'var(--bg-border)'}`,
                  transition: 'all 0.15s',
                }}
              >
                <Icon size={14} />
                {t.label}
                {typeof t.count === 'number' && (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '1px 7px',
                      borderRadius: 99,
                      background: active ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                      color: active ? '#fff' : 'var(--text-muted)',
                    }}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── VIEW 1: CUSTOMER DIRECTORY ── */}
      {crmTab === 'directory' && (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--bg-border)', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flex: 1, minWidth: 220, maxWidth: 380 }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name, company, email, phone, or notes..."
                  style={{
                    width: '100%', padding: '8px 12px 8px 32px', borderRadius: 8,
                    background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                    color: 'var(--text-primary)', fontSize: 13, outline: 'none', boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Sort:</span>
                <select
                  value={dirSort}
                  onChange={(e) => setDirSort(e.target.value as DirectorySort)}
                  style={{
                    padding: '7px 10px', borderRadius: 8, background: 'var(--bg-elevated)',
                    border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 12.5, outline: 'none',
                  }}
                >
                  <option value="spend">Highest Spend</option>
                  <option value="frequent">Most Frequent</option>
                  <option value="outstanding">Highest Balance Due</option>
                  <option value="name">Name (A–Z)</option>
                </select>
              </div>
            </div>

            {/* Filter Pills */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                { id: 'all' as DirectoryFilter, label: `All (${allProfiles.length})` },
                { id: 'owing' as DirectoryFilter, label: `Owing Balance (${totals.owingCount})` },
                { id: 'vip' as DirectoryFilter, label: `VIP (${totals.vipCount})` },
                { id: 'inactive' as DirectoryFilter, label: `Inactive 30d+ (${insights.inactiveRecent.length})` },
                { id: 'active' as DirectoryFilter, label: 'Active' },
                { id: 'lead' as DirectoryFilter, label: 'Leads' },
              ].map((f) => {
                const active = dirFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDirFilter(f.id)}
                    style={{
                      padding: '5px 11px',
                      borderRadius: 99,
                      fontSize: 12,
                      fontWeight: active ? 700 : 500,
                      border: `1px solid ${active ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                      background: active ? 'var(--accent-dim)' : 'transparent',
                      color: active ? 'var(--accent-light)' : 'var(--text-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {loading ? (
            <div style={{ padding: 20 }}>
              {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 58, borderRadius: 8, marginBottom: 8 }} />)}
            </div>
          ) : filteredProfiles.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px 20px' }}>
              <Users size={34} color="var(--text-disabled)" style={{ margin: '0 auto 12px' }} />
              <div style={{ fontSize: 14.5, fontWeight: 700, marginBottom: 4 }}>
                {allProfiles.length === 0 ? 'No customers added yet' : 'No customers match this filter'}
              </div>
              <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 16 }}>
                {allProfiles.length === 0
                  ? 'Add your customers to track spending, balances, activity, and follow-up reminders.'
                  : 'Try clearing your search or switching filter pills.'}
              </p>
              {allProfiles.length === 0 && (
                <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={openNew}>Add First Customer</Button>
              )}
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', minWidth: 820, borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--bg-border)' }}>
                    <th style={{ padding: '11px 16px', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Customer</th>
                    <th style={{ padding: '11px 12px', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Status</th>
                    <th style={{ padding: '11px 12px', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', textAlign: 'right' }}>Total Purchases</th>
                    <th style={{ padding: '11px 12px', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', textAlign: 'right' }}>Paid</th>
                    <th style={{ padding: '11px 12px', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', textAlign: 'right' }}>Outstanding</th>
                    <th style={{ padding: '11px 12px', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Last Purchase</th>
                    <th style={{ padding: '11px 16px', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProfiles.map((p, idx) => {
                    const { customer } = p;
                    const sMeta = STATUS_META[p.status] || STATUS_META.active;
                    return (
                      <tr
                        key={customer.id}
                        onClick={() => openProfile(p)}
                        style={{
                          borderTop: idx > 0 ? '1px solid var(--bg-border)' : 'none',
                          cursor: 'pointer',
                          transition: 'background 0.12s',
                        }}
                      >
                        <td style={{ padding: '14px 16px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div
                              style={{
                                width: 34, height: 34, borderRadius: 10, flexShrink: 0,
                                background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
                                color: 'var(--accent-light)', fontWeight: 800, fontSize: 13,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                              }}
                            >
                              {customer.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                {customer.name}
                                {customer.company_name && (
                                  <span style={{ fontWeight: 500, color: 'var(--text-muted)', fontSize: 12.5 }}>· {customer.company_name}</span>
                                )}
                                {p.pendingReminders.length > 0 && (
                                  <span title={`${p.pendingReminders.length} pending reminder(s)`} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10.5, fontWeight: 700, padding: '1px 6px', borderRadius: 99, background: 'rgba(168,85,247,0.14)', color: 'var(--accent-light)' }}>
                                    <Bell size={10} /> {p.pendingReminders.length}
                                  </span>
                                )}
                              </div>
                              <div style={{ display: 'flex', gap: 10, fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2, flexWrap: 'wrap' }}>
                                {customer.email && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Mail size={11} /> {customer.email}</span>}
                                {customer.phone && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Phone size={11} /> {customer.phone}</span>}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: '14px 12px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', padding: '3px 9px', borderRadius: 99, fontSize: 11, fontWeight: 700, background: sMeta.bg, color: sMeta.color }}>
                            {sMeta.label}
                          </span>
                        </td>
                        <td style={{ padding: '14px 12px', textAlign: 'right' }}>
                          <div style={{ fontSize: 13.5, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif' }}>{formatCurrency(p.totalPurchases)}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.purchaseCount} order{p.purchaseCount === 1 ? '' : 's'}</div>
                        </td>
                        <td style={{ padding: '14px 12px', textAlign: 'right', fontSize: 13.5, fontWeight: 600, color: 'var(--success)', fontFamily: 'Space Grotesk, sans-serif' }}>
                          {formatCurrency(p.totalPaid)}
                        </td>
                        <td style={{ padding: '14px 12px', textAlign: 'right', fontSize: 14, fontWeight: 800, color: p.outstanding > 0 ? 'var(--error)' : 'var(--success)', fontFamily: 'Space Grotesk, sans-serif' }}>
                          {formatCurrency(p.outstanding)}
                        </td>
                        <td style={{ padding: '14px 12px', fontSize: 12.5, color: p.isInactive ? '#f59e0b' : 'var(--text-secondary)' }}>
                          {p.lastPurchaseDate ? (
                            <div>
                              <div>{formatDate(p.lastPurchaseDate)}</div>
                              {p.isInactive && <div style={{ fontSize: 10.5, fontWeight: 600 }}>{p.daysSinceLastPurchase}d ago</div>}
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>No purchases</span>
                          )}
                        </td>
                        <td
                          style={{ padding: '14px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}>
                            <Button variant="secondary" size="sm" onClick={() => openProfile(p)}>
                              Profile
                            </Button>
                            <button
                              onClick={() => openReminderModalFor(p)}
                              title="Set follow-up reminder"
                              style={{ padding: 6, borderRadius: 6, background: 'transparent', border: 'none', color: 'var(--accent-light)', cursor: 'pointer' }}
                            >
                              <Bell size={14} />
                            </button>
                            <button
                              onClick={() => setStmtCustomer(customer)}
                              title="Statement of Account"
                              style={{ padding: 6, borderRadius: 6, background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                            >
                              <FileText size={14} />
                            </button>
                            <button
                              onClick={() => openEdit(customer)}
                              title="Edit customer"
                              style={{ padding: 6, borderRadius: 6, background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              onClick={() => handleDelete(customer)}
                              title="Delete customer"
                              style={{ padding: 6, borderRadius: 6, background: 'transparent', border: 'none', color: 'var(--error)', cursor: 'pointer' }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* ── VIEW 2: CUSTOMER INSIGHTS ── */}
      {crmTab === 'insights' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
          {/* Highest-Value Customers */}
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <Sparkles size={16} color="var(--accent-light)" />
              <h2 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Highest-Value Customers</h2>
            </div>
            {insights.highestValue.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>No customer spending recorded yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {insights.highestValue.map((p) => {
                  const maxSpend = insights.highestValue[0]?.totalPurchases || 1;
                  const pct = Math.max(8, Math.round((p.totalPurchases / maxSpend) * 100));
                  return (
                    <div key={p.customer.id} onClick={() => openProfile(p)} style={{ cursor: 'pointer' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, gap: 8 }}>
                        <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>{p.customer.name}</span>
                        <span style={{ fontSize: 13.5, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: 'var(--accent-light)' }}>
                          {formatCurrency(p.totalPurchases)}
                        </span>
                      </div>
                      <div style={{ height: 6, borderRadius: 99, background: 'var(--bg-elevated)', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: 'linear-gradient(90deg, var(--accent-primary), #a855f7)', borderRadius: 99 }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Most Frequent Customers */}
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <Repeat size={16} color="#10b981" />
              <h2 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Most Frequent Customers</h2>
            </div>
            {insights.mostFrequent.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>No repeat purchases recorded yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {insights.mostFrequent.map((p) => (
                  <div
                    key={p.customer.id}
                    onClick={() => openProfile(p)}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                      padding: '10px 12px', borderRadius: 10, background: 'var(--bg-elevated)',
                      border: '1px solid var(--bg-border)', cursor: 'pointer',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>{p.customer.name}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        Total spend: {formatCurrency(p.totalPurchases)}
                      </div>
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 800, padding: '4px 10px', borderRadius: 99, background: 'rgba(16,185,129,0.12)', color: '#10b981' }}>
                      {p.purchaseCount} purchase{p.purchaseCount === 1 ? '' : 's'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Haven't Purchased Recently (30+ days) */}
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <Clock size={16} color="#f59e0b" />
              <h2 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Haven't Purchased Recently (30d+)</h2>
            </div>
            {insights.inactiveRecent.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>All customers have purchased within the last 30 days.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {insights.inactiveRecent.slice(0, 6).map((p) => (
                  <div
                    key={p.customer.id}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                      padding: '10px 12px', borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                    }}
                  >
                    <div onClick={() => openProfile(p)} style={{ cursor: 'pointer' }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>{p.customer.name}</div>
                      <div style={{ fontSize: 11.5, color: '#f59e0b' }}>
                        {p.lastPurchaseDate ? `Last bought ${p.daysSinceLastPurchase} days ago` : 'No purchases yet'}
                      </div>
                    </div>
                    <Button variant="secondary" size="sm" icon={<Bell size={12} />} onClick={() => openReminderModalFor(p, 'inactive_followup')}>
                      Remind
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Outstanding Balances to Collect */}
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <AlertTriangle size={16} color="var(--error)" />
              <h2 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Outstanding Balances</h2>
            </div>
            {insights.withOutstanding.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--success)', margin: 0 }}>All customer balances are fully settled.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {insights.withOutstanding.slice(0, 6).map((p) => (
                  <div
                    key={p.customer.id}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                      padding: '10px 12px', borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                    }}
                  >
                    <div onClick={() => openProfile(p)} style={{ cursor: 'pointer' }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>{p.customer.name}</div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--error)', fontFamily: 'Space Grotesk, sans-serif' }}>
                        Owes {formatCurrency(p.outstanding)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Button variant="secondary" size="sm" icon={<Bell size={12} />} onClick={() => openReminderModalFor(p, 'outstanding_balance')}>
                        Remind
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ── VIEW 3: FOLLOW-UP REMINDERS ── */}
      {crmTab === 'reminders' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
              <div>
                <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 2px' }}>Pending Follow-Up Reminders</h2>
                <p style={{ fontSize: 12.5, color: 'var(--text-muted)', margin: 0 }}>
                  Contact customers with outstanding balances or inactive accounts before they churn.
                </p>
              </div>
              <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => openReminderModalFor()} disabled={customers.length === 0}>
                New Reminder
              </Button>
            </div>

            {pendingReminders.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                <Bell size={30} color="var(--text-disabled)" style={{ margin: '0 auto 10px' }} />
                <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>No pending reminders</div>
                <p style={{ fontSize: 12.5, color: 'var(--text-muted)', margin: 0 }}>
                  Schedule a follow-up for any customer with an unpaid invoice or no recent purchase.
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {pendingReminders.map((rem) => {
                  const prof = customerMap.get(rem.customer_id);
                  const isOverdue = rem.due_date < todayStr;
                  const isToday = rem.due_date === todayStr;
                  return (
                    <div
                      key={rem.id}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12,
                        padding: '12px 14px', borderRadius: 10, background: 'var(--bg-elevated)',
                        border: `1px solid ${isOverdue ? 'rgba(239,68,68,0.35)' : 'var(--bg-border)'}`,
                      }}
                    >
                      <div style={{ minWidth: 200, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                          <span
                            onClick={() => prof && openProfile(prof)}
                            style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', cursor: prof ? 'pointer' : 'default' }}
                          >
                            {prof?.customer.name || 'Customer'}
                          </span>
                          <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: 'var(--accent-dim)', color: 'var(--accent-light)' }}>
                            {REMINDER_TYPE_LABELS[rem.reminder_type] || 'Follow-up'}
                          </span>
                          <span style={{
                            fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 99,
                            background: isOverdue ? 'rgba(239,68,68,0.14)' : isToday ? 'rgba(245,158,11,0.14)' : 'rgba(16,185,129,0.12)',
                            color: isOverdue ? 'var(--error)' : isToday ? '#f59e0b' : 'var(--success)',
                          }}>
                            {isOverdue ? `Overdue · ${formatDate(rem.due_date)}` : isToday ? 'Due Today' : formatDate(rem.due_date)}
                          </span>
                        </div>
                        {rem.note && <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{rem.note}</div>}
                        {prof && prof.outstanding > 0 && (
                          <div style={{ fontSize: 11.5, color: 'var(--error)', marginTop: 3, fontWeight: 600 }}>
                            Current balance due: {formatCurrency(prof.outstanding)}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {prof?.customer.phone && (
                          <Button
                            variant="secondary"
                            size="sm"
                            icon={<WhatsAppIcon size={13} />}
                            onClick={() =>
                              openWhatsAppMessage(
                                prof.customer.phone,
                                `Hello ${prof.customer.name}, ${rem.note || 'checking in from ' + (profile?.business_name || 'our team')}.`
                              )
                            }
                          >
                            WhatsApp
                          </Button>
                        )}
                        <Button variant="primary" size="sm" icon={<CheckCircle2 size={13} />} onClick={() => handleToggleReminder(rem)}>
                          Done
                        </Button>
                        <button
                          onClick={() => handleDeleteReminder(rem.id)}
                          title="Delete reminder"
                          style={{ padding: 6, borderRadius: 6, background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {completedReminders.length > 0 && (
            <Card>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-muted)', margin: '0 0 12px' }}>
                Completed ({completedReminders.length})
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {completedReminders.slice(0, 8).map((rem) => {
                  const prof = customerMap.get(rem.customer_id);
                  return (
                    <div key={rem.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', borderRadius: 8, background: 'var(--bg-elevated)', opacity: 0.75 }}>
                      <div style={{ fontSize: 12.5 }}>
                        <span style={{ fontWeight: 700, textDecoration: 'line-through' }}>{prof?.customer.name || 'Customer'}</span>
                        {rem.note && <span style={{ color: 'var(--text-muted)', marginLeft: 8 }}>— {rem.note}</span>}
                      </div>
                      <button
                        onClick={() => handleDeleteReminder(rem.id)}
                        style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4 }}
                        title="Remove"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ── CUSTOMER PROFILE MODAL ── */}
      <Modal
        open={!!selectedProfile}
        onClose={() => setSelectedCustomerId(null)}
        title={selectedProfile ? selectedProfile.customer.name : 'Customer Profile'}
        size="lg"
      >
        {selectedProfile && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Top Contact & Status Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, padding: 14, borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {selectedProfile.customer.company_name && (
                    <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {selectedProfile.customer.company_name}
                    </span>
                  )}
                  <select
                    value={selectedProfile.status}
                    onChange={(e) => handleQuickStatusChange(selectedProfile.customer.id, e.target.value as CustomerStatus)}
                    style={{
                      padding: '3px 10px', borderRadius: 99, fontSize: 11.5, fontWeight: 700,
                      background: STATUS_META[selectedProfile.status].bg,
                      color: STATUS_META[selectedProfile.status].color,
                      border: 'none', cursor: 'pointer', outline: 'none',
                    }}
                  >
                    <option value="active">Active</option>
                    <option value="vip">VIP</option>
                    <option value="lead">Lead</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  {selectedProfile.customer.email && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Mail size={12} /> {selectedProfile.customer.email}</span>
                  )}
                  {selectedProfile.customer.phone && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Phone size={12} /> {selectedProfile.customer.phone}</span>
                  )}
                  {selectedProfile.customer.address && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><MapPin size={12} /> {selectedProfile.customer.address}</span>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {selectedProfile.customer.phone && (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<WhatsAppIcon size={13} />}
                    onClick={() => openWhatsAppMessage(selectedProfile.customer.phone, `Hello ${selectedProfile.customer.name}, `)}
                  >
                    WhatsApp
                  </Button>
                )}
                <Button variant="secondary" size="sm" icon={<Bell size={13} />} onClick={() => openReminderModalFor(selectedProfile)}>
                  Remind
                </Button>
                <Button variant="secondary" size="sm" icon={<FileText size={13} />} onClick={() => setStmtCustomer(selectedProfile.customer)}>
                  Statement
                </Button>
                <Button variant="secondary" size="sm" icon={<Edit2 size={13} />} onClick={() => openEdit(selectedProfile.customer)}>
                  Edit
                </Button>
              </div>
            </div>

            {/* Payment Tracking Metrics */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
              <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Total Purchases</div>
                <div style={{ fontSize: 16, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', marginTop: 3 }}>{formatCurrency(selectedProfile.totalPurchases)}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{selectedProfile.purchaseCount} order{selectedProfile.purchaseCount === 1 ? '' : 's'}</div>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
                <div style={{ fontSize: 10.5, color: 'var(--success)', textTransform: 'uppercase', fontWeight: 600 }}>Amount Paid</div>
                <div style={{ fontSize: 16, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: 'var(--success)', marginTop: 3 }}>{formatCurrency(selectedProfile.totalPaid)}</div>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
                <div style={{ fontSize: 10.5, color: 'var(--error)', textTransform: 'uppercase', fontWeight: 600 }}>Outstanding</div>
                <div style={{ fontSize: 16, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: selectedProfile.outstanding > 0 ? 'var(--error)' : 'var(--success)', marginTop: 3 }}>
                  {formatCurrency(selectedProfile.outstanding)}
                </div>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Last Purchase</div>
                <div style={{ fontSize: 14, fontWeight: 700, marginTop: 4 }}>
                  {selectedProfile.lastPurchaseDate ? formatDate(selectedProfile.lastPurchaseDate) : 'None yet'}
                </div>
              </div>
            </div>

            {/* Editable Notes */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Customer Notes</label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <textarea
                  value={profileNotesDraft}
                  onChange={(e) => setProfileNotesDraft(e.target.value)}
                  rows={2}
                  placeholder="Add preferences, delivery notes, or follow-up details..."
                  style={{
                    flex: 1, padding: '8px 10px', borderRadius: 8, background: 'var(--bg-elevated)',
                    border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 13, resize: 'vertical', outline: 'none',
                  }}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  loading={savingNotes}
                  onClick={handleSaveProfileNotes}
                  disabled={profileNotesDraft.trim() === (selectedProfile.customer.notes || '').trim()}
                >
                  Save
                </Button>
              </div>
            </div>

            {/* Profile Sub-Tabs */}
            <div style={{ display: 'flex', gap: 6, borderBottom: '1px solid var(--bg-border)', paddingBottom: 8 }}>
              {[
                { id: 'activity' as ProfileModalTab, label: `Activity & Purchases (${selectedProfile.activity.length})` },
                { id: 'payments' as ProfileModalTab, label: `Payment History (${selectedProfile.paymentHistory.length})` },
                { id: 'reminders' as ProfileModalTab, label: `Reminders (${selectedProfile.pendingReminders.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setProfileTab(t.id)}
                  style={{
                    padding: '6px 12px', borderRadius: 8, fontSize: 12.5,
                    fontWeight: profileTab === t.id ? 700 : 500,
                    background: profileTab === t.id ? 'var(--accent-dim)' : 'transparent',
                    color: profileTab === t.id ? 'var(--accent-light)' : 'var(--text-secondary)',
                    border: 'none', cursor: 'pointer',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Profile Tab Body */}
            <div style={{ maxHeight: 280, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {profileTab === 'activity' && (
                selectedProfile.activity.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)', fontSize: 13 }}>
                    No invoices, sales, receipts, or payments linked to this customer yet.
                  </div>
                ) : (
                  selectedProfile.activity.map((item) => (
                    <div key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 12px', borderRadius: 9, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <div style={{
                          width: 30, height: 30, borderRadius: 8, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                          background: item.kind === 'payment' ? 'rgba(16,185,129,0.14)' : item.kind === 'credit_note' ? 'rgba(245,158,11,0.14)' : 'var(--accent-dim)',
                          color: item.kind === 'payment' ? '#10b981' : item.kind === 'credit_note' ? '#f59e0b' : 'var(--accent-light)',
                        }}>
                          {item.kind === 'payment' ? <CreditCard size={14} /> : item.kind === 'receipt' ? <ReceiptIcon size={14} /> : item.kind === 'sale' ? <ArrowUpRight size={14} /> : <FileText size={14} />}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>{item.title}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {formatDate(item.date)} · {item.subtitle}
                          </div>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{
                          fontSize: 13.5, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif',
                          color: item.kind === 'payment' ? 'var(--success)' : 'var(--text-primary)',
                        }}>
                          {formatCurrency(item.amount)}
                        </div>
                        {item.status && (
                          <div style={{ fontSize: 10.5, textTransform: 'capitalize', color: 'var(--text-muted)' }}>{item.status}</div>
                        )}
                      </div>
                    </div>
                  ))
                )
              )}

              {profileTab === 'payments' && (
                selectedProfile.paymentHistory.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)', fontSize: 13 }}>
                    No payments recorded for this customer yet.
                  </div>
                ) : (
                  selectedProfile.paymentHistory.map((item) => (
                    <div key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 9, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700 }}>{item.title}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{formatDate(item.date)} · {item.subtitle}</div>
                      </div>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--success)', fontFamily: 'Space Grotesk, sans-serif' }}>
                        +{formatCurrency(item.amount)}
                      </div>
                    </div>
                  ))
                )
              )}

              {profileTab === 'reminders' && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 4 }}>
                    <Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={() => openReminderModalFor(selectedProfile)}>
                      Add Reminder
                    </Button>
                  </div>
                  {selectedProfile.reminders.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)', fontSize: 13 }}>
                      No follow-up reminders set for {selectedProfile.customer.name}.
                    </div>
                  ) : (
                    selectedProfile.reminders.map((rem) => (
                      <div key={rem.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 12px', borderRadius: 9, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', opacity: rem.status === 'completed' ? 0.65 : 1 }}>
                        <div>
                          <div style={{ fontSize: 12.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Calendar size={12} /> {formatDate(rem.due_date)} · {REMINDER_TYPE_LABELS[rem.reminder_type]}
                          </div>
                          {rem.note && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{rem.note}</div>}
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <Button variant="secondary" size="sm" onClick={() => handleToggleReminder(rem)}>
                            {rem.status === 'completed' ? 'Reopen' : 'Done'}
                          </Button>
                          <button onClick={() => handleDeleteReminder(rem.id)} style={{ background: 'none', border: 'none', color: 'var(--error)', cursor: 'pointer', padding: 4 }}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* ── ADD / EDIT CUSTOMER MODAL ── */}
      <Modal open={showModal} onClose={() => setShowModal(false)} title={editingCustomer ? 'Edit Customer' : 'Add Customer'}>
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Input label="Customer Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Chinedu Okafor" required />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <Input label="Company Name (optional)" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} placeholder="e.g. Okafor Logistics Ltd" />
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Customer Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as CustomerStatus })}
                style={{
                  width: '100%', padding: '10px 12px', borderRadius: 10, background: 'var(--bg-elevated)',
                  border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 13.5, outline: 'none', boxSizing: 'border-box',
                }}
              >
                <option value="active">Active</option>
                <option value="vip">VIP</option>
                <option value="lead">Lead</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="client@company.com" />
            <Input label="Phone / WhatsApp" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Enter phone number" />
          </div>
          <Input label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Office or billing address" />
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Notes (optional)</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              rows={2}
              placeholder="Preferences, delivery instructions, or relationship notes..."
              style={{
                width: '100%', padding: '9px 12px', borderRadius: 10, background: 'var(--bg-elevated)',
                border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 13, resize: 'vertical', outline: 'none', boxSizing: 'border-box',
              }}
            />
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 6 }}>
            <Button variant="secondary" type="button" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={saving}>{editingCustomer ? 'Save Changes' : 'Add Customer'}</Button>
          </div>
        </form>
      </Modal>

      {/* ── SET FOLLOW-UP REMINDER MODAL ── */}
      <Modal open={showReminderModal} onClose={() => setShowReminderModal(false)} title="Set Follow-Up Reminder">
        <form onSubmit={handleCreateReminder} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Customer</label>
            <select
              value={reminderForm.customer_id}
              onChange={(e) => setReminderForm({ ...reminderForm, customer_id: e.target.value })}
              required
              style={{
                width: '100%', padding: '10px 12px', borderRadius: 10, background: 'var(--bg-elevated)',
                border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 13.5, outline: 'none',
              }}
            >
              <option value="">Select customer...</option>
              {allProfiles.map((p) => (
                <option key={p.customer.id} value={p.customer.id}>
                  {p.customer.name}{p.outstanding > 0 ? ` — Owes ${formatCurrency(p.outstanding)}` : p.isInactive ? ' — Inactive' : ''}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Reminder Type</label>
              <select
                value={reminderForm.reminder_type}
                onChange={(e) => setReminderForm({ ...reminderForm, reminder_type: e.target.value as ReminderType })}
                style={{
                  width: '100%', padding: '10px 12px', borderRadius: 10, background: 'var(--bg-elevated)',
                  border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 13.5, outline: 'none',
                }}
              >
                <option value="outstanding_balance">Outstanding Balance</option>
                <option value="inactive_followup">Inactive Customer Check-in</option>
                <option value="general">General Follow-up</option>
              </select>
            </div>
            <Input
              label="Follow-Up Date"
              type="date"
              value={reminderForm.due_date}
              onChange={(e) => setReminderForm({ ...reminderForm, due_date: e.target.value })}
              required
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Reminder Note</label>
            <textarea
              value={reminderForm.note}
              onChange={(e) => setReminderForm({ ...reminderForm, note: e.target.value })}
              rows={2}
              placeholder="e.g. Call to confirm invoice payment or share new stock list"
              style={{
                width: '100%', padding: '9px 12px', borderRadius: 10, background: 'var(--bg-elevated)',
                border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 13, resize: 'vertical', outline: 'none', boxSizing: 'border-box',
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 6 }}>
            <Button variant="secondary" type="button" onClick={() => setShowReminderModal(false)}>Cancel</Button>
            <Button variant="primary" type="submit" loading={savingReminder}>Save Reminder</Button>
          </div>
        </form>
      </Modal>

      {/* ── STATEMENT OF ACCOUNT MODAL (Existing Functionality Preserved) ── */}
      <Modal open={!!stmtCustomer} onClose={() => setStmtCustomer(null)} title={`Statement of Account — ${stmtCustomer?.name || ''}`} size="lg">
        {stmtCustomer && activeStatement && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 140 }}>
                <Input label="From Date" type="date" value={stmtStart} onChange={(e) => setStmtStart(e.target.value)} />
              </div>
              <div style={{ flex: 1, minWidth: 140 }}>
                <Input label="To Date" type="date" value={stmtEnd} onChange={(e) => setStmtEnd(e.target.value)} />
              </div>
              <Button
                variant="primary"
                icon={<Printer size={14} />}
                onClick={() =>
                  openPrintableStatement({
                    businessName: profile?.business_name || profile?.full_name || 'ROVA Business',
                    businessAddress: profile?.address || '',
                    businessPhone: profile?.phone || '',
                    customer: stmtCustomer,
                    startDate: stmtStart,
                    endDate: stmtEnd,
                    statement: activeStatement,
                  })
                }
              >
                Print / PDF
              </Button>
              <Button variant="secondary" icon={<Share2 size={14} />} onClick={handleShareStatement}>
                Share
              </Button>
            </div>

            {/* Summary Strip */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
              <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Opening</div>
                <div style={{ fontSize: 15, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif', marginTop: 2 }}>{formatCurrency(activeStatement.openingBalance)}</div>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Billed</div>
                <div style={{ fontSize: 15, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif', marginTop: 2 }}>{formatCurrency(activeStatement.totalBilled)}</div>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
                <div style={{ fontSize: 10.5, color: 'var(--success)', textTransform: 'uppercase' }}>Paid &amp; Credited</div>
                <div style={{ fontSize: 15, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif', color: 'var(--success)', marginTop: 2 }}>
                  {formatCurrency(activeStatement.totalPaid + activeStatement.totalCredited)}
                </div>
              </div>
              <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
                <div style={{ fontSize: 10.5, color: 'var(--error)', textTransform: 'uppercase' }}>Closing Due</div>
                <div style={{ fontSize: 15, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: activeStatement.closingBalance > 0 ? 'var(--error)' : 'var(--success)', marginTop: 2 }}>
                  {formatCurrency(activeStatement.closingBalance)}
                </div>
              </div>
            </div>

            {/* Statement Lines */}
            <div style={{ maxHeight: 320, overflowY: 'auto', border: '1px solid var(--bg-border)', borderRadius: 10 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead>
                  <tr style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--bg-border)' }}>
                    <th style={{ padding: '8px 10px', textAlign: 'left' }}>Date</th>
                    <th style={{ padding: '8px 10px', textAlign: 'left' }}>Type</th>
                    <th style={{ padding: '8px 10px', textAlign: 'left' }}>Reference</th>
                    <th style={{ padding: '8px 10px', textAlign: 'right' }}>Debit</th>
                    <th style={{ padding: '8px 10px', textAlign: 'right' }}>Credit</th>
                    <th style={{ padding: '8px 10px', textAlign: 'right' }}>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {activeStatement.lines.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)' }}>
                        No invoices, payments, or credit notes in this date range.
                      </td>
                    </tr>
                  ) : (
                    activeStatement.lines.map((line, i) => (
                      <tr key={i} style={{ borderTop: '1px solid var(--bg-border)' }}>
                        <td style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>{formatDate(line.date)}</td>
                        <td style={{ padding: '8px 10px', fontWeight: 600 }}>{line.type}</td>
                        <td style={{ padding: '8px 10px' }}>{line.reference}</td>
                        <td style={{ padding: '8px 10px', textAlign: 'right' }}>{line.debit > 0 ? formatCurrency(line.debit) : '—'}</td>
                        <td style={{ padding: '8px 10px', textAlign: 'right', color: 'var(--success)' }}>{line.credit > 0 ? formatCurrency(line.credit) : '—'}</td>
                        <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 700 }}>{formatCurrency(line.runningBalance)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
