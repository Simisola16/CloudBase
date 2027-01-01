'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  KeyRound,
  LogIn,
  MapPin,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Input, Modal, Skeleton, StatusBadge, useToast } from '@cloudbase/ui';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { useAuth, type UserSummary } from '../../../components/providers';
import { apiRequest } from '../../../lib/api-client';

interface CustomerLocation {
  presenceStatus?: 'ONLINE' | 'IDLE' | 'OFFLINE';
  city?: string | null;
  region?: string | null;
  country?: string | null;
  countryCode?: string | null;
  timezone?: string | null;
  locationSource?: string | null;
  ipAddress?: string | null;
  currentPath?: string | null;
}

interface CustomerRow {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  mfaEnabled: boolean;
  emailVerified?: boolean;
  createdAt: string;
  location?: CustomerLocation | null;
}

type StatusFilter = 'ALL' | 'ONLINE' | 'ACTIVE' | 'SUSPENDED';
type RoleFilter = 'ALL' | 'CUSTOMER' | 'STAFF';

const STAFF_ROLES = new Set(['SUPER_ADMIN', 'PLATFORM_ADMIN', 'SUPPORT_AGENT']);

function countryCodeToFlag(code: string | null | undefined): string {
  if (!code || !/^[A-Za-z]{2}$/.test(code.trim())) return '';
  const upper = code.trim().toUpperCase();
  return String.fromCodePoint(...[...upper].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

function getInitials(name: string, email: string): string {
  const clean = (name || email || '?').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function formatRoleLabel(role: string): string {
  if (role === 'SUPER_ADMIN') return 'Super Admin';
  if (role === 'PLATFORM_ADMIN') return 'Admin';
  if (role === 'SUPPORT_AGENT') return 'Support';
  return 'Customer';
}

function formatLocationBadge(src?: string | null): { label: string; tone: 'green' | 'blue' | 'neutral' } {
  if (src === 'BROWSER_GPS') return { label: 'GPS', tone: 'green' };
  if (src === 'EDGE_HEADER') return { label: 'Edge', tone: 'blue' };
  if (src === 'IP_GEO') return { label: 'IP', tone: 'neutral' };
  return { label: 'Net', tone: 'neutral' };
}

function formatJoined(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function AdminCustomersPage() {
  const router = useRouter();
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();
  const { user: currentUser, startImpersonation } = useAuth();

  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');

  const [suspendTarget, setSuspendTarget] = useState<CustomerRow | null>(null);
  const [reason, setReason] = useState('');
  const [suspending, setSuspending] = useState(false);
  const [reactivatingId, setReactivatingId] = useState<string | null>(null);
  const [impersonatingId, setImpersonatingId] = useState<string | null>(null);
  const [resettingId, setResettingId] = useState<string | null>(null);

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!isAdmin) return;
      if (opts?.silent) setRefreshing(true);
      else setLoading(true);
      try {
        const data = await apiRequest<CustomerRow[]>('/admin/customers');
        setRows(Array.isArray(data) ? data : []);
      } catch (err) {
        if (!opts?.silent) {
          notify({ tone: 'error', title: 'Failed to load customers', description: (err as Error).message });
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAdmin, notify],
  );

  useEffect(() => {
    if (!isAdmin) return;
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void load({ silent: true });
      }
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [isAdmin, load]);

  const suspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget) return;
    setSuspending(true);
    try {
      await apiRequest(`/admin/customers/${suspendTarget.id}/suspend`, { method: 'POST', body: { reason } });
      notify({ tone: 'success', title: 'Account suspended', description: suspendTarget.email });
      setSuspendTarget(null);
      setReason('');
      void load({ silent: true });
    } catch (err) {
      notify({ tone: 'error', title: 'Suspension failed', description: (err as Error).message });
    } finally {
      setSuspending(false);
    }
  };

  const reactivate = async (r: CustomerRow) => {
    setReactivatingId(r.id);
    try {
      await apiRequest(`/admin/customers/${r.id}/reactivate`, {
        method: 'POST',
        body: { reason: 'Reactivated by administrator' },
      });
      notify({ tone: 'success', title: 'Account reactivated', description: r.email });
      void load({ silent: true });
    } catch (err) {
      notify({ tone: 'error', title: 'Reactivation failed', description: (err as Error).message });
    } finally {
      setReactivatingId(null);
    }
  };

  const canImpersonate = (r: CustomerRow) =>
    Boolean(
      currentUser &&
        (currentUser.role === 'SUPER_ADMIN' || currentUser.role === 'PLATFORM_ADMIN') &&
        r.id !== currentUser.id &&
        r.role !== 'SUPER_ADMIN' &&
        (currentUser.role === 'SUPER_ADMIN' || r.role !== 'PLATFORM_ADMIN') &&
        r.status !== 'SUSPENDED',
    );

  const canSuspend = (r: CustomerRow) =>
    Boolean(currentUser && r.id !== currentUser.id && r.role !== 'SUPER_ADMIN');

  const loginAsClient = async (r: CustomerRow) => {
    setImpersonatingId(r.id);
    try {
      const res = await apiRequest<{
        accessToken: string;
        organizationId: string | null;
        user: UserSummary;
        impersonatedBy: { id: string; email: string; name: string };
      }>(`/admin/customers/${encodeURIComponent(r.id)}/impersonate`, {
        method: 'POST',
        organizationId: null,
      });
      await startImpersonation({
        accessToken: res.accessToken,
        user: res.user,
        organizationId: res.organizationId,
        impersonatedBy: res.impersonatedBy,
        returnPath: '/admin/customers',
      });
      notify({
        tone: 'success',
        title: `Logged in as ${res.user.name}`,
        description: 'Click Return to Admin in the top banner when done.',
      });
      router.push('/dashboard');
    } catch (err) {
      notify({ tone: 'error', title: 'Login as client failed', description: (err as Error).message });
    } finally {
      setImpersonatingId(null);
    }
  };

  const sendPasswordResetEmail = async (r: CustomerRow) => {
    setResettingId(r.id);
    try {
      await apiRequest(`/admin/customers/${encodeURIComponent(r.id)}/send-password-reset`, {
        method: 'POST',
        organizationId: null,
      });
      notify({
        tone: 'success',
        title: 'Password reset email sent',
        description: `Sent a 1-click reset link to ${r.email}.`,
      });
    } catch (err) {
      notify({ tone: 'error', title: 'Could not send reset email', description: (err as Error).message });
    } finally {
      setResettingId(null);
    }
  };

  const stats = useMemo(() => {
    const total = rows.length;
    const online = rows.filter(
      (r) => r.location?.presenceStatus === 'ONLINE' || r.location?.presenceStatus === 'IDLE',
    ).length;
    const activeOnline = rows.filter((r) => r.location?.presenceStatus === 'ONLINE').length;
    const mfa = rows.filter((r) => r.mfaEnabled).length;
    const suspended = rows.filter((r) => r.status === 'SUSPENDED').length;
    const customersOnly = rows.filter((r) => !STAFF_ROLES.has(r.role)).length;
    const staffOnly = rows.filter((r) => STAFF_ROLES.has(r.role)).length;
    return { total, online, activeOnline, mfa, suspended, customersOnly, staffOnly };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter === 'ONLINE') {
        const st = r.location?.presenceStatus;
        if (st !== 'ONLINE' && st !== 'IDLE') return false;
      } else if (statusFilter === 'ACTIVE' && r.status !== 'ACTIVE') {
        return false;
      } else if (statusFilter === 'SUSPENDED' && r.status !== 'SUSPENDED') {
        return false;
      }

      if (roleFilter === 'CUSTOMER' && STAFF_ROLES.has(r.role)) return false;
      if (roleFilter === 'STAFF' && !STAFF_ROLES.has(r.role)) return false;

      if (!q) return true;
      const loc = r.location;
      return `${r.name} ${r.email} ${r.role} ${loc?.city ?? ''} ${loc?.region ?? ''} ${loc?.country ?? ''} ${loc?.ipAddress ?? ''} ${loc?.currentPath ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [rows, search, statusFilter, roleFilter]);

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Customers</h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                Live · 10s sync
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
              Inspect registered accounts, live locations, MFA status, password resets, and impersonation access.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/admin/locations">
              <Button size="sm">
                <MapPin className="h-3.5 w-3.5" /> Live Map View
              </Button>
            </Link>
            <Button variant="outline" size="sm" loading={refreshing} onClick={() => void load({ silent: rows.length > 0 })}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
          </div>
        </div>

        {/* Interactive KPI Cards */}
        {loading && rows.length === 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => {
                setStatusFilter('ALL');
                setRoleFilter('ALL');
              }}
              className={`rounded-xl border p-4 text-left transition-all ${
                statusFilter === 'ALL' && roleFilter === 'ALL'
                  ? 'border-[#3978F6]/60 bg-[#3978F6]/[0.06] ring-2 ring-[#3978F6]/15'
                  : 'border-slate-200 bg-white hover:border-[#3978F6]/50 dark:border-[#24344B] dark:bg-[#0D1A2D]'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span className="font-medium">Total Accounts</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#3978F6]/10 text-[#3978F6] dark:text-[#55A6FF]">
                  <Users className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold text-slate-900 dark:text-white">{stats.total}</span>
                <span className="text-[11px] text-slate-500 dark:text-[#7E90AC]">
                  {stats.customersOnly} client{stats.customersOnly === 1 ? '' : 's'} · {stats.staffOnly} staff
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter((prev) => (prev === 'ONLINE' ? 'ALL' : 'ONLINE'))}
              className={`rounded-xl border p-4 text-left transition-all ${
                statusFilter === 'ONLINE'
                  ? 'border-emerald-500/60 bg-emerald-500/[0.06] ring-2 ring-emerald-500/20'
                  : 'border-slate-200 bg-white hover:border-emerald-400/60 dark:border-[#24344B] dark:bg-[#0D1A2D]'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span className="font-medium">Online / Idle Now</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Radio className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold text-slate-900 dark:text-white">{stats.online}</span>
                <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  {stats.activeOnline} active
                </span>
              </div>
            </button>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#24344B] dark:bg-[#0D1A2D]">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span className="font-medium">2FA / MFA Enabled</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                  <ShieldCheck className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold text-slate-900 dark:text-white">{stats.mfa}</span>
                <span className="text-[11px] text-slate-500 dark:text-[#7E90AC]">
                  {stats.total > 0 ? Math.round((stats.mfa / stats.total) * 100) : 0}% of accounts
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStatusFilter((prev) => (prev === 'SUSPENDED' ? 'ALL' : 'SUSPENDED'))}
              className={`rounded-xl border p-4 text-left transition-all ${
                statusFilter === 'SUSPENDED'
                  ? 'border-red-500/60 bg-red-500/[0.06] ring-2 ring-red-500/20'
                  : 'border-slate-200 bg-white hover:border-red-400/60 dark:border-[#24344B] dark:bg-[#0D1A2D]'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span className="font-medium">Suspended</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-500/10 text-red-600 dark:text-red-400">
                  <UserX className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold text-slate-900 dark:text-white">{stats.suspended}</span>
                <span className="text-[11px] text-slate-500 dark:text-[#7E90AC]">
                  {stats.suspended === 0 ? 'All clear' : 'Requires review'}
                </span>
              </div>
            </button>
          </div>
        )}

        {/* Directory Card */}
        <Card className="overflow-hidden">
          {/* Search & Filter Toolbar */}
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between dark:border-[#24344B]">
            <div className="relative flex-1 lg:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, city, IP, page…"
                className="h-9 pl-9 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-[#24344B] dark:bg-[#08111F]">
                {(
                  [
                    { id: 'ALL', label: 'All' },
                    { id: 'ONLINE', label: 'Online' },
                    { id: 'ACTIVE', label: 'Active' },
                    { id: 'SUSPENDED', label: 'Suspended' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setStatusFilter(t.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      statusFilter === t.id
                        ? 'bg-[#3978F6] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-[#24344B] dark:bg-[#08111F]">
                {(
                  [
                    { id: 'ALL', label: 'All Roles' },
                    { id: 'CUSTOMER', label: 'Customers' },
                    { id: 'STAFF', label: 'Staff' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setRoleFilter(t.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      roleFilter === t.id
                        ? 'bg-slate-900 text-white dark:bg-[#1E3354] dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Desktop Table (no wrapping, no clipping!) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#7E90AC]">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-3 py-3">Real-Time Location</th>
                  <th className="px-3 py-3 whitespace-nowrap">Role &amp; Account</th>
                  <th className="px-3 py-3 whitespace-nowrap">Registered</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1B2C44]">
                {loading && rows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                      Loading customer accounts…
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-slate-500 dark:text-[#A8B3C5]">
                      No accounts match your current search or filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((r) => {
                    const loc = r.location;
                    const presence = loc?.presenceStatus ?? 'OFFLINE';
                    const place =
                      [loc?.city, loc?.region, loc?.country].filter(Boolean).join(', ') ||
                      loc?.timezone?.replace(/_/g, ' ') ||
                      'Location pending';
                    const srcBadge = formatLocationBadge(loc?.locationSource);
                    const isStaff = STAFF_ROLES.has(r.role);

                    return (
                      <tr
                        key={r.id}
                        className="transition-colors hover:bg-slate-50/80 dark:hover:bg-[#101D30]/70"
                      >
                        {/* Customer Avatar + Name + Email */}
                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3978F6]/20 to-[#3978F6]/5 text-[11px] font-semibold text-[#3978F6] ring-1 ring-[#3978F6]/25 dark:text-[#7CB8FF]">
                              {getInitials(r.name, r.email)}
                              <span
                                className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-[#0B1526] ${
                                  presence === 'ONLINE'
                                    ? 'bg-emerald-500'
                                    : presence === 'IDLE'
                                      ? 'bg-amber-500'
                                      : 'bg-slate-400'
                                }`}
                                title={presence}
                              />
                            </div>
                            <div className="min-w-0 max-w-[230px]">
                              <div className="truncate font-semibold text-slate-900 dark:text-white">{r.name}</div>
                              <div className="truncate font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                                {r.email}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Location & Route */}
                        <td className="px-3 py-3.5 align-middle">
                          <div className="max-w-[250px] space-y-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm leading-none" aria-hidden="true">
                                {countryCodeToFlag(loc?.countryCode) || '🌍'}
                              </span>
                              <span className="truncate font-medium text-slate-900 dark:text-white" title={place}>
                                {place}
                              </span>
                              {loc?.locationSource && (
                                <Badge tone={srcBadge.tone} className="shrink-0 text-[10px]">
                                  {srcBadge.label}
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500 dark:text-[#8CA0BD]">
                              {loc?.currentPath && (
                                <span className="max-w-[130px] truncate text-[#3978F6] dark:text-[#55A6FF]" title={loc.currentPath}>
                                  {loc.currentPath}
                                </span>
                              )}
                              {loc?.currentPath && loc?.ipAddress && <span>·</span>}
                              <span className="shrink-0">{loc?.ipAddress ?? 'No IP'}</span>
                            </div>
                          </div>
                        </td>

                        {/* Role + Status + MFA */}
                        <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-1.5">
                              <StatusBadge status={r.status} />
                              <Badge tone={isStaff ? 'amber' : 'neutral'} className="text-[10px]">
                                {formatRoleLabel(r.role)}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-[#8CA0BD]">
                              <span className={r.mfaEnabled ? 'font-medium text-emerald-600 dark:text-emerald-400' : ''}>
                                MFA: {r.mfaEnabled ? 'Enabled' : 'Off'}
                              </span>
                              <span>·</span>
                              <span
                                className={
                                  presence === 'ONLINE'
                                    ? 'font-medium text-emerald-600 dark:text-emerald-400'
                                    : presence === 'IDLE'
                                      ? 'font-medium text-amber-600 dark:text-amber-400'
                                      : ''
                                }
                              >
                                {presence === 'ONLINE' ? 'Online' : presence === 'IDLE' ? 'Idle' : 'Offline'}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Registered Date */}
                        <td className="px-3 py-3.5 align-middle whitespace-nowrap font-mono text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                          {formatJoined(r.createdAt)}
                        </td>

                        {/* Crisp Non-Wrapping Actions */}
                        <td className="px-4 py-3.5 align-middle text-right whitespace-nowrap">
                          <div className="inline-flex flex-nowrap items-center justify-end gap-1.5">
                            {canImpersonate(r) && (
                              <Button
                                size="sm"
                                loading={impersonatingId === r.id}
                                onClick={() => void loginAsClient(r)}
                                title={`Login as ${r.name}`}
                                className="h-8 shrink-0 whitespace-nowrap px-2.5 text-[11px]"
                              >
                                <LogIn className="h-3.5 w-3.5 shrink-0" />
                                <span>Login</span>
                              </Button>
                            )}
                            {!String(r.email || '').endsWith('.internal') && (
                              <Button
                                variant="outline"
                                size="sm"
                                loading={resettingId === r.id}
                                onClick={() => void sendPasswordResetEmail(r)}
                                title={`Send password reset email to ${r.email}`}
                                className="h-8 shrink-0 whitespace-nowrap px-2.5 text-[11px]"
                              >
                                <KeyRound className="h-3.5 w-3.5 shrink-0" />
                                <span>Reset</span>
                              </Button>
                            )}
                            {r.status === 'SUSPENDED' ? (
                              <Button
                                variant="outline"
                                size="sm"
                                loading={reactivatingId === r.id}
                                onClick={() => void reactivate(r)}
                                className="h-8 shrink-0 whitespace-nowrap border-emerald-500/40 px-2.5 text-[11px] text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
                              >
                                <UserCheck className="h-3.5 w-3.5 shrink-0" />
                                <span>Reactivate</span>
                              </Button>
                            ) : canSuspend(r) ? (
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => {
                                  setSuspendTarget(r);
                                  setReason('');
                                }}
                                className="h-8 shrink-0 whitespace-nowrap px-2.5 text-[11px]"
                              >
                                <span>Suspend</span>
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <div className="divide-y divide-slate-100 md:hidden dark:divide-[#1B2C44]">
            {loading && rows.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">Loading customer accounts…</div>
            ) : filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-[#A8B3C5]">
                No accounts match your current search or filter.
              </div>
            ) : (
              filtered.map((r) => {
                const loc = r.location;
                const presence = loc?.presenceStatus ?? 'OFFLINE';
                const place =
                  [loc?.city, loc?.region, loc?.country].filter(Boolean).join(', ') ||
                  loc?.timezone?.replace(/_/g, ' ') ||
                  'Location pending';
                const srcBadge = formatLocationBadge(loc?.locationSource);
                return (
                  <div key={r.id} className="space-y-3 p-4 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#3978F6]/15 text-[11px] font-semibold text-[#3978F6] dark:text-[#7CB8FF]">
                          {getInitials(r.name, r.email)}
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-[#0B1526] ${
                              presence === 'ONLINE'
                                ? 'bg-emerald-500'
                                : presence === 'IDLE'
                                  ? 'bg-amber-500'
                                  : 'bg-slate-400'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-slate-900 dark:text-white">{r.name}</div>
                          <div className="truncate font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">{r.email}</div>
                        </div>
                      </div>
                      <StatusBadge status={r.status} />
                    </div>

                    <div className="space-y-1 rounded-lg bg-slate-50 px-3 py-2 dark:bg-[#08111F]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                          {countryCodeToFlag(loc?.countryCode) || '🌍'} {place}
                        </span>
                        {loc?.locationSource && (
                          <Badge tone={srcBadge.tone} className="shrink-0 text-[10px]">
                            {srcBadge.label}
                          </Badge>
                        )}
                      </div>
                      <div className="truncate font-mono text-[10px] text-slate-500 dark:text-[#8CA0BD]">
                        {loc?.currentPath ? `${loc.currentPath} · ` : ''}
                        {loc?.ipAddress ?? 'No IP'} · Joined {formatJoined(r.createdAt)}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {canImpersonate(r) && (
                        <Button
                          size="sm"
                          loading={impersonatingId === r.id}
                          onClick={() => void loginAsClient(r)}
                          className="flex-1 whitespace-nowrap"
                        >
                          <LogIn className="h-3.5 w-3.5" /> Login
                        </Button>
                      )}
                      {!String(r.email || '').endsWith('.internal') && (
                        <Button
                          variant="outline"
                          size="sm"
                          loading={resettingId === r.id}
                          onClick={() => void sendPasswordResetEmail(r)}
                          className="whitespace-nowrap"
                        >
                          <KeyRound className="h-3.5 w-3.5" /> Reset
                        </Button>
                      )}
                      {r.status === 'SUSPENDED' ? (
                        <Button
                          variant="outline"
                          size="sm"
                          loading={reactivatingId === r.id}
                          onClick={() => void reactivate(r)}
                          className="whitespace-nowrap"
                        >
                          Reactivate
                        </Button>
                      ) : canSuspend(r) ? (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            setSuspendTarget(r);
                            setReason('');
                          }}
                          className="whitespace-nowrap"
                        >
                          Suspend
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <CardContent className="flex items-center justify-between border-t border-slate-200 bg-slate-50/60 px-4 py-2.5 text-[11px] text-slate-500 dark:border-[#24344B] dark:bg-[#08111F]/60 dark:text-[#7E90AC]">
            <span>
              Showing <strong className="text-slate-800 dark:text-slate-200">{filtered.length}</strong> of {rows.length}{' '}
              account{rows.length === 1 ? '' : 's'}
            </span>
            <span>Hover buttons for full descriptions</span>
          </CardContent>
        </Card>
      </div>

      {/* Suspend Account Modal */}
      <Modal
        open={Boolean(suspendTarget)}
        onClose={() => setSuspendTarget(null)}
        title={`Suspend ${suspendTarget?.name ?? 'Account'}`}
        description={suspendTarget?.email}
        maxWidthClassName="max-w-md"
      >
        <form onSubmit={suspend} className="space-y-4 text-xs">
          <div className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-red-700 dark:text-red-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Suspending this account revokes active sessions and blocks sign-in until reactivated by an administrator.
            </span>
          </div>
          <div>
            <label className="mb-1.5 block font-medium text-slate-700 dark:text-[#A8B3C5]">
              Mandatory audit reason *
            </label>
            <Input
              required
              minLength={5}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Policy violation or billing delinquency"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-[#24344B]">
            <Button type="button" variant="outline" onClick={() => setSuspendTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={suspending}>
              Confirm Suspension
            </Button>
          </div>
        </form>
      </Modal>
    </AdminShell>
  );
}
