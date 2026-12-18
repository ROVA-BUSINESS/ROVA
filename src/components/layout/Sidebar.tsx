import RobotIcon from "../ui/RobotIcon";
import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Home, ChartBar as BarChart2, FileText, Receipt,
  Settings, LogOut, BookOpen,
  ChevronDown, ChevronRight, ChevronsUpDown,
  Users, Package, Shield, X, NotebookPen, Gift,
  TrendingDown, LifeBuoy
} from 'lucide-react';
import { useMobile } from '../../hooks/useMobile';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { prefetchRoute } from '../../lib/routePrefetch';

// Custom SVG Icons for sidebar panel toggle to ensure compatibility
const PanelLeftCloseIcon = ({ size = 16 }: { size?: number }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="18" height="18" x="3" y="3" rx="2" />
    <path d="M9 3v18" />
    <path d="m16 15-3-3 3-3" />
  </svg>
);

const PanelLeftOpenIcon = ({ size = 16 }: { size?: number }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="18" height="18" x="3" y="3" rx="2" />
    <path d="M9 3v18" />
    <path d="m14 9 3 3-3 3" />
  </svg>
);

const BillingScrollIcon = ({ size = 16, style }: { size?: number; style?: React.CSSProperties }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" style={style}>
    <path d="M5 18V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v1.5h-2.5V5" />
    <path d="M17.5 3v6.5" />
    <path d="M17.5 18.5V19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-1h11.5a2 2 0 0 0 2 2" />
    <line x1="8" y1="7" x2="14" y2="7" />
    <line x1="8" y1="10" x2="12.5" y2="10" />
    <line x1="8" y1="13" x2="11" y2="13" />
    <line x1="8" y1="15.5" x2="11" y2="15.5" />
    <circle cx="17.5" cy="14" r="4.5" stroke="currentColor" strokeWidth="1.9" />
    <path d="M17.5 11.7v4.6" strokeWidth="1.5" />
    <path d="M18.9 12.6c0-.6-.6-1-1.4-1s-1.4.4-1.4 1c0 1.3 2.8.8 2.8 2.2 0 .6-.6 1-1.4 1s-1.4-.4-1.4-1" strokeWidth="1.5" />
  </svg>
);

const BankBuildingIcon = ({ size = 16, style }: { size?: number; style?: React.CSSProperties }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={style}>
    <polygon points="12 3 21 8.5 3 8.5 12 3" />
    <line x1="4" y1="10.5" x2="20" y2="10.5" />
    <line x1="6" y1="10.5" x2="6" y2="17.5" />
    <line x1="10" y1="10.5" x2="10" y2="17.5" />
    <line x1="14" y1="10.5" x2="14" y2="17.5" />
    <line x1="18" y1="10.5" x2="18" y2="17.5" />
    <line x1="4" y1="17.5" x2="20" y2="17.5" />
    <line x1="2.5" y1="20.5" x2="21.5" y2="20.5" />
  </svg>
);

type NavItem = { to: string; icon: React.ElementType; label: string };

type NavGroupItem = {
  type: 'link';
  to: string;
  icon: React.ElementType;
  label: string;
} | {
  type: 'group';
  label: string;
  key: string;
  icon: React.ElementType;
  items: NavItem[];
};

const mainNavItems: NavGroupItem[] = [
  { type: 'link', to: '/app/dashboard', icon: Home, label: 'Home' },
  { type: 'link', to: '/app/payment', icon: BankBuildingIcon, label: 'Banking & Payments' },
  { type: 'link', to: '/app/invoices', icon: Receipt, label: 'Invoices & Receipts' },
  { type: 'link', to: '/app/expenses', icon: TrendingDown, label: 'Bills & Expenses' },
  { type: 'link', to: '/app/reports', icon: BarChart2, label: 'Reports Hub' },
  { type: 'link', to: '/app/assistant', icon: RobotIcon, label: 'AI Assistant' },
  { type: 'link', to: '/app/notes', icon: NotebookPen, label: 'Notes Pad' },
  { type: 'link', to: '/app/referrals', icon: Gift, label: 'Refer & Earn' },
  { type: 'link', to: '/app/accounting', icon: BookOpen, label: 'Accounting Hub' },
  {
    type: 'group',
    label: 'Tax',
    key: 'compliance',
    icon: Shield,
    items: [
      { to: '/app/tax', icon: FileText, label: 'Tax' }
    ]
  },
  {
    type: 'group',
    label: 'Operations',
    key: 'operations',
    icon: Users,
    items: [
      { to: '/app/team', icon: Shield, label: 'Team & Access' },
      { to: '/app/payroll', icon: Users, label: 'Payroll' },
      { to: '/app/inventory', icon: Package, label: 'Inventory' }
    ]
  }
];

