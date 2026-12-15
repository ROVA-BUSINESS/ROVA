import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  Landmark,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
  AlertCircle,
} from 'lucide-react';
import { supabase, type Account, type Category } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import {
  fetchCachedAccounts,
  fetchCachedCategories,
  makeCacheScope,
  queryClient,
} from '../../lib/queryClient';
import AiBankStatementProcessor from '../../components/statement/AiBankStatementProcessor';
import { formatCurrency, formatDate } from '../../lib/format';
import { downloadCSV } from '../../lib/export';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';

interface PitSummary {
  employment_income?: number;
  business_income?: number;
  other_taxable_income?: number;
  loans?: number;
  personal_transfers?: number;
  capital_contributions?: number;
  refunds?: number;
  excluded_expenses?: number;
  total_taxable_income?: number;
  total_non_taxable_receipts?: number;
}

interface StatementImportRecord {
  id: string;
  file_name: string;
  bank_name: string | null;
  account_holder_name: string | null;
  period_start: string | null;
  period_end: string | null;
  mode: 'financial_records' | 'pit';
  status: 'draft' | 'finalized' | 'exported';
  total_extracted: number;
  total_classified: number;
  pit_summary: PitSummary | null;
  exported_to_main_books: boolean;
  exported_at: string | null;
  finalized_at: string | null;
  created_at: string;
}

interface StatementImportItem {
  id: string;
  tx_date: string;
  description: string;
  reference: string | null;
  counterparty_name: string;
  direction: 'credit' | 'debit';
  amount: number;
  status: string;
  pit_classification: string | null;
  category_name: string | null;
  accounting_treatment: string | null;
  is_excluded: boolean;
  is_duplicate: boolean;
  posted_transaction_id: string | null;
}

interface AuditLogEntry {
  id: string;
  action: string;
  details: Record<string, any> | null;
  created_at: string;
}

const PIT_BUCKET_META: Record<string, { label: string; taxable: boolean; tone: 'success' | 'info' | 'warning' | 'default' }> = {
  employment_income: { label: 'Employment Income', taxable: true, tone: 'success' },
  business_income: { label: 'Business Income', taxable: true, tone: 'success' },
  other_taxable_income: { label: 'Other Taxable Income', taxable: true, tone: 'warning' },
  loan: { label: 'Loan (Non-Taxable)', taxable: false, tone: 'info' },
  personal_transfer: { label: 'Personal Transfer', taxable: false, tone: 'info' },
  capital_contribution: { label: 'Capital Contribution', taxable: false, tone: 'info' },
  refund: { label: 'Refund / Reversal', taxable: false, tone: 'default' },
  non_income_expense: { label: 'Expense / Outflow', taxable: false, tone: 'default' },
};

