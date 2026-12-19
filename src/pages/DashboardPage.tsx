import WhatsAppIcon from '../components/ui/WhatsAppIcon';
import { useEffect, useState, useMemo } from 'react';
import { 
  ArrowUpRight, ArrowDownRight, 
  Plus, Wallet, RefreshCw, TrendingUp,
  FileText, Receipt, Package, X
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { supabase, syncAllBanks, type Transaction, type Account } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, formatDate, cleanDescription } from '../lib/format';
import { useNavigate } from 'react-router-dom';
import BankConnectChoiceModal from '../components/BankConnectChoiceModal';
import QuickAddModal from '../components/QuickAddModal';
import WhatsAppConnectModal, { ROVA_WHATSAPP_URL } from '../components/WhatsAppConnectModal';
import TaxDeadlineBanner, { isTaxSectionGatedForUser } from '../components/tax/TaxDeadlineBanner';
import Modal from '../components/ui/Modal';
import { useMobile } from '../hooks/useMobile';
import { useTheme } from '../contexts/ThemeContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import { isSensitiveTransactionForStaff, isTransactionCreatedByStaff, DEFAULT_STAFF_VISIBILITY_LIMIT } from '../lib/staffVisibility';
import { isTransactionRestrictedByRbac } from '../lib/rbac';
import {
  CACHE_TTL,
  makeCacheScope,
  queryClient,
  queryKeys,
  invalidateOnTransactionMutation,
} from '../lib/queryClient';

