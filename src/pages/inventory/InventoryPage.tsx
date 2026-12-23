import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Package, Building2, ShieldAlert } from 'lucide-react';
import { supabase, type InventoryItem, type Supplier } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Button from '../../components/ui/Button';
import {
  CACHE_TTL,
  fetchCachedSuppliers,
  invalidateOnInventoryMutation,
  makeCacheScope,
  queryClient,
  queryKeys,
} from '../../lib/queryClient';
import StockTab from './StockTab';
import StockAuditTab from './StockAuditTab';
import SuppliersTab from './SuppliersTab';

type Tab = 'stock' | 'audit' | 'suppliers';
const INVENTORY_PAGE_STEP = 200;

export default function InventoryPage() {
  const { user, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;
  const cacheScope = useMemo(
    () => makeCacheScope(effectiveUserId, user?.id, isStaff),
    [effectiveUserId, user?.id, isStaff]
  );
  const location = useLocation();
  const initialTab = (() => {
    const t = new URLSearchParams(location.search).get('tab');
    return t === 'audit' || t === 'suppliers' ? t : 'stock';
  })();
  const [tab, setTab] = useState<Tab>(initialTab);

  useEffect(() => {
    const t = new URLSearchParams(location.search).get('tab');
    if (t === 'audit' || t === 'suppliers' || t === 'stock') {
      setTab(t);
    }
  }, [location.search]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [pageLimit, setPageLimit] = useState(INVENTORY_PAGE_STEP);
  const [hasMoreItems, setHasMoreItems] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (effectiveUserId) loadData(pageLimit, false);
  }, [effectiveUserId, user?.id, isStaff, pageLimit]);

  async function loadData(limitToFetch = pageLimit, forceRefresh = false) {
    if (!effectiveUserId) return;
    if (forceRefresh) {
      invalidateOnInventoryMutation(effectiveUserId);
    }
    const itemsKey = queryKeys.inventoryList(cacheScope, { limit: limitToFetch });
    const cachedItems = queryClient.getQueryData<{ items: InventoryItem[]; hasMore: boolean }>(itemsKey);
    if (!cachedItems && items.length === 0) setLoading(true);

    const [itemsResult, suppliersList] = await Promise.all([
      queryClient.fetchQuery({
        queryKey: itemsKey,
        staleTime: CACHE_TTL.inventory.staleTime,
        gcTime: CACHE_TTL.inventory.gcTime,
        queryFn: async () => {
          const { data, error } = await supabase
            .from('inventory_items')
            .select('*, supplier:suppliers(*)')
            .eq('user_id', effectiveUserId)
            .order('name')
            .range(0, limitToFetch);
          if (error) throw error;
          const rows = (data || []) as InventoryItem[];
          return {
            items: rows.slice(0, limitToFetch),
            hasMore: rows.length > limitToFetch,
          };
        },
      }),
      fetchCachedSuppliers(cacheScope),
    ]);
    setItems(itemsResult.items);
    setHasMoreItems(itemsResult.hasMore);
    setSuppliers(suppliersList);
    setLoading(false);
  }

  function handleInventoryRefresh() {
    void loadData(pageLimit, true);
  }

  const tabs: { key: Tab; label: string; icon: React.ElementType }[] = [
    { key: 'stock', label: 'Stock & Products', icon: Package },
    { key: 'audit', label: 'Monthly Stock Audit', icon: ShieldAlert },
    { key: 'suppliers', label: 'Suppliers', icon: Building2 },
  ];

  return (
    <div className="mobile-p-4" style={{ padding: 24, maxWidth: 1200, animation: 'fadeIn 0.3s ease' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, marginBottom: 4 }}>Inventory</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Track stock levels, monthly anti-theft audits, COGS, and suppliers</p>
      </div>

      <div className="mobile-overflow-x" style={{ display: 'flex', gap: 2, marginBottom: 24, background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', padding: 4, width: 'fit-content', maxWidth: '100%' }}>
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            style={{
              display: 'flex', alignItems: 'center', gap: 7, padding: '7px 16px',
              borderRadius: 'var(--radius-sm)', fontSize: 13, fontWeight: 500,
              background: tab === t.key ? 'var(--bg-card)' : 'transparent',
              color: tab === t.key ? 'var(--text-primary)' : 'var(--text-muted)',
              transition: 'all 0.15s', boxShadow: tab === t.key ? 'var(--shadow-sm)' : 'none',
              border: tab === t.key ? '1px solid var(--bg-border)' : '1px solid transparent',
            }}
          >
            <t.icon size={13} />
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div>{[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 56, marginBottom: 10 }} />)}</div>
      ) : tab === 'stock' ? (
        <>
          <StockTab items={items} suppliers={suppliers} onRefresh={handleInventoryRefresh} locationState={location.state} />
          {hasMoreItems && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
              <Button variant="secondary" onClick={() => setPageLimit((prev) => prev + INVENTORY_PAGE_STEP)}>
                Load More Inventory Items ({items.length} shown)
              </Button>
            </div>
          )}
        </>
      ) : tab === 'audit' ? (
        <StockAuditTab items={items} onRefresh={handleInventoryRefresh} />
      ) : (
        <SuppliersTab suppliers={suppliers} onRefresh={handleInventoryRefresh} />
      )}
    </div>
  );
}
