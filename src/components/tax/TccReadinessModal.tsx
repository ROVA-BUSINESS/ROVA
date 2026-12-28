import { useMemo, useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Download, ExternalLink, Award } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import type { TaxRecord } from '../../lib/supabase';
import { formatCurrency } from '../../lib/format';
import { exportToCSV } from '../../lib/export';

interface TccReadinessModalProps {
  open: boolean;
  onClose: () => void;
  businessName: string;
  records: TaxRecord[];
  onOpenPortal?: (track: 'pit' | 'cit') => void;
}

type TccTrack = 'pit' | 'cit';

export default function TccReadinessModal({ open, onClose, businessName, records, onOpenPortal }: TccReadinessModalProps) {
  const [track, setTrack] = useState<TccTrack>('pit');
  const [checkedTccItems, setCheckedTccItems] = useState<Record<string, boolean>>({});
  const currentYear = new Date().getFullYear();
  const requiredYears = [currentYear - 3, currentYear - 2, currentYear - 1];

  const yearAudit = useMemo(() => {
    const targetType = track === 'pit' ? 'PIT' : 'CIT';
    return requiredYears.map((yr) => {
      const matching = records.filter((r) => {
        const pYear = new Date(r.period_end || r.period_start).getFullYear();
        return r.tax_type === targetType && pYear === yr;
      });
      const totalTax = matching.reduce((s, r) => s + (Number(r.calculated_tax) || 0), 0);
      const totalPaid = matching.reduce((s, r) => s + (Number(r.paid_tax) || 0), 0);
      const isFiledAndPaid = matching.some((r) => r.status === 'paid' || (r.status === 'filed' && totalTax === 0));
      const isFiledOnly = !isFiledAndPaid && matching.length > 0;
      const status: 'ready' | 'pending' | 'missing' = isFiledAndPaid
        ? 'ready'
        : isFiledOnly
        ? 'pending'
        : 'missing';
      return { year: yr, status, totalTax, totalPaid, count: matching.length };
    });
  }, [records, track, currentYear]);

  const readyCount = yearAudit.filter((y) => y.status === 'ready').length;
  const allReady = readyCount === 3;

  function handleExportPack() {
    exportToCSV(
      yearAudit.map((row) => ({
        Taxpayer: businessName || 'Your Business',
        TCC_Track: track === 'pit' ? 'Individual / Business Name (State IRS / LIRS)' : 'Limited Company (FIRS TaxPro-Max)',
        Tax_Year: row.year,
        ROVA_Status: row.status === 'ready' ? 'Filed & Paid' : row.status === 'pending' ? 'Pending / Unpaid' : 'Missing Record',
        Calculated_Tax_NGN: Math.round(row.totalTax),
        Paid_Tax_NGN: Math.round(row.totalPaid),
        Portal: track === 'pit' ? 'etax.lirs.net' : 'taxpromax.firs.gov.ng',
      })),
      `ROVA_TCC_3Year_Readiness_${track.toUpperCase()}_${currentYear}.csv`
    );
  }

  return (
    <Modal open={open} onClose={onClose} title="Tax Clearance Certificate (TCC) — 3-Year Readiness" size="lg">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Track Selector */}
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={() => setTrack('pit')}
            style={{
              flex: 1,
              padding: '10px 12px',
              borderRadius: 10,
              border: track === 'pit' ? '1.5px solid var(--accent)' : '1px solid var(--bg-border)',
              background: track === 'pit' ? 'rgba(124,58,237,0.12)' : 'var(--bg-elevated)',
              color: 'var(--text-primary)',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Individual / Business Name (LIRS / State IRS)
          </button>
          <button
            type="button"
            onClick={() => setTrack('cit')}
            style={{
              flex: 1,
              padding: '10px 12px',
              borderRadius: 10,
              border: track === 'cit' ? '1.5px solid var(--accent)' : '1px solid var(--bg-border)',
              background: track === 'cit' ? 'rgba(124,58,237,0.12)' : 'var(--bg-elevated)',
              color: 'var(--text-primary)',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Limited Company — RC (FIRS TaxPro-Max)
          </button>
        </div>

        {/* 3-Year Audit Banner */}
        <div
          style={{
            padding: 14,
            borderRadius: 12,
            background: allReady ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)',
            border: `1px solid ${allReady ? 'rgba(16,185,129,0.35)' : 'rgba(245,158,11,0.35)'}`,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 12.5,
          }}
        >
          <Award size={20} color={allReady ? '#10b981' : '#f59e0b'} style={{ flexShrink: 0 }} />
          <div>
            <strong style={{ color: 'var(--text-primary)' }}>
              {allReady
                ? 'Ready to Request Your 3-Year TCC!'
                : `${readyCount} of 3 Required Tax Years Verified in ROVA (${requiredYears[0]}–${requiredYears[2]})`}
            </strong>
            <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
              Nigerian tax authorities require 3 consecutive years of filed &amp; settled {track.toUpperCase()} returns before issuing an e-TCC.
            </div>
          </div>
        </div>

        {/* 3-Year Table */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {yearAudit.map((row) => {
            const Icon = row.status === 'ready' ? CheckCircle2 : row.status === 'pending' ? AlertTriangle : XCircle;
            const color = row.status === 'ready' ? '#10b981' : row.status === 'pending' ? '#f59e0b' : '#ef4444';
            return (
              <div
                key={row.year}
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--bg-border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                  <strong style={{ fontSize: 15, color: 'var(--text-primary)' }}>{row.year}</strong>
                  <Icon size={16} color={color} />
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color }}>
                  {row.status === 'ready' ? 'Filed & Paid' : row.status === 'pending' ? 'Pending Payment' : 'Not Logged Yet'}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                  Tax: {formatCurrency(row.totalTax)} · Paid: {formatCurrency(row.totalPaid)}
                </div>
              </div>
            );
          })}
        </div>

        {/* Required Documents Checklist */}
        <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
            <strong style={{ color: 'var(--text-primary)' }}>
              {track === 'pit' ? `TCC Checklist - ${currentYear} (Official LIRS / State IRS Requirements)` : 'NRS / TaxPro-Max Company TCC Checklist:'}
            </strong>
            {track === 'pit' && (
              <a
                href="https://etax.lirs.net/user/profile"
                target="_blank"
                rel="noopener noreferrer"
                style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent-light)', textDecoration: 'none' }}
              >
                Open LIRS Profile / Download TCC ↗
              </a>
            )}
          </div>
          {track === 'pit' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {[
                {
                  id: 'photo',
                  item: 'Profile Photo',
                  action: 'Update your profile photo on your LIRS User Profile page (etax.lirs.net/user/profile).',
                },
                {
                  id: 'address',
                  item: 'Address',
                  action: 'Confirm your residential address is saved on your State IRS profile.',
                },
                {
                  id: 'returns_3yr',
                  item: 'Individual Returns For 3 years',
                  action: `File your individual PIT returns for the last 3 years (${requiredYears.join(', ')}).`,
                },
                {
                  id: 'bills_3yr',
                  item: 'Outstanding Assessment Bills For 3 years',
                  action: 'Ensure all assessment bills for the last 3 years are fully paid (₦0 outstanding).',
                },
                {
                  id: 'annual_3yr',
                  item: 'Annual Returns / Direct Assessment For 3 years',
                  action: 'Ensure Employer Annual Returns (Form H1) or Direct Assessment for 3 years is cleared (if pending on LIRS, contact info@etax.lirs.net).',
                },
              ].map((row) => {
                const done = Boolean(checkedTccItems[row.id]);
                return (
                  <label
                    key={row.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'auto 1.1fr auto 1.6fr',
                      alignItems: 'center',
                      gap: 10,
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'var(--bg-base)',
                      border: '1px solid var(--bg-border)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() => setCheckedTccItems((p) => ({ ...p, [row.id]: !p[row.id] }))}
                      style={{ accentColor: '#10b981', width: 15, height: 15, cursor: 'pointer' }}
                    />
                    <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: 12 }}>{row.item}</span>
                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: 999,
                        fontSize: 10.5,
                        fontWeight: 700,
                        background: done ? 'rgba(16, 185, 129, 0.14)' : 'rgba(245, 158, 11, 0.16)',
                        color: done ? '#10b981' : '#f59e0b',
                      }}
                    >
                      {done ? 'Completed' : 'Pending'}
                    </span>
                    <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{row.action}</span>
                  </label>
                );
              })}
            </div>
          ) : (
            <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              <li>Company TIN &amp; active CAC RC Number.</li>
              <li>3 years of filed CIT Returns (even 0% small company nil returns for {requiredYears.join(', ')}).</li>
              <li>Zero outstanding VAT/WHT/CIT liabilities on NRS / TaxPro-Max ledger.</li>
              <li>Apply online at <strong>tssp.nrs.gov.ng → TCC → Generate e-TCC</strong> (instant if ledger is clear).</li>
            </ul>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <Button
            variant="secondary"
            size="sm"
            icon={<ExternalLink size={13} />}
            onClick={() => {
              if (onOpenPortal) {
                onOpenPortal(track);
              } else {
                window.open(track === 'pit' ? 'https://etax.lirs.net' : 'https://tssp.nrs.gov.ng', '_blank', 'noopener,noreferrer');
              }
            }}
          >
            File {track === 'pit' ? 'State PIT' : 'Federal CIT'} TCC
          </Button>
          <Button variant="primary" size="sm" icon={<Download size={13} />} onClick={handleExportPack}>
            Export 3-Year TCC Readiness CSV
          </Button>
        </div>
      </div>
    </Modal>
  );
}
