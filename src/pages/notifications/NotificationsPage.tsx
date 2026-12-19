import { useEffect, useState } from 'react';
import { Bell, CheckCheck, Trash2, TriangleAlert as AlertTriangle, CircleCheck as CheckCircle, Circle as XCircle, Package, FileText, CreditCard, Calendar, Zap, RefreshCw, MessageCircle, Clock } from 'lucide-react';
import {
  type TransactionReminderConfig,
  DEFAULT_REMINDER_CONFIG,
  getReminderConfig,
  formatTimeDisplay,
} from '../../lib/transactionReminder';
import TransactionReminderModal from '../../components/TransactionReminderModal';
import { supabase, type Notification, type Transaction, type InventoryItem, type Invoice } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { formatDate, formatCurrency } from '../../lib/format';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';

const TYPE_META: Record<Notification['type'], { icon: React.ElementType; color: string; label: string }> = {
  payment_reminder: { icon: CreditCard, color: 'var(--warning)', label: 'Payment Reminder' },
  tax_deadline: { icon: Calendar, color: 'var(--error)', label: 'Tax Deadline' },
  low_stock: { icon: Package, color: 'var(--warning)', label: 'Low Stock' },
  cash_warning: { icon: AlertTriangle, color: 'var(--error)', label: 'Cash Warning' },
  invoice_due: { icon: FileText, color: 'var(--warning)', label: 'Invoice Due' },
  payroll: { icon: CreditCard, color: 'var(--accent-light)', label: 'Payroll' },
  info: { icon: Clock, color: 'var(--accent-light)', label: 'Reminder' },
  success: { icon: CheckCircle, color: 'var(--success)', label: 'Success' },
  error: { icon: XCircle, color: 'var(--error)', label: 'Error' },
  ai_clarification: { icon: MessageCircle, color: 'var(--accent-light)', label: 'Clarification' },
};

const SEVERITY_BG: Record<Notification['severity'], string> = {
  info: 'var(--bg-card)',
  warning: 'var(--warning-dim)',
  critical: 'var(--error-dim)',
  success: 'var(--success-dim)',
};

const SEVERITY_BORDER: Record<Notification['severity'], string> = {
  info: 'var(--bg-border)',
  warning: 'rgba(245,158,11,0.2)',
  critical: 'rgba(239,68,68,0.2)',
  success: 'rgba(34,197,94,0.2)',
};

