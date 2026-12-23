import { useEffect, useMemo, useState } from 'react';
import {
  ShieldAlert, CheckCircle2, AlertTriangle, Download,
  Search, Calendar, Save, History, Bell, ClipboardCheck, Send
} from 'lucide-react';
import { supabase, type InventoryItem } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { notifyAdminOfStaffInventoryActivity } from '../../lib/staffVisibility';
import { useTheme } from '../../contexts/ThemeContext';
import { formatCurrency, formatDate } from '../../lib/format';
import { downloadCSV } from '../../lib/export';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import ReconciliationScheduleModal, { type ReconciliationSettings } from '../../components/inventory/ReconciliationScheduleModal';

interface StockCountRecord {
  id: string;
  item_id: string;
  counted_by_email: string | null;
  counted_by_name: string | null;
  expected_quantity: number;
  counted_quantity: number;
  discrepancy: number;
  discrepancy_value: number;
  status: 'matched' | 'flagged' | 'reviewed' | 'resolved';
  classification: string | null;
  notes: string | null;
  admin_notes: string | null;
  count_date: string;
  created_at: string;
}

interface InventoryTxRow {
  id: string;
  item_id: string;
  type: 'purchase' | 'sale' | 'adjustment' | 'return' | 'write_off';
  quantity: number;
  unit_cost: number;
  total_cost: number;
  notes: string;
  date: string;
  created_at: string;
}

interface StockAuditTabProps {
  items: InventoryItem[];
  onRefresh: () => void;
}

