import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  TrendingUp, TrendingDown, ChartBar as BarChart2, Download, ChevronDown,
  CreditCard, Target, Users, Package, Receipt, Building2, ArrowUpRight, ArrowDownRight
} from 'lucide-react';
import { downloadCSV } from '../lib/export';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, Legend, PieChart, Pie, Cell
} from 'recharts';
import { supabase, type Transaction, type Invoice } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, formatDate, cleanDescription } from '../lib/format';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const PIE_COLORS = ['#22c55e', '#f59e0b', '#8b5cf6', '#ef4444', '#0ea5e9'];

type ReportTab = 'overview' | 'sales' | 'expenses';
type Granularity = 'daily' | 'weekly' | 'monthly' | 'yearly';
type RangePreset = '1m' | '3m' | '6m' | '12m' | 'all';

function getDateRangeForPreset(preset: RangePreset): { start: Date | null; prevStart: Date | null; prevEnd: Date | null; label: string } {
  const now = new Date();
  now.setHours(23, 59, 59, 999);
  if (preset === 'all') return { start: null, prevStart: null, prevEnd: null, label: 'All Time' };

  const days = preset === '1m' ? 30 : preset === '3m' ? 90 : preset === '6m' ? 180 : 365;
  const start = new Date(now);
  start.setDate(now.getDate() - days);
  start.setHours(0, 0, 0, 0);

  const prevEnd = new Date(start);
  prevEnd.setMilliseconds(-1);
  const prevStart = new Date(prevEnd);
  prevStart.setDate(prevEnd.getDate() - days);
  prevStart.setHours(0, 0, 0, 0);

  const label =
    preset === '1m' ? 'Last 30 Days' :
    preset === '3m' ? 'Last 3 Months' :
    preset === '6m' ? 'Last 6 Months' : 'Last 12 Months';

  return { start, prevStart, prevEnd, label };
}

