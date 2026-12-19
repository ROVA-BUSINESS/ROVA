import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { type User, type Session } from '@supabase/supabase-js';
import { supabase, type Profile, type TeamMember } from '../lib/supabase';
import { clearAllCachedData } from '../lib/queryClient';
import { submitPendingReferralAttribution } from '../lib/referralService';
import {
  type PermissionKey,
  type PermissionMap,
  type StaffRoleDefinition,
  type FinancialPrivacyConfig,
  DEFAULT_FINANCIAL_PRIVACY,
  createPermissionMap,
  resolveEffectivePermissions,
  loadBusinessCustomRoles,
  loadBusinessPrivacyConfig,
} from '../lib/rbac';

export const LEGAL_POLICY_VERSION = '2026-12-19';
export const PENDING_LEGAL_CONSENT_KEY = 'rova_pending_legal_consent';

type AuthContextType = {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  staffData: TeamMember | null;
  isAdmin: boolean;
  isStaff: boolean;
  permissions: PermissionMap;
  privacyConfig: FinancialPrivacyConfig;
  customRoles: StaffRoleDefinition[];
  can: (permission: PermissionKey) => boolean;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signInWithGoogle: () => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string, phone?: string, legalAcceptedAt?: string) => Promise<{ error: Error | null; needsEmailConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<{ error: Error | null }>;
  refreshAuth: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [staffData, setStaffData] = useState<TeamMember | null>(null);
  const [customRoles, setCustomRoles] = useState<StaffRoleDefinition[]>([]);
  const [privacyConfig, setPrivacyConfig] = useState<FinancialPrivacyConfig>(DEFAULT_FINANCIAL_PRIVACY);
  const [loading, setLoading] = useState(true);
  const lastLoadedUserRef = useRef<string | null>(null);
  const inFlightLoadRef = useRef<Promise<void> | null>(null);

  const isAdmin = !!user && !staffData;
  const isStaff = !!staffData;

  const permissions = useMemo<PermissionMap>(() => {
    if (!user) return createPermissionMap('none');
    if (isAdmin) return createPermissionMap('all');
    if (!staffData) return createPermissionMap('none');
    const rawStaff = staffData as any;
    if (rawStaff.is_disabled || rawStaff.status === 'suspended' || rawStaff.status === 'disabled' || rawStaff.status === 'revoked') {
      return createPermissionMap('none');
    }
    const roleKey = rawStaff.role_key || rawStaff.permissions?.role_key || rawStaff.role || 'cashier';
    const overrides = rawStaff.custom_permissions || rawStaff.permissions?.overrides || null;
    return resolveEffectivePermissions({
      isOwner: false,
      roleKey,
      customRoles,
      individualOverrides: overrides,
    });
  }, [user, isAdmin, staffData, customRoles]);

  const can = (permission: PermissionKey): boolean => {
    if (isAdmin) return true;
    return !!permissions[permission];
  };

  useEffect(() => {
    let active = true;

    const triggerLoad = (userId: string, email: string) => {
      if (!active) return;
      if (lastLoadedUserRef.current === userId) return;
      lastLoadedUserRef.current = userId;
      void loadProfile(userId, email);
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return;
      setSession(session);
      setUser(prev => {
        const nextUser = session?.user ?? null;
        return prev?.id === nextUser?.id && prev?.email === nextUser?.email ? prev : nextUser;
      });
      if (session?.user?.email) triggerLoad(session.user.id, session.user.email);
      else setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      setSession(session);
      setUser(prev => {
        const nextUser = session?.user ?? null;
        return prev?.id === nextUser?.id && prev?.email === nextUser?.email ? prev : nextUser;
      });
      if (session?.user?.email) {
        if (event !== 'TOKEN_REFRESHED' && event !== 'INITIAL_SESSION') {
          if (lastLoadedUserRef.current && lastLoadedUserRef.current !== session.user.id) {
            clearAllCachedData();
          }
          lastLoadedUserRef.current = null;
          triggerLoad(session.user.id, session.user.email);
        } else if (event === 'INITIAL_SESSION') {
          triggerLoad(session.user.id, session.user.email);
        }
      } else {
        clearAllCachedData();
        lastLoadedUserRef.current = null;
        setProfile(null);
        setStaffData(null);
        setLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function loadProfile(userId: string, email: string) {
    if (inFlightLoadRef.current) {
      return inFlightLoadRef.current;
    }
    const run = (async () => {
    const cleanEmail = email.trim().toLowerCase();
    const [profileRes, ownedTeamRes, staffRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase
        .from('team_members')
        .select('id')
        .eq('owner_id', userId)
        .limit(1)
        .maybeSingle(),
      supabase
        .from('team_members')
        .select('*')
        .neq('owner_id', userId)
        .or(`member_id.eq.${userId},invite_email.ilike.${cleanEmail}`)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
    ]);

    // Never demote a business owner / admin into a staff role
    let resolvedStaff = ownedTeamRes.data ? null : staffRes.data;
    if (resolvedStaff && resolvedStaff.owner_id === userId) {
      resolvedStaff = null;
    }

    if (resolvedStaff && (!resolvedStaff.member_id || resolvedStaff.status !== 'active')) {
      const updates: Record<string, any> = {
        member_id: userId,
        status: 'active',
        joined_at: resolvedStaff.joined_at || new Date().toISOString(),
      };
      const { error: actErr } = await supabase
        .from('team_members')
        .update(updates)
        .eq('id', resolvedStaff.id);
      if (actErr) {
        // Fallback to SECURITY DEFINER RPC if RLS blocks direct update
        await supabase.rpc('activate_team_member').then(() => {}, () => {});
      }
      resolvedStaff = { ...resolvedStaff, ...updates };
    }

    // Merge locally persisted profile extras (e.g. staff_visibility_limit or unmigrated fields)
    let localExtras: Record<string, any> = {};
    try {
      const raw = localStorage.getItem(`rova_profile_extras_${userId}`);
      if (raw) localExtras = JSON.parse(raw);
    } catch {
      // Ignore storage errors
    }

    const businessOwnerId = resolvedStaff ? resolvedStaff.owner_id : userId;
    const [loadedRoles, loadedPrivacy] = await Promise.all([
      loadBusinessCustomRoles(businessOwnerId),
      loadBusinessPrivacyConfig(businessOwnerId),
    ]);

    setCustomRoles(loadedRoles);
    setPrivacyConfig(loadedPrivacy);
    setProfile(profileRes.data ? { ...localExtras, ...profileRes.data, ...(localExtras.staff_visibility_limit ? { staff_visibility_limit: localExtras.staff_visibility_limit } : {}) } : (Object.keys(localExtras).length > 0 ? { id: userId, ...localExtras } as any : null));
    setStaffData(resolvedStaff);
    setLoading(false);

    // Attach any pending referral code captured before email confirmation / OAuth
    if (!resolvedStaff) {
      void submitPendingReferralAttribution();
    }

    // Persist any legal consent timestamp captured prior to OAuth sign-in
    try {
      const pendingConsentRaw = localStorage.getItem(PENDING_LEGAL_CONSENT_KEY);
      if (pendingConsentRaw) {
        const parsed = JSON.parse(pendingConsentRaw) as { acceptedAt?: string; version?: string };
        localStorage.removeItem(PENDING_LEGAL_CONSENT_KEY);
        const { data: userData } = await supabase.auth.getUser();
        if (userData?.user && !userData.user.user_metadata?.legal_accepted_at && parsed.acceptedAt) {
          const { data: updated } = await supabase.auth.updateUser({
            data: {
              legal_accepted_at: parsed.acceptedAt,
              legal_policy_version: parsed.version || LEGAL_POLICY_VERSION,
            },
          });
          if (updated?.user) setUser(updated.user);
        }
      }
    } catch {
      // Ignore storage or metadata sync errors cleanly
    }
    })();

    inFlightLoadRef.current = run;
    try {
      await run;
    } finally {
      if (inFlightLoadRef.current === run) {
        inFlightLoadRef.current = null;
      }
    }
  }

  async function refreshAuth() {
    if (user?.email) {
      lastLoadedUserRef.current = null;
      await loadProfile(user.id, user.email);
    }
  }

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  }

  async function signInWithGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/app`,
      },
    });
    return { error };
  }

  async function signUp(email: string, password: string, fullName: string, phone?: string, legalAcceptedAt?: string) {
    const cleanEmail = email.trim().toLowerCase();

    // Check if email has been onboarded by an Admin as staff
    const { data: existingStaff } = await supabase
      .from('team_members')
      .select('id, owner_id')
      .ilike('invite_email', cleanEmail)
      .maybeSingle();

    if (existingStaff) {
      return {
        error: new Error('This email address has been onboarded as a Staff member by an Administrator. Staff members cannot create standalone accounts. Please check your email for the invitation link sent by your Admin, or sign in at the Login page.'),
        needsEmailConfirmation: false,
      };
    }

    const acceptedTimestamp = legalAcceptedAt || new Date().toISOString();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          phone: phone || '',
          legal_accepted_at: acceptedTimestamp,
          legal_policy_version: LEGAL_POLICY_VERSION,
        },
      },
    });
    if (!error && data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        full_name: fullName,
        phone: phone || '',
        mode: 'business',
        business_profile_completed: false,
        onboarding_step: 1,
      });
    }
    return { error, needsEmailConfirmation: !data.session };
  }

  async function signOut() {
    clearAllCachedData();
    await supabase.auth.signOut();
  }

  async function updateProfile(updates: Partial<Profile>) {
    if (!user) return { error: new Error('Not authenticated') };

    // Always persist full updates locally so UI-only or unmigrated fields (like staff_visibility_limit) never get lost
    try {
      const key = `rova_profile_extras_${user.id}`;
      const existing = JSON.parse(localStorage.getItem(key) || '{}');
      localStorage.setItem(key, JSON.stringify({ ...existing, ...updates }));
    } catch {
      // Ignore storage quota errors
    }

    // Filter out known non-DB columns first
    const { staff_visibility_limit: _svl, ...initialDbUpdates } = updates as any;
    const dbUpdates: Record<string, any> = { ...initialDbUpdates };

    // Self-healing upsert: if live Supabase profiles table is missing any optional column (PGRST204),
    // strip that column and retry so profile saving never fails completely.
    let lastError: any = null;
    for (let attempt = 0; attempt < 12; attempt++) {
      const payload = {
        id: user.id,
        ...dbUpdates,
        updated_at: new Date().toISOString(),
      };
      const { error } = await supabase
        .from('profiles')
        .upsert(payload, { onConflict: 'id' });

      if (!error) {
        lastError = null;
        break;
      }

      lastError = error;
      const msg = String(error.message || '');
      const missingColMatch = msg.match(/Could not find the ['"]([^'"]+)['"] column/i)
        || msg.match(/column ['"]?([a-zA-Z0-9_]+)['"]? of relation ['"]?profiles['"]? does not exist/i);
      if (missingColMatch && missingColMatch[1] && missingColMatch[1] in dbUpdates) {
        delete dbUpdates[missingColMatch[1]];
        continue;
      }
      break;
    }

    if (!lastError) {
      setProfile(prev => prev ? { ...prev, ...updates } : { id: user.id, ...updates } as any);
    }
    return { error: lastError };
  }

  return (
    <AuthContext.Provider value={{ user, session, profile, staffData, isAdmin, isStaff, permissions, privacyConfig, customRoles, can, loading, signIn, signInWithGoogle, signUp, signOut, updateProfile, refreshAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
