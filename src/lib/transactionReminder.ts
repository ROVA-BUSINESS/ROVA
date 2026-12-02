import { showServiceWorkerNotification, syncReminderScheduleToDatabase } from './webPush.ts';
import { supabase } from './supabase.ts';

export interface TransactionReminderConfig {
  enabled: boolean;
  time: string; // "HH:mm", e.g. "20:00"
  onlyIfMissingToday: boolean;
  checkUncategorized: boolean;
  checkBillsDue: boolean;
  checkInvoicesDue: boolean;
  notifyBrowser: boolean;
  notifyInApp: boolean;
  sound: boolean;
  lastTriggeredDate?: string; // "YYYY-MM-DD"
}

export const DEFAULT_REMINDER_CONFIG: TransactionReminderConfig = {
  enabled: true,
  time: '20:00', // 8:00 PM default
  onlyIfMissingToday: true,
  checkUncategorized: true,
  checkBillsDue: true,
  checkInvoicesDue: true,
  notifyBrowser: true,
  notifyInApp: true,
  sound: true,
};

const STORAGE_PREFIX = 'rova_tx_reminder_';

export function getReminderConfig(userId: string): TransactionReminderConfig {
  if (!userId) return DEFAULT_REMINDER_CONFIG;
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return DEFAULT_REMINDER_CONFIG;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_REMINDER_CONFIG, ...parsed };
  } catch {
    return DEFAULT_REMINDER_CONFIG;
  }
}

function getLocalDateStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function saveReminderConfig(userId: string, config: TransactionReminderConfig): void {
  if (!userId) return;
  try {
    const existing = getReminderConfig(userId);
    if (existing.time !== config.time || existing.enabled !== config.enabled) {
      delete config.lastTriggeredDate;
    }
    localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(config));
    window.dispatchEvent(new CustomEvent('rova-reminder-settings-updated', { detail: config }));
    syncReminderScheduleToDatabase(userId, config).catch(() => {});
  } catch (err) {
    console.error('Failed to save reminder config:', err);
  }
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  try {
    const res = await Notification.requestPermission();
    return res;
  } catch {
    return 'denied';
  }
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function playReminderSound() {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    
    // Clear, audible 3-tone chime (F#5 - A5 - D6)
    const now = ctx.currentTime;
    const tones = [
      { freq: 739.99, start: 0, duration: 0.22, gain: 0.35 },
      { freq: 880.00, start: 0.12, duration: 0.25, gain: 0.4 },
      { freq: 1174.66, start: 0.24, duration: 0.55, gain: 0.45 },
    ];

    for (const t of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(t.freq, now + t.start);
      gain.gain.setValueAtTime(t.gain, now + t.start);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t.start + t.duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t.start);
      osc.stop(now + t.start + t.duration);
    }
  } catch (err) {
    console.warn('Could not play reminder sound:', err);
  }
}

export interface ReminderCheckResult {
  todayTxCount: number;
  uncategorizedCount: number;
  dueBillsCount: number;
  overdueBillsCount: number;
  dueInvoicesCount: number;
  overdueInvoicesCount: number;
  shouldAlert: boolean;
  reason: string;
  actionUrl: string;
  actionLabel: string;
}

