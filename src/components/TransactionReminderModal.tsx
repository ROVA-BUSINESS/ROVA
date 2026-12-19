import { subscribeToPush, getExistingPushSubscription, isPushSupported } from '../lib/webPush.ts';
import { useEffect, useState } from 'react';
import { Clock, Bell, Volume2, Check, X, Sparkles, ShieldCheck } from 'lucide-react';
import Button from './ui/Button';
import Badge from './ui/Badge';
import {
  type TransactionReminderConfig,
  getReminderConfig,
  saveReminderConfig,
  formatTimeDisplay,
  getBrowserNotificationPermission,
} from '../lib/transactionReminder';

interface TransactionReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  onSaved?: (config: TransactionReminderConfig) => void;
}

const PRESET_TIMES = [
  { label: '12:00 PM', time: '12:00' },
  { label: '3:00 PM', time: '15:00' },
  { label: '6:00 PM', time: '18:00' },
  { label: '8:00 PM', time: '20:00' },
  { label: '9:00 PM', time: '21:00' },
];

export default function TransactionReminderModal({
  isOpen,
  onClose,
  userId,
  onSaved,
}: TransactionReminderModalProps) {
  const [config, setConfig] = useState<TransactionReminderConfig>(() => getReminderConfig(userId));
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [subscribing, setSubscribing] = useState(false);

  useEffect(() => {
    if (isOpen && userId) {
      setConfig(getReminderConfig(userId));
      setBrowserPermission(getBrowserNotificationPermission());
      setSavedSuccess(false);
      if (isPushSupported()) {
        getExistingPushSubscription().then((sub) => {
          setIsSubscribed(!!sub);
        });
      }
    }
  }, [isOpen, userId]);

  if (!isOpen) return null;

  async function handleEnableWebPush() {
    setSubscribing(true);
    const res = await subscribeToPush(userId);
    setSubscribing(false);
    if (res.success) {
      setIsSubscribed(true);
      setBrowserPermission('granted');
      setConfig((prev) => ({ ...prev, notifyBrowser: true }));
    } else {
      setBrowserPermission(getBrowserNotificationPermission());
    }
  }

  function handleSave() {
    saveReminderConfig(userId, config);
    setSavedSuccess(true);
    if (onSaved) onSaved(config);

    if (config.enabled && isPushSupported() && typeof window !== 'undefined') {
      if ('Notification' in window && Notification.permission === 'granted' && !isSubscribed) {
        subscribeToPush(userId).catch(() => {});
      }
    }

    setTimeout(() => {
      onClose();
    }, 600);
  }

  const triggerRules = [
    {
      key: 'onlyIfMissingToday' as const,
      checked: config.onlyIfMissingToday,
      title: 'Missing daily entries',
      subtitle: 'Alert if no transactions have been recorded today',
      onChange: (checked: boolean) => setConfig((prev) => ({ ...prev, onlyIfMissingToday: checked })),
    },
    {
      key: 'checkUncategorized' as const,
      checked: config.checkUncategorized,
      title: 'Uncategorised transactions',
      subtitle: 'Alert when imported or logged items need a category',
      onChange: (checked: boolean) => setConfig((prev) => ({ ...prev, checkUncategorized: checked })),
    },
    {
      key: 'checkBillsDue' as const,
      checked: config.checkBillsDue !== false,
      title: 'Upcoming & overdue bills',
      subtitle: 'Notify before supplier bills fall due or become overdue',
      onChange: (checked: boolean) => setConfig((prev) => ({ ...prev, checkBillsDue: checked })),
    },
    {
      key: 'checkInvoicesDue' as const,
      checked: config.checkInvoicesDue !== false,
      title: 'Customer invoices due',
      subtitle: 'Remind you to follow up on unpaid customer invoices',
      onChange: (checked: boolean) => setConfig((prev) => ({ ...prev, checkInvoicesDue: checked })),
    },
  ];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(9, 9, 11, 0.78)',
        backdropFilter: 'blur(8px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--bg-border)',
          borderRadius: 18,
          width: '100%',
          maxWidth: 500,
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)',
          overflow: 'hidden',
          animation: 'fadeIn 0.2s ease',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 22px',
            borderBottom: '1px solid var(--bg-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'linear-gradient(135deg, var(--bg-elevated) 0%, rgba(124, 58, 237, 0.06) 100%)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: 'linear-gradient(135deg, var(--accent-primary), #7c3aed)',
                color: 'white',
                boxShadow: '0 6px 18px rgba(102, 45, 145, 0.32)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Clock size={19} />
            </div>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
                Daily Reminder Schedule
              </h3>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '2px 0 0' }}>
                Automated outside-app alerts for books, bills &amp; invoices
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reminder settings"
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--bg-border)',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              width: 30,
              height: 30,
              borderRadius: 8,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 20, overflowY: 'auto' }}>
          {/* Master Enable Toggle */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 16px',
              borderRadius: 12,
              background: config.enabled
                ? 'linear-gradient(135deg, var(--accent-dim), rgba(124, 58, 237, 0.08))'
                : 'var(--bg-surface)',
              border: `1px solid ${config.enabled ? 'var(--accent-border)' : 'var(--bg-border)'}`,
              transition: 'all 0.2s',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                  Daily Automated Reminder
                </span>
                <Badge variant={config.enabled ? 'success' : 'default'}>
                  {config.enabled ? 'Active' : 'Paused'}
                </Badge>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                {config.enabled
                  ? `Scheduled every day at ${formatTimeDisplay(config.time)} WAT`
                  : 'Turn on to receive daily bookkeeping & cash flow alerts'}
              </div>
            </div>
            <label style={{ position: 'relative', display: 'inline-block', width: 46, height: 26, cursor: 'pointer', flexShrink: 0 }}>
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => setConfig((prev) => ({ ...prev, enabled: e.target.checked }))}
                style={{ opacity: 0, width: 0, height: 0 }}
              />
              <span
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: 26,
                  background: config.enabled ? 'linear-gradient(135deg, var(--accent-primary), #7c3aed)' : 'var(--bg-border)',
                  transition: '0.2s',
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    height: 20,
                    width: 20,
                    left: config.enabled ? 23 : 3,
                    bottom: 3,
                    borderRadius: '50%',
                    background: 'white',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                    transition: '0.2s',
                  }}
                />
              </span>
            </label>
          </div>

          {/* Time Picker */}
          <div>
            <label style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', display: 'block', marginBottom: 8 }}>
              Delivery Time
            </label>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <input
                type="time"
                value={config.time}
                onChange={(e) => setConfig((prev) => ({ ...prev, time: e.target.value }))}
                style={{
                  flex: 1,
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--bg-border)',
                  color: 'var(--text-primary)',
                  fontSize: 15,
                  fontWeight: 700,
                  fontFamily: 'Space Grotesk, sans-serif',
                }}
              />
              <div
                style={{
                  padding: '10px 16px',
                  borderRadius: 10,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--accent-border)',
                  fontSize: 14,
                  fontWeight: 700,
                  color: 'var(--accent-light)',
                  minWidth: 106,
                  textAlign: 'center',
                }}
              >
                {formatTimeDisplay(config.time)}
              </div>
            </div>

            {/* Presets */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
              {PRESET_TIMES.map((p) => {
                const isSelected = config.time === p.time;
                return (
                  <button
                    key={p.time}
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, time: p.time }))}
                    style={{
                      padding: '5px 11px',
                      borderRadius: 999,
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: `1px solid ${isSelected ? 'var(--accent-primary)' : 'var(--bg-border)'}`,
                      background: isSelected ? 'var(--accent-primary)' : 'var(--bg-surface)',
                      color: isSelected ? 'white' : 'var(--text-secondary)',
                      transition: 'all 0.15s',
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {parseInt(config.time.split(':')[0], 10) < 6 && (
              <div
                style={{
                  marginTop: 10,
                  padding: '9px 12px',
                  background: 'rgba(245, 158, 11, 0.1)',
                  border: '1px solid rgba(245, 158, 11, 0.28)',
                  borderRadius: 10,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 12, color: 'var(--warning)' }}>
                  {formatTimeDisplay(config.time)} is early morning. Did you mean evening?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const [h, m] = config.time.split(':').map(Number);
                    const pmHour = (h + 12) % 24;
                    setConfig((prev) => ({
                      ...prev,
                      time: `${String(pmHour).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
                    }));
                  }}
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: 'var(--warning)',
                    background: 'none',
                    border: '1px solid var(--warning)',
                    borderRadius: 6,
                    padding: '3px 9px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Switch to PM
                </button>
              </div>
            )}
          </div>

          {/* Trigger Criteria */}
          <div>
            <label style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', display: 'block', marginBottom: 8 }}>
              Smart Alert Triggers
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {triggerRules.map((rule) => (
                <label
                  key={rule.key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '10px 13px',
                    borderRadius: 10,
                    background: rule.checked ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                    border: `1px solid ${rule.checked ? 'var(--accent-border)' : 'var(--bg-border)'}`,
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{rule.title}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 1 }}>{rule.subtitle}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={rule.checked}
                    onChange={(e) => rule.onChange(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: 'var(--accent-primary)', cursor: 'pointer', flexShrink: 0 }}
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Delivery Channels */}
          <div>
            <label style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', display: 'block', marginBottom: 8 }}>
              Delivery Channels
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  padding: '13px 15px',
                  borderRadius: 12,
                  background: 'var(--bg-surface)',
                  border: `1px solid ${isSubscribed ? 'rgba(34, 197, 94, 0.28)' : 'var(--bg-border)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 10,
                      background: isSubscribed ? 'var(--success-dim)' : 'var(--accent-dim)',
                      color: isSubscribed ? 'var(--success)' : 'var(--accent-light)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {isSubscribed ? <ShieldCheck size={17} /> : <Bell size={17} />}
                  </div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                      Background Push Alerts
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                      Delivers to your phone or desktop even when ROVA is closed
                    </div>
                  </div>
                </div>

                {browserPermission === 'denied' ? (
                  <Badge variant="error">Blocked</Badge>
                ) : isSubscribed ? (
                  <Badge variant="success">Active</Badge>
                ) : (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleEnableWebPush}
                    disabled={subscribing}
                  >
                    {subscribing ? 'Connecting...' : 'Enable'}
                  </Button>
                )}
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '11px 14px',
                  borderRadius: 10,
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--bg-border)',
                  fontSize: 13,
                  cursor: 'pointer',
                  color: 'var(--text-primary)',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                  <Volume2 size={15} color="var(--text-muted)" />
                  <span>Play a gentle chime on reminder alerts</span>
                </span>
                <input
                  type="checkbox"
                  checked={config.sound}
                  onChange={(e) => setConfig((prev) => ({ ...prev, sound: e.target.checked }))}
                  style={{ width: 16, height: 16, accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
                />
              </label>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '15px 22px',
            borderTop: '1px solid var(--bg-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--bg-elevated)',
            gap: 10,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--text-muted)' }}>
            <Sparkles size={13} color="var(--accent-light)" />
            Synced automatically across your devices
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleSave}
              icon={savedSuccess ? <Check size={14} /> : undefined}
            >
              {savedSuccess ? 'Saved' : 'Save Schedule'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
