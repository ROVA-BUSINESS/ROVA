import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, ArrowRight, X, AlertTriangle } from 'lucide-react';

/**
 * Single switch for the Tax Hub "Coming Soon" gate.
 * Flip to `false` once the Tax section has been tested end-to-end.
 */
export const TAX_SECTION_COMING_SOON = true;

export const TAX_DEV_TESTER_EMAILS = new Set([
  'davidomoniyi33@gmail.com',
  'kola.victor14@gmail.com',
  'admin@rovabusiness.com',
  'support@rovabusiness.com',
]);

/**
 * Returns `true` when Tax Hub should show "Coming Soon" to normal customers,
 * and `false` for whitelisted testers or sessions opened with `?test=tax`.
 */
export function isTaxSectionGatedForUser(userEmail?: string | null, search = ''): boolean {
  if (!TAX_SECTION_COMING_SOON) return false;
  const normalized = String(userEmail || '').trim().toLowerCase();
  if (normalized && TAX_DEV_TESTER_EMAILS.has(normalized)) return false;

  try {
    const params = new URLSearchParams(search || (typeof window !== 'undefined' ? window.location.search : ''));
    if (params.get('test') === 'tax' || params.get('unlock') === '1') {
      sessionStorage.setItem('rova_tax_test_mode', '1');
      return false;
    }
    if (params.get('test') === 'lock') {
      sessionStorage.removeItem('rova_tax_test_mode');
      return true;
    }
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('rova_tax_test_mode') === '1') {
      return false;
    }
  } catch {
    // ignore storage errors
  }
  return true;
}

interface UpcomingDeadline {
  id: string;
  title: string;
  authority: string;
  dueDate: Date;
  daysLeft: number;
  actionLabel: string;
  actionPath: string;
  penaltyHint: string;
}

function getUpcomingNigerianTaxDeadlines(now = new Date()): UpcomingDeadline[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const y = today.getFullYear();
  const m = today.getMonth(); // 0-indexed
  const msPerDay = 86_400_000;

  const diffDays = (target: Date) => Math.ceil((target.getTime() - today.getTime()) / msPerDay);

  // Next 10th (Monthly PAYE)
  let payeDue = new Date(y, m, 10);
  if (payeDue < today) payeDue = new Date(y, m + 1, 10);

  // Next 21st (Monthly VAT & WHT)
  let vatWhtDue = new Date(y, m, 21);
  if (vatWhtDue < today) vatWhtDue = new Date(y, m + 1, 21);

  const items: UpcomingDeadline[] = [
    {
      id: `paye-${payeDue.getFullYear()}-${payeDue.getMonth() + 1}`,
      title: 'Monthly PAYE Remittance (10th)',
      authority: 'State IRS / Lagos LIRS',
      dueDate: payeDue,
      daysLeft: diffDays(payeDue),
      actionLabel: 'Export LIRS PAYE CSV',
      actionPath: '/app/tax',
      penaltyHint: 'Avoid late remittance penalties & interest.',
    },
    {
      id: `vat-wht-${vatWhtDue.getFullYear()}-${vatWhtDue.getMonth() + 1}`,
      title: 'Monthly VAT (7.5%) & WHT Returns (21st)',
      authority: 'FIRS / NRS',
      dueDate: vatWhtDue,
      daysLeft: diffDays(vatWhtDue),
      actionLabel: 'Open VAT & WHT Tools',
      actionPath: '/app/tax',
      penaltyHint: 'Late filing attracts ₦50,000+ statutory penalty.',
    },
  ];

  // Annual statutory deadlines (surface when within 45 days)
  const annualCandidates: Array<Omit<UpcomingDeadline, 'daysLeft'>> = [
    {
      id: `form-h1-${y}`,
      title: 'Annual Employer Returns — Form H1 (Jan 31)',
      authority: 'State IRS / Lagos LIRS',
      dueDate: new Date(y, 0, 31),
      actionLabel: 'Export LIRS Form H1',
      actionPath: '/app/tax',
      penaltyHint: 'Statutory penalty applies for late annual PAYE filing.',
    },
    {
      id: `pit-form-a-${y}`,
      title: 'Annual PIT Self-Assessment — Form A (Mar 31)',
      authority: 'State IRS',
      dueDate: new Date(y, 2, 31),
      actionLabel: 'Start PIT Filing',
      actionPath: '/app/tax/pit/new',
      penaltyHint: 'Required for individuals & CAC Business Names.',
    },
    {
      id: `cit-annual-${y}`,
      title: 'Annual CIT Return — Dec Year-End (Jun 30)',
      authority: 'FIRS / NRS TaxPro-Max',
      dueDate: new Date(y, 5, 30),
      actionLabel: 'Start CIT Filing',
      actionPath: '/app/tax/cit/new',
      penaltyHint: 'Even 0% small companies (≤ ₦100M) must file annual returns.',
    },
  ];

  for (const cand of annualCandidates) {
    const d = diffDays(cand.dueDate);
    if (d >= 0 && d <= 45) {
      items.push({ ...cand, daysLeft: d });
    }
  }

  return items.sort((a, b) => a.daysLeft - b.daysLeft);
}

