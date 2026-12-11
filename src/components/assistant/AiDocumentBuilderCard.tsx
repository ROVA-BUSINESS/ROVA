import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Receipt as ReceiptIcon, Plus, Trash2, CheckCircle2, ExternalLink, Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useAssistant } from '../../contexts/AssistantContext';
import { createInvoice } from '../../lib/invoiceService';
import { createReceipt } from '../../lib/receiptService';
import type { AiDocumentBuilderSpec } from '../../lib/deepseekClient';

interface LineItemDraft {
  description: string;
  quantity: string;
  unit_price: string;
  inventory_item_id: string;
}

interface Props {
  spec: AiDocumentBuilderSpec;
  compact?: boolean;
}

const PAYMENT_METHODS = ['Bank Transfer', 'Cash', 'POS', 'Paystack', 'Cheque'];

export default function AiDocumentBuilderCard({ spec, compact = false }: Props) {
  const { user, profile, isStaff, staffData } = useAuth();
  const { inventoryItems, loadData } = useAssistant();
  const navigate = useNavigate();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;

  const prefill = spec.prefill || {};
  const todayStr = new Date().toISOString().split('T')[0];
  const defaultDue = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const [docType, setDocType] = useState<'invoice' | 'receipt'>(spec.type);
  const [customerName, setCustomerName] = useState<string>(prefill.customer_name || '');
  const [customerEmail, setCustomerEmail] = useState<string>(prefill.customer_email || '');
  const [customerPhone, setCustomerPhone] = useState<string>(prefill.customer_phone || '');
  const [dueDate, setDueDate] = useState<string>(prefill.due_date || defaultDue);
  const [receiptDate, setReceiptDate] = useState<string>(prefill.receipt_date || todayStr);
  const [paymentMethod, setPaymentMethod] = useState<string>(prefill.payment_method || 'Bank Transfer');
  const [paymentStatus, setPaymentStatus] = useState<'unpaid' | 'paid_in_full' | 'part_payment'>('unpaid');
  const [amountPaid, setAmountPaid] = useState<string>('');
  const [taxRate, setTaxRate] = useState<string>(prefill.tax_rate ? String(prefill.tax_rate) : '0');
  const [discountRate, setDiscountRate] = useState<string>(prefill.discount_rate ? String(prefill.discount_rate) : '0');
  const [notes, setNotes] = useState<string>(prefill.notes || '');

  const initialItems: LineItemDraft[] =
    Array.isArray(prefill.items) && prefill.items.length > 0
      ? prefill.items.map((it) => ({
          description: it.description || '',
          quantity: String(it.quantity ?? 1),
          unit_price: it.unit_price ? String(it.unit_price) : '',
          inventory_item_id: '',
        }))
      : [{ description: '', quantity: '1', unit_price: '', inventory_item_id: '' }];

  const [items, setItems] = useState<LineItemDraft[]>(initialItems);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdResult, setCreatedResult] = useState<{
    type: 'invoice' | 'receipt';
    id: string;
    number: string;
    customer: string;
    total: number;
  } | null>(null);

  const subtotal = items.reduce(
    (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unit_price) || 0),
    0
  );
  const discAmt = docType === 'invoice' ? subtotal * ((Number(discountRate) || 0) / 100) : 0;
  const taxAmt = docType === 'invoice' ? (subtotal - discAmt) * ((Number(taxRate) || 0) / 100) : 0;
  const total = Math.max(0, subtotal - discAmt + taxAmt);

  function updateItem(idx: number, patch: Partial<LineItemDraft>) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  function addItemRow() {
    setItems((prev) => [...prev, { description: '', quantity: '1', unit_price: '', inventory_item_id: '' }]);
  }

  function removeItemRow(idx: number) {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  }

  function handlePickInventory(idx: number, invId: string) {
    const found = inventoryItems.find((x: any) => x.id === invId);
    if (!found) {
      updateItem(idx, { inventory_item_id: '' });
      return;
    }
    updateItem(idx, {
      inventory_item_id: found.id,
      description: found.name,
      unit_price: String(found.selling_price || found.cost_price || ''),
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!effectiveUserId) {
      setError('You must be signed in to create this document.');
      return;
    }
    if (!customerName.trim()) {
      setError('Please enter the customer name.');
      return;
    }
    const validItems = items.filter((it) => it.description.trim() && Number(it.unit_price) > 0);
    if (validItems.length === 0) {
      setError('Add at least one item with a description and unit price.');
      return;
    }

    setSubmitting(true);
    try {
      if (docType === 'invoice') {
        const inv = await createInvoice({
          userId: effectiveUserId,
          client_name: customerName.trim(),
          client_email: customerEmail.trim() || undefined,
          due_date: dueDate || defaultDue,
          tax_rate: Number(taxRate) || 0,
          discount_rate: Number(discountRate) || 0,
          notes: notes.trim() || 'Created via ROVA AI Assistant',
          payment_status: paymentStatus,
          amount_paid: paymentStatus === 'part_payment' ? Number(amountPaid) || 0 : undefined,
          items: validItems.map((it) => ({
            description: it.description.trim(),
            quantity: Math.max(1, Number(it.quantity) || 1),
            unit_price: Number(it.unit_price) || 0,
            inventory_item_id: it.inventory_item_id || null,
          })),
        });
        setCreatedResult({
          type: 'invoice',
          id: inv.id,
          number: inv.invoice_number,
          customer: inv.client_name,
          total: inv.total,
        });
      } else {
        const actorText = isStaff
          ? 'Staff'
          : profile?.full_name
          ? `Admin (${profile.full_name})`
          : 'Admin';
        const rec = await createReceipt({
          userId: effectiveUserId,
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim() || undefined,
          customer_email: customerEmail.trim() || undefined,
          payment_method: paymentMethod,
          description: notes.trim() || validItems.map((i) => i.description.trim()).join(', '),
          receipt_date: receiptDate || todayStr,
          created_by: actorText,
          items: validItems.map((it) => ({
            product_id: it.inventory_item_id || null,
            description: it.description.trim(),
            quantity: Math.max(1, Number(it.quantity) || 1),
            unit_price: Number(it.unit_price) || 0,
            discount: 0,
          })),
        });
        setCreatedResult({
          type: 'receipt',
          id: rec.id,
          number: rec.receipt_number,
          customer: rec.customer_name,
          total: Number(rec.total ?? rec.amount) || total,
        });
      }
      loadData();
    } catch (err: any) {
      setError(err?.message || `Failed to create ${docType}. Please try again.`);
    } finally {
      setSubmitting(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: compact ? '6px 8px' : '8px 10px',
    borderRadius: 8,
    background: 'var(--bg-base)',
    border: '1px solid var(--bg-border)',
    color: 'var(--text-primary)',
    fontSize: compact ? 12 : 12.5,
    outline: 'none',
    boxSizing: 'border-box',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--text-muted)',
    marginBottom: 4,
  };

  if (createdResult) {
    const isInv = createdResult.type === 'invoice';
    return (
      <div
        style={{
          marginTop: 8,
          padding: compact ? 12 : 14,
          borderRadius: 12,
          background: 'rgba(16, 185, 129, 0.08)',
          border: '1px solid rgba(16, 185, 129, 0.35)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CheckCircle2 size={17} color="#10b981" />
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
            {isInv ? 'Invoice' : 'Receipt'} {createdResult.number} Created
          </span>
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          Customer: <strong>{createdResult.customer}</strong> · Total:{' '}
          <strong style={{ color: '#10b981' }}>
            ₦{createdResult.total.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </strong>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
          <button
            type="button"
            onClick={() =>
              navigate(isInv ? '/app/invoices' : '/app/receipts', {
                state: isInv ? { viewInvoiceId: createdResult.id } : { viewReceiptId: createdResult.id },
              })
            }
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '6px 12px',
              borderRadius: 8,
              background: 'var(--accent-primary)',
              color: '#ffffff',
              border: 'none',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <ExternalLink size={12} />
            {isInv ? 'View & Share Invoice' : 'View & Download Receipt'}
          </button>
          <button
            type="button"
            onClick={() => setCreatedResult(null)}
            style={{
              padding: '6px 11px',
              borderRadius: 8,
              background: 'transparent',
              color: 'var(--text-secondary)',
              border: '1px solid var(--bg-border)',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Create Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        marginTop: 8,
        padding: compact ? 12 : 16,
        borderRadius: 14,
        background: 'var(--bg-card)',
        border: '1px solid var(--accent-border)',
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? 10 : 12,
        width: '100%',
        maxWidth: compact ? '100%' : 520,
        boxSizing: 'border-box',
      }}
    >
      {/* Header + Invoice/Receipt Toggle */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          {docType === 'invoice' ? (
            <FileText size={16} color="var(--accent-light)" />
          ) : (
            <ReceiptIcon size={16} color="#10b981" />
          )}
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
            {docType === 'invoice' ? 'Create Invoice' : 'Create Receipt'}
          </span>
        </div>

        <div
          style={{
            display: 'inline-flex',
            background: 'var(--bg-base)',
            border: '1px solid var(--bg-border)',
            borderRadius: 8,
            padding: 2,
          }}
        >
          {(['invoice', 'receipt'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setDocType(t)}
              style={{
                padding: '3px 9px',
                borderRadius: 6,
                border: 'none',
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
                background: docType === t ? 'var(--accent-primary)' : 'transparent',
                color: docType === t ? '#ffffff' : 'var(--text-muted)',
              }}
            >
              {t === 'invoice' ? 'Invoice' : 'Receipt'}
            </button>
          ))}
        </div>
      </div>

      {/* Customer Details */}
      <div style={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : '1fr 1fr', gap: 8 }}>
        <div>
          <label style={labelStyle}>Customer Name *</label>
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="e.g. Ada Okafor"
            required
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>Customer Email (optional)</label>
          <input
            type="email"
            value={customerEmail}
            onChange={(e) => setCustomerEmail(e.target.value)}
            placeholder="customer@email.com"
            style={inputStyle}
          />
        </div>
      </div>

      {/* Date & Payment fields */}
      {docType === 'invoice' ? (
        <div style={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : '1fr 1fr', gap: 8 }}>
          <div>
            <label style={labelStyle}>Due Date</label>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Payment Status</label>
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value as any)}
              style={inputStyle}
            >
              <option value="unpaid">Unpaid</option>
              <option value="paid_in_full">Paid in Full</option>
              <option value="part_payment">Part Payment</option>
            </select>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : '1fr 1fr 1fr', gap: 8 }}>
          <div>
            <label style={labelStyle}>Receipt Date</label>
            <input type="date" value={receiptDate} onChange={(e) => setReceiptDate(e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Payment Method</label>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} style={inputStyle}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label style={labelStyle}>Phone (optional)</label>
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="080..."
              style={inputStyle}
            />
          </div>
        </div>
      )}

      {docType === 'invoice' && paymentStatus === 'part_payment' && (
        <div>
          <label style={labelStyle}>Amount Paid Now (₦)</label>
          <input
            type="number"
            min="0"
            value={amountPaid}
            onChange={(e) => setAmountPaid(e.target.value)}
            placeholder="0"
            style={inputStyle}
          />
        </div>
      )}

      {/* Line Items */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <label style={{ ...labelStyle, marginBottom: 0 }}>Items / Services *</label>
          <button
            type="button"
            onClick={addItemRow}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              background: 'none',
              border: 'none',
              color: 'var(--accent-light)',
              fontSize: 11.5,
              fontWeight: 700,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <Plus size={12} /> Add Item
          </button>
        </div>

        {items.map((item, idx) => (
          <div
            key={idx}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
              padding: 8,
              borderRadius: 10,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--bg-border)',
            }}
          >
            {inventoryItems.length > 0 && (
              <select
                value={item.inventory_item_id}
                onChange={(e) => handlePickInventory(idx, e.target.value)}
                style={{ ...inputStyle, fontSize: 11.5, padding: '5px 8px' }}
              >
                <option value="">Custom item (or pick from Inventory)...</option>
                {inventoryItems.map((inv: any) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.name} — ₦{Number(inv.selling_price || 0).toLocaleString()} ({inv.current_stock ?? 0} in stock)
                  </option>
                ))}
              </select>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 56px 96px auto', gap: 6, alignItems: 'center' }}>
              <input
                type="text"
                value={item.description}
                onChange={(e) => updateItem(idx, { description: e.target.value })}
                placeholder="Item description"
                required
                style={inputStyle}
              />
              <input
                type="number"
                min="1"
                value={item.quantity}
                onChange={(e) => updateItem(idx, { quantity: e.target.value })}
                placeholder="Qty"
                style={inputStyle}
              />
              <input
                type="number"
                min="0"
                step="any"
                value={item.unit_price}
                onChange={(e) => updateItem(idx, { unit_price: e.target.value })}
                placeholder="Price (₦)"
                required
                style={inputStyle}
              />
              {items.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeItemRow(idx)}
                  aria-label="Remove item"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--error)',
                    cursor: 'pointer',
                    padding: 4,
                    display: 'flex',
                  }}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Invoice Tax & Discount */}
      {docType === 'invoice' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div>
            <label style={labelStyle}>VAT / Tax (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={taxRate}
              onChange={(e) => setTaxRate(e.target.value)}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Discount (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={discountRate}
              onChange={(e) => setDiscountRate(e.target.value)}
              style={inputStyle}
            />
          </div>
        </div>
      )}

      {/* Notes */}
      <div>
        <label style={labelStyle}>Notes (optional)</label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={docType === 'invoice' ? 'Payment terms or thank-you note' : 'Payment reference or note'}
          style={inputStyle}
        />
      </div>

      {error && (
        <div
          style={{
            padding: '7px 10px',
            borderRadius: 8,
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#f87171',
            fontSize: 12,
          }}
        >
          {error}
        </div>
      )}

      {/* Live Total + Submit */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          paddingTop: 6,
          borderTop: '1px solid var(--bg-border)',
        }}
      >
        <div>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>TOTAL</div>
          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)' }}>
            ₦{total.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <button
          type="submit"
          disabled={submitting}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '9px 16px',
            borderRadius: 10,
            background: 'var(--accent-primary)',
            color: '#ffffff',
            border: 'none',
            fontSize: 12.5,
            fontWeight: 700,
            cursor: submitting ? 'wait' : 'pointer',
            opacity: submitting ? 0.75 : 1,
          }}
        >
          {submitting && <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />}
          {submitting
            ? 'Creating...'
            : docType === 'invoice'
            ? 'Create Invoice'
            : 'Generate Receipt'}
        </button>
      </div>
    </form>
  );
}
