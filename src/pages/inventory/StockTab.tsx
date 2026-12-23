import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, Pencil, Trash2, Package, TriangleAlert as AlertTriangle, TrendingDown, CircleArrowUp as ArrowUpCircle, CircleArrowDown as ArrowDownCircle, ArrowUpDown, BarChart3 } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase, type InventoryItem, type Supplier } from '../../lib/supabase';
import { getNextSku } from '../../lib/inventoryService';
import ProductStockHistoryModal from '../../components/inventory/ProductStockHistoryModal';
import {
  fetchCachedCategories,
  invalidateOnInventoryMutation,
  invalidateOnTransactionMutation,
  makeCacheScope,
} from '../../lib/queryClient';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../lib/format';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import { useMobile } from '../../hooks/useMobile';
import { notifyAdminOfStaffInventoryActivity } from '../../lib/staffVisibility';
import { getNextBillNumber } from '../../lib/paymentSettlementLinkHelper';

type StockMovement = {
  itemId: string;
  type: 'purchase' | 'sale' | 'adjustment';
  quantity: string;
  unit_cost: string;
  notes: string;
  date: string;
};

const EMPTY_ITEM = {
  sku: '', name: '', description: '', category: '', unit: '',
  cost_price: '', selling_price: '', current_stock: '', reorder_level: '',
  supplier_id: '', notes: '', status: 'active' as InventoryItem['status'],
};

interface Props {
  items: InventoryItem[];
  suppliers: Supplier[];
  onRefresh: () => void;
  locationState?: any;
}

