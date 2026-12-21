import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Plus, Receipt as ReceiptIcon, Search, Download, Send, Eye,
  X, Share2, AlertTriangle, ArrowLeftRight, Palette
} from 'lucide-react';
import { supabase, type Receipt, type InventoryItem, type Transaction } from '../lib/supabase';
import { queryClient } from '../lib/queryClient';
import { useAuth } from '../contexts/AuthContext';
import { formatCurrency, formatDate } from '../lib/format';
import { downloadCSV } from '../lib/export';
import ShareDocumentModal, { type ShareDocumentData } from '../components/ShareDocumentModal';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import { useMobile } from '../hooks/useMobile';
import {
  buildReceiptRecord,
  cancelReceipt,
  checkExistingReceiptForTransaction,
  computeNextReceiptNumber,
  createReceipt,
  downloadReceiptPDF,
  generateClientReceiptUuid,
  generateReceiptImageDataUrl,
  getReceipts,
  registerReceiptSync,
  waitForReceiptSync,
} from '../lib/receiptService';
import { generateReceiptPdfFile } from '../lib/pdfDocumentGenerator';
import {
  INVOICE_TEMPLATES,
  loadSavedReceiptTemplate,
  saveReceiptTemplate,
  type InvoiceTemplateId,
} from '../lib/invoiceTemplates';

type ReceiptStatus = Receipt['status'];

const statusVariant: Record<ReceiptStatus, 'default' | 'success' | 'warning' | 'error' | 'info' | 'purple'> = {
  draft: 'default',
  generated: 'purple',
  sent: 'info',
  viewed: 'success',
  cancelled: 'error',
};

const PAYMENT_METHODS = [
  'Bank Transfer',
  'Cash',
  'POS',
  'Card',
  'Mobile Money',
  'Other',
];

