import { useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  FileCheck2,
  FileSpreadsheet,
  Info,
  Upload,
} from 'lucide-react';
import Button from '../ui/Button';
import Modal from '../ui/Modal';
import { ALL_STATE_TAX_DIRECTORY, resolveStateTaxGuide } from '../../config/stateTaxDirectory';
import {
  computeCitDeadline,
  computeProgressivePit,
  formatCountdownLabel,
  getActiveTaxYearConfig,
  getNextAnnualDeadline,
  getNextMonthlyDeadline,
  type CitPayerType,
  type CitSpecialItem,
  type PersistedTaxWorkflowState,
  type TaxWorkflowCategory,
} from '../../config/taxYearConfig';
import { formatCurrency } from '../../lib/format';
import type { Employee } from '../../lib/supabase';

export interface TaxWorkflowLedgerMetrics {
  turnover: number;
  expenses: number;
  netProfit: number;
  fixedAssetsTotal: number;
  outputVat: number;
  inputVat: number;
  whtCreditsTotal: number;
  uncategorizedCount: number;
  employees: Employee[];
}

interface TaxGuidedWorkflowsSectionProps {
  workflowState: PersistedTaxWorkflowState;
  onUpdateState: (updater: (prev: PersistedTaxWorkflowState) => PersistedTaxWorkflowState) => void;
  expandedCategory: TaxWorkflowCategory | null;
  onExpandCategory: (cat: TaxWorkflowCategory | null) => void;
  metrics: TaxWorkflowLedgerMetrics;
  onOpenPitWizard: () => void;
  onOpenCitWizard: () => void;
  onOpenVatModal: () => void;
  onOpenWhtModal: () => void;
  onOpenCacModal: () => void;
  onOpenPayroll: () => void;
  onOpenTransactions: () => void;
  onExportPaye: (kind: 'monthly_paye' | 'form_h1') => void;
  onOpenPortal: (category: TaxWorkflowCategory, stateName?: string) => void;
  onRecordProofModal: (taxType: 'PIT' | 'CIT' | 'VAT' | 'WHT' | 'PAYE' | 'CAC') => void;
  onOpenBankReconciliation?: () => void;
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 11px',
  borderRadius: 9,
  border: '1px solid var(--bg-border)',
  background: 'var(--bg-base)',
  color: 'var(--text-primary)',
  fontSize: 12.5,
  boxSizing: 'border-box',
  outline: 'none',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 11.5,
  fontWeight: 600,
  color: 'var(--text-secondary)',
  marginBottom: 4,
};

