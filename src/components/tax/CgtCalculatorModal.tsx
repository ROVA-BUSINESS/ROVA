import { useEffect, useState } from 'react';
import { Download, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../lib/format';
import { openTaxPortalSideBySide } from '../../lib/taxPortalLauncher';
import { exportToCSV } from '../../lib/export';
import Modal from '../ui/Modal';
import Button from '../ui/Button';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
  onOpenPortal?: () => void;
}

const ASSET_TYPES = [
  'Land / Building / Real Estate',
  'Plant, Machinery & Equipment',
  'Motor Vehicle',
  'Shares / Securities / Equity',
  'Digital / Crypto Assets',
  'Business Goodwill / IP',
];

const EXEMPTION_OPTIONS = [
  { id: 'none', label: 'None (Taxable at 10% CGT)' },
  { id: 'ppr', label: 'Principal Private Residence (Exempt)' },
  { id: 'gov_sec', label: 'Nigerian Government Securities / Bonds (Exempt)' },
  { id: 'rollover', label: 'Roll-Over Relief (Reinvested in Replacement Business Asset)' },
];

export default function CgtCalculatorModal({ open, onClose, onSaved, onOpenPortal }: Props) {
  const { user, profile, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;

  const [disposedAssets, setDisposedAssets] = useState<any[]>([]);
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [assetName, setAssetName] = useState('');
  const [assetType, setAssetType] = useState(ASSET_TYPES[0]);
  const [disposalDate, setDisposalDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [proceeds, setProceeds] = useState('');
  const [acquisitionCost, setAcquisitionCost] = useState('');
  const [incidentalCosts, setIncidentalCosts] = useState('0');
  const [exemption, setExemption] = useState('none');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (!open || !effectiveUserId) return;
    setSavedNotice('');
    supabase
      .from('fixed_assets')
      .select('id, asset_name, asset_class, purchase_cost, disposal_proceeds, disposal_date, status')
      .eq('user_id', effectiveUserId)
      .eq('status', 'disposed')
      .order('disposal_date', { ascending: false })
      .then(({ data }) => {
        setDisposedAssets(data || []);
      });
  }, [open, effectiveUserId]);

  function handleSelectDisposedAsset(id: string) {
    setSelectedAssetId(id);
    const found = disposedAssets.find((a) => a.id === id);
    if (!found) return;
    setAssetName(found.asset_name || '');
    setAcquisitionCost(String(found.purchase_cost || 0));
    setProceeds(String(found.disposal_proceeds || 0));
    if (found.disposal_date) setDisposalDate(found.disposal_date);
  }

  const proceedsNum = Number(proceeds) || 0;
  const costNum = Number(acquisitionCost) || 0;
  const incidentalNum = Number(incidentalCosts) || 0;
  const rawGain = proceedsNum - costNum - incidentalNum;
  const chargeableGain = exemption === 'none' ? Math.max(0, rawGain) : 0;
  const cgtDue = Math.round(chargeableGain * 0.1 * 100) / 100;

  function handleExportCsv() {
    exportToCSV(
      [
        {
          Taxpayer: profile?.business_name || profile?.full_name || 'Business',
          Asset_Name: assetName || 'Disposed Asset',
          Asset_Type: assetType,
          Disposal_Date: disposalDate,
          Disposal_Proceeds_NGN: proceedsNum.toFixed(2),
          Acquisition_Cost_NGN: costNum.toFixed(2),
          Incidental_Disposal_Costs_NGN: incidentalNum.toFixed(2),
          Raw_Gain_Or_Loss_NGN: rawGain.toFixed(2),
          Exemption_Applied: EXEMPTION_OPTIONS.find((e) => e.id === exemption)?.label || 'None',
          Chargeable_Gain_NGN: chargeableGain.toFixed(2),
          CGT_Rate_Pct: 10,
          CGT_Payable_NGN: cgtDue.toFixed(2),
        },
      ],
      `rova-cgt-computation-${disposalDate}`
    );
  }

  async function handleSaveTaxRecord() {
    if (!effectiveUserId) return;
    if (!assetName.trim() || proceedsNum <= 0) {
      alert('Please enter the asset name and disposal proceeds.');
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.from('tax_records').insert({
        user_id: effectiveUserId,
        tax_type: 'CGT',
        period_start: disposalDate,
        period_end: disposalDate,
        gross_income: proceedsNum,
        deductions: costNum + incidentalNum,
        taxable_income: chargeableGain,
        calculated_tax: cgtDue,
        paid_tax: 0,
        status: 'pending',
        due_date: disposalDate,
        notes: `${assetName.trim()} (${assetType}) | Proceeds: ₦${proceedsNum.toLocaleString()} | Cost: ₦${costNum.toLocaleString()} | Incidental: ₦${incidentalNum.toLocaleString()} | Exemption: ${exemption}`,
      });
      if (error) throw error;
      setSavedNotice(`Saved CGT record (₦${cgtDue.toLocaleString()}) for "${assetName.trim()}" to Tax Records.`);
      onSaved?.();
    } catch (err: any) {
      alert(err?.message || 'Failed to save CGT tax record.');
    } finally {
      setSaving(false);
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '8px 10px',
    borderRadius: 8,
    background: 'var(--bg-elevated)',
    border: '1px solid var(--bg-border)',
    color: 'var(--text-primary)',
    fontSize: 13,
    outline: 'none',
    boxSizing: 'border-box',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: 11.5,
    fontWeight: 600,
    color: 'var(--text-muted)',
    marginBottom: 4,
  };

  return (
    <Modal open={open} onClose={onClose} title="Capital Gains Tax (CGT — 10%) Calculator" size="lg">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {disposedAssets.length > 0 && (
          <div>
            <label style={labelStyle}>Auto-fill from Disposed Fixed Asset (optional)</label>
            <select
              value={selectedAssetId}
              onChange={(e) => handleSelectDisposedAsset(e.target.value)}
              style={inputStyle}
            >
              <option value="">Enter manually, or select a disposed asset…</option>
              {disposedAssets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.asset_name} — Sold {formatCurrency(Number(a.disposal_proceeds) || 0)} (Cost {formatCurrency(Number(a.purchase_cost) || 0)})
                </option>
              ))}
            </select>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div>
            <label style={labelStyle}>Asset Name *</label>
            <input value={assetName} onChange={(e) => setAssetName(e.target.value)} placeholder="e.g. Delivery Van or Plot of Land" style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Asset Category</label>
            <select value={assetType} onChange={(e) => setAssetType(e.target.value)} style={inputStyle}>
              {ASSET_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
          <div>
            <label style={labelStyle}>Disposal Proceeds (₦) *</label>
            <input type="number" min="0" value={proceeds} onChange={(e) => setProceeds(e.target.value)} placeholder="0" style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Original Cost (₦) *</label>
            <input type="number" min="0" value={acquisitionCost} onChange={(e) => setAcquisitionCost(e.target.value)} placeholder="0" style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Legal / Sales Costs (₦)</label>
            <input type="number" min="0" value={incidentalCosts} onChange={(e) => setIncidentalCosts(e.target.value)} placeholder="0" style={inputStyle} />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 10 }}>
          <div>
            <label style={labelStyle}>Disposal Date</label>
            <input type="date" value={disposalDate} onChange={(e) => setDisposalDate(e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Exemption / Relief</label>
            <select value={exemption} onChange={(e) => setExemption(e.target.value)} style={inputStyle}>
              {EXEMPTION_OPTIONS.map((ex) => (
                <option key={ex.id} value={ex.id}>{ex.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Live Computation Summary */}
        <div style={{ padding: 14, borderRadius: 12, background: 'rgba(124,58,237,0.08)', border: '1px solid var(--accent-border)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
              {rawGain < 0 ? 'Capital Loss (No CGT Due)' : 'Chargeable Capital Gain'}
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginTop: 3 }}>
              {formatCurrency(rawGain < 0 ? Math.abs(rawGain) : chargeableGain)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: 'var(--accent-light)', fontWeight: 700 }}>CGT Payable (10%)</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent-light)', marginTop: 3 }}>
              {formatCurrency(cgtDue)}
            </div>
          </div>
        </div>

        {savedNotice && (
          <div style={{ padding: '10px 12px', borderRadius: 9, background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.35)', color: '#10b981', fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={15} />
            <span>{savedNotice}</span>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingTop: 10, borderTop: '1px solid var(--bg-border)' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button variant="secondary" icon={<Download size={14} />} onClick={handleExportCsv} disabled={proceedsNum <= 0}>
              Export CGT Schedule (CSV)
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                if (onOpenPortal) {
                  onOpenPortal();
                } else {
                  openTaxPortalSideBySide('https://taxpromax.firs.gov.ng');
                }
              }}
            >
              Open TaxPro-Max &amp; Step-by-Step Guide ↗
            </Button>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button variant="secondary" onClick={onClose}>Close</Button>
            <Button variant="primary" icon={<FileSpreadsheet size={14} />} loading={saving} disabled={!assetName.trim() || proceedsNum <= 0} onClick={() => void handleSaveTaxRecord()}>
              Save CGT to Tax Records
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
