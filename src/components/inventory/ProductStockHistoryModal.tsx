import { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceDot,
  Legend,
} from 'recharts';
import { Calendar, Package, ClipboardCheck, History } from 'lucide-react';
import { supabase, type InventoryItem } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { formatDate } from '../../lib/format';
import Modal from '../ui/Modal';

type DateRangePreset = '7d' | '30d' | '3m' | '6m' | 'custom';

interface MovementRow {
  id: string;
  item_id: string;
  type: 'purchase' | 'sale' | 'adjustment' | 'return' | 'write_off';
  quantity: number;
  unit_cost: number;
  total_cost: number;
  notes: string;
  date: string;
  created_at: string;
  recorded_by_name?: string | null;
  recorded_by_email?: string | null;
}

interface StockCountRow {
  id: string;
  item_id: string;
  counted_quantity: number;
  expected_quantity: number;
  discrepancy: number;
  status: string;
  count_date: string;
  counted_by_name?: string | null;
  counted_by_email?: string | null;
  notes?: string | null;
  created_at: string;
}

interface Props {
  item: InventoryItem | null;
  onClose: () => void;
}

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function extractActorFromNotes(notes: string): string | null {
  if (!notes) return null;
  const match = notes.match(/Performed by:\s*Staff\s*\(([^)]+)\)/i);
  return match ? match[1].trim() : null;
}

function getSignedDelta(tx: MovementRow): number {
  const qty = Number(tx.quantity) || 0;
  if (tx.type === 'purchase' || tx.type === 'return') return Math.abs(qty);
  if (tx.type === 'sale' || tx.type === 'write_off') return -Math.abs(qty);
  return qty;
}