export default function ReportsPage() {
  const { user, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<ReportTab>('overview');
  const [granularity, setGranularity] = useState<Granularity>('monthly');
  const [rangePreset, setRangePreset] = useState<RangePreset>('6m');

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [invoices, setInvoices] = useState<(Invoice & { items?: any[] })[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [bills, setBills] = useState<any[]>([]);
  const [agreements, setAgreements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showExportMenu, setShowExportMenu] = useState(false);

  const [drilldown, setDrilldown] = useState<{ title: string; transactions: Transaction[] } | null>(null);

  useEffect(() => {
    if (effectiveUserId) loadData();
  }, [effectiveUserId]);

  async function loadData() {
    setLoading(true);
    try {
      const [txsRes, invRes, expRes, billsRes, agreementsRes] = await Promise.all([
        supabase
          .from('transactions')
          .select('*, category:categories(*)')
          .eq('user_id', effectiveUserId!)
          .order('date', { ascending: true }),
        supabase
          .from('invoices')
          .select('*, items:invoice_items(*)')
          .eq('user_id', effectiveUserId!)
          .order('issue_date', { ascending: false }),
        supabase
          .from('expenses')
          .select('*, category:categories(*)')
          .eq('user_id', effectiveUserId!)
          .order('date', { ascending: false }),
        supabase
          .from('bills')
          .select('*, category:categories(*), bill_payments(*)')
          .eq('user_id', effectiveUserId!)
          .order('due_date', { ascending: true }),
        supabase
          .from('service_agreements')
          .select('*, worker:external_workers(*), contractor_payments(*)')
          .eq('user_id', effectiveUserId!),
      ]);
      setTransactions(txsRes.data || []);
      setInvoices((invRes.data as any[]) || []);
      setExpenses(expRes.data || []);
      setBills(billsRes.data || []);
      setAgreements(agreementsRes.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  // ── 1. INCOME & EXPENSES (Daily / Weekly / Monthly / Yearly + Drill-down) ──
  const activitySeries = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (granularity === 'daily') {
      return Array.from({ length: 14 }, (_, i) => {
        const d = new Date(today);
        d.setDate(today.getDate() - (13 - i));
        const iso = d.toISOString().slice(0, 10);
        const txs = transactions.filter(t => (t.date || '').slice(0, 10) === iso);
        const income = txs.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
        const exp = txs.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
        return {
          label: `${MONTHS[d.getMonth()]} ${d.getDate()}`,
          fullLabel: d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }),
          income,
          expenses: exp,
          net: income - exp,
          transactions: txs,
        };
      });
    }

    if (granularity === 'weekly') {
      return Array.from({ length: 8 }, (_, i) => {
        const end = new Date(today);
        end.setDate(today.getDate() - (7 - i) * 7);
        const start = new Date(end);
        start.setDate(end.getDate() - 6);
        const startIso = start.toISOString().slice(0, 10);
        const endIso = end.toISOString().slice(0, 10);
        const txs = transactions.filter(t => {
          const td = (t.date || '').slice(0, 10);
          return td >= startIso && td <= endIso;
        });
        const income = txs.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
        const exp = txs.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
        return {
          label: `${MONTHS[start.getMonth()]} ${start.getDate()}`,
          fullLabel: `${MONTHS[start.getMonth()]} ${start.getDate()} – ${MONTHS[end.getMonth()]} ${end.getDate()}`,
          income,
          expenses: exp,
          net: income - exp,
          transactions: txs,
        };
      });
    }

    if (granularity === 'yearly') {
      const yr = today.getFullYear();
      return [yr - 3, yr - 2, yr - 1, yr].map((y) => {
        const txs = transactions.filter(t => t.date && new Date(t.date).getFullYear() === y);
        const income = txs.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
        const exp = txs.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
        return {
          label: String(y),
          fullLabel: `Year ${y}`,
          income,
          expenses: exp,
          net: income - exp,
          transactions: txs,
        };
      });
    }

    // Monthly (12 months of current year, equally spaced)
    const yr = today.getFullYear();
    return MONTHS.map((m, idx) => {
      const txs = transactions.filter(t => {
        if (!t.date) return false;
        const td = new Date(t.date);
        return td.getMonth() === idx && td.getFullYear() === yr;
      });
      const income = txs.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
      const exp = txs.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
      return {
        label: m,
        fullLabel: `${m} ${yr}`,
        income,
        expenses: exp,
        net: income - exp,
        transactions: txs,
      };
    });
  }, [transactions, granularity]);

  const categoryData = useMemo(() => {
    const categoryMap = new Map<string, { income: number; expense: number }>();
    transactions.forEach(t => {
      const cat = (t.category as any)?.name || 'Uncategorized';
      const cur = categoryMap.get(cat) || { income: 0, expense: 0 };
      if (t.type === 'income') cur.income += Number(t.amount || 0);
      if (t.type === 'expense') cur.expense += Number(t.amount || 0);
      categoryMap.set(cat, cur);
    });
    return Array.from(categoryMap.entries())
      .map(([name, v]) => ({ name, ...v, total: v.income + v.expense }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [transactions]);

  const totalIncome = transactions.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
  const totalExpensesAll = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
  const netProfit = totalIncome - totalExpensesAll;
  const profitMargin = totalIncome > 0 ? (netProfit / totalIncome) * 100 : 0;

  // ── 2. SALES REPORTS COMPUTATION ──
  const rangeInfo = useMemo(() => getDateRangeForPreset(rangePreset), [rangePreset]);

  const salesMetrics = useMemo(() => {
    const validInvoices = invoices.filter(i => i.status !== 'cancelled');
    const inPeriod = validInvoices.filter(i => {
      if (!rangeInfo.start) return true;
      const d = new Date(i.issue_date || i.created_at);
      return d >= rangeInfo.start;
    });
    const inPrevPeriod = rangeInfo.prevStart && rangeInfo.prevEnd
      ? validInvoices.filter(i => {
          const d = new Date(i.issue_date || i.created_at);
          return d >= rangeInfo.prevStart! && d <= rangeInfo.prevEnd!;
        })
      : [];

    const totalSales = inPeriod.reduce((s, i) => s + Number(i.total || 0), 0);
    const prevSales = inPrevPeriod.reduce((s, i) => s + Number(i.total || 0), 0);
    const salesChangePct = prevSales > 0 ? ((totalSales - prevSales) / prevSales) * 100 : (totalSales > 0 ? 100 : 0);

    // Paid vs Unpaid
    let paidAmount = 0;
    let unpaidAmount = 0;
    let paidCount = 0;
    let unpaidCount = 0;
    let partialCount = 0;
    inPeriod.forEach(inv => {
      const tot = Number(inv.total || 0);
      const paid = inv.status === 'paid' ? tot : Math.min(tot, Number(inv.amount_paid || 0));
      const rem = Math.max(0, tot - paid);
      paidAmount += paid;
      unpaidAmount += rem;
      if (inv.status === 'paid') paidCount++;
      else if (inv.status === 'partially_paid') partialCount++;
      else unpaidCount++;
    });

    // Sales by Customer & Top Customers
    const custMap = new Map<string, { name: string; revenue: number; paid: number; unpaid: number; count: number }>();
    inPeriod.forEach(inv => {
      const name = (inv.client_name || 'Walk-in Customer').trim();
      const tot = Number(inv.total || 0);
      const paid = inv.status === 'paid' ? tot : Math.min(tot, Number(inv.amount_paid || 0));
      const cur = custMap.get(name) || { name, revenue: 0, paid: 0, unpaid: 0, count: 0 };
      cur.revenue += tot;
      cur.paid += paid;
      cur.unpaid += Math.max(0, tot - paid);
      cur.count += 1;
      custMap.set(name, cur);
    });
    const byCustomer = Array.from(custMap.values()).sort((a, b) => b.revenue - a.revenue);
    const topCustomers = byCustomer.slice(0, 5);

    // Sales by Product or Service
    const prodMap = new Map<string, { name: string; quantity: number; revenue: number; invoices: number }>();
    inPeriod.forEach(inv => {
      const lineItems = inv.items || [];
      if (lineItems.length === 0) {
        const cur = prodMap.get('General Service / Unitemised') || { name: 'General Service / Unitemised', quantity: 0, revenue: 0, invoices: 0 };
        cur.quantity += 1;
        cur.revenue += Number(inv.total || 0);
        cur.invoices += 1;
        prodMap.set('General Service / Unitemised', cur);
      } else {
        lineItems.forEach((it: any) => {
          const name = (it.description || 'Unnamed Item').trim();
          const cur = prodMap.get(name) || { name, quantity: 0, revenue: 0, invoices: 0 };
          cur.quantity += Number(it.quantity || 1);
          cur.revenue += Number(it.amount || (Number(it.quantity || 1) * Number(it.unit_price || 0)));
          cur.invoices += 1;
          prodMap.set(name, cur);
        });
      }
    });
    const byProduct = Array.from(prodMap.values()).sort((a, b) => b.revenue - a.revenue);

    // Sales Trends (Monthly across selected window or 12 months)
    const monthsCount = rangePreset === '3m' ? 3 : rangePreset === '6m' ? 6 : 12;
    const now = new Date();
    const trends = Array.from({ length: monthsCount }, (_, idx) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (monthsCount - 1 - idx), 1);
      const mInvs = validInvoices.filter(inv => {
        const idate = new Date(inv.issue_date || inv.created_at);
        return idate.getMonth() === d.getMonth() && idate.getFullYear() === d.getFullYear();
      });
      const invoiced = mInvs.reduce((s, i) => s + Number(i.total || 0), 0);
      const collected = mInvs.reduce((s, i) => s + (i.status === 'paid' ? Number(i.total || 0) : Number(i.amount_paid || 0)), 0);
      return {
        month: MONTHS[d.getMonth()],
        invoiced,
        collected,
        count: mInvs.length,
      };
    });

    const paidVsUnpaidChart = [
      { name: 'Paid', value: paidAmount },
      { name: 'Unpaid / Balance', value: unpaidAmount },
    ].filter(x => x.value > 0);

    return {
      totalSales,
      prevSales,
      salesChangePct,
      invoiceCount: inPeriod.length,
      paidAmount,
      unpaidAmount,
      paidCount,
      partialCount,
      unpaidCount,
      byCustomer,
      topCustomers,
      byProduct,
      trends,
      paidVsUnpaidChart,
    };
  }, [invoices, rangeInfo, rangePreset]);

  // ── 3. EXPENSE REPORTS COMPUTATION ──
  const expenseMetrics = useMemo(() => {
    // Combine transactions(expense) + dedicated expenses table (avoiding double-count by preferring transactions if expenses is empty, or unifying cleanly)
    const unified = [
      ...expenses.map(e => ({
        id: `exp-${e.id}`,
        date: e.date,
        amount: Number(e.amount || 0),
        category: e.category?.name || 'Uncategorized',
        supplier: e.vendor || 'Direct / General',
        description: e.description || e.vendor || 'Expense',
      })),
      ...transactions
        .filter(t => t.type === 'expense')
        .map(t => ({
          id: `tx-${t.id}`,
          date: t.date,
          amount: Number(t.amount || 0),
          category: (t.category as any)?.name || (t as any).ai_category || 'Uncategorized',
          supplier: cleanDescription(t.description) || 'General Supplier',
          description: cleanDescription(t.description) || 'Expense',
        })),
    ];

    // If both tables have entries, deduplicate identical date+amount entries so totals stay accurate
    const seenKeys = new Set<string>();
    const deduped = unified.filter(item => {
      const k = `${(item.date || '').slice(0, 10)}|${item.amount.toFixed(2)}`;
      if (item.id.startsWith('tx-') && seenKeys.has(k)) return false;
      seenKeys.add(k);
      return true;
    });

    const inPeriod = deduped.filter(e => {
      if (!rangeInfo.start) return true;
      return new Date(e.date) >= rangeInfo.start;
    });
    const inPrevPeriod = rangeInfo.prevStart && rangeInfo.prevEnd
      ? deduped.filter(e => {
          const d = new Date(e.date);
          return d >= rangeInfo.prevStart! && d <= rangeInfo.prevEnd!;
        })
      : [];

    const totalExpenses = inPeriod.reduce((s, e) => s + e.amount, 0);
    const prevExpenses = inPrevPeriod.reduce((s, e) => s + e.amount, 0);
    const expenseDiff = totalExpenses - prevExpenses;
    const expenseChangePct = prevExpenses > 0 ? ((totalExpenses - prevExpenses) / prevExpenses) * 100 : (totalExpenses > 0 ? 100 : 0);

    // Expenses by Category & Highest Categories
    const catMap = new Map<string, { name: string; amount: number; count: number }>();
    inPeriod.forEach(e => {
      const cur = catMap.get(e.category) || { name: e.category, amount: 0, count: 0 };
      cur.amount += e.amount;
      cur.count += 1;
      catMap.set(e.category, cur);
    });
    const byCategory = Array.from(catMap.values()).sort((a, b) => b.amount - a.amount);
    const highestCategories = byCategory.slice(0, 5);

    // Expenses by Supplier (incorporating expenses.vendor, bills.vendor, and transaction descriptions)
    const supMap = new Map<string, { name: string; amount: number; count: number }>();
    inPeriod.forEach(e => {
      const name = (e.supplier || 'General Supplier').trim();
      const cur = supMap.get(name) || { name, amount: 0, count: 0 };
      cur.amount += e.amount;
      cur.count += 1;
      supMap.set(name, cur);
    });
    bills.forEach(b => {
      if (rangeInfo.start && new Date(b.bill_date || b.due_date) < rangeInfo.start) return;
      const name = (b.vendor || 'Bill Vendor').trim();
      const cur = supMap.get(name) || { name, amount: 0, count: 0 };
      if (!expenses.some(e => e.vendor === name && Number(e.amount) === Number(b.amount))) {
        cur.amount += Number(b.amount || 0);
        cur.count += 1;
        supMap.set(name, cur);
      }
    });
    const bySupplier = Array.from(supMap.values()).sort((a, b) => b.amount - a.amount);

    // Monthly Expense Trends (12 months equally spaced)
    const monthsCount = rangePreset === '3m' ? 3 : rangePreset === '6m' ? 6 : 12;
    const now = new Date();
    const monthlyTrends = Array.from({ length: monthsCount }, (_, idx) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (monthsCount - 1 - idx), 1);
      const mExps = deduped.filter(e => {
        const ed = new Date(e.date);
        return ed.getMonth() === d.getMonth() && ed.getFullYear() === d.getFullYear();
      });
      return {
        month: MONTHS[d.getMonth()],
        amount: mExps.reduce((s, e) => s + e.amount, 0),
        count: mExps.length,
      };
    });

    return {
      totalExpenses,
      prevExpenses,
      expenseDiff,
      expenseChangePct,
      entryCount: inPeriod.length,
      byCategory,
      highestCategories,
      bySupplier,
      monthlyTrends,
    };
  }, [expenses, transactions, bills, rangeInfo, rangePreset]);

  // ── CSV EXPORTS ──
  function handleExportCSV() {
    const rows: (string | number)[][] = activitySeries.map(d => [d.fullLabel, d.income, d.expenses, d.net]);
    downloadCSV(`income-expense-report-${granularity}.csv`, ['Period', 'Income (NGN)', 'Expenses (NGN)', 'Net (NGN)'], rows);
    setShowExportMenu(false);
  }

  function handleExportSalesReport() {
    const rows = salesMetrics.byCustomer.map(c => [c.name, c.count, c.revenue, c.paid, c.unpaid]);
    downloadCSV(`sales-report-${rangePreset}.csv`, ['Customer', 'Invoices', 'Total Sales (NGN)', 'Paid (NGN)', 'Unpaid (NGN)'], rows);
    setShowExportMenu(false);
  }

  function handleExportExpenses() {
    const rows = expenseMetrics.byCategory.map(c => [c.name, c.count, c.amount]);
    downloadCSV(`expense-report-${rangePreset}.csv`, ['Category', 'Entries', 'Total Expenses (NGN)'], rows);
    setShowExportMenu(false);
  }

  function handleExportOutstandingBills() {
    const outstanding = bills.filter(b => {
      const paid = (b.bill_payments || []).reduce((sum: number, p: any) => sum + Number(p.amount), 0);
      return Math.max(0, Number(b.amount) - paid) > 0;
    });
    const rows = outstanding.map(b => {
      const paid = (b.bill_payments || []).reduce((sum: number, p: any) => sum + Number(p.amount), 0);
      const bal = Number(b.amount) - paid;
      return [b.bill_number, b.vendor, b.bill_date, b.due_date, b.amount, bal, b.status, b.description || '—'];
    });
    downloadCSV('outstanding-bills.csv', ['Bill Number', 'Vendor', 'Bill Date', 'Due Date', 'Total Amount (NGN)', 'Outstanding (NGN)', 'Status', 'Description'], rows);
    setShowExportMenu(false);
  }

  function handleExportContractors() {
    const rows = agreements.map(a => {
      const totalPaid = (a.contractor_payments || []).reduce((sum: number, p: any) => sum + Number(p.amount), 0);
      const outstanding = Number(a.agreed_amount) - totalPaid;
      return [a.worker?.name || '—', a.title, a.category, a.agreed_amount, totalPaid, outstanding, a.status];
    });
    downloadCSV('contractor-spending.csv', ['Contractor Name', 'Agreement/Job', 'Category', 'Agreed Amount (NGN)', 'Paid Amount (NGN)', 'Outstanding (NGN)', 'Status'], rows);
    setShowExportMenu(false);
  }

  const summaryStats = [
    { label: 'Total Revenue', value: formatCurrency(totalIncome), color: 'var(--success)', icon: TrendingUp },
    { label: 'Total Expenses', value: formatCurrency(totalExpensesAll), color: 'var(--error)', icon: TrendingDown },
    { label: 'Net Profit/Loss', value: `${netProfit < 0 ? '-' : ''}${formatCurrency(Math.abs(netProfit))}`, color: netProfit >= 0 ? 'var(--success)' : 'var(--error)', icon: BarChart2 },
    { label: 'Profit Margin', value: `${profitMargin.toFixed(1)}%`, color: profitMargin >= 0 ? 'var(--success)' : 'var(--error)', icon: TrendingUp },
  ];

  return (
    <div className="mobile-p-4" style={{ padding: 24, maxWidth: 1140, animation: 'fadeIn 0.3s ease' }}>
      {/* Header */}
      <div className="mobile-col mobile-gap-4" style={{ marginBottom: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 22, marginBottom: 4 }}>Financial Reports</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Income &amp; Expenses, Sales Reports, and Expense Analytics</p>
        </div>
        <div style={{ position: 'relative' }}>
          <Button variant="secondary" icon={<Download size={14} />} onClick={() => setShowExportMenu(v => !v)}>
            Export <ChevronDown size={11} style={{ marginLeft: 2 }} />
          </Button>
          {showExportMenu && (
            <div style={{ position: 'absolute', top: '100%', right: 0, marginTop: 4, background: 'var(--bg-card)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-md)', zIndex: 100, minWidth: 230, overflow: 'hidden' }}>
              {[
                { label: 'Income vs Expenses CSV', onClick: handleExportCSV },
                { label: 'Sales by Customer CSV', onClick: handleExportSalesReport },
                { label: 'Expenses by Category CSV', onClick: handleExportExpenses },
                { label: 'Outstanding Bills CSV', onClick: handleExportOutstandingBills },
                { label: 'Contractor Spending CSV', onClick: handleExportContractors },
              ].map((item, idx) => (
                <button
                  key={item.label}
                  onClick={item.onClick}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '10px 14px', fontSize: 13,
                    color: 'var(--text-primary)', borderTop: idx > 0 ? '1px solid var(--bg-border)' : 'none',
                    borderLeft: 'none', borderRight: 'none', borderBottom: 'none',
                    background: 'transparent', textAlign: 'left', cursor: 'pointer',
                  }}
                  onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)'}
                  onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = 'transparent'}
                >
                  <Download size={13} color="var(--text-muted)" /> {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Report Tabs */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 22 }}>
        <div style={{ display: 'inline-flex', padding: 4, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-lg)', gap: 4 }}>
          {([
            { id: 'overview', label: 'Income & Expenses' },
            { id: 'sales', label: 'Sales Reports' },
            { id: 'expenses', label: 'Expense Reports' },
          ] as const).map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              style={{
                padding: '7px 16px',
                borderRadius: 'var(--radius-md)',
                border: 'none',
                background: activeTab === t.id ? 'var(--accent-primary)' : 'transparent',
                color: activeTab === t.id ? '#ffffff' : 'var(--text-secondary)',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Period Filter (for Sales & Expense Reports) */}
        {activeTab !== 'overview' && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 500 }}>Period:</span>
            {([
              { id: '1m', label: '30 Days' },
              { id: '3m', label: '3 Months' },
              { id: '6m', label: '6 Months' },
              { id: '12m', label: '12 Months' },
              { id: 'all', label: 'All Time' },
            ] as const).map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => setRangePreset(p.id)}
                style={{
                  padding: '5px 11px', borderRadius: 'var(--radius-sm)', fontSize: 12, fontWeight: 600,
                  background: rangePreset === p.id ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                  color: rangePreset === p.id ? '#ffffff' : 'var(--text-secondary)',
                  border: `1px solid ${rangePreset === p.id ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                  cursor: 'pointer',
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Quick Navigation Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14, marginBottom: 24 }}>
        <Card hoverable onClick={() => navigate('/app/profit-loss')} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', cursor: 'pointer' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 38, background: 'var(--success-dim)', borderRadius: 10 }}>
            <TrendingUp size={18} color="var(--success)" />
          </div>
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 700 }}>Profit &amp; Loss</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Full P&amp;L statement</div>
          </div>
        </Card>
        <Card hoverable onClick={() => navigate('/app/expenses')} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', cursor: 'pointer' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 38, background: 'var(--accent-dim)', borderRadius: 10 }}>
            <TrendingDown size={18} color="var(--accent-primary)" />
          </div>
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 700 }}>Expenses</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Paid business outflows</div>
          </div>
        </Card>
        <Card hoverable onClick={() => navigate('/app/bills')} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', cursor: 'pointer' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 38, background: 'var(--warning-dim)', borderRadius: 10 }}>
            <CreditCard size={18} color="var(--warning)" />
          </div>
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 700 }}>Bills</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Outstanding obligations</div>
          </div>
        </Card>
        <Card hoverable onClick={() => navigate('/app/budgets')} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', cursor: 'pointer' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 38, background: 'rgba(34, 197, 94, 0.14)', borderRadius: 10 }}>
            <Target size={18} color="#22c55e" />
          </div>
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 700 }}>Budgets</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Actual vs budget</div>
          </div>
        </Card>
      </div>

      {loading ? (
        <div className="mobile-grid-2 mobile-gap-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
          {[1, 2, 3, 4].map(i => <div key={i} className="skeleton" style={{ height: 90 }} />)}
        </div>
      ) : activeTab === 'overview' ? (
        /* ═══════════════════ TAB 1: INCOME & EXPENSES ═══════════════════ */
        <>
          <div className="mobile-grid-2 mobile-gap-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 22 }}>
            {summaryStats.map(s => (
              <Card key={s.label} hoverable>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <div style={{ width: 32, height: 32, borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <s.icon size={16} color={s.color} />
                  </div>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{s.label}</div>
                <div className="mobile-stat-value" style={{ fontSize: 18, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif', color: s.color }}>{s.value}</div>
              </Card>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 13, color: 'var(--text-muted)', marginRight: 4 }}>Activity View:</span>
              {(['daily', 'weekly', 'monthly', 'yearly'] as const).map(g => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularity(g)}
                  style={{
                    padding: '6px 13px', borderRadius: 'var(--radius-sm)', fontSize: 12, fontWeight: 600,
                    background: granularity === g ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                    color: granularity === g ? '#ffffff' : 'var(--text-secondary)',
                    border: `1px solid ${granularity === g ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                    cursor: 'pointer', textTransform: 'capitalize',
                  }}
                >
                  {g}
                </button>
              ))}
            </div>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Click any bar to view its underlying transactions
            </span>
          </div>

          <div className="mobile-grid-1 mobile-gap-4" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
            <Card>
              <h3 style={{ fontSize: 14, marginBottom: 14 }}>Income vs Expenses ({granularity})</h3>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart
                  data={activitySeries}
                  margin={{ top: 6, right: 12, bottom: 4, left: -12 }}
                  barCategoryGap="22%"
                  onClick={(state: any) => {
                    const p = state?.activePayload?.[0]?.payload;
                    if (p) setDrilldown({ title: p.fullLabel, transactions: p.transactions || [] });
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--bg-border)" vertical={false} />
                  <XAxis dataKey="label" interval={granularity === 'daily' ? 1 : 0} padding={{ left: 10, right: 10 }} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => v >= 1000000 ? `₦${(v / 1000000).toFixed(1)}M` : `₦${Math.round(v / 1000)}k`} />
                  <Tooltip
                    contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 8, fontSize: 12 }}
                    formatter={(v) => formatCurrency(Number(v))}
                  />
                  <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                  <Bar dataKey="income" fill="#22c55e" radius={[4, 4, 0, 0]} name="Income" style={{ cursor: 'pointer' }} />
                  <Bar dataKey="expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} name="Expenses" style={{ cursor: 'pointer' }} />
                </BarChart>
              </ResponsiveContainer>
            </Card>

            <Card>
              <h3 style={{ fontSize: 14, marginBottom: 14 }}>Net Cash Flow Trend</h3>
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={activitySeries} margin={{ top: 6, right: 12, bottom: 4, left: -12 }}>
                  <defs>
                    <linearGradient id="netGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--accent-primary)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--accent-primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--bg-border)" vertical={false} />
                  <XAxis dataKey="label" interval={granularity === 'daily' ? 1 : 0} padding={{ left: 10, right: 10 }} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => v >= 1000000 ? `₦${(v / 1000000).toFixed(1)}M` : `₦${Math.round(v / 1000)}k`} />
                  <Tooltip
                    contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 8, fontSize: 12 }}
                    formatter={(v) => formatCurrency(Number(v))}
                  />
                  <Area type="monotone" dataKey="net" stroke="var(--accent-primary)" fill="url(#netGrad)" strokeWidth={2} name="Net Flow" />
                </AreaChart>
              </ResponsiveContainer>
            </Card>
          </div>

          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 14, margin: 0 }}>Income &amp; Spending by Category</h3>
              <Button variant="secondary" onClick={() => navigate('/app/transactions')}>View All Transactions</Button>
            </div>
            {categoryData.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={categoryData} layout="vertical" margin={{ top: 0, right: 20, bottom: 0, left: 80 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--bg-border)" horizontal={false} />
                  <XAxis type="number" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `₦${(v / 1000).toFixed(0)}k`} />
                  <YAxis type="category" dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 8, fontSize: 12 }}
                    formatter={(v) => formatCurrency(Number(v))}
                  />
                  <Bar dataKey="income" fill="#22c55e" radius={[0, 3, 3, 0]} name="Income" stackId="a" />
                  <Bar dataKey="expense" fill="#f43f5e" radius={[0, 3, 3, 0]} name="Expense" stackId="b" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--text-muted)', fontSize: 13 }}>No data available</div>
            )}
          </Card>
        </>
      ) : activeTab === 'sales' ? (
        /* ═══════════════════ TAB 2: SALES REPORTS ═══════════════════ */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Sales KPI Cards */}
          <div className="mobile-grid-2 mobile-gap-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
            <Card>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Total Sales ({rangeInfo.label})</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--success)', fontFamily: 'Space Grotesk, sans-serif' }}>{formatCurrency(salesMetrics.totalSales)}</div>
              <div style={{ fontSize: 11.5, color: salesMetrics.salesChangePct >= 0 ? 'var(--success)' : 'var(--error)', marginTop: 4, fontWeight: 600 }}>
                {rangePreset !== 'all' ? `${salesMetrics.salesChangePct >= 0 ? '+' : ''}${salesMetrics.salesChangePct.toFixed(1)}% vs prior period` : `${salesMetrics.invoiceCount} invoices`}
              </div>
            </Card>
            <Card>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Paid Invoices</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: '#22c55e', fontFamily: 'Space Grotesk, sans-serif' }}>{formatCurrency(salesMetrics.paidAmount)}</div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>{salesMetrics.paidCount} fully paid · {salesMetrics.partialCount} partial</div>
            </Card>
            <Card>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Unpaid Invoices</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--warning)', fontFamily: 'Space Grotesk, sans-serif' }}>{formatCurrency(salesMetrics.unpaidAmount)}</div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>{salesMetrics.unpaidCount} unpaid / overdue</div>
            </Card>
            <Card>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Active Customers</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent-light)', fontFamily: 'Space Grotesk, sans-serif' }}>{salesMetrics.byCustomer.length}</div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>{salesMetrics.invoiceCount} total invoices</div>
            </Card>
          </div>

          {/* Sales Trends + Paid vs Unpaid */}
          <div className="mobile-grid-1 mobile-gap-4" style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 20 }}>
            <Card>
              <h3 style={{ fontSize: 14, marginBottom: 14 }}>Sales Trends (Invoiced vs Collected)</h3>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={salesMetrics.trends} margin={{ top: 6, right: 12, bottom: 4, left: -12 }} barCategoryGap="22%">
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--bg-border)" vertical={false} />
                  <XAxis dataKey="month" interval={0} padding={{ left: 10, right: 10 }} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => v >= 1000000 ? `₦${(v / 1000000).toFixed(1)}M` : `₦${Math.round(v / 1000)}k`} />
                  <Tooltip contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 8, fontSize: 12 }} formatter={(v) => formatCurrency(Number(v))} />
                  <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                  <Bar dataKey="invoiced" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="Invoiced Sales" />
                  <Bar dataKey="collected" fill="#22c55e" radius={[4, 4, 0, 0]} name="Collected (Paid)" />
                </BarChart>
              </ResponsiveContainer>
            </Card>

            <Card>
              <h3 style={{ fontSize: 14, marginBottom: 14 }}>Paid vs Unpaid Invoices</h3>
              {salesMetrics.paidVsUnpaidChart.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie data={salesMetrics.paidVsUnpaidChart} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={48} outerRadius={74} paddingAngle={3}>
                        {salesMetrics.paidVsUnpaidChart.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => formatCurrency(Number(v))} contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 8, fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 18, fontSize: 12, marginTop: 6 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#22c55e' }} />
                      Paid ({salesMetrics.totalSales > 0 ? Math.round((salesMetrics.paidAmount / salesMetrics.totalSales) * 100) : 0}%)
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#f59e0b' }} />
                      Unpaid ({salesMetrics.totalSales > 0 ? Math.round((salesMetrics.unpaidAmount / salesMetrics.totalSales) * 100) : 0}%)
                    </span>
                  </div>
                </>
              ) : (
                <div style={{ textAlign: 'center', padding: '56px 0', color: 'var(--text-muted)', fontSize: 13 }}>No invoices in this period</div>
              )}
            </Card>
          </div>

          {/* Top Customers by Revenue & Sales by Product/Service */}
          <div className="mobile-grid-1 mobile-gap-4" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <Card>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <Users size={16} color="var(--accent-light)" />
                <h3 style={{ fontSize: 14, margin: 0 }}>Top Customers by Revenue</h3>
              </div>
              {salesMetrics.topCustomers.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '28px 0', color: 'var(--text-muted)', fontSize: 13 }}>No customer sales in this period</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {salesMetrics.topCustomers.map((c, idx) => {
                    const pct = salesMetrics.totalSales > 0 ? Math.round((c.revenue / salesMetrics.totalSales) * 100) : 0;
                    return (
                      <div key={c.name}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{idx + 1}. {c.name}</span>
                          <span style={{ fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif' }}>{formatCurrency(c.revenue)} <span style={{ color: 'var(--text-muted)', fontWeight: 500, fontSize: 11 }}>({pct}%)</span></span>
                        </div>
                        <div style={{ height: 6, borderRadius: 999, background: 'var(--bg-elevated)', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${pct}%`, background: 'linear-gradient(90deg, #7c3aed, #22c55e)', borderRadius: 999 }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <Package size={16} color="var(--success)" />
                <h3 style={{ fontSize: 14, margin: 0 }}>Sales by Product or Service</h3>
              </div>
              {salesMetrics.byProduct.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '28px 0', color: 'var(--text-muted)', fontSize: 13 }}>No line items recorded in this period</div>
              ) : (
                <div style={{ maxHeight: 250, overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--bg-border)', color: 'var(--text-muted)', textAlign: 'left' }}>
                        <th style={{ padding: '6px 4px' }}>Product / Service</th>
                        <th style={{ padding: '6px 4px', textAlign: 'right' }}>Qty</th>
                        <th style={{ padding: '6px 4px', textAlign: 'right' }}>Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {salesMetrics.byProduct.slice(0, 12).map(p => (
                        <tr key={p.name} style={{ borderBottom: '1px solid var(--bg-border)' }}>
                          <td style={{ padding: '8px 4px', fontWeight: 500 }}>{p.name}</td>
                          <td style={{ padding: '8px 4px', textAlign: 'right', color: 'var(--text-secondary)' }}>{p.quantity}</td>
                          <td style={{ padding: '8px 4px', textAlign: 'right', fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif' }}>{formatCurrency(p.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>

          {/* Full Sales by Customer Table */}
          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Receipt size={16} color="var(--accent-light)" />
                <h3 style={{ fontSize: 14, margin: 0 }}>Sales by Customer</h3>
              </div>
              <Button variant="secondary" icon={<Download size={13} />} onClick={handleExportSalesReport}>Export CSV</Button>
            </div>
            {salesMetrics.byCustomer.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)', fontSize: 13 }}>No sales data for selected period</div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--bg-border)', color: 'var(--text-muted)', textAlign: 'left', fontSize: 11.5, textTransform: 'uppercase' }}>
                      <th style={{ padding: '8px 10px' }}>Customer</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Invoices</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Total Sales</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Paid</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Unpaid Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {salesMetrics.byCustomer.map(c => (
                      <tr key={c.name} style={{ borderBottom: '1px solid var(--bg-border)' }}>
                        <td style={{ padding: '10px', fontWeight: 600 }}>{c.name}</td>
                        <td style={{ padding: '10px', textAlign: 'right', color: 'var(--text-secondary)' }}>{c.count}</td>
                        <td style={{ padding: '10px', textAlign: 'right', fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif' }}>{formatCurrency(c.revenue)}</td>
                        <td style={{ padding: '10px', textAlign: 'right', color: 'var(--success)', fontWeight: 600 }}>{formatCurrency(c.paid)}</td>
                        <td style={{ padding: '10px', textAlign: 'right', color: c.unpaid > 0 ? 'var(--warning)' : 'var(--text-muted)', fontWeight: 600 }}>{formatCurrency(c.unpaid)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : (
        /* ═══════════════════ TAB 3: EXPENSE REPORTS ═══════════════════ */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Expense KPI & Period Comparison Cards */}
          <div className="mobile-grid-2 mobile-gap-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
            <Card>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Total Expenses ({rangeInfo.label})</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--error)', fontFamily: 'Space Grotesk, sans-serif' }}>{formatCurrency(expenseMetrics.totalExpenses)}</div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>{expenseMetrics.entryCount} expense entries</div>
            </Card>
            <Card>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Prior Period Comparison</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'Space Grotesk, sans-serif' }}>
                {rangePreset === 'all' ? '—' : formatCurrency(expenseMetrics.prevExpenses)}
              </div>
              <div style={{ fontSize: 11.5, marginTop: 4, fontWeight: 700, color: expenseMetrics.expenseDiff <= 0 ? 'var(--success)' : 'var(--error)' }}>
                {rangePreset === 'all'
                  ? 'Select a period to compare'
                  : `${expenseMetrics.expenseChangePct >= 0 ? '+' : ''}${expenseMetrics.expenseChangePct.toFixed(1)}% (${expenseMetrics.expenseDiff >= 0 ? '+' : '-'}${formatCurrency(Math.abs(expenseMetrics.expenseDiff))})`}
              </div>
            </Card>
            <Card>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Highest Category</div>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {expenseMetrics.highestCategories[0]?.name || '—'}
              </div>
              <div style={{ fontSize: 12, color: 'var(--error)', fontWeight: 700, marginTop: 4, fontFamily: 'Space Grotesk, sans-serif' }}>
                {expenseMetrics.highestCategories[0] ? formatCurrency(expenseMetrics.highestCategories[0].amount) : formatCurrency(0)}
              </div>
            </Card>
            <Card>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Top Supplier / Vendor</div>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {expenseMetrics.bySupplier[0]?.name || '—'}
              </div>
              <div style={{ fontSize: 12, color: 'var(--warning)', fontWeight: 700, marginTop: 4, fontFamily: 'Space Grotesk, sans-serif' }}>
                {expenseMetrics.bySupplier[0] ? formatCurrency(expenseMetrics.bySupplier[0].amount) : formatCurrency(0)}
              </div>
            </Card>
          </div>

          {/* Monthly Expense Trends + Highest Expense Categories */}
          <div className="mobile-grid-1 mobile-gap-4" style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 20 }}>
            <Card>
              <h3 style={{ fontSize: 14, marginBottom: 14 }}>Monthly Expense Trends</h3>
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={expenseMetrics.monthlyTrends} margin={{ top: 6, right: 12, bottom: 4, left: -12 }}>
                  <defs>
                    <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--bg-border)" vertical={false} />
                  <XAxis dataKey="month" interval={0} padding={{ left: 10, right: 10 }} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => v >= 1000000 ? `₦${(v / 1000000).toFixed(1)}M` : `₦${Math.round(v / 1000)}k`} />
                  <Tooltip contentStyle={{ background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 8, fontSize: 12 }} formatter={(v) => formatCurrency(Number(v))} />
                  <Area type="monotone" dataKey="amount" stroke="#f43f5e" fill="url(#expGrad)" strokeWidth={2.2} name="Expenses" />
                </AreaChart>
              </ResponsiveContainer>
            </Card>

            <Card>
              <h3 style={{ fontSize: 14, marginBottom: 14 }}>Highest Expense Categories</h3>
              {expenseMetrics.highestCategories.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '44px 0', color: 'var(--text-muted)', fontSize: 13 }}>No expenses in this period</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {expenseMetrics.highestCategories.map((c, idx) => {
                    const pct = expenseMetrics.totalExpenses > 0 ? Math.round((c.amount / expenseMetrics.totalExpenses) * 100) : 0;
                    return (
                      <div key={c.name}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                          <span style={{ fontWeight: 600 }}>{idx + 1}. {c.name}</span>
                          <span style={{ fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif' }}>{formatCurrency(c.amount)} <span style={{ color: 'var(--text-muted)', fontWeight: 500, fontSize: 11 }}>({pct}%)</span></span>
                        </div>
                        <div style={{ height: 6, borderRadius: 999, background: 'var(--bg-elevated)', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${pct}%`, background: 'linear-gradient(90deg, #f43f5e, #fb923c)', borderRadius: 999 }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          {/* Expenses by Category & Expenses by Supplier */}
          <div className="mobile-grid-1 mobile-gap-4" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
            <Card>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ fontSize: 14, margin: 0 }}>Expenses by Category</h3>
                <Button variant="secondary" icon={<Download size={13} />} onClick={handleExportExpenses}>CSV</Button>
              </div>
              {expenseMetrics.byCategory.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)', fontSize: 13 }}>No expense categories in this period</div>
              ) : (
                <div style={{ maxHeight: 280, overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--bg-border)', color: 'var(--text-muted)', textAlign: 'left' }}>
                        <th style={{ padding: '6px 4px' }}>Category</th>
                        <th style={{ padding: '6px 4px', textAlign: 'right' }}>Entries</th>
                        <th style={{ padding: '6px 4px', textAlign: 'right' }}>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {expenseMetrics.byCategory.map(c => (
                        <tr key={c.name} style={{ borderBottom: '1px solid var(--bg-border)' }}>
                          <td style={{ padding: '8px 4px', fontWeight: 600 }}>{c.name}</td>
                          <td style={{ padding: '8px 4px', textAlign: 'right', color: 'var(--text-secondary)' }}>{c.count}</td>
                          <td style={{ padding: '8px 4px', textAlign: 'right', fontWeight: 700, color: 'var(--error)', fontFamily: 'Space Grotesk, sans-serif' }}>{formatCurrency(c.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <Card>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <Building2 size={16} color="var(--warning)" />
                <h3 style={{ fontSize: 14, margin: 0 }}>Expenses by Supplier / Vendor</h3>
              </div>
              {expenseMetrics.bySupplier.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)', fontSize: 13 }}>No supplier expenses in this period</div>
              ) : (
                <div style={{ maxHeight: 280, overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--bg-border)', color: 'var(--text-muted)', textAlign: 'left' }}>
                        <th style={{ padding: '6px 4px' }}>Supplier / Vendor</th>
                        <th style={{ padding: '6px 4px', textAlign: 'right' }}>Entries</th>
                        <th style={{ padding: '6px 4px', textAlign: 'right' }}>Total Spend</th>
                      </tr>
                    </thead>
                    <tbody>
                      {expenseMetrics.bySupplier.slice(0, 15).map(s => (
                        <tr key={s.name} style={{ borderBottom: '1px solid var(--bg-border)' }}>
                          <td style={{ padding: '8px 4px', fontWeight: 600 }}>{s.name}</td>
                          <td style={{ padding: '8px 4px', textAlign: 'right', color: 'var(--text-secondary)' }}>{s.count}</td>
                          <td style={{ padding: '8px 4px', textAlign: 'right', fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif' }}>{formatCurrency(s.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Underlying Transactions Drill-Down Modal */}
      <Modal
        open={!!drilldown}
        onClose={() => setDrilldown(null)}
        title={`Underlying Transactions — ${drilldown?.title || ''}`}
        size="md"
      >
        {drilldown && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {drilldown.transactions.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)', fontSize: 13 }}>
                No transactions in this period.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 360, overflowY: 'auto' }}>
                {drilldown.transactions.map(tx => {
                  const isInc = tx.type === 'income';
                  return (
                    <div
                      key={tx.id}
                      onClick={() => { setDrilldown(null); navigate('/app/transactions'); }}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                        padding: '10px 12px', borderRadius: 10, background: 'var(--bg-elevated)',
                        border: '1px solid var(--bg-border)', cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <div style={{
                          width: 30, height: 30, borderRadius: 8, flexShrink: 0,
                          background: isInc ? 'var(--success-dim)' : 'var(--error-dim)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          {isInc ? <ArrowUpRight size={14} color="var(--success)" /> : <ArrowDownRight size={14} color="var(--error)" />}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {cleanDescription(tx.description) || (tx.category as any)?.name || 'Transaction'}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            {formatDate(tx.date)} · {(tx.category as any)?.name || 'Uncategorized'}
                          </div>
                        </div>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 13, fontFamily: 'Space Grotesk, sans-serif', color: isInc ? 'var(--success)' : 'var(--error)', flexShrink: 0 }}>
                        {isInc ? '+' : '-'}{formatCurrency(tx.amount)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 8, borderTop: '1px solid var(--bg-border)' }}>
              <Button variant="primary" onClick={() => { setDrilldown(null); navigate('/app/transactions'); }}>
                Open Transactions Ledger
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
