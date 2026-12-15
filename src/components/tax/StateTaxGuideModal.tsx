import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileText,
  Landmark,
  MapPin,
} from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import {
  ALL_STATE_TAX_DIRECTORY,
  buildStateFilingGuides,
  resolveStateTaxGuide,
  type FilingGuideCategory,
} from '../../config/stateTaxDirectory';

interface StateTaxGuideModalProps {
  open: boolean;
  onClose: () => void;
  initialState?: string;
  initialCategory?: FilingGuideCategory;
  onLaunchTool?: (category: FilingGuideCategory, stateName: string) => void;
}

const CATEGORY_TABS: Array<{ id: FilingGuideCategory; label: string }> = [
  { id: 'pit_annual', label: 'PIT & Form A' },
  { id: 'paye', label: 'PAYE & Form H1' },
  { id: 'state_levies', label: 'State WHT & Levies' },
  { id: 'federal_taxes', label: 'CIT, VAT & Stamp (NRS)' },
  { id: 'cac_returns', label: 'CAC Annual Returns' },
];

const QUICK_STATES = ['Lagos', 'FCT Abuja', 'Kano', 'Rivers', 'Ogun', 'Oyo', 'Kaduna', 'Enugu'];

export default function StateTaxGuideModal({
  open,
  onClose,
  initialState = 'Lagos',
  initialCategory = 'pit_annual',
  onLaunchTool,
}: StateTaxGuideModalProps) {
  const [selectedState, setSelectedState] = useState(initialState);
  const [category, setCategory] = useState<FilingGuideCategory>(initialCategory);

  const stateEntry = useMemo(() => resolveStateTaxGuide(selectedState), [selectedState]);
  const guides = useMemo(() => buildStateFilingGuides(stateEntry.stateName), [stateEntry.stateName]);
  const activeGuide = guides[category];

  const toolButtonLabel =
    category === 'pit_annual'
      ? 'Open PIT Self-Assessment Wizard'
      : category === 'paye'
      ? 'Open Payroll & PAYE Exports'
      : category === 'state_levies'
      ? 'Open WHT / Presumptive Tools'
      : category === 'federal_taxes'
      ? 'Open CIT / VAT Tools'
      : 'Open CAC Annual Returns Tool';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nigeria State-by-State Tax & Annual Returns Guide (All 37 States)"
      size="lg"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* State Picker Row */}
        <div
          style={{
            padding: 14,
            borderRadius: 12,
            background: 'var(--bg-elevated)',
            border: '1px solid var(--bg-border)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <MapPin size={16} color="var(--accent-light)" />
              <strong style={{ fontSize: 13.5, color: 'var(--text-primary)' }}>
                Select Business / Residence State
              </strong>
            </div>
            <select
              aria-label="Select Nigerian State"
              value={stateEntry.stateName}
              onChange={(e) => setSelectedState(e.target.value)}
              style={{
                minWidth: 220,
                padding: '8px 12px',
                borderRadius: 10,
                border: '1px solid var(--bg-border)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              {ALL_STATE_TAX_DIRECTORY.map((st) => (
                <option key={st.stateName} value={st.stateName}>
                  {st.stateName} ({st.authorityCode})
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {QUICK_STATES.map((st) => {
              const active = stateEntry.stateName === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSelectedState(st)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    border: `1px solid ${active ? 'var(--accent)' : 'var(--bg-border)'}`,
                    background: active ? 'rgba(124,58,237,0.16)' : 'transparent',
                    color: active ? 'var(--accent-light)' : 'var(--text-muted)',
                    fontSize: 11.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {st}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                style={{
                  padding: '7px 12px',
                  borderRadius: 10,
                  border: `1px solid ${active ? 'var(--accent)' : 'var(--bg-border)'}`,
                  background: active ? 'var(--accent)' : 'var(--bg-elevated)',
                  color: active ? '#ffffff' : 'var(--text-secondary)',
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Selected Guide Card */}
        <div
          style={{
            padding: 16,
            borderRadius: 14,
            background: 'var(--bg-elevated)',
            border: '1px solid var(--bg-border)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 700, color: 'var(--accent-light)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {category === 'cac_returns' ? <Building2 size={13} /> : <Landmark size={13} />}
                {activeGuide.authority}
              </div>
              <h3 style={{ fontSize: 16, fontWeight: 700, margin: '4px 0 0', color: 'var(--text-primary)' }}>
                {activeGuide.title}
              </h3>
            </div>

            <a
              href={activeGuide.portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 12px',
                borderRadius: 10,
                background: 'rgba(124,58,237,0.14)',
                border: '1px solid var(--accent-border)',
                color: 'var(--accent-light)',
                fontSize: 12,
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              Open {activeGuide.portalName} <ExternalLink size={12} />
            </a>
          </div>

          <div
            style={{
              padding: '9px 12px',
              borderRadius: 10,
              background: 'rgba(245,158,11,0.09)',
              border: '1px solid rgba(245,158,11,0.28)',
              fontSize: 12,
              color: 'var(--text-primary)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <CalendarClock size={15} color="#f59e0b" style={{ flexShrink: 0 }} />
            <span>
              <strong>Statutory Deadline:</strong> {activeGuide.deadline}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
            <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-surface)', border: '1px solid var(--bg-border)' }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 6 }}>
                Required Tax IDs
              </div>
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12.5, color: 'var(--text-primary)', lineHeight: 1.55 }}>
                {activeGuide.requiredIds.map((id) => (
                  <li key={id}>{id}</li>
                ))}
              </ul>
            </div>

            <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-surface)', border: '1px solid var(--bg-border)' }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 6 }}>
                Documents &amp; Schedules Needed
              </div>
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                {activeGuide.requiredDocuments.map((doc) => (
                  <li key={doc}>{doc}</li>
                ))}
              </ul>
            </div>
          </div>

          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              <FileText size={14} color="var(--accent-light)" />
              Step-by-Step Filing Instructions
            </div>
            <ol style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 7, fontSize: 12.8, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              {activeGuide.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          <div style={{ padding: '10px 12px', borderRadius: 10, background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.25)', fontSize: 12, color: 'var(--text-secondary)', display: 'flex', gap: 8, alignItems: 'flex-start', lineHeight: 1.5 }}>
            <CheckCircle2 size={15} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{activeGuide.note}</span>
          </div>
        </div>

        {/* Footer Actions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          {stateEntry.secondaryUrl ? (
            <a
              href={stateEntry.secondaryUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ fontSize: 12, color: 'var(--text-muted)', textDecoration: 'underline' }}
            >
              Official {stateEntry.authorityCode} Info Site ({stateEntry.secondaryUrl.replace(/^https?:\/\//, '')})
            </a>
          ) : (
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              State Capital / Hub: {stateEntry.capitalCity}
            </span>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {onLaunchTool && (
              <Button
                variant="primary"
                size="sm"
                icon={<ArrowRight size={13} />}
                onClick={() => onLaunchTool(category, stateEntry.stateName)}
              >
                {toolButtonLabel}
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
