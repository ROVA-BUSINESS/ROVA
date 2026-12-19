import WhatsAppIcon from '../ui/WhatsAppIcon';
import { registerServiceWorker, subscribeToPush, isPushSupported, syncReminderScheduleToDatabase } from '../../lib/webPush.ts';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { prefetchRoute, scheduleCoreRoutePrefetch } from '../../lib/routePrefetch';
import {
  Bell, Search, ArrowLeft, Sun, Moon, Home, ArrowLeftRight, Receipt, Package, LayoutGrid, Clock, X,
  Landmark, FileText, Users, FileMinus, Wallet, Repeat, BookOpen, BarChart3, Sparkles, Calculator,
  Briefcase, UserPlus, StickyNote, Gift, CreditCard, LifeBuoy, Settings as SettingsIcon, LogOut,
} from 'lucide-react';
import Sidebar from './Sidebar';
import { useMobile } from '../../hooks/useMobile';
import { useTheme } from '../../contexts/ThemeContext';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useSubscription } from '../../contexts/SubscriptionContext';
import Button from '../ui/Button';
import { getReminderConfig, runReminderCheckIfDue } from '../../lib/transactionReminder';
import SearchModal from '../SearchModal';
import BusinessOnboardingModal from '../onboarding/BusinessOnboardingModal';
import ProductOnboardingTour from '../onboarding/ProductOnboardingTour';
import { AssistantProvider } from '../../contexts/AssistantContext';
import FloatingAssistant from '../assistant/FloatingAssistant';
import OfflineSyncBanner from '../pwa/OfflineSyncBanner';
import PushNotificationPrompt from '../PushNotificationPrompt';
import WhatsAppConnectModal, { ROVA_WHATSAPP_URL } from '../WhatsAppConnectModal';


