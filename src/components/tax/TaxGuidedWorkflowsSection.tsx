import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  ExternalLink,
  FileCheck2,
  FileSpreadsheet,
  Info,
  Landmark,
  Receipt,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
} from 'lucide-react';
import Button from '../ui/Button';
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
  type PitIncomeSource,
  type PitPassiveType,
  type PitPayerType,
  type PitReliefType,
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

export default function TaxGuidedWorkflowsSection({
  workflowState,
  onUpdateState,
  expandedCategory,
  onExpandCategory,
  metrics,
  onOpenPitWizard,
  onOpenCitWizard,
  onOpenVatModal,
  onOpenWhtModal,
  onOpenCacModal,
  onOpenPayroll,
  onOpenTransactions,
  onExportPaye,
  onOpenPortal,
  onRecordProofModal,
}: TaxGuidedWorkflowsSectionProps) {
  const cfg = getActiveTaxYearConfig(workflowState.taxYear);
  const hasFinderRun = Boolean(workflowState.finder?.completed && workflowState.recommendedCategories.length > 0);
  const [editing, setEditing] = useState<Partial<Record<TaxWorkflowCategory, boolean>>>({});

  const isRecommended = (cat: TaxWorkflowCategory) =>
    !hasFinderRun || workflowState.recommendedCategories.includes(cat);

  const isEditingOrIncomplete = (cat: TaxWorkflowCategory) =>
    Boolean(editing[cat]) || !workflowState[cat].completed;

  function renderCategoryShell(
    cat: TaxWorkflowCategory,
    title: string,
    subtitle: string,
    icon: React.ReactNode,
    body: React.ReactNode
  ) {
    const rec = isRecommended(cat);
    const open = expandedCategory === cat;
    const completed = workflowState[cat].completed;
    const reason = workflowState.recommendationReasons[cat];

    return (
      <div
        key={cat}
        id={`tax-workflow-${cat}`}
        style={{
          borderRadius: 14,
          border: `1.5px solid ${
            hasFinderRun && rec
              ? 'var(--accent-primary)'
              : completed
              ? 'rgba(16,185,129,0.35)'
              : 'var(--bg-border)'
          }`,
          background: 'var(--bg-surface)',
          opacity: hasFinderRun && !rec ? 0.72 : 1,
          transition: 'all 0.2s ease',
          overflow: 'hidden',
        }}
      >
        <button
          type="button"
          onClick={() => onExpandCategory(open ? null : cat)}
          style={{
            width: '100%',
            padding: '14px 16px',
            background: 'transparent',
            border: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            cursor: 'pointer',
            textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: hasFinderRun && rec ? 'rgba(124,58,237,0.14)' : 'var(--bg-elevated)',
                color: hasFinderRun && rec ? 'var(--accent-light)' : 'var(--text-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {icon}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 14.5, fontWeight: 800, color: 'var(--text-primary)' }}>{title}</span>
                {hasFinderRun && rec && (
                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: 999,
                      fontSize: 10.5,
                      fontWeight: 700,
                      background: 'rgba(124,58,237,0.16)',
                      color: 'var(--accent-light)',
                      border: '1px solid rgba(124,58,237,0.35)',
                    }}
                  >
                    Recommended for You
                  </span>
                )}
                {hasFinderRun && !rec && (
                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: 999,
                      fontSize: 10.5,
                      fontWeight: 600,
                      background: 'var(--bg-elevated)',
                      color: 'var(--text-muted)',
                      border: '1px solid var(--bg-border)',
                    }}
                  >
                    Likely Not Required
                  </span>
                )}
                {completed && (
                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: 999,
                      fontSize: 10.5,
                      fontWeight: 700,
                      background: 'rgba(16,185,129,0.14)',
                      color: '#10b981',
                    }}
                  >
                    Workspace Ready
                  </span>
                )}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                {reason || subtitle}
              </div>
            </div>
          </div>
          <div style={{ color: 'var(--text-muted)', flexShrink: 0 }}>
            {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </div>
        </button>

        {open && (
          <div style={{ padding: '0 16px 16px', borderTop: '1px solid var(--bg-border)' }}>
            {body}
          </div>
        )}
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // SECTION A: PERSONAL INCOME TAX (PIT — State IRS, Due March 31)
  // ═══════════════════════════════════════════════════════════════════════════
  const pit = workflowState.pit;
  const pitStateInfo = resolveStateTaxGuide(pit.state);
  const pitDeadline = getNextAnnualDeadline(cfg.pit.annualDeadlineMonth, cfg.pit.annualDeadlineDay);
  const pitHasSalary = pit.incomeSources.includes('salary');
  const pitHasBusiness = pit.incomeSources.includes('business');
  const pitHasFreelance = pit.incomeSources.includes('freelance');
  const pitHasPartnership = pit.incomeSources.includes('partnership');
  const pitHasPassive = pit.incomeSources.includes('passive');
  const pitHasFounder = pit.incomeSources.includes('ltd_founder');
  const pitShowQ4 = pitHasBusiness || pitHasFreelance || pitHasPartnership;

  const pitRentRelief = pit.reliefs.includes('rent')
    ? Math.min(cfg.pit.rentReliefCap, (Number(pit.annualRentPaid) || 0) * cfg.pit.rentReliefRate)
    : 0;
  const pitShareMultiplier = pitHasPartnership ? Math.min(100, Math.max(1, Number(pit.partnershipSharePct) || 50)) / 100 : 1;
  const pitBaseProfit = Math.max(0, metrics.netProfit) * pitShareMultiplier;
  const pitChargeable = Math.max(0, pitBaseProfit - pitRentRelief);
  const pitEstimatedTax = pitChargeable <= cfg.pit.exemptThreshold ? 0 : computeProgressivePit(pitChargeable, cfg);
  const pitIsNil = pitEstimatedTax === 0;

  const pitScenarios: string[] = [];
  if (pitHasBusiness && pit.isBusinessRegisteredBn === 'yes') pitScenarios.push('Business Name (BN) Form A + CAC Reminder');
  if (pitHasSalary && pitHasBusiness) pitScenarios.push('Consolidated 9-to-5 + Business Form A (PAYE Credit Applied)');
  if (pitHasSalary && !pitHasBusiness && !pitHasFreelance && !pitHasPartnership && !pitHasFounder) pitScenarios.push('Pure 9-to-5 PAYE Reconciliation for TCC');
  if (pitHasFreelance) pitScenarios.push(pit.earnedForeignCurrency === 'yes' ? 'Freelancer / Creator + FX-to-Naira Log & Foreign Tax Credit' : 'Freelancer / Creator Income & Work-Expense Ledger');
  if (pitHasBusiness && pit.isBusinessRegisteredBn === 'no') pitScenarios.push(pitIsNil ? `Unregistered Micro-Vendor (≤ ₦${(cfg.pit.exemptThreshold / 1000).toLocaleString()}k — Nil PIT Return)` : 'Unregistered Vendor — Standard Form A');
  if (pitHasPartnership) pitScenarios.push(`Partnership Information Return (${pit.partnershipSharePct || 50}% Share to Form A)`);
  if (pitHasPassive) pitScenarios.push('Passive / Mixed Income (Final-WHT Dividends/Interest Exempt + Rent/CGT Schedules)');
  if (pitHasFounder) pitScenarios.push('LTD Founder Personal Form A (Separate from Company CIT)');
  if (pit.paysOthers.includes('salaried_staff')) pitScenarios.push('PAYE Section Activated (Monthly 10th + Jan 31 Form H1)');

  const pitBody = isEditingOrIncomplete('pit') ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 14 }}>
      <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent-light)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
        Quick Setup Questions · Step 1 of 2
      </div>

      {/* Q1 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
        <div>
          <label style={labelStyle}>Q1. Which Nigerian state did you live in for most of this tax year?</label>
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
          <label style={labelStyle}>Do you have your State Payer ID / TIN?</label>
          <div style={{ display: 'flex', gap: 6 }}>
            {(['yes', 'no'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onUpdateState((s) => ({ ...s, pit: { ...s.pit, hasPayerId: v } }))}
                style={{ ...chipBtnStyle(pit.hasPayerId === v), flex: 1, textAlign: 'center' }}
              >
                {v === 'yes' ? 'Yes — I have it' : 'No — Need Payer ID'}
              </button>
            ))}
          </div>
        </div>
        {pit.hasPayerId === 'yes' && (
          <div>
            <label style={labelStyle}>State Payer ID / TIN</label>
            <input
              value={pit.payerId}
              onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, payerId: e.target.value } }))}
              placeholder="e.g. N-1234567 or TIN"
              style={inputStyle}
            />
          </div>
        )}
      </div>

      {/* Q2 */}
      <div>
        <label style={labelStyle}>Q2. How did you earn money this year? (Select all that apply)</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 8 }}>
          {(
            [
              { id: 'salary', label: 'A. Salaried 9-to-5 job' },
              { id: 'business', label: 'B. Own business / trading (BN or unregistered)' },
              { id: 'freelance', label: 'C. Freelancing, remote work, consulting, or creator' },
              { id: 'partnership', label: 'D. Partnership / co-owned business (non-LTD)' },
              { id: 'passive', label: 'E. Passive / investment (Rent, Dividends, Crypto/Assets)' },
              { id: 'ltd_founder', label: 'F. Salary or dividends from my own LTD' },
            ] as Array<{ id: PitIncomeSource; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() =>
                onUpdateState((s) => ({
                  ...s,
                  pit: { ...s.pit, incomeSources: toggleInArray(s.pit.incomeSources, opt.id) },
                }))
              }
              style={chipBtnStyle(pit.incomeSources.includes(opt.id))}
            >
              {pit.incomeSources.includes(opt.id) ? '✓ ' : ''}{opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Q3 Conditional */}
      {(pitHasBusiness || pitHasFreelance || pitHasPartnership || pitHasPassive || pitHasSalary || pitHasFounder) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>Q3. Follow-up details for your selected income</div>
          {pitHasBusiness && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
              <div>
                <label style={labelStyle}>Q3a. Is your business registered with CAC as a Business Name?</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  {(['yes', 'no'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => onUpdateState((s) => ({ ...s, pit: { ...s.pit, isBusinessRegisteredBn: v } }))}
                      style={{ ...chipBtnStyle(pit.isBusinessRegisteredBn === v), flex: 1, textAlign: 'center' }}
                    >
                      {v === 'yes' ? 'Yes (BN)' : 'No (Unregistered)'}
                    </button>
                  ))}
                </div>
              </div>
              {pit.isBusinessRegisteredBn === 'yes' && (
                <div>
                  <label style={labelStyle}>CAC BN Number</label>
                  <input
                    value={pit.bnNumber}
                    onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, bnNumber: e.target.value } }))}
                    placeholder="e.g. BN 3492018"
                    style={inputStyle}
                  />
                </div>
              )}
            </div>
          )}

          {pitHasFreelance && (
            <div>
              <label style={labelStyle}>Q3b. Did you earn in foreign currency (USD/GBP/EUR) or pay tax abroad?</label>
              <div style={{ display: 'flex', gap: 6, maxWidth: 260 }}>
                {(['yes', 'no'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => onUpdateState((s) => ({ ...s, pit: { ...s.pit, earnedForeignCurrency: v } }))}
                    style={{ ...chipBtnStyle(pit.earnedForeignCurrency === v), flex: 1, textAlign: 'center' }}
                  >
                    {v === 'yes' ? 'Yes' : 'No'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {pitHasPartnership && (
            <div style={{ maxWidth: 240 }}>
              <label style={labelStyle}>Q3c. What is your profit-sharing percentage (%)?</label>
              <input
                type="number"
                min="1"
                max="100"
                value={pit.partnershipSharePct}
                onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, partnershipSharePct: e.target.value } }))}
                style={inputStyle}
              />
            </div>
          )}

          {pitHasPassive && (
            <div>
              <label style={labelStyle}>Q3d. Which passive income types?</label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {(
                  [
                    { id: 'dividends_interest', label: 'Dividends / Bank Interest (Final WHT)' },
                    { id: 'rental', label: 'Rental Income' },
                    { id: 'capital_gains', label: 'Property / Shares / Crypto Disposal' },
                  ] as Array<{ id: PitPassiveType; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      onUpdateState((s) => ({
                        ...s,
                        pit: { ...s.pit, passiveTypes: toggleInArray(s.pit.passiveTypes, opt.id) },
                      }))
                    }
                    style={chipBtnStyle(pit.passiveTypes.includes(opt.id))}
                  >
                    {pit.passiveTypes.includes(opt.id) ? '✓ ' : ''}{opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(pitHasSalary || pitHasFounder) && (
            <div>
              <label style={labelStyle}>Q3e. Did your employer or company already deduct monthly PAYE?</label>
              <div style={{ display: 'flex', gap: 6, maxWidth: 260 }}>
                {(['yes', 'no'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => onUpdateState((s) => ({ ...s, pit: { ...s.pit, employerDeductedPaye: v } }))}
                    style={{ ...chipBtnStyle(pit.employerDeductedPaye === v), flex: 1, textAlign: 'center' }}
                  >
                    {v === 'yes' ? 'Yes' : 'No'}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Q4 (only if B, C, or D) */}
      {pitShowQ4 && (
        <div>
          <label style={labelStyle}>Q4. Do you pay salaried staff or regular contractors/vendors?</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(
              [
                { id: 'salaried_staff', label: 'Salaried Staff' },
                { id: 'contractors_vendors', label: 'Contractors / Vendors' },
                { id: 'neither', label: 'Neither' },
              ] as Array<{ id: PitPayerType; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  onUpdateState((s) => ({
                    ...s,
                    pit: { ...s.pit, paysOthers: toggleInArray(s.pit.paysOthers, opt.id, 'neither') },
                  }))
                }
                style={chipBtnStyle(pit.paysOthers.includes(opt.id))}
              >
                {pit.paysOthers.includes(opt.id) ? '✓ ' : ''}{opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Q5 */}
      <div>
        <label style={labelStyle}>Q5. Which personal reliefs or credits apply?</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {(
            [
              { id: 'rent', label: 'Personal Rent Paid' },
              { id: 'pension_nhf_nhis', label: 'Pension / NHF / NHIS / Life Assurance' },
              { id: 'wht_credits', label: 'Client WHT Credit Notes' },
              { id: 'none', label: 'None' },
            ] as Array<{ id: PitReliefType; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() =>
                onUpdateState((s) => ({
                  ...s,
                  pit: { ...s.pit, reliefs: toggleInArray(s.pit.reliefs, opt.id, 'none') },
                }))
              }
              style={chipBtnStyle(pit.reliefs.includes(opt.id))}
            >
              {pit.reliefs.includes(opt.id) ? '✓ ' : ''}{opt.label}
            </button>
          ))}
        </div>
        {pit.reliefs.includes('rent') && (
          <div style={{ marginTop: 8, maxWidth: 280 }}>
            <label style={labelStyle}>Annual Rent Paid (₦) — 20% relief capped at {formatCurrency(cfg.pit.rentReliefCap)}</label>
            <input
              type="number"
              min="0"
              placeholder="e.g. 1500000"
              value={pit.annualRentPaid}
              onChange={(e) => onUpdateState((s) => ({ ...s, pit: { ...s.pit, annualRentPaid: e.target.value } }))}
              style={inputStyle}
            />
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 8 }}>
        <Button
          variant="primary"
          size="sm"
          icon={<Sparkles size={13} />}
          onClick={() => {
            onUpdateState((s) => {
              const nextRecs = [...s.recommendedCategories];
              if (s.pit.paysOthers.includes('salaried_staff') && !nextRecs.includes('paye')) nextRecs.push('paye');
              if (s.pit.isBusinessRegisteredBn === 'yes' && !nextRecs.includes('cac')) nextRecs.push('cac');
              return {
                ...s,
                recommendedCategories: nextRecs,
                pit: { ...s.pit, completed: true },
              };
            });
            setEditing((e) => ({ ...e, pit: false }));
          }}
        >
          Build My PIT Action Workspace
        </Button>
      </div>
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

      {/* Active Scenario Badges */}
      {pitScenarios.length > 0 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {pitScenarios.map((sc) => (
            <span
              key={sc}
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 11.5,
                fontWeight: 600,
                background: 'rgba(124,58,237,0.12)',
                color: 'var(--accent-light)',
                border: '1px solid rgba(124,58,237,0.28)',
              }}
            >
              {sc}
            </span>
          ))}
        </div>
      )}

      {/* Pre-Flight & Required Documents Checklist */}
      <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', fontSize: 12.5 }}>
        <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>Required Documents &amp; Pre-Flight Checklist</div>
        <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
          {pit.hasPayerId === 'no' && (
            <li style={{ color: '#f59e0b', fontWeight: 600 }}>
              Action Needed: Register for your {pitStateInfo.authorityCode} State Payer ID / TIN before filing.
            </li>
          )}
          {metrics.uncategorizedCount > 0 && (
            <li style={{ color: '#f59e0b', fontWeight: 600 }}>
              Pre-Flight Check: {metrics.uncategorizedCount} uncategorized/suspense transaction(s) in your ledger — clear them first.
            </li>
          )}
          <li>Consolidated Form A Income &amp; Allowable Expense Summary (Chargeable: {formatCurrency(pitChargeable)}).</li>
          {(pitHasSalary || pitHasFounder) && pit.employerDeductedPaye === 'yes' && (
            <li>Upload Employer PAYE Tax Deduction Card / Payslips to claim PAYE credit already paid.</li>
          )}
          {pitHasFreelance && pit.earnedForeignCurrency === 'yes' && (
            <li>Attach FX-to-Naira Conversion Log &amp; any Foreign Tax Credit receipts.</li>
          )}
          {pitHasPassive && pit.passiveTypes.includes('dividends_interest') && (
            <li>Dividends &amp; Bank Interest (Final WHT) tagged as Exempt from extra PIT.</li>
          )}
          {pit.reliefs.includes('rent') && (
            <li>Tenancy agreement / rent receipt (Rent Relief applied: {formatCurrency(pitRentRelief)}).</li>
          )}
        </ul>
      </div>

      {/* Primary Action Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <Button variant="secondary" size="sm" icon={<Edit3 size={13} />} onClick={() => setEditing((e) => ({ ...e, pit: true }))}>
          Edit Answers
        </Button>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {metrics.uncategorizedCount > 0 && (
            <Button variant="secondary" size="sm" icon={<AlertTriangle size={13} />} onClick={onOpenTransactions}>
              Clear Uncategorized ({metrics.uncategorizedCount})
            </Button>
          )}
          <Button variant="secondary" size="sm" icon={<ExternalLink size={13} />} onClick={() => onOpenPortal('pit', pit.state)}>
            View {pitStateInfo.authorityCode} Filing Steps
          </Button>
          <Button variant="secondary" size="sm" icon={<Upload size={13} />} onClick={() => onRecordProofModal('PIT')}>
            Upload Receipt &amp; Mark Filed
          </Button>
          <Button variant="primary" size="sm" icon={<FileSpreadsheet size={13} />} onClick={onOpenPitWizard}>
            {pitIsNil ? 'Generate Nil PIT Pack' : 'Generate Form A Pack'}
          </Button>
        </div>
      </div>
    </div>
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // SECTION B: COMPANY INCOME TAX (CIT — NRS / TaxPro Max)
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
                { id: 'no', label: 'No — Charitable Only' },
                { id: 'yes', label: 'Yes — Has Commercial Arm' },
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
                { id: 'yes', label: 'Yes — Active' },
                { id: 'no', label: 'No — Dormant' },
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
            <label style={labelStyle}>Q4. Which apply this year? (Multi-select)</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'fixed_assets', label: 'Fixed Assets owned/bought/disposed' },
                  { id: 'wht_deducted', label: 'Customers deducted WHT' },
                  { id: 'prior_losses_ca', label: 'Prior tax losses / unutilized CA / advance CIT paid' },
                  { id: 'none', label: 'None' },
                ] as Array<{ id: CitSpecialItem; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdateState((s) => ({
                      ...s,
                      cit: { ...s.cit, specialItems: toggleInArray(s.cit.specialItems, opt.id, 'none') },
                    }))
                  }
                  style={chipBtnStyle(cit.specialItems.includes(opt.id))}
                >
                  {cit.specialItems.includes(opt.id) ? '✓ ' : ''}{opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label style={labelStyle}>Q5. Who does the company pay? (Multi-select)</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'salaried_employees', label: 'Salaried employees' },
                  { id: 'founders_directors', label: 'Founders/Directors taking salary or dividends' },
                  { id: 'contractors_suppliers', label: 'Contractors, suppliers, or landlords' },
                  { id: 'none', label: 'None' },
                ] as Array<{ id: CitPayerType; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdateState((s) => ({
                      ...s,
                      cit: { ...s.cit, paysOthers: toggleInArray(s.cit.paysOthers, opt.id, 'none') },
                    }))
                  }
                  style={chipBtnStyle(cit.paysOthers.includes(opt.id))}
                >
                  {cit.paysOthers.includes(opt.id) ? '✓ ' : ''}{opt.label}
                </button>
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
          icon={<Sparkles size={13} />}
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
          ? 'NGO Charitable-Only — Exempt NRS Annual Return (Income & Expenditure)'
          : isNgo
          ? 'NGO with Commercial Arm — Separate Charitable Fund (Exempt) vs. Commercial Profit (CIT)'
          : isDormant
          ? 'Dormant LTD — Statement of Affairs + Nil CIT Return Required'
          : isSmallLtd
          ? `Small Company — 0% CIT & Audit Exempt (Turnover ≤ ₦${cfg.cit.smallCompanyTurnoverCeiling / 1_000_000}M & Fixed Assets ≤ ₦${cfg.cit.smallCompanyFixedAssetsCeiling / 1_000_000}M)`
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
        <Button variant="secondary" size="sm" icon={<Edit3 size={13} />} onClick={() => setEditing((e) => ({ ...e, cit: true }))}>
          Edit Answers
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
  // SECTION C: VAT (NRS — Due 21st Monthly)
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
                { id: 'no', label: `No — All ${cfg.vat.standardRate * 100}%` },
                { id: 'yes', label: 'Yes — Mixed / Exempt' },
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
        <Button variant="secondary" size="sm" icon={<Edit3 size={13} />} onClick={() => setEditing((e) => ({ ...e, vat: true }))}>
          Edit Answers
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
  // SECTION D: WHT REMITTANCE (NRS / SIRS — Due 21st Monthly)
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
          <label style={labelStyle}>W2. Vendor types paid (auto-splits remittance authority)</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(
              [
                { id: 'ltd', label: 'Limited Companies (LTD + TIN → NRS)' },
                { id: 'individual_bn', label: 'Individuals / Business Names (BN + TIN → SIRS)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  onUpdateState((s) => ({
                    ...s,
                    wht: { ...s.wht, vendorTypes: toggleInArray(s.wht.vendorTypes, opt.id) },
                  }))
                }
                style={chipBtnStyle(wht.vendorTypes.includes(opt.id))}
              >
                {wht.vendorTypes.includes(opt.id) ? '✓ ' : ''}{opt.label}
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
        <Button variant="secondary" size="sm" icon={<Edit3 size={13} />} onClick={() => setEditing((e) => ({ ...e, wht: true }))}>
          Edit Answers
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
  // SECTION E: MONTHLY PAYE & ANNUAL FORM H1 (SIRS — 10th Monthly / Jan 31)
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
        <Button variant="secondary" size="sm" icon={<Edit3 size={13} />} onClick={() => setEditing((e) => ({ ...e, paye: true }))}>
          Edit Answers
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
              { id: 'yes', label: 'Yes — Upload Proof' },
              { id: 'no', label: 'No — Show Checklist & Reminder' },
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
        <Button variant="secondary" size="sm" icon={<Edit3 size={13} />} onClick={() => setEditing((e) => ({ ...e, cac: true }))}>
          Edit Answers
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
            Guided Tax Workflows ({workflowState.taxYear} · {cfg.lawReference})
          </h2>
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', margin: '2px 0 0' }}>
            Answer quick setup questions inside any category below to unlock your tailored filing pack, deadlines, and portal steps.
          </p>
        </div>
        {hasFinderRun && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, color: '#10b981' }}>
            <CheckCircle2 size={14} /> {workflowState.recommendedCategories.length} recommended filing(s) highlighted
          </span>
        )}
      </div>

      {renderCategoryShell(
        'pit',
        'Personal Income Tax (PIT)',
        `State IRS · Due ${cfg.pit.annualDeadlineLabel} annually (Form A)`,
        <Users size={18} />,
        pitBody
      )}

      {renderCategoryShell(
        'cit',
        'Company Income Tax (CIT)',
        `NRS / TaxPro Max · ${cfg.cit.monthsPostFyEnd} months post FY-end (0% Small Co. / ${Math.round(cfg.cit.standardRate * 100)}% Standard)`,
        <Building2 size={18} />,
        citBody
      )}

      {renderCategoryShell(
        'vat',
        `Value Added Tax (VAT — ${cfg.vat.standardRate * 100}%)`,
        `NRS · Due ${cfg.vat.monthlyDeadlineDay}st of every month`,
        <Receipt size={18} />,
        vatBody
      )}

      {renderCategoryShell(
        'wht',
        'Withholding Tax (WHT Remittance)',
        `NRS (LTD) / SIRS (Ind & BN) · Due ${cfg.wht.monthlyDeadlineDay}st monthly`,
        <Landmark size={18} />,
        whtBody
      )}

      {renderCategoryShell(
        'paye',
        'Monthly PAYE & Annual Form H1',
        `State IRS · Monthly ${cfg.paye.monthlyDeadlineDay}th & Annual ${cfg.paye.formH1Label}`,
        <Calendar size={18} />,
        payeBody
      )}

      {renderCategoryShell(
        'cac',
        'CAC Annual Returns (Separate from Tax)',
        `Corporate Affairs Commission · BN by ${cfg.cac.bnDeadlineLabel} / LTD within ${cfg.cac.ltdDaysAfterAgm}d of AGM`,
        <ShieldCheck size={18} />,
        cacBody
      )}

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
        }}
      >
        <Info size={14} style={{ flexShrink: 0 }} />
        <span>
          RovaFlow prepares guided schedules and packs under {cfg.lawReference}; review figures or share with a licensed accountant/auditor before final submission.
        </span>
      </div>
    </div>
  );
}
