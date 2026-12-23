import { useEffect, useState } from 'react';
import { Bell, Calendar, CheckCircle2, Mail, Send } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

export interface ReconciliationSettings {
  owner_id: string;
  enabled: boolean;
  frequency: 'monthly' | 'biweekly' | 'weekly';
  day_of_month: number;
  reminder_email: boolean;
  reminder_in_app: boolean;
  last_count_date: string | null;
  next_due_date: string | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  ownerId: string;
  settings: ReconciliationSettings | null;
  onSaved: (next: ReconciliationSettings) => void;
}

function computeNextDue(frequency: 'monthly' | 'biweekly' | 'weekly', dayOfMonth: number): string {
  const now = new Date();
  if (frequency === 'weekly') {
    return new Date(now.getTime() + 7 * 86400000).toISOString().slice(0, 10);
  }
  if (frequency === 'biweekly') {
    return new Date(now.getTime() + 14 * 86400000).toISOString().slice(0, 10);
  }
  const day = Math.min(28, Math.max(1, dayOfMonth || 28));
  const candidate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), day));
  if (candidate.getTime() < now.getTime() - 86400000) {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, day)).toISOString().slice(0, 10);
  }
  return candidate.toISOString().slice(0, 10);
}

export default function ReconciliationScheduleModal({ open, onClose, ownerId, settings, onSaved }: Props) {
  const [enabled, setEnabled] = useState(true);
  const [frequency, setFrequency] = useState<'monthly' | 'biweekly' | 'weekly'>('monthly');
  const [dayOfMonth, setDayOfMonth] = useState(28);
  const [reminderEmail, setReminderEmail] = useState(true);
  const [reminderInApp, setReminderInApp] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!open) return;
    setEnabled(settings?.enabled ?? true);
    setFrequency(settings?.frequency ?? 'monthly');
    setDayOfMonth(settings?.day_of_month ?? 28);
    setReminderEmail(settings?.reminder_email ?? true);
    setReminderInApp(settings?.reminder_in_app ?? true);
    setFeedback('');
  }, [open, settings]);

  async function handleSave() {
    setSaving(true);
    setFeedback('');
    try {
      const nextDueDate = computeNextDue(frequency, dayOfMonth);
      const payload: ReconciliationSettings = {
        owner_id: ownerId,
        enabled,
        frequency,
        day_of_month: Math.min(28, Math.max(1, Number(dayOfMonth) || 28)),
        reminder_email: reminderEmail,
        reminder_in_app: reminderInApp,
        last_count_date: settings?.last_count_date || null,
        next_due_date: nextDueDate,
      };
      const { error } = await supabase
        .from('stock_reconciliation_settings')
        .upsert({ ...payload, updated_at: new Date().toISOString() }, { onConflict: 'owner_id' });
      if (error) throw error;
      onSaved(payload);
      onClose();
    } catch (err: any) {
      setFeedback(`Failed to save schedule: ${err.message || 'Unknown error'}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleSendReminderCheck() {
    setSendingTest(true);
    setFeedback('');
    try {
      const { data, error } = await supabase.functions.invoke('send-stock-reconciliation-reminders', {
        body: { ownerId },
      });
      if (error) throw error;
      const sent = (data?.remindersSent || 0) + (data?.overdueSent || 0);
      setFeedback(
        sent > 0
          ? 'Reminder dispatched via your enabled channels.'
          : 'No reminder due right now (your stock count is not yet within 3 days of due date or overdue).'
      );
    } catch (err: any) {
      setFeedback(`Could not trigger reminder check: ${err.message || 'Unknown error'}`);
    } finally {
      setSendingTest(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Stock Reconciliation Reminder Schedule" size="sm">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13.5, fontWeight: 600 }}>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            style={{ width: 16, height: 16, accentColor: 'var(--accent-primary)' }}
          />
          Enable automatic stock-count reminders
        </label>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Calendar size={13} /> Frequency
          </label>
          <select
            value={frequency}
            onChange={(e) => setFrequency(e.target.value as any)}
            style={{ padding: '9px 12px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 13 }}
          >
            <option value="monthly">Monthly (Recommended)</option>
            <option value="biweekly">Every 2 Weeks</option>
            <option value="weekly">Weekly</option>
          </select>
        </div>

        {frequency === 'monthly' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
              Reminder Day of Month (1–28)
            </label>
            <input
              type="number"
              min={1}
              max={28}
              value={dayOfMonth}
              onChange={(e) => setDayOfMonth(Number(e.target.value))}
              style={{ padding: '9px 12px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)', color: 'var(--text-primary)', fontSize: 13 }}
            />
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px', borderRadius: 10, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>Delivery Channels</div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
            <input type="checkbox" checked={reminderEmail} onChange={(e) => setReminderEmail(e.target.checked)} style={{ accentColor: 'var(--accent-primary)' }} />
            <Mail size={14} /> Email to Business Administrator
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
            <input type="checkbox" checked={reminderInApp} onChange={(e) => setReminderInApp(e.target.checked)} style={{ accentColor: 'var(--accent-primary)' }} />
            <Bell size={14} /> RovaFlow In-App Notifications
          </label>
        </div>

        {settings?.last_count_date && (
          <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={13} color="#16a34a" />
            Last physical count: <strong>{settings.last_count_date}</strong>
          </div>
        )}

        {feedback && (
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', padding: '8px 10px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--bg-border)' }}>
            {feedback}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 4 }}>
          <Button variant="secondary" type="button" icon={<Send size={13} />} loading={sendingTest} onClick={handleSendReminderCheck}>
            Check Due Now
          </Button>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
            <Button variant="primary" type="button" loading={saving} onClick={handleSave}>Save Schedule</Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