function getMonthBounds(ym: string): { start: string; end: string; label: string } {
  const [yStr, mStr] = ym.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const start = `${year}-${String(monthIdx + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(year, monthIdx + 1, 0).getDate();
  const end = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  const label = new Date(year, monthIdx, 1).toLocaleDateString('en-NG', { month: 'long', year: 'numeric' });
  return { start, end, label };
}

export default function StockAuditTab({ items, onRefresh }: StockAuditTabProps) {
  const { user, isStaff, staffData } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;

  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const [search, setSearch] = useState('');
  const [invTxs, setInvTxs] = useState<InventoryTxRow[]>([]);
  const [loadingTxs, setLoadingTxs] = useState(true);
  // Map of itemId -> string value typed by user for actual physical end-of-month count
  const [actualCounts, setActualCounts] = useState<Record<string, string>>({});

  // Discrepancy recording modal state
  const [recordingRow, setRecordingRow] = useState<{
    item: InventoryItem;
    expected: number;
    actual: number;
    diff: number;
    lossValue: number;
  } | null>(null);
  const [discrepancyReason, setDiscrepancyReason] = useState('Unexplained variance (under review)');
  const [discrepancyNote, setDiscrepancyNote] = useState('');
  const [savingDiscrepancy, setSavingDiscrepancy] = useState(false);

  // Stock reconciliation reminder schedule + blind count submissions
  const [reconSettings, setReconSettings] = useState<ReconciliationSettings | null>(null);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [stockCounts, setStockCounts] = useState<StockCountRecord[]>([]);
  const [blindNotes, setBlindNotes] = useState<Record<string, string>>({});
  const [submittingBlindId, setSubmittingBlindId] = useState<string | null>(null);
  const [submittedBlindMap, setSubmittedBlindMap] = useState<Record<string, string>>({});
  const [reviewingCount, setReviewingCount] = useState<StockCountRecord | null>(null);
  const [reviewClassification, setReviewClassification] = useState('under_investigation');
  const [reviewNotes, setReviewNotes] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  const bounds = useMemo(() => getMonthBounds(selectedMonth), [selectedMonth]);

  useEffect(() => {
    if (effectiveUserId) {
      void loadInventoryTransactions();
      void loadReconAndCounts();
    }
  }, [effectiveUserId, selectedMonth, isStaff]);

  async function loadReconAndCounts() {
    if (!effectiveUserId) return;
    const [settingsRes, countsRes] = await Promise.all([
      supabase
        .from('stock_reconciliation_settings')
        .select('*')
        .eq('owner_id', effectiveUserId)
        .maybeSingle(),
      !isStaff
        ? supabase
            .from('stock_counts')
            .select('*')
            .eq('owner_id', effectiveUserId)
            .order('created_at', { ascending: false })
            .limit(50)
        : Promise.resolve({ data: [] }),
    ]);
    if (settingsRes.data) setReconSettings(settingsRes.data as ReconciliationSettings);
    if (!isStaff) setStockCounts((countsRes.data as StockCountRecord[]) || []);
  }

  async function handleSubmitBlindCount(item: InventoryItem) {
    if (!effectiveUserId || !user) return;
    const raw = actualCounts[item.id];
    if (raw === undefined || raw.trim() === '' || isNaN(Number(raw)) || Number(raw) < 0) {
      alert('Please enter a valid physical quantity (0 or greater).');
      return;
    }
    setSubmittingBlindId(item.id);
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const { error } = await supabase.rpc('submit_blind_stock_count', {
        p_owner_id: effectiveUserId,
        p_item_id: item.id,
        p_counted_quantity: Number(raw),
        p_notes: (blindNotes[item.id] || '').trim(),
        p_count_date: todayStr,
      });
      if (error) throw error;

      setSubmittedBlindMap((prev) => ({ ...prev, [item.id]: todayStr }));
      setActualCounts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      setBlindNotes((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      if (!isStaff) {
        void loadReconAndCounts();
      }
    } catch (err: any) {
      alert('Failed to submit physical count: ' + (err.message || 'Unknown error'));
    } finally {
      setSubmittingBlindId(null);
    }
  }

  async function handleSaveReview(nextStatus: 'reviewed' | 'resolved') {
    if (!reviewingCount || !user || isStaff) return;
    setSavingReview(true);
    try {
      const { error } = await supabase
        .from('stock_counts')
        .update({
          status: nextStatus,
          classification: reviewClassification,
          admin_notes: reviewNotes.trim(),
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', reviewingCount.id)
        .eq('owner_id', effectiveUserId);
      if (error) throw error;
      setReviewingCount(null);
      setReviewNotes('');
      void loadReconAndCounts();
    } catch (err: any) {
      alert('Failed to update review status: ' + (err.message || 'Unknown error'));
    } finally {
      setSavingReview(false);
    }
  }

  const overdueInfo = useMemo(() => {
    if (!reconSettings?.enabled || !reconSettings.next_due_date) return null;
    const today = new Date().toISOString().slice(0, 10);
    if (reconSettings.last_count_date && reconSettings.last_count_date >= reconSettings.next_due_date) {
      return { status: 'ok' as const, label: `Next count due ${reconSettings.next_due_date}` };
    }
    if (today > reconSettings.next_due_date) {
      return { status: 'overdue' as const, label: `Stock count overdue (was due ${reconSettings.next_due_date})` };
    }
    return { status: 'upcoming' as const, label: `Next count due ${reconSettings.next_due_date}` };
  }, [reconSettings]);

  async function loadInventoryTransactions() {
    setLoadingTxs(true);
    const { data } = await supabase
      .from('inventory_transactions')
      .select('*')
      .eq('user_id', effectiveUserId)
      .gte('date', bounds.start)
      .order('date', { ascending: false });
    setInvTxs((data as InventoryTxRow[]) || []);
    setLoadingTxs(false);
  }

  // Compute beginning-of-month, restocks, recorded sales, expected end-of-month, and discrepancy
  const auditRows = useMemo(() => {
    const activeItems = items.filter((i) => i.status === 'active');

    return activeItems
      .filter((i) => !search.trim() || i.name.toLowerCase().includes(search.toLowerCase()) || (i.sku || '').toLowerCase().includes(search.toLowerCase()))
      .map((item) => {
        const itemTxs = invTxs.filter((tx) => tx.item_id === item.id);

        // Movements strictly AFTER selected month end (to roll back current_stock to end of selected month)
        let afterMonthDelta = 0;
        let restocked = 0;
        let recordedSales = 0;
        let writeOffs = 0;
        let adjustments = 0;

        for (const tx of itemTxs) {
          const qty = Number(tx.quantity) || 0;
          const signed =
            tx.type === 'purchase' || tx.type === 'return'
              ? qty
              : tx.type === 'sale' || tx.type === 'write_off'
              ? -qty
              : qty; // adjustment can be +/-

          if (tx.date > bounds.end) {
            afterMonthDelta += signed;
          } else if (tx.date >= bounds.start && tx.date <= bounds.end) {
            if (tx.type === 'purchase' || tx.type === 'return') restocked += qty;
            else if (tx.type === 'sale') recordedSales += qty;
            else if (tx.type === 'write_off') writeOffs += qty;
            else if (tx.type === 'adjustment') adjustments += qty;
          }
        }

        const currentStock = Number(item.current_stock) || 0;
        const expectedClosing = Math.max(0, Math.round((currentStock - afterMonthDelta) * 1000) / 1000);
        const openingStock = Math.max(
          0,
          Math.round((expectedClosing - restocked + recordedSales + writeOffs - adjustments) * 1000) / 1000
        );

        const rawActual = actualCounts[item.id];
        const hasActual = rawActual !== undefined && rawActual.trim() !== '' && !isNaN(Number(rawActual));
        const actualCount = hasActual ? Number(rawActual) : null;
        const discrepancy = actualCount !== null ? Math.round((actualCount - expectedClosing) * 1000) / 1000 : null;
        const unitVal = Number(item.selling_price) || Number(item.cost_price) || 0;
        const discrepancyValue = discrepancy !== null ? Math.abs(discrepancy) * unitVal : 0;

        return {
          item,
          openingStock,
          restocked,
          recordedSales,
          writeOffs,
          expectedClosing,
          actualCount,
          discrepancy,
          discrepancyValue,
        };
      });
  }, [items, invTxs, bounds, search, actualCounts]);

  const summary = useMemo(() => {
    const totalSalesUnits = auditRows.reduce((s, r) => s + r.recordedSales, 0);
    const auditedCount = auditRows.filter((r) => r.actualCount !== null).length;
    const missingUnits = auditRows.reduce((s, r) => s + (r.discrepancy !== null && r.discrepancy < 0 ? Math.abs(r.discrepancy) : 0), 0);
    const missingValue = auditRows.reduce((s, r) => s + (r.discrepancy !== null && r.discrepancy < 0 ? r.discrepancyValue : 0), 0);
    return { totalSalesUnits, auditedCount, missingUnits, missingValue };
  }, [auditRows]);

  const recentDiscrepancies = useMemo(() => {
    return invTxs
      .filter((tx) => tx.type === 'write_off' || (tx.type === 'adjustment' && (tx.notes || '').toLowerCase().includes('audit')))
      .slice(0, 8);
  }, [invTxs]);

  async function handleConfirmDiscrepancy() {
    if (!recordingRow || !effectiveUserId) return;
    setSavingDiscrepancy(true);
    try {
      const { item, diff, lossValue } = recordingRow;
      const isMissing = diff < 0;
      const absQty = Math.abs(diff);
      const todayStr = new Date().toISOString().split('T')[0];
      const auditDate = bounds.end < todayStr ? bounds.end : todayStr;
      const unitVal = Number(item.selling_price) || Number(item.cost_price) || 0;

      const nextStock = Math.max(0, (Number(item.current_stock) || 0) + diff);
      const costLoss = absQty * (Number(item.cost_price) || 0);

      // Run all 3 database writes in parallel (1 round-trip instead of 3 sequential ones)
      const actorName = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || 'User';
      const [txRes] = await Promise.all([
        supabase.from('inventory_transactions').insert({
          user_id: effectiveUserId,
          item_id: item.id,
          type: isMissing ? 'write_off' : 'adjustment',
          quantity: isMissing ? absQty : diff,
          unit_cost: unitVal,
          total_cost: lossValue,
          date: auditDate,
          notes: `[Stock Audit ${bounds.label}] ${discrepancyReason}${discrepancyNote.trim() ? ` — ${discrepancyNote.trim()}` : ''}`,
          recorded_by: user?.id || null,
          recorded_by_name: actorName,
          recorded_by_email: user?.email || null,
        }),
        supabase
          .from('inventory_items')
          .update({ current_stock: nextStock, updated_at: new Date().toISOString() })
          .eq('id', item.id)
          .eq('user_id', effectiveUserId),
        isMissing && costLoss > 0
          ? supabase.from('transactions').insert({
              user_id: effectiveUserId,
              amount: costLoss,
              type: 'expense',
              description: `Inventory Write-Off (${discrepancyReason}) — ${item.name} (${absQty} ${item.unit || 'units'})`,
              date: auditDate,
              notes: `[Stock Audit ${bounds.label}] Inventory loss write-off at cost${discrepancyNote.trim() ? ` — ${discrepancyNote.trim()}` : ''}${isStaff && user ? ` | Performed by: Staff (${user.email || user.id})` : ''}`,
            })
          : Promise.resolve(),
      ]);

      if (txRes.error) throw txRes.error;

      if (isStaff && user && effectiveUserId) {
        void notifyAdminOfStaffInventoryActivity({
          ownerId: effectiveUserId,
          staffUser: user,
          action: 'audited',
          itemLabel: item.name,
          details: `recorded stock audit discrepancy (${diff > 0 ? '+' : ''}${diff} ${item.unit || 'units'}, ${discrepancyReason}) on "${item.name}" → New stock: ${nextStock}`,
        }).catch(() => {});
      }

      // Close modal immediately and refresh audit + inventory in background
      setActualCounts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      setRecordingRow(null);
      setDiscrepancyNote('');
      void loadInventoryTransactions();
      onRefresh();
    } catch (err: any) {
      console.error('Failed to record discrepancy:', err);
      alert('Failed to record discrepancy: ' + (err.message || 'Unknown error'));
    } finally {
      setSavingDiscrepancy(false);
    }
  }

  function handleExportAuditCSV() {
    const rows = auditRows.map((r) => [
      r.item.name,
      r.item.sku || '—',
      r.openingStock,
      r.restocked,
      r.recordedSales,
      r.expectedClosing,
      r.actualCount !== null ? r.actualCount : 'Not Counted',
      r.discrepancy !== null ? r.discrepancy : '—',
      r.discrepancy !== null && r.discrepancy < 0 ? r.discrepancyValue : 0,
    ]);
    downloadCSV(
      `stock-audit-${selectedMonth}.csv`,
      [
        'Item',
        'SKU',
        'Start of Month',
        'Restocked (+)',
        'Recorded Sales (-)',
        'Expected End of Month',
        'Actual Physical Count',
        'Discrepancy (Units)',
        'Potential Loss (NGN)',
      ],
      rows
    );
  }

  const cardBg = isDark ? '#141417' : '#ffffff';
  const cardBorder = isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.07)';
  const textPrimary = isDark ? '#fafafa' : '#111827';
  const textSecondary = isDark ? '#a1a1aa' : '#64748b';
  const textMuted = isDark ? '#71717a' : '#94a3b8';

  // STAFF VIEW: Strict Blind Physical Stock Count (expected quantity NEVER revealed)
  if (isStaff) {
    const activeItems = items
      .filter((i) => i.status === 'active')
      .filter((i) => !search.trim() || i.name.toLowerCase().includes(search.toLowerCase()) || (i.sku || '').toLowerCase().includes(search.toLowerCase()));

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ background: cardBg, border: cardBorder, borderRadius: 16, padding: '20px 22px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{
            width: 40, height: 40, borderRadius: 12,
            background: 'var(--accent-dim)', color: 'var(--accent-light)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <ClipboardCheck size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 800, color: textPrimary, margin: 0 }}>
              Physical Stock Count Verification
            </h2>
            <p style={{ fontSize: 12.5, color: textSecondary, margin: '3px 0 0' }}>
              Count each item physically on the shelf and submit the actual quantity. Expected system quantities are hidden for independent verification.
            </p>
          </div>
        </div>

        <div style={{ background: cardBg, border: cardBorder, borderRadius: 16, overflow: 'hidden' }}>
          <div style={{ padding: '14px 18px', borderBottom: cardBorder }}>
            <div style={{ position: 'relative', maxWidth: 340 }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: textMuted }} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product by name or SKU..."
                style={{
                  width: '100%', padding: '8px 12px 8px 32px', borderRadius: 8,
                  background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                  color: textPrimary, fontSize: 13, outline: 'none', boxSizing: 'border-box',
                }}
              />
            </div>
          </div>

          {activeItems.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '44px 20px', color: textMuted, fontSize: 13 }}>
              No active products available for physical stock verification.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', minWidth: 620, borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: 'var(--bg-elevated)', borderBottom: cardBorder }}>
                    <th style={{ padding: '11px 16px', fontSize: 11, fontWeight: 700, color: textMuted, textTransform: 'uppercase' }}>Product</th>
                    <th style={{ padding: '11px 14px', fontSize: 11, fontWeight: 700, color: textMuted, textTransform: 'uppercase', textAlign: 'center' }}>Actual Quantity Counted</th>
                    <th style={{ padding: '11px 14px', fontSize: 11, fontWeight: 700, color: textMuted, textTransform: 'uppercase' }}>Notes (Optional)</th>
                    <th style={{ padding: '11px 16px', fontSize: 11, fontWeight: 700, color: textMuted, textTransform: 'uppercase', textAlign: 'right' }}>Submit</th>
                  </tr>
                </thead>
                <tbody>
                  {activeItems.map((item, idx) => {
                    const submittedAt = submittedBlindMap[item.id];
                    return (
                      <tr key={item.id} style={{ borderTop: idx > 0 ? cardBorder : 'none' }}>
                        <td style={{ padding: '13px 16px' }}>
                          <div style={{ fontSize: 13.5, fontWeight: 700, color: textPrimary }}>{item.name}</div>
                          <div style={{ fontSize: 11.5, color: textMuted }}>
                            {item.sku ? `${item.sku} · ` : ''}Unit: {item.unit || 'unit'}
                          </div>
                        </td>
                        <td style={{ padding: '13px 14px', textAlign: 'center' }}>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            placeholder="Enter count"
                            value={actualCounts[item.id] ?? ''}
                            onChange={(e) => setActualCounts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                            style={{
                              width: 110, padding: '7px 10px', borderRadius: 8,
                              background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                              color: textPrimary, fontSize: 13, fontWeight: 700, textAlign: 'center', outline: 'none',
                            }}
                          />
                        </td>
                        <td style={{ padding: '13px 14px' }}>
                          <input
                            type="text"
                            placeholder="Shelf condition, batch, etc."
                            value={blindNotes[item.id] ?? ''}
                            onChange={(e) => setBlindNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                            style={{
                              width: '100%', padding: '7px 10px', borderRadius: 8,
                              background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                              color: textPrimary, fontSize: 12.5, outline: 'none', boxSizing: 'border-box',
                            }}
                          />
                        </td>
                        <td style={{ padding: '13px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                          {submittedAt ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, color: '#16a34a' }}>
                              <CheckCircle2 size={14} /> Submitted ({submittedAt})
                            </span>
                          ) : (
                            <Button
                              variant="primary"
                              icon={<Send size={13} />}
                              loading={submittingBlindId === item.id}
                              onClick={() => handleSubmitBlindCount(item)}
                            >
                              Submit Count
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header Controls Banner */}
      <div
        style={{
          background: cardBg,
          border: cardBorder,
          borderRadius: 16,
          padding: '20px 22px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: isDark ? 'rgba(239, 68, 68, 0.16)' : '#fef2f2',
              color: isDark ? '#f87171' : '#dc2626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <ShieldAlert size={20} />
          </div>
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 800, color: textPrimary, margin: 0 }}>
              Monthly Stock Audit &amp; Anti-Theft Check
            </h2>
            <p style={{ fontSize: 12.5, color: textSecondary, margin: '3px 0 0' }}>
              Compare start-of-month stock, recorded sales, and actual end-of-month shelf count to spot missing inventory immediately.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 10, padding: '6px 10px' }}>
            <Calendar size={14} color={textMuted} />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(e.target.value);
                setActualCounts({});
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: textPrimary,
                fontSize: 13,
                fontWeight: 600,
                outline: 'none',
                cursor: 'pointer',
              }}
            />
          </div>

          <Button variant="secondary" icon={<Bell size={14} />} onClick={() => setShowScheduleModal(true)}>
            Reminder Schedule
          </Button>

          <Button variant="secondary" icon={<Download size={14} />} onClick={handleExportAuditCSV}>
            Export Audit CSV
          </Button>
        </div>
      </div>

      {overdueInfo && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 12,
            background: overdueInfo.status === 'overdue' ? 'rgba(239,68,68,0.1)' : 'rgba(124,58,237,0.08)',
            border: `1px solid ${overdueInfo.status === 'overdue' ? 'rgba(239,68,68,0.28)' : 'rgba(124,58,237,0.22)'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            fontSize: 12.5,
          }}
        >
          <span style={{ color: overdueInfo.status === 'overdue' ? '#ef4444' : textSecondary, fontWeight: 600 }}>
            {overdueInfo.status === 'overdue' ? '⚠️ ' : '📅 '}
            {overdueInfo.label} ({reconSettings?.frequency || 'monthly'} reconciliation)
          </span>
          <button
            type="button"
            onClick={() => setShowScheduleModal(true)}
            style={{ background: 'none', border: 'none', color: 'var(--accent-light)', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
          >
            Adjust Schedule
          </button>
        </div>
      )}

      {/* 4 Summary KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
        <div style={{ background: cardBg, border: cardBorder, borderRadius: 16, padding: '16px 18px' }}>
          <div style={{ fontSize: 11.5, fontWeight: 600, color: textSecondary, marginBottom: 6 }}>Audit Period</div>
          <div style={{ fontSize: 19, fontWeight: 800, color: textPrimary, fontFamily: 'Space Grotesk, sans-serif' }}>{bounds.label}</div>
          <div style={{ fontSize: 11, color: textMuted, marginTop: 2 }}>{summary.auditedCount} of {auditRows.length} items counted</div>
        </div>

        <div style={{ background: cardBg, border: cardBorder, borderRadius: 16, padding: '16px 18px' }}>
          <div style={{ fontSize: 11.5, fontWeight: 600, color: textSecondary, marginBottom: 6 }}>Recorded Sales ({bounds.label.split(' ')[0]})</div>
          <div style={{ fontSize: 19, fontWeight: 800, color: textPrimary, fontFamily: 'Space Grotesk, sans-serif' }}>
            {summary.totalSalesUnits.toLocaleString()} units
          </div>
          <div style={{ fontSize: 11, color: textMuted, marginTop: 2 }}>Linked from Sales transactions</div>
        </div>

        <div style={{ background: cardBg, border: cardBorder, borderRadius: 16, padding: '16px 18px' }}>
          <div style={{ fontSize: 11.5, fontWeight: 600, color: textSecondary, marginBottom: 6 }}>Missing Units Flagged</div>
          <div style={{ fontSize: 19, fontWeight: 800, color: summary.missingUnits > 0 ? '#ef4444' : '#16a34a', fontFamily: 'Space Grotesk, sans-serif' }}>
            {summary.missingUnits > 0 ? `-${summary.missingUnits.toLocaleString()} units` : '0 missing'}
          </div>
          <div style={{ fontSize: 11, color: textMuted, marginTop: 2 }}>
            {summary.missingUnits > 0 ? 'Unexplained stock shortage' : 'Enter physical counts below'}
          </div>
        </div>

        <div style={{ background: cardBg, border: cardBorder, borderRadius: 16, padding: '16px 18px' }}>
          <div style={{ fontSize: 11.5, fontWeight: 600, color: textSecondary, marginBottom: 6 }}>Est. Discrepancy Value</div>
          <div style={{ fontSize: 19, fontWeight: 800, color: summary.missingValue > 0 ? '#ef4444' : textPrimary, fontFamily: 'Space Grotesk, sans-serif' }}>
            {formatCurrency(summary.missingValue)}
          </div>
          <div style={{ fontSize: 11, color: textMuted, marginTop: 2 }}>At item selling value</div>
        </div>
      </div>

      {/* Audit Reconciliation Table */}
      <div style={{ background: cardBg, border: cardBorder, borderRadius: 16, overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: cardBorder, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 220, maxWidth: 340 }}>
            <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: textMuted }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item by name or SKU..."
              style={{
                width: '100%',
                padding: '8px 12px 8px 32px',
                borderRadius: 8,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--bg-border)',
                color: textPrimary,
                fontSize: 13,
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>
          <div style={{ fontSize: 12, color: textMuted }}>
            Tip: Enter your actual end-of-month physical shelf count in the <strong>Actual Count</strong> column to spot theft or unrecorded sales.
          </div>
        </div>

        {loadingTxs ? (
          <div style={{ padding: 24 }}>
            {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 48, borderRadius: 8, marginBottom: 8 }} />)}
          </div>
        ) : auditRows.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '44px 20px', color: textMuted, fontSize: 13 }}>
            No active inventory items found. Add items under <strong>Stock &amp; Products</strong> first.
          </div>
        ) : (
          <div style={{ width: '100%', overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: 820, borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: 'var(--bg-elevated)', borderBottom: cardBorder }}>
                  <th style={{ padding: '11px 14px', fontSize: 11, fontWeight: 700, color: textMuted, textTransform: 'uppercase' }}>Item</th>
                  <th style={{ padding: '11px 12px', fontSize: 11, fontWeight: 700, color: textMuted, textTransform: 'uppercase', textAlign: 'right' }}>Start of Month</th>
                  <th style={{ padding: '11px 12px', fontSize: 11, fontWeight: 700, color: textMuted, textTransform: 'uppercase', textAlign: 'right' }}>Restocked (+)</th>
                  <th style={{ padding: '11px 12px', fontSize: 11, fontWeight: 700, color: textMuted, textTransform: 'uppercase', textAlign: 'right' }}>Recorded Sales (-)</th>
                  <th style={{ padding: '11px 12px', fontSize: 11, fontWeight: 700, color: textMuted, textTransform: 'uppercase', textAlign: 'right' }}>Expected End</th>
                  <th style={{ padding: '11px 12px', fontSize: 11, fontWeight: 700, color: textMuted, textTransform: 'uppercase', textAlign: 'center' }}>Actual Count</th>
                  <th style={{ padding: '11px 12px', fontSize: 11, fontWeight: 700, color: textMuted, textTransform: 'uppercase', textAlign: 'right' }}>Discrepancy</th>
                  <th style={{ padding: '11px 14px', fontSize: 11, fontWeight: 700, color: textMuted, textTransform: 'uppercase', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {auditRows.map((row, idx) => {
                  const isMissing = row.discrepancy !== null && row.discrepancy < 0;
                  const isSurplus = row.discrepancy !== null && row.discrepancy > 0;
                  const isMatch = row.discrepancy === 0;

                  return (
                    <tr key={row.item.id} style={{ borderTop: idx > 0 ? cardBorder : 'none' }}>
                      <td style={{ padding: '13px 14px' }}>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: textPrimary }}>{row.item.name}</div>
                        <div style={{ fontSize: 11, color: textMuted }}>
                          {row.item.sku ? `${row.item.sku} · ` : ''}{formatCurrency(row.item.selling_price)} / {row.item.unit}
                        </div>
                      </td>

                      <td style={{ padding: '13px 12px', textAlign: 'right', fontSize: 13, fontWeight: 600, color: textSecondary, fontFamily: 'Space Grotesk, sans-serif' }}>
                        {row.openingStock} {row.item.unit}
                      </td>

                      <td style={{ padding: '13px 12px', textAlign: 'right', fontSize: 13, fontWeight: 600, color: row.restocked > 0 ? '#16a34a' : textMuted, fontFamily: 'Space Grotesk, sans-serif' }}>
                        {row.restocked > 0 ? `+${row.restocked}` : '0'}
                      </td>

                      <td style={{ padding: '13px 12px', textAlign: 'right', fontSize: 13, fontWeight: 700, color: row.recordedSales > 0 ? 'var(--accent-light)' : textMuted, fontFamily: 'Space Grotesk, sans-serif' }}>
                        {row.recordedSales > 0 ? `-${row.recordedSales}` : '0'}
                      </td>

                      <td style={{ padding: '13px 12px', textAlign: 'right', fontSize: 13.5, fontWeight: 800, color: textPrimary, fontFamily: 'Space Grotesk, sans-serif' }}>
                        {row.expectedClosing} {row.item.unit}
                      </td>

                      <td style={{ padding: '13px 12px', textAlign: 'center' }}>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          placeholder={String(row.expectedClosing)}
                          value={actualCounts[row.item.id] ?? ''}
                          onChange={(e) => setActualCounts((prev) => ({ ...prev, [row.item.id]: e.target.value }))}
                          style={{
                            width: 82,
                            padding: '6px 8px',
                            borderRadius: 8,
                            background: 'var(--bg-elevated)',
                            border: isMissing
                              ? '1.5px solid #ef4444'
                              : isMatch
                              ? '1.5px solid #16a34a'
                              : '1px solid var(--bg-border)',
                            color: textPrimary,
                            fontSize: 13,
                            fontWeight: 700,
                            textAlign: 'center',
                            outline: 'none',
                          }}
                        />
                      </td>

                      <td style={{ padding: '13px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {row.discrepancy === null ? (
                          <span style={{ fontSize: 12, color: textMuted }}>—</span>
                        ) : isMatch ? (
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            padding: '4px 9px', borderRadius: 12,
                            background: isDark ? 'rgba(34,197,94,0.16)' : '#ecfdf5',
                            color: isDark ? '#4ade80' : '#16a34a',
                            fontSize: 11.5, fontWeight: 700,
                          }}>
                            <CheckCircle2 size={12} /> Matched
                          </span>
                        ) : isMissing ? (
                          <div>
                            <span style={{
                              display: 'inline-flex', alignItems: 'center', gap: 4,
                              padding: '4px 9px', borderRadius: 12,
                              background: isDark ? 'rgba(239,68,68,0.16)' : '#fef2f2',
                              color: isDark ? '#f87171' : '#dc2626',
                              fontSize: 11.5, fontWeight: 700,
                            }}>
                              <AlertTriangle size={12} /> Missing {Math.abs(row.discrepancy)}
                            </span>
                            <div style={{ fontSize: 10.5, color: '#ef4444', fontWeight: 600, marginTop: 2 }}>
                              -{formatCurrency(row.discrepancyValue)}
                            </div>
                          </div>
                        ) : (
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            padding: '4px 9px', borderRadius: 12,
                            background: isDark ? 'rgba(59,130,246,0.16)' : '#eff6ff',
                            color: isDark ? '#60a5fa' : '#2563eb',
                            fontSize: 11.5, fontWeight: 700,
                          }}>
                            Surplus +{row.discrepancy}
                          </span>
                        )}
                      </td>

                      <td style={{ padding: '13px 14px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {isMissing || isSurplus ? (
                          <button
                            type="button"
                            onClick={() =>
                              setRecordingRow({
                                item: row.item,
                                expected: row.expectedClosing,
                                actual: row.actualCount!,
                                diff: row.discrepancy!,
                                lossValue: row.discrepancyValue,
                              })
                            }
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              padding: '6px 12px',
                              borderRadius: 8,
                              background: isMissing ? '#ef4444' : 'var(--accent-primary)',
                              color: '#ffffff',
                              border: 'none',
                              fontSize: 11.5,
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            <Save size={12} /> Record Discrepancy
                          </button>
                        ) : (
                          <span style={{ fontSize: 11.5, color: textMuted }}>
                            {isMatch ? 'No action needed' : 'Enter count'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Submitted Physical Stock Counts (Blind Verification Review) */}
      {stockCounts.length > 0 && (
        <div style={{ background: cardBg, border: cardBorder, borderRadius: 16, padding: '18px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ClipboardCheck size={16} color="var(--accent-light)" />
              <h3 style={{ fontSize: 14.5, fontWeight: 700, color: textPrimary, margin: 0 }}>
                Physical Stock Count Submissions &amp; Discrepancies
              </h3>
            </div>
            <span style={{ fontSize: 11.5, color: textMuted }}>
              Discrepancies are flagged for review — not automatically classified as theft.
            </span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: 740, borderCollapse: 'collapse', textAlign: 'left', fontSize: 12.5 }}>
              <thead>
                <tr style={{ background: 'var(--bg-elevated)', borderBottom: cardBorder }}>
                  <th style={{ padding: '9px 12px', color: textMuted, fontWeight: 600 }}>Product</th>
                  <th style={{ padding: '9px 12px', color: textMuted, fontWeight: 600 }}>Counted By</th>
                  <th style={{ padding: '9px 12px', color: textMuted, fontWeight: 600 }}>Date</th>
                  <th style={{ padding: '9px 12px', color: textMuted, fontWeight: 600, textAlign: 'right' }}>Expected</th>
                  <th style={{ padding: '9px 12px', color: textMuted, fontWeight: 600, textAlign: 'right' }}>Actual</th>
                  <th style={{ padding: '9px 12px', color: textMuted, fontWeight: 600, textAlign: 'right' }}>Diff</th>
                  <th style={{ padding: '9px 12px', color: textMuted, fontWeight: 600 }}>Status</th>
                  <th style={{ padding: '9px 12px', color: textMuted, fontWeight: 600, textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {stockCounts.map((sc, idx) => {
                  const matchedItem = items.find((i) => i.id === sc.item_id);
                  const diff = Number(sc.discrepancy) || 0;
                  return (
                    <tr key={sc.id} style={{ borderTop: idx > 0 ? cardBorder : 'none' }}>
                      <td style={{ padding: '10px 12px', fontWeight: 700, color: textPrimary }}>{matchedItem?.name || 'Item'}</td>
                      <td style={{ padding: '10px 12px', color: textSecondary }}>{sc.counted_by_name || sc.counted_by_email || 'Staff'}</td>
                      <td style={{ padding: '10px 12px', color: textSecondary }}>{formatDate(sc.count_date)}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', color: textPrimary }}>{sc.expected_quantity}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, color: textPrimary }}>{sc.counted_quantity}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 700, color: diff === 0 ? '#16a34a' : '#ef4444' }}>
                        {diff > 0 ? `+${diff}` : diff}
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <span style={{
                          padding: '3px 8px',
                          borderRadius: 10,
                          fontSize: 11,
                          fontWeight: 700,
                          background: sc.status === 'flagged' ? 'rgba(245,158,11,0.16)' : sc.status === 'resolved' || sc.status === 'matched' ? 'rgba(34,197,94,0.14)' : 'rgba(59,130,246,0.14)',
                          color: sc.status === 'flagged' ? '#d97706' : sc.status === 'resolved' || sc.status === 'matched' ? '#16a34a' : '#2563eb',
                        }}>
                          {sc.status === 'flagged' ? 'Flagged for Review' : sc.status.charAt(0).toUpperCase() + sc.status.slice(1)}
                        </span>
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                        {sc.status === 'flagged' || sc.status === 'reviewed' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewingCount(sc);
                              setReviewClassification(sc.classification || 'under_investigation');
                              setReviewNotes(sc.admin_notes || '');
                            }}
                            style={{ background: 'none', border: 'none', color: 'var(--accent-light)', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                          >
                            Investigate
                          </button>
                        ) : (
                          <span style={{ fontSize: 11.5, color: textMuted }}>Done</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recent Discrepancy Audit Log */}
      {recentDiscrepancies.length > 0 && (
        <div style={{ background: cardBg, border: cardBorder, borderRadius: 16, padding: '18px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <History size={16} color={textSecondary} />
            <h3 style={{ fontSize: 14.5, fontWeight: 700, color: textPrimary, margin: 0 }}>
              Recorded Discrepancies &amp; Write-Offs ({bounds.label})
            </h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {recentDiscrepancies.map((tx) => {
              const matchedItem = items.find((i) => i.id === tx.item_id);
              return (
                <div
                  key={tx.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '10px 14px',
                    borderRadius: 10,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--bg-border)',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: textPrimary }}>
                      {matchedItem?.name || 'Item'} —{' '}
                      <span style={{ color: tx.type === 'write_off' ? '#ef4444' : '#3b82f6' }}>
                        {tx.type === 'write_off' ? `-${tx.quantity} missing` : `+${tx.quantity} surplus`}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: textMuted, marginTop: 2 }}>
                      {formatDate(tx.date)} · {tx.notes || 'Stock audit adjustment'}
                    </div>
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, fontFamily: 'Space Grotesk, sans-serif', color: tx.type === 'write_off' ? '#ef4444' : textPrimary }}>
                    {tx.type === 'write_off' ? `-${formatCurrency(tx.total_cost)}` : formatCurrency(tx.total_cost)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Record Discrepancy Confirmation Modal */}
      <Modal
        open={!!recordingRow}
        onClose={() => setRecordingRow(null)}
        title="Record Inventory Discrepancy"
        size="sm"
      >
        {recordingRow && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: recordingRow.diff < 0 ? 'rgba(239,68,68,0.08)' : 'rgba(59,130,246,0.08)',
                border: `1px solid ${recordingRow.diff < 0 ? 'rgba(239,68,68,0.25)' : 'rgba(59,130,246,0.25)'}`,
              }}
            >
              <div style={{ fontSize: 14, fontWeight: 700, color: textPrimary, marginBottom: 4 }}>
                {recordingRow.item.name}
              </div>
              <div style={{ fontSize: 12.5, color: textSecondary, lineHeight: 1.6 }}>
                Expected End of Month: <strong>{recordingRow.expected}</strong><br />
                Actual Physical Count: <strong>{recordingRow.actual}</strong><br />
                Discrepancy:{' '}
                <strong style={{ color: recordingRow.diff < 0 ? '#ef4444' : '#3b82f6' }}>
                  {recordingRow.diff < 0
                    ? `Missing ${Math.abs(recordingRow.diff)} ${recordingRow.item.unit} (-${formatCurrency(recordingRow.lossValue)})`
                    : `Surplus +${recordingRow.diff} ${recordingRow.item.unit}`}
                </strong>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 12.5, fontWeight: 600, color: textSecondary }}>Reason</label>
              <select
                value={discrepancyReason}
                onChange={(e) => setDiscrepancyReason(e.target.value)}
                style={{
                  padding: '9px 12px',
                  borderRadius: 8,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--bg-border)',
                  color: textPrimary,
                  fontSize: 13,
                  outline: 'none',
                }}
              >
                <option value="Unexplained variance (under review)">Unexplained variance (under review)</option>
                <option value="Damaged / expired / spoiled goods">Damaged / expired / spoiled goods</option>
                <option value="Counting error / stock correction">Counting error / stock correction</option>
                <option value="Internal business usage / samples">Internal business usage / samples</option>
                <option value="Unrecorded sales / suspected shrinkage">Unrecorded sales / suspected shrinkage</option>
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 12.5, fontWeight: 600, color: textSecondary }}>Audit Notes (optional)</label>
              <textarea
                rows={2}
                value={discrepancyNote}
                onChange={(e) => setDiscrepancyNote(e.target.value)}
                placeholder="e.g. Verified during end-of-month shelf count with store manager..."
                style={{
                  padding: '9px 12px',
                  borderRadius: 8,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--bg-border)',
                  color: textPrimary,
                  fontSize: 13,
                  outline: 'none',
                  resize: 'vertical',
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
              <Button variant="secondary" type="button" onClick={() => setRecordingRow(null)}>
                Cancel
              </Button>
              <Button
                variant={recordingRow.diff < 0 ? 'danger' : 'primary'}
                loading={savingDiscrepancy}
                onClick={handleConfirmDiscrepancy}
              >
                Confirm &amp; Update Stock
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Reconciliation Schedule Modal */}
      {effectiveUserId && (
        <ReconciliationScheduleModal
          open={showScheduleModal}
          onClose={() => setShowScheduleModal(false)}
          ownerId={effectiveUserId}
          settings={reconSettings}
          onSaved={(next) => setReconSettings(next)}
        />
      )}

      {/* Investigate / Resolve Flagged Physical Stock Count Modal */}
      <Modal
        open={!!reviewingCount}
        onClose={() => setReviewingCount(null)}
        title="Investigate Stock Count Discrepancy"
        size="sm"
      >
        {reviewingCount && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ padding: '12px 14px', borderRadius: 10, background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', fontSize: 13, lineHeight: 1.6 }}>
              <div>Product: <strong>{items.find((i) => i.id === reviewingCount.item_id)?.name || 'Item'}</strong></div>
              <div>Expected: <strong>{reviewingCount.expected_quantity}</strong> · Counted: <strong>{reviewingCount.counted_quantity}</strong> · Diff: <strong style={{ color: '#ef4444' }}>{Number(reviewingCount.discrepancy) > 0 ? `+${reviewingCount.discrepancy}` : reviewingCount.discrepancy}</strong></div>
              <div>Counted by: <strong>{reviewingCount.counted_by_name || reviewingCount.counted_by_email || 'Staff'}</strong> on {formatDate(reviewingCount.count_date)}</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 12.5, fontWeight: 600, color: textSecondary }}>Classification</label>
              <select
                value={reviewClassification}
                onChange={(e) => setReviewClassification(e.target.value)}
                style={{ padding: '9px 12px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: textPrimary, fontSize: 13 }}
              >
                <option value="under_investigation">Under Investigation</option>
                <option value="counting_error">Counting Error</option>
                <option value="unrecorded_sale">Unrecorded Sale</option>
                <option value="damaged">Damaged / Expired</option>
                <option value="normal_variance">Normal Variance</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 12.5, fontWeight: 600, color: textSecondary }}>Investigation Notes</label>
              <textarea
                rows={2}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Record findings after checking shelves, receipts, or CCTV..."
                style={{ padding: '9px 12px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: textPrimary, fontSize: 13, resize: 'vertical' }}
              />
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <Button variant="secondary" type="button" loading={savingReview} onClick={() => handleSaveReview('reviewed')}>
                Mark Reviewed
              </Button>
              <Button variant="primary" type="button" loading={savingReview} onClick={() => handleSaveReview('resolved')}>
                Mark Resolved
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