function chipBtnStyle(active: boolean): React.CSSProperties {
  return {
    padding: '7px 11px',
    borderRadius: 9,
    border: `1.5px solid ${active ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
    background: active ? 'rgba(124,58,237,0.14)' : 'var(--bg-base)',
    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
    fontSize: 12,
    fontWeight: active ? 700 : 500,
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'all 0.15s',
  };
}

function toggleInArray<T>(arr: T[], item: T, exclusiveItem?: T): T[] {
  if (exclusiveItem && item === exclusiveItem) return [exclusiveItem];
  const filtered = exclusiveItem ? arr.filter((x) => x !== exclusiveItem) : arr;
  return filtered.includes(item) ? filtered.filter((x) => x !== item) : [...filtered, item];
}

function MultiSelectHint() {
  return (
    <span
      style={{
        marginLeft: 6,
        padding: '2px 7px',
        borderRadius: 999,
        fontSize: 10.5,
        fontWeight: 700,
        background: 'rgba(124,58,237,0.14)',
        color: 'var(--accent-light)',
        border: '1px solid rgba(124,58,237,0.3)',
      }}
    >
      Check all that apply
    </span>
  );
}

function CheckboxOption({
  checked,
  label,
  onClick,
}: {
  checked: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        ...chipBtnStyle(checked),
        display: 'flex',
        alignItems: 'center',
        gap: 9,
      }}
    >
      <span
        style={{
          width: 16,
          height: 16,
          borderRadius: 4,
          border: `1.5px solid ${checked ? 'var(--accent-primary)' : 'var(--text-muted)'}`,
          background: checked ? 'var(--accent-primary)' : 'transparent',
          color: '#ffffff',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 11,
          fontWeight: 900,
          flexShrink: 0,
        }}
      >
        {checked ? '✓' : ''}
      </span>
      <span>{label}</span>
    </button>
  );
}

export default function TaxGuidedWorkflowsSection({
  workflowState,
  onUpdateState,
  expandedCategory,
  onExpandCategory,
  metrics,
  onOpenCitWizard,
  onOpenVatModal,
  onOpenWhtModal,
  onOpenCacModal,
  onOpenPayroll,
  onExportPaye,
  onOpenPortal,
  onRecordProofModal,
  onOpenBankReconciliation,
}: TaxGuidedWorkflowsSectionProps) {
  const cfg = getActiveTaxYearConfig(workflowState.taxYear);
  const [editing, setEditing] = useState<Partial<Record<TaxWorkflowCategory, boolean>>>({});
  const [pitStage, setPitStage] = useState<1 | 2 | 3>(1);
  const [showTinGuide, setShowTinGuide] = useState(false);
  const [pitTab, setPitTab] = useState<'income' | 'accommodation' | 'staff' | 'assets' | 'reliefs'>('income');
  const [hoveredTip, setHoveredTip] = useState<string | null>(null);
  const [extractingFs, setExtractingFs] = useState(false);
  const [editingFsFigures, setEditingFsFigures] = useState(false);

  const handleUploadFinancialStatement = async (file: File) => {
    setExtractingFs(true);
    setEditingFsFigures(false);
    try {
      let rev = '';
      let exp = '';
      let prof = '';
      let text = '';
      const lowerName = file.name.toLowerCase();

      const parseCellNumber = (val: unknown): number | null => {
        if (typeof val === 'number' && !Number.isNaN(val) && Math.abs(val) > 0) return Math.abs(val);
        if (typeof val === 'string') {
          const cleaned = val.replace(/[₦$,()\s]/g, '');
          if (!cleaned) return null;
          const n = Number(cleaned);
          if (!Number.isNaN(n) && Math.abs(n) > 0) return Math.abs(n);
        }
        return null;
      };

      if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
        const XLSX = await import('xlsx');
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        for (const sheetName of wb.SheetNames) {
          const sheet = wb.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true });
          for (const row of rows) {
            if (!Array.isArray(row) || row.length === 0) continue;
            const rowText = row
              .filter((c) => typeof c === 'string')
              .map((c) => String(c).toLowerCase())
              .join(' ');
            if (!rowText) continue;

            // Find the rightmost numeric value in this row (standard financial statement layout)
            let rowNum: number | null = null;
            for (let i = row.length - 1; i >= 0; i--) {
              const n = parseCellNumber(row[i]);
              if (n !== null) {
                rowNum = n;
                break;
              }
            }
            if (rowNum === null) continue;

            if (!rev && /(total\s+revenue|gross\s+revenue|annual\s+turnover|turnover|total\s+income|total\s+sales|revenue)/.test(rowText)) {
              rev = String(Math.round(rowNum));
            } else if (!exp && /(total\s+expenses|total\s+operating\s+expenses|operating\s+expenses|allowable\s+expenses|total\s+cost|expenses)/.test(rowText)) {
              exp = String(Math.round(rowNum));
            } else if (!prof && /(net\s+profit|profit\s+before\s+tax|profit\s+for\s+the\s+year|net\s+income|assessable\s+profit|net\s+surplus|gross\s+profit)/.test(rowText)) {
              prof = String(Math.round(rowNum));
            }
          }
        }
      } else if (lowerName.endsWith('.pdf')) {
        try {
          const pdfjs = await import('pdfjs-dist');
          const buf = await file.arrayBuffer();
          const pdf = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
          const pages: string[] = [];
          for (let p = 1; p <= Math.min(pdf.numPages, 15); p++) {
            const page = await pdf.getPage(p);
            const content = await page.getTextContent();
            pages.push(content.items.map((it: any) => it.str || '').join(' '));
          }
          text = pages.join('\n');
        } catch {
          text = await file.text();
        }
      } else {
        text = await file.text();
      }

      if (text) {
        const findAmount = (patterns: RegExp[]): string => {
          for (const re of patterns) {
            const m = text.match(re);
            if (m && m[1]) {
              const cleaned = m[1].replace(/[₦$,\s]/g, '');
              const num = Number(cleaned);
              if (!Number.isNaN(num) && num > 0) return String(Math.round(num));
            }
          }
          return '';
        };
        if (!rev) {
          rev = findAmount([
            /(?:total\s+revenue|gross\s+revenue|annual\s+turnover|turnover|total\s+income|total\s+sales|revenue)[^\d\n]{0,40}([₦$]?[\d,]+(?:\.\d{1,2})?)/i,
          ]);
        }
        if (!exp) {
          exp = findAmount([
            /(?:total\s+expenses|operating\s+expenses|total\s+operating\s+expenses|allowable\s+expenses|expenses)[^\d\n]{0,40}([₦$]?[\d,]+(?:\.\d{1,2})?)/i,
          ]);
        }
        if (!prof) {
          prof = findAmount([
            /(?:net\s+profit|profit\s+before\s+tax|profit\s+for\s+the\s+year|net\s+income|assessable\s+profit|gross\s+profit)[^\d\n]{0,40}([₦$]?[\d,]+(?:\.\d{1,2})?)/i,
          ]);
        }
      }

      const computedProfit =
        prof || (rev && exp ? String(Math.max(0, Number(rev) - Number(exp))) : '');

      onUpdateState((s) => ({
        ...s,
        pit: {
          ...s.pit,
          fsFileName: file.name,
          fsRevenue: rev || '',
          fsExpenses: exp || '',
          fsNetProfit: computedProfit || '',
          tradeIncome: rev || s.pit.tradeIncome,
        },
      }));
    } catch {
      onUpdateState((s) => ({
        ...s,
        pit: { ...s.pit, fsFileName: file.name },
      }));
    } finally {
      setExtractingFs(false);
    }
  };

  const isEditingOrIncomplete = (cat: TaxWorkflowCategory) =>
    Boolean(editing[cat]) || !workflowState[cat].completed;

  // ═══════════════════════════════════════════════════════════════════════════
  // SECTION A: PERSONAL INCOME TAX (PIT - Exact 5 Portal Tabs)
  // ═══════════════════════════════════════════════════════════════════════════
  const pit = workflowState.pit;
  const pitStateInfo = resolveStateTaxGuide(pit.state);
  const pitDeadline = getNextAnnualDeadline(cfg.pit.annualDeadlineMonth, cfg.pit.annualDeadlineDay);

  const effectiveTradeIncome =
    pit.tradeIncome !== '' ? Number(pit.tradeIncome) || 0 : Math.round(metrics.turnover);
  const pitGrossTotal =
    (Number(pit.salary) || 0) +
    (Number(pit.commission) || 0) +
    effectiveTradeIncome +
    (Number(pit.allowance) || 0) +
    (Number(pit.pension) || 0) +
    (Number(pit.annuity) || 0) +
    (Number(pit.gratuities) || 0) +
    (Number(pit.foreignIncome) || 0) +
    (Number(pit.dividend) || 0) +
    (Number(pit.interest) || 0) +
    (Number(pit.rentIncome) || 0) +
    (Number(pit.otherIncome) || 0);
  const pitEstimatedTax =
    pitGrossTotal <= cfg.pit.exemptThreshold ? 0 : computeProgressivePit(pitGrossTotal, cfg);
  const pitIsNil = pitEstimatedTax === 0;

  const PIT_TABS = [
    { id: 'income' as const, label: '1. Statement of Income' },
    { id: 'accommodation' as const, label: '2. Accommodation' },
    { id: 'staff' as const, label: '3. Support Staff' },
    { id: 'assets' as const, label: '4. Assets' },
    { id: 'reliefs' as const, label: '5. Reliefs' },
  ];

  const pitTabIdx = PIT_TABS.findIndex((t) => t.id === pitTab);

  const pitCategories = pit.earnerCategories || [];
  const needsBusinessFs =
    pitCategories.length === 0 ||
    pitCategories.includes('business_owner') ||
    pitCategories.includes('hustler_freelancer') ||
    pitCategories.includes('partnership');
  const needsPayslips = pitCategories.includes('salaried') || pitCategories.includes('ltd_founder');
  const needsPassiveDocs = pitCategories.includes('passive_investor');

  const pitSessions = workflowState.pitSessions || [];
  const activeSessionId = workflowState.activePitSessionId || (pitSessions[0]?.id ?? 'default');

  const handleSwitchPitSession = (targetId: string) => {
    onUpdateState((s) => {
      const existing = s.pitSessions || [];
      const currentId = s.activePitSessionId || 'default';
      const currentLabel = s.pit.taxpayerName?.trim() || 'Person 1 (Self)';
      const savedCurrent = existing.some((x) => x.id === currentId)
        ? existing.map((x) => (x.id === currentId ? { ...x, label: currentLabel, updatedAt: new Date().toISOString(), data: s.pit } : x))
        : [{ id: currentId, label: currentLabel, updatedAt: new Date().toISOString(), data: s.pit }, ...existing];
      const target = savedCurrent.find((x) => x.id === targetId);
      if (!target) return s;
      return {
        ...s,
        pit: target.data,
        pitSessions: savedCurrent,
        activePitSessionId: targetId,
      };
    });
    setPitStage(1);
    setEditing((e) => ({ ...e, pit: true }));
  };

  const handleNewPitSession = () => {
    const nextNum = Math.max(pitSessions.length, 1) + 1;
    const newId = `pit_${Date.now()}`;
    const newLabel = `Person ${nextNum}`;
    onUpdateState((s) => {
      const existing = s.pitSessions || [];
      const currentId = s.activePitSessionId || 'default';
      const currentLabel = s.pit.taxpayerName?.trim() || 'Person 1 (Self)';
      const savedCurrent = existing.some((x) => x.id === currentId)
        ? existing.map((x) => (x.id === currentId ? { ...x, label: currentLabel, updatedAt: new Date().toISOString(), data: s.pit } : x))
        : [{ id: currentId, label: currentLabel, updatedAt: new Date().toISOString(), data: s.pit }, ...existing];
      const blankPit: typeof s.pit = {
        ...s.pit,
        completed: false,
        taxpayerName: newLabel,
        payerId: '',
        earnerCategories: [],
        fsFileName: '',
        fsRevenue: '',
        fsExpenses: '',
        fsNetProfit: '',
        salary: '',
        commission: '',
        tradeIncome: '',
        allowance: '',
        pension: '',
        annuity: '',
        gratuities: '',
        foreignIncome: '',
        dividend: '',
        interest: '',
        rentIncome: '',
        otherIncome: '',
        accommAddress: '',
        ownerName: '',
        ownerPayerId: '',
        ownerAddress: '',
      };
      return {
        ...s,
        pit: blankPit,
        pitSessions: [...savedCurrent, { id: newId, label: newLabel, updatedAt: new Date().toISOString(), data: blankPit }],
        activePitSessionId: newId,
      };
    });
    setPitStage(1);
    setPitTab('income');
    setEditing((e) => ({ ...e, pit: true }));
  };

  const pitBody = isEditingOrIncomplete('pit') ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 10 }}>
      {/* Multi-Person PIT Sessions Switcher */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, padding: '8px 12px', borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Filing For:</span>
          <input
            value={pit.taxpayerName ?? 'Person 1 (Self)'}
            onChange={(e) => {
              const val = e.target.value;
              onUpdateState((s) => ({
                ...s,
                pit: { ...s.pit, taxpayerName: val },
                pitSessions: (s.pitSessions || []).map((x) =>
                  x.id === (s.activePitSessionId || 'default') ? { ...x, label: val || 'Unnamed' } : x
                ),
              }));
            }}
            placeholder="Taxpayer name"
            style={{ ...inputStyle, width: 165, padding: '4px 8px', fontSize: 12, fontWeight: 700 }}
          />
          {pitSessions.length > 1 &&
            pitSessions.map((sess) => (
              <button
                key={sess.id}
                type="button"
                onClick={() => handleSwitchPitSession(sess.id)}
                style={{
                  padding: '4px 9px',
                  borderRadius: 7,
                  border: `1.5px solid ${sess.id === activeSessionId ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                  background: sess.id === activeSessionId ? 'var(--accent-primary)' : 'var(--bg-base)',
                  color: sess.id === activeSessionId ? '#ffffff' : 'var(--text-secondary)',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {sess.label}
              </button>
            ))}
        </div>
        <button
          type="button"
          onClick={handleNewPitSession}
          style={{
            padding: '5px 10px',
            borderRadius: 8,
            border: '1px solid var(--accent-border)',
            background: 'var(--bg-base)',
            color: 'var(--accent-light)',
            fontSize: 11.5,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          + New Person / Session
        </button>
      </div>

      {/* 3-Stage Stepper */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', borderBottom: '1px solid var(--bg-border)', paddingBottom: 10 }}>
        {(
          [
            { id: 1 as const, label: 'Stage 1: Profile, State & TIN' },
            { id: 2 as const, label: 'Stage 2: Get Documents Ready' },
            { id: 3 as const, label: 'Stage 3: Fill 5 Portal Tabs' },
          ] as const
        ).map((st) => {
          const active = pitStage === st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setPitStage(st.id)}
              style={{
                padding: '6px 12px',
                borderRadius: 8,
                border: `1.5px solid ${active ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                background: active ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                color: active ? '#ffffff' : 'var(--text-secondary)',
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {st.label}
            </button>
          );
        })}
      </div>

      {/* STAGE 1: Profile, State & TIN */}
      {pitStage === 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Rova Mascot Speech Bubble: Do you have a TIN / State IRS login? */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--accent-border)' }}>
            <img
              src="/rova-mascot.png"
              alt="Rova Guide"
              style={{ width: 115, height: 140, objectFit: 'contain', flexShrink: 0, filter: 'drop-shadow(0 6px 14px rgba(102, 45, 145, 0.35))' }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
                Do you already have a TIN &amp; {pitStateInfo.authorityCode} portal login?
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setShowTinGuide(false)}
                  style={{
                    padding: '5px 11px',
                    borderRadius: 8,
                    border: `1.5px solid ${!showTinGuide ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                    background: !showTinGuide ? 'var(--accent-primary)' : 'var(--bg-base)',
                    color: !showTinGuide ? '#ffffff' : 'var(--text-secondary)',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Yes, I have one
                </button>
                <button
                  type="button"
                  onClick={() => setShowTinGuide(true)}
                  style={{
                    padding: '5px 11px',
                    borderRadius: 8,
                    border: `1.5px solid ${showTinGuide ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                    background: showTinGuide ? 'var(--accent-primary)' : 'var(--bg-base)',
                    color: showTinGuide ? '#ffffff' : 'var(--text-secondary)',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  No, help me create one
                </button>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            <div>
              <label style={labelStyle}>State of Residence (State IRS)</label>
              <select
                value={pit.state}
                onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, state: e.target.value } }))}
                style={inputStyle}
              >
                {ALL_STATE_TAX_DIRECTORY.map((st) => (
                  <option key={st.stateName} value={st.stateName}>
                    {st.stateName} ({st.authorityCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <label style={{ ...labelStyle, marginBottom: 0 }}>Payer ID / JTB TIN</label>
                <button
                  type="button"
                  onClick={() => setShowTinGuide((v) => !v)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--accent-light)',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  {showTinGuide ? 'Hide TIN Guide' : 'No TIN yet? Get it here'}
                </button>
              </div>
              <input
                value={pit.payerId}
                onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, payerId: e.target.value } }))}
                placeholder="e.g. N-1234567 or 10-digit JTB TIN"
                style={inputStyle}
              />
            </div>
          </div>

          {showTinGuide && (
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--accent-border)', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: 6 }}>
                How to Generate Your Free TIN / {pitStateInfo.authorityCode} Payer ID (2 mins):
              </strong>
              <ol style={{ margin: '0 0 10px 18px', padding: 0 }}>
                <li>For a nationwide <strong>JTB TIN</strong>, open <strong>tin.jtb.gov.ng</strong>, choose <em>Individual Registration</em>, and verify with your <strong>NIN or BVN</strong>.</li>
                <li>For your <strong>{pitStateInfo.stateName} ({pitStateInfo.authorityCode}) Payer ID</strong>, open <strong>{pitStateInfo.portalUrl}</strong> and click <em>Register / Create Individual Payer ID</em> using your NIN/BVN.</li>
                <li>Copy your new TIN / Payer ID and paste it into the box above so RovaFlow saves it for portal login.</li>
              </ol>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <a
                  href="https://tin.jtb.gov.ng"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ padding: '6px 11px', borderRadius: 8, background: 'var(--accent-primary)', color: '#ffffff', fontSize: 11.5, fontWeight: 700, textDecoration: 'none' }}
                >
                  Open JTB TIN Portal ↗
                </a>
                <a
                  href={pitStateInfo.portalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ padding: '6px 11px', borderRadius: 8, background: 'var(--bg-base)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 11.5, fontWeight: 700, textDecoration: 'none' }}
                >
                  Open {pitStateInfo.authorityCode} Portal ↗
                </a>
              </div>
            </div>
          )}

          <div style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
            <label style={{ ...labelStyle, marginBottom: 6 }}>
              Who are you filing as? (Select all that apply)
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {(
                [
                  { id: 'salaried', label: '9-to-5 Salaried' },
                  { id: 'business_owner', label: 'Business Owner (BN / Unregistered)' },
                  { id: 'hustler_freelancer', label: 'Side Hustler / Freelancer / Creator' },
                  { id: 'partnership', label: 'Partnership (Non-LTD)' },
                  { id: 'ltd_founder', label: 'LTD Founder (Salary / Dividends)' },
                  { id: 'passive_investor', label: 'Passive / Rent / Investments' },
                ] as const
              ).map((cat) => {
                const selected = pitCategories.includes(cat.id);
                return (
                  <label
                    key={cat.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      padding: '6px 10px',
                      borderRadius: 8,
                      border: `1.5px solid ${selected ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                      background: selected ? 'rgba(102, 45, 145, 0.14)' : 'var(--bg-base)',
                      color: 'var(--text-primary)',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                      userSelect: 'none',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() =>
                        onUpdateState((s) => {
                          const prev = s.pit.earnerCategories || [];
                          const next = prev.includes(cat.id)
                            ? prev.filter((x) => x !== cat.id)
                            : [...prev, cat.id];
                          return { ...s, pit: { ...s.pit, earnerCategories: next } };
                        })
                      }
                      style={{ accentColor: 'var(--accent-primary)', width: 14, height: 14, cursor: 'pointer' }}
                    />
                    <span>{cat.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 8, borderTop: '1px solid var(--bg-border)' }}>
            <Button variant="primary" size="sm" onClick={() => setPitStage(2)}>
              Next: Get Your Documents Ready
            </Button>
          </div>
        </div>
      )}

      {/* STAGE 2: Tailored Document Checklist (Step-by-Step) */}
      {pitStage === 2 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--accent-border)' }}>
            <img src="/rova-mascot.png" alt="Rova Guide" style={{ width: 105, height: 130, objectFit: 'contain', flexShrink: 0, filter: 'drop-shadow(0 6px 14px rgba(102, 45, 145, 0.35))' }} />
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              <strong style={{ color: 'var(--text-primary)' }}>Let&apos;s gather your documents!</strong> Based on what you selected, here is everything to have ready before entering your figures.
            </div>
          </div>

          {needsBusinessFs && (
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                1. Financial Statement / Statement of Accounts &amp; Bank Statements
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                Export a 12-month PDF statement (Jan 1 - Dec 31) from your bank app (GTBank, Zenith, Access, Kuda, Moniepoint, OPay), then generate your Financial Statement via Bank Reconciliation or upload your statement to auto-extract Revenue &amp; Profit for Copy &amp; Paste.
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {onOpenBankReconciliation && (
                  <Button variant="secondary" size="sm" icon={<FileSpreadsheet size={13} />} onClick={onOpenBankReconciliation}>
                    Create via Bank Reconciliation
                  </Button>
                )}
                {!pit.fsFileName ? (
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '6px 12px',
                      borderRadius: 8,
                      border: '1px solid var(--accent-border)',
                      background: 'var(--bg-base)',
                      color: 'var(--text-primary)',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Upload size={13} />
                    <span>{extractingFs ? 'Extracting figures...' : 'Upload Financial Statement (Auto-Extract)'}</span>
                    <input
                      type="file"
                      accept=".pdf,.csv,.txt,.xlsx,.xls"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleUploadFinancialStatement(file);
                      }}
                    />
                  </label>
                ) : (
                  <>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '6px 10px',
                        borderRadius: 8,
                        background: 'rgba(16, 185, 129, 0.12)',
                        border: '1px solid rgba(16, 185, 129, 0.35)',
                        color: '#10b981',
                        fontSize: 11.5,
                        fontWeight: 700,
                      }}
                    >
                      {extractingFs ? 'Extracting...' : `File: ${pit.fsFileName}`}
                    </span>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        padding: '6px 11px',
                        borderRadius: 8,
                        border: '1px solid var(--bg-border)',
                        background: 'var(--bg-base)',
                        color: 'var(--text-primary)',
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <Upload size={12} />
                      <span>Replace File</span>
                      <input
                        type="file"
                        accept=".pdf,.csv,.txt,.xlsx,.xls"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUploadFinancialStatement(file);
                        }}
                      />
                    </label>
                  </>
                )}
              </div>
              {pit.fsFileName && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 8, borderTop: '1px solid var(--bg-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                      Extracted Figures (Confirm before Copy &amp; Paste)
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingFsFigures((v) => !v)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--accent-light)',
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      {editingFsFigures ? 'Done Editing' : 'Edit Figures'}
                    </button>
                  </div>
                  {!editingFsFigures ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
                      <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-base)', border: '1px solid var(--bg-border)' }}>
                        <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>Revenue / Turnover</div>
                        <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                          {Number(pit.fsRevenue) > 0 ? formatCurrency(Number(pit.fsRevenue)) : 'Not detected (click Edit)'}
                        </div>
                      </div>
                      <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-base)', border: '1px solid var(--bg-border)' }}>
                        <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>Total Expenses</div>
                        <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                          {Number(pit.fsExpenses) > 0 ? formatCurrency(Number(pit.fsExpenses)) : 'Not detected (click Edit)'}
                        </div>
                      </div>
                      <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-base)', border: '1px solid var(--bg-border)' }}>
                        <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>Net Profit</div>
                        <div style={{ fontSize: 13.5, fontWeight: 800, color: '#10b981', marginTop: 2 }}>
                          {Number(pit.fsNetProfit) > 0 ? formatCurrency(Number(pit.fsNetProfit)) : 'Not detected (click Edit)'}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
                      <div>
                        <label style={labelStyle}>Revenue (₦)</label>
                        <input
                          type="number"
                          min="0"
                          value={pit.fsRevenue || ''}
                          onChange={(e) =>
                            onUpdateState((s) => ({
                              ...s,
                              pit: { ...s.pit, fsRevenue: e.target.value, tradeIncome: e.target.value || s.pit.tradeIncome },
                            }))
                          }
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>Expenses (₦)</label>
                        <input
                          type="number"
                          min="0"
                          value={pit.fsExpenses || ''}
                          onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, fsExpenses: e.target.value } }))}
                          style={inputStyle}
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>Net Profit (₦)</label>
                        <input
                          type="number"
                          min="0"
                          value={pit.fsNetProfit || ''}
                          onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, fsNetProfit: e.target.value } }))}
                          style={inputStyle}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {needsPayslips && (
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                Annual Payslips &amp; Employer PAYE Deduction Card
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3, lineHeight: 1.5 }}>
                Request your Annual Payslip Summary and Employer PAYE Tax Deduction Card from HR/Payroll (or download from your payroll portal) to prove PAYE already deducted.
              </div>
            </div>
          )}

          {needsPassiveDocs && (
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                Rent, Dividend &amp; Asset Disposal Records
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3, lineHeight: 1.5 }}>
                Gather your tenancy agreement / rent receipts, dividend vouchers (Final WHT), or asset purchase &amp; sale agreements if you sold property, shares, or crypto.
              </div>
            </div>
          )}

          <div style={{ position: 'relative', padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                Optional Relief Evidence (If Claiming Allowances)
              </div>
              <span
                role="button"
                tabIndex={0}
                title="Optional: Only needed if you paid into Pension (RSA), NHF, NHIS, or Life Assurance and want to reduce your tax bill. If not, simply skip this and leave them on No in Tab 5."
                onMouseEnter={() => setHoveredTip('optional_relief_stage2')}
                onMouseLeave={() => setHoveredTip((cur) => (cur === 'optional_relief_stage2' ? null : cur))}
                onClick={() => setHoveredTip((cur) => (cur === 'optional_relief_stage2' ? null : 'optional_relief_stage2'))}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  border: '1px solid var(--bg-border)',
                  background: hoveredTip === 'optional_relief_stage2' ? 'var(--accent-primary)' : 'var(--bg-base)',
                  color: hoveredTip === 'optional_relief_stage2' ? '#ffffff' : 'var(--text-muted)',
                  fontSize: 10.5,
                  fontWeight: 800,
                  cursor: 'help',
                  flexShrink: 0,
                }}
              >
                ?
              </span>
            </div>
            {hoveredTip === 'optional_relief_stage2' && (
              <div
                style={{
                  position: 'absolute',
                  left: 12,
                  bottom: 'calc(100% + 4px)',
                  zIndex: 40,
                  maxWidth: 320,
                  padding: '8px 11px',
                  borderRadius: 8,
                  background: '#18181b',
                  border: '1px solid var(--accent-border)',
                  color: '#fafafa',
                  fontSize: 11.5,
                  lineHeight: 1.45,
                  boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
                  pointerEvents: 'none',
                }}
              >
                Optional: Only needed if you paid into Pension (RSA), NHF, NHIS, or Life Assurance and want to reduce your tax bill. If you didn&apos;t pay into any of these, simply skip this and leave them on No in Tab 5.
              </div>
            )}
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3, lineHeight: 1.5 }}>
              Download your Annual RSA Statement from your PFA app (Stanbic IBTC, ARM, Leadway, etc.), NHIS/NHF policy document, or Life Assurance policy &amp; premium receipt.
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 8, borderTop: '1px solid var(--bg-border)' }}>
            <Button variant="secondary" size="sm" icon={<ArrowLeft size={13} />} onClick={() => setPitStage(1)}>
              Back
            </Button>
            <Button variant="primary" size="sm" onClick={() => setPitStage(3)}>
              Next: Fill 5 Portal Tabs
            </Button>
          </div>
        </div>
      )}

      {/* STAGE 3: Exact 5 Portal Tabs */}
      {pitStage === 3 && (
      <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 14px', borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--accent-border)' }}>
        <img src="/rova-mascot.png" alt="Rova Guide" style={{ width: 105, height: 130, objectFit: 'contain', flexShrink: 0, filter: 'drop-shadow(0 6px 14px rgba(102, 45, 145, 0.35))' }} />
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          <strong style={{ color: 'var(--text-primary)' }}>Optional &amp; Private on Your Device:</strong> You don&apos;t have to put your numbers here - you can type them directly on the {pitStateInfo.authorityCode} tax website if you prefer. Anything you enter here is saved <strong>only on your device</strong> (never in Rova&apos;s database) for easy 1-click Copy &amp; Paste. Hover any <strong>?</strong> if you&apos;re unsure.
        </div>
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', borderBottom: '1px solid var(--bg-border)', paddingBottom: 10 }}>
        {PIT_TABS.map((tab) => {
          const active = pitTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPitTab(tab.id)}
              style={{
                padding: '6px 11px',
                borderRadius: 8,
                border: `1.5px solid ${active ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                background: active ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                color: active ? '#ffffff' : 'var(--text-secondary)',
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Statement of Income (Gross Annual Income) */}
      {pitTab === 'income' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
          {(
            [
              { key: 'salary', label: 'Salary (₦)', tip: 'Total gross annual basic salary from 9-to-5 employment or director salary.' },
              { key: 'commission', label: 'Commission (₦)', tip: 'Sales commissions, referral fees, or agency commissions earned in the year.' },
              { key: 'tradeIncome', label: 'Trade Income (₦)', placeholder: String(Math.round(metrics.turnover)), tip: 'Total gross income / sales from your own business, trading, freelancing, or side hustle.' },
              { key: 'allowance', label: 'Allowance (₦)', tip: 'Housing, transport, meal, leave, or other cash allowances paid by your employer.' },
              { key: 'pension', label: 'Pension (₦)', tip: 'Pension income received during the year (if retired and drawing pension).' },
              { key: 'annuity', label: 'Annuity (₦)', tip: 'Annual income received from a retirement annuity or insurance annuity plan.' },
              { key: 'gratuities', label: 'Gratuities (₦)', tip: 'Lump-sum gratuity or end-of-service payout received from an employer.' },
              { key: 'foreignIncome', label: 'Foreign Income (₦)', tip: 'Income earned from outside Nigeria (USD/GBP/EUR remote work or consulting) converted to Naira.' },
              { key: 'dividend', label: 'Dividend (₦)', tip: 'Dividends received from shares or company ownership (usually subject to 10% Final WHT).' },
              { key: 'interest', label: 'Interest (₦)', tip: 'Interest earned from bank savings, fixed deposits, treasury bills, or bonds.' },
              { key: 'rentIncome', label: 'Rent Income (₦)', tip: 'Rental income received from tenants if you own and rent out property.' },
              { key: 'otherIncome', label: 'Other Income(s) (₦)', tip: 'Any other taxable income not listed above (e.g., royalties, honoraria, consulting).' },
            ] as const
          ).map((f) => (
            <div key={f.key} style={{ position: 'relative' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 4 }}>
                <label style={{ ...labelStyle, marginBottom: 0 }}>{f.label}</label>
                <span
                  role="button"
                  tabIndex={0}
                  title={f.tip}
                  onMouseEnter={() => setHoveredTip(f.key)}
                  onMouseLeave={() => setHoveredTip((cur) => (cur === f.key ? null : cur))}
                  onClick={() => setHoveredTip((cur) => (cur === f.key ? null : f.key))}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 15,
                    height: 15,
                    borderRadius: '50%',
                    border: '1px solid var(--bg-border)',
                    background: hoveredTip === f.key ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                    color: hoveredTip === f.key ? '#ffffff' : 'var(--text-muted)',
                    fontSize: 10,
                    fontWeight: 800,
                    cursor: 'help',
                    flexShrink: 0,
                  }}
                >
                  ?
                </span>
              </div>
              {hoveredTip === f.key && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    bottom: 'calc(100% + 4px)',
                    zIndex: 40,
                    width: 220,
                    padding: '7px 10px',
                    borderRadius: 8,
                    background: '#18181b',
                    border: '1px solid var(--accent-border)',
                    color: '#fafafa',
                    fontSize: 11,
                    lineHeight: 1.45,
                    boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
                    pointerEvents: 'none',
                  }}
                >
                  {f.tip}
                </div>
              )}
              <input
                type="number"
                min="0"
                step="0.01"
                value={f.key === 'tradeIncome' && pit.tradeIncome === '' ? String(Math.round(metrics.turnover)) : pit[f.key]}
                onChange={(e) =>
                  onUpdateState((s) => ({
                    ...s,
                    pit: { ...s.pit, [f.key]: e.target.value },
                  }))
                }
                placeholder={'placeholder' in f ? f.placeholder : '0.00'}
                style={inputStyle}
              />
            </div>
          ))}
        </div>
      )}

      {/* Tab 2: Mandatory Disclosure of Accommodation */}
      {pitTab === 'accommodation' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
          <div>
            <label style={labelStyle}>Address *</label>
            <input
              value={pit.accommAddress}
              onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, accommAddress: e.target.value } }))}
              placeholder="e.g. 28, Ifelodun Street"
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Accommodation Type *</label>
            <select
              value={pit.accommType}
              onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, accommType: e.target.value } }))}
              style={inputStyle}
            >
              <optgroup label="Residential (Long-Term Housing)">
                <option value="Residential">Residential (General)</option>
                <option value="Apartment / Flat">Apartment / Flat</option>
                <option value="Mini-Flat (Studio)">Mini-Flat (Studio)</option>
                <option value="Bungalow">Bungalow</option>
                <option value="Duplex">Duplex</option>
                <option value="Townhouse">Townhouse</option>
                <option value="Boys' Quarters (BQ)">Boys&apos; Quarters (BQ)</option>
              </optgroup>
              <optgroup label="Institutional (Group Living)">
                <option value="School Hostel">School Hostel</option>
                <option value="Hall of Residence">Hall of Residence</option>
                <option value="Boarding House">Boarding House</option>
                <option value="Staff Quarters">Staff Quarters</option>
                <option value="Military Barracks">Military Barracks</option>
              </optgroup>
              <optgroup label="Commercial & Hospitality (Short-Term Stays)">
                <option value="Hotel">Hotel</option>
                <option value="Short-Let / Serviced Apartment">Short-Let / Serviced Apartment</option>
                <option value="Motel">Motel</option>
                <option value="Resort">Resort</option>
                <option value="Guest House">Guest House</option>
                <option value="Bed & Breakfast (B&B)">Bed &amp; Breakfast (B&amp;B)</option>
              </optgroup>
              <optgroup label="Budget, Shared & Outdoor">
                <option value="Backpacker Hostel">Backpacker Hostel</option>
                <option value="Homestay">Homestay</option>
                <option value="Capsule Hotel">Capsule Hotel</option>
                <option value="Lodge">Lodge</option>
                <option value="Cabin">Cabin</option>
                <option value="Campsite / Glamping">Campsite / Glamping</option>
              </optgroup>
            </select>
          </div>
          <div>
            <label style={labelStyle}>Ownership Type *</label>
            <select
              value={pit.ownershipType}
              onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, ownershipType: e.target.value } }))}
              style={inputStyle}
            >
              <option value="Tenant">Tenant</option>
              <option value="Landlord">Landlord</option>
              <option value="Others">Others</option>
            </select>
          </div>
          <div>
            <label style={labelStyle}>Owner Name</label>
            <input
              value={pit.ownerName}
              onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, ownerName: e.target.value } }))}
              placeholder="Landlord / Owner Name"
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Owner Payer ID</label>
            <input
              value={pit.ownerPayerId}
              onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, ownerPayerId: e.target.value } }))}
              placeholder="Owner Payer ID (if known)"
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Owner Address</label>
            <input
              value={pit.ownerAddress}
              onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, ownerAddress: e.target.value } }))}
              placeholder="Owner Address"
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Date Started *</label>
            <input
              type="date"
              value={pit.dateStarted}
              onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, dateStarted: e.target.value } }))}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Date Ended *</label>
            <input
              type="date"
              value={pit.dateEnded}
              onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, dateEnded: e.target.value } }))}
              style={inputStyle}
            />
          </div>
        </div>
      )}

      {/* Tab 3: Support Staff */}
      {pitTab === 'staff' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <label style={labelStyle}>Do you have any support staff?</label>
            <div style={{ display: 'flex', gap: 8, maxWidth: 260 }}>
              {(['no', 'yes'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => onUpdateState((s) => ({ ...s, pit: { ...s.pit, hasSupportStaff: v } }))}
                  style={{ ...chipBtnStyle(pit.hasSupportStaff === v), flex: 1, textAlign: 'center' }}
                >
                  {v === 'yes' ? 'Yes' : 'No'}
                </button>
              ))}
            </div>
          </div>
          {pit.hasSupportStaff === 'yes' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              <div>
                <label style={labelStyle}>Staff Type</label>
                <select
                  value={pit.staffType}
                  onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, staffType: e.target.value } }))}
                  style={inputStyle}
                >
                  {['Other Support Staff', 'Driver', 'Cook', 'Security', 'Cleaner', 'Gardener'].map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Role *</label>
                <input
                  value={pit.staffRole}
                  onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, staffRole: e.target.value } }))}
                  placeholder="Role"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Full Name *</label>
                <input
                  value={pit.staffFullName}
                  onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, staffFullName: e.target.value } }))}
                  placeholder="Full Name"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Home Address *</label>
                <input
                  value={pit.staffHomeAddress}
                  onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, staffHomeAddress: e.target.value } }))}
                  placeholder="Home Address"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Income Paid (₦) *</label>
                <input
                  type="number"
                  min="0"
                  value={pit.staffIncomePaid}
                  onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, staffIncomePaid: e.target.value } }))}
                  placeholder="Income Paid"
                  style={inputStyle}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Assets */}
      {pitTab === 'assets' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <label style={labelStyle}>Do you have any assets to declare?</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'none', label: 'No Assets' },
                  { id: 'property', label: 'House / Real Estate / Property' },
                  { id: 'vehicle', label: 'Vehicle' },
                  { id: 'other', label: 'Other Assets' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdateState((s) => ({
                      ...s,
                      pit: { ...s.pit, hasAssets: opt.id === 'none' ? 'no' : 'yes', assetType: opt.id },
                    }))
                  }
                  style={chipBtnStyle(pit.assetType === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {pit.assetType === 'property' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              <div>
                <label style={labelStyle}>Property Address *</label>
                <input
                  value={pit.propertyAddress}
                  onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, propertyAddress: e.target.value } }))}
                  placeholder="Address"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Date Of Acquisition *</label>
                <input
                  type="date"
                  value={pit.propertyDateAcquired}
                  onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, propertyDateAcquired: e.target.value } }))}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Value Of Property (₦) *</label>
                <input
                  type="number"
                  min="0"
                  value={pit.propertyValue}
                  onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, propertyValue: e.target.value } }))}
                  placeholder="Value Of Property"
                  style={inputStyle}
                />
              </div>
            </div>
          )}

          {pit.assetType === 'vehicle' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
              <div>
                <label style={labelStyle}>Date Of Purchase *</label>
                <input
                  type="date"
                  value={pit.vehicleDatePurchased}
                  onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, vehicleDatePurchased: e.target.value } }))}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Cost (₦) *</label>
                <input
                  type="number"
                  min="0"
                  value={pit.vehicleCost}
                  onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, vehicleCost: e.target.value } }))}
                  placeholder="Cost"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Brand *</label>
                <input
                  value={pit.vehicleBrand}
                  onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, vehicleBrand: e.target.value } }))}
                  placeholder="e.g. Toyota"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Model *</label>
                <input
                  value={pit.vehicleModel}
                  onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, vehicleModel: e.target.value } }))}
                  placeholder="e.g. Corolla"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Year Of Manufacture *</label>
                <input
                  value={pit.vehicleYear}
                  onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, vehicleYear: e.target.value } }))}
                  placeholder="e.g. 2020"
                  style={inputStyle}
                />
              </div>
            </div>
          )}

          {pit.assetType === 'other' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              <div>
                <label style={labelStyle}>Asset Description / Type *</label>
                <input
                  value={pit.otherAssetDescription}
                  onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, otherAssetDescription: e.target.value } }))}
                  placeholder="e.g. Land, Shares, Equipment, Crypto"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Date Of Acquisition *</label>
                <input
                  type="date"
                  value={pit.otherAssetDateAcquired}
                  onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, otherAssetDateAcquired: e.target.value } }))}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Estimated Value (₦) *</label>
                <input
                  type="number"
                  min="0"
                  value={pit.otherAssetValue}
                  onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, otherAssetValue: e.target.value } }))}
                  placeholder="Value of Asset"
                  style={inputStyle}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Other Disclosure for Reliefs (Claim Allowances - Exact 6 LIRS items) */}
      {pitTab === 'reliefs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {(
            [
              {
                key: 'reliefLifeAssurance',
                label: 'LIFE ASSURANCE',
                docs: 'Portal requires: Policy Document, Certificate Of Premium, Receipt Of Payment',
                fields: [
                  { fieldKey: 'lifeAssuranceCompany', label: 'Name Of Company *', placeholder: 'Insurance company name', type: 'text' },
                  { fieldKey: 'lifeAssurancePolicyName', label: 'Policy Name *', placeholder: 'Policy name', type: 'text' },
                  { fieldKey: 'lifeAssurancePremium', label: 'Premium Payment (₦) *', placeholder: '0.00', type: 'number' },
                ],
              },
              {
                key: 'reliefNhis',
                label: 'NATIONAL HEALTH INSURANCE SCHEME (NHIS)',
                docs: 'Portal requires: Policy Document',
                fields: [
                  { fieldKey: 'nhisAmount', label: 'Amount (₦) *', placeholder: '0.00', type: 'number' },
                ],
              },
              {
                key: 'reliefNps',
                label: 'NATIONAL PENSION SCHEME (NPS)',
                docs: 'Portal requires: RAS Statement For Year',
                fields: [
                  { fieldKey: 'npsRsa', label: 'Retirement Savings Account *', placeholder: 'PENxxxxxxxxxxxx', type: 'text' },
                  { fieldKey: 'npsPfa', label: 'Pension Fund Administrator *', placeholder: 'e.g. Stanbic IBTC Pension', type: 'text' },
                  { fieldKey: 'npsTotalContribution', label: 'Total Contribution (₦) *', placeholder: '0.00', type: 'number' },
                ],
              },
              {
                key: 'reliefNhf',
                label: 'NATIONAL HOUSING FUNDS (NHF)',
                docs: 'Portal requires: Policy Document',
                fields: [
                  { fieldKey: 'nhfAmount', label: 'Amount (₦) *', placeholder: '0.00', type: 'number' },
                ],
              },
              {
                key: 'reliefOwnerOccupiedInterest',
                label: 'INTEREST ON OWNER OCCUPIED ACCOMMODATION',
                docs: 'Portal requires: Utility Bill For The Residence, Bank Statements Reflecting Mortgage Deductions',
                fields: [
                  { fieldKey: 'mortgageInstitution', label: 'Primary Mortgage Institution *', placeholder: 'Mortgage bank / institution', type: 'text' },
                  { fieldKey: 'mortgageCapitalSum', label: 'Capital Sum on Mortgage (₦) *', placeholder: '0.00', type: 'number' },
                  { fieldKey: 'mortgageTotalInterest', label: 'Total Interest Paid In Year (₦) *', placeholder: '0.00', type: 'number' },
                ],
              },
              {
                key: 'reliefVoluntaryPension',
                label: 'VOLUNTARY PENSION CONTRIBUTION',
                docs: 'Portal requires: RAS Statement For Year',
                fields: [
                  { fieldKey: 'voluntaryPensionRsa', label: 'Retirement Savings Account *', placeholder: 'PENxxxxxxxxxxxx', type: 'text' },
                  { fieldKey: 'voluntaryPensionPfa', label: 'Pension Fund Administrator *', placeholder: 'PFA name', type: 'text' },
                  { fieldKey: 'voluntaryPensionTotalContribution', label: 'Total Contribution (₦) *', placeholder: '0.00', type: 'number' },
                ],
              },
            ] as const
          ).map((r) => (
            <div
              key={r.key}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 10,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--bg-border)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>{r.label}</span>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  {(['yes', 'no'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => onUpdateState((s) => ({ ...s, pit: { ...s.pit, [r.key]: v } }))}
                      style={{
                        padding: '4px 12px',
                        borderRadius: 7,
                        border: `1.5px solid ${pit[r.key] === v ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                        background: pit[r.key] === v ? 'var(--accent-primary)' : 'var(--bg-base)',
                        color: pit[r.key] === v ? '#ffffff' : 'var(--text-secondary)',
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {v === 'yes' ? 'Yes' : 'No'}
                    </button>
                  ))}
                </div>
              </div>

              {pit[r.key] === 'yes' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6, borderTop: '1px solid var(--bg-border)' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 8 }}>
                    {r.fields.map((f) => (
                      <div key={f.fieldKey}>
                        <label style={labelStyle}>{f.label}</label>
                        <input
                          type={f.type}
                          min={f.type === 'number' ? '0' : undefined}
                          value={pit[f.fieldKey]}
                          onChange={(e) =>
                            onUpdateState((s) => ({ ...s, pit: { ...s.pit, [f.fieldKey]: e.target.value } }))
                          }
                          placeholder={f.placeholder}
                          style={inputStyle}
                        />
                      </div>
                    ))}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{r.docs}</div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Step Navigation */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 8, borderTop: '1px solid var(--bg-border)' }}>
        <Button
          variant="secondary"
          size="sm"
          icon={<ArrowLeft size={13} />}
          onClick={() => (pitTabIdx > 0 ? setPitTab(PIT_TABS[pitTabIdx - 1].id) : setPitStage(2))}
        >
          {pitTabIdx > 0 ? 'Previous Tab' : 'Back to Documents'}
        </Button>
        <div style={{ display: 'flex', gap: 8 }}>
          {pitTabIdx < PIT_TABS.length - 1 ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setPitTab(PIT_TABS[pitTabIdx + 1].id)}
            >
              Next: {PIT_TABS[pitTabIdx + 1].label}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                onUpdateState((s) => ({
                  ...s,
                  pit: { ...s.pit, completed: true },
                }));
                setEditing((e) => ({ ...e, pit: false }));
              }}
            >
              Save &amp; Ready to Copy-Paste
            </Button>
          )}
        </div>
      </div>
      </>
      )}
    </div>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 14 }}>
      {/* Key Metadata Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
        <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>FILING AUTHORITY</div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
            {pitStateInfo.authorityCode} ({pitStateInfo.stateName})
          </div>
        </div>
        <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>DEADLINE &amp; COUNTDOWN</div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
            {pitDeadline.label} · <span style={{ color: 'var(--accent-light)' }}>{formatCountdownLabel(pitDeadline.daysLeft)}</span>
          </div>
        </div>
        <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>ESTIMATED PIT / STATUS</div>
          <div style={{ fontSize: 13.5, fontWeight: 800, color: pitIsNil ? '#10b981' : 'var(--text-primary)', marginTop: 2 }}>
            {pitIsNil ? '₦0 (Nil PIT Return)' : formatCurrency(pitEstimatedTax)}
          </div>
        </div>
      </div>

      <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
        <strong style={{ color: 'var(--text-primary)' }}>All 5 portal tabs saved!</strong> Click{' '}
        <strong>File Tax on Portal</strong> below to open the tax website side-by-side with 1-click Copy &amp; Paste for every field you entered.
      </div>

      {/* Financial Statement Option (Business Owners, Freelancers & Partnerships) */}
      <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
            Financial Statement (Business Owners, Freelancers &amp; Partnerships)
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
            Need a financial statement / statement of accounts for your filing? Generate one via Bank Reconciliation (or upload your own straight on the state tax portal).
          </div>
        </div>
        {onOpenBankReconciliation && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Button variant="secondary" size="sm" icon={<FileSpreadsheet size={13} />} onClick={onOpenBankReconciliation}>
              Create via Bank Reconciliation
            </Button>
          </div>
        )}
      </div>

      {/* Primary Action Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <Button variant="secondary" size="sm" icon={<ArrowLeft size={13} />} onClick={() => setEditing((e) => ({ ...e, pit: true }))}>
          Back
        </Button>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="secondary" size="sm" icon={<Upload size={13} />} onClick={() => onRecordProofModal('PIT')}>
            Upload Receipt &amp; Mark Filed
          </Button>
          <Button variant="primary" size="sm" icon={<ExternalLink size={13} />} onClick={() => onOpenPortal('pit', pit.state)}>
            File Tax on Portal
          </Button>
        </div>
      </div>
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // SECTION B: COMPANY INCOME TAX (CIT - NRS / TaxPro Max)
  // ═══════════════════════════════════════════════════════════════════════════
  const cit = workflowState.cit;
  const isNgo = cit.corporateType === 'ngo_it';
  const isNgoCharitableOnly = isNgo && cit.ngoHasCommercialIncome === 'no';
  const isDormant = cit.isActive === 'no';
  const isProfessional = cit.isProfessionalServices === 'yes';
  const isSmallLtd =
    !isNgo &&
    !isDormant &&
    !isProfessional &&
    metrics.turnover <= cfg.cit.smallCompanyTurnoverCeiling &&
    metrics.fixedAssetsTotal <= cfg.cit.smallCompanyFixedAssetsCeiling;
  const isLossMaking = !isDormant && metrics.netProfit <= 0;
  const needsExternalAudit = !isNgo && !isDormant && !isSmallLtd;
  const citDeadline = computeCitDeadline(cit.isFirstFiling === 'yes', cit.incorporationDate, cit.fyEndDate, cfg);
  const estCitAmount =
    isNgoCharitableOnly || isDormant || isSmallLtd || isLossMaking
      ? 0
      : Math.round(metrics.netProfit * (cfg.cit.standardRate + cfg.cit.developmentLevyRate));

  const citBody = isEditingOrIncomplete('cit') ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 14 }}>
      <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent-light)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
        Quick Setup Questions · Step 1 of 2
      </div>

      {/* Q0 */}
      <div>
        <label style={labelStyle}>Q0. Corporate Entity Type</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(
            [
              { id: 'ltd_plc', label: 'Limited Company (LTD / PLC)' },
              { id: 'ngo_it', label: 'NGO / Incorporated Trustee / Ltd by Guarantee' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onUpdateState((s) => ({ ...s, cit: { ...s.cit, corporateType: opt.id } }))}
              style={chipBtnStyle(cit.corporateType === opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {isNgo && (
        <div>
          <label style={labelStyle}>Q1b. Did your organization earn any commercial / profit-making income outside charitable activities?</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(
              [
                { id: 'no', label: 'No - Charitable Only' },
                { id: 'yes', label: 'Yes - Has Commercial Arm' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateState((s) => ({ ...s, cit: { ...s.cit, ngoHasCommercialIncome: opt.id } }))}
                style={chipBtnStyle(cit.ngoHasCommercialIncome === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Q1 (Skip if NGO Charitable-Only) */}
      {!isNgoCharitableOnly && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
          <div>
            <label style={labelStyle}>Q1. RC Number</label>
            <input
              value={cit.rcNumber}
              onChange={(e) => onUpdateState((s) => ({ ...s, cit: { ...s.cit, rcNumber: e.target.value } }))}
              placeholder="e.g. RC 1849201"
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>NRS Tax ID (TIN)</label>
            <input
              value={cit.nrsTaxId}
              onChange={(e) => onUpdateState((s) => ({ ...s, cit: { ...s.cit, nrsTaxId: e.target.value } }))}
              placeholder="Company TIN"
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Incorporation Date</label>
            <input
              type="date"
              value={cit.incorporationDate}
              onChange={(e) => onUpdateState((s) => ({ ...s, cit: { ...s.cit, incorporationDate: e.target.value } }))}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>Financial Year-End</label>
            <input
              type="date"
              value={cit.fyEndDate}
              onChange={(e) => onUpdateState((s) => ({ ...s, cit: { ...s.cit, fyEndDate: e.target.value } }))}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={labelStyle}>First CIT filing?</label>
            <div style={{ display: 'flex', gap: 6 }}>
              {(['yes', 'no'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => onUpdateState((s) => ({ ...s, cit: { ...s.cit, isFirstFiling: v } }))}
                  style={{ ...chipBtnStyle(cit.isFirstFiling === v), flex: 1, textAlign: 'center' }}
                >
                  {v === 'yes' ? 'Yes' : 'No'}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Q2 */}
      {!isNgoCharitableOnly && (
        <div>
          <label style={labelStyle}>Q2. Did the company trade or carry on business activity this financial year?</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(
              [
                { id: 'yes', label: 'Yes - Active' },
                { id: 'no', label: 'No - Dormant' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateState((s) => ({ ...s, cit: { ...s.cit, isActive: opt.id } }))}
                style={chipBtnStyle(cit.isActive === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Q3–Q5 (Only if Active & not NGO Charitable-Only) */}
      {!isNgoCharitableOnly && !isDormant && (
        <>
          <div>
            <label style={labelStyle}>Q3. Does your company provide professional or technical services (legal, accounting, consulting, medical, engineering, IT advisory)?</label>
            <div style={{ display: 'flex', gap: 8, maxWidth: 260 }}>
              {(['yes', 'no'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => onUpdateState((s) => ({ ...s, cit: { ...s.cit, isProfessionalServices: v } }))}
                  style={{ ...chipBtnStyle(cit.isProfessionalServices === v), flex: 1, textAlign: 'center' }}
                >
                  {v === 'yes' ? 'Yes' : 'No'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label style={labelStyle}>Q4. Which apply this year? <MultiSelectHint /></label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'fixed_assets', label: 'Fixed Assets owned/bought/disposed' },
                  { id: 'wht_deducted', label: 'Customers deducted WHT' },
                  { id: 'prior_losses_ca', label: 'Prior tax losses / unutilized CA / advance CIT paid' },
                  { id: 'none', label: 'None' },
                ] as Array<{ id: CitSpecialItem; label: string }>
              ).map((opt) => (
                <CheckboxOption
                  key={opt.id}
                  checked={cit.specialItems.includes(opt.id)}
                  label={opt.label}
                  onClick={() =>
                    onUpdateState((s) => ({
                      ...s,
                      cit: { ...s.cit, specialItems: toggleInArray(s.cit.specialItems, opt.id, 'none') },
                    }))
                  }
                />
              ))}
            </div>
          </div>

          <div>
            <label style={labelStyle}>Q5. Who does the company pay? <MultiSelectHint /></label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'salaried_employees', label: 'Salaried employees' },
                  { id: 'founders_directors', label: 'Founders/Directors taking salary or dividends' },
                  { id: 'contractors_suppliers', label: 'Contractors, suppliers, or landlords' },
                  { id: 'none', label: 'None' },
                ] as Array<{ id: CitPayerType; label: string }>
              ).map((opt) => (
                <CheckboxOption
                  key={opt.id}
                  checked={cit.paysOthers.includes(opt.id)}
                  label={opt.label}
                  onClick={() =>
                    onUpdateState((s) => ({
                      ...s,
                      cit: { ...s.cit, paysOthers: toggleInArray(s.cit.paysOthers, opt.id, 'none') },
                    }))
                  }
                />
              ))}
            </div>
          </div>
        </>
      )}

      {/* Q6 Signatories (+ Auditor if Non-Small/Professional) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
        <div>
          <label style={labelStyle}>Q6. Signatory Director 1</label>
          <input
            value={cit.director1Name}
            onChange={(e) => onUpdateState((s) => ({ ...s, cit: { ...s.cit, director1Name: e.target.value } }))}
            placeholder="Full name"
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>Signatory Director 2</label>
          <input
            value={cit.director2Name}
            onChange={(e) => onUpdateState((s) => ({ ...s, cit: { ...s.cit, director2Name: e.target.value } }))}
            placeholder="Full name"
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>Board Approval Date</label>
          <input
            type="date"
            value={cit.boardApprovalDate}
            onChange={(e) => onUpdateState((s) => ({ ...s, cit: { ...s.cit, boardApprovalDate: e.target.value } }))}
            style={inputStyle}
          />
        </div>
        {needsExternalAudit && (
          <>
            <div>
              <label style={labelStyle}>Auditor Firm (Required for Non-Small / Professional)</label>
              <input
                value={cit.auditorFirm}
                onChange={(e) => onUpdateState((s) => ({ ...s, cit: { ...s.cit, auditorFirm: e.target.value } }))}
                placeholder="Audit Firm Name"
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Auditor FRC No.</label>
              <input
                value={cit.auditorFrcNo}
                onChange={(e) => onUpdateState((s) => ({ ...s, cit: { ...s.cit, auditorFrcNo: e.target.value } }))}
                placeholder="FRC/2026/..."
                style={inputStyle}
              />
            </div>
          </>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 8 }}>
        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            onUpdateState((s) => {
              const nextRecs = [...s.recommendedCategories];
              if (needsExternalAudit && !nextRecs.includes('vat')) nextRecs.push('vat');
              if (
                (s.cit.paysOthers.includes('salaried_employees') || s.cit.paysOthers.includes('founders_directors')) &&
                !nextRecs.includes('paye')
              ) {
                nextRecs.push('paye');
              }
              if (s.cit.paysOthers.includes('contractors_suppliers') && !nextRecs.includes('wht')) nextRecs.push('wht');
              return {
                ...s,
                recommendedCategories: nextRecs,
                cit: { ...s.cit, completed: true },
              };
            });
            setEditing((e) => ({ ...e, cit: false }));
          }}
        >
          Build My CIT Action Workspace
        </Button>
      </div>
    </div>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 14 }}>
      {/* Status Banner */}
      <div
        style={{
          padding: '10px 14px',
          borderRadius: 10,
          background: isSmallLtd || isNgoCharitableOnly || isDormant ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)',
          border: `1px solid ${isSmallLtd || isNgoCharitableOnly || isDormant ? 'rgba(16,185,129,0.35)' : 'rgba(245,158,11,0.35)'}`,
          fontSize: 12.5,
          fontWeight: 700,
          color: isSmallLtd || isNgoCharitableOnly || isDormant ? '#10b981' : '#f59e0b',
        }}
      >
        {isNgoCharitableOnly
          ? 'NGO Charitable-Only - Exempt NRS Annual Return (Income & Expenditure)'
          : isNgo
          ? 'NGO with Commercial Arm - Separate Charitable Fund (Exempt) vs. Commercial Profit (CIT)'
          : isDormant
          ? 'Dormant LTD - Statement of Affairs + Nil CIT Return Required'
          : isSmallLtd
          ? `Small Company - 0% CIT & Audit Exempt (Turnover ≤ ₦${cfg.cit.smallCompanyTurnoverCeiling / 1_000_000}M & Fixed Assets ≤ ₦${cfg.cit.smallCompanyFixedAssetsCeiling / 1_000_000}M)`
          : `Standard CIT (${Math.round(cfg.cit.standardRate * 100)}%) + ${Math.round(cfg.cit.developmentLevyRate * 100)}% Dev Levy + External Audit Required (CA Cap ${(cfg.cit.capitalAllowanceCapRate * 100).toFixed(2)}%)`}
      </div>

      {/* Metadata Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
        <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>FILING AUTHORITY</div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>NRS (tssp.nrs.gov.ng)</div>
        </div>
        <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>DEADLINE &amp; COUNTDOWN</div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>
            {citDeadline.label} · <span style={{ color: 'var(--accent-light)' }}>{formatCountdownLabel(citDeadline.daysLeft)}</span>
          </div>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 2 }}>{citDeadline.note}</div>
        </div>
        <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>ESTIMATED CIT + DEV LEVY</div>
          <div style={{ fontSize: 13.5, fontWeight: 800, color: estCitAmount === 0 ? '#10b981' : 'var(--text-primary)', marginTop: 2 }}>
            {estCitAmount === 0 ? '₦0 (Nil / Exempt Return)' : formatCurrency(estCitAmount)}
          </div>
        </div>
      </div>

      {/* Required Documents Checklist */}
      <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', fontSize: 12.5 }}>
        <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>Required Filing Pack Checklist</div>
        <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
          {cit.isFirstFiling === 'yes' && <li>Verify NRS Tax ID activation &amp; Share Capital entry for first-time filing.</li>}
          {isDormant ? (
            <li>Statement of Affairs signed by 2 directors + Nil CIT Return.</li>
          ) : isSmallLtd ? (
            <li>Unaudited Financial Statements (P&amp;L, Balance Sheet) + Small Company Exemption Declaration + 0% CIT Return.</li>
          ) : (
            <li>Audited Financial Statements, Notes, Tax Computation, Capital Allowances Schedule ({(cfg.cit.capitalAllowanceCapRate * 100).toFixed(2)}% cap), &amp; WHT Credit Schedule.</li>
          )}
          {isLossMaking && !isDormant && <li>Tax Loss &amp; Unutilized Capital Allowance Carry-Forward Schedule (CIT Payable = ₦0).</li>}
          {cit.paysOthers.includes('founders_directors') && (
            <li>Founder salary PAYE + Dividend WHT (10%) tracked; founder must also file personal PIT.</li>
          )}
        </ul>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <Button variant="secondary" size="sm" icon={<ArrowLeft size={13} />} onClick={() => setEditing((e) => ({ ...e, cit: true }))}>
          Back / Edit Answers
        </Button>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {cit.paysOthers.includes('founders_directors') && (
            <Button variant="secondary" size="sm" onClick={() => onExpandCategory('pit')}>
              Open Personal PIT for Founder
            </Button>
          )}
          <Button variant="secondary" size="sm" icon={<ExternalLink size={13} />} onClick={() => onOpenPortal('cit')}>
            View NRS Filing Steps
          </Button>
          <Button variant="secondary" size="sm" icon={<Upload size={13} />} onClick={() => onRecordProofModal('CIT')}>
            Upload Receipt &amp; Mark Filed
          </Button>
          <Button variant="primary" size="sm" icon={<FileSpreadsheet size={13} />} onClick={onOpenCitWizard}>
            Generate CIT Filing Pack
          </Button>
        </div>
      </div>
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // SECTION C: VAT (NRS - Due 21st Monthly)
  // ═══════════════════════════════════════════════════════════════════════════
  const vat = workflowState.vat;
  const vatDeadline = getNextMonthlyDeadline(cfg.vat.monthlyDeadlineDay);
  const netVat = Math.max(0, metrics.outputVat - metrics.inputVat);

  const vatBody = isEditingOrIncomplete('vat') ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 14 }}>
      <div>
        <label style={labelStyle}>
          V1. Are you VAT-registered with NRS or above the small-business VAT threshold (₦{cfg.vat.smallBusinessTurnoverCeiling / 1_000_000}M)?
        </label>
        <div style={{ display: 'flex', gap: 8, maxWidth: 280 }}>
          {(['yes', 'no'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onUpdateState((s) => ({ ...s, vat: { ...s.vat, isVatRegisteredOrAboveThreshold: v } }))}
              style={{ ...chipBtnStyle(vat.isVatRegisteredOrAboveThreshold === v), flex: 1, textAlign: 'center' }}
            >
              {v === 'yes' ? 'Yes' : 'No'}
            </button>
          ))}
        </div>
      </div>

      {vat.isVatRegisteredOrAboveThreshold === 'yes' && (
        <div>
          <label style={labelStyle}>V2. Do you sell any VAT-exempt or zero-rated items (basic food, medical, education, exports)?</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(
              [
                { id: 'no', label: `No - All ${cfg.vat.standardRate * 100}%` },
                { id: 'yes', label: 'Yes - Mixed / Exempt' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateState((s) => ({ ...s, vat: { ...s.vat, sellsExemptOrZeroRated: opt.id } }))}
                style={chipBtnStyle(vat.sellsExemptOrZeroRated === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            onUpdateState((s) => ({ ...s, vat: { ...s.vat, completed: true } }));
            setEditing((e) => ({ ...e, vat: false }));
          }}
        >
          Save VAT Setup
        </Button>
      </div>
    </div>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 14 }}>
      {vat.isVatRegisteredOrAboveThreshold === 'no' ? (
        <div style={{ padding: 12, borderRadius: 10, background: 'rgba(16,185,129,0.09)', border: '1px solid rgba(16,185,129,0.3)', fontSize: 12.5 }}>
          <strong style={{ color: '#10b981' }}>VAT Exempt Status:</strong> Do not charge {cfg.vat.standardRate * 100}% VAT on invoices. RovaFlow automatically monitors your turnover ({formatCurrency(metrics.turnover)}) against the ₦{cfg.vat.smallBusinessTurnoverCeiling / 1_000_000}M threshold.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
          <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>AUTHORITY &amp; DEADLINE</div>
            <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>NRS · {vatDeadline.label} ({formatCountdownLabel(vatDeadline.daysLeft)})</div>
          </div>
          <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>OUTPUT − INPUT VAT</div>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: netVat === 0 ? '#10b981' : 'var(--text-primary)', marginTop: 2 }}>
              {netVat === 0 ? '₦0 (Nil Return)' : formatCurrency(netVat)}
            </div>
          </div>
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <Button variant="secondary" size="sm" icon={<ArrowLeft size={13} />} onClick={() => setEditing((e) => ({ ...e, vat: true }))}>
          Back / Edit Answers
        </Button>
        {vat.isVatRegisteredOrAboveThreshold === 'yes' && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="secondary" size="sm" icon={<Upload size={13} />} onClick={() => onRecordProofModal('VAT')}>
              Upload RRR &amp; Mark Filed
            </Button>
            <Button variant="primary" size="sm" icon={<FileSpreadsheet size={13} />} onClick={onOpenVatModal}>
              Open Monthly VAT Schedule
            </Button>
          </div>
        )}
      </div>
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // SECTION D: WHT REMITTANCE (NRS / SIRS - Due 21st Monthly)
  // ═══════════════════════════════════════════════════════════════════════════
  const wht = workflowState.wht;
  const whtDeadline = getNextMonthlyDeadline(cfg.wht.monthlyDeadlineDay);

  const whtBody = isEditingOrIncomplete('wht') ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 14 }}>
      <div>
        <label style={labelStyle}>W1. Did you pay any eligible vendors, contractors, consultants, or landlords this month?</label>
        <div style={{ display: 'flex', gap: 8, maxWidth: 260 }}>
          {(['yes', 'no'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onUpdateState((s) => ({ ...s, wht: { ...s.wht, paidEligibleVendorsThisMonth: v } }))}
              style={{ ...chipBtnStyle(wht.paidEligibleVendorsThisMonth === v), flex: 1, textAlign: 'center' }}
            >
              {v === 'yes' ? 'Yes' : 'No'}
            </button>
          ))}
        </div>
      </div>

      {wht.paidEligibleVendorsThisMonth === 'yes' && (
        <div>
          <label style={labelStyle}>W2. Vendor types paid (auto-splits remittance authority) <MultiSelectHint /></label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(
              [
                { id: 'ltd', label: 'Limited Companies (LTD + TIN → NRS)' },
                { id: 'individual_bn', label: 'Individuals / Business Names (BN + TIN → SIRS)' },
              ] as const
            ).map((opt) => (
              <CheckboxOption
                key={opt.id}
                checked={wht.vendorTypes.includes(opt.id)}
                label={opt.label}
                onClick={() =>
                  onUpdateState((s) => ({
                    ...s,
                    wht: { ...s.wht, vendorTypes: toggleInArray(s.wht.vendorTypes, opt.id) },
                  }))
                }
              />
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            onUpdateState((s) => ({ ...s, wht: { ...s.wht, completed: true } }));
            setEditing((e) => ({ ...e, wht: false }));
          }}
        >
          Save WHT Setup
        </Button>
      </div>
    </div>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 14 }}>
      {wht.paidEligibleVendorsThisMonth === 'no' ? (
        <div style={{ padding: 12, borderRadius: 10, background: 'rgba(16,185,129,0.09)', border: '1px solid rgba(16,185,129,0.3)', fontSize: 12.5 }}>
          <strong style={{ color: '#10b981' }}>No WHT Due This Month:</strong> No eligible contractor, vendor, or landlord payments recorded for this period.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>AUTHORITY SPLIT</div>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 2 }}>
              {wht.vendorTypes.includes('ltd') ? 'LTD → NRS' : ''}
              {wht.vendorTypes.includes('ltd') && wht.vendorTypes.includes('individual_bn') ? ' · ' : ''}
              {wht.vendorTypes.includes('individual_bn') ? `Ind/BN → ${pitStateInfo.authorityCode}` : ''}
            </div>
          </div>
          <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>DEADLINE</div>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 2 }}>
              {whtDeadline.label} ({formatCountdownLabel(whtDeadline.daysLeft)})
            </div>
          </div>
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <Button variant="secondary" size="sm" icon={<ArrowLeft size={13} />} onClick={() => setEditing((e) => ({ ...e, wht: true }))}>
          Back / Edit Answers
        </Button>
        {wht.paidEligibleVendorsThisMonth === 'yes' && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="secondary" size="sm" icon={<Upload size={13} />} onClick={() => onRecordProofModal('WHT')}>
              Record Payment Receipt
            </Button>
            <Button variant="primary" size="sm" icon={<FileSpreadsheet size={13} />} onClick={onOpenWhtModal}>
              Open WHT Schedule &amp; Export
            </Button>
          </div>
        )}
      </div>
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // SECTION E: MONTHLY PAYE & ANNUAL FORM H1 (SIRS - 10th Monthly / Jan 31)
  // ═══════════════════════════════════════════════════════════════════════════
  const paye = workflowState.paye;
  const payeDeadline = getNextMonthlyDeadline(cfg.paye.monthlyDeadlineDay);
  const formH1Deadline = getNextAnnualDeadline(cfg.paye.formH1Month, cfg.paye.formH1Day);
  const activeStaff = metrics.employees.filter((e) => e.status !== 'terminated');

  const payeBody = isEditingOrIncomplete('paye') ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 14 }}>
      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
        <strong>P1 (Staff Roster):</strong> {activeStaff.length} active salaried staff member(s) synced from Payroll.
      </div>
      <div>
        <label style={labelStyle}>P2. Any payroll changes this month (bonuses, hires, exits, Pension/NHF/NHIS)?</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(
            [
              { id: 'same', label: 'Same as last month' },
              { id: 'update', label: 'Update payroll first' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onUpdateState((s) => ({ ...s, paye: { ...s.paye, hasPayrollChangesThisMonth: opt.id } }))}
              style={chipBtnStyle(paye.hasPayrollChangesThisMonth === opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        {paye.hasPayrollChangesThisMonth === 'update' && (
          <Button variant="secondary" size="sm" onClick={onOpenPayroll}>
            Open Payroll Roster
          </Button>
        )}
        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            onUpdateState((s) => ({ ...s, paye: { ...s.paye, completed: true } }));
            setEditing((e) => ({ ...e, paye: false }));
          }}
        >
          Open PAYE Workspace
        </Button>
      </div>
    </div>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 14 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
        <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>AUTHORITY (BY STAFF STATE)</div>
          <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 2 }}>{pitStateInfo.authorityCode} / Staff SIRS</div>
        </div>
        <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>MONTHLY PAYE (10TH)</div>
          <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 2 }}>
            {payeDeadline.label} ({formatCountdownLabel(payeDeadline.daysLeft)})
          </div>
        </div>
        <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>ANNUAL FORM H1 (JAN 31)</div>
          <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 2 }}>
            {formH1Deadline.label} ({formatCountdownLabel(formH1Deadline.daysLeft)})
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <Button variant="secondary" size="sm" icon={<ArrowLeft size={13} />} onClick={() => setEditing((e) => ({ ...e, paye: true }))}>
          Back / Edit Answers
        </Button>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="secondary" size="sm" onClick={() => onExportPaye('monthly_paye')}>
            Export Monthly PAYE CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onExportPaye('form_h1')}>
            Export Form H1 CSV
          </Button>
          <Button variant="primary" size="sm" icon={<Upload size={13} />} onClick={() => onRecordProofModal('PAYE')}>
            Upload Remittance Proof
          </Button>
        </div>
      </div>
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // SECTION F: CAC ANNUAL RETURNS (Separate from Tax)
  // ═══════════════════════════════════════════════════════════════════════════
  const cac = workflowState.cac;
  const cacBnDeadline = getNextAnnualDeadline(cfg.cac.bnDeadlineMonth, cfg.cac.bnDeadlineDay);

  const cacBody = isEditingOrIncomplete('cac') ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 14 }}>
      <div>
        <label style={labelStyle}>C1. Have you filed your CAC Annual Return for {workflowState.taxYear}?</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(
            [
              { id: 'yes', label: 'Yes - Upload Proof' },
              { id: 'no', label: 'No - Show Checklist & Reminder' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onUpdateState((s) => ({ ...s, cac: { ...s.cac, alreadyFiledThisYear: opt.id } }))}
              style={chipBtnStyle(cac.alreadyFiledThisYear === opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            onUpdateState((s) => ({ ...s, cac: { ...s.cac, completed: true } }));
            setEditing((e) => ({ ...e, cac: false }));
          }}
        >
          Save CAC Status
        </Button>
      </div>
    </div>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 14 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
        <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>AUTHORITY</div>
          <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>CAC (post.cac.gov.ng)</div>
        </div>
        <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>STATUTORY DEADLINE</div>
          <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 2 }}>
            {cac.entityKind === 'ltd'
              ? `Within ${cfg.cac.ltdDaysAfterAgm} days of AGM`
              : `Jan 1 – ${cacBnDeadline.label} (${formatCountdownLabel(cacBnDeadline.daysLeft)})`}
          </div>
        </div>
      </div>

      {cac.alreadyFiledThisYear === 'yes' ? (
        <div style={{ padding: 12, borderRadius: 10, background: 'rgba(16,185,129,0.09)', border: '1px solid rgba(16,185,129,0.3)', fontSize: 12.5 }}>
          <strong style={{ color: '#10b981' }}>Filed for {workflowState.taxYear}:</strong> Upload your CAC acknowledgement receipt to your Tax Vault and next year's reminder is automatically set.
        </div>
      ) : (
        <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', fontSize: 12.5, color: 'var(--text-secondary)' }}>
          Keep your CAC status <strong>ACTIVE</strong> by filing your annual return on <strong>post.cac.gov.ng</strong> using your auto-prepared turnover &amp; net profit summary.
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <Button variant="secondary" size="sm" icon={<ArrowLeft size={13} />} onClick={() => setEditing((e) => ({ ...e, cac: true }))}>
          Back / Edit Answers
        </Button>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="secondary" size="sm" icon={<Upload size={13} />} onClick={() => onRecordProofModal('CAC')}>
            Upload CAC Receipt to Vault
          </Button>
          <Button variant="primary" size="sm" icon={<FileCheck2 size={13} />} onClick={onOpenCacModal}>
            Open CAC Prep Pack &amp; Portal
          </Button>
        </div>
      </div>
    </div>
  );

  if (!expandedCategory) return null;

  const modalTitleMap: Record<TaxWorkflowCategory, string> = {
    pit: 'Personal Income Tax (PIT) - Guided Setup & Filing',
    cit: 'Company Income Tax (CIT) - Guided Setup & Filing',
    vat: `Value Added Tax (VAT - ${cfg.vat.standardRate * 100}%) - Guided Setup`,
    wht: 'Withholding Tax (WHT) - Guided Setup & Remittance',
    paye: 'Monthly PAYE & Annual Form H1 - Guided Setup',
    cac: 'CAC Annual Returns - Guided Setup & Checklist',
  };

  const activeBodyMap: Record<TaxWorkflowCategory, React.ReactNode> = {
    pit: pitBody,
    cit: citBody,
    vat: vatBody,
    wht: whtBody,
    paye: payeBody,
    cac: cacBody,
  };

  return (
    <Modal
      open={!!expandedCategory}
      onClose={() => onExpandCategory(null)}
      title={modalTitleMap[expandedCategory]}
      size="lg"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {workflowState.recommendationReasons[expandedCategory] && (
          <div
            style={{
              padding: '9px 12px',
              borderRadius: 10,
              background: 'rgba(124,58,237,0.08)',
              border: '1px solid rgba(124,58,237,0.22)',
              fontSize: 12,
              color: 'var(--text-secondary)',
            }}
          >
            <strong style={{ color: 'var(--accent-light)' }}>Why this applies:</strong>{' '}
            {workflowState.recommendationReasons[expandedCategory]}
          </div>
        )}

        {activeBodyMap[expandedCategory]}

        {/* Subtle Compliance Disclaimer */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 12px',
            borderRadius: 10,
            background: 'var(--bg-elevated)',
            border: '1px solid var(--bg-border)',
            fontSize: 11.5,
            color: 'var(--text-muted)',
            marginTop: 4,
          }}
        >
          <Info size={14} style={{ flexShrink: 0 }} />
          <span>
            RovaFlow prepares guided schedules and packs under {cfg.lawReference}; review figures or share with a licensed accountant/auditor before final submission.
          </span>
        </div>
      </div>
    </Modal>
  );
}