export default function StockTab({ items, suppliers, onRefresh, locationState }: Props) {
  const { user, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;
  const cacheScope = useMemo(
    () => makeCacheScope(effectiveUserId, user?.id, isStaff),
    [effectiveUserId, user?.id, isStaff]
  );
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useMobile(1024);
  const [showItemModal, setShowItemModal] = useState(false);
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [historyItem, setHistoryItem] = useState<InventoryItem | null>(null);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [form, setForm] = useState(EMPTY_ITEM);
  const [movement, setMovement] = useState<StockMovement>({ itemId: '', type: 'purchase', quantity: '', unit_cost: '', notes: '', date: new Date().toISOString().split('T')[0] });
  const [adjustmentType, setAdjustmentType] = useState<'add' | 'remove'>('add');
  const [adjustmentReason, setAdjustmentReason] = useState<
    'purchase_restock' | 'counting_error' | 'unrecorded_sale' | 'internal_use' | 'expired' | 'damaged' | 'stolen' | 'missing' | 'other'
  >('purchase_restock');
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<'all' | 'low_stock' | 'out_of_stock'>('all');

  // Deep-link from email notification: /app/inventory?item=<id>
  useEffect(() => {
    const itemId = new URLSearchParams(location.search).get('item');
    if (itemId && items.length > 0) {
      const found = items.find((i) => i.id === itemId);
      if (found) setHistoryItem(found);
    }
  }, [location.search, items]);

  // #8 — Partial / credit purchase payment tracking
  const defaultDueDate = () => new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const [itemRecordPurchase, setItemRecordPurchase] = useState(false);
  const [purchasePayStatus, setPurchasePayStatus] = useState<'paid_in_full' | 'part_payment' | 'unpaid'>('paid_in_full');
  const [purchaseAmountPaid, setPurchaseAmountPaid] = useState('');
  const [purchaseDueDate, setPurchaseDueDate] = useState(defaultDueDate);
  const [purchaseVendor, setPurchaseVendor] = useState('');

  useEffect(() => {
    if (locationState?.openCreateModal) {
      const payload = locationState.payload || {};
      const itemName = payload.item_name || payload.name || '';
      
      // Try to find by item_id first, then fallback to name matching
      const itemId = payload.item_id || payload.itemId || '';
      let existingItem = itemId
        ? items.find(i => i.id === itemId)
        : items.find(i => {
            const dbName = i.name.toLowerCase();
            const queryName = itemName.toLowerCase();
            if (dbName.includes(queryName) || queryName.includes(dbName)) return true;
            
            // Word token match
            const dbWords = dbName.split(/\s+/).filter((w: string) => w.length > 2);
            const queryWords = queryName.split(/\s+/).filter((qw: string) => qw.length > 2);
            return dbWords.some((dw: string) => queryWords.some((qw: string) => dw.includes(qw) || qw.includes(dw)));
          });
      
      // For stock movements, always open the Record Stock Movement modal.
      // Default to the first item in the list if no match is found.
      const isMovement = payload.is_movement || payload.type === 'sale' || payload.type === 'purchase';
      if (isMovement && !existingItem && items.length > 0) {
        existingItem = items[0];
      }
      
      if (isMovement && existingItem) {
        // Open Record Stock Movement modal
        setMovement({
          itemId: existingItem.id,
          type: payload.type || 'purchase',
          quantity: String(payload.quantity ? Math.abs(Number(payload.quantity)) : '1'),
          unit_cost: String(payload.cost_price || payload.unit_cost || existingItem.cost_price || ''),
          notes: payload.notes || 'Stock update from ROVA AI Assistant',
          date: new Date().toISOString().split('T')[0]
        });
        setShowMoveModal(true);
      } else if (itemName) {
        // Open Add Item modal
        setEditing(null);
        setForm({
          sku: payload.sku || (() => {
          let maxNum = 0;
          for (const item of items) {
            if (!item.sku) continue;
            const match = item.sku.match(/SKU-(\d+)/i);
            if (match) {
              const n = parseInt(match[1], 10);
              if (n > maxNum) maxNum = n;
            }
          }
          if (maxNum === 0 && items.length > 0) maxNum = items.length;
          return `SKU-${String(maxNum + 1).padStart(3, '0')}`;
        })(),
          name: itemName,
          description: payload.description || '',
          category: payload.category || '',
          unit: payload.unit || 'unit',
          cost_price: String(payload.cost_price || payload.unit_cost || ''),
          selling_price: String(payload.selling_price || ''),
          current_stock: String(payload.quantity || payload.current_stock || '0'),
          reorder_level: String(payload.reorder_level || '5'),
          supplier_id: payload.supplier_id || '',
          notes: payload.notes || 'Added from ROVA AI Assistant',
          status: 'active',
        });
        setShowItemModal(true);
      }
      navigate('/app/inventory', { replace: true, state: null });
    }
  }, [locationState, items, navigate]);

  const lowStock = items.filter(i => i.current_stock <= i.reorder_level && i.current_stock > 0);
  const outOfStock = items.filter(i => i.current_stock === 0);
  const totalValue = items.reduce((s, i) => s + i.current_stock * i.cost_price, 0);

  async function openNew() {
    setEditing(null);
    const nextSku = await getNextSku(effectiveUserId || '', items);
    setForm({ ...EMPTY_ITEM, sku: nextSku });
    setItemRecordPurchase(false);
    setPurchasePayStatus('paid_in_full');
    setPurchaseAmountPaid('');
    setPurchaseDueDate(defaultDueDate());
    setPurchaseVendor('');
    setShowItemModal(true);
  }
  function openEdit(item: InventoryItem) {
    setEditing(item);
    setForm({
      sku: item.sku, name: item.name, description: item.description,
      category: item.category, unit: item.unit,
      cost_price: String(item.cost_price), selling_price: String(item.selling_price),
      current_stock: String(item.current_stock), reorder_level: String(item.reorder_level),
      supplier_id: item.supplier_id || '', notes: item.notes, status: item.status,
    });
    setItemRecordPurchase(false);
    setShowItemModal(true);
  }
  function openMove(itemId: string) {
    const matched = items.find(i => i.id === itemId);
    const supName = matched?.supplier_id
      ? (suppliers.find(s => s.id === matched.supplier_id)?.name || '')
      : '';
    setMovement({ itemId, type: 'purchase', quantity: '', unit_cost: matched?.cost_price ? String(matched.cost_price) : '', notes: '', date: new Date().toISOString().split('T')[0] });
    setPurchasePayStatus('paid_in_full');
    setPurchaseAmountPaid('');
    setPurchaseDueDate(defaultDueDate());
    setPurchaseVendor(supName);
    setShowMoveModal(true);
  }

  async function recordPurchasePaymentAndBill(params: {
    itemName: string;
    qty: number;
    unit: string;
    totalCost: number;
    date: string;
    vendorName: string;
    staffStamp: string;
  }) {
    const { itemName, qty, unit, totalCost, date, vendorName, staffStamp } = params;
    if (!effectiveUserId || totalCost <= 0) return;

    const paidNow =
      purchasePayStatus === 'paid_in_full'
        ? totalCost
        : purchasePayStatus === 'unpaid'
          ? 0
          : Math.min(Math.max(0, Number(purchaseAmountPaid) || 0), totalCost);
    const unpaidBalance = Math.max(0, totalCost - paidNow);

    // Run transaction insert & next bill number lookup in parallel
    const [txRes, billNumber] = await Promise.all([
      paidNow > 0
        ? supabase
            .from('transactions')
            .insert({
              user_id: effectiveUserId,
              amount: paidNow,
              type: 'expense',
              description:
                unpaidBalance > 0
                  ? `Stock purchase (Deposit) — ${itemName} (${qty} ${unit})`
                  : `Stock purchase — ${itemName} (${qty} ${unit})`,
              date,
              notes:
                (unpaidBalance > 0
                  ? `Inventory purchase partial payment (${formatCurrency(paidNow)} of ${formatCurrency(totalCost)}; balance ₦${unpaidBalance.toLocaleString()} added to Vendor Bills)`
                  : 'Inventory purchase paid in full') + staffStamp,
            })
            .select('id')
            .single()
        : Promise.resolve({ data: null }),
      unpaidBalance > 0 ? getNextBillNumber(effectiveUserId) : Promise.resolve(null),
    ]);

    const txId: string | null = (txRes as any)?.data?.id || null;

    if (unpaidBalance > 0 && billNumber) {
      const today = new Date().toISOString().split('T')[0];
      const due = purchaseDueDate || defaultDueDate();
      const billStatus = paidNow > 0 ? (due < today ? 'overdue' : 'partially_paid') : (due < today ? 'overdue' : 'unpaid');

      const { data: billData } = await supabase
        .from('bills')
        .insert({
          user_id: effectiveUserId,
          bill_number: billNumber,
          vendor: vendorName.trim() || 'Inventory Supplier',
          description: `Inventory purchase — ${itemName} (${qty} ${unit})`,
          bill_date: date,
          due_date: due,
          amount: totalCost,
          status: billStatus,
          notes: `Created automatically from inventory purchase (${formatCurrency(unpaidBalance)} remaining)`,
        })
        .select('id')
        .single();

      if (billData?.id && paidNow > 0) {
        await supabase.from('bill_payments').insert({
          user_id: effectiveUserId,
          bill_id: billData.id,
          payment_date: date,
          amount: paidNow,
          payment_method: 'Bank Transfer',
          reference_number: billNumber,
          notes: `Initial deposit on inventory purchase`,
          transaction_id: txId,
        });
      }
    }
  }

  async function handleItemSubmit(e: FormEvent) {
    e.preventDefault();
    if (!effectiveUserId) return;
    setSaving(true);
    let finalSku = form.sku.trim();
    if (!finalSku && !editing) {
      finalSku = await getNextSku(effectiveUserId, items);
    }
    const payload = {
      ...form,
      sku: finalSku,
      cost_price: Number(form.cost_price), selling_price: Number(form.selling_price),
      current_stock: Number(form.current_stock), reorder_level: Number(form.reorder_level),
      supplier_id: form.supplier_id || null, user_id: effectiveUserId,
    };
    let savedItemId: string | undefined = editing?.id;
    let prevSummary = '';
    let newSummary = '';
    let changeTypeLabel = editing ? 'Product Edited' : 'Product Added';

    if (editing) {
      const diffs: Array<{ label: string; prev: string; next: string }> = [];
      if (Number(editing.current_stock) !== payload.current_stock) {
        diffs.push({ label: 'Stock', prev: `${editing.current_stock}`, next: `${payload.current_stock}` });
      }
      if (Number(editing.selling_price) !== payload.selling_price) {
        diffs.push({ label: 'Selling Price', prev: formatCurrency(editing.selling_price), next: formatCurrency(payload.selling_price) });
      }
      if (Number(editing.cost_price) !== payload.cost_price) {
        diffs.push({ label: 'Cost Price', prev: formatCurrency(editing.cost_price), next: formatCurrency(payload.cost_price) });
      }
      if (editing.name !== payload.name) {
        diffs.push({ label: 'Name', prev: editing.name, next: payload.name });
      }
      if (editing.category !== payload.category) {
        diffs.push({ label: 'Category', prev: editing.category || '—', next: payload.category || '—' });
      }
      if (Number(editing.reorder_level) !== payload.reorder_level) {
        diffs.push({ label: 'Reorder Level', prev: `${editing.reorder_level}`, next: `${payload.reorder_level}` });
      }
      if (diffs.some((d) => d.label.includes('Price'))) changeTypeLabel = 'Price Changed';
      else if (diffs.some((d) => d.label === 'Stock')) changeTypeLabel = 'Stock Quantity Changed';
      prevSummary = diffs.map((d) => `${d.label}: ${d.prev}`).join(' | ');
      newSummary = diffs.map((d) => `${d.label}: ${d.next}`).join(' | ');

      await supabase.from('inventory_items').update(payload).eq('id', editing.id);
    } else {
      const { data: createdItem } = await supabase.from('inventory_items').insert(payload).select('id').single();
      savedItemId = createdItem?.id;
      newSummary = `Stock: ${payload.current_stock} ${payload.unit} | Cost: ${formatCurrency(payload.cost_price)} | Sell: ${formatCurrency(payload.selling_price)}`;
      const qty = Number(form.current_stock) || 0;
      const costPrice = Number(form.cost_price) || 0;
      const totalCost = qty * costPrice;
      const actorName = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || 'User';
      if (itemRecordPurchase && totalCost > 0) {
        const supName = form.supplier_id
          ? (suppliers.find(s => s.id === form.supplier_id)?.name || purchaseVendor)
          : purchaseVendor;
        const todayStr = new Date().toISOString().split('T')[0];
        await Promise.all([
          createdItem?.id
            ? supabase.from('inventory_transactions').insert({
                user_id: effectiveUserId,
                item_id: createdItem.id,
                type: 'purchase',
                quantity: qty,
                unit_cost: costPrice,
                total_cost: totalCost,
                notes: `Initial stock purchase (${purchasePayStatus === 'paid_in_full' ? 'Paid in full' : purchasePayStatus === 'part_payment' ? 'Part payment' : 'On credit'})`,
                date: todayStr,
                recorded_by: user?.id || null,
                recorded_by_name: actorName,
                recorded_by_email: user?.email || null,
              })
            : Promise.resolve(),
          recordPurchasePaymentAndBill({
            itemName: form.name || finalSku,
            qty,
            unit: form.unit || 'unit',
            totalCost,
            date: todayStr,
            vendorName: supName || 'Inventory Supplier',
            staffStamp: isStaff && user ? ` | Performed by: Staff (${user.email || user.id})` : '',
          }),
        ]);
      }
    }

    if (isStaff && user && effectiveUserId) {
      // Non-blocking background notification + email so Save closes instantly
      void notifyAdminOfStaffInventoryActivity({
        ownerId: effectiveUserId,
        staffUser: user,
        action: editing ? 'updated' : 'created',
        entityId: savedItemId,
        changeType: changeTypeLabel,
        previousValue: prevSummary || null,
        newValue: newSummary || null,
        itemLabel: form.name || finalSku,
        details: editing
          ? `updated inventory item "${form.name}"${prevSummary ? ` (${prevSummary} → ${newSummary})` : ''}`
          : `added new inventory item "${form.name}" (Initial stock: ${form.current_stock} ${form.unit})`,
      }).catch(() => {});
    }

    invalidateOnInventoryMutation(effectiveUserId);
    setSaving(false);
    setShowItemModal(false);
    onRefresh();
  }

  async function handleMoveSubmit(e: FormEvent) {
    e.preventDefault();
    if (!effectiveUserId) return;
    setSaving(true);
    const qty = Number(movement.quantity);
    const unitCost = Number(movement.unit_cost) || 0;
    const item = items.find(i => i.id === movement.itemId);
    if (!item) { setSaving(false); return; }

    const qtyChange =
      movement.type === 'sale'
        ? -qty
        : movement.type === 'purchase'
          ? qty
          : (adjustmentType === 'remove' ? -qty : qty);
    const newStock = Math.max(0, item.current_stock + qtyChange);

    const reasonLabelMap = {
      purchase_restock: 'Purchase / Restock',
      counting_error: 'Found Stock / Count Correction',
      unrecorded_sale: 'Sold but Not Recorded',
      internal_use: 'Internal Use',
      expired: 'Expired',
      damaged: 'Damaged',
      stolen: 'Stolen',
      missing: 'Missing/Unexplained',
      other: 'Other',
    } as const;

    const isAddAdj = movement.type === 'adjustment' && adjustmentType === 'add';
    const isRestockAdj = isAddAdj && adjustmentReason === 'purchase_restock';
    const isRemovalAdj = movement.type === 'adjustment' && adjustmentType === 'remove';
    const isWriteOffReason =
      isRemovalAdj && ['expired', 'damaged', 'stolen', 'missing', 'internal_use', 'other'].includes(adjustmentReason);
    const isUnrecordedSale = isRemovalAdj && adjustmentReason === 'unrecorded_sale';

    const effectiveUnitCost = movement.type === 'purchase' || (isRestockAdj && unitCost > 0) ? (unitCost || Number(item.cost_price) || 0) : (Number(item.cost_price) || 0);
    const totalCostVal = qty * effectiveUnitCost;
    const totalSaleVal = qty * (Number(item.selling_price) || 0);
    const staffStamp = isStaff && user ? ` | Performed by: Staff (${user.email || user.id})` : '';

    const effectiveMovementType = isRestockAdj ? 'purchase' : isUnrecordedSale ? 'sale' : isWriteOffReason ? 'write_off' : movement.type;
    const movementNotes =
      (movement.notes || (
        movement.type === 'adjustment'
          ? `Stock adjustment (${adjustmentType === 'add' ? 'Add' : 'Remove'} — ${reasonLabelMap[adjustmentReason]})`
          : ''
      )) + staffStamp;

    const itemUpdate: Record<string, any> = { current_stock: newStock };
    if (movement.type === 'purchase' && qty > 0 && unitCost > 0) {
      const prevStock = Math.max(0, Number(item.current_stock) || 0);
      const prevCost = Math.max(0, Number(item.cost_price) || 0);
      const weightedAvgCost =
        prevStock > 0 && prevCost > 0
          ? Math.round(((prevStock * prevCost + qty * unitCost) / (prevStock + qty)) * 100) / 100
          : unitCost;
      itemUpdate.cost_price = weightedAvgCost;
    }

    // Only resolve cached categories when an adjustment needs auto-classification (0ms when cached)
    const needsCategoryLookup = (isRestockAdj && totalCostVal > 0) || isUnrecordedSale || (isWriteOffReason && totalCostVal > 0);
    const allCats = needsCategoryLookup ? await fetchCachedCategories(cacheScope) : [];
    const findCatId = (keywords: string[], preferredType: 'income' | 'expense') => {
      const sameType = allCats.filter((c: any) => c.type === preferredType);
      const match =
        sameType.find((c: any) => keywords.some(k => String(c.name || '').toLowerCase().includes(k))) ||
        allCats.find((c: any) => keywords.some(k => String(c.name || '').toLowerCase().includes(k)));
      return match?.id || null;
    };

    // Build all DB operations and run them in ONE parallel batch (1 round-trip instead of 5-7 sequential ones)
    const actorName = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || 'User';
    const parallelOps: PromiseLike<any>[] = [
      supabase.from('inventory_transactions').insert({
        user_id: effectiveUserId,
        item_id: movement.itemId,
        type: effectiveMovementType,
        quantity: qty,
        unit_cost: effectiveUnitCost,
        total_cost: totalCostVal,
        notes: movementNotes,
        date: movement.date,
        recorded_by: user?.id || null,
        recorded_by_name: actorName,
        recorded_by_email: user?.email || null,
      }),
      supabase.from('inventory_items').update(itemUpdate).eq('id', movement.itemId),
    ];

    if (movement.type === 'sale' && item.cost_price > 0) {
      parallelOps.push(
        supabase.from('transactions').insert({
          user_id: effectiveUserId,
          amount: qty * item.cost_price,
          type: 'expense',
          description: `COGS — ${item.name} (${qty} ${item.unit})`,
          date: movement.date,
          notes: `Cost of goods sold${staffStamp}`,
        })
      );
    } else if (movement.type === 'purchase') {
      const supName = item.supplier_id
        ? (suppliers.find(s => s.id === item.supplier_id)?.name || purchaseVendor)
        : purchaseVendor;
      parallelOps.push(
        recordPurchasePaymentAndBill({
          itemName: item.name,
          qty,
          unit: item.unit || 'unit',
          totalCost: qty * unitCost,
          date: movement.date,
          vendorName: supName || 'Inventory Supplier',
          staffStamp,
        })
      );
    } else if (isRestockAdj && totalCostVal > 0) {
      const invPurchaseCatId = findCatId(['inventory purchase', 'purchases', 'direct costs'], 'expense');
      parallelOps.push(
        supabase.from('transactions').insert({
          user_id: effectiveUserId,
          amount: totalCostVal,
          type: 'expense',
          category_id: invPurchaseCatId,
          description: `Inventory Restock — ${item.name} (${qty} ${item.unit || 'units'})`,
          date: movement.date,
          notes: (movement.notes
            ? `Inventory Stock-In (Purchase / Restock) | ${movement.notes}`
            : 'Inventory Stock-In (Purchase / Restock)') + staffStamp,
        })
      );
    } else if (isUnrecordedSale) {
      const salesCatId = findCatId(['sales / service revenue', 'sales', 'revenue'], 'income');
      const cogsCatId = findCatId(['direct costs', 'cost of sales', 'cogs'], 'expense');
      if (totalSaleVal > 0) {
        parallelOps.push(
          supabase.from('transactions').insert({
            user_id: effectiveUserId,
            amount: totalSaleVal,
            type: 'income',
            category_id: salesCatId,
            description: `Unrecorded Sale Adjustment — ${item.name} (${qty} ${item.unit})`,
            date: movement.date,
            notes: `${movement.notes || 'Inventory adjustment: Sold but Not Recorded'}${staffStamp}`,
          })
        );
      }
      if (totalCostVal > 0) {
        parallelOps.push(
          supabase.from('transactions').insert({
            user_id: effectiveUserId,
            amount: totalCostVal,
            type: 'expense',
            category_id: cogsCatId,
            description: `COGS (Unrecorded Sale) — ${item.name} (${qty} ${item.unit})`,
            date: movement.date,
            notes: `${movement.notes || 'Cost of goods sold from unrecorded sale adjustment'}${staffStamp}`,
          })
        );
      }
    } else if (isWriteOffReason && totalCostVal > 0) {
      const prefix =
        adjustmentReason === 'internal_use'
          ? 'Internal Use / Supplies Expense'
          : adjustmentReason === 'stolen' || adjustmentReason === 'missing'
            ? `Inventory Loss / Shrinkage (${reasonLabelMap[adjustmentReason]})`
            : `Inventory Write-Off (${reasonLabelMap[adjustmentReason]})`;

      const writeOffCatId =
        adjustmentReason === 'internal_use'
          ? findCatId(['office supplies', 'supplies', 'miscellaneous'], 'expense')
          : findCatId(['miscellaneous', 'direct costs', 'inventory'], 'expense');

      parallelOps.push(
        supabase.from('transactions').insert({
          user_id: effectiveUserId,
          amount: totalCostVal,
          type: 'expense',
          category_id: writeOffCatId,
          description: `${prefix} — ${item.name} (${qty} ${item.unit})`,
          date: movement.date,
          notes: (movement.notes
            ? `Inventory adjustment at cost (${reasonLabelMap[adjustmentReason]}) | ${movement.notes}`
            : `Inventory adjustment at cost (${reasonLabelMap[adjustmentReason]})`) + staffStamp,
        })
      );
    }

    const [invTxRes, itemUpdRes] = await Promise.all(parallelOps);
    if (invTxRes?.error) {
      alert('Failed to record inventory transaction: ' + invTxRes.error.message);
      setSaving(false);
      return;
    }
    if (itemUpdRes?.error) {
      alert('Failed to update stock quantity: ' + itemUpdRes.error.message);
      setSaving(false);
      return;
    }

    invalidateOnTransactionMutation(effectiveUserId);

    if (isStaff && user && effectiveUserId) {
      const moveDesc = movement.type === 'adjustment'
        ? `adjusted stock (${adjustmentType === 'add' ? '+' : '-'}${qty} ${item.unit}, reason: ${reasonLabelMap[adjustmentReason]}) on "${item.name}" → New stock: ${newStock}`
        : `recorded stock ${movement.type} (${qty} ${item.unit}) on "${item.name}" → New stock: ${newStock}`;
      // Non-blocking background notification + email so Save closes instantly
      void notifyAdminOfStaffInventoryActivity({
        ownerId: effectiveUserId,
        staffUser: user,
        action: 'adjusted',
        entityId: item.id,
        changeType: movement.type === 'adjustment' ? `Stock Adjustment (${reasonLabelMap[adjustmentReason]})` : `Stock ${movement.type === 'purchase' ? 'Increase' : 'Reduction'}`,
        previousValue: `${item.current_stock} ${item.unit || 'units'}`,
        newValue: `${newStock} ${item.unit || 'units'}`,
        itemLabel: item.name,
        details: moveDesc,
      }).catch(() => {});
    }

    setSaving(false);
    setShowMoveModal(false);
    onRefresh();
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this item?')) return;
    const item = items.find(i => i.id === id);
    await supabase.from('inventory_items').delete().eq('id', id);
    if (isStaff && user && effectiveUserId) {
      await notifyAdminOfStaffInventoryActivity({
        ownerId: effectiveUserId,
        staffUser: user,
        action: 'deleted',
        entityId: id,
        changeType: 'Product Removed',
        previousValue: item ? `Stock: ${item.current_stock} ${item.unit || 'units'} | Sell: ${formatCurrency(item.selling_price)}` : null,
        newValue: 'Removed',
        itemLabel: item?.name || 'Inventory item',
        details: `deleted inventory item "${item?.name || id}"`,
      });
    }
    onRefresh();
  }

  function f(field: keyof typeof EMPTY_ITEM) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm(p => ({ ...p, [field]: e.target.value }));
  }

  const filtered = items.filter(i => {
    if (filter === 'low_stock') return i.current_stock <= i.reorder_level && i.current_stock > 0;
    if (filter === 'out_of_stock') return i.current_stock === 0;
    return true;
  });

  const selectedItem = items.find(i => i.id === movement.itemId);

  return (
    <div>
      <div className="mobile-grid-2 mobile-gap-4" style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(4, 1fr)', gap: 16, marginBottom: 24 }}>
        <Card>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total SKUs</div>
          <div className="mobile-stat-value" style={{ fontSize: 24, fontWeight: 700, fontFamily: 'Space Grotesk', color: 'var(--text-primary)' }}>{items.length}</div>
        </Card>
        <Card>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Inventory Value</div>
          <div className="mobile-stat-value" style={{ fontSize: 18, fontWeight: 700, fontFamily: 'Space Grotesk', color: 'var(--accent-light)' }}>{formatCurrency(totalValue)}</div>
        </Card>
        <Card onClick={() => setFilter('low_stock')} hoverable>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Low Stock</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div className="mobile-stat-value" style={{ fontSize: 24, fontWeight: 700, fontFamily: 'Space Grotesk', color: lowStock.length > 0 ? 'var(--warning)' : 'var(--text-primary)' }}>{lowStock.length}</div>
            {lowStock.length > 0 && <AlertTriangle size={14} color="var(--warning)" />}
          </div>
        </Card>
        <Card onClick={() => setFilter('out_of_stock')} hoverable>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Out of Stock</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div className="mobile-stat-value" style={{ fontSize: 24, fontWeight: 700, fontFamily: 'Space Grotesk', color: outOfStock.length > 0 ? 'var(--error)' : 'var(--text-primary)' }}>{outOfStock.length}</div>
            {outOfStock.length > 0 && <TrendingDown size={14} color="var(--error)" />}
          </div>
        </Card>
      </div>

      <div className="mobile-col mobile-gap-4" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div className="mobile-overflow-x" style={{ display: 'flex', gap: 6, maxWidth: '100%' }}>
          {(['all', 'low_stock', 'out_of_stock'] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              style={{
                padding: '6px 12px', borderRadius: 'var(--radius-md)', fontSize: 12, fontWeight: 500,
                background: filter === f ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                color: filter === f ? 'white' : 'var(--text-secondary)',
                border: `1px solid ${filter === f ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                transition: 'all 0.15s',
              }}>{f.replace('_', ' ')}</button>
          ))}
        </div>
        <div className="mobile-hide">
          <Button variant="primary" icon={<Plus size={14} />} onClick={openNew}>Add Item</Button>
        </div>
        <div className="mobile-only" style={{ display: 'none' }}>
          <Button variant="primary" icon={<Plus size={14} />} onClick={openNew} style={{ width: '100%' }}>Add Item</Button>
        </div>
      </div>

      {lowStock.length > 0 && filter === 'all' && (
        <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'var(--warning-dim)', border: '1px solid rgba(245,158,11,0.2)', marginBottom: 16, display: 'flex', gap: 8, alignItems: 'center' }}>
          <AlertTriangle size={14} color="var(--warning)" />
          <span style={{ fontSize: 13, color: 'var(--warning)', fontWeight: 500 }}>Low stock alert:</span>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{lowStock.map(i => i.name).join(', ')}</span>
        </div>
      )}

      {filtered.length === 0 ? (
        <Card>
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <Package size={32} color="var(--text-disabled)" style={{ margin: '0 auto 12px' }} />
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>No items found</p>
            <p style={{ color: 'var(--text-disabled)', fontSize: 12, marginTop: 4, marginBottom: 16 }}>Add your first inventory item to start tracking stock</p>
            <Button variant="primary" icon={<Plus size={14} />} onClick={openNew}>Add Item</Button>
          </div>
        </Card>
      ) : (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <div className="mobile-table-container">
            <table className="transaction-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--bg-elevated)' }}>
                  {[
                    { label: 'Item' },
                    { label: 'SKU', hideMobile: true },
                    { label: 'Category', hideMobile: true },
                    { label: 'Cost Price', width: '25%' },
                    { label: 'Sell Price', hideMobile: true },
                    { label: 'Stock' },
                    { label: 'Reorder Level', hideMobile: true },
                    { label: 'Stock Value', hideMobile: true },
                    { label: '', width: '90px' }
                  ].map(h => (
                    <th key={h.label} className={h.hideMobile ? 'mobile-hide' : 'mobile-tight-td'} style={{ padding: '10px 14px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', width: h.width || 'auto' }}>{h.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((item, i) => {
                  const isLow = item.current_stock <= item.reorder_level && item.current_stock > 0;
                  const isOut = item.current_stock === 0;
                  return (
                    <tr key={item.id} style={{ borderTop: i > 0 ? '1px solid var(--bg-border)' : 'none' }}
                      onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)'}
                      onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = 'transparent'}
                    >
                      <td className="mobile-tight-td" style={{ padding: '12px 14px', cursor: 'pointer' }} onClick={() => setHistoryItem(item)} title="Click to view stock movement chart & history">
                        <div className="mobile-desc-text" style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent-light)', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</div>
                        <div className="mobile-desc-text" style={{ fontSize: 11, color: 'var(--text-muted)', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.unit}</div>
                      </td>
                      <td className="mobile-hide" style={{ padding: '12px 14px', fontSize: 12, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{item.sku || '—'}</td>
                      <td className="mobile-hide" style={{ padding: '12px 14px' }}><Badge variant="default">{item.category || '—'}</Badge></td>
                      <td className="mobile-tight-td" style={{ padding: '12px 14px', fontSize: 13, fontFamily: 'Space Grotesk', color: 'var(--text-secondary)' }}>{formatCurrency(item.cost_price)}</td>
                      <td className="mobile-hide" style={{ padding: '12px 14px', fontSize: 13, fontFamily: 'Space Grotesk', color: 'var(--success)' }}>{formatCurrency(item.selling_price)}</td>
                      <td className="mobile-tight-td" style={{ padding: '12px 14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 14, fontWeight: 700, fontFamily: 'Space Grotesk', color: isOut ? 'var(--error)' : isLow ? 'var(--warning)' : 'var(--text-primary)' }}>
                            {item.current_stock}
                          </span>
                          {isOut && <Badge variant="error">Out</Badge>}
                          {isLow && !isOut && <Badge variant="warning">Low</Badge>}
                        </div>
                      </td>
                      <td className="mobile-hide" style={{ padding: '12px 14px', fontSize: 13, color: 'var(--text-muted)' }}>{item.reorder_level}</td>
                      <td className="mobile-hide" style={{ padding: '12px 14px', fontSize: 13, fontFamily: 'Space Grotesk', fontWeight: 600, color: 'var(--accent-light)' }}>{formatCurrency(item.current_stock * item.cost_price)}</td>
                      <td className="mobile-tight-td" style={{ padding: '12px 14px', paddingRight: 8 }}>
                        <div style={{ display: 'flex', gap: 2 }}>
                          <button onClick={() => setHistoryItem(item)} title="View Stock Movement Chart & History"
                            style={{ padding: 5, borderRadius: 'var(--radius-sm)', color: 'var(--text-muted)', transition: 'all 0.15s' }}
                            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--accent-dim)'; (e.currentTarget as HTMLElement).style.color = 'var(--accent-light)'; }}
                            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
                          ><BarChart3 size={13} /></button>
                          <button onClick={() => openMove(item.id)} title="Add or Remove Stock (Stock Movement)"
                            style={{ padding: 5, borderRadius: 'var(--radius-sm)', color: 'var(--text-muted)', transition: 'all 0.15s' }}
                            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--accent-dim)'; (e.currentTarget as HTMLElement).style.color = 'var(--accent-light)'; }}
                            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
                          ><ArrowUpDown size={13} /></button>
                          <button onClick={() => openEdit(item)}
                            style={{ padding: 5, borderRadius: 'var(--radius-sm)', color: 'var(--text-muted)', transition: 'all 0.15s' }}
                            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--bg-border)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)'; }}
                            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
                          ><Pencil size={12} /></button>
                          <button onClick={() => handleDelete(item.id)}
                            style={{ padding: 5, borderRadius: 'var(--radius-sm)', color: 'var(--text-muted)', transition: 'all 0.15s' }}
                            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--error-dim)'; (e.currentTarget as HTMLElement).style.color = 'var(--error)'; }}
                            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
                          ><Trash2 size={12} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={showItemModal} onClose={() => setShowItemModal(false)} title={editing ? 'Edit Item' : 'Add Inventory Item'} size="lg">
        <form onSubmit={handleItemSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 10 }}>
            <Input label="Item Name" placeholder="Product name" value={form.name} onChange={f('name')} required />
            <Input label="SKU / Code" placeholder="SKU-001" value={form.sku} onChange={f('sku')} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 1fr', gap: 10 }}>
            <Input label="Category" placeholder="Electronics, Food..." value={form.category} onChange={f('category')} />
            <Input label="Unit" placeholder="e.g. bags, cartons, kg, litres, pcs" value={form.unit} onChange={f('unit')} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Supplier</label>
              <select value={form.supplier_id} onChange={f('supplier_id')}
                style={{ padding: '9px 12px', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)', color: 'var(--text-primary)', outline: 'none' }}>
                <option value="">No supplier</option>
                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 10 }}>
            <Input label="Cost Price (₦)" type="number" min="0" step="0.01" placeholder="0.00" value={form.cost_price} onChange={f('cost_price')} required />
            <Input label="Selling Price (₦)" type="number" min="0" step="0.01" placeholder="0.00" value={form.selling_price} onChange={f('selling_price')} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 10 }}>
            <Input label="Current Stock" type="number" min="0" step="0.001" placeholder="0" value={form.current_stock} onChange={f('current_stock')} required />
            <Input label="Reorder Level (Low Stock Alert)" type="number" min="0" step="0.001" placeholder="0" value={form.reorder_level} onChange={f('reorder_level')} />
          </div>

          {/* #8 — Optional Purchase Payment & Supplier Balance for Initial Stock */}
          {!editing && Number(form.current_stock) > 0 && Number(form.cost_price) > 0 && (
            <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                <input
                  type="checkbox"
                  checked={itemRecordPurchase}
                  onChange={e => setItemRecordPurchase(e.target.checked)}
                  style={{ width: 15, height: 15, accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
                />
                <span>Record stock payment / unpaid supplier balance ({formatCurrency(Number(form.current_stock) * Number(form.cost_price))})</span>
              </label>

              {itemRecordPurchase && (() => {
                const totalInitCost = Number(form.current_stock) * Number(form.cost_price);
                const paidPreview =
                  purchasePayStatus === 'paid_in_full'
                    ? totalInitCost
                    : purchasePayStatus === 'unpaid'
                      ? 0
                      : Math.min(Math.max(0, Number(purchaseAmountPaid) || 0), totalInitCost);
                const unpaidPreview = Math.max(0, totalInitCost - paidPreview);
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {([
                        { id: 'paid_in_full', label: 'Paid in Full' },
                        { id: 'part_payment', label: 'Part Payment' },
                        { id: 'unpaid', label: 'On Credit (Unpaid)' },
                      ] as const).map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPurchasePayStatus(opt.id)}
                          style={{
                            flex: 1, padding: '7px 8px', borderRadius: 'var(--radius-sm)', fontSize: 11.5, fontWeight: 600, cursor: 'pointer',
                            border: '1px solid',
                            background: purchasePayStatus === opt.id ? 'var(--accent-dim)' : 'var(--bg-card)',
                            color: purchasePayStatus === opt.id ? 'var(--accent-light)' : 'var(--text-muted)',
                            borderColor: purchasePayStatus === opt.id ? 'var(--accent-primary)' : 'var(--bg-border)',
                          }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {purchasePayStatus === 'part_payment' && (
                      <Input
                        label="Amount Paid Now (₦)"
                        type="number"
                        min="0"
                        max={totalInitCost}
                        step="0.01"
                        placeholder={String(Math.round(totalInitCost / 2))}
                        value={purchaseAmountPaid}
                        onChange={e => setPurchaseAmountPaid(e.target.value)}
                        required
                      />
                    )}

                    {unpaidPreview > 0 && (
                      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 10 }}>
                        {!form.supplier_id && (
                          <Input
                            label="Supplier Name"
                            placeholder="e.g. Supplier / Vendor"
                            value={purchaseVendor}
                            onChange={e => setPurchaseVendor(e.target.value)}
                          />
                        )}
                        <Input
                          label="Balance Due Date"
                          type="date"
                          value={purchaseDueDate}
                          onChange={e => setPurchaseDueDate(e.target.value)}
                          required
                        />
                        <div style={{ gridColumn: '1 / -1', padding: '8px 10px', borderRadius: 'var(--radius-sm)', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', fontSize: 12, color: 'var(--text-secondary)' }}>
                          Remaining balance of <strong style={{ color: '#f59e0b' }}>{formatCurrency(unpaidPreview)}</strong> will be logged automatically under <strong>Bills &amp; Expenses → Vendor Bills</strong>.
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', paddingTop: 4 }}>
            <Button variant="secondary" type="button" onClick={() => setShowItemModal(false)}>Cancel</Button>
            <Button variant="primary" loading={saving} type="submit">{editing ? 'Save Changes' : 'Add Item'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={showMoveModal} onClose={() => setShowMoveModal(false)} title="Record Stock Movement" size="sm">
        <form onSubmit={handleMoveSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {selectedItem && (
            <div style={{ padding: '10px 14px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--bg-border)' }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{selectedItem.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>Current stock: <strong>{selectedItem.current_stock} {selectedItem.unit}</strong></div>
            </div>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            {(['purchase', 'sale', 'adjustment'] as const).map(t => (
              <button key={t} type="button" onClick={() => setMovement(p => ({ ...p, type: t }))}
                style={{
                  flex: 1, padding: '8px', borderRadius: 'var(--radius-md)', fontSize: 12, fontWeight: 500,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                  background: movement.type === t ? (t === 'purchase' ? 'var(--success-dim)' : t === 'sale' ? 'var(--error-dim)' : 'var(--info-dim)') : 'var(--bg-elevated)',
                  color: movement.type === t ? (t === 'purchase' ? 'var(--success)' : t === 'sale' ? 'var(--error)' : 'var(--info)') : 'var(--text-muted)',
                  border: `1px solid ${movement.type === t ? (t === 'purchase' ? 'rgba(34,197,94,0.3)' : t === 'sale' ? 'rgba(239,68,68,0.3)' : 'rgba(59,130,246,0.3)') : 'var(--bg-border)'}`,
                  transition: 'all 0.15s',
                }}>
                {t === 'purchase' ? <ArrowUpCircle size={12} /> : t === 'sale' ? <ArrowDownCircle size={12} /> : null}
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
          {movement.type === 'adjustment' && (
            <div style={{ display: 'flex', gap: 8, marginTop: -4 }}>
              {(['add', 'remove'] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setAdjustmentType(mode);
                    setAdjustmentReason(mode === 'add' ? 'purchase_restock' : 'unrecorded_sale');
                  }}
                  style={{
                    flex: 1, padding: '8px', borderRadius: 'var(--radius-md)', fontSize: 12, fontWeight: 500,
                    background: adjustmentType === mode ? 'var(--bg-border)' : 'var(--bg-elevated)',
                    color: adjustmentType === mode ? 'var(--text-primary)' : 'var(--text-muted)',
                    border: '1px solid var(--bg-border)',
                    cursor: 'pointer',
                  }}
                >
                  {mode === 'add' ? '➕ Stock In (Add)' : '➖ Stock Out (Remove)'}
                </button>
              ))}
            </div>
          )}
          {movement.type === 'adjustment' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}>Reason for Adjustment</label>
              <select
                value={adjustmentReason}
                onChange={e => setAdjustmentReason(e.target.value as any)}
                style={{ padding: '8px 12px', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)', color: 'var(--text-primary)', fontSize: 13, outline: 'none' }}
              >
                {adjustmentType === 'add' ? (
                  <>
                    <option value="purchase_restock">Purchase / Restock (Posts Expense)</option>
                    <option value="counting_error">Found Stock / Count Correction (Stock Only)</option>
                    <option value="other">Other Addition (Stock Only)</option>
                  </>
                ) : (
                  <>
                    <option value="unrecorded_sale">Sold but Not Recorded (Posts Sale & COGS)</option>
                    <option value="damaged">Damaged (Posts Write-Off)</option>
                    <option value="expired">Expired (Posts Write-Off)</option>
                    <option value="stolen">Stolen (Posts Loss / Shrinkage)</option>
                    <option value="missing">Missing / Unexplained (Posts Loss)</option>
                    <option value="internal_use">Internal Use (Posts Supplies Expense)</option>
                    <option value="counting_error">Counting / Entry Error (Stock Only)</option>
                    <option value="other">Other Write-Off</option>
                  </>
                )}
              </select>
            </div>
          )}
          {movement.type === 'adjustment' && adjustmentType === 'add' && selectedItem && (
            <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: adjustmentReason === 'purchase_restock' ? 'var(--success-dim)' : 'var(--info-dim)', border: `1px solid ${adjustmentReason === 'purchase_restock' ? 'rgba(34,197,94,0.25)' : 'rgba(59,130,246,0.25)'}`, fontSize: 12, color: 'var(--text-primary)' }}>
              {adjustmentReason === 'purchase_restock' ? (
                <>Automatically posts an <strong>Inventory Purchase</strong> expense of <strong>{formatCurrency(Number(movement.quantity || 0) * (Number(movement.unit_cost) || selectedItem.cost_price))}</strong> to Transactions.</>
              ) : (
                <>Stock quantity will be increased without creating an expense transaction.</>
              )}
            </div>
          )}
          {movement.type === 'adjustment' && adjustmentType === 'remove' && selectedItem && (
            <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: adjustmentReason === 'counting_error' ? 'var(--info-dim)' : 'var(--error-dim)', border: `1px solid ${adjustmentReason === 'counting_error' ? 'rgba(59,130,246,0.25)' : 'rgba(239,68,68,0.25)'}`, fontSize: 12, color: 'var(--text-primary)' }}>
              {adjustmentReason === 'counting_error' ? (
                <>Quantity will be corrected without creating a P&amp;L income or expense entry.</>
              ) : adjustmentReason === 'unrecorded_sale' ? (
                <>Automatically posts <strong>Sales Revenue ({formatCurrency(Number(movement.quantity || 0) * selectedItem.selling_price)})</strong> and <strong>COGS ({formatCurrency(Number(movement.quantity || 0) * selectedItem.cost_price)})</strong> to Transactions.</>
              ) : adjustmentReason === 'internal_use' ? (
                <>Automatically posts an <strong>Internal Use / Supplies Expense</strong> of <strong>{formatCurrency(Number(movement.quantity || 0) * selectedItem.cost_price)}</strong> (at cost).</>
              ) : (
                <>Automatically posts an <strong>Inventory Write-Off / Loss</strong> expense of <strong>{formatCurrency(Number(movement.quantity || 0) * selectedItem.cost_price)}</strong> (at cost) to Transactions &amp; P&amp;L.</>
              )}
            </div>
          )}
          {(movement.type === 'sale' || (movement.type === 'adjustment' && adjustmentType === 'remove')) && (
            <div style={{ padding: '8px 10px', borderRadius: 'var(--radius-md)', background: 'var(--warning-dim)', fontSize: 11, color: 'var(--warning)', border: '1px solid rgba(245,158,11,0.2)' }}>
              ℹ️ This will subtract the quantity from stock. Enter a positive number (e.g. 3).
            </div>
          )}
          <Input label="Quantity" type="number" min="0.001" step="0.001" placeholder="0" value={movement.quantity} onChange={e => setMovement(p => ({ ...p, quantity: e.target.value }))} required />
          {movement.type === 'purchase' && (
            <>
              <Input label="Unit Cost (₦)" type="number" min="0" step="0.01" placeholder="0.00" value={movement.unit_cost} onChange={e => setMovement(p => ({ ...p, unit_cost: e.target.value }))} />

              {Number(movement.quantity) > 0 && Number(movement.unit_cost) > 0 && (() => {
                const totalMoveCost = Number(movement.quantity) * Number(movement.unit_cost);
                const prevStock = Math.max(0, Number(selectedItem?.current_stock) || 0);
                const prevCost = Math.max(0, Number(selectedItem?.cost_price) || 0);
                const newQty = Number(movement.quantity) || 0;
                const newUnitCost = Number(movement.unit_cost) || 0;
                const weightedAvgPreview =
                  prevStock > 0 && prevCost > 0
                    ? Math.round(((prevStock * prevCost + newQty * newUnitCost) / (prevStock + newQty)) * 100) / 100
                    : newUnitCost;
                const costChanged = selectedItem && prevStock > 0 && prevCost > 0 && Math.abs(newUnitCost - prevCost) > 0.001;
                const paidPreview =
                  purchasePayStatus === 'paid_in_full'
                    ? totalMoveCost
                    : purchasePayStatus === 'unpaid'
                      ? 0
                      : Math.min(Math.max(0, Number(purchaseAmountPaid) || 0), totalMoveCost);
                const unpaidPreview = Math.max(0, totalMoveCost - paidPreview);

                return (
                  <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-md)', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                      <span style={{ color: 'var(--text-muted)' }}>Total Purchase Value</span>
                      <strong style={{ color: 'var(--text-primary)' }}>{formatCurrency(totalMoveCost)}</strong>
                    </div>

                    {costChanged && selectedItem && (
                      <div style={{ padding: '7px 10px', borderRadius: 'var(--radius-sm)', background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.22)', fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                        Existing stock ({prevStock} {selectedItem.unit || 'units'} @ {formatCurrency(prevCost)}) + {newQty} {selectedItem.unit || 'units'} @ {formatCurrency(newUnitCost)} → New weighted avg cost: <strong style={{ color: 'var(--accent-light)' }}>{formatCurrency(weightedAvgPreview)}</strong>/{selectedItem.unit || 'unit'}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: 6 }}>
                      {([
                        { id: 'paid_in_full', label: 'Paid Full' },
                        { id: 'part_payment', label: 'Part Paid' },
                        { id: 'unpaid', label: 'On Credit' },
                      ] as const).map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPurchasePayStatus(opt.id)}
                          style={{
                            flex: 1, padding: '7px 6px', borderRadius: 'var(--radius-sm)', fontSize: 11.5, fontWeight: 600, cursor: 'pointer',
                            border: '1px solid',
                            background: purchasePayStatus === opt.id ? 'var(--accent-dim)' : 'var(--bg-card)',
                            color: purchasePayStatus === opt.id ? 'var(--accent-light)' : 'var(--text-muted)',
                            borderColor: purchasePayStatus === opt.id ? 'var(--accent-primary)' : 'var(--bg-border)',
                          }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {purchasePayStatus === 'part_payment' && (
                      <Input
                        label="Amount Paid Now (₦)"
                        type="number"
                        min="0"
                        max={totalMoveCost}
                        step="0.01"
                        placeholder={String(Math.round(totalMoveCost / 2))}
                        value={purchaseAmountPaid}
                        onChange={e => setPurchaseAmountPaid(e.target.value)}
                        required
                      />
                    )}

                    {unpaidPreview > 0 && (
                      <>
                        <Input
                          label="Supplier / Vendor Name"
                          placeholder="Supplier name"
                          value={purchaseVendor}
                          onChange={e => setPurchaseVendor(e.target.value)}
                        />
                        <Input
                          label="Balance Due Date"
                          type="date"
                          value={purchaseDueDate}
                          onChange={e => setPurchaseDueDate(e.target.value)}
                          required
                        />
                        <div style={{ padding: '7px 10px', borderRadius: 'var(--radius-sm)', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', fontSize: 11.5, color: 'var(--text-secondary)' }}>
                          Unpaid balance of <strong style={{ color: '#f59e0b' }}>{formatCurrency(unpaidPreview)}</strong> will be added as a Vendor Bill automatically.
                        </div>
                      </>
                    )}
                  </div>
                );
              })()}
            </>
          )}
          <Input label="Date" type="date" value={movement.date} onChange={e => setMovement(p => ({ ...p, date: e.target.value }))} required />
          <Input label="Notes (optional)" placeholder="Reference, reason..." value={movement.notes} onChange={e => setMovement(p => ({ ...p, notes: e.target.value }))} />
          {movement.type === 'sale' && selectedItem && (
            <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'var(--warning-dim)', border: '1px solid rgba(245,158,11,0.2)', fontSize: 12, color: 'var(--text-secondary)' }}>
              A COGS expense transaction ({formatCurrency(Number(movement.quantity || 0) * selectedItem.cost_price)}) will be automatically created.
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <Button variant="secondary" type="button" onClick={() => setShowMoveModal(false)}>Cancel</Button>
            <Button variant="primary" loading={saving} type="submit">Record Movement</Button>
          </div>
        </form>
      </Modal>
      <ProductStockHistoryModal
        item={historyItem}
        onClose={() => setHistoryItem(null)}
      />
    </div>
  );
}
