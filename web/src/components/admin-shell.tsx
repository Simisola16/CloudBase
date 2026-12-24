'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  BarChart3,
  Bot,
  Building2,
  CreditCard,
  Database,
  DollarSign,
  FileText,
  HardDrive,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  Moon,
  Package,
  Receipt,
  ScrollText,
  Server,
  Settings,
  Shield,
  Sun,
  Tags,
  Users,
  X,
} from 'lucide-react';
import { Badge, Button, CloudbaseLogo } from '@cloudbase/ui';
import { useAuth, useTheme } from './providers';
import { NotificationBell, PageNotificationStrip, useNotifications } from './notification-bell';

const ADMIN_NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/customers', label: 'Customers', icon: Users },
  { href: '/admin/locations', label: 'Live Locations', icon: MapPin },
  { href: '/admin/organizations', label: 'Organizations', icon: Building2 },
  { href: '/admin/deployments', label: 'Database Deployments', icon: Database },
  { href: '/admin/vps', label: 'VPS Servers', icon: HardDrive },
  { href: '/admin/providers', label: 'Providers', icon: Server },
  { href: '/admin/provider-credentials', label: 'Provider Credentials', icon: KeyRound },
  { href: '/admin/products', label: 'Products', icon: Package },
  { href: '/admin/pricing', label: 'Pricing', icon: Tags },
  { href: '/admin/subscriptions', label: 'Subscriptions', icon: Receipt },
  { href: '/admin/payments', label: 'Payments', icon: CreditCard },
  { href: '/admin/invoices', label: 'Invoices', icon: FileText },
  { href: '/admin/usage', label: 'Usage', icon: BarChart3 },
  { href: '/admin/infrastructure-costs', label: 'Infrastructure Costs', icon: DollarSign },
  { href: '/admin/support', label: 'Support Tickets', icon: LifeBuoy },
  { href: '/admin/announcements', label: 'Announcements', icon: Megaphone },
  { href: '/admin/audit-logs', label: 'Audit Logs', icon: ScrollText },
  { href: '/admin/system-health', label: 'System Health', icon: Activity },
  { href: '/admin/assistant', label: 'AI Assistant Training', icon: Bot },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

export const STAFF_ROLES = ['SUPPORT_AGENT', 'PLATFORM_ADMIN', 'SUPER_ADMIN'] as const;

export function useAdminAccess() {
  const { user, loading } = useAuth();
  const isAdmin = Boolean(user && (STAFF_ROLES as readonly string[]).includes(user.role));
  return { user, loading, isAdmin };
}

function AdminNavItems({
  pathname,
  adminUnreadCount,
  onSelect,
}: {
  pathname: string;
  adminUnreadCount: number;
  onSelect?: () => void;
}) {
  return (
    <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3" aria-label="Administrator navigation">
      {ADMIN_NAV.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const badgeCount = item.href === '/admin/support' ? adminUnreadCount : 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onSelect}
            className={`flex items-center gap-2.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              active
                ? 'bg-[#3978F6]/15 text-[#3978F6] dark:text-[#55A6FF]'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#16263E] dark:hover:text-white'
            }`}
          >
            <item.icon className="h-3.5 w-3.5 shrink-0" />
            <span className="flex-1 truncate">{item.label}</span>
            {badgeCount > 0 && (
              <span className="rounded-full bg-amber-500 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white">
                {badgeCount > 99 ? '99+' : badgeCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, loading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { adminUnreadCount } = useNotifications();
  const [mobileOpen, setMobileOpen] = useState(false);

  const authorized = Boolean(user && (STAFF_ROLES as readonly string[]).includes(user.role));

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

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] dark:bg-[#08111F] text-xs text-slate-500">
        Verifying administrative privileges…
      </div>
    );
  }

  if (!authorized || !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 bg-[#08111F] text-white text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10">
          <Shield className="h-6 w-6 text-red-400" />
        </div>
        <Badge tone="amber">PRIVATE PORTAL · RESTRICTED</Badge>
        <h1 className="text-lg font-semibold text-white">Administrator Access Required</h1>
        <p className="max-w-md text-xs text-[#A8B3C5]">
          {user
            ? 'Your signed-in account does not hold platform administrator privileges. This private portal is restricted to authorized Database Orbit staff.'
            : 'This private operations portal requires authorized Database Orbit staff authentication. All access attempts are logged.'}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link href="/admin/login">
            <Button>Private Admin Sign In</Button>
          </Link>
          {user && (
            <Link href="/dashboard">
              <Button variant="outline">Return to Client Portal</Button>
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F7F9FC] dark:bg-[#08111F]">
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#0B1526]">
        <div className="flex h-14 items-center justify-between px-4 border-b border-slate-200 dark:border-[#24344B]">
          <Link href="/admin"><CloudbaseLogo size="sm" /></Link>
          <Badge tone="amber">ADMIN</Badge>
        </div>
        <AdminNavItems pathname={pathname} adminUnreadCount={adminUnreadCount} />
        <div className="border-t border-slate-200 p-3 space-y-2 dark:border-[#24344B]">
          <div className="px-2 text-[11px]">
            <div className="font-semibold text-slate-900 dark:text-white truncate">{user.name}</div>
            <div className="font-mono text-[10px] text-[#3978F6] dark:text-[#55A6FF]">{user.role}</div>
          </div>
          <div className="flex gap-1.5">
            <Link href="/dashboard" className="flex-1"><Button variant="outline" size="sm" className="w-full">Client Portal</Button></Link>
            <Button variant="ghost" size="sm" onClick={async () => { await logout(); router.push('/admin/login'); }}>
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </aside>

      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-[#24344B] dark:bg-[#08111F]/90 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin menu"
              className="rounded-md border border-slate-200 p-1.5 lg:hidden dark:border-[#24344B]"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-[#A8B3C5]">
              Private Operations Console
            </span>
            <Badge tone="amber">INTERNAL ONLY</Badge>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-md border border-slate-200 p-1.5 text-slate-600 dark:border-[#24344B] dark:text-[#A8B3C5]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <PageNotificationStrip scope="admin" />
          {children}
        </main>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-[60] flex lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile admin navigation">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="relative flex w-72 max-w-[85vw] flex-col bg-white dark:bg-[#0B1526] border-r border-slate-200 dark:border-[#24344B]">
            <div className="flex h-14 items-center justify-between px-4 border-b border-slate-200 dark:border-[#24344B]">
              <CloudbaseLogo size="sm" />
              <button type="button" aria-label="Close admin menu" onClick={() => setMobileOpen(false)} className="p-1 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <AdminNavItems pathname={pathname} adminUnreadCount={adminUnreadCount} onSelect={() => setMobileOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
