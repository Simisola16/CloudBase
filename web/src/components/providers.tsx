'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ToastProvider } from '@cloudbase/ui';
import {
  apiRequest,
  getAccessToken,
  getActiveOrganizationId,
  getImpersonationState,
  hasSessionHint,
  setAccessToken,
  setActiveOrganizationId,
  setHasSessionHint,
  setImpersonationState,
  type ImpersonationState,
} from '../lib/api-client';
import { CommandPalette } from './command-palette';
import { ChatAssistant } from './chat-assistant';
import { CookieConsentBanner } from './cookie-consent';
import { PresenceTracker } from './presence-tracker';
import { NotificationsProvider } from './notification-bell';

type Theme = 'dark' | 'light';

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  toggleTheme: () => {},
  setTheme: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

interface CommandPaletteContextValue {
  openCommandPalette: () => void;
  openAssistant: () => void;
}

const CommandPaletteContext = createContext<CommandPaletteContextValue>({
  openCommandPalette: () => {},
  openAssistant: () => {},
});

export function useCommandPalette() {
  return useContext(CommandPaletteContext);
}

export interface UserSummary {
  id: string;
  email: string;
  name: string;
  role: string;
  mfaEnabled: boolean;
  emailVerified: boolean;
  createdAt: string;
}

export interface OrgMembership {
  id: string;
  name: string;
  slug: string;
  role: string;
  isPersonal: boolean;
  status: string;
}

