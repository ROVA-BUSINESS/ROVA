import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Pencil, Trash2, Layers } from 'lucide-react';
import { supabase, type ChartOfAccount } from '../../lib/supabase';
import { queryClient } from '../../lib/queryClient';
import {
  STANDARD_NIGERIA_COA,
  CORE_ACCOUNT_CLASSES,
  getDirectionalRule,
  isContraAccount,
} from '../../lib/standardCoa';
import { useAuth } from '../../contexts/AuthContext';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import { useMobile } from '../../hooks/useMobile';

const TYPE_COLORS: Record<ChartOfAccount['account_type'], 'default' | 'success' | 'warning' | 'error' | 'info'> = {
  asset: 'success', liability: 'error', equity: 'warning', income: 'info', expense: 'default',
};

const DEFAULTS: Omit<ChartOfAccount, 'id' | 'user_id' | 'created_at'>[] = STANDARD_NIGERIA_COA.map(a => ({
  code: a.code,
  name: a.name,
  account_type: a.accountType,
  normal_balance: a.normalBalance,
  description: a.statementLineMapping,
  is_system: false,
  is_active: true,
  parent_id: null,
  statement_line_mapping: a.statementLineMapping,
  current_classification: a.currentClassification,
  cash_flow_category: a.cashFlowCategory,
}));