type SidebarProps = {
  isOpen?: boolean;
  onClose?: () => void;
};

export default function Sidebar({ isOpen = false, onClose }: SidebarProps) {
  const { user, profile, isStaff, can, signOut } = useAuth();
  const { theme } = useTheme();
  const isMobile = useMobile();
  const navigate = useNavigate();
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(false);
  const [showHeaderDropdown, setShowHeaderDropdown] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set(['accounting', 'compliance', 'operations']));

  async function handleSignOut() {
    await signOut();
    navigate('/login');
  }

  function toggleGroup(key: string, items?: NavItem[]) {
    setCollapsedGroups(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
        items?.forEach(sub => prefetchRoute(sub.to));
      } else {
        next.add(key);
      }
      return next;
    });
  }

  const displayName = profile?.full_name || profile?.business_name || user?.email?.split('@')[0] || 'User';
  // Filter navigation items dynamically based on RBAC permissions
  const visibleNavItems = mainNavItems
    .map(item => {
      if (!isStaff) return item;
      if (item.type === 'link') {
        if (item.to === '/app/dashboard') return item;
        if (item.to === '/app/payment') return can('transactions.view') ? item : null;
        if (item.to === '/app/invoices') return can('transactions.view') || can('transactions.create') ? item : null;
        if (item.to === '/app/expenses') return can('finance.view_expenses') ? item : null;
        if (item.to === '/app/reports') return can('finance.view_reports') ? item : null;
        if (item.to === '/app/accounting') return can('finance.view_reports') || can('finance.view_profit_loss') || can('assets.view') ? item : null;
        if (item.to === '/app/assistant') return item;
        return null;
      }
      if (item.key === 'operations') {
        const allowed = item.items.filter(sub => {
          if (sub.to === '/app/inventory') return can('inventory.view');
          if (sub.to === '/app/payroll') return can('payroll.view_salaries');
          if (sub.to === '/app/team') return can('settings.manage_staff') || can('payroll.view_directory');
          return false;
        });
        return allowed.length > 0 ? { ...item, items: allowed } : null;
      }
      return null;
    })
    .filter((item): item is NavGroupItem => item !== null);

  const isLight = theme === 'light';
  const sidebarBg = isLight ? '#f9f9fb' : '#09090b';
  const sidebarBorder = isLight ? '#eaeaea' : '#27272a';
  const itemColor = isLight ? '#55555d' : '#a1a1aa';
  const hoverBg = isLight ? '#f5f5f7' : '#1f2937';
  const activeBg = isLight ? '#f1f1f4' : '#27272a';
  const textColorActive = isLight ? '#09090b' : '#fafafa';

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobile && isOpen && (
        <div 
          onClick={onClose}
          style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.5)', zIndex: 40, backdropFilter: 'blur(2px)',
          }}
        />
      )}

      <aside style={{
        width: isMobile ? '100%' : (isDesktopCollapsed ? 68 : 240),
        minWidth: isMobile ? '100%' : (isDesktopCollapsed ? 68 : 240),
        height: isMobile ? 'auto' : '100dvh',
        maxHeight: isMobile ? '82vh' : '100dvh',
        background: sidebarBg,
        borderRight: isMobile ? 'none' : `1px solid ${sidebarBorder}`,
        borderTop: isMobile ? `1px solid ${sidebarBorder}` : 'none',
        borderRadius: isMobile ? '20px 20px 0 0' : '0',
        display: isMobile && !isOpen ? 'none' : 'flex',
        flexDirection: 'column',
        position: isMobile ? 'fixed' : 'sticky',
        top: isMobile ? 'auto' : 0,
        bottom: 0,
        left: 0,
        right: isMobile ? 0 : 'auto',
        zIndex: 50,
        transform: isMobile ? (isOpen ? 'translateY(0)' : 'translateY(100%)') : 'none',
        transition: isMobile ? 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)' : 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1), min-width 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        padding: isMobile ? '14px 0 calc(12px + env(safe-area-inset-bottom, 0px))' : '16px 0',
        boxShadow: isMobile ? '0 -10px 40px rgba(0,0,0,0.4)' : 'none',
      }}>
        {isMobile && (
          <div style={{ width: 42, height: 4, borderRadius: 2, background: 'var(--bg-border)', margin: '0 auto 8px', flexShrink: 0 }} />
        )}
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minHeight: 0,
          overflow: 'hidden',
          width: '100%',
          height: '100%'
        }}>
          {/* Top Header - Collapse/Close button */}
          <div style={{
          padding: '8px 12px',
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: isDesktopCollapsed ? 'center' : 'flex-end',
          flexShrink: 0,
        }}>
          {!isMobile && (
            <button
              onClick={() => setIsDesktopCollapsed(!isDesktopCollapsed)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 26,
                height: 26,
                borderRadius: 6,
                color: 'var(--text-muted)',
                transition: 'all 0.2s',
                cursor: 'pointer',
                border: 'none',
                background: 'transparent',
              }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLElement).style.background = hoverBg;
                (e.currentTarget as HTMLElement).style.color = isLight ? '#111827' : '#fafafa';
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLElement).style.background = 'transparent';
                (e.currentTarget as HTMLElement).style.color = 'var(--text-muted)';
              }}
            >
              {isDesktopCollapsed ? <PanelLeftOpenIcon size={15} /> : <PanelLeftCloseIcon size={15} />}
            </button>
          )}

          {isMobile && (
            <button 
              onClick={onClose} 
              style={{ 
                color: 'var(--text-muted)', 
                display: 'flex', 
                alignItems: 'center', 
                border: 'none', 
                background: 'transparent',
              }}
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Workspace Selector Card */}
        <div style={{ padding: '0 10px 12px', position: 'relative', flexShrink: 0 }}>
          <div 
            onClick={() => setShowHeaderDropdown(!showHeaderDropdown)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isDesktopCollapsed ? 'center' : 'space-between',
              gap: isDesktopCollapsed ? 0 : 8,
              padding: '10px 12px',
              borderRadius: '10px',
              background: isLight ? '#ffffff' : '#141416',
              border: `1px solid ${sidebarBorder}`,
              cursor: 'pointer',
              userSelect: 'none',
              boxShadow: isLight ? '0 1px 2px rgba(0,0,0,0.04)' : 'none',
              transition: 'background 0.2s',
            }}
            onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = hoverBg}
            onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = isLight ? '#ffffff' : '#141416'}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {/* Square avatar */}
              <div style={{
                width: 34, height: 34, borderRadius: 8,
                background: isLight ? '#e5e7eb' : '#3f3f46',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: isLight ? '#374151' : '#d4d4d8', fontSize: 15, fontWeight: 700, flexShrink: 0,
              }}>
                {displayName.charAt(0).toUpperCase()}
              </div>
              {!isDesktopCollapsed && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: isLight ? '#111827' : '#fafafa', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 140, lineHeight: '1.2' }}>
                    {displayName}
                  </span>
                </div>
              )}
            </div>
            {!isDesktopCollapsed && (
              <ChevronsUpDown size={14} color="var(--text-muted)" style={{ flexShrink: 0 }} />
            )}
          </div>

          {/* Workspace dropdown menu */}
          {showHeaderDropdown && (
            <div style={{
              position: 'absolute',
              top: '44px',
              left: '10px',
              right: '10px',
              zIndex: 1000,
              background: isLight ? '#ffffff' : '#18181b',
              border: `1px solid ${sidebarBorder}`,
              borderRadius: '8px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
              padding: '4px',
            }}>
              <div style={{ padding: '6px 8px', borderBottom: `1px solid ${isLight ? '#f4f4f5' : '#27272a'}`, marginBottom: '4px' }}>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600, letterSpacing: '0.5px' }}>
                  Workspace
                </div>
                <div style={{ fontSize: 12, fontWeight: 600, color: isLight ? '#1f2937' : '#fafafa', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {displayName}
                </div>
              </div>
              <button
                onClick={handleSignOut}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 10px',
                  fontSize: 12,
                  borderRadius: '6px',
                  color: isLight ? '#ef4444' : '#f87171',
                  cursor: 'pointer',
                  textAlign: 'left',
                  border: 'none',
                  background: 'transparent'
                }}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLElement).style.background = isLight ? '#fef2f2' : 'rgba(239,68,68,0.1)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLElement).style.background = 'transparent';
                }}
              >
                <LogOut size={13} />
                Sign out
              </button>
            </div>
          )}
        </div>

        {/* Add Transaction removed per user request */}

        {/* Navigation Items List */}
        <nav style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '4px 10px', flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}>
          {visibleNavItems.map(item => {
            if (item.type === 'link') {
              const Icon = item.icon;
              const tourId =
                item.to === '/app/dashboard' ? 'nav-dashboard' :
                item.to === '/app/invoices' ? 'nav-sales' :
                item.to === '/app/expenses' ? 'nav-expenses' :
                item.to === '/app/reports' ? 'nav-reports' :
                item.to === '/app/assistant' ? 'nav-assistant' :
                item.to === '/app/payment' ? 'nav-payment' :
                `nav-${item.to.replace(/^\/app\//, '').replace(/[^a-z0-9]+/gi, '-')}`;

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  data-tour={tourId}
                  onClick={() => { if (isMobile && onClose) onClose(); }}
                  style={({ isActive }) => ({
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: isDesktopCollapsed ? 'center' : 'flex-start',
                    gap: isDesktopCollapsed ? 0 : 10,
                    padding: '8px 10px',
                    borderRadius: '6px',
                    color: isActive ? textColorActive : itemColor,
                    background: isActive ? activeBg : 'transparent',
                    fontWeight: isActive ? 600 : 500,
                    fontSize: 13,
                    transition: 'all 0.15s ease',
                    textDecoration: 'none',
                    margin: '1px 0'
                  })}
                  onMouseEnter={e => {
                    prefetchRoute(item.to);
                    const el = e.currentTarget as HTMLElement;
                    if (!el.getAttribute('aria-current')) {
                      el.style.background = hoverBg;
                      el.style.color = textColorActive;
                    }
                  }}
                  onFocus={() => prefetchRoute(item.to)}
                  onTouchStart={() => prefetchRoute(item.to)}
                  onMouseLeave={e => {
                    const el = e.currentTarget as HTMLElement;
                    if (!el.getAttribute('aria-current')) {
                      el.style.background = 'transparent';
                      el.style.color = itemColor;
                    }
                  }}
                >
                  <Icon size={16} style={{ flexShrink: 0 }} />
                  {!isDesktopCollapsed && item.label}
                </NavLink>
              );
            } else {
              // Collapsible Group Button (Accounting, Compliance, Operations) rendered inline inside the main list!
              const Icon = item.icon;
              const isCollapsed = collapsedGroups.has(item.key);
              
              return (
                <div key={item.key} style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <button
                    onClick={() => toggleGroup(item.key, item.items)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: isDesktopCollapsed ? 'center' : 'space-between',
                      gap: isDesktopCollapsed ? 0 : 10,
                      padding: '8px 10px',
                      borderRadius: '6px',
                      color: itemColor,
                      fontSize: '13px',
                      fontWeight: '500',
                      transition: 'all 0.15s ease',
                      cursor: 'pointer',
                      width: '100%',
                      border: 'none',
                      background: 'transparent',
                      margin: '1px 0'
                    }}
                    onMouseEnter={e => {
                      item.items.forEach(sub => prefetchRoute(sub.to));
                      (e.currentTarget as HTMLElement).style.background = hoverBg;
                      (e.currentTarget as HTMLElement).style.color = textColorActive;
                    }}
                    onMouseLeave={e => {
                      (e.currentTarget as HTMLElement).style.background = 'transparent';
                      (e.currentTarget as HTMLElement).style.color = itemColor;
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: isDesktopCollapsed ? 0 : 10 }}>
                      <Icon size={16} style={{ flexShrink: 0 }} />
                      {!isDesktopCollapsed && item.label}
                    </div>
                    {!isDesktopCollapsed && (
                      isCollapsed 
                        ? <ChevronRight size={12} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                        : <ChevronDown size={12} color="var(--text-muted)" style={{ flexShrink: 0 }} />
                    )}
                  </button>

                  {/* Render Nested Sub-links when expanded */}
                  {!isCollapsed && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      {item.items.map(({ to, icon: SubIcon, label }) => (
                        <NavLink
                          key={to}
                          to={to}
                          onClick={() => { if (isMobile && onClose) onClose(); }}
                          style={({ isActive }) => ({
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: isDesktopCollapsed ? 'center' : 'flex-start',
                            gap: isDesktopCollapsed ? 0 : 10,
                            padding: isDesktopCollapsed ? '8px 0' : '8px 10px 8px 32px',
                            borderRadius: '6px',
                            color: isActive ? textColorActive : itemColor,
                            background: isActive ? activeBg : 'transparent',
                            fontWeight: isActive ? 600 : 500,
                            fontSize: 12.5,
                            transition: 'all 0.15s ease',
                            textDecoration: 'none',
                            margin: '1px 0'
                          })}
                          onMouseEnter={e => {
                            prefetchRoute(to);
                            const el = e.currentTarget as HTMLElement;
                            if (!el.getAttribute('aria-current')) {
                              el.style.background = hoverBg;
                              el.style.color = textColorActive;
                            }
                          }}
                          onFocus={() => prefetchRoute(to)}
                          onTouchStart={() => prefetchRoute(to)}
                          onMouseLeave={e => {
                            const el = e.currentTarget as HTMLElement;
                            if (!el.getAttribute('aria-current')) {
                              el.style.background = 'transparent';
                              el.style.color = itemColor;
                            }
                          }}
                        >
                          <SubIcon size={14} style={{ flexShrink: 0 }} />
                          {!isDesktopCollapsed && label}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            }
          })}
        </nav>

        {/* Bottom Section - Settings & Sign Out */}
        <div style={{
          padding: '8px 10px 0',
          borderTop: `1px solid ${sidebarBorder}`,
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 1
        }}>
          {/* Admin Selar Monitor — kola.victor14@gmail.com only */}
          {!isStaff && user?.email?.trim().toLowerCase() === 'kola.victor14@gmail.com' && (
            <NavLink
              to="/app/admin/selar"
              onClick={() => { if (isMobile && onClose) onClose(); }}
              onMouseEnter={() => prefetchRoute('/app/admin/selar')}
              onFocus={() => prefetchRoute('/app/admin/selar')}
              onTouchStart={() => prefetchRoute('/app/admin/selar')}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                justifyContent: isDesktopCollapsed ? 'center' : 'flex-start',
                gap: isDesktopCollapsed ? 0 : 10,
                padding: '8px 10px',
                borderRadius: '6px',
                color: isActive ? textColorActive : itemColor,
                background: isActive ? activeBg : 'transparent',
                fontWeight: isActive ? 600 : 500,
                fontSize: 13,
                transition: 'all 0.15s ease',
                textDecoration: 'none',
                width: '100%'
              })}
            >
              <Shield size={16} />
              {!isDesktopCollapsed && <span>Selar Monitor</span>}
            </NavLink>
          )}
          {/* Billing Link — admin only */}
          {!isStaff && (
            <NavLink
              to="/app/billing"
              onClick={() => { if (isMobile && onClose) onClose(); }}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                justifyContent: isDesktopCollapsed ? 'center' : 'flex-start',
                gap: isDesktopCollapsed ? 0 : 10,
                padding: '8px 10px',
                borderRadius: '6px',
                color: isActive ? textColorActive : itemColor,
                background: isActive ? activeBg : 'transparent',
                fontWeight: isActive ? 600 : 500,
                fontSize: 13,
                transition: 'all 0.15s ease',
                textDecoration: 'none',
                width: '100%'
              })}
              onMouseEnter={e => {
                prefetchRoute('/app/billing');
                const el = e.currentTarget as HTMLElement;
                if (!el.getAttribute('aria-current')) {
                  el.style.background = hoverBg;
                  el.style.color = textColorActive;
                }
              }}
              onFocus={() => prefetchRoute('/app/billing')}
              onTouchStart={() => prefetchRoute('/app/billing')}
              onMouseLeave={e => {
                const el = e.currentTarget as HTMLElement;
                if (!el.getAttribute('aria-current')) {
                  el.style.background = 'transparent';
                  el.style.color = itemColor;
                }
              }}
            >
              <BillingScrollIcon size={16} style={{ flexShrink: 0 }} />
              {!isDesktopCollapsed && 'Billing'}
            </NavLink>
          )}

          {/* Support Link */}
          <NavLink
            to="/app/support"
            onClick={() => { if (isMobile && onClose) onClose(); }}
            style={({ isActive }) => ({
              display: 'flex',
              alignItems: 'center',
              justifyContent: isDesktopCollapsed ? 'center' : 'flex-start',
              gap: isDesktopCollapsed ? 0 : 10,
              padding: '8px 10px',
              borderRadius: '6px',
              color: isActive ? textColorActive : itemColor,
              background: isActive ? activeBg : 'transparent',
              fontWeight: isActive ? 600 : 500,
              fontSize: 13,
              transition: 'all 0.15s ease',
              textDecoration: 'none',
              width: '100%'
            })}
            onMouseEnter={e => {
              prefetchRoute('/app/support');
              const el = e.currentTarget as HTMLElement;
              if (!el.getAttribute('aria-current')) {
                el.style.background = hoverBg;
                el.style.color = textColorActive;
              }
            }}
            onFocus={() => prefetchRoute('/app/support')}
            onTouchStart={() => prefetchRoute('/app/support')}
            onMouseLeave={e => {
              const el = e.currentTarget as HTMLElement;
              if (!el.getAttribute('aria-current')) {
                el.style.background = 'transparent';
                el.style.color = itemColor;
              }
            }}
          >
            <LifeBuoy size={16} style={{ flexShrink: 0 }} />
            {!isDesktopCollapsed && 'Support'}
          </NavLink>

          {/* Settings Link */}
          <NavLink
            to="/app/settings"
            onClick={() => { if (isMobile && onClose) onClose(); }}
            style={({ isActive }) => ({
              display: 'flex',
              alignItems: 'center',
              justifyContent: isDesktopCollapsed ? 'center' : 'flex-start',
              gap: isDesktopCollapsed ? 0 : 10,
              padding: '8px 10px',
              borderRadius: '6px',
              color: isActive ? textColorActive : itemColor,
              background: isActive ? activeBg : 'transparent',
              fontWeight: isActive ? 600 : 500,
              fontSize: 13,
              transition: 'all 0.15s ease',
              textDecoration: 'none',
              width: '100%'
            })}
            onMouseEnter={e => {
              prefetchRoute('/app/settings');
              const el = e.currentTarget as HTMLElement;
              if (!el.getAttribute('aria-current')) {
                el.style.background = hoverBg;
                el.style.color = textColorActive;
              }
            }}
            onFocus={() => prefetchRoute('/app/settings')}
            onTouchStart={() => prefetchRoute('/app/settings')}
            onMouseLeave={e => {
              const el = e.currentTarget as HTMLElement;
              if (!el.getAttribute('aria-current')) {
                el.style.background = 'transparent';
                el.style.color = itemColor;
              }
            }}
          >
            <Settings size={16} style={{ flexShrink: 0 }} />
            {!isDesktopCollapsed && 'Settings'}
          </NavLink>

          {/* Sign Out Button */}
          <button
            onClick={handleSignOut}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isDesktopCollapsed ? 'center' : 'flex-start',
              gap: isDesktopCollapsed ? 0 : 10,
              padding: '8px 10px',
              width: '100%',
              borderRadius: '6px',
              color: isLight ? '#ef4444' : '#f87171',
              fontSize: '13px',
              fontWeight: '500',
              transition: 'all 0.15s ease',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLElement).style.background = isLight ? '#fef2f2' : 'rgba(239,68,68,0.1)';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLElement).style.background = 'transparent';
            }}
          >
            <LogOut size={16} style={{ flexShrink: 0 }} />
            {!isDesktopCollapsed && 'Sign out'}
          </button>
        </div>
        </div>
      </aside>
    </>
  );
}