interface TaxDeadlineBannerProps {
  /** On Dashboard, allow dismissing the banner for the current deadline cycle */
  dismissible?: boolean;
  /** Optional click handler override when already on TaxPage */
  onActionClick?: (deadlineId: string, defaultPath: string) => void;
}

export default function TaxDeadlineBanner({ dismissible = false, onActionClick }: TaxDeadlineBannerProps) {
  const navigate = useNavigate();
  const deadlines = useMemo(() => getUpcomingNigerianTaxDeadlines(), []);
  const primary = deadlines[0];
  const secondary = deadlines[1];

  const storageKey = primary ? `rova_tax_deadline_dismissed_${primary.id}` : '';
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (!dismissible || !storageKey) return false;
    try {
      return localStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  });

  if (!primary || dismissed) return null;

  const isUrgent = primary.daysLeft <= 5;
  const countdownText =
    primary.daysLeft === 0
      ? 'Due Today'
      : primary.daysLeft === 1
      ? '1 day left'
      : `${primary.daysLeft} days left`;

  const dueFormatted = primary.dueDate.toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  function handleDismiss() {
    setDismissed(true);
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, '1');
      } catch {
        // ignore storage errors
      }
    }
  }

  function handlePrimaryAction() {
    if (onActionClick) {
      onActionClick(primary.id, primary.actionPath);
    } else {
      navigate(primary.actionPath);
    }
  }

  return (
    <div
      style={{
        marginBottom: 18,
        padding: '14px 16px',
        borderRadius: 14,
        background: isUrgent
          ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.14), rgba(239, 68, 68, 0.08))'
          : 'linear-gradient(135deg, rgba(124, 58, 237, 0.10), rgba(59, 130, 246, 0.06))',
        border: isUrgent
          ? '1px solid rgba(245, 158, 11, 0.38)'
          : '1px solid rgba(124, 58, 237, 0.25)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 11, flex: '1 1 320px' }}>
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            background: isUrgent ? 'rgba(245, 158, 11, 0.2)' : 'rgba(124, 58, 237, 0.18)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            marginTop: 1,
          }}
        >
          {isUrgent ? (
            <AlertTriangle size={17} color="#f59e0b" />
          ) : (
            <CalendarClock size={17} color="#8b5cf6" />
          )}
        </div>

        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              style={{
                padding: '2px 8px',
                borderRadius: 999,
                fontSize: 10.5,
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.03em',
                background: isUrgent ? 'rgba(245, 158, 11, 0.22)' : 'rgba(124, 58, 237, 0.18)',
                color: isUrgent ? '#f59e0b' : '#a78bfa',
              }}
            >
              {countdownText} · {dueFormatted}
            </span>
            <strong style={{ fontSize: 13.5, color: 'var(--text-primary)' }}>
              {primary.title}
            </strong>
          </div>

          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.45 }}>
            <span>{primary.authority} — {primary.penaltyHint}</span>
            {secondary && (
              <span style={{ color: 'var(--text-muted)' }}>
                {' '}· Next up: <strong>{secondary.title}</strong> ({secondary.daysLeft}d)
              </span>
            )}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <button
          type="button"
          onClick={handlePrimaryAction}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '8px 14px',
            borderRadius: 10,
            border: 'none',
            background: isUrgent ? '#f59e0b' : 'var(--accent)',
            color: isUrgent ? '#111827' : '#ffffff',
            fontSize: 12.5,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {primary.actionLabel}
          <ArrowRight size={13} />
        </button>

        {dismissible && (
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss tax deadline reminder"
            title="Dismiss for this cycle"
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: 4,
              display: 'flex',
            }}
          >
            <X size={15} />
          </button>
        )}
      </div>
    </div>
  );
}