export default function ReceiptsPage() {
  const navigate = useNavigate();
  const isMobile = useMobile();
  const location = useLocation();
  const { user, profile, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;

  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [incomeTransactions, setIncomeTransactions] = useState<Transaction[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [search, setSearch] = useState('');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<ReceiptStatus | 'all'>('all');

  // Modals & Active State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [previewReceipt, setPreviewReceipt] = useState<Receipt | null>(null);
  const [shareData, setShareData] = useState<ShareDocumentData | null>(null);
  const [previewImageDataUrl, setPreviewImageDataUrl] = useState<string>('');
  const [receiptTemplate, setReceiptTemplate] = useState<InvoiceTemplateId>(() =>
    loadSavedReceiptTemplate(effectiveUserId)
  );

  async function handleSelectReceiptTemplate(id: InvoiceTemplateId) {
    setReceiptTemplate(id);
    saveReceiptTemplate(id, effectiveUserId);
    if (previewReceipt) {
      const dataUrl = await generateReceiptImageDataUrl(previewReceipt, profile, id);
      setPreviewImageDataUrl(dataUrl);
    }
  }

  // Duplicate Warning State
  const [existingReceiptWarning, setExistingReceiptWarning] = useState<Receipt | null>(null);

  // Create Form State
  const [selectedTxId, setSelectedTxId] = useState<string>('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [customPaymentMethod, setCustomPaymentMethod] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [description, setDescription] = useState('');
  const [receiptDate, setReceiptDate] = useState(new Date().toISOString().split('T')[0]);

  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);

  const [items, setItems] = useState<
    Array<{
      product_id: string;
      description: string;
      quantity: string;
      unit_price: string;
      discount: string;
    }>
  >([
    { product_id: '', description: '', quantity: '1', unit_price: '', discount: '0' },
  ]);

  useEffect(() => {
    if (effectiveUserId) {
      setReceiptTemplate(loadSavedReceiptTemplate(effectiveUserId));
      loadData(false);
    }
  }, [effectiveUserId]);

  // Handle location state navigation (e.g. from Transactions page "Generate Receipt")
  useEffect(() => {
    if (location.state?.openCreateModal && effectiveUserId) {
      const txId = location.state.transactionId || location.state.txId;
      resetForm();
      setShowCreateModal(true);

      if (txId) {
        setSelectedTxId(txId);
        handleSelectTransaction(txId);
      }
      window.history.replaceState({}, document.title);
    }
  }, [location.state, effectiveUserId]);

  async function loadData(forceRefresh = true) {
    if (!effectiveUserId) return;
    const cacheKey = ['receipts', effectiveUserId, 'bundle'] as const;
    const cached = queryClient.getQueryData<{
      receipts: Receipt[];
      incomeTransactions: Transaction[];
      inventoryItems: InventoryItem[];
    }>(cacheKey);

    if (cached && !forceRefresh) {
      setReceipts(cached.receipts);
      setIncomeTransactions(cached.incomeTransactions);
      setInventoryItems(cached.inventoryItems);
      setLoading(false);
    } else if (!cached) {
      setLoading(true);
    }

    if (forceRefresh) {
      await queryClient.invalidateQueries({ queryKey: cacheKey });
    }

    const bundle = await queryClient.fetchQuery({
      queryKey: cacheKey,
      staleTime: 60 * 1000,
      gcTime: 10 * 60 * 1000,
      queryFn: async () => {
        const [rcptData, txRes, invRes] = await Promise.all([
          getReceipts(effectiveUserId),
          supabase
            .from('transactions')
            .select('*')
            .eq('user_id', effectiveUserId)
            .eq('type', 'income')
            .order('date', { ascending: false })
            .limit(100),
          supabase
            .from('inventory_items')
            .select('*')
            .eq('user_id', effectiveUserId)
            .eq('status', 'active'),
        ]);
        return {
          receipts: rcptData,
          incomeTransactions: txRes.data || [],
          inventoryItems: invRes.data || [],
        };
      },
    });

    setReceipts(bundle.receipts);
    setIncomeTransactions(bundle.incomeTransactions);
    setInventoryItems(bundle.inventoryItems);
    setLoading(false);
  }

  async function handleSelectTransaction(txId: string) {
    if (!txId) {
      setExistingReceiptWarning(null);
      return;
    }

    const tx = incomeTransactions.find((t) => t.id === txId);
    if (!tx) return;

    // Check duplicate receipt
    const existing = await checkExistingReceiptForTransaction(effectiveUserId!, tx.id);
    if (existing) {
      setExistingReceiptWarning(existing);
    } else {
      setExistingReceiptWarning(null);
    }

    // Auto-populate from transaction
    setReceiptDate(tx.date || new Date().toISOString().split('T')[0]);
    setDescription(tx.description || 'Payment for sale');
    setPaymentReference(tx.reference || '');

    // Extract customer name if in notes/description or reference
    let detectedCustomer = '';
    if (tx.notes && tx.notes.toLowerCase().includes('customer:')) {
      const match = tx.notes.match(/customer:\s*([^\n|]+)/i);
      if (match) detectedCustomer = match[1].trim();
    }
    if (!detectedCustomer && tx.description) {
      const match = tx.description.match(/(?:from|for)\s+([a-zA-Z\s]+?)(?:\s+\d+|$)/i);
      if (match) detectedCustomer = match[1].trim();
    }

    if (detectedCustomer) setCustomerName(detectedCustomer);

    setItems([
      {
        product_id: '',
        description: tx.description || 'Completed payment',
        quantity: '1',
        unit_price: String(tx.amount || 0),
        discount: '0',
      },
    ]);
  }

  function calcTotals() {
    let subtotal = 0;
    let totalDiscount = 0;

    items.forEach((item) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unit_price) || 0;
      const disc = Number(item.discount) || 0;
      subtotal += qty * price;
      totalDiscount += disc;
    });

    const total = Math.max(0, subtotal - totalDiscount);
    return { subtotal, totalDiscount, total };
  }

  async function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    if (!effectiveUserId) return;

    if (!customerName.trim()) {
      alert('Please enter a customer name.');
      return;
    }

    const validItems = items.filter(
      (i) => i.description.trim() && Number(i.unit_price) > 0
    );

    if (validItems.length === 0) {
      alert('Please enter at least one valid item with a description and unit price.');
      return;
    }

    const finalMethod =
      paymentMethod === 'Other' && customPaymentMethod.trim()
        ? customPaymentMethod.trim()
        : paymentMethod;

    const actorText = isStaff
      ? 'Staff'
      : profile?.full_name
      ? `Admin (${profile.full_name})`
      : 'Admin';

    const optimisticId = generateClientReceiptUuid();
    const receiptNumber = computeNextReceiptNumber(receipts.map((r) => r.receipt_number));
    const verificationCode = `ROVA-RCPT-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;

    const createPayload = {
      id: optimisticId,
      receipt_number: receiptNumber,
      verification_code: verificationCode,
      existingReceiptNumbers: receipts.map((r) => r.receipt_number),
      userId: effectiveUserId,
      transaction_id: selectedTxId || null,
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_email: customerEmail,
      payment_method: finalMethod,
      payment_reference: paymentReference,
      description,
      receipt_date: receiptDate,
      created_by: actorText,
      items: validItems.map((i) => ({
        product_id: i.product_id || null,
        description: i.description,
        quantity: Number(i.quantity) || 1,
        unit_price: Number(i.unit_price) || 0,
        discount: Number(i.discount) || 0,
      })),
    };

    const optimisticReceipt = buildReceiptRecord(createPayload);

    // Instant (0ms) UI update: prepend receipt, close modal, open preview immediately
    setReceipts((prev) => [optimisticReceipt, ...prev]);
    setShowCreateModal(false);
    resetForm();
    void handleOpenPreview(optimisticReceipt);

    // Persist in background with safe sync tracking and automatic rollback on failure
    const syncPromise = createReceipt(createPayload)
      .then(() => {
        void loadData(true);
      })
      .catch((err: any) => {
        console.error('Failed to create receipt:', err);
        setReceipts((prev) => prev.filter((r) => r.id !== optimisticId));
        setPreviewReceipt((prev) => (prev?.id === optimisticId ? null : prev));
        alert(err?.message || 'Error generating receipt. Please try again.');
      });

    registerReceiptSync(optimisticId, syncPromise);
  }

  async function handleOpenPreview(receipt: Receipt) {
    setPreviewReceipt(receipt);
    const dataUrl = await generateReceiptImageDataUrl(receipt, profile, receiptTemplate);
    setPreviewImageDataUrl(dataUrl);
  }

  async function handleCancelReceipt(receiptId: string) {
    if (!confirm('Are you sure you want to cancel this receipt? Financial audit records will be preserved.')) return;
    await waitForReceiptSync(receiptId);
    const ok = await cancelReceipt(receiptId);
    if (ok) {
      setReceipts((prev) =>
        prev.map((r) => (r.id === receiptId ? { ...r, status: 'cancelled' } : r))
      );
      if (previewReceipt?.id === receiptId) {
        setPreviewReceipt((prev) => (prev ? { ...prev, status: 'cancelled' } : null));
      }
    }
  }

  async function buildReceiptPdfFile(receipt: Receipt): Promise<File> {
    let rItems = (receipt as any).items || [];
    if (!rItems || rItems.length === 0) {
      const { data: rows } = await supabase
        .from('receipt_items')
        .select('description, quantity, unit_price, total')
        .eq('receipt_id', receipt.id);
      rItems = (rows || []).map((it: any) => ({
        description: it.description,
        quantity: Number(it.quantity) || 1,
        unit_price: Number(it.unit_price) || 0,
        amount: Number(it.total) || 0,
      }));
    }
    return generateReceiptPdfFile({
      ...receipt,
      businessName: profile?.business_name || profile?.full_name || 'ROVA Business',
      businessLogoUrl: profile?.logo_url || null,
      templateId: receiptTemplate,
      businessPhone: profile?.phone || undefined,
      businessAddress: profile?.address || undefined,
      items: rItems,
    });
  }

  async function handleSendWhatsApp(receipt: Receipt) {
    try {
      const pdfFile = await buildReceiptPdfFile(receipt);
      if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [pdfFile] })) {
        await navigator.share({
          files: [pdfFile],
          title: `Receipt ${receipt.receipt_number}`,
        });
        return;
      }
      const urlObj = URL.createObjectURL(pdfFile);
      const a = document.createElement('a');
      a.href = urlObj;
      a.download = pdfFile.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(urlObj), 4000);
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
    }

    const phone = receipt.customer_phone?.replace(/\D/g, '');
    const cleanPhone = phone ? (phone.startsWith('0') ? `234${phone.slice(1)}` : phone) : '';
    const text = encodeURIComponent(
      `Hello ${receipt.customer_name}, please find attached your official payment receipt (${receipt.receipt_number}) PDF document from ${
        profile?.business_name || profile?.full_name || 'ROVA Business'
      }.`
    );
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${text}`
      : `https://wa.me/?text=${text}`;
    window.open(url, '_blank');
  }

  function handleShare(receipt: Receipt) {
    setShareData({
      type: 'receipt',
      documentNumber: receipt.receipt_number,
      recipientName: receipt.customer_name,
      recipientPhone: receipt.customer_phone,
      recipientEmail: receipt.customer_email,
      amount: receipt.total || receipt.amount,
      issueDate: receipt.receipt_date,
      paymentMethod: receipt.payment_method,
      status: receipt.status,
      businessName: profile?.business_name || profile?.full_name || 'ROVA Business',
      notes: receipt.description,
      onDownloadPDF: () => downloadReceiptPDF(receipt, profile, receiptTemplate),
      onGeneratePdfFile: () => buildReceiptPdfFile(receipt),
    });
  }

  function resetForm() {
    setSelectedTxId('');
    setCustomerName('');
    setCustomerPhone('');
    setCustomerEmail('');
    setPaymentMethod('Cash');
    setCustomPaymentMethod('');
    setPaymentReference('');
    setDescription('');
    setReceiptDate(new Date().toISOString().split('T')[0]);
    setExistingReceiptWarning(null);
    setItems([
      { product_id: '', description: '', quantity: '1', unit_price: '', discount: '0' },
    ]);
  }

  function addItem() {
    setItems((p) => [
      ...p,
      { product_id: '', description: '', quantity: '1', unit_price: '', discount: '0' },
    ]);
  }

  function removeItem(idx: number) {
    setItems((p) => p.filter((_, i) => i !== idx));
  }

  // Filtered receipts
  const filteredReceipts = receipts.filter((r) => {
    const matchSearch =
      !search ||
      r.receipt_number?.toLowerCase().includes(search.toLowerCase()) ||
      r.customer_name?.toLowerCase().includes(search.toLowerCase()) ||
      r.customer_phone?.toLowerCase().includes(search.toLowerCase()) ||
      r.payment_reference?.toLowerCase().includes(search.toLowerCase());

    const matchMethod =
      paymentMethodFilter === 'all' || r.payment_method === paymentMethodFilter;
    const matchStatus = statusFilter === 'all' || r.status === statusFilter;

    return matchSearch && matchMethod && matchStatus;
  });

  const totalReceiptsAmount = receipts
    .filter((r) => r.status !== 'cancelled')
    .reduce((s, r) => s + (r.total || r.amount || 0), 0);

  const activeCount = receipts.filter((r) => r.status !== 'cancelled').length;
  const sentCount = receipts.filter((r) => r.status === 'sent' || r.status === 'viewed').length;

  const { subtotal, totalDiscount, total } = calcTotals();

  // Extract unique customers from existing receipts/invoices
  const recentCustomers = Object.values(
    receipts.reduce<
      Record<string, { name: string; phone: string; email: string }>
    >((acc, r) => {
      const name = r.customer_name?.trim();
      if (!name) return acc;
      const key = name.toLowerCase();
      if (!acc[key]) {
        acc[key] = {
          name: r.customer_name,
          phone: r.customer_phone || '',
          email: r.customer_email || '',
        };
      }
      return acc;
    }, {})
  ).slice(0, 5);

  return (
    <div className="mobile-p-4" style={{ padding: 24, maxWidth: 1060, animation: 'fadeIn 0.3s ease' }}>
      {/* Unified Tab Switcher for Invoices & Receipts */}
      <div style={{ display: 'inline-flex', padding: 3, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-lg)', marginBottom: 20 }}>
        <button
          type="button"
          onClick={() => navigate('/app/invoices')}
          style={{ padding: '6px 18px', borderRadius: 'var(--radius-md)', background: 'transparent', color: 'var(--text-secondary)', fontWeight: 500, fontSize: 13, border: 'none', cursor: 'pointer' }}
        >
          Invoices
        </button>
        <button
          type="button"
          style={{ padding: '6px 18px', borderRadius: 'var(--radius-md)', background: 'var(--accent-primary)', color: '#ffffff', fontWeight: 600, fontSize: 13, border: 'none', cursor: 'pointer' }}
        >
          Receipts
        </button>
      </div>
      {/* ── Page Header ─────────────────────────────────────────── */}
      <div
        className="mobile-col mobile-gap-4"
        style={{
          marginBottom: 24,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <h1 style={{ fontSize: 22, marginBottom: 4 }}>Receipts</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            Create, manage and send payment receipts.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button
            variant="secondary"
            icon={<Download size={14} />}
            onClick={() => {
              const rows = receipts.map((r) => [
                r.receipt_number,
                r.customer_name,
                r.customer_phone || '',
                formatDate(r.receipt_date),
                r.payment_method,
                r.total,
                r.status,
                r.created_by || '',
              ]);
              downloadCSV(
                `receipts-${new Date().toISOString().split('T')[0]}.csv`,
                ['Receipt #', 'Customer', 'Phone', 'Date', 'Payment Method', 'Amount (NGN)', 'Status', 'Created By'],
                rows
              );
            }}
          >
            Export CSV
          </Button>
          <Button
            variant="primary"
            icon={<Plus size={14} />}
            onClick={() => {
              resetForm();
              setShowCreateModal(true);
            }}
          >
            Create Receipt
          </Button>
        </div>
      </div>

      {/* ── Stats Summary Grid ─────────────────────────────────── */}
      <div
        className="mobile-grid-1 mobile-gap-4"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 16,
          marginBottom: 24,
        }}
      >
        <Card style={{ border: '1px solid rgba(124,58,237,0.2)', background: 'var(--accent-dim)' }}>
          <div
            style={{
              fontSize: 11,
              color: 'var(--accent-light)',
              marginBottom: 6,
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
            }}
          >
            Total Generated Receipts
          </div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 700,
              fontFamily: 'Space Grotesk, sans-serif',
              color: 'var(--text-primary)',
            }}
          >
            {formatCurrency(totalReceiptsAmount)}
          </div>
        </Card>

        <Card style={{ border: '1px solid rgba(34,197,94,0.2)', background: 'var(--success-dim)' }}>
          <div
            style={{
              fontSize: 11,
              color: 'var(--success)',
              marginBottom: 6,
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
            }}
          >
            Receipts Issued
          </div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 700,
              fontFamily: 'Space Grotesk, sans-serif',
              color: 'var(--text-primary)',
            }}
          >
            {activeCount} Total
          </div>
        </Card>

        <Card style={{ border: '1px solid rgba(59,130,246,0.2)', background: 'var(--info-dim)' }}>
          <div
            style={{
              fontSize: 11,
              color: 'var(--info)',
              marginBottom: 6,
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
            }}
          >
            Delivered / Sent
          </div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 700,
              fontFamily: 'Space Grotesk, sans-serif',
              color: 'var(--text-primary)',
            }}
          >
            {sentCount} Receipts
          </div>
        </Card>
      </div>

      {/* ── Receipts List & Search Filter Container ───────────── */}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <div
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid var(--bg-border)',
            display: 'flex',
            gap: 12,
            alignItems: 'center',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ flex: 1, minWidth: 220, position: 'relative' }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by receipt #, customer, phone..."
              style={{
                width: '100%',
                padding: '8px 12px 8px 32px',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--bg-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text-primary)',
                outline: 'none',
                fontSize: 13,
              }}
            />
          </div>

          {/* Payment Method Filter */}
          <select
            value={paymentMethodFilter}
            onChange={(e) => setPaymentMethodFilter(e.target.value)}
            style={{
              padding: '7px 12px',
              borderRadius: 'var(--radius-md)',
              fontSize: 12,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--bg-border)',
              color: 'var(--text-primary)',
              outline: 'none',
            }}
          >
            <option value="all">All Payment Methods</option>
            {PAYMENT_METHODS.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
          </select>

          {/* Status Tabs */}
          <div style={{ display: 'flex', gap: 4 }}>
            {(['all', 'generated', 'sent', 'cancelled'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: 12,
                  fontWeight: 500,
                  background: statusFilter === s ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                  color: statusFilter === s ? 'white' : 'var(--text-secondary)',
                  border: `1px solid ${
                    statusFilter === s ? 'var(--accent-primary)' : 'var(--bg-border)'
                  }`,
                  transition: 'all 0.15s',
                  textTransform: 'capitalize',
                  cursor: 'pointer',
                }}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 20 }}>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton" style={{ height: 60, marginBottom: 8 }} />
            ))}
          </div>
        ) : filteredReceipts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '54px 20px' }}>
            <ReceiptIcon size={36} color="var(--text-disabled)" style={{ margin: '0 auto 12px' }} />
            <p style={{ color: 'var(--text-muted)', fontSize: 14, fontWeight: 500 }}>
              No payment receipts found
            </p>
            <p style={{ color: 'var(--text-disabled)', fontSize: 12, marginTop: 4 }}>
              Click "Create Receipt" to issue your first payment receipt.
            </p>
          </div>
        ) : isMobile ? (
          <div style={{ display: 'flex', flexDirection: 'column', padding: 16, gap: 12 }}>
            {filteredReceipts.map((r) => (
              <div
                key={r.id}
                onClick={() => handleOpenPreview(r)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  padding: 16,
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--bg-border)',
                  background: 'var(--bg-primary)',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-light)' }}>
                      {r.receipt_number}
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>
                      {r.customer_name}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                      {formatDate(r.receipt_date)} · {r.payment_method}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: 15,
                        color: 'var(--text-primary)',
                        fontFamily: 'Space Grotesk, sans-serif',
                      }}
                    >
                      {formatCurrency(r.total || r.amount)}
                    </div>
                    <div style={{ marginTop: 6, display: 'inline-block' }}>
                      <Badge variant={statusVariant[r.status]}>{r.status}</Badge>
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    display: 'flex',
                    gap: 8,
                    justifyContent: 'flex-end',
                    flexWrap: 'wrap',
                    borderTop: '1px dashed var(--bg-border)',
                    paddingTop: 10,
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => handleShare(r)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '6px 12px',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: 12,
                      fontWeight: 600,
                      color: '#25D366',
                      background: 'rgba(37, 211, 102, 0.14)',
                      border: '1px solid rgba(37, 211, 102, 0.35)',
                      cursor: 'pointer',
                    }}
                  >
                    <Share2 size={12} /> Share
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadReceiptPDF(r, profile)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--accent-light)',
                      background: 'var(--accent-dim)',
                      border: '1px solid var(--accent-border)',
                      cursor: 'pointer',
                    }}
                  >
                    <Download size={12} /> PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mobile-overflow-x">
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--bg-elevated)' }}>
                  {[
                    'Receipt #',
                    'Customer Name',
                    'Amount',
                    'Date',
                    'Payment Method',
                    'Created By',
                    'Status',
                    'Actions',
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: '10px 16px',
                        textAlign: 'left',
                        fontSize: 11,
                        fontWeight: 600,
                        color: 'var(--text-muted)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredReceipts.map((r, i) => (
                  <tr
                    key={r.id}
                    onClick={() => handleOpenPreview(r)}
                    style={{
                      borderTop: i > 0 ? '1px solid var(--bg-border)' : 'none',
                      transition: 'background 0.1s',
                      cursor: 'pointer',
                    }}
                    onMouseEnter={(e) =>
                      ((e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)')
                    }
                    onMouseLeave={(e) =>
                      ((e.currentTarget as HTMLElement).style.background = 'transparent')
                    }
                  >
                    <td
                      style={{
                        padding: '12px 16px',
                        fontSize: 13,
                        fontWeight: 700,
                        color: 'var(--accent-light)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {r.receipt_number}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                        {r.customer_name}
                      </div>
                      {r.customer_phone && (
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {r.customer_phone}
                        </div>
                      )}
                    </td>
                    <td
                      style={{
                        padding: '12px 16px',
                        fontWeight: 700,
                        fontSize: 14,
                        color: 'var(--text-primary)',
                        fontFamily: 'Space Grotesk, sans-serif',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {formatCurrency(r.total || r.amount)}
                    </td>
                    <td
                      style={{
                        padding: '12px 16px',
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {formatDate(r.receipt_date)}
                    </td>
                    <td
                      style={{
                        padding: '12px 16px',
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <Badge variant="default">{r.payment_method}</Badge>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: 12, color: 'var(--text-muted)' }}>
                      {r.created_by || 'Admin'}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <Badge variant={statusVariant[r.status]}>{r.status}</Badge>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <div style={{ display: 'flex', gap: 6 }} onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => handleOpenPreview(r)}
                          title="Preview Receipt"
                          style={{
                            padding: 6,
                            borderRadius: 'var(--radius-sm)',
                            color: 'var(--text-muted)',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                          }}
                          onMouseEnter={(e) => {
                            (e.currentTarget as HTMLElement).style.background = 'var(--bg-border)';
                            (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)';
                          }}
                          onMouseLeave={(e) => {
                            (e.currentTarget as HTMLElement).style.background = 'transparent';
                            (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)';
                          }}
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          onClick={() => downloadReceiptPDF(r, profile)}
                          title="Download PDF"
                          style={{
                            padding: 6,
                            borderRadius: 'var(--radius-sm)',
                            color: 'var(--accent-light)',
                            background: 'var(--accent-dim)',
                            border: 'none',
                            cursor: 'pointer',
                          }}
                        >
                          <Download size={14} />
                        </button>
                        <button
                          onClick={() => handleShare(r)}
                          title="Share Receipt"
                          style={{
                            padding: 6,
                            borderRadius: 'var(--radius-sm)',
                            color: '#25D366',
                            background: 'rgba(37, 211, 102, 0.14)',
                            border: 'none',
                            cursor: 'pointer',
                          }}
                        >
                          <Share2 size={14} />
                        </button>
                        <button
                          onClick={() => handleSendWhatsApp(r)}
                          title="Send to Customer via WhatsApp"
                          style={{
                            padding: 6,
                            borderRadius: 'var(--radius-sm)',
                            color: 'var(--success)',
                            background: 'var(--success-dim)',
                            border: 'none',
                            cursor: 'pointer',
                          }}
                        >
                          <Send size={14} />
                        </button>
                        {r.status !== 'cancelled' && (
                          <button
                            onClick={() => handleCancelReceipt(r.id)}
                            title="Cancel Receipt"
                            style={{
                              padding: 6,
                              borderRadius: 'var(--radius-sm)',
                              color: 'var(--error)',
                              background: 'transparent',
                              border: 'none',
                              cursor: 'pointer',
                            }}
                            onMouseEnter={(e) => {
                              (e.currentTarget as HTMLElement).style.background = 'var(--error-dim)';
                            }}
                            onMouseLeave={(e) => {
                              (e.currentTarget as HTMLElement).style.background = 'transparent';
                            }}
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* ── CREATE RECEIPT MODAL ────────────────────────────────── */}
      <Modal open={showCreateModal} onClose={() => setShowCreateModal(false)} title="Create Payment Receipt" size="lg">
        <form onSubmit={handleCreateSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Business Info Header Banner */}
          <div
            style={{
              padding: 12,
              background: 'var(--bg-elevated)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--bg-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {profile?.logo_url && (
                <img
                  src={profile.logo_url}
                  alt={profile?.business_name || 'Logo'}
                  style={{ width: 38, height: 38, borderRadius: 8, objectFit: 'cover', border: '1px solid var(--bg-border)', flexShrink: 0 }}
                />
              )}
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>
                  Issuing Business Profile
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
                  {profile?.business_name || profile?.full_name || 'ROVA Business'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 1 }}>
                  {profile?.phone || user?.email}
                </div>
              </div>
            </div>
            <Badge variant="purple">ROVA Auto-Populated</Badge>
          </div>

          {/* Link to existing completed income transaction */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              padding: 12,
              background: 'var(--accent-dim)',
              border: '1px solid var(--accent-border)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-light)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <ArrowLeftRight size={13} /> Select Existing Completed Sale Transaction (Optional)
            </label>
            <select
              value={selectedTxId}
              onChange={(e) => {
                const id = e.target.value;
                setSelectedTxId(id);
                handleSelectTransaction(id);
              }}
              style={{
                padding: '9px 12px',
                background: 'var(--bg-base)',
                border: '1px solid var(--bg-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text-primary)',
                outline: 'none',
                fontSize: 13,
              }}
            >
              <option value="">Create standalone receipt (no transaction link)</option>
              {incomeTransactions.map((tx) => (
                <option key={tx.id} value={tx.id}>
                  {tx.date} — {formatCurrency(tx.amount)} ({tx.description})
                </option>
              ))}
            </select>
          </div>

          {/* Duplicate Receipt Alert */}
          {existingReceiptWarning && (
            <div
              style={{
                padding: '12px 14px',
                background: 'var(--warning-dim)',
                border: '1px solid rgba(245,158,11,0.3)',
                borderRadius: 'var(--radius-md)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--warning)' }}>
                <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                <span>
                  Receipt <strong>{existingReceiptWarning.receipt_number}</strong> already exists for this transaction.
                </span>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setShowCreateModal(false);
                  handleOpenPreview(existingReceiptWarning);
                }}
              >
                View Existing Receipt
              </Button>
            </div>
          )}

          {/* Customer Details */}
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 1fr', gap: 12 }}>
            <div style={{ position: 'relative' }}>
              <Input
                label="Customer Name *"
                placeholder="e.g. John Stores, Musa..."
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                onFocus={() => setShowCustomerDropdown(true)}
                onBlur={() => setTimeout(() => setShowCustomerDropdown(false), 200)}
                required
              />
              {showCustomerDropdown && (
                (() => {
                  const filtered = recentCustomers.filter((c) =>
                    c.name.toLowerCase().includes(customerName.toLowerCase())
                  );
                  if (filtered.length === 0) return null;
                  return (
                    <div
                      style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        right: 0,
                        marginTop: 4,
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--bg-border)',
                        borderRadius: 'var(--radius-md)',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
                        zIndex: 50,
                      }}
                    >
                      {filtered.map((c) => (
                        <div
                          key={c.name}
                          onMouseDown={() => {
                            setCustomerName(c.name);
                            if (c.phone) setCustomerPhone(c.phone);
                            if (c.email) setCustomerEmail(c.email);
                            setShowCustomerDropdown(false);
                          }}
                          style={{
                            padding: '8px 12px',
                            cursor: 'pointer',
                            borderBottom: '1px solid var(--bg-border)',
                          }}
                        >
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{c.name}</div>
                          {c.phone && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.phone}</div>}
                        </div>
                      ))}
                    </div>
                  );
                })()
              )}
            </div>
            <Input
              label="Customer Phone"
              placeholder="e.g. 08012345678"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
            />
            <Input
              label="Customer Email"
              type="email"
              placeholder="customer@example.com"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
            />
          </div>

          {/* Payment Info */}
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 1fr', gap: 12 }}>
            <Input
              label="Payment Date *"
              type="date"
              value={receiptDate}
              onChange={(e) => setReceiptDate(e.target.value)}
              required
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}>
                Payment Method *
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                style={{
                  padding: '9px 12px',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--bg-border)',
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--text-primary)',
                  outline: 'none',
                  fontSize: 13,
                }}
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
            {paymentMethod === 'Other' ? (
              <Input
                label="Custom Payment Method"
                placeholder="e.g. Cheque, Crypto..."
                value={customPaymentMethod}
                onChange={(e) => setCustomPaymentMethod(e.target.value)}
              />
            ) : (
              <Input
                label="Payment Reference / Transaction Ref"
                placeholder="e.g. TRF-9823412"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
              />
            )}
          </div>

          {/* Receipt Line Items Builder */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>
              Receipt Items / Products *
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {items.map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: isMobile ? '1fr' : '1.5fr 2fr 1fr 1.2fr 1fr auto',
                    gap: 10,
                    alignItems: 'end',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {idx === 0 && <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>Stock Item</label>}
                    <select
                      value={item.product_id}
                      onChange={(e) => {
                        const pid = e.target.value;
                        const inv = inventoryItems.find((x) => x.id === pid);
                        setItems((p) =>
                          p.map((x, j) =>
                            j === idx
                              ? {
                                  ...x,
                                  product_id: pid,
                                  description: inv ? inv.name : x.description,
                                  unit_price: inv ? String(inv.selling_price) : x.unit_price,
                                }
                              : x
                          )
                        );
                      }}
                      style={{
                        padding: '9px 10px',
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--bg-border)',
                        borderRadius: 'var(--radius-md)',
                        color: 'var(--text-primary)',
                        outline: 'none',
                        fontSize: 13,
                        height: 40,
                      }}
                    >
                      <option value="">Custom Item...</option>
                      {inventoryItems.map((inv) => (
                        <option key={inv.id} value={inv.id}>
                          {inv.name} ({inv.current_stock} in stock)
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    label={idx === 0 ? 'Description *' : undefined}
                    placeholder="Item description"
                    value={item.description}
                    onChange={(e) =>
                      setItems((p) =>
                        p.map((x, j) => (j === idx ? { ...x, description: e.target.value } : x))
                      )
                    }
                    required
                  />
                  <Input
                    label={idx === 0 ? 'Qty *' : undefined}
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="Qty"
                    value={item.quantity}
                    onChange={(e) =>
                      setItems((p) =>
                        p.map((x, j) => (j === idx ? { ...x, quantity: e.target.value } : x))
                      )
                    }
                    required
                  />
                  <Input
                    label={idx === 0 ? 'Unit Price (₦) *' : undefined}
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={item.unit_price}
                    onChange={(e) =>
                      setItems((p) =>
                        p.map((x, j) => (j === idx ? { ...x, unit_price: e.target.value } : x))
                      )
                    }
                    required
                  />
                  <Input
                    label={idx === 0 ? 'Discount (₦)' : undefined}
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0"
                    value={item.discount}
                    onChange={(e) =>
                      setItems((p) =>
                        p.map((x, j) => (j === idx ? { ...x, discount: e.target.value } : x))
                      )
                    }
                  />
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    disabled={items.length === 1}
                    style={{
                      padding: 10,
                      height: 40,
                      background: 'var(--error-dim)',
                      color: 'var(--error)',
                      borderRadius: 'var(--radius-md)',
                      border: 'none',
                      cursor: items.length === 1 ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={addItem}
                style={{
                  padding: '8px 12px',
                  background: 'var(--bg-elevated)',
                  border: '1px dashed var(--bg-border)',
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--text-muted)',
                  fontSize: 12,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  justifyContent: 'center',
                  cursor: 'pointer',
                  marginTop: 4,
                }}
              >
                <Plus size={12} /> Add Receipt Line Item
              </button>
            </div>
          </div>

          {/* Receipt Template Selector */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '14px 16px', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                <Palette size={14} color="var(--accent-light)" />
                <span>Receipt Template</span>
              </div>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Crisp black &amp; white text</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))', gap: 8 }}>
              {INVOICE_TEMPLATES.map((tpl) => {
                const selected = receiptTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => void handleSelectReceiptTemplate(tpl.id)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px',
                      borderRadius: 'var(--radius-sm)', cursor: 'pointer', textAlign: 'left',
                      background: selected ? 'rgba(124, 58, 237, 0.14)' : 'var(--bg-base)',
                      border: `1.5px solid ${selected ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                      transition: 'all 0.15s',
                    }}
                  >
                    <span style={{ width: 18, height: 18, borderRadius: 5, background: tpl.swatchGradient, flexShrink: 0, border: '1px solid rgba(255,255,255,0.2)' }} />
                    <span style={{ fontSize: 12, fontWeight: selected ? 700 : 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {tpl.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Totals Summary */}
          <div
            style={{
              padding: 14,
              background: 'var(--bg-elevated)',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-secondary)' }}>
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            {totalDiscount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--success)' }}>
                <span>Discount</span>
                <span>-{formatCurrency(totalDiscount)}</span>
              </div>
            )}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 16,
                fontWeight: 700,
                color: 'var(--text-primary)',
                borderTop: '1px solid var(--bg-border)',
                paddingTop: 8,
                marginTop: 2,
              }}
            >
              <span>TOTAL PAID</span>
              <span style={{ fontFamily: 'Space Grotesk, sans-serif', color: 'var(--accent-light)' }}>
                {formatCurrency(total)}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
            <Button variant="secondary" type="button" onClick={() => setShowCreateModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Generate Receipt
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── RECEIPT PREVIEW & SHARE MODAL ────────────────────────── */}
      {previewReceipt && (
        <Modal open={!!previewReceipt} onClose={() => setPreviewReceipt(null)} title={`Receipt ${previewReceipt.receipt_number}`} size="md">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Header info */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 900, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '-0.2px', marginBottom: 4 }}>
                  {profile?.business_name || profile?.full_name || 'ROVA Business'}
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Received from: {previewReceipt.customer_name}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  Date: {formatDate(previewReceipt.receipt_date)} · {previewReceipt.payment_method}
                </div>
              </div>
              <Badge variant={statusVariant[previewReceipt.status]}>{previewReceipt.status}</Badge>
            </div>

            {/* Live Receipt Template Switcher */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, padding: '8px 10px', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                <Palette size={13} color="var(--accent-light)" />
                <span>Template:</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {INVOICE_TEMPLATES.map((tpl) => {
                  const selected = receiptTemplate === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => void handleSelectReceiptTemplate(tpl.id)}
                      title={tpl.tagline}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 8px',
                        borderRadius: 999, cursor: 'pointer', fontSize: 11, fontWeight: selected ? 700 : 500,
                        background: selected ? 'var(--bg-base)' : 'transparent',
                        color: selected ? 'var(--text-primary)' : 'var(--text-muted)',
                        border: `1.5px solid ${selected ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                        transition: 'all 0.15s',
                      }}
                    >
                      <span style={{ width: 11, height: 11, borderRadius: '50%', background: tpl.swatchGradient, display: 'inline-block' }} />
                      {tpl.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Receipt Image / Card Canvas Preview */}
            {previewImageDataUrl && (
              <div
                style={{
                  borderRadius: 'var(--radius-md)',
                  overflow: 'hidden',
                  border: '1px solid var(--bg-border)',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                  textAlign: 'center',
                  background: '#fff',
                  padding: 8,
                }}
              >
                <img
                  src={previewImageDataUrl}
                  alt="Receipt Preview"
                  style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 4 }}
                />
              </div>
            )}

            {/* Quick Action CTAs */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)',
                gap: 10,
                marginTop: 4,
              }}
            >
              <Button
                variant="primary"
                icon={<Download size={14} />}
                onClick={() => downloadReceiptPDF(previewReceipt, profile, receiptTemplate)}
              >
                Print / PDF
              </Button>
              <Button
                variant="secondary"
                icon={<Share2 size={14} />}
                onClick={() => handleShare(previewReceipt)}
              >
                Share PDF
              </Button>
              <Button
                variant="secondary"
                icon={<Send size={14} />}
                onClick={() => handleSendWhatsApp(previewReceipt)}
              >
                WhatsApp PDF
              </Button>
              <Button
                variant="secondary"
                icon={<Download size={14} />}
                onClick={async () => {
                  const file = await buildReceiptPdfFile(previewReceipt);
                  const urlObj = URL.createObjectURL(file);
                  const link = document.createElement('a');
                  link.download = file.name;
                  link.href = urlObj;
                  link.click();
                  setTimeout(() => URL.revokeObjectURL(urlObj), 4000);
                }}
              >
                Save PDF
              </Button>
            </div>
          </div>
        </Modal>
      )}
      <ShareDocumentModal
        open={!!shareData}
        onClose={() => setShareData(null)}
        data={shareData}
      />
    </div>
  );
}