export default function ProductStockHistoryModal({ item, onClose }: Props) {
  const { user, isStaff, staffData } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;

  const [preset, setPreset] = useState<DateRangePreset>('30d');
  const [customStart, setCustomStart] = useState(daysAgoIso(30));
  const [customEnd, setCustomEnd] = useState(new Date().toISOString().slice(0, 10));
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [counts, setCounts] = useState<StockCountRow[]>([]);
  const [activityActors, setActivityActors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const dateBounds = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    if (preset === '7d') return { start: daysAgoIso(6), end: today };
    if (preset === '30d') return { start: daysAgoIso(29), end: today };
    if (preset === '3m') return { start: daysAgoIso(89), end: today };
    if (preset === '6m') return { start: daysAgoIso(179), end: today };
    return {
      start: customStart || daysAgoIso(29),
      end: customEnd || today,
    };
  }, [preset, customStart, customEnd]);

  useEffect(() => {
    if (!item || !effectiveUserId) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const [txRes, countRes, logRes] = await Promise.all([
          supabase
            .from('inventory_transactions')
            .select('*')
            .eq('user_id', effectiveUserId)
            .eq('item_id', item!.id)
            .order('date', { ascending: true })
            .order('created_at', { ascending: true }),
          !isStaff
            ? supabase
                .from('stock_counts')
                .select('*')
                .eq('owner_id', effectiveUserId)
                .eq('item_id', item!.id)
                .order('count_date', { ascending: true })
            : Promise.resolve({ data: [] }),
          !isStaff
            ? supabase
                .from('activity_logs')
                .select('created_at, metadata, entity_id')
                .eq('owner_id', effectiveUserId)
                .eq('entity_type', 'inventory')
                .eq('entity_id', item!.id)
                .order('created_at', { ascending: false })
                .limit(200)
            : Promise.resolve({ data: [] }),
        ]);

        if (cancelled) return;
        setMovements((txRes.data as MovementRow[]) || []);
        setCounts((countRes.data as StockCountRow[]) || []);

        const actorMap: Record<string, string> = {};
        for (const row of (logRes.data as any[]) || []) {
          const dayKey = String(row.created_at || '').slice(0, 10);
          const actor = row.metadata?.staff_name || row.metadata?.staff_email;
          if (dayKey && actor && !actorMap[dayKey]) {
            actorMap[dayKey] = String(actor);
          }
        }
        setActivityActors(actorMap);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [item?.id, effectiveUserId, isStaff]);

  const analytics = useMemo(() => {
    if (!item) {
      return {
        openingStock: 0,
        stockReceived: 0,
        stockSold: 0,
        otherReductions: 0,
        closingStock: 0,
        physicalCountsInRange: [] as StockCountRow[],
        chartData: [] as Array<{
          date: string;
          label: string;
          stockLevel: number;
          received: number;
          sold: number;
          otherOut: number;
          physicalCount?: number;
        }>,
        timeline: [] as Array<{
          id: string;
          date: string;
          createdAt: string;
          kind: string;
          delta: number;
          balanceAfter: number;
          notes: string;
          actor: string;
          isCount?: boolean;
        }>,
      };
    }

    const currentStock = Number(item.current_stock) || 0;
    const afterEndDelta = movements
      .filter((m) => m.date > dateBounds.end)
      .reduce((sum, m) => sum + getSignedDelta(m), 0);

    const closingStock = Math.max(0, Math.round((currentStock - afterEndDelta) * 1000) / 1000);
    const inRangeMovements = movements.filter(
      (m) => m.date >= dateBounds.start && m.date <= dateBounds.end
    );

    let stockReceived = 0;
    let stockSold = 0;
    let otherReductions = 0;
    let rangeNetDelta = 0;

    for (const m of inRangeMovements) {
      const signed = getSignedDelta(m);
      rangeNetDelta += signed;
      if (signed > 0) {
        stockReceived += signed;
      } else if (m.type === 'sale') {
        stockSold += Math.abs(signed);
      } else if (signed < 0) {
        otherReductions += Math.abs(signed);
      }
    }

    const openingStock = Math.max(0, Math.round((closingStock - rangeNetDelta) * 1000) / 1000);
    const physicalCountsInRange = counts.filter(
      (c) => c.count_date >= dateBounds.start && c.count_date <= dateBounds.end
    );

    // Build chronological running balance timeline
    let running = openingStock;
    const dayMap = new Map<
      string,
      { received: number; sold: number; otherOut: number; closing: number; physicalCount?: number }
    >();

    const timeline: Array<{
      id: string;
      date: string;
      createdAt: string;
      kind: string;
      delta: number;
      balanceAfter: number;
      notes: string;
      actor: string;
      isCount?: boolean;
    }> = [];

    for (const m of inRangeMovements) {
      const signed = getSignedDelta(m);
      running = Math.max(0, Math.round((running + signed) * 1000) / 1000);

      const entry = dayMap.get(m.date) || { received: 0, sold: 0, otherOut: 0, closing: running };
      if (signed > 0) entry.received += signed;
      else if (m.type === 'sale') entry.sold += Math.abs(signed);
      else if (signed < 0) entry.otherOut += Math.abs(signed);
      entry.closing = running;
      dayMap.set(m.date, entry);

      const actor =
        m.recorded_by_name ||
        m.recorded_by_email ||
        extractActorFromNotes(m.notes || '') ||
        activityActors[m.date] ||
        'Owner / System';

      timeline.push({
        id: m.id,
        date: m.date,
        createdAt: m.created_at,
        kind:
          m.type === 'purchase'
            ? 'Stock Received'
            : m.type === 'return'
            ? 'Return (+)'
            : m.type === 'sale'
            ? 'Sale'
            : m.type === 'write_off'
            ? 'Write-Off / Loss'
            : 'Adjustment',
        delta: signed,
        balanceAfter: running,
        notes: (m.notes || '').replace(/\s*\|\s*Performed by:\s*Staff\s*\([^)]+\)/i, '').trim() || '—',
        actor,
      });
    }

    for (const c of physicalCountsInRange) {
      const existing = dayMap.get(c.count_date) || {
        received: 0,
        sold: 0,
        otherOut: 0,
        closing: Number(c.expected_quantity) || running,
      };
      existing.physicalCount = Number(c.counted_quantity);
      dayMap.set(c.count_date, existing);

      timeline.push({
        id: `cnt-${c.id}`,
        date: c.count_date,
        createdAt: c.created_at,
        kind: 'Physical Count',
        delta: Number(c.discrepancy) || 0,
        balanceAfter: Number(c.counted_quantity) || 0,
        notes:
          c.status === 'flagged'
            ? `Expected ${c.expected_quantity}, counted ${c.counted_quantity} (flagged for review)${c.notes ? ` — ${c.notes}` : ''}`
            : `Verified match (${c.counted_quantity})${c.notes ? ` — ${c.notes}` : ''}`,
        actor: c.counted_by_name || c.counted_by_email || 'Staff Member',
        isCount: true,
      });
    }

    // Build chart series sorted by date, always anchoring opening & closing
    const chartDates = new Set<string>([dateBounds.start, dateBounds.end, ...Array.from(dayMap.keys())]);
    const sortedDates = Array.from(chartDates).sort();
    let chartRunning = openingStock;

    const chartData = sortedDates.map((d) => {
      const dayEntry = dayMap.get(d);
      if (dayEntry) {
        chartRunning = dayEntry.closing;
      }
      return {
        date: d,
        label: new Date(`${d}T00:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }),
        stockLevel: chartRunning,
        received: dayEntry?.received || 0,
        sold: dayEntry?.sold || 0,
        otherOut: dayEntry?.otherOut || 0,
        physicalCount: dayEntry?.physicalCount,
      };
    });

    timeline.sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));

    return {
      openingStock,
      stockReceived,
      stockSold,
      otherReductions,
      closingStock,
      physicalCountsInRange,
      chartData,
      timeline,
    };
  }, [item, movements, counts, dateBounds, activityActors]);

  const cardBg = isDark ? 'rgba(255,255,255,0.03)' : '#f8fafc';
  const border = isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.07)';
  const textPrimary = isDark ? '#fafafa' : '#111827';
  const textSecondary = isDark ? '#a1a1aa' : '#64748b';

  return (
    <Modal
      open={!!item}
      onClose={onClose}
      title={item ? `Stock Movement History — ${item.name}` : 'Stock Movement History'}
      size="lg"
    >
      {item && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Product Header + Date Filters */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 36, height: 36, borderRadius: 10,
                background: 'var(--accent-dim)', color: 'var(--accent-light)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Package size={18} />
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: textPrimary }}>
                  {item.name} {item.sku ? <span style={{ fontSize: 11.5, fontWeight: 500, color: textSecondary }}>({item.sku})</span> : null}
                </div>
                <div style={{ fontSize: 12, color: textSecondary }}>
                  Current Stock: <strong style={{ color: textPrimary }}>{item.current_stock} {item.unit || 'units'}</strong>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {([
                { id: '7d', label: 'Last 7d' },
                { id: '30d', label: 'Last 30d' },
                { id: '3m', label: 'Last 3m' },
                { id: '6m', label: 'Last 6m' },
                { id: 'custom', label: 'Custom' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPreset(opt.id)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: preset === opt.id ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                    color: preset === opt.id ? '#fff' : textSecondary,
                    border: `1px solid ${preset === opt.id ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {preset === 'custom' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <Calendar size={14} color={textSecondary} />
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                style={{ padding: '6px 10px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: textPrimary, fontSize: 12.5 }}
              />
              <span style={{ color: textSecondary, fontSize: 12 }}>to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                style={{ padding: '6px 10px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: textPrimary, fontSize: 12.5 }}
              />
            </div>
          )}

          {/* Summary KPI Strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
            {[
              { label: 'Opening Stock', value: analytics.openingStock, color: textPrimary },
              { label: 'Stock Received', value: `+${analytics.stockReceived}`, color: '#16a34a' },
              { label: 'Stock Sold', value: `-${analytics.stockSold}`, color: '#7c3aed' },
              { label: 'Other Reductions', value: `-${analytics.otherReductions}`, color: '#ef4444' },
              { label: 'Closing Stock', value: analytics.closingStock, color: textPrimary },
              { label: 'Physical Counts', value: analytics.physicalCountsInRange.length, color: '#0284c7' },
            ].map((s) => (
              <div key={s.label} style={{ background: cardBg, border, borderRadius: 12, padding: '12px 14px' }}>
                <div style={{ fontSize: 11, color: textSecondary, fontWeight: 600 }}>{s.label}</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: s.color, fontFamily: 'Space Grotesk, sans-serif', marginTop: 2 }}>
                  {s.value}
                </div>
              </div>
            ))}
          </div>

          {/* Movement Chart */}
          <div style={{ background: cardBg, border, borderRadius: 14, padding: '16px 14px 10px' }}>
            {loading ? (
              <div className="skeleton" style={{ height: 260, borderRadius: 10 }} />
            ) : (
              <div style={{ width: '100%', height: 270 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={analytics.chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'} />
                    <XAxis dataKey="label" tick={{ fill: textSecondary, fontSize: 11 }} />
                    <YAxis tick={{ fill: textSecondary, fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        background: isDark ? '#18181b' : '#ffffff',
                        border: isDark ? '1px solid rgba(255,255,255,0.12)' : '1px solid #e2e8f0',
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11.5 }} />
                    <Area
                      type="monotone"
                      dataKey="stockLevel"
                      name="Stock Level"
                      stroke="#7c3aed"
                      fill="rgba(124, 58, 237, 0.16)"
                      strokeWidth={2.5}
                    />
                    <Bar dataKey="received" name="Received (+)" fill="#22c55e" radius={[3, 3, 0, 0]} maxBarSize={18} />
                    <Bar dataKey="sold" name="Sold (-)" fill="#8b5cf6" radius={[3, 3, 0, 0]} maxBarSize={18} />
                    <Bar dataKey="otherOut" name="Other Out (-)" fill="#ef4444" radius={[3, 3, 0, 0]} maxBarSize={18} />
                    {analytics.chartData
                      .filter((d) => d.physicalCount !== undefined)
                      .map((d) => (
                        <ReferenceDot
                          key={`dot-${d.date}`}
                          x={d.label}
                          y={d.physicalCount!}
                          r={6}
                          fill="#0284c7"
                          stroke="#ffffff"
                          strokeWidth={2}
                        />
                      ))}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11.5, color: textSecondary, marginTop: 8 }}>
              <ClipboardCheck size={13} color="#0284c7" />
              Blue dots indicate recorded physical stock counts.
            </div>
          </div>

          {/* Chronological Movement History Table */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <History size={15} color={textSecondary} />
              <h4 style={{ margin: 0, fontSize: 13.5, fontWeight: 700, color: textPrimary }}>
                Chronological Movement History ({analytics.timeline.length})
              </h4>
            </div>
            {analytics.timeline.length === 0 ? (
              <div style={{ padding: '24px 16px', textAlign: 'center', background: cardBg, border, borderRadius: 12, color: textSecondary, fontSize: 12.5 }}>
                No stock movements or physical counts recorded in this date range.
              </div>
            ) : (
              <div style={{ border, borderRadius: 12, overflowX: 'auto', maxHeight: 280 }}>
                <table style={{ width: '100%', minWidth: 620, borderCollapse: 'collapse', textAlign: 'left', fontSize: 12.5 }}>
                  <thead>
                    <tr style={{ background: 'var(--bg-elevated)', position: 'sticky', top: 0 }}>
                      <th style={{ padding: '9px 12px', color: textSecondary, fontWeight: 600 }}>Date</th>
                      <th style={{ padding: '9px 12px', color: textSecondary, fontWeight: 600 }}>Event</th>
                      <th style={{ padding: '9px 12px', color: textSecondary, fontWeight: 600, textAlign: 'right' }}>Qty Change</th>
                      <th style={{ padding: '9px 12px', color: textSecondary, fontWeight: 600, textAlign: 'right' }}>Balance</th>
                      <th style={{ padding: '9px 12px', color: textSecondary, fontWeight: 600 }}>Recorded By</th>
                      <th style={{ padding: '9px 12px', color: textSecondary, fontWeight: 600 }}>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.timeline.map((row, idx) => (
                      <tr key={row.id} style={{ borderTop: idx > 0 ? border : 'none' }}>
                        <td style={{ padding: '9px 12px', whiteSpace: 'nowrap', color: textPrimary }}>{formatDate(row.date)}</td>
                        <td style={{ padding: '9px 12px', whiteSpace: 'nowrap' }}>
                          <span style={{
                            padding: '2px 8px',
                            borderRadius: 10,
                            fontSize: 11,
                            fontWeight: 700,
                            background: row.isCount
                              ? 'rgba(2,132,199,0.14)'
                              : row.delta > 0
                              ? 'rgba(34,197,94,0.14)'
                              : 'rgba(239,68,68,0.14)',
                            color: row.isCount ? '#0284c7' : row.delta > 0 ? '#16a34a' : '#ef4444',
                          }}>
                            {row.kind}
                          </span>
                        </td>
                        <td style={{
                          padding: '9px 12px',
                          textAlign: 'right',
                          fontWeight: 700,
                          color: row.delta > 0 ? '#16a34a' : row.delta < 0 ? '#ef4444' : textSecondary,
                        }}>
                          {row.delta > 0 ? `+${row.delta}` : row.delta}
                        </td>
                        <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: 700, color: textPrimary }}>
                          {row.balanceAfter}
                        </td>
                        <td style={{ padding: '9px 12px', color: textSecondary }}>{row.actor}</td>
                        <td style={{ padding: '9px 12px', color: textSecondary }}>{row.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

