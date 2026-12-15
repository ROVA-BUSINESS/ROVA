import { useState, type ChangeEvent } from 'react';
import { Download, Upload, AlertTriangle, CheckCircle2, FileSpreadsheet, ExternalLink, MapPin } from 'lucide-react';
import { buildStateFilingGuides, resolveStateTaxGuide } from '../../config/stateTaxDirectory';
import type { Employee } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../lib/format';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import { DEFAULT_TAX_RULE_VERSIONS } from '../../lib/payrollRuleEngine';
import {
  BUILTIN_STATE_PAYE_TEMPLATES,
  PAYE_STANDARD_FIELDS,
  buildUniversalPayeDataset,
  exportPayeByTemplate,
  parseUploadedStateTemplateHeaders,
  validatePayeDatasetAgainstTemplate,
  type PayeColumnMapping,
  type PayeStandardFieldKey,
  type StatePayeTemplateConfig,
} from '../../lib/payeTemplateEngine';
import { NIGERIAN_STATES } from '../../lib/rovaPayrollWorkbook';
import { loadCompanyBranding, logPayrollAudit } from '../../lib/payrollStorageHelpers';

interface Props {
  employees: Employee[];
}

export default function PayeTaxTab({ employees }: Props) {
  const { user, profile, isStaff, staffData } = useAuth();
  const effectiveUserId = isStaff && staffData ? staffData.owner_id : user?.id;

  const [ruleCode, setRuleCode] = useState<string>('NTA_2025');
  const [returnType, setReturnType] = useState<'monthly_paye' | 'form_h1' | 'form_h3'>('monthly_paye');
  const [selectedState, setSelectedState] = useState<string>('LAGOS');
  const [customTemplates, setCustomTemplates] = useState<StatePayeTemplateConfig[]>(() => {
    try {
      const raw = localStorage.getItem('rova_paye_custom_templates');
      return raw ? (JSON.parse(raw) as StatePayeTemplateConfig[]) : [];
    } catch {
      return [];
    }
  });

  // Upload & Column Mapper state
  const [uploadedHeaders, setUploadedHeaders] = useState<string[]>([]);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [mapperCols, setMapperCols] = useState<PayeColumnMapping[]>([]);
  const [mapperMeta, setMapperMeta] = useState({
    authorityName: 'State Internal Revenue Service',
    templateVersion: '1.0',
    effectiveDate: '2026-01-01',
    sourceDescription: 'Uploaded Official State IRS Blank Template',
    isOfficialConfirmed: true,
    requireTinOrPayerId: false,
  });

  const activeRule = DEFAULT_TAX_RULE_VERSIONS.find((r) => r.ruleCode === ruleCode) || DEFAULT_TAX_RULE_VERSIONS[0];
  const allTemplates = [...customTemplates, ...BUILTIN_STATE_PAYE_TEMPLATES];
  const matchedTemplate =
    allTemplates.find(
      (t) =>
        t.returnType === returnType &&
        (t.stateCode.toLowerCase() === selectedState.toLowerCase() ||
          t.stateName.toLowerCase().includes(selectedState.toLowerCase()))
    ) || null;

  // Fallback ROVA Standard template when no official state template is registered yet
  const fallbackStandardTemplate: StatePayeTemplateConfig = {
    id: `rova-standard-${selectedState}-${returnType}`,
    stateCode: selectedState,
    stateName: selectedState === 'LAGOS' ? 'Lagos State' : selectedState,
    authorityName: `${selectedState} State IRS`,
    returnType,
    templateVersion: 'ROVA Standard 2026.1',
    effectiveDate: activeRule.effectiveFrom,
    sourceDescription: 'ROVA Universal PAYE Report (Not an official state form — configure/upload your State IRS template below)',
    lastVerifiedDate: null,
    isOfficialConfirmed: false,
    columns: [
      { columnHeader: 'Employee ID', fieldKey: 'employee_code' },
      { columnHeader: 'Full Name', fieldKey: 'full_name', required: true },
      { columnHeader: 'Designation', fieldKey: 'designation' },
      { columnHeader: 'Tax State', fieldKey: 'state_of_residence' },
      { columnHeader: 'TIN / Payer ID', fieldKey: 'tin' },
      { columnHeader: 'Months', fieldKey: 'months_worked' },
      { columnHeader: 'Basic Salary', fieldKey: 'basic_salary' },
      { columnHeader: 'Housing', fieldKey: 'housing_allowance' },
      { columnHeader: 'Transport', fieldKey: 'transport_allowance' },
      { columnHeader: 'Gross Income', fieldKey: 'gross_income' },
      { columnHeader: 'Employee Pension', fieldKey: 'employee_pension' },
      { columnHeader: 'Rent Relief', fieldKey: 'rent_relief' },
      { columnHeader: 'Chargeable Income', fieldKey: 'chargeable_income' },
      { columnHeader: returnType === 'monthly_paye' ? 'Monthly PAYE' : 'Annual PAYE', fieldKey: returnType === 'monthly_paye' ? 'monthly_paye' : 'annual_tax_paid' },
    ],
    validationRules: { requireTinOrPayerId: false, requireStateMatch: false, allowZeroPayeRows: true },
    submissionInstructions: `Official ${selectedState} State IRS template not uploaded yet. Upload your State IRS blank .xlsx/.csv file below to map columns, or use this ROVA Standard PAYE report as your calculation reference.`,
  };

  const activeTemplate = matchedTemplate || fallbackStandardTemplate;
  const stateGuideEntry = resolveStateTaxGuide(selectedState);
  const payeStateSteps = buildStateFilingGuides(stateGuideEntry.stateName).paye;
  const { rows } = buildUniversalPayeDataset(employees, returnType, activeRule);
  const warnings = validatePayeDatasetAgainstTemplate(rows, activeTemplate);
  const periodLabel = returnType === 'monthly_paye'
    ? new Date().toLocaleDateString('en-NG', { month: 'long', year: 'numeric' })
    : String(new Date().getFullYear());

  const branding = effectiveUserId
    ? loadCompanyBranding(effectiveUserId, profile?.business_name || 'ROVA Business', profile?.address || 'Nigeria')
    : { companyName: 'ROVA Business', companyAddress: 'Nigeria', signatoryName: 'Director', signatoryTitle: 'Admin' };

  async function handleUploadBlankTemplate(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const headers = await parseUploadedStateTemplateHeaders(file);
    setUploadedFileName(file.name);
    setUploadedHeaders(headers);
    setMapperCols(
      headers.map((h) => ({
        columnHeader: h,
        fieldKey: guessFieldForHeader(h),
        required: false,
      }))
    );
  }

  function guessFieldForHeader(h: string): PayeStandardFieldKey {
    const l = h.toLowerCase();
    if (l.includes('surname')) return 'surname';
    if (l.includes('first')) return 'first_name';
    if (l.includes('middle')) return 'middle_name';
    if (l.includes('name')) return 'full_name';
    if (l.includes('tin') || l.includes('jrb') || l.includes('tax_id')) return 'tin';
    if (l.includes('payer')) return 'payer_id';
    if (l.includes('basic')) return 'basic_salary';
    if (l.includes('housing')) return 'housing_allowance';
    if (l.includes('transport')) return 'transport_allowance';
    if (l.includes('pension')) return 'employee_pension';
    if (l.includes('nhf')) return 'nhf_deduction';
    if (l.includes('chargeable') || l.includes('taxable')) return 'chargeable_income';
    if (l.includes('gross')) return 'gross_income';
    if (l.includes('tax') || l.includes('paye')) return returnType === 'monthly_paye' ? 'monthly_paye' : 'annual_tax_paid';
    if (l.includes('phone')) return 'phone';
    if (l.includes('email')) return 'email';
    if (l.includes('month')) return 'months_worked';
    return 'constant_zero';
  }

  function handleSaveCustomTemplate() {
    if (mapperCols.length === 0) return;
    const nextConfig: StatePayeTemplateConfig = {
      id: `custom-${selectedState}-${returnType}-${Date.now()}`,
      stateCode: selectedState,
      stateName: selectedState,
      authorityName: mapperMeta.authorityName,
      returnType,
      templateVersion: mapperMeta.templateVersion,
      effectiveDate: mapperMeta.effectiveDate,
      sourceDescription: mapperMeta.sourceDescription,
      lastVerifiedDate: new Date().toISOString().slice(0, 10),
      isOfficialConfirmed: mapperMeta.isOfficialConfirmed,
      uploadedFileName,
      columns: mapperCols,
      validationRules: {
        requireTinOrPayerId: mapperMeta.requireTinOrPayerId,
        requireStateMatch: false,
        allowZeroPayeRows: true,
      },
      submissionInstructions: `Export mapped ${selectedState} ${returnType.toUpperCase()} file and upload on ${mapperMeta.authorityName} portal.`,
    };
    const nextList = [nextConfig, ...customTemplates];
    setCustomTemplates(nextList);
    try {
      localStorage.setItem('rova_paye_custom_templates', JSON.stringify(nextList));
    } catch {
      // ignore storage errors
    }
    if (effectiveUserId) {
      void logPayrollAudit({
        userId: effectiveUserId,
        actorUserId: user?.id,
        action: 'paye_state_template_saved',
        entityType: 'paye_state_templates',
        entityId: nextConfig.id,
        details: { state: selectedState, returnType, columns: mapperCols.length },
      });
    }
    setUploadedHeaders([]);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Rule & State Selector */}
      <Card>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>Effective Tax Rule Version</label>
            <select
              value={ruleCode}
              onChange={(e) => setRuleCode(e.target.value)}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 13 }}
            >
              {DEFAULT_TAX_RULE_VERSIONS.map((r) => (
                <option key={r.ruleCode} value={r.ruleCode}>{r.ruleName}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>Return / Schedule Type</label>
            <select
              value={returnType}
              onChange={(e) => setReturnType(e.target.value as 'monthly_paye' | 'form_h1' | 'form_h3')}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 13 }}
            >
              <option value="monthly_paye">Monthly PAYE Schedule / Remittance</option>
              <option value="form_h1">Annual Employer Return (Form H1)</option>
              <option value="form_h3">Current-Year Payroll Return (Form H3)</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 5 }}>State IRS Jurisdiction</label>
            <select
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 13 }}
            >
              <option value="LAGOS">Lagos State (LIRS — Official e-Tax Confirmed)</option>
              <option value="KANO">Kano State (KIRS — e-Tax Standard Ready)</option>
              <option value="FCT">FCT Abuja (FCT-IRS — Standard Ready)</option>
              <option value="RIVERS">Rivers State (RIRS — RIVTAMIS Standard Ready)</option>
              <option value="OGUN">Ogun State (OGIRS — Standard Ready)</option>
              {NIGERIAN_STATES.filter((s) => !['Lagos', 'Kano', 'FCT Abuja', 'Rivers', 'Ogun'].includes(s)).map((st) => (
                <option key={st} value={st}>{st} State IRS</option>
              ))}
            </select>
          </div>
        </div>

        {/* Official Status Banner */}
        <div
          style={{
            marginTop: 14,
            padding: 12,
            borderRadius: 10,
            background: activeTemplate.isOfficialConfirmed ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)',
            border: `1px solid ${activeTemplate.isOfficialConfirmed ? 'rgba(16,185,129,0.3)' : 'rgba(245,158,11,0.35)'}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 12.5 }}>
            {activeTemplate.isOfficialConfirmed ? <CheckCircle2 size={17} color="#10b981" /> : <AlertTriangle size={17} color="#f59e0b" />}
            <div>
              <strong>
                {activeTemplate.isOfficialConfirmed
                  ? `Official Template Active: ${activeTemplate.authorityName} (${activeTemplate.templateVersion})`
                  : `ROVA Standard PAYE Report — Official ${selectedState} Template Not Confirmed Yet`}
              </strong>
              <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
                {activeTemplate.sourceDescription}
                {activeTemplate.lastVerifiedDate && ` · Last verified: ${activeTemplate.lastVerifiedDate}`}
              </div>
              <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>{activeTemplate.submissionInstructions}</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button size="sm" variant="primary" icon={<Download size={13} />} onClick={() => exportPayeByTemplate(rows, activeTemplate, 'csv', branding.companyName, periodLabel)}>
              Export CSV
            </Button>
            <Button size="sm" variant="secondary" icon={<FileSpreadsheet size={13} />} onClick={() => exportPayeByTemplate(rows, activeTemplate, 'xlsx', branding.companyName, periodLabel)}>
              Export Excel (.xlsx)
            </Button>
            <Button size="sm" variant="secondary" onClick={() => exportPayeByTemplate(rows, activeTemplate, 'pdf', branding.companyName, periodLabel)}>
              Print / PDF Report
            </Button>
          </div>
        </div>

        {warnings.length > 0 && (
          <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: 'var(--warning-dim)', fontSize: 12, color: 'var(--warning)' }}>
            <strong>Validation Notes:</strong> {warnings.join(' ')}
          </div>
        )}
      </Card>

      {/* Universal PAYE Table */}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--bg-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: 13.5 }}>Universal PAYE Schedule Preview ({rows.length} staff · {activeRule.ruleCode})</strong>
          <Badge variant={activeTemplate.isOfficialConfirmed ? 'success' : 'warning'}>
            {activeTemplate.columns.length} Mapped Columns
          </Badge>
        </div>
        <div className="mobile-table-container">
          <table className="transaction-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--bg-elevated)' }}>
                {['Staff Name', 'State IRS', 'TIN / Payer ID', 'Gross Income', 'Emp Pension', 'Rent Relief', 'Chargeable', 'PAYE Due'].map((h) => (
                  <th key={h} style={{ padding: '9px 12px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => (
                <tr key={r.employee_code + idx} style={{ borderTop: idx > 0 ? '1px solid var(--bg-border)' : 'none' }}>
                  <td style={{ padding: '10px 12px', fontSize: 12.5, fontWeight: 600 }}>{r.full_name}</td>
                  <td style={{ padding: '10px 12px', fontSize: 12 }}>{r.state_of_residence}</td>
                  <td style={{ padding: '10px 12px', fontSize: 12, color: 'var(--text-muted)' }}>{r.tin || r.payer_id || 'Missing'}</td>
                  <td style={{ padding: '10px 12px', fontSize: 12.5 }}>{formatCurrency(r.gross_income)}</td>
                  <td style={{ padding: '10px 12px', fontSize: 12.5 }}>{formatCurrency(r.employee_pension)}</td>
                  <td style={{ padding: '10px 12px', fontSize: 12.5 }}>{formatCurrency(r.rent_relief)}</td>
                  <td style={{ padding: '10px 12px', fontSize: 12.5 }}>{formatCurrency(r.chargeable_income)}</td>
                  <td style={{ padding: '10px 12px', fontSize: 12.5, fontWeight: 700, color: 'var(--warning)' }}>
                    {formatCurrency(returnType === 'monthly_paye' ? r.monthly_paye : r.annual_tax_paid)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* State PAYE & Annual Form H1 Filing Guide */}
      <Card style={{ padding: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 700, color: 'var(--accent-light)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              <MapPin size={13} /> {stateGuideEntry.authorityName}
            </div>
            <h3 style={{ fontSize: 15, fontWeight: 700, margin: '3px 0 0' }}>
              Step-by-Step PAYE &amp; Annual Returns Guide — {stateGuideEntry.stateName}
            </h3>
          </div>
          <a
            href={payeStateSteps.portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 8,
              background: 'var(--accent-dim)',
              border: '1px solid var(--accent-border)',
              color: 'var(--accent-light)',
              fontSize: 12,
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            Open {payeStateSteps.portalName} <ExternalLink size={12} />
          </a>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
          <strong>Deadline:</strong> {payeStateSteps.deadline} · <strong>Required ID:</strong> {stateGuideEntry.taxIdName}
        </div>
        <ol style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          {payeStateSteps.steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      </Card>

      {/* Configurable State Template Uploader & Column Mapper */}
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h4 style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>Configure State Official Template &amp; Column Mapping ({selectedState})</h4>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '3px 0 0' }}>
              Upload a State IRS blank .csv or .xlsx template, map its exact columns to ROVA&apos;s universal PAYE fields, and save validation rules.
            </p>
          </div>
          <label style={{ cursor: 'pointer' }}>
            <input type="file" accept=".csv,.xlsx" style={{ display: 'none' }} onChange={handleUploadBlankTemplate} />
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', fontSize: 12.5, fontWeight: 600 }}>
              <Upload size={13} /> Upload Blank State Template (.csv/.xlsx)
            </span>
          </label>
        </div>

        {uploadedHeaders.length > 0 && (
          <div style={{ marginTop: 14, padding: 14, borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 10 }}>
              Mapping {uploadedHeaders.length} columns from <code>{uploadedFileName}</code>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginBottom: 12 }}>
              <input
                value={mapperMeta.authorityName}
                onChange={(e) => setMapperMeta((p) => ({ ...p, authorityName: e.target.value }))}
                placeholder="Authority Name"
                style={{ padding: '7px 10px', borderRadius: 7, background: 'var(--bg-card)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 12 }}
              />
              <input
                value={mapperMeta.templateVersion}
                onChange={(e) => setMapperMeta((p) => ({ ...p, templateVersion: e.target.value }))}
                placeholder="Template Version"
                style={{ padding: '7px 10px', borderRadius: 7, background: 'var(--bg-card)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 12 }}
              />
              <input
                type="date"
                value={mapperMeta.effectiveDate}
                onChange={(e) => setMapperMeta((p) => ({ ...p, effectiveDate: e.target.value }))}
                style={{ padding: '7px 10px', borderRadius: 7, background: 'var(--bg-card)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 12 }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 8, maxHeight: 280, overflowY: 'auto' }}>
              {mapperCols.map((col, idx) => (
                <div key={col.columnHeader + idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '6px 8px', background: 'var(--bg-card)', borderRadius: 6, border: '1px solid var(--bg-border)', fontSize: 12 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{col.columnHeader}</span>
                  <select
                    value={col.fieldKey}
                    onChange={(e) => {
                      const next = [...mapperCols];
                      next[idx] = { ...next[idx], fieldKey: e.target.value as PayeStandardFieldKey };
                      setMapperCols(next);
                    }}
                    style={{ padding: '4px 6px', borderRadius: 5, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 11.5 }}
                  >
                    {PAYE_STANDARD_FIELDS.map((f) => (
                      <option key={f.key} value={f.key}>{f.label}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="checkbox"
                  checked={mapperMeta.requireTinOrPayerId}
                  onChange={(e) => setMapperMeta((p) => ({ ...p, requireTinOrPayerId: e.target.checked }))}
                />
                Validate that TIN / State Payer ID is present on export
              </label>
              <Button size="sm" variant="primary" onClick={handleSaveCustomTemplate}>
                Save State Template Mapping
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
