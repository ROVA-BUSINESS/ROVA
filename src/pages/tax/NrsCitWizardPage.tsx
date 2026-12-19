import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, AlertTriangle, HelpCircle, FileSpreadsheet, Edit2, CheckCircle2, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { useRovaTaxFlow } from './useRovaTaxFlow';
import { TaxIntakeFlow } from '../../components/tax/TaxIntakeFlow';
import type { FinancialStatementModel } from '../../lib/financialStatementEngine';
import { generateFinancialStatementsWorkbookBytes } from '../../lib/financialWorkbookExport';
import { AssetEntryCard } from '../../components/tax/AssetEntryCard';
import { ChipSelect } from '../../components/tax/ChipSelect';
import { ChipSelectAmount } from '../../components/tax/ChipSelectAmount';
import { GateBlock } from '../../components/tax/GateBlock';
import { TaxTooltip } from '../../components/tax/TaxTooltip';
import { LiveLedgerSidebar } from '../../components/tax/LiveLedgerSidebar';
import { populateCitExcel } from '../../lib/citExcelExport';
import type { Sector } from '../../types/rovaTaxFlow';

const STAGES = [
  { id: 'fixed_assets', label: 'Capital allowance', title: 'Fixed assets' },
  { id: 'mne_cfc', label: 'Group structure', title: 'MNE / CFC check' },
  { id: 'year', label: 'Filing period', title: 'Year of assessment' },
  { id: 'sector', label: 'Classification', title: 'Business sector' },
  { id: 'revenue', label: 'Added — confirmed', title: 'Revenue' },
  { id: 'cost_of_sales', label: 'Direct cost', title: 'Cost of sales' },
  { id: 'pnl', label: 'Computed', title: 'Profit or Loss' },
  { id: 'sfp', label: 'Balance sheet', title: 'Statement of Financial Position' },
  { id: 'adjustment', label: 'Add-backs & deductions', title: 'Profit adjustment' },
  { id: 'other_income', label: 'Select any applicable', title: 'Other income' },
  { id: 'admin', label: 'Select any applicable', title: 'Administrative expense' },
  { id: 'done', label: 'Review & sign', title: 'Done' }
];

const SECTORS: Sector[] = [
  'MANUFACTURING', 'AGRICULTURE FORESTRY & FISHING', 'MINING & QUARRY', 'ELECTRICITY',
  'WATER SUPPLY SEWERAGE & WASTE MANAGEMENT', 'CONSTRUCTION', 'WHOLESALE AND RETAIL TRADE',
  'TRANSPORTATION AND HAULAGE', 'ACCOMMODATION AND FOOD SERVICE ACTIVITIES', 'COMMUNICATION & INFORMATION',
  'BANKS & OTHER FINANCIAL ACTIVITIES', 'INSURANCE ACTIVITIES', 'REAL ESTATE ACTIVITIES',
  'PROFESSIONAL SCIENTIFIC AND TECHNICAL ACTIVITIES', 'ADMINISTRATIVE AND SUPPORT ACTIVITIES',
  'EDUCATION', 'OIL AND GAS', 'NGOs NFPOs RELIGIOUS INSTITUTIONS', 'ART ENTERTAINMENT AND RECREATION',
  'DIGITAL AND VIRTUAL ASSETS', 'Others'
];

const ADMIN_EXPENSE_OPTIONS = [
  'Salary and Wages',
  'Employee Benefit Expenses',
  'Directors Emoluments',
  'Directors expenses',
  'Staff Allowances',
  'Staff Loan written off',
  'Staff Gratuity',
  'Pension and Gratuity',
  'Other staff & related Cost',
  'depreciation',
  'Amortisation of intangible assets',
  'Government and regulatory costs',
  'Advertisement & Promotion',
  'Bad Debt written off',
  'Bank charges',
  'Interest Expense',
  'Rooms/ Accomodation cost',
  'Audit fees',
  'Donations',
  'Entertainment expenses',
  'Postages',
  'Fuel expenses',
  'Generator expenses',
  'Head office cost',
  'Internet Cost',
  'Loss on sale of property, plants and equipments',
  'Medical Expenses',
  'Newspaper & Periodicals',
  'Outsourcing Services expenses',
  'Rates',
  'Rent & Rates',
  'Repairs and Maintenance',
  'Research cost',
  'Security expenses',
  'Selling & Distribution Expenses',
  'Service Charge',
  'Public Relation',
  'Publication Cost',
  'Permits',
  'Telephone',
  'Trade fairs & exhibitions',
  'Training and Development',
  'Transport of supplies',
  'Utilities',
  'Website Design & Maintenance',
  'Software maintenance',
  'Cleaning & Janitory Services',
  'Corporate promotion',
  'Freight & Transport Expenses',
  'Subscription & Dues',
  'Sponsorship',
  'Stationeries expenses',
  'other professional fees',
  'Fines',
  'penalties',
  'AMCON charges',
  'Realized foreign exchange loss',
  'Corporate Social Responsibilities',
  'Royalties',
  'Electricity & Power',
  'PMS',
  'Health, safety and environmental expenses',
  'Licences & leases charges',
  'Other statutory charges & levies',
  'AGO-Diesel',
  'Travel Expenses',
  'Others'
];

const OTHER_INCOME_OPTIONS = [
  'Commision Income',
  'Interest Income',
  'Lease Income-Finance',
  'Rental Income',
  'Dividend Income',
  'Profit from disposal of investment in subsidiary income',
  'Decrease in provision',
  'Gain on sale of asset',
  'Non-taxable revenue',
  'Realized foreign exchange gain',
  'Unrealized foreign exchange gain',
  'Bad debt recovered',
  'Other investment income',
  'Others'
];

