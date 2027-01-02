'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Building2,
  CreditCard,
  FileText,
  History,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Moon,
  Search,
  Server,
  Settings,
  Shield,
  Sun,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { Button, CloudbaseLogo, Select } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { useAuth, useCommandPalette, useTheme } from './providers';
import { NotificationBell, PageNotificationStrip, useNotifications } from './notification-bell';
import { apiRequest } from '../lib/api-client';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/vps', label: 'Servers (VPS)', icon: Server },
  { href: '/dashboard/api-keys', label: 'API Keys', icon: KeyRound },
  { href: '/dashboard/backups', label: 'Backups', icon: History },
  { href: '/dashboard/billing', label: 'Billing', icon: CreditCard },
  { href: '/dashboard/payment-settings', label: 'Payment Settings', icon: Wallet },
  { href: '/dashboard/invoices', label: 'Invoices', icon: FileText },
  { href: '/dashboard/team', label: 'Team', icon: Users },
  { href: '/dashboard/support', label: 'Support', icon: LifeBuoy },
  { href: '/dashboard/notifications', label: 'Notifications', icon: Bell },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
];

function DashboardNavList({
  pathname,
  isAdmin,
  unreadCount,
  onSelect,
}: {
  pathname: string;
  isAdmin: boolean;
  unreadCount: number;
  onSelect?: () => void;
}) {
  return (
    <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3" aria-label="Dashboard navigation">
      {NAV_ITEMS.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const badgeCount = item.href === '/dashboard/notifications' ? unreadCount : 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            onClick={onSelect}
            className={`relative flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium transition-colors ${
              active
                ? 'bg-[#3978F6]/15 text-[#3978F6] dark:text-[#55A6FF]'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#16263E] dark:hover:text-white'
            }`}
          >
            {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-[#3978F6]" />}
            <item.icon className="h-4 w-4 shrink-0" />
            <span className="flex-1 truncate">{item.label}</span>
            {badgeCount > 0 && (
              <span className="rounded-full bg-[#3978F6] px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white">
                {badgeCount > 99 ? '99+' : badgeCount}
              </span>
            )}
          </Link>
        );
      })}
      {isAdmin && (
        <div className="pt-3 mt-3 border-t border-slate-200 dark:border-[#24344B]">
          <Link
            href="/admin"
            onClick={onSelect}
            className="flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-500/10"
          >
            <Shield className="h-4 w-4 shrink-0" />
            <span>Admin Console</span>
          </Link>
        </div>
      )}
    </nav>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, organizations, activeOrg, selectOrg, logout, loading, impersonation, exitImpersonation } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { openCommandPalette } = useCommandPalette();
  const { unreadCount } = useNotifications();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [returningToAdmin, setReturningToAdmin] = useState(false);
  const [pendingCustomPlan, setPendingCustomPlan] = useState<{
    planName: string;
    customPriceCents: number;
    interval: string;
  } | null>(null);

  const isAdmin = Boolean(user && ['SUPPORT_AGENT', 'PLATFORM_ADMIN', 'SUPER_ADMIN'].includes(user.role));

  useEffect(() => {
    if (!user || !activeOrg) return;
    apiRequest<{
      subscription?: {
        status: string;
        interval: string;
        customPriceCents?: number | null;
        plan?: { name?: string };
      } | null;
    }>('/billing/subscription')
      .then((res) => {
        const sub = res?.subscription;
        if (sub && sub.status === 'INCOMPLETE' && sub.customPriceCents != null && sub.customPriceCents > 0) {
          setPendingCustomPlan({
            planName: sub.plan?.name ?? 'Custom Plan',
            customPriceCents: sub.customPriceCents,
            interval: sub.interval ?? 'MONTHLY',
          });
        } else {
          setPendingCustomPlan(null);
        }
      })
      .catch(() => setPendingCustomPlan(null));
  }, [user?.id, activeOrg?.id, pathname]);

  // Close mobile drawer on Escape and prevent background scroll
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const handleReturnToAdmin = async () => {
    setReturningToAdmin(true);
    try {
      const returnPath = await exitImpersonation();
      router.push(returnPath || '/admin/locations');
    } finally {
      setReturningToAdmin(false);
    }
  };

  const handleLogout = async () => {
    if (impersonation) {
      await handleReturnToAdmin();
      return;
    }
    await logout();
    router.push('/auth/sign-in');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] dark:bg-[#08111F] text-xs text-slate-500 dark:text-[#A8B3C5]">
        Loading workspace…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 bg-[#F7F9FC] dark:bg-[#08111F]">
        <Link href="/" title="Go to Database Orbit website" className="inline-flex items-center transition-opacity hover:opacity-85">
          <CloudbaseLogo size="lg" />
        </Link>
        <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">Sign in to access your Database Orbit console.</p>
        <div className="flex gap-2">
          <Link href="/auth/sign-in"><Button>Sign In</Button></Link>
          <Link href="/auth/sign-up"><Button variant="outline">Create Account</Button></Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F7F9FC] dark:bg-[#08111F]">
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#0B1526]">
        <div className="flex h-14 items-center px-4 border-b border-slate-200 dark:border-[#24344B]">
          <Link href="/" title="Go to Database Orbit website" className="inline-flex items-center transition-opacity hover:opacity-85">
            <CloudbaseLogo size="sm" />
          </Link>
        </div>

        <div className="px-3 pt-3">
          <label htmlFor="org-switcher" className="mb-1 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
            <Building2 className="h-3 w-3" /> Organization
          </label>
          <Select
            id="org-switcher"
            value={activeOrg?.id ?? ''}
            onChange={(e) => selectOrg(e.target.value)}
            className="text-xs h-8 py-1"
            aria-label="Active organization"
          >
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name} ({org.role.replace('ORGANIZATION_', '')})
              </option>
            ))}
          </Select>
        </div>

        <DashboardNavList pathname={pathname} isAdmin={isAdmin} unreadCount={unreadCount} />

        <div className="border-t border-slate-200 p-3 dark:border-[#24344B]">
          <div className="mb-2 truncate px-2 text-xs">
            <div className="font-medium text-slate-900 dark:text-white truncate">{user.name}</div>
            <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5] truncate">{user.email}</div>
          </div>
          <Button variant="ghost" size="sm" className="w-full justify-start" loading={returningToAdmin} onClick={handleLogout}>
            {impersonation ? (
              <>
                <Shield className="h-3.5 w-3.5 text-amber-500" /> Return to Admin
              </>
            ) : (
              <>
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </>
            )}
          </Button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col lg:pl-60 min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-[#24344B] dark:bg-[#08111F]/90 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="rounded-md border border-slate-200 p-1.5 text-slate-700 lg:hidden dark:border-[#24344B] dark:text-white"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link href="/" title="Go to Database Orbit website" className="inline-flex items-center transition-opacity hover:opacity-85 lg:hidden">
              <CloudbaseLogo size="sm" variant="mark" />
            </Link>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-[#A8B3C5]">
              <span>Organization</span>
              <span>/</span>
              <strong className="text-slate-900 dark:text-white">{activeOrg?.name ?? 'Workspace'}</strong>
              <span>/</span>
              <span className="font-mono text-[#3978F6] dark:text-[#55A6FF]">
                {NAV_ITEMS.find((i) => (i.exact ? pathname === i.href : pathname.startsWith(i.href)))?.label ?? 'Console'}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openCommandPalette}
              className="hidden sm:inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-500 hover:border-[#3978F6] dark:border-[#24344B] dark:bg-[#101D30] dark:text-[#A8B3C5]"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Quick Jump</span>
              <kbd className="rounded border border-slate-300 bg-white px-1 font-mono text-[10px] dark:border-[#24344B] dark:bg-[#08111F]">Ctrl K</kbd>
            </button>

            <NotificationBell />

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-[#24344B] dark:text-[#A8B3C5] dark:hover:bg-[#101D30]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {impersonation && (
          <div className="border-b border-amber-400/40 bg-amber-500/15 px-4 py-2 lg:px-6 dark:bg-amber-500/15">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-amber-950 dark:text-amber-200">
                <Shield className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  <strong>Admin Impersonation Active:</strong> Viewing client dashboard as{' '}
                  <strong>{impersonation.targetName}</strong> (
                  <code className="font-mono">{impersonation.targetEmail}</code>) · Signed in by{' '}
                  <span className="font-mono">{impersonation.adminEmail}</span>
                </span>
              </div>
              <Button size="sm" variant="outline" loading={returningToAdmin} onClick={handleReturnToAdmin}>
                Return to Admin →
              </Button>
            </div>
          </div>
        )}

        {pendingCustomPlan && pathname !== '/dashboard/billing' && (
          <div className="border-b border-[#3978F6]/30 bg-[#3978F6]/10 px-4 py-2.5 lg:px-6">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
                <CreditCard className="h-4 w-4 shrink-0 text-[#3978F6]" />
                <span>
                  A custom <strong>{pendingCustomPlan.planName}</strong> (
                  <strong className="font-mono">
                    {formatUsd(pendingCustomPlan.customPriceCents, { showCents: true })} /{' '}
                    {pendingCustomPlan.interval.toLowerCase()}
                  </strong>
                  ) has been assigned to <strong>{activeOrg?.name}</strong>.
                </span>
              </div>
              <Link href="/dashboard/billing?payCustom=1">
                <Button size="sm">Review &amp; Activate Plan →</Button>
              </Link>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <PageNotificationStrip
            scope="client"
            excludeTypes={pendingCustomPlan && pathname !== '/dashboard/billing' ? ['billing.custom_plan_assigned'] : undefined}
          />
          {children}
        </main>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-[60] flex lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="relative flex w-72 max-w-[85vw] flex-col bg-white dark:bg-[#0B1526] border-r border-slate-200 dark:border-[#24344B]">
            <div className="flex h-14 items-center justify-between px-4 border-b border-slate-200 dark:border-[#24344B]">
              <Link href="/" onClick={() => setMobileOpen(false)} title="Go to Database Orbit website" className="inline-flex items-center transition-opacity hover:opacity-85">
                <CloudbaseLogo size="sm" />
              </Link>
              <button type="button" aria-label="Close menu" onClick={() => setMobileOpen(false)} className="p-1 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="px-3 pt-3">
              <Select aria-label="Active organization" value={activeOrg?.id ?? ''} onChange={(e) => selectOrg(e.target.value)} className="text-xs h-8 py-1">
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>{org.name}</option>
                ))}
              </Select>
            </div>
            <DashboardNavList pathname={pathname} isAdmin={isAdmin} unreadCount={unreadCount} onSelect={() => setMobileOpen(false)} />
            <div className="border-t border-slate-200 p-3 dark:border-[#24344B]">
              <Button variant="outline" size="sm" className="w-full" loading={returningToAdmin} onClick={handleLogout}>
                {impersonation ? (
                  <>
                    <Shield className="h-3.5 w-3.5 text-amber-500" /> Return to Admin
                  </>
                ) : (
                  <>
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