const ALL_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function DashboardPage() {
  const { user, profile, isStaff, staffData, permissions, privacyConfig, can } = useAuth();
  const { isBusiness } = useSubscription();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;
  const navigate = useNavigate();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [unpaidInvoices, setUnpaidInvoices] = useState<{ total: number; count: number }>({ total: 0, count: 0 });
  const [unpaidBills, setUnpaidBills] = useState<{ total: number; count: number }>({ total: 0, count: 0 });
  const [isWaConnectOpen, setIsWaConnectOpen] = useState(false);
  const [waBannerDismissed, setWaBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('rova_wa_setup_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const [lowStockItems, setLowStockItems] = useState<{ id: string; name: string; current_stock: number; reorder_level: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isBankChoiceOpen, setIsBankChoiceOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [activityGranularity, setActivityGranularity] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');
  const [drilldownPeriod, setDrilldownPeriod] = useState<{ label: string; fullLabel: string; transactions: Transaction[] } | null>(null);

  const isMobile = useMobile(1024);
  const isSmall = useMobile(640);

  const cacheScope = useMemo(
    () => makeCacheScope(effectiveUserId, user?.id, isStaff),
    [effectiveUserId, user?.id, isStaff]
  );

  useEffect(() => {
    if (effectiveUserId) loadData();
  }, [effectiveUserId, user?.id, isStaff]);

  async function handleSyncBanks() {
    setIsSyncing(true);
    try {
      await syncAllBanks(effectiveUserId);
      invalidateOnTransactionMutation(effectiveUserId);
      await loadData(true);
    } catch (err) {
      console.error('Failed to sync banks:', err);
    } finally {
      setIsSyncing(false);
    }
  }

  async function loadData(forceRefresh = false) {
    if (!effectiveUserId) return;
    const staffLimit = privacyConfig.highValueThreshold || profile?.staff_visibility_limit || DEFAULT_STAFF_VISIBILITY_LIMIT;
    const restrictHighValue = Boolean(isStaff && privacyConfig.restrictHighValueTx && !can('finance.view_high_value'));
    const restrictBankBalances = Boolean(isStaff && privacyConfig.restrictBankBalances && !can('finance.view_bank_balances'));
    const privacyKey = `${restrictHighValue ? staffLimit : 'all'}_${restrictBankBalances ? 'nobank' : 'bank'}`;

    const qKey = queryKeys.dashboardSummary(cacheScope, privacyKey);
    const cached = queryClient.getQueryData<any>(qKey);
    if (!cached) setLoading(true);
    if (forceRefresh) {
      await queryClient.invalidateQueries({ queryKey: queryKeys.prefix.dashboard(effectiveUserId) });
    }

    const result = await queryClient.fetchQuery({
      queryKey: qKey,
      staleTime: CACHE_TTL.dashboard.staleTime,
      gcTime: CACHE_TTL.dashboard.gcTime,
      queryFn: async () => {
        let txQuery = supabase
          .from('transactions')
          .select('*, category:categories(*), account:accounts(*)')
          .eq('user_id', effectiveUserId)
          .order('date', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(2000);

        let invQuery = supabase
          .from('invoices')
          .select('total, amount_paid, status')
          .eq('user_id', effectiveUserId)
          .in('status', ['sent', 'unpaid', 'overdue', 'partially_paid']);

        const billsQuery = supabase
          .from('bills')
          .select('amount, status, bill_payments(amount)')
          .eq('user_id', effectiveUserId)
          .in('status', ['unpaid', 'overdue', 'partially_paid']);

        const invItemsQuery = supabase
          .from('inventory_items')
          .select('id, name, current_stock, reorder_level')
          .eq('user_id', effectiveUserId)
          .eq('status', 'active');

        if (restrictHighValue) {
          txQuery = txQuery.lt('amount', staffLimit);
          invQuery = invQuery.lt('total', staffLimit);
        }

        const [txRes, accRes, invRes, billsRes, stockRes] = await Promise.all([
          txQuery,
          supabase.from('accounts').select('*').eq('user_id', effectiveUserId),
          invQuery,
          billsQuery,
          invItemsQuery,
        ]);

        const rawTxs = (txRes.data || []).filter((tx: any) => !tx.deleted_at);
        const visibleTxs = isStaff
          ? rawTxs.filter(
              (tx: any) =>
                isTransactionCreatedByStaff(tx, user) &&
                !isTransactionRestrictedByRbac(tx, permissions, privacyConfig) &&
                !(restrictHighValue && isSensitiveTransactionForStaff(tx, staffLimit))
            )
          : rawTxs;

        const rawAccounts = accRes.data || [];
        const visibleAccounts = restrictBankBalances ? [] : rawAccounts;

        const invList = invRes.data || [];
        const arTotal = invList.reduce((s, inv) => s + Math.max(0, (Number(inv.total) || 0) - (Number(inv.amount_paid) || 0)), 0);

        const billsList = (billsRes.data as any[]) || [];
        const apTotal = billsList.reduce((s, b) => {
          const paid = (b.bill_payments || []).reduce((ps: number, p: any) => ps + (Number(p.amount) || 0), 0);
          return s + Math.max(0, (Number(b.amount) || 0) - paid);
        }, 0);

        const lowStock = (stockRes.data || []).filter(
          (item) => (Number(item.current_stock) || 0) <= (Number(item.reorder_level) || 5)
        );

        return {
          transactions: visibleTxs as Transaction[],
          accounts: visibleAccounts as Account[],
          unpaidInvoices: { total: arTotal, count: invList.length },
          unpaidBills: { total: apTotal, count: billsList.length },
          lowStockItems: lowStock,
        };
      },
    });

    setTransactions(result.transactions);
    setAccounts(result.accounts);
    setUnpaidInvoices(result.unpaidInvoices);
    setUnpaidBills(result.unpaidBills);
    setLowStockItems(result.lowStockItems);
    setLoading(false);
  }

  // --- Dynamic Stats Calculations (100% Real Data) ---
  // ONLY sums real connected bank accounts (Mono / Email Sync / explicit bank account number)
  // Never shows a phantom "Connected bank" balance when the user has not connected any bank!
  const connectedBankAccounts = useMemo(() => {
    return accounts.filter((a: any) =>
      a.type !== 'cash' &&
      a.is_active !== false &&
      Boolean(
        a.sync_source === 'email' ||
        a.sync_source === 'mono' ||
        a.sync_account_id ||
        a.sync_status === 'active' ||
        a.mono_account_id ||
        a.is_synced ||
        a.institution_id ||
        a.account_number ||
        a.bank_name ||
        (a.type === 'bank' && a.institution)
      )
    );
  }, [accounts]);

  const bankBalance = useMemo(() => {
    return connectedBankAccounts.reduce((s, a) => s + (Number(a.balance) || 0), 0);
  }, [connectedBankAccounts]);

  const cashBalance = useMemo(() => {
    return accounts
      .filter(a => a.type === 'cash')
      .reduce((s, a) => s + (Number(a.balance) || 0), 0);
  }, [accounts]);

  const totalBalance = bankBalance;

  const totalMoneyIn = useMemo(() => {
    return transactions
      .filter(t => t.type === 'income')
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
  }, [transactions]);

  const totalMoneyOut = useMemo(() => {
    return transactions
      .filter(t => t.type === 'expense')
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
  }, [transactions]);

  // Real Profit Margin %
  const profitMargin = useMemo(() => {
    if (totalMoneyIn <= 0) return 0;
    const net = totalMoneyIn - totalMoneyOut;
    return Math.round((net / totalMoneyIn) * 1000) / 10;
  }, [totalMoneyIn, totalMoneyOut]);

  const currentYear = new Date().getFullYear();
  const currentMonthIdx = new Date().getMonth();
  const lastMonthIdx = currentMonthIdx === 0 ? 11 : currentMonthIdx - 1;
  const lastMonthYear = currentMonthIdx === 0 ? currentYear - 1 : currentYear;

  const currentMonthIncome = useMemo(() => {
    return transactions
      .filter(t => {
        const d = new Date(t.date);
        return d.getMonth() === currentMonthIdx && d.getFullYear() === currentYear && t.type === 'income';
      })
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
  }, [transactions, currentMonthIdx, currentYear]);

  const lastMonthIncome = useMemo(() => {
    return transactions
      .filter(t => {
        const d = new Date(t.date);
        return d.getMonth() === lastMonthIdx && d.getFullYear() === lastMonthYear && t.type === 'income';
      })
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
  }, [transactions, lastMonthIdx, lastMonthYear]);

  const incomeChange = lastMonthIncome === 0
    ? (currentMonthIncome > 0 ? 100 : 0)
    : Math.round(((currentMonthIncome - lastMonthIncome) / lastMonthIncome) * 100);

  const currentMonthExpenses = useMemo(() => {
    return transactions
      .filter(t => {
        const d = new Date(t.date);
        return d.getMonth() === currentMonthIdx && d.getFullYear() === currentYear && t.type === 'expense';
      })
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
  }, [transactions, currentMonthIdx, currentYear]);

  const lastMonthExpenses = useMemo(() => {
    return transactions
      .filter(t => {
        const d = new Date(t.date);
        return d.getMonth() === lastMonthIdx && d.getFullYear() === lastMonthYear && t.type === 'expense';
      })
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
  }, [transactions, lastMonthIdx, lastMonthYear]);

  const expenseChange = lastMonthExpenses === 0
    ? (currentMonthExpenses > 0 ? 100 : 0)
    : Math.round(((currentMonthExpenses - lastMonthExpenses) / lastMonthExpenses) * 100);

  // Top Spending Categories from real expense transactions
  const topExpenseCategories = useMemo(() => {
    const map: Record<string, number> = {};
    transactions
      .filter(t => t.type === 'expense')
      .forEach(t => {
        const cat = (t.category as any)?.name || t.ai_category || 'General Expense';
        map[cat] = (map[cat] || 0) + (Number(t.amount) || 0);
      });
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, amount]) => ({
        name,
        amount,
        pct: totalMoneyOut > 0 ? Math.round((amount / totalMoneyOut) * 100) : 0,
      }));
  }, [transactions, totalMoneyOut]);

  // Real Chart Data: Aggregates actual user transactions by Daily / Weekly / Monthly / Yearly
  const chartData = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (activityGranularity === 'daily') {
      const days = isMobile ? 7 : 14;
      return Array.from({ length: days }, (_, idx) => {
        const d = new Date(today);
        d.setDate(today.getDate() - (days - 1 - idx));
        const iso = d.toISOString().slice(0, 10);
        const dayTx = transactions.filter(t => (t.date || '').slice(0, 10) === iso);
        const inc = dayTx.filter(t => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0);
        const exp = dayTx.filter(t => t.type === 'expense').reduce((s, t) => s + (Number(t.amount) || 0), 0);
        return {
          month: `${ALL_MONTHS[d.getMonth()]} ${d.getDate()}`,
          fullLabel: d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }),
          moneyIn: inc,
          moneyOut: exp,
          net: inc - exp,
          transactions: dayTx,
        };
      });
    }

    if (activityGranularity === 'weekly') {
      const weeks = 8;
      return Array.from({ length: weeks }, (_, idx) => {
        const end = new Date(today);
        end.setDate(today.getDate() - (weeks - 1 - idx) * 7);
        const start = new Date(end);
        start.setDate(end.getDate() - 6);
        const startIso = start.toISOString().slice(0, 10);
        const endIso = end.toISOString().slice(0, 10);
        const wkTx = transactions.filter(t => {
          const td = (t.date || '').slice(0, 10);
          return td >= startIso && td <= endIso;
        });
        const inc = wkTx.filter(t => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0);
        const exp = wkTx.filter(t => t.type === 'expense').reduce((s, t) => s + (Number(t.amount) || 0), 0);
        return {
          month: `${ALL_MONTHS[start.getMonth()]} ${start.getDate()}`,
          fullLabel: `${ALL_MONTHS[start.getMonth()]} ${start.getDate()} – ${ALL_MONTHS[end.getMonth()]} ${end.getDate()}`,
          moneyIn: inc,
          moneyOut: exp,
          net: inc - exp,
          transactions: wkTx,
        };
      });
    }

    if (activityGranularity === 'yearly') {
      const years = [currentYear - 3, currentYear - 2, currentYear - 1, currentYear];
      return years.map((yr) => {
        const yrTx = transactions.filter(t => {
          if (!t.date) return false;
          return new Date(t.date).getFullYear() === yr;
        });
        const inc = yrTx.filter(t => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0);
        const exp = yrTx.filter(t => t.type === 'expense').reduce((s, t) => s + (Number(t.amount) || 0), 0);
        return {
          month: String(yr),
          fullLabel: `Year ${yr}`,
          moneyIn: inc,
          moneyOut: exp,
          net: inc - exp,
          transactions: yrTx,
        };
      });
    }

    // Monthly: all 12 months of current year, equally spaced
    return ALL_MONTHS.map((m, mIdx) => {
      const mTx = transactions.filter(t => {
        if (!t.date) return false;
        const d = new Date(t.date);
        return d.getMonth() === mIdx && d.getFullYear() === currentYear;
      });
      const inc = mTx.filter(t => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0);
      const exp = mTx.filter(t => t.type === 'expense').reduce((s, t) => s + (Number(t.amount) || 0), 0);

      return {
        month: m,
        fullLabel: `${m} ${currentYear}`,
        moneyIn: inc,
        moneyOut: exp,
        net: inc - exp,
        isCurrent: mIdx === currentMonthIdx,
        transactions: mTx,
      };
    });
  }, [transactions, currentMonthIdx, currentYear, activityGranularity, isMobile]);

  const periodIncomeTotal = useMemo(() => chartData.reduce((s, d) => s + d.moneyIn, 0), [chartData]);
  const periodExpenseTotal = useMemo(() => chartData.reduce((s, d) => s + d.moneyOut, 0), [chartData]);
  const periodNetTotal = periodIncomeTotal - periodExpenseTotal;
  const periodAllTransactions = useMemo(() => chartData.flatMap(d => d.transactions), [chartData]);

  const recentTx = transactions.slice(0, 5);

  // Design color tokens — ROVA Purple UI + Green for Money In
  const colors = {
    purple: isDark ? '#9333ea' : '#7c3aed',
    purpleLight: isDark ? '#a855f7' : '#8b5cf6',
    purpleDark: isDark ? '#7e22ce' : '#662D91',
    purpleDim: isDark ? 'rgba(147, 51, 234, 0.16)' : 'rgba(124, 58, 237, 0.10)',
    purpleBorder: isDark ? 'rgba(147, 51, 234, 0.35)' : 'rgba(124, 58, 237, 0.25)',
    green: isDark ? '#22c55e' : '#16a34a',
    greenDim: isDark ? 'rgba(34, 197, 94, 0.16)' : '#ecfdf5',
    greenBorder: isDark ? 'rgba(34, 197, 94, 0.32)' : '#bbf7d0',
    expenseBar: isDark ? '#f43f5e' : '#e11d48',
    expenseDim: isDark ? 'rgba(244, 63, 94, 0.16)' : '#fff1f2',
    expenseBorder: isDark ? 'rgba(244, 63, 94, 0.3)' : '#fecdd3',
    cardBg: isDark ? '#141417' : '#ffffff',
    cardBorder: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.06)',
    cardShadow: isDark ? '0 4px 20px rgba(0,0,0,0.35)' : '0 2px 14px rgba(0,0,0,0.03)',
    pillBg: isDark ? '#1f1f23' : '#f4f5f7',
    pillBorder: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 0, 0, 0.08)',
    textPrimary: isDark ? '#fafafa' : '#111827',
    textSecondary: isDark ? '#a1a1aa' : '#64748b',
    textMuted: isDark ? '#71717a' : '#94a3b8',
  };

  const displayName = profile?.business_name || profile?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'Partner';

  return (
    <div style={{ maxWidth: 1220, margin: '0 auto', padding: isMobile ? '20px 14px 100px' : '28px 24px 100px' }}>
      
      {/* Top Header Controls Bar */}
      <div style={{ 
        marginBottom: 28, 
        display: 'flex', 
        flexDirection: isMobile ? 'column' : 'row', 
        alignItems: isMobile ? 'flex-start' : 'center', 
        justifyContent: 'space-between', 
        gap: 16 
      }}>
        <div>
          <h1 style={{ 
            fontSize: isMobile ? 24 : 28, 
            fontWeight: 800, 
            color: colors.textPrimary, 
            letterSpacing: '-0.02em',
            margin: 0,
            lineHeight: 1.2
          }}>
            Good {getGreeting()}, {displayName}!
          </h1>
          <p style={{ color: colors.textSecondary, fontSize: 13.5, margin: '6px 0 0', fontWeight: 500 }}>
            Here is your financial and business overview today.
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', width: isMobile ? '100%' : 'auto' }}>
          {isBusiness ? (
            <button
              type="button"
              onClick={() => {
                if (profile?.phone?.trim()) {
                  window.open(ROVA_WHATSAPP_URL, '_blank', 'noopener,noreferrer');
                } else {
                  setIsWaConnectOpen(true);
                }
              }}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 7, padding: '8px 14px',
                borderRadius: 20,
                background: colors.pillBg,
                border: colors.pillBorder,
                color: colors.textPrimary,
                fontSize: 12.5, fontWeight: 600,
                cursor: 'pointer', transition: 'all 0.15s'
              }}
            >
              <WhatsAppIcon size={16} color="#25D366" />
              <span>{profile?.phone?.trim() ? 'WhatsApp AI' : 'Connect WhatsApp'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/app/billing')}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 7, padding: '8px 14px',
                borderRadius: 20,
                background: colors.pillBg,
                border: colors.pillBorder,
                color: colors.textPrimary,
                fontSize: 12.5, fontWeight: 600,
                cursor: 'pointer', transition: 'all 0.15s'
              }}
            >
              <WhatsAppIcon size={16} color="currentColor" />
              <span>WhatsApp AI · ₦15k Plan</span>
            </button>
          )}

          <button
            onClick={handleSyncBanks}
            disabled={isSyncing}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px',
              borderRadius: 20,
              background: colors.pillBg,
              border: colors.pillBorder,
              color: colors.textPrimary,
              fontSize: 12.5, fontWeight: 600,
              cursor: 'pointer', transition: 'all 0.15s'
            }}
          >
            <RefreshCw size={13} className={isSyncing ? 'animate-spin' : ''} />
            <span>{isSyncing ? 'Syncing...' : 'Sync Banks'}</span>
          </button>

          <button
            onClick={() => navigate('/app/invoices')}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px',
              borderRadius: 20,
              background: colors.pillBg,
              border: colors.pillBorder,
              color: colors.textPrimary,
              fontSize: 12.5, fontWeight: 600,
              cursor: 'pointer', transition: 'all 0.15s'
            }}
          >
            <span>New Invoice</span>
          </button>

          <button
            data-tour="add-transaction-btn"
            onClick={() => setIsQuickAddOpen(true)}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 16px',
              borderRadius: 20,
              background: colors.purple,
              border: 'none',
              color: '#ffffff',
              fontSize: 12.5, fontWeight: 700,
              cursor: 'pointer', transition: 'all 0.15s',
              boxShadow: '0 2px 10px rgba(124, 58, 237, 0.35)'
            }}
            onMouseEnter={e => (e.currentTarget.style.opacity = '0.92')}
            onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
          >
            <Plus size={15} strokeWidth={2.5} />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      {/* First-Time WhatsApp AI Quick-Start Card (Business plan users who haven't linked a phone yet) */}
      {isBusiness && !isStaff && !profile?.phone?.trim() && !waBannerDismissed && (
        <div
          style={{
            marginBottom: 18,
            padding: '15px 20px',
            borderRadius: 16,
            background: isDark
              ? 'linear-gradient(135deg, rgba(37, 211, 102, 0.12) 0%, rgba(17, 17, 20, 0.92) 100%)'
              : 'linear-gradient(135deg, rgba(37, 211, 102, 0.10) 0%, #ffffff 100%)',
            border: '1px solid rgba(37, 211, 102, 0.32)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 13, minWidth: 0, flex: '1 1 280px' }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: '#25D366',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                boxShadow: '0 4px 12px rgba(37, 211, 102, 0.28)',
              }}
            >
              <WhatsAppIcon size={20} color="#ffffff" />
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: colors.textPrimary }}>
                Use ROVA AI right inside WhatsApp
              </div>
              <div style={{ fontSize: 12.5, color: colors.textSecondary, marginTop: 2 }}>
                Link your WhatsApp number in 10 seconds to log expenses, send voice notes, scan receipts, and generate PDF invoices &amp; receipts.
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={() => setIsWaConnectOpen(true)}
              style={{
                padding: '9px 16px',
                borderRadius: 10,
                background: '#25D366',
                color: '#ffffff',
                border: 'none',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              Connect WhatsApp →
            </button>
            <button
              type="button"
              aria-label="Dismiss WhatsApp setup banner"
              onClick={() => {
                setWaBannerDismissed(true);
                try {
                  localStorage.setItem('rova_wa_setup_banner_dismissed', '1');
                } catch {}
              }}
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                background: 'transparent',
                border: 'none',
                color: colors.textSecondary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Upcoming Nigerian Statutory Tax Deadline Reminder (10th PAYE / 21st VAT & WHT / Annual) */}
      {!isStaff && !isTaxSectionGatedForUser(user?.email) && <TaxDeadlineBanner dismissible />}

      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(4, 1fr)', gap: 18, marginBottom: 28 }}>
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="skeleton" style={{ height: 135, borderRadius: 20 }} />
          ))}
        </div>
      ) : (
        <>
          {/* Top 4 KPI Metric Cards (Clean — no 3 dots) */}
          <div
            data-tour="dashboard-overview"
            style={{
            display: 'grid',
            gridTemplateColumns: isSmall ? '1fr' : isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)',
            gap: 16,
            marginBottom: 24,
          }}>
            {/* Card 1: Money In (Green Arrow, Black/Primary Text) */}
            <div data-tour="dashboard-money-in" style={{
              background: colors.cardBg,
              borderRadius: 20,
              border: colors.cardBorder,
              boxShadow: colors.cardShadow,
              padding: '22px 22px 20px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              cursor: 'pointer',
              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
            }}
            onClick={() => navigate('/app/transactions')}
            onMouseEnter={e => (e.currentTarget.style.transform = 'translateY(-2px)')}
            onMouseLeave={e => (e.currentTarget.style.transform = 'translateY(0)')}
            >
              <div style={{
                width: 36, height: 36, borderRadius: 10,
                background: colors.greenDim,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: colors.green,
              }}>
                <ArrowUpRight size={18} />
              </div>

              <div style={{ marginTop: 18 }}>
                <div style={{
                  fontSize: 25,
                  fontWeight: 800,
                  color: colors.textPrimary,
                  fontFamily: 'Space Grotesk, sans-serif',
                  letterSpacing: '-0.02em',
                  lineHeight: 1.1,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  {formatCurrency(totalMoneyIn)}
                </div>
                <div style={{ fontSize: 12.5, color: colors.textMuted, marginTop: 7, fontWeight: 500 }}>
                  In
                </div>
              </div>
            </div>

            {/* Card 2: Money Out */}
            <div data-tour="dashboard-money-out" style={{
              background: colors.cardBg,
              borderRadius: 20,
              border: colors.cardBorder,
              boxShadow: colors.cardShadow,
              padding: '22px 22px 20px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              cursor: 'pointer',
              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
            }}
            onClick={() => navigate('/app/transactions')}
            onMouseEnter={e => (e.currentTarget.style.transform = 'translateY(-2px)')}
            onMouseLeave={e => (e.currentTarget.style.transform = 'translateY(0)')}
            >
              <div style={{
                width: 36, height: 36, borderRadius: 10,
                background: colors.expenseDim,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: colors.expenseBar,
              }}>
                <ArrowDownRight size={18} />
              </div>

              <div style={{ marginTop: 18 }}>
                <div style={{
                  fontSize: 25,
                  fontWeight: 800,
                  color: colors.textPrimary,
                  fontFamily: 'Space Grotesk, sans-serif',
                  letterSpacing: '-0.02em',
                  lineHeight: 1.1,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  {formatCurrency(totalMoneyOut)}
                </div>
                <div style={{ fontSize: 12.5, color: colors.textMuted, marginTop: 7, fontWeight: 500 }}>
                  Out
                </div>
              </div>
            </div>

            {/* Card 3: Real Connected Bank Balance */}
            <div style={{
              background: colors.cardBg,
              borderRadius: 20,
              border: colors.cardBorder,
              boxShadow: colors.cardShadow,
              padding: '22px 22px 20px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              cursor: 'pointer',
              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
            }}
            onClick={() => navigate('/app/payment')}
            onMouseEnter={e => (e.currentTarget.style.transform = 'translateY(-2px)')}
            onMouseLeave={e => (e.currentTarget.style.transform = 'translateY(0)')}
            >
              <div style={{
                width: 36, height: 36, borderRadius: 10,
                background: colors.purpleDim,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: colors.purpleLight,
              }}>
                <Wallet size={17} />
              </div>

              <div style={{ marginTop: 18 }}>
                <div style={{
                  fontSize: 25,
                  fontWeight: 800,
                  color: colors.textPrimary,
                  fontFamily: 'Space Grotesk, sans-serif',
                  letterSpacing: '-0.02em',
                  lineHeight: 1.1,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  {formatCurrency(totalBalance)}
                </div>
                <div style={{ fontSize: 12.5, color: colors.textMuted, marginTop: 7, fontWeight: 500 }}>
                  {connectedBankAccounts.length > 0
                    ? (cashBalance > 0
                        ? `Bank ${formatCurrency(bankBalance)} · Cash ${formatCurrency(cashBalance)}`
                        : `Connected bank${connectedBankAccounts.length === 1 ? '' : 's'} (${connectedBankAccounts.length})`)
                    : 'No bank connected yet'}
                </div>
              </div>
            </div>

            {/* Card 4: Profit Margin */}
            <div style={{
              background: colors.cardBg,
              borderRadius: 20,
              border: colors.cardBorder,
              boxShadow: colors.cardShadow,
              padding: '22px 22px 20px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              cursor: 'pointer',
              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
            }}
            onClick={() => navigate('/app/profit-loss')}
            onMouseEnter={e => (e.currentTarget.style.transform = 'translateY(-2px)')}
            onMouseLeave={e => (e.currentTarget.style.transform = 'translateY(0)')}
            >
              <div style={{
                width: 36, height: 36, borderRadius: 10,
                background: colors.purpleDim,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: colors.purpleLight,
              }}>
                <TrendingUp size={17} />
              </div>

              <div style={{ marginTop: 18 }}>
                <div style={{
                  fontSize: 25,
                  fontWeight: 800,
                  color: colors.textPrimary,
                  fontFamily: 'Space Grotesk, sans-serif',
                  letterSpacing: '-0.02em',
                  lineHeight: 1.1,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  {profitMargin}%
                </div>
                <div style={{ fontSize: 12.5, color: colors.textMuted, marginTop: 7, fontWeight: 500 }}>
                  Profit Margin
                </div>
              </div>
            </div>
          </div>

          {/* Main 2-Column Grid (Left: 66%, Right: 34%) */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? '1fr' : '1.9fr 1fr',
            gap: 20,
            alignItems: 'start',
          }}>
            
            {/* LEFT COLUMN: Real Cash Flow Bar Chart + Recent Transactions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
              
              {/* Cash Flow Overview Card */}
              <div data-tour="dashboard-cashflow" style={{
                background: colors.cardBg,
                borderRadius: 20,
                border: colors.cardBorder,
                boxShadow: colors.cardShadow,
                padding: isMobile ? '20px 16px' : '24px 26px',
              }}>
                {/* Header */}
                <div style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 12,
                  marginBottom: 16,
                  flexWrap: 'wrap',
                }}>
                  <div>
                    <h3 style={{ fontSize: 17, fontWeight: 800, color: colors.textPrimary, margin: 0, letterSpacing: '-0.01em' }}>
                      Cash Flow — In vs Out
                    </h3>
                    <p style={{ fontSize: 12.5, color: colors.textMuted, margin: '4px 0 0', fontWeight: 500 }}>
                      Compare in against out · Click any bar to inspect underlying transactions
                    </p>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div
                      style={{
                        display: 'inline-flex',
                        padding: 3,
                        borderRadius: 20,
                        background: colors.pillBg,
                        border: colors.pillBorder,
                        gap: 2,
                      }}
                    >
                      {([
                        { id: 'daily', label: 'Daily' },
                        { id: 'weekly', label: 'Weekly' },
                        { id: 'monthly', label: 'Monthly' },
                        { id: 'yearly', label: 'Yearly' },
                      ] as const).map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setActivityGranularity(g.id)}
                          style={{
                            padding: '5px 11px',
                            borderRadius: 16,
                            border: 'none',
                            background: activityGranularity === g.id ? colors.purple : 'transparent',
                            color: activityGranularity === g.id ? '#ffffff' : colors.textSecondary,
                            fontSize: 11.5,
                            fontWeight: 700,
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setDrilldownPeriod({
                          label: activityGranularity,
                          fullLabel: `${activityGranularity.charAt(0).toUpperCase() + activityGranularity.slice(1)} Activity (${periodAllTransactions.length} transactions)`,
                          transactions: periodAllTransactions,
                        })
                      }
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '6px 12px',
                        borderRadius: 20,
                        background: colors.pillBg,
                        border: colors.pillBorder,
                        color: colors.textPrimary,
                        fontSize: 11.5,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <span>Transactions ({periodAllTransactions.length})</span>
                    </button>

                    <button
                      onClick={() => navigate('/app/reports')}
                      title="View Full Reports"
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: '50%',
                        background: colors.pillBg,
                        border: colors.pillBorder,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: colors.textPrimary,
                        cursor: 'pointer',
                        transition: 'all 0.15s',
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = isDark ? '#27272a' : '#e2e8f0')}
                      onMouseLeave={e => (e.currentTarget.style.background = colors.pillBg)}
                    >
                      <ArrowUpRight size={15} />
                    </button>
                  </div>
                </div>

                {/* Metrics Breakdown: Money In (Green), Money Out (Red) & Net Difference */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: isMobile ? 16 : 28,
                  marginBottom: 18,
                  flexWrap: 'wrap',
                }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: colors.textMuted, fontWeight: 600, marginBottom: 4 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: colors.green }} />
                      <span>In ({activityGranularity})</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 19, fontWeight: 800, color: colors.textPrimary, fontFamily: 'Space Grotesk, sans-serif' }}>
                        {formatCurrency(periodIncomeTotal)}
                      </span>
                      <span style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: 12,
                        background: colors.greenDim,
                        color: colors.green,
                        border: `1px solid ${colors.greenBorder}`,
                      }}>
                        {incomeChange >= 0 ? `+${incomeChange}%` : `${incomeChange}%`}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: colors.textMuted, fontWeight: 600, marginBottom: 4 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: colors.expenseBar }} />
                      <span>Out ({activityGranularity})</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 19, fontWeight: 800, color: colors.textPrimary, fontFamily: 'Space Grotesk, sans-serif' }}>
                        {formatCurrency(periodExpenseTotal)}
                      </span>
                      <span style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: 12,
                        background: colors.expenseDim,
                        color: colors.expenseBar,
                        border: `1px solid ${colors.expenseBorder}`,
                      }}>
                        {expenseChange >= 0 ? `+${expenseChange}%` : `${expenseChange}%`}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: colors.textMuted, fontWeight: 600, marginBottom: 4 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: colors.purple }} />
                      <span>Net Cash Flow</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{
                        fontSize: 19,
                        fontWeight: 800,
                        color: periodNetTotal >= 0 ? colors.green : colors.expenseBar,
                        fontFamily: 'Space Grotesk, sans-serif',
                      }}>
                        {periodNetTotal >= 0 ? '+' : ''}{formatCurrency(periodNetTotal)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Real Dual-Bar Chart: Equally Spaced Months / Periods + Click-through */}
                <div style={{ height: 260, width: '100%', marginTop: 8 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      margin={{ top: 14, right: 16, left: -8, bottom: 6 }}
                      barGap={3}
                      barCategoryGap="22%"
                      onClick={(state: any) => {
                        const payload = state?.activePayload?.[0]?.payload;
                        if (payload) {
                          setDrilldownPeriod({
                            label: payload.month,
                            fullLabel: payload.fullLabel || payload.month,
                            transactions: payload.transactions || [],
                          });
                        }
                      }}
                    >
                      <CartesianGrid vertical={false} stroke={isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'} strokeDasharray="3 3" />
                      <XAxis 
                        dataKey="month" 
                        axisLine={false} 
                        tickLine={false}
                        interval={activityGranularity === 'daily' && !isMobile ? 1 : 0}
                        padding={{ left: 10, right: 10 }}
                        tickMargin={10}
                        tick={{ fontSize: isMobile ? 10 : 11.5, fill: colors.textMuted, fontWeight: 600 }} 
                      />
                      <YAxis 
                        axisLine={false} 
                        tickLine={false} 
                        tick={{ fontSize: 10.5, fill: colors.textMuted }} 
                        tickFormatter={v => v >= 1000000 ? `₦${(v / 1000000).toFixed(1)}M` : v >= 1000 ? `₦${Math.round(v / 1000)}k` : `₦${v}`} 
                      />
                      <Tooltip content={<CustomChartTooltip isDark={isDark} colors={colors} />} cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)' }} />
                      <Bar 
                        dataKey="moneyIn" 
                        name="In"
                        fill={colors.green}
                        radius={[6, 6, 0, 0]}
                        maxBarSize={20}
                        style={{ cursor: 'pointer' }}
                      />
                      <Bar 
                        dataKey="moneyOut" 
                        name="Out"
                        fill={colors.expenseBar}
                        radius={[6, 6, 0, 0]}
                        maxBarSize={20}
                        style={{ cursor: 'pointer' }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Recent Transactions Card */}
              <div style={{
                background: colors.cardBg,
                borderRadius: 20,
                border: colors.cardBorder,
                boxShadow: colors.cardShadow,
                padding: isMobile ? '20px 16px' : '22px 24px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                  <div>
                    <h3 style={{ fontSize: 16, fontWeight: 800, color: colors.textPrimary, margin: 0 }}>
                      Recent Transactions
                    </h3>
                    <p style={{ fontSize: 12, color: colors.textMuted, margin: '3px 0 0' }}>
                      Latest automated and recorded activity
                    </p>
                  </div>
                  <button
                    onClick={() => navigate('/app/transactions')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      background: 'none',
                      border: 'none',
                      color: colors.purpleLight,
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <span>View all</span>
                    <ArrowUpRight size={14} />
                  </button>
                </div>

                {recentTx.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {recentTx.map(tx => (
                      <TransactionRowItem 
                        key={tx.id} 
                        tx={tx} 
                        colors={colors} 
                        isDark={isDark} 
                        onClick={() => navigate('/app/transactions')} 
                      />
                    ))}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '36px 0' }}>
                    <p style={{ color: colors.textMuted, fontSize: 13, margin: 0 }}>No transactions recorded yet</p>
                    <button
                      onClick={() => setIsQuickAddOpen(true)}
                      style={{
                        marginTop: 10,
                        padding: '6px 14px',
                        borderRadius: 16,
                        background: colors.pillBg,
                        border: colors.pillBorder,
                        color: colors.textPrimary,
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      + Record first transaction
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: Useful Live Insights from Invoices, Bills, Categories & Inventory */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
              
              {/* Widget 1: Invoices & Bills Summary (Receivables & Payables) */}
              <div style={{
                background: colors.cardBg,
                borderRadius: 20,
                border: colors.cardBorder,
                boxShadow: colors.cardShadow,
                padding: '22px 24px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <h3 style={{ fontSize: 15.5, fontWeight: 800, color: colors.textPrimary, margin: 0 }}>
                    Invoices &amp; Bills
                  </h3>
                  <button
                    onClick={() => navigate('/app/invoices')}
                    title="Open Invoices"
                    style={{
                      width: 28, height: 28, borderRadius: '50%',
                      background: colors.pillBg, border: colors.pillBorder,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: colors.textPrimary, cursor: 'pointer',
                    }}
                  >
                    <ArrowUpRight size={13} />
                  </button>
                </div>
                <div style={{ fontSize: 12, color: colors.textMuted, fontWeight: 500, marginBottom: 16 }}>
                  Pending receivables &amp; upcoming payables
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
                  {/* Unpaid Invoices */}
                  <div
                    onClick={() => navigate('/app/invoices')}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '13px 14px', borderRadius: 14,
                      background: colors.pillBg, border: colors.pillBorder,
                      cursor: 'pointer', transition: 'all 0.15s',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{
                        width: 34, height: 34, borderRadius: 10,
                        background: colors.greenDim, color: colors.green,
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                      }}>
                        <FileText size={16} />
                      </div>
                      <div>
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: colors.textPrimary }}>Unpaid Invoices</div>
                        <div style={{ fontSize: 11, color: colors.textMuted }}>
                          {unpaidInvoices.count} awaiting payment
                        </div>
                      </div>
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: colors.textPrimary }}>
                      {formatCurrency(unpaidInvoices.total)}
                    </div>
                  </div>

                  {/* Unpaid Bills */}
                  <div
                    onClick={() => navigate('/app/bills')}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '13px 14px', borderRadius: 14,
                      background: colors.pillBg, border: colors.pillBorder,
                      cursor: 'pointer', transition: 'all 0.15s',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{
                        width: 34, height: 34, borderRadius: 10,
                        background: colors.expenseDim, color: colors.expenseBar,
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                      }}>
                        <Receipt size={16} />
                      </div>
                      <div>
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: colors.textPrimary }}>Unpaid Bills</div>
                        <div style={{ fontSize: 11, color: colors.textMuted }}>
                          {unpaidBills.count} pending settlement
                        </div>
                      </div>
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 800, fontFamily: 'Space Grotesk, sans-serif', color: colors.textPrimary }}>
                      {formatCurrency(unpaidBills.total)}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button
                    onClick={() => navigate('/app/invoices')}
                    style={{
                      padding: '9px 12px', borderRadius: 12,
                      background: colors.purpleDim, border: `1px solid ${colors.purpleBorder}`,
                      color: colors.purpleLight, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                    }}
                  >
                    Manage Invoices
                  </button>
                  <button
                    onClick={() => navigate('/app/bills')}
                    style={{
                      padding: '9px 12px', borderRadius: 12,
                      background: colors.pillBg, border: colors.pillBorder,
                      color: colors.textPrimary, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                    }}
                  >
                    Manage Bills
                  </button>
                </div>
              </div>

              {/* Widget 2: Top Spending Categories & Inventory Alerts */}
              <div style={{
                background: colors.cardBg,
                borderRadius: 20,
                border: colors.cardBorder,
                boxShadow: colors.cardShadow,
                padding: '22px 24px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <h3 style={{ fontSize: 15.5, fontWeight: 800, color: colors.textPrimary, margin: 0 }}>
                    Top Spending Categories
                  </h3>
                  <button
                    onClick={() => navigate('/app/reports')}
                    title="View Reports"
                    style={{
                      width: 28, height: 28, borderRadius: '50%',
                      background: colors.pillBg, border: colors.pillBorder,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: colors.textPrimary, cursor: 'pointer',
                    }}
                  >
                    <ArrowUpRight size={13} />
                  </button>
                </div>

                <div style={{ fontSize: 12, color: colors.textMuted, fontWeight: 500, marginBottom: 16 }}>
                  Where your outflows are going
                </div>

                {topExpenseCategories.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                    {topExpenseCategories.map((cat) => (
                      <div key={cat.name}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
                          <span style={{ fontSize: 12.5, fontWeight: 600, color: colors.textPrimary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '58%' }}>
                            {cat.name}
                          </span>
                          <span style={{ fontSize: 12.5, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif', color: colors.textPrimary }}>
                            {formatCurrency(cat.amount)}
                            <span style={{ fontSize: 11, fontWeight: 500, color: colors.textMuted, marginLeft: 5 }}>({cat.pct}%)</span>
                          </span>
                        </div>
                        <div style={{
                          width: '100%', height: 7, borderRadius: 6,
                          background: isDark ? 'rgba(255,255,255,0.08)' : '#f1f5f9',
                          overflow: 'hidden',
                        }}>
                          <div style={{
                            width: `${Math.max(cat.pct, 4)}%`, height: '100%', borderRadius: 6,
                            background: `linear-gradient(90deg, ${colors.purpleDark}, ${colors.purpleLight})`,
                          }} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: 12.5, color: colors.textMuted, padding: '16px 0', textAlign: 'center' }}>
                    Record expenses to see your category breakdown.
                  </div>
                )}

                {/* Low Stock Inventory Alert (pulled from Inventory page) */}
                {lowStockItems.length > 0 && (
                  <div
                    onClick={() => navigate('/app/inventory')}
                    style={{
                      marginTop: 18,
                      padding: '12px 14px',
                      borderRadius: 14,
                      background: isDark ? 'rgba(245, 158, 11, 0.12)' : '#fffbeb',
                      border: `1px solid ${isDark ? 'rgba(245, 158, 11, 0.28)' : '#fde68a'}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <Package size={16} color={isDark ? '#fbbf24' : '#d97706'} />
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: isDark ? '#fbbf24' : '#b45309' }}>
                          {lowStockItems.length} Low Stock Item{lowStockItems.length === 1 ? '' : 's'}
                        </div>
                        <div style={{ fontSize: 11, color: colors.textMuted }}>
                          {lowStockItems[0].name}{lowStockItems.length > 1 ? ` +${lowStockItems.length - 1} more` : ''}
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight size={14} color={isDark ? '#fbbf24' : '#b45309'} />
                  </div>
                )}
              </div>

              {/* Linked Bank Accounts Summary (when connected) */}
              {connectedBankAccounts.length > 0 && (
                <div
                  style={{
                    background: colors.cardBg,
                    border: `1px solid ${colors.cardBorder}`,
                    borderRadius: 16,
                    padding: '16px 18px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: colors.textPrimary }}>
                      Connected Bank{connectedBankAccounts.length === 1 ? '' : 's'} ({connectedBankAccounts.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate('/app/settings?tab=accounts')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--accent-light)',
                        fontSize: 11.5,
                        fontWeight: 600,
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      Manage ↗
                    </button>
                  </div>
                  {connectedBankAccounts.map((acc: any) => (
                    <div
                      key={acc.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: isDark ? 'rgba(255,255,255,0.03)' : '#f8fafc',
                        border: `1px solid ${colors.cardBorder}`,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: colors.textPrimary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {acc.name || acc.institution || acc.bank_name || 'Bank Account'}
                        </div>
                        <div style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
                          {acc.sync_source === 'email' ? 'Email Sync' : acc.mono_account_id ? 'Mono Sync' : 'Linked Bank'}
                          {acc.sync_account_id ? ` · ••••${String(acc.sync_account_id).slice(-4)}` : ''}
                        </div>
                      </div>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: colors.textPrimary, fontFamily: 'Space Grotesk, sans-serif', flexShrink: 0 }}>
                        {formatCurrency(Number(acc.balance) || 0)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Connect Bank Account Clean Card */}
              <div 
                onClick={() => setIsBankChoiceOpen(true)}
                style={{
                  background: colors.cardBg,
                  borderRadius: 20,
                  border: `1.5px dashed ${colors.purpleBorder}`,
                  padding: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={e => {
                  (e.currentTarget.style.borderColor = colors.purple);
                  (e.currentTarget.style.background = colors.purpleDim);
                }}
                onMouseLeave={e => {
                  (e.currentTarget.style.borderColor = colors.purpleBorder);
                  (e.currentTarget.style.background = colors.cardBg);
                }}
              >
                <div style={{
                  width: 40, height: 40, borderRadius: 12,
                  background: colors.purple,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#ffffff', flexShrink: 0,
                }}>
                  <Plus size={18} strokeWidth={2.5} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: colors.textPrimary }}>
                    Connect Bank Account
                  </div>
                  <div style={{ fontSize: 11.5, color: colors.textMuted, marginTop: 2 }}>
                    Sync transactions via Email Sync or Mono
                  </div>
                </div>
              </div>

            </div>
          </div>
        </>
      )}

      {/* Modals */}
      <BankConnectChoiceModal
        open={isBankChoiceOpen}
        onClose={() => setIsBankChoiceOpen(false)}
        onSuccess={loadData}
      />

      <QuickAddModal 
        open={isQuickAddOpen}
        onClose={() => { setIsQuickAddOpen(false); loadData(); }}
      />

      {/* Underlying Transactions Drill-Down Modal */}
      <Modal
        open={!!drilldownPeriod}
        onClose={() => setDrilldownPeriod(null)}
        title={`Underlying Transactions — ${drilldownPeriod?.fullLabel || ''}`}
        size="md"
      >
        {drilldownPeriod && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
              <div style={{ padding: '10px 12px', borderRadius: 10, background: colors.greenDim, border: `1px solid ${colors.greenBorder}` }}>
                <div style={{ fontSize: 11, color: colors.textMuted, fontWeight: 600 }}>In</div>
                <div style={{ fontSize: 15, fontWeight: 800, color: colors.green, fontFamily: 'Space Grotesk, sans-serif' }}>
                  {formatCurrency(drilldownPeriod.transactions.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0))}
                </div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: 10, background: colors.expenseDim, border: `1px solid ${colors.expenseBorder}` }}>
                <div style={{ fontSize: 11, color: colors.textMuted, fontWeight: 600 }}>Out</div>
                <div style={{ fontSize: 15, fontWeight: 800, color: colors.expenseBar, fontFamily: 'Space Grotesk, sans-serif' }}>
                  {formatCurrency(drilldownPeriod.transactions.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0))}
                </div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: 10, background: colors.pillBg, border: colors.pillBorder }}>
                <div style={{ fontSize: 11, color: colors.textMuted, fontWeight: 600 }}>Count</div>
                <div style={{ fontSize: 15, fontWeight: 800, color: colors.textPrimary, fontFamily: 'Space Grotesk, sans-serif' }}>
                  {drilldownPeriod.transactions.length}
                </div>
              </div>
            </div>

            {drilldownPeriod.transactions.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '28px 12px', color: colors.textMuted, fontSize: 13 }}>
                No transactions recorded in this period.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 340, overflowY: 'auto' }}>
                {drilldownPeriod.transactions.map((tx) => (
                  <TransactionRowItem
                    key={tx.id}
                    tx={tx}
                    colors={colors}
                    isDark={isDark}
                    onClick={() => {
                      setDrilldownPeriod(null);
                      navigate('/app/transactions');
                    }}
                  />
                ))}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 6, borderTop: '1px solid var(--bg-border)' }}>
              <button
                type="button"
                onClick={() => {
                  setDrilldownPeriod(null);
                  navigate('/app/transactions');
                }}
                style={{
                  padding: '8px 14px',
                  borderRadius: 10,
                  background: colors.purple,
                  color: '#ffffff',
                  border: 'none',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Open Full Transactions Ledger
              </button>
            </div>
          </div>
        )}
      </Modal>
      <WhatsAppConnectModal isOpen={isWaConnectOpen} onClose={() => setIsWaConnectOpen(false)} />
    </div>
  );
}

// --- Custom Recharts Tooltip ---
function CustomChartTooltip({ active, payload, label, isDark, colors }: any) {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    const net = (data.moneyIn || 0) - (data.moneyOut || 0);
    return (
      <div style={{
        background: isDark ? '#1f1f23' : '#111827',
        color: '#ffffff',
        padding: '10px 14px',
        borderRadius: 12,
        boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
        fontSize: 12,
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        border: '1px solid rgba(255,255,255,0.1)',
      }}>
        <div style={{ fontWeight: 700, color: '#ffffff', marginBottom: 2 }}>{data.fullLabel || label}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: colors.green }} />
          <span>In: <strong>{formatCurrency(data.moneyIn)}</strong></span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, opacity: 0.9 }}>
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: colors.expenseBar }} />
          <span>Out: <strong>{formatCurrency(data.moneyOut)}</strong></span>
        </div>
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', marginTop: 3, paddingTop: 4, display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ opacity: 0.8 }}>Net:</span>
          <strong style={{ color: net >= 0 ? '#4ade80' : '#fb7185' }}>{net >= 0 ? '+' : ''}{formatCurrency(net)}</strong>
        </div>
        <div style={{ fontSize: 10.5, opacity: 0.65, marginTop: 2 }}>
          Click bar to view {(data.transactions || []).length} transaction{(data.transactions || []).length === 1 ? '' : 's'}
        </div>
      </div>
    );
  }
  return null;
}

// --- Recent Transaction Row Item ---
function TransactionRowItem({ tx, colors, isDark, onClick }: { tx: Transaction; colors: any; isDark: boolean; onClick: () => void }) {
  const isIncome = tx.type === 'income';
  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 10px',
        borderRadius: 12,
        cursor: 'pointer',
        transition: 'background 0.15s ease',
      }}
      onMouseEnter={e => (e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)')}
      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
        <div style={{
          width: 32, height: 32, borderRadius: 10,
          background: isIncome ? colors.greenDim : colors.expenseDim,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}>
          {isIncome ? (
            <ArrowUpRight size={15} color={colors.green} />
          ) : (
            <ArrowDownRight size={15} color={colors.expenseBar} />
          )}
        </div>

        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{
            fontSize: 13,
            fontWeight: 600,
            color: colors.textPrimary,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}>
            {cleanDescription(tx.description) || (tx.category as any)?.name || 'Transaction'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
            <span style={{ fontSize: 11, color: colors.textMuted }}>{formatDate(tx.date)}</span>
            {(tx.category as any)?.name && (
              <span style={{
                fontSize: 10,
                padding: '1px 6px',
                borderRadius: 4,
                background: colors.pillBg,
                color: colors.textSecondary,
                fontWeight: 500,
              }}>
                {(tx.category as any).name}
              </span>
            )}
          </div>
        </div>
      </div>

      <div style={{
        fontSize: 13.5,
        fontWeight: 700,
        fontFamily: 'Space Grotesk, sans-serif',
        color: isIncome ? colors.green : colors.textPrimary,
        flexShrink: 0,
        marginLeft: 12,
      }}>
        {isIncome ? '+' : '-'}{formatCurrency(tx.amount)}
      </div>
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  return 'evening';
}