interface AuthContextValue {
  user: UserSummary | null;
  organizations: OrgMembership[];
  activeOrg: OrgMembership | null;
  loading: boolean;
  impersonation: ImpersonationState | null;
  selectOrg: (orgId: string) => void;
  refreshSession: () => Promise<void>;
  setSession: (accessToken: string, user: UserSummary) => Promise<void>;
  startImpersonation: (params: {
    accessToken: string;
    user: UserSummary;
    organizationId?: string | null;
    impersonatedBy: { email: string; name: string };
    returnPath?: string;
  }) => Promise<void>;
  exitImpersonation: () => Promise<string>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  organizations: [],
  activeOrg: null,
  loading: true,
  impersonation: null,
  selectOrg: () => {},
  refreshSession: async () => {},
  setSession: async () => {},
  startImpersonation: async () => {},
  exitImpersonation: async () => '/admin/locations',
  logout: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = Boolean(pathname?.startsWith('/admin'));
  const [theme, setThemeState] = useState<Theme>('dark');
  const [commandOpen, setCommandOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [user, setUser] = useState<UserSummary | null>(null);
  const [organizations, setOrganizations] = useState<OrgMembership[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [impersonation, setImpersonation] = useState<ImpersonationState | null>(null);

  useEffect(() => {
    const stored = typeof window !== 'undefined' ? (window.localStorage.getItem('cb_theme') as Theme | null) : null;
    const initial: Theme = stored === 'light' || stored === 'dark' ? stored : 'dark';
    setThemeState(initial);
    document.documentElement.classList.toggle('dark', initial === 'dark');
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('cb_theme', next);
      document.documentElement.classList.toggle('dark', next === 'dark');
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const loadMe = useCallback(async () => {
    const me = await apiRequest<{ user: UserSummary; organizations: OrgMembership[] }>('/auth/me', {
      organizationId: null,
    });
    setUser(me.user);
    setOrganizations(me.organizations);
    const urlOrg =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('org') : null;
    const saved = getActiveOrganizationId();
    const valid =
      (urlOrg ? me.organizations.find((o) => o.id === urlOrg) : null) ??
      me.organizations.find((o) => o.id === saved) ??
      me.organizations[0] ??
      null;
    if (valid) {
      setSelectedOrgId(valid.id);
      setActiveOrganizationId(valid.id);
    } else {
      setSelectedOrgId(null);
      setActiveOrganizationId(null);
    }
  }, []);

  const refreshSession = useCallback(async () => {
    const activeImp = getImpersonationState();
    if (activeImp && getAccessToken()) {
      setLoading(true);
      try {
        setImpersonation(activeImp);
        await loadMe();
        setHasSessionHint(true);
        setLoading(false);
        return;
      } catch {
        // Impersonation token expired — cleanly restore admin session below
        setImpersonationState(null);
        setImpersonation(null);
        setAccessToken(activeImp.adminToken);
        setActiveOrganizationId(activeImp.adminOrgId);
      }
    }

    // Avoid firing unauthenticated /auth/refresh (401 console noise) for visitors with no active session hint
    if (!hasSessionHint() && !getAccessToken()) {
      setUser(null);
      setOrganizations([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const refreshed = await apiRequest<{ accessToken: string; user: UserSummary }>('/auth/refresh', {
        method: 'POST',
        skipAuthRetry: true,
      });
      setAccessToken(refreshed.accessToken);
      setHasSessionHint(true);
      await loadMe();
    } catch {
      // Fallback for browsers blocking cross-site third-party cookies across redirects (e.g. PayPal return)
      if (getAccessToken()) {
        try {
          await loadMe();
          setHasSessionHint(true);
          return;
        } catch {
          // Token expired or revoked — clear below
        }
      }
      setHasSessionHint(false);
      setAccessToken(null);
      setUser(null);
      setOrganizations([]);
    } finally {
      setLoading(false);
    }
  }, [loadMe]);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const setSession = useCallback(
    async (accessToken: string, loggedUser: UserSummary) => {
      setImpersonationState(null);
      setImpersonation(null);
      setAccessToken(accessToken);
      setHasSessionHint(true);
      setActiveOrganizationId(null);
      setSelectedOrgId(null);
      setUser(loggedUser);
      try {
        await loadMe();
      } catch {
        // Keep basic user state if org load fails transiently
      }
    },
    [loadMe],
  );

  const startImpersonation = useCallback(
    async (params: {
      accessToken: string;
      user: UserSummary;
      organizationId?: string | null;
      impersonatedBy: { email: string; name: string };
      returnPath?: string;
    }) => {
      const existingImp = getImpersonationState();
      const nextImp: ImpersonationState = {
        adminToken: existingImp?.adminToken ?? getAccessToken(),
        adminEmail: existingImp?.adminEmail ?? params.impersonatedBy.email,
        adminName: existingImp?.adminName ?? params.impersonatedBy.name,
        adminOrgId: existingImp?.adminOrgId ?? getActiveOrganizationId(),
        targetUserId: params.user.id,
        targetEmail: params.user.email,
        targetName: params.user.name,
        returnPath: existingImp?.returnPath ?? params.returnPath ?? '/admin/locations',
        startedAt: new Date().toISOString(),
      };
      setImpersonationState(nextImp);
      setImpersonation(nextImp);
      setAccessToken(params.accessToken);
      setHasSessionHint(true);
      setActiveOrganizationId(params.organizationId ?? null);
      setSelectedOrgId(params.organizationId ?? null);
      setUser(params.user);
      try {
        await loadMe();
      } catch {
        // Keep basic target user state if org fetch fails transiently
      }
    },
    [loadMe],
  );

  const exitImpersonation = useCallback(async (): Promise<string> => {
    const currentImp = getImpersonationState();
    const returnPath = currentImp?.returnPath || '/admin/locations';
    setImpersonationState(null);
    setImpersonation(null);
    setAccessToken(currentImp?.adminToken ?? null);
    setActiveOrganizationId(currentImp?.adminOrgId ?? null);
    setSelectedOrgId(currentImp?.adminOrgId ?? null);
    await refreshSession();
    return returnPath;
  }, [refreshSession]);

  const selectOrg = useCallback((orgId: string) => {
    setSelectedOrgId(orgId);
    setActiveOrganizationId(orgId);
  }, []);

  const logout = useCallback(async () => {
    if (getImpersonationState()) {
      await exitImpersonation();
      return;
    }
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors during logout
    }
    setImpersonationState(null);
    setImpersonation(null);
    setHasSessionHint(false);
    setAccessToken(null);
    setActiveOrganizationId(null);
    setUser(null);
    setOrganizations([]);
    setSelectedOrgId(null);
  }, [exitImpersonation]);

  const activeOrg = useMemo(
    () => organizations.find((o) => o.id === selectedOrgId) ?? organizations[0] ?? null,
    [organizations, selectedOrgId],
  );

  const openCommandPalette = useCallback(() => setCommandOpen(true), []);
  const closeCommandPalette = useCallback(() => setCommandOpen(false), []);
  const openAssistant = useCallback(() => setChatOpen(true), []);

  const themeValue = useMemo(() => ({ theme, toggleTheme, setTheme }), [theme, toggleTheme, setTheme]);
  const commandValue = useMemo(
    () => ({ openCommandPalette, openAssistant }),
    [openCommandPalette, openAssistant],
  );
  const authValue = useMemo(
    () => ({
      user,
      organizations,
      activeOrg,
      loading,
      impersonation,
      selectOrg,
      refreshSession,
      setSession,
      startImpersonation,
      exitImpersonation,
      logout,
    }),
    [
      user,
      organizations,
      activeOrg,
      loading,
      impersonation,
      selectOrg,
      refreshSession,
      setSession,
      startImpersonation,
      exitImpersonation,
      logout,
    ],
  );

  return (
    <ThemeContext.Provider value={themeValue}>
      <CommandPaletteContext.Provider value={commandValue}>
        <AuthContext.Provider value={authValue}>
          <NotificationsProvider>
            <ToastProvider>
              {children}
              <CommandPalette
                open={commandOpen}
                onClose={closeCommandPalette}
                theme={theme}
                toggleTheme={toggleTheme}
                isAdmin={Boolean(user && ['SUPPORT_AGENT', 'PLATFORM_ADMIN', 'SUPER_ADMIN'].includes(user.role))}
              />
              {!isAdminRoute && <ChatAssistant openExternal={chatOpen} onOpenChange={setChatOpen} />}
              {!isAdminRoute && <CookieConsentBanner />}
              <PresenceTracker />
            </ToastProvider>
          </NotificationsProvider>
        </AuthContext.Provider>
      </CommandPaletteContext.Provider>
    </ThemeContext.Provider>
  );
}