export default function ChartOfAccountsPage() {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<ChartOfAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const isMobile = useMobile(1024);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<ChartOfAccount | null>(null);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [form, setForm] = useState({ code: '', name: '', account_type: 'asset' as ChartOfAccount['account_type'], normal_balance: 'debit' as 'debit' | 'credit', description: '' });

  useEffect(() => {
    if (user) loadAccounts(false);
  }, [user?.id]);

  async function loadAccounts(forceRefresh = true) {
    if (!user?.id) return;
    const cacheKey = ['coa', user.id, 'list'] as const;
    const cached = queryClient.getQueryData<ChartOfAccount[]>(cacheKey);
    if (cached && !forceRefresh) {
      setAccounts(cached);
      setLoading(false);
    } else if (!cached) {
      setLoading(true);
    }
    if (forceRefresh) {
      await queryClient.invalidateQueries({ queryKey: cacheKey });
    }
    const list = await queryClient.fetchQuery({
      queryKey: cacheKey,
      staleTime: 3 * 60 * 1000,
      gcTime: 15 * 60 * 1000,
      queryFn: async () => {
        const { data } = await supabase.from('chart_of_accounts').select('*').eq('user_id', user.id).order('code', { ascending: true });
        return data || [];
      },
    });
    setAccounts(list);
    setLoading(false);
  }

  async function seedDefaults() {
    setSeeding(true);
    const existingCodes = new Set(accounts.map(a => a.code));
    const missing = DEFAULTS.filter(d => !existingCodes.has(d.code));
    if (missing.length > 0) {
      await supabase.from('chart_of_accounts').insert(missing.map(d => ({ ...d, user_id: user!.id })));
    }
    loadAccounts();
    setSeeding(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    if (editing) {
      await supabase.from('chart_of_accounts').update({ ...form }).eq('id', editing.id);
    } else {
      await supabase.from('chart_of_accounts').insert({ ...form, user_id: user!.id });
    }
    setSaving(false);
    setShowModal(false);
    setEditing(null);
    resetForm();
    loadAccounts();
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this account?')) return;
    await supabase.from('chart_of_accounts').delete().eq('id', id);
    setAccounts(prev => prev.filter(a => a.id !== id));
  }

  function openEdit(acc: ChartOfAccount) {
    setEditing(acc);
    setForm({ code: acc.code, name: acc.name, account_type: acc.account_type, normal_balance: acc.normal_balance, description: acc.description });
    setShowModal(true);
  }

  function openNew() {
    setEditing(null);
    resetForm();
    setShowModal(true);
  }

  function resetForm() {
    setForm({ code: '', name: '', account_type: 'asset', normal_balance: 'debit', description: '' });
  }

  const grouped = (['asset', 'liability', 'equity', 'income', 'expense'] as const).map(type => ({
    type, accounts: accounts.filter(a => a.account_type === type),
  })).filter(g => g.accounts.length > 0);

  return (
    <div className="mobile-p-4" style={{ padding: 24, maxWidth: 1000, animation: 'fadeIn 0.3s ease' }}>
      <div className="mobile-col mobile-gap-4" style={{ marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 22, marginBottom: 4 }}>Chart of Accounts</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Standard Nigeria SME account structure (1010–9999)</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {accounts.length < STANDARD_NIGERIA_COA.length && (
            <Button variant="secondary" loading={seeding} onClick={seedDefaults}>
              {accounts.length === 0 ? 'Load Nigeria SME COA' : 'Sync Standard COA'}
            </Button>
          )}
          <Button variant="primary" icon={<Plus size={14} />} onClick={openNew}>Add Account</Button>
        </div>
      </div>

      {loading ? (
        <div>{[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 48, marginBottom: 8 }} />)}</div>
      ) : accounts.length === 0 ? (
        <Card>
          <div style={{ textAlign: 'center', padding: '48px 20px' }}>
            <Layers size={36} color="var(--text-disabled)" style={{ margin: '0 auto 12px' }} />
            <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 4 }}>No accounts set up yet</p>
            <p style={{ color: 'var(--text-disabled)', fontSize: 12, marginBottom: 16 }}>Load the Nigeria SME Chart of Accounts (1010–9999) to get started</p>
            <Button variant="primary" loading={seeding} onClick={seedDefaults}>Load Nigeria SME COA</Button>
          </div>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* 5 Core Classes & Double-Entry Directional Rules Reference Strip */}
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(5, 1fr)', gap: 8 }}>
            {(['asset', 'liability', 'equity', 'income', 'expense'] as const).map(cls => {
              const rule = CORE_ACCOUNT_CLASSES[cls];
              return (
                <div
                  key={cls}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--bg-border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Badge variant={TYPE_COLORS[cls]}>{rule.label}</Badge>
                    <span style={{ fontSize: 10, color: 'var(--text-disabled)', fontFamily: 'monospace' }}>{rule.codeRange}</span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>
                    <span style={{ color: 'var(--success)' }}>+ {rule.increaseBy === 'debit' ? 'Dr' : 'Cr'}</span>
                    {' · '}
                    <span style={{ color: 'var(--error)' }}>− {rule.decreaseBy === 'debit' ? 'Dr' : 'Cr'}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {grouped.map(({ type, accounts: accs }) => {
            const coreRule = CORE_ACCOUNT_CLASSES[type];
            const contraCount = accs.filter(a => isContraAccount(a.account_type, a.normal_balance)).length;
            return (
            <Card key={type} style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--bg-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Badge variant={TYPE_COLORS[type]}>{coreRule.label}</Badge>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {accs.length} account{accs.length !== 1 ? 's' : ''}
                    {contraCount > 0 ? ` (${contraCount} contra)` : ''}
                  </span>
                </div>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Normal: <strong>{coreRule.naturalNormalBalance.toUpperCase()}</strong> ({coreRule.increaseBy === 'debit' ? '+ Dr / − Cr' : '+ Cr / − Dr'})
                </span>
              </div>
              <div className="mobile-table-container">
                <table className="transaction-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ background: 'var(--bg-elevated)' }}>
                      {[
                        { label: 'Code' },
                        { label: 'Name' },
                        { label: 'Directional Rule', hideMobile: true },
                        { label: 'Sub-Class / Mapping', hideMobile: true },
                        { label: '', className: 'mobile-actions' }
                      ].map(h => (
                        <th key={h.label} className={`${h.hideMobile ? 'mobile-hide' : ''} ${h.className || ''}`} style={{ padding: '8px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{h.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {accs.map((acc, i) => {
                      const dir = getDirectionalRule(acc.account_type, acc.normal_balance);
                      return (
                      <tr key={acc.id}
                        style={{ borderTop: i > 0 ? '1px solid var(--bg-border)' : 'none' }}
                        onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)'}
                        onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = 'transparent'}
                      >
                        <td className="mobile-tight-td" style={{ padding: '10px 16px', fontSize: 12, fontWeight: 600, color: 'var(--accent-light)', fontFamily: 'Space Grotesk, sans-serif' }}>{acc.code}</td>
                        <td className="mobile-tight-td" style={{ padding: '10px 16px', fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span className="mobile-desc-text" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '240px' }}>{acc.name}</span>
                            {dir.isContra && (
                              <span style={{
                                fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 999,
                                background: 'rgba(245, 158, 11, 0.14)', color: '#d97706',
                                border: '1px solid rgba(245, 158, 11, 0.35)', letterSpacing: '0.4px',
                              }}>
                                CONTRA
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="mobile-hide" style={{ padding: '10px 16px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700 }}>
                            <span style={{ color: 'var(--success)' }}>{dir.increaseBadge}</span>
                            <span style={{ color: 'var(--text-disabled)' }}>/</span>
                            <span style={{ color: 'var(--error)' }}>{dir.decreaseBadge}</span>
                          </div>
                        </td>
                        <td className="mobile-hide" style={{ padding: '10px 16px', fontSize: 12, color: 'var(--text-muted)' }}>
                          {acc.current_classification ? `${acc.current_classification} · ` : ''}{acc.statement_line_mapping || acc.description || '—'}
                        </td>
                        <td className="mobile-tight-td mobile-actions" style={{ padding: '10px 16px', textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                            <button onClick={() => openEdit(acc)}
                              title="Edit account"
                              style={{ padding: 5, borderRadius: 'var(--radius-sm)', color: 'var(--text-muted)', transition: 'all 0.15s' }}
                              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--bg-border)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)'; }}
                              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
                            ><Pencil size={13} /></button>
                            <button onClick={() => handleDelete(acc.id)}
                              title="Delete account"
                              style={{ padding: 5, borderRadius: 'var(--radius-sm)', color: 'var(--text-muted)', transition: 'all 0.15s' }}
                              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--error-dim)'; (e.currentTarget as HTMLElement).style.color = 'var(--error)'; }}
                              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
                            ><Trash2 size={13} /></button>
                          </div>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
            );
          })}
        </div>
      )}

      <Modal open={showModal} onClose={() => { setShowModal(false); setEditing(null); resetForm(); }} title={editing ? 'Edit Account' : 'Add Account'}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 2fr', gap: 10 }}>
            <Input label="Code" placeholder="1010" value={form.code} onChange={e => setForm(p => ({ ...p, code: e.target.value }))} required />
            <Input label="Account Name" placeholder="Cash on Hand" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Core Account Class</label>
              <select
                value={form.account_type}
                onChange={e => {
                  const nextType = e.target.value as ChartOfAccount['account_type'];
                  setForm(p => ({
                    ...p,
                    account_type: nextType,
                    normal_balance: CORE_ACCOUNT_CLASSES[nextType].naturalNormalBalance,
                  }));
                }}
                style={{ padding: '9px 12px', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)', color: 'var(--text-primary)', outline: 'none' }}
              >
                {(['asset', 'liability', 'equity', 'income', 'expense'] as const).map(t => (
                  <option key={t} value={t}>{CORE_ACCOUNT_CLASSES[t].label}</option>
                ))}
              </select>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)' }}>Normal Balance (Contra if Reversed)</label>
              <select value={form.normal_balance} onChange={e => setForm(p => ({ ...p, normal_balance: e.target.value as 'debit' | 'credit' }))}
                style={{ padding: '9px 12px', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)', color: 'var(--text-primary)', outline: 'none' }}>
                <option value="debit">Debit (+ Dr / − Cr)</option>
                <option value="credit">Credit (+ Cr / − Dr)</option>
              </select>
            </div>
          </div>
          {(() => {
            const rule = getDirectionalRule(form.account_type, form.normal_balance);
            return (
              <div style={{
                padding: '9px 12px',
                borderRadius: 'var(--radius-md)',
                fontSize: 12,
                background: rule.isContra ? 'rgba(245, 158, 11, 0.1)' : 'var(--bg-elevated)',
                border: `1px solid ${rule.isContra ? 'rgba(245, 158, 11, 0.35)' : 'var(--bg-border)'}`,
                color: 'var(--text-secondary)',
              }}>
                <strong>{rule.isContra ? 'Contra-Account Rule: ' : 'IFRS/GAAP Rule: '}</strong>
                {rule.ruleSummary}
              </div>
            );
          })()}
          <Input label="Description (optional)" placeholder="Brief description..." value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <Button variant="secondary" type="button" onClick={() => { setShowModal(false); setEditing(null); resetForm(); }}>Cancel</Button>
            <Button variant="primary" loading={saving} type="submit">{editing ? 'Save Changes' : 'Add Account'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