export default function NrsCitWizardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { state, computed, updateState, hydrateState, exportForFiling } = useRovaTaxFlow();
  const [showIntake, setShowIntake] = useState<boolean>(() => {
    try {
      const saved = sessionStorage.getItem('rova_cit_wizard_meta');
      if (saved) return JSON.parse(saved).showIntake ?? true;
    } catch {}
    return true;
  });
  const [fsModel, setFsModel] = useState<FinancialStatementModel | null>(null);
  const [currentStep, setCurrentStep] = useState<number>(() => {
    try {
      const saved = sessionStorage.getItem('rova_cit_wizard_meta');
      if (saved) {
        const parsed = Number(JSON.parse(saved).currentStep);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed < STAGES.length) {
          return parsed;
        }
      }
    } catch {}
    return 0;
  });
  const [exportFileName, setExportFileName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    try {
      sessionStorage.setItem('rova_cit_wizard_meta', JSON.stringify({ showIntake, currentStep }));
      sessionStorage.setItem('rova_cit_wizard_state', JSON.stringify(state));
    } catch {}
  }, [showIntake, currentStep, state]);

  useEffect(() => {
    try {
      const savedState = sessionStorage.getItem('rova_cit_wizard_state');
      if (savedState) {
        const parsed = JSON.parse(savedState);
        if (parsed && (parsed.revenue || parsed.assets?.length || parsed.sector)) {
          hydrateState(parsed);
        }
      }
    } catch {}
  }, [hydrateState]);

  const stage = STAGES[currentStep];

  const handleNext = () => {
    if (currentStep < STAGES.length - 1) {
      setCurrentStep(s => s + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(s => s - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const mneCfcFlagged = state.mneCfc.isMNE === true || state.mneCfc.isCFC === true;

  const renderStepContent = () => {
    switch (stage.id) {
      case 'fixed_assets':
        return (
          <div>
            {/* Gate question */}
            <div style={{ marginBottom: 24 }}>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: 6, fontSize: 15 }}>
                Do you have new additional fixed assets for the year?
              </label>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14 }}>
                (buildings, machinery, vehicles, computer hardware, etc.)
              </p>
              <ChipSelect
                isMulti={false}
                options={['Yes', 'No']}
                selectedOptions={
                  (state.hasFixedAssets === true || state.hasNewFixedAssets === true) ? ['Yes'] : (state.hasFixedAssets === false || state.hasNewFixedAssets === false) ? ['No'] : []
                }
                onChange={([val]) => {
                  const hasAssets = val === 'Yes';
                  updateState(prev => ({
                    ...prev,
                    hasFixedAssets: hasAssets,
                    hasNewFixedAssets: hasAssets,
                    assets: hasAssets ? prev.assets : [],
                  }));
                }}
              />
            </div>

            {/* If Yes — show asset entry cards */}
            {(state.hasFixedAssets === true || state.hasNewFixedAssets === true) && (
              <>
                <div style={{ marginBottom: 16 }}>
                  {state.assets.map((asset, idx) => {
                    const calc = computed.assetCalcs[idx];
                    return (
                      <AssetEntryCard
                        key={asset.id}
                        asset={asset}
                        salvageValue={calc?.salvageValue || 0}
                        annualDepreciation={calc?.annualDepreciation || 0}
                        onChange={(updated) => {
                          const newAssets = [...state.assets];
                          newAssets[idx] = updated;
                          updateState(prev => ({ ...prev, assets: newAssets }));
                        }}
                        onRemove={() => {
                          updateState(prev => ({ ...prev, assets: prev.assets.filter(a => a.id !== asset.id) }));
                        }}
                      />
                    );
                  })}
                </div>
                <button
                  onClick={() => {
                    updateState(prev => ({
                      ...prev,
                      assets: [...prev.assets, { id: Date.now().toString(), dateFirstUsed: '', cost: 0, description: '', category: '' }]
                    }));
                  }}
                  style={{
                    padding: '10px 16px', background: 'var(--bg-elevated)', border: '1px dashed var(--bg-border)',
                    borderRadius: 'var(--radius-md)', color: 'var(--text-primary)', fontWeight: 600,
                    cursor: 'pointer', width: '100%'
                  }}
                >
                  + Add another asset
                </button>
                <div style={{ marginTop: 24, padding: 16, background: 'var(--bg-base)', borderRadius: 'var(--radius-md)', border: '1px solid var(--bg-border)' }}>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Total capital allowance: </span>
                  <strong style={{ fontSize: 16, color: 'var(--text-primary)' }}>₦{computed.totalCapitalAllowance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                </div>
              </>
            )}

            {/* If No — confirmation */}
            {(state.hasFixedAssets === false || state.hasNewFixedAssets === false) && (
              <div style={{ padding: 16, background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--bg-border)', display: 'flex', alignItems: 'center', gap: 10 }}>
                <HelpCircle size={16} color="var(--text-muted)" />
                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  No fixed assets to declare. Capital allowance will be ₦0.00. Click <strong>Next</strong> to continue.
                </span>
              </div>
            )}
          </div>
        );

      case 'mne_cfc':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: 12 }}>Are you part of a Multinational Enterprise (MNE) Group?</label>
              <ChipSelect
                isMulti={false}
                options={['Yes', 'No']}
                selectedOptions={state.mneCfc.isMNE === true ? ['Yes'] : state.mneCfc.isMNE === false ? ['No'] : []}
                onChange={([val]) => updateState(prev => ({ ...prev, mneCfc: { ...prev.mneCfc, isMNE: val === 'Yes' } }))}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: 12 }}>Is any of your constituent entities a Controlled Foreign Company (CFC)?</label>
              <ChipSelect
                isMulti={false}
                options={['Yes', 'No']}
                selectedOptions={state.mneCfc.isCFC === true ? ['Yes'] : state.mneCfc.isCFC === false ? ['No'] : []}
                onChange={([val]) => updateState(prev => ({ ...prev, mneCfc: { ...prev.mneCfc, isCFC: val === 'Yes' } }))}
              />
            </div>
            {mneCfcFlagged && (
              <div style={{ padding: 16, background: 'var(--error-dim)', border: '1px solid var(--error-border)', borderRadius: 'var(--radius-md)', color: 'var(--error)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, marginBottom: 8 }}>
                  <AlertTriangle size={18} /> Please consult a tax professional
                </div>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5 }}>
                  This filing path doesn't cover CFC / MNE cases. It is highly recommended that you reach out to a tax professional to complete your filing.
                </p>
              </div>
            )}
          </div>
        );

      case 'year':
        return (
          <div>
            <label style={{ display: 'block', fontWeight: 600, marginBottom: 12 }}>Year of assessment</label>
            <input
              type="text"
              placeholder="e.g. 2026"
              value={state.yearOfAssessment}
              onChange={e => updateState(prev => ({ ...prev, yearOfAssessment: e.target.value }))}
              style={{
                width: '100%', maxWidth: 300, padding: '10px 14px', borderRadius: 'var(--radius-md)',
                border: '1px solid var(--bg-border)', background: 'var(--bg-elevated)', color: 'var(--text-primary)'
              }}
            />
          </div>
        );

      case 'sector': {
        const activeSectors = state.sectors && state.sectors.length > 0
          ? state.sectors
          : (state.sector ? [state.sector] : []);
        return (
          <div>
            <label style={{ display: 'block', fontWeight: 600, marginBottom: 8, fontSize: 16 }}>Business sector(s)</label>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14 }}>
              Select all sectors that apply to your business operations. You can select more than one sector.
            </p>
            <ChipSelect
              isMulti={true}
              options={SECTORS}
              selectedOptions={activeSectors}
              onChange={(vals) => {
                const newSectors = vals as Sector[];
                updateState(prev => ({
                  ...prev,
                  sectors: newSectors,
                  sector: newSectors[0] || '',
                }));
              }}
            />
          </div>
        );
      }

      case 'revenue': {
        const activeSectors = state.sectors && state.sectors.length > 0
          ? state.sectors
          : (state.sector ? [state.sector] : []);
        const isMulti = activeSectors.length > 1;

        return (
          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, marginBottom: 8, fontSize: 16 }}>
              {isMulti ? 'Turnover by Sector' : 'What was your total revenue for the year?'}
              <TaxTooltip term="revenue" size={15} />
            </label>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
              {isMulti
                ? 'Enter the revenue earned under each of your selected sectors. Total revenue is automatically calculated.'
                : 'Enter your total turnover for the accounting year.'}
            </p>

            {isMulti ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 440 }}>
                {activeSectors.map(sec => {
                  const val = state.sectorRevenues?.[sec] ?? '';
                  return (
                    <div
                      key={sec}
                      style={{
                        padding: '12px 14px',
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--bg-border)',
                        borderRadius: 'var(--radius-md)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent-light)' }}>
                        {sec}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 15, color: 'var(--text-muted)' }}>₦</span>
                        <input
                          type="number"
                          placeholder="0.00"
                          value={val}
                          onChange={e => {
                            const num = e.target.value ? Number(e.target.value) : 0;
                            const nextSecRevs = { ...(state.sectorRevenues || {}), [sec]: num };
                            const totalRev = Object.values(nextSecRevs).reduce((a, b) => a + (b || 0), 0);
                            updateState(prev => ({
                              ...prev,
                              sectorRevenues: nextSecRevs,
                              revenue: totalRev,
                            }));
                          }}
                          style={{
                            width: '100%',
                            padding: '8px 12px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--bg-border)',
                            background: 'var(--bg-base)',
                            color: 'var(--text-primary)',
                            fontSize: 14,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '12px 16px',
                    background: 'var(--accent-dim)',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--accent-primary)',
                    fontWeight: 700,
                    fontSize: 14,
                    color: 'var(--text-primary)',
                    marginTop: 4,
                  }}
                >
                  <span>Total Combined Revenue:</span>
                  <span style={{ color: 'var(--accent-light)', fontFamily: 'Space Grotesk, sans-serif' }}>
                    ₦{Number(computed.revenue || state.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 16, color: 'var(--text-muted)' }}>₦</span>
                <input
                  type="number"
                  placeholder="0.00"
                  value={state.revenue === null ? '' : state.revenue}
                  onChange={e => {
                    const rev = e.target.value ? Number(e.target.value) : null;
                    const primarySec = activeSectors[0];
                    updateState(prev => ({
                      ...prev,
                      revenue: rev,
                      sectorRevenues: primarySec ? { [primarySec]: rev || 0 } : {},
                    }));
                  }}
                  style={{
                    width: '100%', maxWidth: 300, padding: '10px 14px', borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--bg-border)', background: 'var(--bg-elevated)', color: 'var(--text-primary)'
                  }}
                />
              </div>
            )}
          </div>
        );
      }

      case 'cost_of_sales':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <GateBlock title="Opening inventory" isOpen tooltipTerm="opening_inventory">
              <ChipSelectAmount
                options={['Raw materials', 'Work in progress', 'Finished goods']}
                value={state.costOfSales.openingInventory}
                onChange={val => updateState(prev => ({ ...prev, costOfSales: { ...prev.costOfSales, openingInventory: val } }))}
              />
            </GateBlock>
            <GateBlock title="Purchases (raw materials / finished goods)" tooltipTerm="purchases">
              <ChipSelectAmount
                options={['Local Purchases', 'Import Purchases', 'Returns Outwards']}
                value={state.costOfSales.purchases}
                onChange={val => updateState(prev => ({ ...prev, costOfSales: { ...prev.costOfSales, purchases: val } }))}
              />
            </GateBlock>
            <GateBlock title="Other direct cost" tooltipTerm="other_direct_cost">
              <ChipSelectAmount
                searchable
                options={[
                  'Direct wages',
                  'Direct expenses',
                  'Carriage Inwards',
                  'Depreciation',
                  'Mining Cost',
                  'Direct construction cost',
                  'Cost of Storage',
                  'Amortisation of intangible assets',
                  'Other Direct costs'
                ]}
                value={state.costOfSales.otherDirectCost}
                onChange={val => updateState(prev => ({ ...prev, costOfSales: { ...prev.costOfSales, otherDirectCost: val } }))}
              />
            </GateBlock>
            <GateBlock title="Factory overheads" tooltipTerm="factory_overheads">
              <ChipSelectAmount
                options={['Factory Rent', 'Factory Rates', 'Fuel and Power', 'Indirect Wages', 'Other Factory Overheads']}
                value={state.costOfSales.factoryOverheads}
                onChange={val => updateState(prev => ({ ...prev, costOfSales: { ...prev.costOfSales, factoryOverheads: val } }))}
              />
            </GateBlock>
            <GateBlock title="Closing inventory (deducted from cost)" tooltipTerm="closing_inventory">
              <ChipSelectAmount
                options={['Raw materials', 'Work In Progress', 'Finished goods']}
                value={state.costOfSales.closingInventory}
                onChange={val => updateState(prev => ({ ...prev, costOfSales: { ...prev.costOfSales, closingInventory: val } }))}
              />
            </GateBlock>

            {/* Live Cost of Sales calculation summary */}
            <div
              style={{
                padding: '16px 18px',
                background: 'var(--bg-elevated)',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--bg-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                fontSize: 13,
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)', marginBottom: 4 }}>
                Cost of Sales Summary:
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                <span>Opening inventory (+)</span>
                <span>₦{computed.openingInventory.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                <span>Purchases (net after returns) (+)</span>
                <span>₦{computed.purchases.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                <span>Other direct costs (+)</span>
                <span>₦{computed.otherDirectCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)' }}>
                <span>Factory overheads (+)</span>
                <span>₦{computed.factoryOverheads.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--error, #ef4444)' }}>
                <span>Closing inventory (deducted) (−)</span>
                <span>−₦{computed.closingInventory.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
              </div>
              <div style={{ height: 1, background: 'var(--bg-border)', margin: '4px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>
                <span>Total Direct Cost (Cost of Sales):</span>
                <span style={{ color: 'var(--accent-light)', fontFamily: 'Space Grotesk, sans-serif' }}>
                  ₦{computed.directCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>
        );

      case 'pnl':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ padding: 12, background: 'var(--accent-dim)', color: 'var(--accent-light)', fontSize: 13, borderRadius: 'var(--radius-md)' }}>
              <HelpCircle size={14} style={{ display: 'inline', marginRight: 6, verticalAlign: 'middle' }} />
              Profit before and after tax are the same figure under the Tax Act 2025.
            </div>
            <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--bg-border)', padding: '16px 24px' }}>
              <PnlRow label="Revenue" value={computed.revenue} />
              <PnlRow label="Direct Cost" value={computed.directCost} isNegative />
              <hr style={{ borderTop: '1px solid var(--bg-border)', borderBottom: 'none', margin: '8px 0' }} />
              <PnlRow label="Gross Profit" value={computed.grossProfit} bold />
              {computed.otherIncomeTotal ? (
                <PnlRow label="Other Income" value={computed.otherIncomeTotal} />
              ) : null}
              <PnlRow label="Administrative expenses" value={computed.adminExpensesTotal} isNegative />
              <hr style={{ borderTop: '1px solid var(--bg-border)', borderBottom: 'none', margin: '8px 0' }} />
              <PnlRow label="Operating Income" value={computed.operatingIncome} bold />
              <PnlRow label="Finance Cost" value={computed.financeCost} isNegative />
              <hr style={{ borderTop: '1px solid var(--bg-border)', borderBottom: 'none', margin: '8px 0' }} />
              <PnlRow label="Operating Profit Before Tax" value={computed.opbt} bold />
              <PnlRow label="Taxation" value={computed.taxation} isNegative />
              <hr style={{ borderTop: '1px solid var(--bg-border)', borderBottom: 'none', margin: '8px 0' }} />
              <PnlRow label="Profit After Tax" value={computed.profitAfterTax} bold />
              <PnlRow label="Other Comprehensive Income" value={computed.oci} />
              <hr style={{ borderTop: '1px solid var(--bg-border)', borderBottom: 'none', margin: '8px 0' }} />
              <PnlRow label="Profit For The Year" value={computed.profitForYear} bold />
            </div>
          </div>
        );

      case 'sfp':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* Non-Current Assets */}
            <div>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 16px 0', color: 'var(--text-primary)', borderBottom: '1px solid var(--bg-border)', paddingBottom: 6 }}>
                Non-Current Assets
              </h3>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, marginBottom: 8, fontSize: 13.5 }}>
                Properties, Plants and Equipment
                <TaxTooltip term="properties, plants and equipment" size={15} />
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                <span style={{ fontSize: 16, color: 'var(--text-muted)' }}>₦</span>
                <input
                  type="number"
                  placeholder="0.00"
                  value={state.sfp.propertiesPlantsEquipment === null ? '' : state.sfp.propertiesPlantsEquipment}
                  onChange={e => updateState(prev => ({ ...prev, sfp: { ...prev.sfp, propertiesPlantsEquipment: e.target.value ? Number(e.target.value) : null } }))}
                  style={{
                    width: '100%', maxWidth: 300, padding: '10px 14px', borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--bg-border)', background: 'var(--bg-elevated)', color: 'var(--text-primary)'
                  }}
                />
              </div>
            </div>
            
            <GateBlock title="Investments">
              <ChipSelectAmount
                options={[
                  'Investment in securities',
                  'Investment in stock and bonds',
                  'Investment in Properties',
                  'Investment in Associate & Joint Ventures',
                  'Investment in Subsidiaries',
                  'Investment in finance lease',
                  'Investment in staff loan',
                  'Investment in digital assets',
                  'Investment in Commodities',
                  'Others'
                ]}
                value={state.sfp.investments}
                onChange={val => updateState(prev => ({ ...prev, sfp: { ...prev.sfp, investments: val } }))}
              />
            </GateBlock>

            <GateBlock title="Intangible assets">
              <ChipSelectAmount
                options={[
                  'Goodwill',
                  'Patent',
                  'Trademarks',
                  'Terminal and service concession rights',
                  'Brands',
                  'Customer relationships',
                  'Right of use',
                  'Copyrights',
                  'Others'
                ]}
                value={state.sfp.intangibleAssets}
                onChange={val => updateState(prev => ({ ...prev, sfp: { ...prev.sfp, intangibleAssets: val } }))}
              />
            </GateBlock>

            <GateBlock title="Other non-current assets">
              <ChipSelectAmount
                searchable
                options={[
                  'Lease-hold Land',
                  'Lease-hold Building',
                  'Building and Real estate lease',
                  'Other leases',
                  'Non-Current Assets Held for Sale',
                  'Contract assets',
                  'Deferred tax asset',
                  'Other financial assets',
                  'Derivative financial instruments',
                  'Long-term borrowings and debts',
                  'Defined Benefits Assets',
                  'Others'
                ]}
                value={state.sfp.otherNonCurrentAssets}
                onChange={val => updateState(prev => ({ ...prev, sfp: { ...prev.sfp, otherNonCurrentAssets: val } }))}
              />
            </GateBlock>

            {/* Current Assets */}
            <div>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: '8px 0 16px 0', color: 'var(--text-primary)', borderBottom: '1px solid var(--bg-border)', paddingBottom: 6 }}>
                Current Assets
              </h3>

              {/* Inventories Section */}
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, marginBottom: 4, fontSize: 13.5 }}>
                  Inventories
                  <TaxTooltip term="inventories" size={15} />
                </label>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                  Total value of inventories held as at end of the financial year
                  {computed.closingInventory > 0 && ` (Closing inventory from Cost of Sales: ₦${computed.closingInventory.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`}
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 16, color: 'var(--text-muted)' }}>₦</span>
                  <input
                    type="number"
                    placeholder="0.00"
                    value={state.sfp.inventories === null ? '' : state.sfp.inventories}
                    onChange={e => updateState(prev => ({ ...prev, sfp: { ...prev.sfp, inventories: e.target.value ? Number(e.target.value) : null } }))}
                    style={{
                      width: '100%', maxWidth: 300, padding: '10px 14px', borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--bg-border)', background: 'var(--bg-elevated)', color: 'var(--text-primary)'
                    }}
                  />
                  {computed.closingInventory > 0 && state.sfp.inventories !== computed.closingInventory && (
                    <button
                      type="button"
                      onClick={() => updateState(prev => ({ ...prev, sfp: { ...prev.sfp, inventories: computed.closingInventory } }))}
                      style={{
                        padding: '8px 12px', background: 'var(--accent-dim)', border: '1px solid var(--accent-border)',
                        borderRadius: 'var(--radius-md)', color: 'var(--accent-light)', fontSize: 12, fontWeight: 600, cursor: 'pointer'
                      }}
                    >
                      Use closing inventory (₦{computed.closingInventory.toLocaleString()})
                    </button>
                  )}
                </div>
              </div>

              {/* Trade Receivables Section */}
              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, marginBottom: 4, fontSize: 13.5 }}>
                  Trade receivables
                  <TaxTooltip term="trade receivables" size={15} />
                </label>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                  Amounts due from customers for sales or services delivered on credit
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 16, color: 'var(--text-muted)' }}>₦</span>
                  <input
                    type="number"
                    placeholder="0.00"
                    value={state.sfp.tradeReceivables === null ? '' : state.sfp.tradeReceivables}
                    onChange={e => updateState(prev => ({ ...prev, sfp: { ...prev.sfp, tradeReceivables: e.target.value ? Number(e.target.value) : null } }))}
                    style={{
                      width: '100%', maxWidth: 300, padding: '10px 14px', borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--bg-border)', background: 'var(--bg-elevated)', color: 'var(--text-primary)'
                    }}
                  />
                </div>
              </div>
            </div>

            <GateBlock title="Other current assets">
              <ChipSelectAmount
                searchable
                options={[
                  'Other Interbank Advances',
                  'Withholding tax receivables',
                  'Other receivables',
                  'Current portion of long term loan',
                  'Short term investments',
                  'Accrued income',
                  'Assets classified as held for sale',
                  'Advance payment to vendor',
                  'Prepaid Expenses',
                  'Small tools',
                  'Goods in transit',
                  'Chemicals, materials supplies and others',
                  'Others'
                ]}
                value={state.sfp.otherCurrentAssets}
                onChange={val => updateState(prev => ({ ...prev, sfp: { ...prev.sfp, otherCurrentAssets: val } }))}
              />
            </GateBlock>

            <GateBlock title="Cash and cash equivalents">
              <ChipSelectAmount
                options={['Cash in hand', 'Cash at Bank', 'marketable securities', 'Others']}
                value={state.sfp.cashAndEquivalents}
                onChange={val => updateState(prev => ({ ...prev, sfp: { ...prev.sfp, cashAndEquivalents: val } }))}
              />
            </GateBlock>

            {/* Current Liabilities */}
            <div>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: '8px 0 16px 0', color: 'var(--text-primary)', borderBottom: '1px solid var(--bg-border)', paddingBottom: 6 }}>
                Liabilities & Equity
              </h3>
            </div>

            <GateBlock title="Trade Payables & current tax liabilities" tooltipTerm="trade payables">
              <ChipSelectAmount
                options={['Trade Payables', 'Current tax liabilities']}
                value={state.sfp.tradePayablesAndCurrentTax}
                onChange={val => updateState(prev => ({ ...prev, sfp: { ...prev.sfp, tradePayablesAndCurrentTax: val } }))}
              />
            </GateBlock>

            <GateBlock title="Other current liabilities">
              <ChipSelectAmount
                searchable
                options={[
                  'Other payables',
                  'Financial liabilities',
                  'Accruals',
                  'Unearned income (advance from customers)',
                  'Interest payable',
                  'Short-term debt',
                  'Provisions for warranty expenses',
                  'Provisions for bonuses and employee benefits',
                  'Current portion of lease liability',
                  'Current portion of long term debt',
                  'Dividend payable',
                  'Provisions',
                  'Income taxes payable',
                  'Decommissioning and other provisions',
                  'Others'
                ]}
                value={state.sfp.otherCurrentLiabilities}
                onChange={val => updateState(prev => ({ ...prev, sfp: { ...prev.sfp, otherCurrentLiabilities: val } }))}
              />
            </GateBlock>

            <GateBlock title="Non-current liabilities">
              <ChipSelectAmount
                searchable
                options={[
                  'Long Term Debt',
                  'Long term Borrowings',
                  'Pension and Employee Benefit obligation',
                  'Deferred Revenue (Long term portion)',
                  'Contingent Liabilities (Long term Provision)',
                  'Employees Benefits Obligation',
                  'Non-current portion of Lease Obligation',
                  'Deferred Tax Liabilities',
                  'Stock warrant Obligation',
                  'Debt Securities',
                  'Lease Liabilities',
                  'Derivative Liabilities held for risk Management',
                  'Deposits from Customers',
                  'Retirement benefits',
                  'Derivative financial instruments liabilities',
                  'Others'
                ]}
                value={state.sfp.nonCurrentLiabilities}
                onChange={val => updateState(prev => ({ ...prev, sfp: { ...prev.sfp, nonCurrentLiabilities: val } }))}
              />
            </GateBlock>

            <GateBlock title="Other reserves">
              <ChipSelectAmount
                searchable
                options={[
                  'Contingency reserve',
                  'Cumulative Translation Adjustment',
                  'Share based payment reserve',
                  'Reserve for bonus issue',
                  'Capital reserve',
                  'Other reserves',
                  'Equity contribution to shareholders/Equity holders'
                ]}
                value={state.sfp.otherReserves}
                onChange={val => updateState(prev => ({ ...prev, sfp: { ...prev.sfp, otherReserves: val } }))}
              />
            </GateBlock>

            <GateBlock title="Equity">
              <ChipSelectAmount
                options={[
                  'Issued Share Capital',
                  'Share premium',
                  'Retained earnings',
                  'Revaluation reserve',
                  'Statutory reserve',
                  'Non-controlling interest',
                  'Others'
                ]}
                value={state.sfp.equity}
                onChange={val => updateState(prev => ({ ...prev, sfp: { ...prev.sfp, equity: val } }))}
              />
              <div style={{ marginTop: 12, fontSize: 13, color: 'var(--text-muted)' }}>
                Computed profit for the year: <strong>₦{computed.profitForYear.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
              </div>
            </GateBlock>
          </div>
        );

      case 'adjustment':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: 12 }}>Do you have any add backs?</label>
              <ChipSelect
                isMulti={false}
                options={['Yes', 'No']}
                selectedOptions={state.profitAdjustment.hasAddbacks === true ? ['Yes'] : state.profitAdjustment.hasAddbacks === false ? ['No'] : []}
                onChange={([val]) => updateState(prev => ({ ...prev, profitAdjustment: { ...prev.profitAdjustment, hasAddbacks: val === 'Yes' } }))}
              />
              {state.profitAdjustment.hasAddbacks && (
                <div style={{ marginTop: 16 }}>
                  <ChipSelectAmount
                    searchable
                    options={[
                      'Depreciation',
                      'Expenses Related To Exempt Income',
                      'Donations (To The Extent Not Allowed)',
                      'Unrealised Foreign Exchange Loss',
                      'Loss On Disposal Of Fixed Assets',
                      'Entertainment Expenses (To The Extent Not Allowed)',
                      'Capital Repaid/Withdrawn',
                      'Expenses of Capital Nature',
                      'Expenditure on assets not used for the purpose of trade',
                      'Sum recoverable under an insurance or contract of indemnity',
                      'Taxes on Profit or Incomes',
                      'Payment to any unapproved retirement fund or scheme under the Pension Reform Act',
                      'Any sum reserved out of profits subject to the provisions of section 20(1)(h) of this Act',
                      'Any payment to a related party that contravenes the Transfer Pricing Regulations',
                      'Any expense incurred in deriving an income that is exempt from income tax',
                      'Any expense allowable as a deduction in determining chargeable gains',
                      'Penalty or fine imposed under any law',
                      'Expenses liable to VAT or import duties but not charged or paid',
                      'Compensating payments in regulated securities lending that qualify as dividends or interest under this Act',
                      'Others'
                    ]}
                    value={state.profitAdjustment.addbacks}
                    onChange={val => updateState(prev => ({ ...prev, profitAdjustment: { ...prev.profitAdjustment, addbacks: val } }))}
                  />
                </div>
              )}
            </div>

            <hr style={{ border: 'none', borderTop: '1px solid var(--bg-border)' }} />

            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: 12 }}>Do you have any deductions?</label>
              <ChipSelect
                isMulti={false}
                options={['Yes', 'No']}
                selectedOptions={state.profitAdjustment.hasDeductions === true ? ['Yes'] : state.profitAdjustment.hasDeductions === false ? ['No'] : []}
                onChange={([val]) => updateState(prev => ({ ...prev, profitAdjustment: { ...prev.profitAdjustment, hasDeductions: val === 'Yes' } }))}
              />
              {state.profitAdjustment.hasDeductions && (
                <div style={{ marginTop: 16 }}>
                  <ChipSelectAmount
                    options={['Deduct Non Taxable Items', 'Profit From Sales Of Fixed Assets', 'Frank Investment Income', 'Unrealised Gains', 'Others']}
                    value={state.profitAdjustment.deductions}
                    onChange={val => updateState(prev => ({ ...prev, profitAdjustment: { ...prev.profitAdjustment, deductions: val } }))}
                  />
                </div>
              )}
            </div>
          </div>
        );

      case 'other_income':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, marginBottom: 6, fontSize: 15 }}>
                Other income
                <TaxTooltip term="other income" size={16} />
              </label>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
                Select any applicable income source and enter the amount assigned to it:
              </p>
            </div>
            <ChipSelectAmount
              searchable
              options={OTHER_INCOME_OPTIONS}
              value={state.otherIncome}
              onChange={val => updateState(prev => ({ ...prev, otherIncome: val }))}
            />
          </div>
        );

      case 'admin':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, marginBottom: 6, fontSize: 15 }}>
                Administrative expenses
                <TaxTooltip term="administrative expenses" size={16} />
              </label>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
                Select any applicable expenses incurred in the operation of your business:
              </p>
            </div>
            <ChipSelectAmount
              searchable
              options={ADMIN_EXPENSE_OPTIONS}
              value={state.adminExpense}
              onChange={val => updateState(prev => ({ ...prev, adminExpense: val }))}
            />
          </div>
        );

      case 'done':
        return (
          <div style={{ padding: '24px 0' }}>
            <div style={{ textAlign: 'center', marginBottom: 32 }}>
              <h2 style={{ fontSize: 24, fontWeight: 700, marginBottom: 12 }}>Review & Submit</h2>
              <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 0 }}>
                Please ensure all ledger values reflect your business's true state for the {state.yearOfAssessment} filing period.
              </p>
            </div>

            {/* Export Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 420, margin: '0 auto 32px' }}>
              
              {/* File Name Input */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, textAlign: 'left' }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Edit2 size={14} color="var(--accent-primary)" /> Name your export file:
                </label>
                <input
                  type="text"
                  value={exportFileName}
                  onChange={e => setExportFileName(e.target.value)}
                  placeholder={`CIT_Filing_${state.yearOfAssessment || new Date().getFullYear()}`}
                  style={{
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--bg-border)',
                    background: 'var(--bg-elevated)',
                    color: 'var(--text-primary)',
                    fontSize: 14,
                    outline: 'none',
                    width: '100%',
                    boxSizing: 'border-box'
                  }}
                />
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Optional custom name (extension .xlsx or .json will be added automatically).
                </span>
              </div>

              {/* Download Filing Data JSON */}
              <button
                onClick={() => {
                  const data = exportForFiling();
                  const baseName = (exportFileName.trim() || `ROVA_CIT_Filing_${data.year || 'data'}`).replace(/[\\/:*?"<>|]/g, '_');
                  const filename = `${baseName.replace(/\.json$/i, '')}.json`;
                  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = filename;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                style={{
                  padding: '12px 20px', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                  borderRadius: 'var(--radius-md)', fontSize: 14, fontWeight: 600, color: 'var(--text-primary)',
                  cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8
                }}
              >
                📄 Download Filing Data (JSON)
              </button>

              {/* Download 8-Tab ROVA Financial Statements Workbook */}
              {fsModel && (
                <button
                  onClick={async () => {
                    const bytes = await generateFinancialStatementsWorkbookBytes(fsModel);
                    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `ROVA_Financial_Statements_${state.yearOfAssessment || '2026'}.xlsx`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  style={{
                    padding: '12px 20px',
                    background: 'var(--bg-base)',
                    border: '1px solid var(--accent-border)',
                    borderRadius: 'var(--radius-md)',
                    fontSize: 14,
                    fontWeight: 700,
                    color: 'var(--accent-light)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <FileSpreadsheet size={16} />
                  Download ROVA Financial Statements (.xlsx)
                </button>
              )}

              {/* Download Filled NRS CIT Excel */}
              <button
                onClick={async () => {
                  try {
                    const data = exportForFiling();
                    const baseName = (exportFileName.trim() || `CIT_Filing_${data.year || new Date().getFullYear()}`).replace(/[\\/:*?"<>|]/g, '_');
                    const filename = `${baseName.replace(/\.xlsx$/i, '')}.xlsx`;
                    // Fetch the blank CIT template bundled in /public
                    const resp = await fetch('/CIT_template_2026.xlsx');
                    if (!resp.ok) throw new Error('Could not load CIT template. Please try again.');
                    const templateBytes = await resp.arrayBuffer();
                    const filledBytes = await populateCitExcel(templateBytes, data as unknown as Record<string, unknown>);
                    const blob = new Blob([filledBytes.buffer as ArrayBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = filename;
                    a.click();
                    URL.revokeObjectURL(url);
                  } catch (err) {
                    alert(`Excel export failed: ${err instanceof Error ? err.message : String(err)}`);
                  }
                }}
                style={{
                  padding: '12px 20px',
                  background: 'linear-gradient(135deg, #064e3b, #065f46)',
                  border: 'none', borderRadius: 'var(--radius-md)', fontSize: 14, fontWeight: 700,
                  color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                  boxShadow: '0 2px 8px rgba(6,78,59,0.3)',
                }}
              >
                <FileSpreadsheet size={16} />
                Download NRS CIT Excel (Ready to Submit)
              </button>

              {/* Send to Chrome Extension for NRS autofill */}
              <button
                onClick={() => {
                  const data = exportForFiling();
                  // Dispatch to Chrome extension (both CustomEvent & postMessage for cross-world reliability)
                  window.dispatchEvent(new CustomEvent('ROVA_FILE_TAXES', { detail: data }));
                  window.postMessage({ type: 'ROVA_FILE_TAXES', data }, '*');
                  alert('Filing data sent to the Rova Tax Co-Pilot extension!\n\nIf the extension is installed, the NRS portal will open automatically.\n\nIf not, click "📥 Load ROVA JSON File" on the NRS widget using your downloaded JSON file.');
                }}
                style={{
                  padding: '12px 20px',
                  background: 'linear-gradient(135deg, #1B4332, #2D6A4F)',
                  border: 'none', borderRadius: 'var(--radius-md)', fontSize: 14, fontWeight: 700,
                  color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8
                }}
              >
                ⚡ File on NRS Portal (Co-Pilot)
              </button>
            </div>

            {/* Instructions */}
            <div style={{ padding: 16, background: 'var(--bg-base)', borderRadius: 'var(--radius-md)', border: '1px solid var(--bg-border)', maxWidth: 420, margin: '0 auto 32px' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                CLI Filing Bot
              </div>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '0 0 8px', lineHeight: 1.5 }}>
                Download the JSON above, then run in your terminal:
              </p>
              <code style={{ display: 'block', padding: '8px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)', fontSize: 12, color: 'var(--accent-light)', wordBreak: 'break-all' }}>
                npm run file-taxes -- path/to/ROVA_CIT_Filing_{state.yearOfAssessment || '2026'}.json
              </code>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '8px 0 0', lineHeight: 1.4 }}>
                The bot will generate the filled Excel template and automate the NRS self-service portal.
              </p>
            </div>

            {/* Divider */}
            <hr style={{ border: 'none', borderTop: '1px solid var(--bg-border)', maxWidth: 420, margin: '0 auto 24px' }} />

            {/* Statutory Filing Package Checklist (Section 8.1) */}
            {fsModel && (
              <div style={{ padding: 16, background: 'var(--bg-base)', borderRadius: 'var(--radius-md)', border: '1px solid var(--bg-border)', maxWidth: 540, margin: '0 auto 24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                    NRS Statutory Filing Package ({fsModel.filingReadiness.readinessScore}% Ready)
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--accent-light)', fontWeight: 600 }}>
                    Due: {fsModel.filingReadiness.dueDate} ({fsModel.filingReadiness.daysRemaining}d)
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {fsModel.filingChecklist.map(doc => (
                    <div key={doc.docNo} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, padding: '4px 0', borderBottom: '1px solid var(--bg-border)' }}>
                      <span><strong>{doc.docNo}:</strong> {doc.component}</span>
                      <span style={{ fontWeight: 700, color: doc.status === 'Ready' ? 'var(--success)' : doc.status === 'N/A' ? 'var(--text-muted)' : 'var(--warning)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {doc.status === 'Ready' && <CheckCircle2 size={12} />} {doc.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Original submit */}
            <div style={{ textAlign: 'center' }}>
              <button
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  try {
                    const fy = state.yearOfAssessment || String(new Date().getFullYear());
                    if (user) {
                      await supabase.from('tax_records').insert({
                        user_id: user.id,
                        tax_type: 'CIT',
                        period_start: `${fy}-01-01`,
                        period_end: `${fy}-12-31`,
                        gross_income: computed.revenue,
                        deductions: computed.directCost + computed.adminExpensesTotal + computed.capitalAllowanceClaimed,
                        taxable_income: computed.taxableProfit,
                        calculated_tax: computed.netTaxPayable,
                        paid_tax: computed.advanceCitPaid,
                        due_date: fsModel?.filingReadiness.dueDate || `${Number(fy) + 1}-06-30`,
                        notes: `NRS CIT Return (NTA 2025) — ${computed.qualifiesSmallCompanyExemption ? 'Small Company 0% CIT' : '27.5% CIT + 4% Dev Levy'}`,
                        status: 'filed',
                      });
                    }
                    alert(`CIT Return for ${fy} recorded as filed in ROVA! Upload your downloaded CIT Excel + Financial Statements on the NRS portal.`);
                    navigate('/app/tax');
                  } catch (err: any) {
                    alert(`Could not save filing record: ${err?.message || err}`);
                  } finally {
                    setSubmitting(false);
                  }
                }}
                style={{
                  padding: '12px 32px', background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-light))',
                  color: '#fff', border: 'none', borderRadius: 'var(--radius-lg)', fontSize: 16, fontWeight: 700,
                  cursor: submitting ? 'wait' : 'pointer', boxShadow: '0 4px 16px rgba(99,102,241,0.25)'
                }}
              >
                {submitting ? 'Saving Return...' : 'Sign and submit'}
              </button>
            </div>
          </div>
        );
      
      default:
        return null;
    }
  };

  if (showIntake) {
    return (
      <div style={{ padding: 24, maxWidth: 1200, margin: '0 auto', animation: 'fadeIn 0.3s ease' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <button
            onClick={() => navigate('/app/tax')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 13, fontWeight: 500 }}
          >
            <ArrowLeft size={16} /> Exit to Tax Hub
          </button>
        </div>
        <TaxIntakeFlow
          onCompleteToWizard={(hydrated, model) => {
            hydrateState(hydrated);
            setFsModel(model || null);
            setShowIntake(false);
            setCurrentStep(STAGES.length - 1);
          }}
          onSkipToManualWizard={() => setShowIntake(false)}
        />
      </div>
    );
  }

  return (
    <div style={{ padding: 24, maxWidth: 1200, margin: '0 auto', animation: 'fadeIn 0.3s ease' }}>
      
      {/* Header & Controls */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 10 }}>
        <button
          onClick={() => navigate('/app/tax')}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 13, fontWeight: 500 }}
        >
          <ArrowLeft size={16} /> Exit to Tax Hub
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {state.nta2025?.syncedFromFinancialStatements && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600, padding: '5px 10px', borderRadius: 6, background: 'var(--success-dim)', color: 'var(--success)' }}>
              <Sparkles size={13} /> Auto-filled from Financial Statements
            </span>
          )}
          <button
            onClick={() => setShowIntake(true)}
            style={{ padding: '6px 12px', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-md)', color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
          >
            Re-run Intake / Upload Records
          </button>
        </div>
      </div>

      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4, color: 'var(--text-primary)' }}>NRS Company Income Tax (CIT) Filing Wizard</h1>
        <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>ROVA unified tax filing flow (Nigeria Tax Act 2025)</p>

        {/* Clickable Stage Jump Bar */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 14 }}>
          {STAGES.map((st, idx) => (
            <button
              key={st.id}
              onClick={() => setCurrentStep(idx)}
              style={{
                padding: '5px 10px',
                borderRadius: 6,
                border: `1px solid ${currentStep === idx ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                background: currentStep === idx ? 'var(--accent-dim)' : 'var(--bg-elevated)',
                color: currentStep === idx ? 'var(--accent-light)' : 'var(--text-muted)',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {idx + 1}. {st.title}
            </button>
          ))}
        </div>

        <div style={{ marginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 600, color: 'var(--accent-light)', marginBottom: 8 }}>
            <span>Step {currentStep + 1} of {STAGES.length}: {stage.label}</span>
            <span>{Math.round(((currentStep + 1) / STAGES.length) * 100)}%</span>
          </div>
          <div style={{ height: 6, background: 'var(--bg-border)', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${((currentStep + 1) / STAGES.length) * 100}%`, background: 'linear-gradient(90deg, var(--accent-primary), var(--accent-light))', transition: 'width 0.3s ease' }} />
          </div>
        </div>
      </div>

      {/* Main Layout Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 24, alignItems: 'start' }}>
        
        {/* Main Content Area */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', borderRadius: 'var(--radius-lg)', padding: 32, minHeight: 400 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 24px 0', color: 'var(--text-primary)' }}>{stage.title}</h2>
            {renderStepContent()}
          </div>
          
          {/* Bottom Nav */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 24 }}>
            <button
              type="button"
              onClick={handlePrev}
              style={{
                padding: '10px 20px', background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)',
                borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)',
                cursor: currentStep > 0 ? 'pointer' : 'not-allowed', opacity: currentStep > 0 ? 1 : 0.5,
                display: 'inline-flex', alignItems: 'center', gap: 6
              }}
              disabled={currentStep === 0}
            >
              <ArrowLeft size={16} /> Previous
            </button>

            {currentStep < STAGES.length - 1 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                {mneCfcFlagged && currentStep === 1 && (
                  <span style={{ fontSize: 12, color: '#f59e0b', fontWeight: 600 }}>
                    MNE/CFC flagged — set MNE &amp; CFC to &quot;No&quot; to continue standard SME filing.
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={mneCfcFlagged && currentStep === 1}
                  style={{
                    padding: '10px 24px', background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-light))',
                    border: 'none', borderRadius: 'var(--radius-md)', fontSize: 13, fontWeight: 700, color: '#fff',
                    cursor: (mneCfcFlagged && currentStep === 1) ? 'not-allowed' : 'pointer',
                    opacity: (mneCfcFlagged && currentStep === 1) ? 0.5 : 1,
                    display: 'inline-flex', alignItems: 'center', gap: 6
                  }}
                >
                  Continue <ArrowRight size={16} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar LEDGER */}
        <LiveLedgerSidebar computed={computed} mneCfcFlagged={mneCfcFlagged} />

      </div>
    </div>
  );
}

function PnlRow({ label, value, isNegative, bold }: { label: string, value: number, isNegative?: boolean, bold?: boolean }) {
  const formatted = `₦${Math.abs(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', alignItems: 'center' }}>
      <span style={{ fontSize: 13, color: bold ? 'var(--text-primary)' : 'var(--text-secondary)', fontWeight: bold ? 600 : 400, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        {label}
        <TaxTooltip term={label} size={13} />
      </span>
      <span style={{ fontSize: 13, fontWeight: bold ? 700 : 500, color: bold ? 'var(--text-primary)' : (isNegative && value > 0 ? 'var(--error)' : 'var(--text-primary)') }}>
        {isNegative && value > 0 ? `-${formatted}` : formatted}
      </span>
    </div>
  );
}