export default function AppLayout() {
  const [waComingSoon, setWaComingSoon] = useState(false);
  const [isWaConnectOpen, setIsWaConnectOpen] = useState(false);
  const { user, profile, isStaff, staffData, refreshAuth, signOut } = useAuth();
  const { isBusiness } = useSubscription();

  const handleMobileSignOut = async () => {
    setIsMoreGridOpen(false);
    await signOut();
    navigate('/login');
  };
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useMobile();
  const [unreadCount, setUnreadCount] = useState(0);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMoreGridOpen, setIsMoreGridOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [reminderBanner, setReminderBanner] = useState<{ title: string; body: string } | null>(null);

  const showBackButton = location.pathname !== '/app/dashboard' && location.pathname !== '/app';

  const mobileNavTabs = [
    { label: 'Home', path: '/app/dashboard', icon: Home, match: (p: string) => p === '/app/dashboard' || p === '/app' },
    { label: 'Transactions', path: '/app/transactions', icon: ArrowLeftRight, match: (p: string) => p.startsWith('/app/transactions') },
    { label: 'Invoice', path: '/app/invoices', icon: Receipt, match: (p: string) => p.startsWith('/app/invoices') || p.startsWith('/app/receipts') },
    { label: 'Inventory', path: '/app/inventory', icon: Package, match: (p: string) => p.startsWith('/app/inventory') },
    { label: 'More', isAction: true, icon: LayoutGrid, onClick: () => setIsMoreGridOpen((v) => !v), match: () => isMoreGridOpen },
  ];

  const mobileAppTiles = [
    { label: 'Invoices', path: '/app/invoices', icon: FileText, color: '#8b5cf6', staffOk: true },
    { label: 'Receipts', path: '/app/receipts', icon: Receipt, color: '#0ea5e9', staffOk: true },
    { label: 'Inventory', path: '/app/inventory', icon: Package, color: '#f97316', staffOk: true },
    { label: 'Banking', path: '/app/payment', icon: Landmark, color: '#10b981', staffOk: true },
    { label: 'Customers', path: '/app/customers', icon: Users, color: '#6366f1', staffOk: true },
    { label: 'Credit Notes', path: '/app/credit-notes', icon: FileMinus, color: '#f59e0b', staffOk: true },
    { label: 'Expenses', path: '/app/expenses', icon: Wallet, color: '#f43f5e', staffOk: true },
    { label: 'Recurring', path: '/app/recurring', icon: Repeat, color: '#8b5cf6', staffOk: false },
    { label: 'Accounting Hub', path: '/app/accounting', icon: BookOpen, color: '#7c3aed', staffOk: false },
    { label: 'Reports', path: '/app/reports', icon: BarChart3, color: '#14b8a6', staffOk: false },
    { label: 'ROVA AI', path: '/app/assistant', icon: Sparkles, color: '#a855f7', staffOk: true },
    { label: 'Tax', path: '/app/tax', icon: Calculator, color: '#ef4444', staffOk: false },
    { label: 'Payroll', path: '/app/payroll', icon: Briefcase, color: '#3b82f6', staffOk: false },
    { label: 'Team', path: '/app/team', icon: UserPlus, color: '#06b6d4', staffOk: false },
    { label: 'Notes', path: '/app/notes', icon: StickyNote, color: '#eab308', staffOk: false },
    { label: 'Alerts', path: '/app/notifications', icon: Bell, color: '#ec4899', staffOk: false },
    { label: 'Refer & Earn', path: '/app/referrals', icon: Gift, color: '#22c55e', staffOk: false },
    { label: 'Billing', path: '/app/billing', icon: CreditCard, color: '#6366f1', staffOk: false },
    { label: 'Support', path: '/app/support', icon: LifeBuoy, color: '#0ea5e9', staffOk: true },
    { label: 'Settings', path: '/app/settings', icon: SettingsIcon, color: '#64748b', staffOk: true },
  ].filter((t) => !isStaff || t.staffOk);

  const displayName = profile?.full_name || profile?.business_name || user?.email?.split('@')[0] || 'User';
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  };
  const initials = getInitials(displayName);

  const [setupDismissed, setSetupDismissed] = useState(false);
  const needsSetup = isStaff && staffData?.status === 'pending' && !setupDismissed;
  const [setupLoading, setSetupLoading] = useState(false);
  const [setupError, setSetupError] = useState('');

  useEffect(() => {
    if (!user?.id) return;
    loadUnread();

    const handleUpdateEvent = () => {
      loadUnread();
    };
    window.addEventListener('unread-notifications-updated', handleUpdateEvent);

    const channel = supabase
      .channel('realtime-notifications')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          loadUnread();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'ai_pending_clarifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          loadUnread();
        }
      )
      .subscribe();

    return () => {
      window.removeEventListener('unread-notifications-updated', handleUpdateEvent);
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  // Register Web Push Service Worker and ensure background push subscription stays synced
  useEffect(() => {
    registerServiceWorker();
  }, []);

  useEffect(() => {
    return scheduleCoreRoutePrefetch(isStaff);
  }, [isStaff]);

  useEffect(() => {
    if (!user?.id) return;
    if (isPushSupported() && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      subscribeToPush(user.id)
        .then(() => syncReminderScheduleToDatabase(user.id, getReminderConfig(user.id)))
        .catch(() => {});
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    runReminderCheckIfDue(user.id);
    const interval = setInterval(() => {
      runReminderCheckIfDue(user.id);
    }, 30000);

    const handleReminderBanner = (e: any) => {
      if (e.detail) {
        setReminderBanner(e.detail);
      }
    };
    window.addEventListener('transaction-reminder-banner', handleReminderBanner);

    return () => {
      clearInterval(interval);
      window.removeEventListener('transaction-reminder-banner', handleReminderBanner);
    };
  }, [user?.id]);

  async function loadUnread() {
    if (!user?.id) return;
    try {
      // Single query returns both unread IDs and count (eliminates duplicate notifications fetch)
      const [notifRes, clarRes] = await Promise.all([
        supabase
          .from('notifications')
          .select('id')
          .eq('user_id', user.id)
          .eq('is_read', false)
          .eq('is_dismissed', false),
        supabase
          .from('ai_pending_clarifications')
          .select('id, notification_id')
          .eq('user_id', user.id)
          .eq('status', 'pending')
      ]);

      const unreadNotifs = notifRes.data || [];
      const notifCount = unreadNotifs.length;
      const pendingClars = clarRes.data || [];

      const unreadNotifIds = new Set(unreadNotifs.map(n => n.id));
      const readClarIds = new Set(JSON.parse(localStorage.getItem('read_clarifications') || '[]'));

      let extraCount = 0;
      pendingClars.forEach(clar => {
        const hasUnreadNotif = clar.notification_id && unreadNotifIds.has(clar.notification_id);
        const isClarRead = readClarIds.has(clar.id);
        
        if (!hasUnreadNotif && !isClarRead) {
          extraCount++;
        }
      });

      setUnreadCount(notifCount + extraCount);
    } catch (err) {
      console.error('Error loading unread notifications:', err);
    }
  }

  async function handleNotificationClick() {
    navigate('/app/notifications');
    setUnreadCount(0);
    if (!user?.id) return;

    try {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false);

      const { data: pendingClars } = await supabase
        .from('ai_pending_clarifications')
        .select('id')
        .eq('user_id', user.id)
        .eq('status', 'pending');

      if (pendingClars && pendingClars.length > 0) {
        const readClarIds = JSON.parse(localStorage.getItem('read_clarifications') || '[]');
        pendingClars.forEach(clar => {
          if (!readClarIds.includes(clar.id)) {
            readClarIds.push(clar.id);
          }
        });
        localStorage.setItem('read_clarifications', JSON.stringify(readClarIds));
      }
    } catch (err) {
      console.error('Error clearing notifications on click:', err);
    }
  }

  async function handleSetupComplete(e: FormEvent) {
    e.preventDefault();
    setSetupLoading(true);
    setSetupError('');

    try {
      // 1. Try secure RPC activation first (bypasses RLS issues safely)
      const { data: rpcData, error: rpcError } = await supabase.rpc('activate_team_member');

      let activated = !rpcError && (rpcData as any)?.success;

      // 2. Fallback to direct table update if RPC failed or not yet deployed
      if (!activated && staffData?.id) {
        const { error: dbError } = await supabase
          .from('team_members')
          .update({
            status: 'active',
            joined_at: new Date().toISOString(),
            member_id: user?.id,
          })
          .eq('id', staffData.id);

        if (dbError) {
          throw new Error(dbError.message);
        }
      }

      setSetupDismissed(true);
      await refreshAuth();
    } catch (err: any) {
      setSetupError(err?.message || 'Failed to complete setup. Please try again.');
    } finally {
      setSetupLoading(false);
    }
  }

  return (
    <AssistantProvider>
      <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', background: 'var(--bg-base)' }}>
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>
        <div style={{
          height: 48, flexShrink: 0, display: 'flex', alignItems: 'center', 
          justifyContent: 'space-between',
          padding: '0 20px', borderBottom: '1px solid var(--bg-border)', background: 'var(--bg-surface)',
          gap: 8,
        }}>
          {/* Left area */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {isMobile ? (
              <>
                {showBackButton ? (
                  <button 
                    onClick={() => navigate(-1)}
                    style={{ 
                      color: 'var(--text-primary)', 
                      padding: 4, 
                      display: 'flex', 
                      alignItems: 'center',
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer'
                    }}
                    title="Go Back"
                  >
                    <ArrowLeft size={20} />
                  </button>
                ) : null}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    background: theme === 'light' ? '#e5e7eb' : '#27272a',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--text-primary)',
                    fontSize: 13,
                    fontWeight: 700,
                    flexShrink: 0,
                  }}>
                    {displayName.charAt(0).toUpperCase()}
                  </div>
                  <span style={{
                    fontSize: 15,
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    maxWidth: 160,
                  }}>
                    {displayName}
                  </span>
                </div>
              </>
            ) : (
              showBackButton && (
                <button 
                  onClick={() => navigate(-1)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 12px',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--bg-border)',
                    color: 'var(--text-muted)',
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={e => { 
                    (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)'; 
                    (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)'; 
                  }}
                  onMouseLeave={e => { 
                    (e.currentTarget as HTMLElement).style.background = 'var(--bg-surface)'; 
                    (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; 
                  }}
                >
                  <ArrowLeft size={16} />
                  Back
                </button>
              )
            )}
          </div>

          {/* Right area */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* WhatsApp Link */}
            <button
              type="button"
              onClick={() => {
                if (isBusiness) {
                  if (profile?.phone?.trim()) {
                    window.open(ROVA_WHATSAPP_URL, '_blank', 'noopener,noreferrer');
                  } else {
                    setIsWaConnectOpen(true);
                  }
                } else {
                  setWaComingSoon(true);
                  setTimeout(() => setWaComingSoon(false), 3000);
                }
              }}
              style={{
                position: 'relative',
                height: 34,
                padding: !isBusiness && waComingSoon ? '0 10px' : '0 8px',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                justifyContent: 'center',
                borderRadius: 'var(--radius-md)',
                color: isBusiness ? '#25D366' : (waComingSoon ? '#25D366' : 'var(--text-muted)'),
                transition: 'all 0.15s',
                background: !isBusiness && waComingSoon ? 'rgba(37, 211, 102, 0.12)' : 'transparent',
                border: !isBusiness && waComingSoon ? '1px solid rgba(37, 211, 102, 0.3)' : 'none',
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 600,
              }}
              title={
                isBusiness
                  ? 'Chat with ROVA AI on WhatsApp'
                  : (waComingSoon ? 'WhatsApp transaction logging is coming soon' : 'WhatsApp')
              }
            >
              <WhatsAppIcon size={20} color={isBusiness || waComingSoon ? '#25D366' : 'currentColor'} />
              {!isBusiness && waComingSoon && <span>Coming Soon</span>}
            </button>

            <button onClick={handleNotificationClick}
              style={{ position: 'relative', width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 'var(--radius-md)', color: 'var(--text-muted)', transition: 'all 0.15s', background: 'transparent' }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
              title="Notifications"
            >
              <Bell size={16} />
              {unreadCount > 0 && (
                <span style={{
                  position: 'absolute',
                  top: 2,
                  right: 2,
                  minWidth: 14,
                  height: 14,
                  borderRadius: 7,
                  background: 'var(--error)',
                  color: 'white',
                  fontSize: 8,
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 3px',
                  border: '1.5px solid var(--bg-surface)',
                }}>
                  {unreadCount}
                </span>
              )}
            </button>
            
            <button data-tour="global-search-btn" onClick={() => setIsSearchOpen(true)}
              style={{ position: 'relative', width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 'var(--radius-md)', color: 'var(--text-muted)', transition: 'all 0.15s', background: 'transparent' }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
              title="Search (Press /)"
            >
              <Search size={16} />
            </button>

            {/* Light/Dark Mode Toggle */}
            <button onClick={toggleTheme}
              style={{ position: 'relative', width: 34, height: 34, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 'var(--radius-md)', color: 'var(--text-muted)', transition: 'all 0.15s', background: 'transparent' }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'var(--bg-hover)'; (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)'; }}
              title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>

            {/* Settings / Profile Avatar Button */}
            {!isMobile && (
            <button
              onClick={() => navigate('/app/settings')}
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-light))',
                color: 'white',
                fontSize: 12,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                border: 'none',
                padding: 0,
                marginLeft: 8,
                flexShrink: 0,
                transition: 'transform 0.15s ease, filter 0.15s ease',
              }}
              onMouseEnter={e => {
                const el = e.currentTarget as HTMLElement;
                el.style.transform = 'scale(1.05)';
                el.style.filter = 'brightness(1.1)';
              }}
              onMouseLeave={e => {
                const el = e.currentTarget as HTMLElement;
                el.style.transform = 'scale(1)';
                el.style.filter = 'brightness(1)';
              }}
              title="Settings"
            >
              {profile?.avatar_url ? (
                <img 
                  src={profile.avatar_url} 
                  alt="Avatar" 
                  style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} 
                />
              ) : (
                initials
              )}
            </button>
            )}
          </div>
        </div>
        <main style={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          paddingBottom: isMobile ? 'calc(65px + env(safe-area-inset-bottom, 0px))' : 0,
        }}>
          {user?.id && <PushNotificationPrompt userId={user.id} />}
          {reminderBanner && (
            <div style={{
              margin: '12px 16px 0', padding: '12px 16px',
              borderRadius: 'var(--radius-md)',
              background: 'linear-gradient(135deg, var(--accent-dim), var(--bg-elevated))',
              border: '1px solid var(--accent-border)',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              gap: 12, flexWrap: 'wrap', animation: 'fadeIn 0.25s ease'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{
                  width: 32, height: 32, borderRadius: 'var(--radius-md)',
                  background: 'var(--accent-primary)', color: 'white',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                }}>
                  <Clock size={16} />
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {reminderBanner.title}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    {reminderBanner.body}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Button variant="primary" size="sm" onClick={() => { setReminderBanner(null); navigate('/app/transactions'); }}>
                  Open Transactions
                </Button>
                <button
                  onClick={() => setReminderBanner(null)}
                  style={{
                    background: 'none', border: 'none', color: 'var(--text-muted)',
                    cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center'
                  }}
                  title="Dismiss banner"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          )}
          <OfflineSyncBanner />
          <Suspense
            fallback={
              <div style={{
                minHeight: '55vh',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                padding: 32,
              }}>
                <div style={{
                  width: 28,
                  height: 28,
                  border: '2.5px solid var(--bg-border)',
                  borderTopColor: 'var(--accent-primary)',
                  borderRadius: '50%',
                  animation: 'spin 0.7s linear infinite',
                }} />
                <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Loading page...</span>
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>

      {/* Mobile Phone-Style App Launcher Grid ("More") */}
      {isMobile && isMoreGridOpen && (
        <div
          onClick={() => setIsMoreGridOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 45,
            background: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center',
            animation: 'fadeIn 0.18s ease',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxHeight: '82vh',
              overflowY: 'auto',
              background: theme === 'light' ? '#ffffff' : '#141418',
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              borderTop: '1px solid var(--bg-border)',
              padding: '14px 18px calc(24px + env(safe-area-inset-bottom, 0px))',
              boxShadow: '0 -12px 40px rgba(0, 0, 0, 0.45)',
            }}
          >
            <div style={{ width: 40, height: 4, borderRadius: 99, background: 'var(--bg-border)', margin: '0 auto 14px' }} />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, gap: 10 }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)' }}>All RovaFlow Apps</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Tap any feature to open</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  onClick={handleMobileSignOut}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 12px',
                    borderRadius: 99,
                    background: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                    color: '#ef4444',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <LogOut size={14} />
                  Log Out
                </button>
                <button
                  type="button"
                  onClick={() => setIsMoreGridOpen(false)}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--bg-border)',
                    color: 'var(--text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: '16px 10px',
              }}
            >
              {mobileAppTiles.map((app) => {
                const Icon = app.icon;
                const isCurrent = location.pathname.startsWith(app.path);
                return (
                  <button
                    key={app.path}
                    type="button"
                    onMouseEnter={() => prefetchRoute(app.path)}
                    onFocus={() => prefetchRoute(app.path)}
                    onTouchStart={() => prefetchRoute(app.path)}
                    onClick={() => {
                      setIsMoreGridOpen(false);
                      navigate(app.path);
                    }}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 7,
                      background: 'transparent',
                      border: 'none',
                      padding: '4px 2px',
                      cursor: 'pointer',
                    }}
                  >
                    <div
                      style={{
                        width: 54,
                        height: 54,
                        borderRadius: 16,
                        background: `${app.color}1c`,
                        border: `1.5px solid ${isCurrent ? app.color : `${app.color}38`}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: app.color,
                        boxShadow: isCurrent ? `0 0 0 3px ${app.color}26` : '0 4px 12px rgba(0,0,0,0.12)',
                      }}
                    >
                      <Icon size={23} strokeWidth={2} />
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: isCurrent ? 700 : 500,
                        color: isCurrent ? 'var(--text-primary)' : 'var(--text-secondary)',
                        textAlign: 'center',
                        lineHeight: 1.2,
                        maxWidth: '100%',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                      }}
                    >
                      {app.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              style={{
                marginTop: 22,
                paddingTop: 14,
                borderTop: '1px solid var(--bg-border)',
              }}
            >
              <button
                type="button"
                onClick={handleMobileSignOut}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  padding: '12px 16px',
                  borderRadius: 12,
                  background: 'rgba(239, 68, 68, 0.08)',
                  border: '1px solid rgba(239, 68, 68, 0.22)',
                  color: '#ef4444',
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <LogOut size={17} />
                Log Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      {isMobile && (
        <nav style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          height: 'calc(58px + env(safe-area-inset-bottom, 0px))',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          background: theme === 'light' ? '#ffffff' : '#141416',
          borderTop: '1px solid var(--bg-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-around',
          zIndex: 35,
          userSelect: 'none',
        }}>
          {mobileNavTabs.map((tab) => {
            const Icon = tab.icon;
            const active = tab.isAction ? tab.match() : tab.match(location.pathname);
            return (
              <button
                key={tab.label}
                data-tour={`mobile-nav-${tab.label.toLowerCase()}`}
                onClick={() => {
                  if (tab.isAction) {
                    tab.onClick?.();
                  } else {
                    navigate(tab.path!);
                  }
                }}
                style={{
                  flex: 1,
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 3,
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '6px 0 4px',
                  position: 'relative',
                  color: active ? '#10b981' : (theme === 'light' ? '#71717a' : '#9ca3af'),
                  transition: 'color 0.15s ease',
                }}
              >
                {active && (
                  <div style={{
                    position: 'absolute',
                    top: 0,
                    left: '22%',
                    right: '22%',
                    height: 2.5,
                    background: '#10b981',
                    borderRadius: '0 0 2px 2px',
                  }} />
                )}
                <Icon size={20} strokeWidth={active ? 2.3 : 1.8} />
                <span style={{ fontSize: 11, fontWeight: active ? 600 : 500, letterSpacing: '-0.01em' }}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Trigger Business Onboarding modal for first-time authenticated users */}
      {!isStaff && profile && profile.business_profile_completed === false && (
        <BusinessOnboardingModal />
      )}

      {/* Interactive First-Time User Product Onboarding Tour */}
      <ProductOnboardingTour
        blocked={Boolean(needsSetup || (!isStaff && profile && profile.business_profile_completed === false))}
      />

      {needsSetup && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 9999
        }}>
          <div style={{
            background: 'var(--bg-card)', border: '1px solid var(--bg-border)',
            borderRadius: 'var(--radius-xl)', padding: 32, width: '100%', maxWidth: 400,
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 10px 10px -5px rgba(0, 0, 0, 0.3)',
            animation: 'fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1)'
          }}>
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <div style={{
                width: 52, height: 52, background: '#000000', borderRadius: 14,
                display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px',
                border: '1px solid var(--accent-border)', overflow: 'hidden',
                boxShadow: '0 8px 24px rgba(124, 58, 237, 0.25)'
              }}>
                <img
                  src="/icons/icon-192x192.png"
                  alt="RovaFlow"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
              <h2 style={{ fontSize: 20, marginBottom: 8 }}>Welcome to RovaFlow</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                Your account is ready. Click below to complete your setup and access your dashboard.
              </p>
            </div>

            <form onSubmit={handleSetupComplete} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {setupError && (
                <div style={{ padding: '10px 12px', background: 'var(--error-dim)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 'var(--radius-md)', color: 'var(--error)', fontSize: 13 }}>
                  {setupError}
                </div>
              )}

              <Button variant="primary" loading={setupLoading} type="submit" style={{ width: '100%', justifyContent: 'center' }}>
                Go to Dashboard
              </Button>
            </form>
          </div>
        </div>
      )}
      <SearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
      <WhatsAppConnectModal isOpen={isWaConnectOpen} onClose={() => setIsWaConnectOpen(false)} />
      <FloatingAssistant />
    </div>
  </AssistantProvider>
  );
}