export default function NotificationsPage() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [reminderConfig, setReminderConfig] = useState<TransactionReminderConfig>(() =>
    user ? getReminderConfig(user.id) : DEFAULT_REMINDER_CONFIG
  );

  useEffect(() => {
    if (user) {
      setReminderConfig(getReminderConfig(user.id));
    }
    const handleReminderUpdated = (e: any) => {
      if (e.detail) setReminderConfig(e.detail);
    };
    window.addEventListener('rova-reminder-settings-updated', handleReminderUpdated);
    return () => window.removeEventListener('rova-reminder-settings-updated', handleReminderUpdated);
  }, [user?.id]);

  useEffect(() => {
    if (!user) return;
    loadNotifications();

    const handleUpdate = () => {
      loadNotifications();
    };
    window.addEventListener('unread-notifications-updated', handleUpdate);
    return () => {
      window.removeEventListener('unread-notifications-updated', handleUpdate);
    };
  }, [user?.id]);

  async function loadNotifications() {
    setLoading(true);
    try {
      const [notifsRes, clarsRes] = await Promise.all([
        supabase
          .from('notifications')
          .select('id, user_id, title, message, type, is_read, is_dismissed, created_at, metadata')
          .eq('user_id', user!.id)
          .eq('is_dismissed', false)
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('ai_pending_clarifications')
          .select('id, user_id, notification_id, status, ai_question, original_description, suggested_category, suggested_amount, suggested_quantity, created_at, transaction_id')
          .eq('user_id', user!.id)
          .eq('status', 'pending')
          .order('created_at', { ascending: false })
          .limit(50)
      ]);

      const dbNotifs = notifsRes.data || [];
      const dbClars = clarsRes.data || [];

      // Read read clarification IDs from localStorage
      const readClarIds = JSON.parse(localStorage.getItem('read_clarifications') || '[]');

      // Map clarifications to virtual notification objects if they don't already have one in notifications
      const clarificationNotifs = dbClars.map(clar => {
        const hasNotification = dbNotifs.some(n => n.id === clar.notification_id);
        if (hasNotification) return null;

        const isRead = readClarIds.includes(clar.id);

        return {
          id: `clar-${clar.id}`,
          user_id: user!.id,
          type: 'ai_clarification' as const,
          severity: 'info' as const,
          title: 'Transaction needs your input',
          body: clar.ai_question || `Please clarify the intent for transaction "${clar.original_description}".`,
          action_url: '/app/assistant',
          action_label: 'Clarify',
          is_read: isRead,
          is_dismissed: false,
          created_at: clar.created_at,
          clarification_id: clar.id
        };
      }).filter(Boolean) as any[];

      const combined = [...dbNotifs, ...clarificationNotifs].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      setNotifications(combined);
    } catch (err) {
      console.error('Error loading notifications:', err);
    } finally {
      setLoading(false);
    }
  }

  async function generateSmartNotifications() {
    setGenerating(true);
    const now = new Date();
    const toInsert: Omit<Notification, 'id' | 'created_at'>[] = [];

    const [txRes, inventoryRes, invoicesRes, agreementsRes, billsRes] = await Promise.all([
      supabase.from('transactions').select('*').eq('user_id', user!.id).order('date', { ascending: false }).limit(100),
      supabase.from('inventory_items').select('*').eq('user_id', user!.id).eq('status', 'active'),
      supabase.from('invoices').select('*').eq('user_id', user!.id).in('status', ['sent', 'overdue']),
      supabase.from('service_agreements').select('*, worker:external_workers(*), contractor_payments(amount)').eq('user_id', user!.id).in('status', ['active']),
      supabase.from('bills').select('*, bill_payments(*)').eq('user_id', user!.id).in('status', ['unpaid', 'partially_paid', 'overdue']),
    ]);

    const txs: Transaction[] = txRes.data || [];
    const items: InventoryItem[] = inventoryRes.data || [];
    const invoices: Invoice[] = invoicesRes.data || [];
    const agreements = (agreementsRes.data || []) as any[];

    const thisMonth = now.getMonth();
    const thisYear = now.getFullYear();
    const thisMonthTx = txs.filter(t => {
      const d = new Date(t.date);
      return d.getMonth() === thisMonth && d.getFullYear() === thisYear;
    });
    const income = thisMonthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expenses = thisMonthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

    if (expenses > income && income > 0) {
      toInsert.push({
        user_id: user!.id, type: 'cash_warning', severity: 'critical',
        title: 'Spending exceeds income this month',
        body: `Your expenses (${formatCurrency(expenses)}) exceed income (${formatCurrency(income)}) this month. Cash flow is negative.`,
        action_url: '/transactions', action_label: 'Review Transactions',
        is_read: false, is_dismissed: false, scheduled_for: null,
      });
    }

    items.filter(i => i.current_stock <= i.reorder_level && i.current_stock >= 0).forEach(item => {
      const severity = item.current_stock === 0 ? 'critical' : 'warning';
      toInsert.push({
        user_id: user!.id, type: 'low_stock', severity,
        title: item.current_stock === 0 ? `Out of stock: ${item.name}` : `Low stock: ${item.name}`,
        body: item.current_stock === 0
          ? `${item.name} is out of stock. Reorder immediately.`
          : `${item.name} has only ${item.current_stock} ${item.unit} left (reorder level: ${item.reorder_level}).`,
        action_url: '/inventory', action_label: 'View Inventory',
        is_read: false, is_dismissed: false, scheduled_for: null,
      });
    });

    invoices.forEach(inv => {
      const due = new Date(inv.due_date);
      const daysOverdue = Math.floor((now.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
      if (daysOverdue > 0) {
        toInsert.push({
          user_id: user!.id, type: 'invoice_due', severity: 'critical',
          title: `Invoice overdue: ${inv.client_name}`,
          body: `Invoice #${inv.invoice_number} for ${formatCurrency(inv.total)} was due ${daysOverdue} day${daysOverdue > 1 ? 's' : ''} ago.`,
          action_url: '/invoices', action_label: 'View Invoice',
          is_read: false, is_dismissed: false, scheduled_for: null,
        });
      } else if (daysOverdue > -7) {
        toInsert.push({
          user_id: user!.id, type: 'payment_reminder', severity: 'warning',
          title: `Invoice due soon: ${inv.client_name}`,
          body: `Invoice #${inv.invoice_number} for ${formatCurrency(inv.total)} is due on ${formatDate(inv.due_date)}.`,
          action_url: '/invoices', action_label: 'View Invoice',
          is_read: false, is_dismissed: false, scheduled_for: null,
        });
      }
    });

    const bills = billsRes.data || [];
    bills.forEach(bill => {
      const paymentsTotal = (bill.bill_payments || []).reduce((sum: number, p: any) => sum + Number(p.amount), 0);
      const outstanding = Number(bill.amount) - paymentsTotal;
      if (outstanding > 0) {
        const due = new Date(bill.due_date);
        const daysOverdue = Math.floor((now.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
        if (daysOverdue > 0) {
          toInsert.push({
            user_id: user!.id, type: 'payment_reminder', severity: 'critical',
            title: `Bill overdue: ${bill.vendor}`,
            body: `Bill #${bill.bill_number} for ${formatCurrency(bill.amount)} was due ${daysOverdue} day${daysOverdue > 1 ? 's' : ''} ago. Outstanding: ${formatCurrency(outstanding)}.`,
            action_url: '/app/bills', action_label: 'View Bills',
            is_read: false, is_dismissed: false, scheduled_for: null,
          });
        } else if (daysOverdue > -7) {
          toInsert.push({
            user_id: user!.id, type: 'payment_reminder', severity: 'warning',
            title: `Bill due soon: ${bill.vendor}`,
            body: `Bill #${bill.bill_number} for ${formatCurrency(bill.amount)} is due on ${formatDate(bill.due_date)}. Outstanding: ${formatCurrency(outstanding)}.`,
            action_url: '/app/bills', action_label: 'View Bills',
            is_read: false, is_dismissed: false, scheduled_for: null,
          });
        }
      }
    });

    agreements.forEach(agreement => {
      const totalPaid = (agreement.contractor_payments || []).reduce((sum: number, p: any) => sum + Number(p.amount), 0);
      const outstanding = Number(agreement.agreed_amount) - totalPaid;
      if (outstanding > 0) {
        const due = new Date(agreement.due_date);
        const daysOverdue = Math.floor((now.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
        const workerName = agreement.worker?.name || 'External Contractor';
        if (daysOverdue > 0) {
          toInsert.push({
            user_id: user!.id, type: 'payment_reminder', severity: 'critical',
            title: `Service payment overdue: ${workerName}`,
            body: `Service "${agreement.title}" has an outstanding balance of ${formatCurrency(outstanding)} and was due ${daysOverdue} day${daysOverdue > 1 ? 's' : ''} ago.`,
            action_url: '/payroll', action_label: 'View Contractors',
            is_read: false, is_dismissed: false, scheduled_for: null,
          });
        } else if (daysOverdue > -7) {
          toInsert.push({
            user_id: user!.id, type: 'payment_reminder', severity: 'warning',
            title: `Service due soon: ${workerName}`,
            body: `Service "${agreement.title}" is due on ${formatDate(agreement.due_date)} with an outstanding balance of ${formatCurrency(outstanding)}.`,
            action_url: '/payroll', action_label: 'View Contractors',
            is_read: false, is_dismissed: false, scheduled_for: null,
          });
        } else {
          toInsert.push({
            user_id: user!.id, type: 'payment_reminder', severity: 'info',
            title: `Outstanding balance: ${workerName}`,
            body: `Service "${agreement.title}" has an outstanding balance of ${formatCurrency(outstanding)}.`,
            action_url: '/payroll', action_label: 'View Contractors',
            is_read: false, is_dismissed: false, scheduled_for: null,
          });
        }
      }
    });

    const vatMonth = now.getMonth() + 1;
    const vatDue = new Date(thisYear, vatMonth, 21);
    const daysToVat = Math.floor((vatDue.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (daysToVat >= 0 && daysToVat <= 14) {
      toInsert.push({
        user_id: user!.id, type: 'tax_deadline', severity: daysToVat <= 7 ? 'critical' : 'warning',
        title: `VAT return due in ${daysToVat} day${daysToVat !== 1 ? 's' : ''}`,
        body: `Your monthly VAT return is due on ${vatDue.toLocaleDateString('en-NG', { day: 'numeric', month: 'long' })}. Make sure your records are up to date.`,
        action_url: '/tax', action_label: 'View Tax',
        is_read: false, is_dismissed: false, scheduled_for: null,
      });
    }

    if (toInsert.length > 0) {
      await supabase.from('notifications').insert(toInsert);
    }

    await loadNotifications();
    setGenerating(false);
  }

  async function markRead(id: string) {
    if (id.startsWith('clar-')) {
      const clarId = id.replace('clar-', '');
      const readClarIds = JSON.parse(localStorage.getItem('read_clarifications') || '[]');
      if (!readClarIds.includes(clarId)) {
        readClarIds.push(clarId);
        localStorage.setItem('read_clarifications', JSON.stringify(readClarIds));
      }
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    } else {
      await supabase.from('notifications').update({ is_read: true }).eq('id', id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    }
    window.dispatchEvent(new Event('unread-notifications-updated'));
  }

  async function dismiss(id: string) {
    if (id.startsWith('clar-')) {
      const clarId = id.replace('clar-', '');
      await supabase
        .from('ai_pending_clarifications')
        .update({ status: 'dismissed' })
        .eq('id', clarId);
    } else {
      await supabase.from('notifications').update({ is_dismissed: true }).eq('id', id);
    }
    setNotifications(prev => prev.filter(n => n.id !== id));
    window.dispatchEvent(new Event('unread-notifications-updated'));
  }

  async function markAllRead() {
    await supabase.from('notifications').update({ is_read: true }).eq('user_id', user!.id).eq('is_read', false);
    
    // Save all pending virtual notifications to localStorage read list
    const pendingVirtuals = notifications.filter(n => n.id.startsWith('clar-') && !n.is_read);
    const readClarIds = JSON.parse(localStorage.getItem('read_clarifications') || '[]');
    pendingVirtuals.forEach(n => {
      const clarId = n.id.replace('clar-', '');
      if (!readClarIds.includes(clarId)) {
        readClarIds.push(clarId);
      }
    });
    localStorage.setItem('read_clarifications', JSON.stringify(readClarIds));

    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    window.dispatchEvent(new Event('unread-notifications-updated'));
  }

  async function clearAll() {
    if (!confirm('Clear all notifications?')) return;
    await Promise.all([
      supabase.from('notifications').update({ is_dismissed: true }).eq('user_id', user!.id),
      supabase.from('ai_pending_clarifications').update({ status: 'dismissed' }).eq('user_id', user!.id).eq('status', 'pending')
    ]);
    setNotifications([]);
    window.dispatchEvent(new Event('unread-notifications-updated'));
  }

  const filtered = notifications.filter(n => filter === 'all' || !n.is_read);
  const unreadCount = notifications.filter(n => !n.is_read).length;
  const urgentCount = notifications.filter(n => !n.is_read && (n.severity === 'critical' || n.severity === 'warning')).length;

  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: 960, margin: '0 auto', animation: 'fadeIn 0.3s ease' }}>
      {/* Premium Header */}
      <div style={{ marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 15 }}>
          <div style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            boxShadow: '0 8px 22px rgba(102, 45, 145, 0.32)',
            flexShrink: 0,
          }}>
            <Bell size={22} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 3 }}>
              <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0, letterSpacing: '-0.025em', color: 'var(--text-primary)' }}>
                Reminders &amp; Alerts
              </h1>
              {unreadCount > 0 && (
                <span style={{
                  padding: '3px 10px',
                  borderRadius: 'var(--radius-full)',
                  background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
                  color: 'white',
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.02em',
                }}>
                  {unreadCount} unread
                </span>
              )}
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: 13.5, margin: 0 }}>
              Real-time cash flow warnings, tax deadlines, overdue invoices, and daily bookkeeping reminders
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button
            variant="secondary"
            icon={<RefreshCw size={13} style={{ animation: generating ? 'spin 0.8s linear infinite' : 'none' }} />}
            onClick={generateSmartNotifications}
          >
            {generating ? 'Scanning...' : 'Scan Now'}
          </Button>
          {unreadCount > 0 && (
            <Button variant="secondary" icon={<CheckCheck size={13} />} onClick={markAllRead}>
              Mark All Read
            </Button>
          )}
        </div>
      </div>

      {/* Executive Summary Strip */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
        gap: 14,
        marginBottom: 24,
      }}>
        {/* Schedule Control Card */}
        <div
          onClick={() => setShowReminderModal(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && setShowReminderModal(true)}
          style={{
            padding: '16px 18px',
            borderRadius: 14,
            background: 'linear-gradient(135deg, var(--bg-elevated) 0%, rgba(124, 58, 237, 0.08) 100%)',
            border: '1px solid var(--accent-border)',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 10,
          }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.transform = 'none'; }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
              Daily Push Schedule
            </span>
            <Badge variant={reminderConfig.enabled ? 'success' : 'default'}>
              {reminderConfig.enabled ? 'Active' : 'Paused'}
            </Badge>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em', fontFamily: 'Space Grotesk, sans-serif' }}>
              {formatTimeDisplay(reminderConfig.time)}
            </span>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-light)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Clock size={12} /> Configure →
            </span>
          </div>
        </div>

        {/* Unread & Priority Card */}
        <div
          style={{
            padding: '16px 18px',
            borderRadius: 14,
            background: 'var(--bg-card)',
            border: '1px solid var(--bg-border)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
              Action Queue
            </span>
            {urgentCount > 0 ? (
              <Badge variant="warning">{urgentCount} priority</Badge>
            ) : (
              <Badge variant="success">All clear</Badge>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'Space Grotesk, sans-serif' }}>
              {unreadCount}
            </span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              of {notifications.length} total alert{notifications.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {/* Smart Monitor Card */}
        <div
          style={{
            padding: '16px 18px',
            borderRadius: 14,
            background: 'var(--bg-card)',
            border: '1px solid var(--bg-border)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
              Smart Monitoring
            </span>
            <Zap size={14} color="var(--accent-light)" />
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
            Watches overdue invoices, low stock, cash runway &amp; Nigerian tax deadlines automatically.
          </div>
        </div>
      </div>

      {/* Filter & Actions Toolbar */}
      <div style={{
        display: 'flex',
        gap: 10,
        marginBottom: 16,
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        paddingBottom: 12,
        borderBottom: '1px solid var(--bg-border)',
      }}>
        <div style={{
          display: 'inline-flex',
          padding: 3,
          borderRadius: 10,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--bg-border)',
          gap: 2,
        }}>
          {(['all', 'unread'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{
                padding: '6px 14px',
                borderRadius: 8,
                fontSize: 12.5,
                fontWeight: 600,
                background: filter === f ? 'var(--accent-primary)' : 'transparent',
                color: filter === f ? 'white' : 'var(--text-secondary)',
                border: 'none',
                transition: 'all 0.15s',
                cursor: 'pointer',
              }}
            >
              {f === 'all' ? `All (${notifications.length})` : `Unread (${unreadCount})`}
            </button>
          ))}
        </div>
        {notifications.length > 0 && (
          <button
            onClick={clearAll}
            style={{
              fontSize: 12,
              fontWeight: 500,
              color: 'var(--text-muted)',
              padding: '5px 10px',
              borderRadius: 8,
              transition: 'all 0.15s',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLElement).style.color = 'var(--error)';
              (e.currentTarget as HTMLElement).style.background = 'var(--error-dim)';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)';
              (e.currentTarget as HTMLElement).style.background = 'transparent';
            }}
          >
            Clear all
          </button>
        )}
      </div>

      {loading ? (
        <div>{[1,2,3,4].map(i => <div key={i} className="skeleton" style={{ height: 84, borderRadius: 14, marginBottom: 10 }} />)}</div>
      ) : filtered.length === 0 ? (
        <Card style={{ borderRadius: 16 }}>
          <div style={{ textAlign: 'center', padding: '56px 20px' }}>
            <div style={{
              width: 60,
              height: 60,
              borderRadius: 18,
              background: 'linear-gradient(135deg, var(--accent-dim), rgba(124, 58, 237, 0.08))',
              border: '1px solid var(--accent-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
            }}>
              <Bell size={26} color="var(--accent-light)" />
            </div>
            <p style={{ color: 'var(--text-primary)', fontSize: 16, fontWeight: 700, margin: '0 0 6px' }}>
              {filter === 'unread' ? 'You are all caught up' : 'No alerts right now'}
            </p>
            <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: '0 auto 20px', maxWidth: 380, lineHeight: 1.55 }}>
              {filter === 'unread'
                ? 'Every notification has been reviewed. Your daily push reminder will keep you updated automatically.'
                : 'Run a live scan to check for overdue invoices, low stock, cash warnings, and upcoming tax deadlines.'}
            </p>
            <div style={{ display: 'inline-flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Button variant="primary" icon={<RefreshCw size={13} />} onClick={generateSmartNotifications}>
                Scan for Alerts
              </Button>
              <Button variant="secondary" icon={<Clock size={13} />} onClick={() => setShowReminderModal(true)}>
                Reminder Schedule
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.map(notif => {
            const meta = TYPE_META[notif.type] ?? TYPE_META['info'];
            const Icon = meta.icon;
            const isAiClarification = notif.type === 'ai_clarification';

            return (
              <div key={notif.id}
                onClick={() => !notif.is_read && markRead(notif.id)}
                style={{
                  padding: '18px 20px',
                  borderRadius: 14,
                  background: isAiClarification
                    ? 'rgba(168,85,247,0.06)'
                    : notif.is_read ? 'var(--bg-card)' : SEVERITY_BG[notif.severity],
                  border: isAiClarification
                    ? '1px solid rgba(168,85,247,0.25)'
                    : `1px solid ${notif.is_read ? 'var(--bg-border)' : SEVERITY_BORDER[notif.severity]}`,
                  borderLeft: !notif.is_read ? `3px solid ${meta.color}` : undefined,
                  display: 'flex', gap: 15, alignItems: 'flex-start',
                  cursor: notif.is_read ? 'default' : 'pointer',
                  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  animation: 'fadeIn 0.25s ease',
                  position: 'relative',
                  boxShadow: notif.is_read ? 'none' : 'var(--shadow-sm)',
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.borderColor = 'var(--accent-border)';
                  (e.currentTarget as HTMLElement).style.transform = 'translateY(-1px)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.borderColor = isAiClarification
                    ? 'rgba(168,85,247,0.25)'
                    : (notif.is_read ? 'var(--bg-border)' : SEVERITY_BORDER[notif.severity]);
                  (e.currentTarget as HTMLElement).style.transform = 'none';
                }}
              >
                {!notif.is_read && (
                  <div style={{ position: 'absolute', top: 18, right: 42, width: 8, height: 8, borderRadius: '50%', background: meta.color, boxShadow: `0 0 8px ${meta.color}` }} />
                )}

                {/* Icon */}
                <div style={{
                  width: 38, height: 38, borderRadius: 11, flexShrink: 0,
                  background: isAiClarification ? 'var(--accent-dim)' : notif.is_read ? 'var(--bg-elevated)' : `${meta.color}18`,
                  border: isAiClarification ? '1px solid var(--accent-border)' : `1px solid ${notif.is_read ? 'var(--bg-border)' : `${meta.color}38`}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Icon size={17} color={meta.color} />
                </div>

                {/* Content */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 14, fontWeight: notif.is_read ? 600 : 700, color: 'var(--text-primary)' }}>
                      {notif.title}
                    </span>
                    <Badge variant={isAiClarification ? 'purple' : notif.severity === 'critical' ? 'error' : notif.severity === 'warning' ? 'warning' : notif.severity === 'success' ? 'success' : 'purple'}>
                      {meta.label}
                    </Badge>
                  </div>
                  <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55, margin: 0 }}>{notif.body}</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 10 }}>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {new Date(notif.created_at).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </span>
                    {isAiClarification ? (
                      <a
                        href="/app/assistant"
                        onClick={e => { e.stopPropagation(); markRead(notif.id); }}
                        style={{
                          fontSize: 12.5, color: 'var(--accent-light)', fontWeight: 600,
                          textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4,
                        }}
                        onMouseEnter={e => (e.currentTarget as HTMLElement).style.textDecoration = 'underline'}
                        onMouseLeave={e => (e.currentTarget as HTMLElement).style.textDecoration = 'none'}
                      >
                        <MessageCircle size={12} />
                        Clarify in Assistant →
                      </a>
                    ) : notif.action_label && notif.action_url ? (
                      <a href={notif.action_url} onClick={e => e.stopPropagation()}
                        style={{ fontSize: 12.5, color: meta.color, fontWeight: 600, textDecoration: 'none' }}
                        onMouseEnter={e => (e.currentTarget as HTMLElement).style.textDecoration = 'underline'}
                        onMouseLeave={e => (e.currentTarget as HTMLElement).style.textDecoration = 'none'}
                      >
                        {notif.action_label} →
                      </a>
                    ) : null}
                  </div>
                </div>

                {/* Dismiss */}
                <button onClick={e => { e.stopPropagation(); dismiss(notif.id); }}
                  aria-label="Dismiss notification"
                  style={{ padding: 6, borderRadius: 8, color: 'var(--text-muted)', transition: 'all 0.15s', flexShrink: 0 }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
                ><Trash2 size={14} /></button>
              </div>
            );
          })}
        </div>
      )}

      {user && (
        <TransactionReminderModal
          isOpen={showReminderModal}
          onClose={() => setShowReminderModal(false)}
          userId={user.id}
          onSaved={cfg => setReminderConfig(cfg)}
        />
      )}
    </div>
  );
}