export default function TaxStatementLedgerPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;

  const [viewMode, setViewMode] = useState<'ledger' | 'import'>(() =>
    searchParams.get('tab') === 'import' || searchParams.get('action') === 'import' ? 'import' : 'ledger'
  );
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    const tab = searchParams.get('tab') || searchParams.get('action');
    if (tab === 'import') {
      setViewMode('import');
    }
  }, [searchParams]);

  useEffect(() => {
    if (!effectiveUserId) return;
    const scope = makeCacheScope(effectiveUserId, user?.id, isStaff);
    Promise.all([fetchCachedAccounts(scope), fetchCachedCategories(scope)]).then(([accs, cats]) => {
      setAccounts(accs);
      setCategories(cats);
    });
  }, [effectiveUserId, user?.id, isStaff]);

  const [loading, setLoading] = useState(true);
  const [imports, setImports] = useState<StatementImportRecord[]>([]);
  const [selectedImportId, setSelectedImportId] = useState<string | null>(null);
  const [items, setItems] = useState<StatementImportItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [bucketFilter, setBucketFilter] = useState<string>('all');
  const [showAudit, setShowAudit] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (effectiveUserId) {
      void loadPitImports();
    }
  }, [effectiveUserId]);

  useEffect(() => {
    if (selectedImportId) {
      void loadImportDetails(selectedImportId);
    } else {
      setItems([]);
      setAuditLogs([]);
    }
  }, [selectedImportId]);

  async function loadPitImports() {
    if (!effectiveUserId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('statement_imports')
        .select('*')
        .eq('user_id', effectiveUserId)
        .eq('mode', 'pit')
        .order('created_at', { ascending: false });

      if (error) throw error;
      const rows = (data || []) as StatementImportRecord[];
      setImports(rows);
      if (rows.length > 0 && !selectedImportId) {
        setSelectedImportId(rows[0].id);
      }
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Could not load PIT statement imports.' });
    } finally {
      setLoading(false);
    }
  }

  async function loadImportDetails(importId: string) {
    setItemsLoading(true);
    try {
      const [itemsRes, logsRes] = await Promise.all([
        supabase
          .from('statement_import_items')
          .select('id, tx_date, description, reference, counterparty_name, direction, amount, status, pit_classification, category_name, accounting_treatment, is_excluded, is_duplicate, posted_transaction_id')
          .eq('import_id', importId)
          .order('tx_date', { ascending: false }),
        supabase
          .from('statement_audit_logs')
          .select('id, action, details, created_at')
          .eq('import_id', importId)
          .order('created_at', { ascending: false })
          .limit(30),
      ]);

      setItems((itemsRes.data || []) as StatementImportItem[]);
      setAuditLogs((logsRes.data || []) as AuditLogEntry[]);
    } catch {
      // Keep UI responsive
    } finally {
      setItemsLoading(false);
    }
  }

  const selectedImport = useMemo(
    () => imports.find(imp => imp.id === selectedImportId) || null,
    [imports, selectedImportId]
  );

  const computedSummary = useMemo(() => {
    const base: Required<PitSummary> = {
      employment_income: 0,
      business_income: 0,
      other_taxable_income: 0,
      loans: 0,
      personal_transfers: 0,
      capital_contributions: 0,
      refunds: 0,
      excluded_expenses: 0,
      total_taxable_income: 0,
      total_non_taxable_receipts: 0,
    };

    if (selectedImport?.pit_summary && items.length === 0) {
      return { ...base, ...selectedImport.pit_summary };
    }

    for (const item of items) {
      if (item.is_duplicate || item.is_excluded) continue;
      const amt = Number(item.amount || 0);
      const cls = item.pit_classification || (item.direction === 'debit' ? 'non_income_expense' : '');
      if (cls === 'employment_income') base.employment_income += amt;
      else if (cls === 'business_income') base.business_income += amt;
      else if (cls === 'other_taxable_income') base.other_taxable_income += amt;
      else if (cls === 'loan') base.loans += amt;
      else if (cls === 'personal_transfer') base.personal_transfers += amt;
      else if (cls === 'capital_contribution') base.capital_contributions += amt;
      else if (cls === 'refund') base.refunds += amt;
      else if (item.direction === 'debit' || cls === 'non_income_expense') base.excluded_expenses += amt;
    }

    base.total_taxable_income =
      base.employment_income + base.business_income + base.other_taxable_income;
    base.total_non_taxable_receipts =
      base.loans + base.personal_transfers + base.capital_contributions + base.refunds;

    return base;
  }, [items, selectedImport]);

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      if (item.is_duplicate) return false;
      if (bucketFilter === 'all') return true;
      if (bucketFilter === 'taxable') {
        return ['employment_income', 'business_income', 'other_taxable_income'].includes(item.pit_classification || '');
      }
      if (bucketFilter === 'non_taxable') {
        return ['loan', 'personal_transfer', 'capital_contribution', 'refund'].includes(item.pit_classification || '');
      }
      return item.pit_classification === bucketFilter;
    });
  }, [items, bucketFilter]);

  async function handleExportToMainBooks() {
    if (!selectedImport) return;
    setExporting(true);
    setNotice(null);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error('Please sign in again to export to the main accounting hub.');

      const res = await fetch('/api/statement/export-to-books', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ importId: selectedImport.id }),
      });

      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || 'Export to main accounting hub failed.');
      }

      setNotice({
        type: 'success',
        text: `Exported ${payload.inserted ?? 0} transactions to your Main Accounting Hub (${payload.updated ?? 0} updated, ${payload.skipped ?? 0} duplicates safely skipped).`,
      });

      await queryClient.invalidateQueries({ queryKey: ['transactions'] });
      await loadPitImports();
      await loadImportDetails(selectedImport.id);
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Could not export PIT ledger to Main Accounting Hub.' });
    } finally {
      setExporting(false);
    }
  }

  function handleDownloadCsv() {
    if (!selectedImport) return;
    const rows = filteredItems.map(it => [
      it.tx_date,
      it.counterparty_name,
      it.description,
      it.reference || '',
      it.direction,
      it.amount,
      PIT_BUCKET_META[it.pit_classification || '']?.label || it.pit_classification || 'Unclassified',
      PIT_BUCKET_META[it.pit_classification || '']?.taxable ? 'Taxable' : 'Non-Taxable',
      it.posted_transaction_id ? 'Exported' : 'PIT Ledger Only',
    ]);
    downloadCSV(
      `pit-statement-ledger-${selectedImport.file_name.replace(/\.[^.]+$/, '')}.csv`,
      ['Date', 'Counterparty', 'Description', 'Reference', 'Direction', 'Amount (NGN)', 'PIT Classification', 'Tax Status', 'Accounting Sync'],
      rows
    );
  }

  return (
    <div style={{ maxWidth: 1120, margin: '0 auto', padding: '24px 20px 96px', display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <button
            type="button"
            onClick={() => navigate('/app/tax')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              fontSize: 12.5,
              fontWeight: 600,
              cursor: 'pointer',
              padding: 0,
              marginBottom: 8,
            }}
          >
            <ArrowLeft size={14} /> Back to Tax &amp; Compliance
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: 26, fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }}>
              PIT Statement Ledger &amp; Tax Accounting Hub
            </h1>
            <Badge variant="purple">Isolated Tax Ledger</Badge>
          </div>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: '6px 0 0', maxWidth: 680 }}>
            Personal Income Tax (PIT) bank statements stay cleanly separated from your business P&amp;L. Review taxable vs. non-taxable receipts here, file PIT, or export to your Main Accounting Hub in one click whenever you choose.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Button
            variant={viewMode === 'import' ? 'primary' : 'outline'}
            icon={<Upload size={14} />}
            onClick={() => {
              setViewMode('import');
              setSearchParams({ tab: 'import' });
            }}
          >
            Import Statement (PIT / CIT)
          </Button>
          <Button
            variant={viewMode === 'ledger' ? 'primary' : 'outline'}
            icon={<BookOpen size={14} />}
            onClick={() => {
              setViewMode('ledger');
              setSearchParams({});
            }}
          >
            Saved Tax Ledgers ({imports.length})
          </Button>
          <Button
            variant="secondary"
            icon={<Landmark size={14} />}
            onClick={() => navigate('/app/tax/pit/new')}
          >
            Open PIT Wizard
          </Button>
        </div>
      </div>

      {viewMode === 'import' ? (
        <AiBankStatementProcessor
          accounts={accounts}
          categories={categories}
          initialMode="pit"
          surface="tax"
          onFinalized={() => {
            void loadPitImports();
            setViewMode('ledger');
            setSearchParams({});
          }}
        />
      ) : (
        <>

      {/* Notice banner */}
      {notice && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 'var(--radius-md)',
            background: notice.type === 'success' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
            border: `1px solid ${notice.type === 'success' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.35)'}`,
            color: notice.type === 'success' ? 'var(--success)' : 'var(--error)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {notice.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{notice.text}</span>
        </div>
      )}

      {loading ? (
        <Card style={{ padding: 48, textAlign: 'center' }}>
          <Loader2 size={28} style={{ color: 'var(--accent-primary)', animation: 'spin 1s linear infinite', margin: '0 auto 12px' }} />
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Loading your PIT Statement Ledger...</div>
        </Card>
      ) : imports.length === 0 ? (
        <Card style={{ padding: 48, textAlign: 'center' }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: 'var(--accent-dim)',
              color: 'var(--accent-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 14,
            }}
          >
            <Sparkles size={26} />
          </div>
          <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 8px' }}>No PIT Bank Statements Yet</h2>
          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', maxWidth: 460, margin: '0 auto 20px', lineHeight: 1.55 }}>
            Upload a PalmPay, OPay, GTBank, Access, or Zenith bank statement in Personal Income Tax Mode to automatically group senders, separate taxable income from loans &amp; personal transfers, and build your audit-ready PIT ledger.
          </p>
          <Button
            variant="primary"
            icon={<Upload size={15} />}
            onClick={() => {
              setViewMode('import');
              setSearchParams({ tab: 'import' });
            }}
          >
            Upload Bank Statement (PIT / CIT Mode)
          </Button>
        </Card>
      ) : (
        <>
          {/* Statement Selector Bar */}
          <Card style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  PIT Statement:
                </span>
                <select
                  value={selectedImportId || ''}
                  onChange={e => setSelectedImportId(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--bg-border)',
                    background: 'var(--bg-elevated)',
                    color: 'var(--text-primary)',
                    fontSize: 13,
                    fontWeight: 600,
                    minWidth: 260,
                  }}
                >
                  {imports.map(imp => (
                    <option key={imp.id} value={imp.id}>
                      {imp.file_name} ({imp.total_extracted} txns · {imp.status.toUpperCase()})
                    </option>
                  ))}
                </select>
                {selectedImport && (
                  <>
                    <Badge variant={selectedImport.status === 'finalized' || selectedImport.status === 'exported' ? 'success' : 'warning'}>
                      {selectedImport.status === 'exported'
                        ? 'Finalized & Exported'
                        : selectedImport.status === 'finalized'
                          ? 'Finalized in PIT Hub'
                          : 'Draft'}
                    </Badge>
                    {selectedImport.period_start && selectedImport.period_end && (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {formatDate(selectedImport.period_start)} – {formatDate(selectedImport.period_end)}
                      </span>
                    )}
                  </>
                )}
              </div>

              {selectedImport && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Button
                    size="sm"
                    variant="outline"
                    icon={<Download size={13} />}
                    onClick={handleDownloadCsv}
                  >
                    Export PIT CSV
                  </Button>
                  <Button
                    size="sm"
                    variant={selectedImport.exported_to_main_books ? 'secondary' : 'primary'}
                    loading={exporting}
                    icon={selectedImport.exported_to_main_books ? <CheckCircle2 size={13} /> : <BookOpen size={13} />}
                    onClick={handleExportToMainBooks}
                  >
                    {selectedImport.exported_to_main_books ? 'Re-sync to Main Accounting Hub' : 'Export to Main Accounting Hub'}
                  </Button>
                </div>
              )}
            </div>
          </Card>

          {/* 4 Summary Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            <Card style={{ padding: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Total Taxable Income</span>
                <Badge variant="success">Taxable</Badge>
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--success)' }}>
                {formatCurrency(computedSummary.total_taxable_income)}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                Employment + Business + Other taxable
              </div>
            </Card>

            <Card style={{ padding: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Non-Taxable Receipts</span>
                <Badge variant="info">Excluded from Tax</Badge>
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)' }}>
                {formatCurrency(computedSummary.total_non_taxable_receipts)}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                Loans, personal transfers, capital, refunds
              </div>
            </Card>

            <Card style={{ padding: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Outflows / Expenses</span>
                <Badge variant="default">Money Out</Badge>
              </div>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)' }}>
                {formatCurrency(computedSummary.excluded_expenses)}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                Debits not treated as taxable income
              </div>
            </Card>

            <Card style={{ padding: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>Main Books Sync</span>
                <Badge variant={selectedImport?.exported_to_main_books ? 'purple' : 'warning'}>
                  {selectedImport?.exported_to_main_books ? 'Synced' : 'PIT Hub Only'}
                </Badge>
              </div>
              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)' }}>
                {items.filter(i => i.posted_transaction_id).length} / {items.filter(i => !i.is_duplicate && !i.is_excluded).length} exported
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                Idempotent sync — zero duplicates
              </div>
            </Card>
          </div>

          {/* PIT Bucket Breakdown & Filter Chips */}
          <Card style={{ padding: 16 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 10 }}>
              PIT Income &amp; Receipt Breakdown (click to filter)
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[
                { key: 'all', label: 'All Transactions', amount: null },
                { key: 'taxable', label: 'All Taxable Income', amount: computedSummary.total_taxable_income },
                { key: 'employment_income', label: 'Employment Income', amount: computedSummary.employment_income },
                { key: 'business_income', label: 'Business Income', amount: computedSummary.business_income },
                { key: 'other_taxable_income', label: 'Other Taxable', amount: computedSummary.other_taxable_income },
                { key: 'loan', label: 'Loans', amount: computedSummary.loans },
                { key: 'personal_transfer', label: 'Personal Transfers', amount: computedSummary.personal_transfers },
                { key: 'capital_contribution', label: 'Capital', amount: computedSummary.capital_contributions },
                { key: 'refund', label: 'Refunds', amount: computedSummary.refunds },
              ].map(chip => {
                const active = bucketFilter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setBucketFilter(chip.key)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 999,
                      border: active ? '1px solid var(--accent-primary)' : '1px solid var(--bg-border)',
                      background: active ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                      color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <span>{chip.label}</span>
                    {chip.amount !== null && (
                      <span style={{ fontWeight: 800, color: active ? 'var(--accent-primary)' : 'var(--text-primary)' }}>
                        {formatCurrency(chip.amount)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Itemized PIT Ledger Table */}
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--bg-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FileSpreadsheet size={16} style={{ color: 'var(--accent-primary)' }} />
                <strong style={{ fontSize: 14 }}>Itemized PIT Statement Ledger</strong>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>({filteredItems.length} rows)</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAudit(v => !v)}
                style={{
                  background: 'none',
                  border: '1px solid var(--bg-border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '5px 10px',
                  fontSize: 12,
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <ShieldCheck size={13} />
                {showAudit ? 'Hide Audit Trail' : `Audit Trail (${auditLogs.length})`}
              </button>
            </div>

            {itemsLoading ? (
              <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-secondary)', fontSize: 13 }}>
                Loading ledger entries...
              </div>
            ) : (
              <div style={{ overflowX: 'auto', maxHeight: 520 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 12.5 }}>
                  <thead>
                    <tr style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--bg-border)' }}>
                      <th style={{ padding: '10px 14px' }}>Date</th>
                      <th style={{ padding: '10px 14px' }}>Counterparty</th>
                      <th style={{ padding: '10px 14px' }}>Description</th>
                      <th style={{ padding: '10px 14px' }}>Amount</th>
                      <th style={{ padding: '10px 14px' }}>PIT Classification</th>
                      <th style={{ padding: '10px 14px' }}>Tax Status</th>
                      <th style={{ padding: '10px 14px' }}>Main Books</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.slice(0, 200).map(item => {
                      const meta = PIT_BUCKET_META[item.pit_classification || ''];
                      return (
                        <tr key={item.id} style={{ borderBottom: '1px solid var(--bg-border)', opacity: item.is_excluded ? 0.55 : 1 }}>
                          <td style={{ padding: '10px 14px', whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                            {formatDate(item.tx_date)}
                          </td>
                          <td style={{ padding: '10px 14px', fontWeight: 700, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.counterparty_name}
                          </td>
                          <td style={{ padding: '10px 14px', color: 'var(--text-secondary)', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={item.description}>
                            {item.description}
                          </td>
                          <td style={{ padding: '10px 14px', fontWeight: 700, whiteSpace: 'nowrap', color: item.direction === 'credit' ? 'var(--success)' : 'var(--text-primary)' }}>
                            {item.direction === 'credit' ? '+' : '-'}{formatCurrency(item.amount)}
                          </td>
                          <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                            {item.is_excluded ? (
                              <Badge variant="default">Excluded</Badge>
                            ) : meta ? (
                              <Badge variant={meta.tone}>{meta.label}</Badge>
                            ) : (
                              <Badge variant="warning">{item.category_name || 'Awaiting Review'}</Badge>
                            )}
                          </td>
                          <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                            {meta?.taxable ? (
                              <span style={{ color: 'var(--success)', fontWeight: 700, fontSize: 12 }}>Taxable</span>
                            ) : (
                              <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Non-Taxable</span>
                            )}
                          </td>
                          <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                            {item.posted_transaction_id ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--accent-primary)', fontWeight: 600, fontSize: 12 }}>
                                <CheckCircle2 size={13} /> Synced
                              </span>
                            ) : (
                              <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>PIT Hub Only</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Audit Trail */}
          {showAudit && (
            <Card style={{ padding: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <Clock size={15} style={{ color: 'var(--accent-primary)' }} />
                <strong style={{ fontSize: 14 }}>Statement Audit Trail</strong>
              </div>
              {auditLogs.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No audit entries recorded yet.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {auditLogs.map(log => (
                    <div
                      key={log.id}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--bg-border)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                        fontSize: 12,
                      }}
                    >
                      <div>
                        <strong style={{ textTransform: 'capitalize' }}>{log.action.replace(/_/g, ' ')}</strong>
                        {log.details && (
                          <span style={{ color: 'var(--text-secondary)', marginLeft: 8 }}>
                            {JSON.stringify(log.details).slice(0, 140)}
                          </span>
                        )}
                      </div>
                      <span style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* Next Step CTA */}
          <Card style={{ padding: 18, background: 'var(--accent-dim)', border: '1px solid var(--accent-border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                  Ready to compute and file your Personal Income Tax?
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                  Total confirmed taxable income from this statement: <strong>{formatCurrency(computedSummary.total_taxable_income)}</strong>.
                </div>
              </div>
              <Button
                variant="primary"
                icon={<ArrowUpRight size={14} />}
                onClick={() => navigate('/app/tax/pit/new')}
              >
                Continue to PIT Tax Wizard
              </Button>
            </div>
          </Card>
        </>
      )}
        </>
      )}
    </div>
  );
}