export async function checkDailyReminderCriteria(userId: string, config: TransactionReminderConfig): Promise<ReminderCheckResult> {
  const today = new Date();
  const todayStr = getLocalDateStr(today);
  const in3Days = new Date(today);
  in3Days.setDate(in3Days.getDate() + 3);
  const in3DaysStr = getLocalDateStr(in3Days);

  const checkBills = config.checkBillsDue !== false;
  const checkInvoices = config.checkInvoicesDue !== false;

  const [todayRes, uncatRes, billsRes, invoicesRes] = await Promise.all([
    supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('date', todayStr),
    supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .is('category_id', null),
    checkBills
      ? supabase
          .from('bills')
          .select('id, due_date, status')
          .eq('user_id', userId)
          .in('status', ['unpaid', 'partially_paid', 'overdue'])
          .lte('due_date', in3DaysStr)
      : Promise.resolve({ data: [] as any[] }),
    checkInvoices
      ? supabase
          .from('invoices')
          .select('id, due_date, status')
          .eq('user_id', userId)
          .in('status', ['sent', 'unpaid', 'partially_paid', 'overdue'])
          .lte('due_date', in3DaysStr)
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const todayTx = todayRes.count || 0;
  const uncatTx = uncatRes.count || 0;
  const openBills = (billsRes.data || []) as Array<{ id: string; due_date: string; status: string }>;
  const openInvoices = (invoicesRes.data || []) as Array<{ id: string; due_date: string; status: string }>;

  const overdueBillsCount = openBills.filter((b) => b.status === 'overdue' || b.due_date < todayStr).length;
  const dueBillsCount = openBills.length;
  const overdueInvoicesCount = openInvoices.filter((i) => i.status === 'overdue' || i.due_date < todayStr).length;
  const dueInvoicesCount = openInvoices.length;

  let shouldAlert = false;
  const parts: string[] = [];
  let actionUrl = '/app/transactions';
  let actionLabel = 'View Transactions';

  if (config.onlyIfMissingToday && todayTx === 0) {
    shouldAlert = true;
    parts.push('No transactions recorded yet today');
  }

  if (config.checkUncategorized && uncatTx > 0) {
    shouldAlert = true;
    parts.push(`${uncatTx} uncategorised transaction${uncatTx > 1 ? 's' : ''} need review`);
  }

  if (checkBills && dueBillsCount > 0) {
    shouldAlert = true;
    parts.push(
      overdueBillsCount > 0
        ? `${dueBillsCount} bill${dueBillsCount > 1 ? 's' : ''} due/overdue (${overdueBillsCount} overdue)`
        : `${dueBillsCount} bill${dueBillsCount > 1 ? 's' : ''} due soon`
    );
    if (parts.length === 1) {
      actionUrl = '/app/bills';
      actionLabel = 'View Bills';
    }
  }

  if (checkInvoices && dueInvoicesCount > 0) {
    shouldAlert = true;
    parts.push(
      overdueInvoicesCount > 0
        ? `${dueInvoicesCount} invoice${dueInvoicesCount > 1 ? 's' : ''} due/overdue (${overdueInvoicesCount} overdue)`
        : `${dueInvoicesCount} invoice${dueInvoicesCount > 1 ? 's' : ''} awaiting payment`
    );
    if (parts.length === 1) {
      actionUrl = '/app/invoices';
      actionLabel = 'View Invoices';
    }
  }

  // If user disabled all conditions, alert unconditionally at the set time
  if (!config.onlyIfMissingToday && !config.checkUncategorized && !checkBills && !checkInvoices) {
    shouldAlert = true;
    parts.push('Daily check-in: record your daily sales, expenses, bills, and invoices');
  }

  return {
    todayTxCount: todayTx,
    uncategorizedCount: uncatTx,
    dueBillsCount,
    overdueBillsCount,
    dueInvoicesCount,
    overdueInvoicesCount,
    shouldAlert,
    reason: parts.length > 0 ? `${parts.join('. ')}.` : 'Keep your books up to date.',
    actionUrl,
    actionLabel,
  };
}

export async function fireReminderAlert(params: {
  userId: string;
  config: TransactionReminderConfig;
  customTitle?: string;
  customBody?: string;
  actionUrl?: string;
  actionLabel?: string;
}): Promise<void> {
  const { userId, config, customTitle, customBody, actionUrl, actionLabel } = params;

  const title = customTitle || 'ROVA Daily Reminder';
  const body = customBody || `It's ${formatTimeDisplay(config.time)} — time to review today's transactions, due bills, and invoices.`;
  const targetUrl = actionUrl || '/app/transactions';
  const targetLabel = actionLabel || 'Open ROVA';

  // 1. Play sound if enabled
  if (config.sound) {
    await playReminderSound();
  }

  // 2. OS/Lock-screen notification via Service Worker (works outside the app window too)
  if (config.notifyBrowser && typeof window !== 'undefined') {
    try {
      await showServiceWorkerNotification({
        title,
        body,
        url: targetUrl,
        tag: 'rova-transaction-reminder',
      });
    } catch (err) {
      console.warn('Browser push notification error:', err);
    }
  }

  // 3. In-app notification
  if (config.notifyInApp) {
    try {
      await supabase.from('notifications').insert({
        user_id: userId,
        type: 'info',
        severity: 'info',
        title,
        body,
        action_url: targetUrl,
        action_label: targetLabel,
        is_read: false,
        is_dismissed: false,
      });
      window.dispatchEvent(new CustomEvent('unread-notifications-updated'));
    } catch (err) {
      console.warn('In-app notification insert error:', err);
    }
  }

  // 4. In-app banner event
  window.dispatchEvent(
    new CustomEvent('transaction-reminder-banner', {
      detail: { title, body },
    })
  );
}

export async function runReminderCheckIfDue(userId: string): Promise<boolean> {
  if (!userId) return false;
  const config = getReminderConfig(userId);
  if (!config.enabled) return false;

  const todayStr = getLocalDateStr();

  // Already fired today
  if (config.lastTriggeredDate === todayStr) {
    return false;
  }

  // Parse reminder time
  const [remHour, remMin] = config.time.split(':').map(Number);
  const now = new Date();
  const currentHour = now.getHours();
  const currentMin = now.getMinutes();

  const isDue = currentHour > remHour || (currentHour === remHour && currentMin >= remMin);
  if (!isDue) {
    return false;
  }

  // Check conditions
  const criteria = await checkDailyReminderCriteria(userId, config);
  if (!criteria.shouldAlert) {
    return false;
  }

  // Trigger alert
  await fireReminderAlert({
    userId,
    config,
    customBody: `It's ${formatTimeDisplay(config.time)} — ${criteria.reason}`,
    actionUrl: criteria.actionUrl,
    actionLabel: criteria.actionLabel,
  });

  // Mark triggered today
  config.lastTriggeredDate = todayStr;
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(config));
  } catch {}
  return true;
}

export function formatTimeDisplay(timeStr: string): string {
  if (!timeStr) return '';
  const [hStr, mStr] = timeStr.split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(h) || isNaN(m)) return timeStr;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const displayH = h % 12 || 12;
  const displayM = m < 10 ? `0${m}` : m;
  return `${displayH}:${displayM} ${ampm}`;
}
