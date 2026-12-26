'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Clock,
  Compass,
  Copy,
  Crosshair,
  ExternalLink,
  Globe,
  Laptop,
  LayoutGrid,
  List,
  LogIn,
  MapPin,
  Monitor,
  Navigation,
  Radio,
  RefreshCw,
  Search,
  Server,
  Shield,
  Smartphone,
  Tablet,
  Users,
  Wifi,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Skeleton, useToast } from '@cloudbase/ui';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { LiveLocationsMap } from '../../../components/live-locations-map';
import { useAuth, type UserSummary } from '../../../components/providers';
import { API_BASE_URL, apiRequest, getAccessToken } from '../../../lib/api-client';

interface LiveClientLocation {
  userId: string;
  email: string;
  name: string;
  role: string;
  accountStatus: string;
  presenceStatus: 'ONLINE' | 'IDLE' | 'OFFLINE';
  activeSessionsCount: number;
  sessionId: string | null;
  ipAddress: string | null;
  country: string | null;
  countryCode: string | null;
  region: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone: string | null;
  locationSource: string | null;
  accuracyMeters: number | null;
  currentPath: string | null;
  userAgent: string | null;
  lastHeartbeatAt: string | null;
  lastSeenAt: string | null;
}

interface LiveLocationsSnapshot {
  generatedAt: string;
  summary: {
    totalClients: number;
    online: number;
    idle: number;
    offline: number;
    countries: number;
  };
  clients: LiveClientLocation[];
}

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

function formatRelative(iso: string | null, nowMs: number): string {
  if (!iso) return 'Never';
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function formatLocalTime(timezone: string | null, nowMs: number): string | null {
  if (!timezone) return null;
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(nowMs));
  } catch {
    return null;
  }
}

function formatPlace(c: LiveClientLocation): string {
  const parts = [c.city, c.region, c.country].filter(Boolean);
  if (parts.length > 0) return parts.join(', ');
  if (c.timezone) return c.timezone.replace(/_/g, ' ');
  if (c.locationSource === 'LOCAL_NETWORK') return 'Local Network';
  return 'Location pending';
}

function sourceLabel(src: string | null): string {
  if (src === 'BROWSER_GPS') return 'GPS';
  if (src === 'EDGE_HEADER') return 'Edge Geo';
  if (src === 'IP_GEO') return 'IP Geo';
  if (src === 'LOCAL_NETWORK') return 'Local';
  return 'Unverified';
}

function parseUserAgent(ua: string | null): {
  browser: string;
  os: string;
  device: 'Desktop' | 'Mobile' | 'Tablet';
} {
  if (!ua) return { browser: 'Unknown browser', os: 'Unknown OS', device: 'Desktop' };

  let browser = 'Browser';
  if (/Edg\/(\d+)/i.test(ua)) browser = `Edge ${ua.match(/Edg\/(\d+)/i)?.[1] ?? ''}`.trim();
  else if (/OPR\/(\d+)/i.test(ua)) browser = `Opera ${ua.match(/OPR\/(\d+)/i)?.[1] ?? ''}`.trim();
  else if (/Chrome\/(\d+)/i.test(ua) && !/Chromium/i.test(ua)) browser = `Chrome ${ua.match(/Chrome\/(\d+)/i)?.[1] ?? ''}`.trim();
  else if (/Firefox\/(\d+)/i.test(ua)) browser = `Firefox ${ua.match(/Firefox\/(\d+)/i)?.[1] ?? ''}`.trim();
  else if (/Version\/(\d+).*Safari/i.test(ua)) browser = `Safari ${ua.match(/Version\/(\d+)/i)?.[1] ?? ''}`.trim();
  else if (/Safari/i.test(ua)) browser = 'Safari';

  let os = 'Unknown OS';
  if (/Windows NT 10/i.test(ua)) os = 'Windows';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/iPhone/i.test(ua)) os = 'iOS (iPhone)';
  else if (/iPad/i.test(ua)) os = 'iPadOS';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Android (\d+)/i.test(ua)) os = `Android ${ua.match(/Android (\d+)/i)?.[1] ?? ''}`.trim();
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let device: 'Desktop' | 'Mobile' | 'Tablet' = 'Desktop';
  if (/iPad|Tablet/i.test(ua)) device = 'Tablet';
  else if (/Mobile|iPhone|Android/i.test(ua)) device = 'Mobile';

  return { browser, os, device };
}

function DeviceIcon({ device, className }: { device: 'Desktop' | 'Mobile' | 'Tablet'; className?: string }) {
  if (device === 'Mobile') return <Smartphone className={className} />;
  if (device === 'Tablet') return <Tablet className={className} />;
  return <Laptop className={className} />;
}

export default function AdminLiveLocationsPage() {
  const router = useRouter();
  const { isAdmin } = useAdminAccess();
  const { user: currentUser, startImpersonation } = useAuth();
  const { notify } = useToast();

  const [snapshot, setSnapshot] = useState<LiveLocationsSnapshot | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [impersonatingUserId, setImpersonatingUserId] = useState<string | null>(null);
  const [streamState, setStreamState] = useState<'connecting' | 'live' | 'polling'>('connecting');
  const streamStateRef = useRef<'connecting' | 'live' | 'polling'>('connecting');
  streamStateRef.current = streamState;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ONLINE' | 'IDLE' | 'OFFLINE'>('ALL');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [showRawUa, setShowRawUa] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const abortRef = useRef<AbortController | null>(null);
  const mapSectionRef = useRef<HTMLDivElement | null>(null);

  const loadOnce = useCallback(async (showSpinner = false) => {
    if (showSpinner) setSyncing(true);
    try {
      const data = await apiRequest<LiveLocationsSnapshot>('/admin/locations', { organizationId: null });
      setSnapshot(data);
    } catch {
      // Handled via stream state
    } finally {
      setInitialLoading(false);
      if (showSpinner) setSyncing(false);
    }
  }, []);

  // Live 1-second relative clock ticker
  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  // Authenticated SSE stream via fetch ReadableStream (keeps Bearer token out of URLs)
  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    let reconnectTimer: number | null = null;
    let fallbackInterval: number | null = null;

    const connectStream = async () => {
      const token = getAccessToken();
      if (!token) {
        setStreamState('polling');
        await loadOnce();
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch(`${API_BASE_URL}/admin/locations/stream`, {
          method: 'GET',
          headers: {
            Accept: 'text/event-stream',
            Authorization: `Bearer ${token}`,
            'X-Requested-With': 'cloudbase',
          },
          credentials: 'include',
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error(`Stream status ${res.status}`);
        }

        if (active) setStreamState('live');

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (active) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';

          for (const frame of frames) {
            const dataLines = frame
              .split('\n')
              .filter((line) => line.startsWith('data:'))
              .map((line) => line.slice(5).trim());
            if (dataLines.length === 0) continue;
            try {
              const parsed = JSON.parse(dataLines.join('\n')) as LiveLocationsSnapshot;
              if (active) {
                setSnapshot(parsed);
                setInitialLoading(false);
              }
            } catch {
              // Ignore malformed keepalive frames
            }
          }
        }
      } catch {
        if (!active) return;
        setStreamState('polling');
        await loadOnce();
        reconnectTimer = window.setTimeout(() => {
          if (active) void connectStream();
        }, 5000);
      }
    };

    void connectStream();

    fallbackInterval = window.setInterval(() => {
      if (active && streamStateRef.current === 'polling') {
        void loadOnce();
      }
    }, 10_000);

    return () => {
      active = false;
      abortRef.current?.abort();
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (fallbackInterval !== null) window.clearInterval(fallbackInterval);
    };
  }, [loadOnce, isAdmin]);

  const clients = snapshot?.clients ?? [];

  const countryBreakdown = useMemo(() => {
    const map = new Map<string, { country: string; code: string | null; total: number; online: number }>();
    for (const c of clients) {
      const label = c.country?.trim() || 'Unknown';
      const existing = map.get(label);
      if (existing) {
        existing.total += 1;
        if (c.presenceStatus === 'ONLINE') existing.online += 1;
        if (!existing.code && c.countryCode) existing.code = c.countryCode;
      } else {
        map.set(label, {
          country: label,
          code: c.countryCode,
          total: 1,
          online: c.presenceStatus === 'ONLINE' ? 1 : 0,
        });
      }
    }
    return [...map.values()].sort((a, b) => b.online - a.online || b.total - a.total);
  }, [clients]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (statusFilter !== 'ALL' && c.presenceStatus !== statusFilter) return false;
      if (countryFilter !== 'ALL' && (c.country?.trim() || 'Unknown') !== countryFilter) return false;
      if (!q) return true;
      return `${c.name} ${c.email} ${c.city ?? ''} ${c.region ?? ''} ${c.country ?? ''} ${c.ipAddress ?? ''} ${c.currentPath ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [clients, statusFilter, countryFilter, search]);

  const mappableCount = useMemo(
    () => clients.filter((c) => typeof c.latitude === 'number' && typeof c.longitude === 'number').length,
    [clients],
  );

  const selected = useMemo(
    () => clients.find((c) => c.userId === selectedId) ?? filtered[0] ?? clients[0] ?? null,
    [clients, filtered, selectedId],
  );

  // Reset raw UA panel when changing selected client
  useEffect(() => {
    setShowRawUa(false);
  }, [selected?.userId]);

  const handleCopy = async (label: string, value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      notify({ title: `${label} copied`, description: value, tone: 'success' });
      window.setTimeout(() => setCopiedField((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      notify({ title: 'Copy failed', description: 'Please copy the value manually.', tone: 'error' });
    }
  };

  const handleLocateClient = (userId: string, scrollToMap = false) => {
    setSelectedId(userId);
    setFocusTrigger((n) => n + 1);
    if (scrollToMap && mapSectionRef.current) {
      mapSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const canLoginAsClient = (c: LiveClientLocation): boolean => {
    if (!currentUser) return false;
    if (currentUser.role !== 'SUPER_ADMIN' && currentUser.role !== 'PLATFORM_ADMIN') return false;
    if (c.userId === currentUser.id) return false;
    if (c.role === 'SUPER_ADMIN') return false;
    if (currentUser.role !== 'SUPER_ADMIN' && c.role === 'PLATFORM_ADMIN') return false;
    return c.accountStatus !== 'SUSPENDED';
  };

  const handleLoginAsClient = async (c: LiveClientLocation) => {
    if (!canLoginAsClient(c)) return;
    setImpersonatingUserId(c.userId);
    try {
      const res = await apiRequest<{
        accessToken: string;
        organizationId: string | null;
        user: UserSummary;
        impersonatedBy: { id: string; email: string; name: string };
      }>(`/admin/customers/${encodeURIComponent(c.userId)}/impersonate`, {
        method: 'POST',
        organizationId: null,
      });
      await startImpersonation({
        accessToken: res.accessToken,
        user: res.user,
        organizationId: res.organizationId,
        impersonatedBy: res.impersonatedBy,
        returnPath: '/admin/locations',
      });
      notify({
        tone: 'success',
        title: `Logged in as ${res.user.name}`,
        description: 'Use the Return to Admin button at the top bar anytime.',
      });
      router.push('/dashboard');
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Unable to log in as client',
        description: (err as Error).message,
      });
    } finally {
      setImpersonatingUserId(null);
    }
  };

  const totalAccounts = snapshot?.summary.totalClients ?? 0;
  const onlineCount = snapshot?.summary.online ?? 0;
  const idleCount = snapshot?.summary.idle ?? 0;
  const offlineCount = snapshot?.summary.offline ?? 0;
  const mappedPct = totalAccounts > 0 ? Math.round((mappableCount / totalAccounts) * 100) : 0;

  const selectedDevice = selected ? parseUserAgent(selected.userAgent) : null;
  const selectedLocalTime = selected ? formatLocalTime(selected.timezone, nowMs) : null;
  const selectedHasCoords = Boolean(
    selected && typeof selected.latitude === 'number' && typeof selected.longitude === 'number',
  );

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* ─────────────────── TOP COMMAND HEADER ─────────────────── */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                Live Client Locations
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  streamState === 'live'
                    ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    streamState === 'live' ? 'animate-pulse bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                {streamState === 'live' ? 'Live Telemetry Stream' : 'Auto-Sync Active'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
              Interactive global session map, active client routes, IP geolocation, and real-time device telemetry.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {snapshot?.generatedAt && (
              <span className="hidden font-mono text-[11px] text-slate-500 dark:text-[#7E90AC] sm:inline">
                Synced {formatRelative(snapshot.generatedAt, nowMs)}
              </span>
            )}
            <Button variant="outline" size="sm" loading={syncing} onClick={() => void loadOnce(true)}>
              <RefreshCw className="h-3.5 w-3.5" /> Sync Now
            </Button>
          </div>
        </div>

        {/* ─────────────────── INTERACTIVE KPI STRIP ─────────────────── */}
        {initialLoading && !snapshot ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setStatusFilter((prev) => (prev === 'ONLINE' ? 'ALL' : 'ONLINE'))}
              className={`group rounded-xl border p-4 text-left transition-all ${
                statusFilter === 'ONLINE'
                  ? 'border-emerald-500/60 bg-emerald-500/[0.06] ring-2 ring-emerald-500/20'
                  : 'border-slate-200 bg-white hover:border-emerald-400/60 dark:border-[#24344B] dark:bg-[#0D1A2D] dark:hover:border-emerald-500/40'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span className="font-medium">Online Now</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Radio className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  {onlineCount}
                </span>
                <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">Active &lt;45s</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter((prev) => (prev === 'IDLE' ? 'ALL' : 'IDLE'))}
              className={`group rounded-xl border p-4 text-left transition-all ${
                statusFilter === 'IDLE'
                  ? 'border-amber-500/60 bg-amber-500/[0.06] ring-2 ring-amber-500/20'
                  : 'border-slate-200 bg-white hover:border-amber-400/60 dark:border-[#24344B] dark:bg-[#0D1A2D] dark:hover:border-amber-500/40'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span className="font-medium">Idle Sessions</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <Clock className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  {idleCount}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-[#7E90AC]">Within 5 min</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('ALL');
                setCountryFilter('ALL');
              }}
              className={`group rounded-xl border p-4 text-left transition-all ${
                statusFilter === 'ALL' && countryFilter === 'ALL'
                  ? 'border-[#3978F6]/60 bg-[#3978F6]/[0.05] ring-2 ring-[#3978F6]/15'
                  : 'border-slate-200 bg-white hover:border-[#3978F6]/50 dark:border-[#24344B] dark:bg-[#0D1A2D] dark:hover:border-[#55A6FF]/40'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span className="font-medium">Tracked Accounts</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#3978F6]/10 text-[#3978F6] dark:text-[#55A6FF]">
                  <Users className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  {totalAccounts}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-[#7E90AC]">{offlineCount} offline</span>
              </div>
            </button>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#24344B] dark:bg-[#0D1A2D]">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span className="font-medium">Global Reach</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                  <Globe className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  {snapshot?.summary.countries ?? 0}
                  <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-[#A8B3C5]">
                    {(snapshot?.summary.countries ?? 0) === 1 ? 'country' : 'countries'}
                  </span>
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-[#7E90AC]">
                  {mappableCount} pinned ({mappedPct}%)
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#16263E]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#3978F6] to-[#55A6FF] transition-all duration-500"
                  style={{ width: `${mappedPct}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* ─────────────────── INTERACTIVE MAP + INSPECTOR SPLIT ─────────────────── */}
        <div ref={mapSectionRef} className="grid gap-5 lg:grid-cols-12">
          {/* Interactive Leaflet Map */}
          <Card className="overflow-hidden lg:col-span-8">
            <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-slate-200 py-3 dark:border-[#24344B]">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#3978F6]/10 text-[#3978F6] dark:text-[#55A6FF]">
                  <Compass className="h-4 w-4" />
                </span>
                <div>
                  <CardTitle className="text-sm">Interactive Global Presence Map</CardTitle>
                  <p className="text-[11px] text-slate-500 dark:text-[#7E90AC]">
                    Drag to pan, scroll to zoom, switch to Satellite, or click any pin to inspect.
                  </p>
                </div>
              </div>
              <Badge tone="blue">{mappableCount} Live Pins</Badge>
            </CardHeader>
            <CardContent className="p-0">
              <LiveLocationsMap
                clients={filtered.length > 0 ? filtered : clients}
                selectedId={selected?.userId ?? null}
                focusTrigger={focusTrigger}
                onSelect={(uid) => setSelectedId(uid)}
              />
            </CardContent>
          </Card>

          {/* Upgraded Client Telemetry Inspector */}
          <Card className="flex flex-col overflow-hidden lg:col-span-4 lg:h-[603px]">
            <CardHeader className="border-b border-slate-200 py-3 dark:border-[#24344B]">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Navigation className="h-4 w-4 text-[#3978F6]" /> Client Inspector
                </CardTitle>
                {selected && (
                  <Badge
                    tone={
                      selected.presenceStatus === 'ONLINE'
                        ? 'green'
                        : selected.presenceStatus === 'IDLE'
                          ? 'amber'
                          : 'neutral'
                    }
                  >
                    {selected.presenceStatus}
                  </Badge>
                )}
              </div>
            </CardHeader>

            <CardContent className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
              {!selected ? (
                <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center text-slate-500 dark:text-[#A8B3C5]">
                  <MapPin className="mb-2 h-8 w-8 opacity-30" />
                  <p className="font-medium text-slate-700 dark:text-slate-300">No client selected</p>
                  <p className="mt-1 text-[11px]">Click a pin on the map or any row below to inspect live telemetry.</p>
                </div>
              ) : (
                <>
                  {/* Identity Banner */}
                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
                    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3978F6] to-[#1D4ED8] font-semibold text-sm text-white shadow-sm">
                      {getInitials(selected.name, selected.email)}
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white dark:border-[#08111F] ${
                          selected.presenceStatus === 'ONLINE'
                            ? 'bg-emerald-500'
                            : selected.presenceStatus === 'IDLE'
                              ? 'bg-amber-500'
                              : 'bg-slate-400'
                        }`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {selected.name}
                      </div>
                      <div className="truncate font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                        {selected.email}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-[#16263E] dark:text-[#A8B3C5]">
                          <Shield className="h-2.5 w-2.5" /> {selected.role.replace(/_/g, ' ')}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-[#3978F6]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#3978F6] dark:text-[#55A6FF]">
                          {selected.activeSessionsCount} session{selected.activeSessionsCount === 1 ? '' : 's'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="space-y-2">
                    {canLoginAsClient(selected) && (
                      <Button
                        size="sm"
                        variant="primary"
                        loading={impersonatingUserId === selected.userId}
                        onClick={() => void handleLoginAsClient(selected)}
                        className="w-full"
                      >
                        <LogIn className="h-3.5 w-3.5" /> Login as Client
                      </Button>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!selectedHasCoords}
                        onClick={() => handleLocateClient(selected.userId, false)}
                        className="w-full"
                      >
                        <Crosshair className="h-3.5 w-3.5" /> Focus on Map
                      </Button>
                      {selectedHasCoords ? (
                        <a
                          href={`https://www.google.com/maps?q=${selected.latitude},${selected.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:border-[#3978F6] hover:text-[#3978F6] dark:border-[#24344B] dark:bg-[#101D30] dark:text-slate-200 dark:hover:border-[#55A6FF] dark:hover:text-white"
                        >
                          Google Maps <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <Button size="sm" variant="outline" disabled className="w-full">
                          No GPS Pin
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Geographic Details */}
                  <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-[#24344B] dark:bg-[#08111F]">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#7E90AC]">
                        Geographic Telemetry
                      </span>
                      <Badge tone={selected.locationSource === 'BROWSER_GPS' ? 'green' : 'blue'}>
                        {sourceLabel(selected.locationSource)}
                        {selected.accuracyMeters ? ` ±${selected.accuracyMeters}m` : ''}
                      </Badge>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 text-lg leading-none" aria-hidden="true">
                        {countryCodeToFlag(selected.countryCode) || '🌍'}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-slate-900 dark:text-white">{formatPlace(selected)}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                          {selected.timezone ? selected.timezone.replace(/_/g, ' ') : 'Timezone unknown'}
                          {selectedLocalTime ? ` · Local ${selectedLocalTime}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-[#1B2C44]">
                      <span className="text-slate-500 dark:text-[#7E90AC]">Coordinates</span>
                      {selectedHasCoords ? (
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy(
                              'Coordinates',
                              `${selected.latitude!.toFixed(5)}, ${selected.longitude!.toFixed(5)}`,
                              'coords',
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 font-mono text-[11px] text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#16263E]"
                        >
                          {selected.latitude!.toFixed(4)}, {selected.longitude!.toFixed(4)}
                          {copiedField === 'coords' ? (
                            <Check className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Copy className="h-3 w-3 text-slate-400" />
                          )}
                        </button>
                      ) : (
                        <span className="text-slate-400">Unavailable</span>
                      )}
                    </div>
                  </div>

                  {/* Network & Active Session Details */}
                  <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-[#24344B] dark:bg-[#08111F]">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#7E90AC]">
                      Network &amp; Activity
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-[#7E90AC]">
                        <Wifi className="h-3.5 w-3.5" /> IP Address
                      </span>
                      {selected.ipAddress ? (
                        <button
                          type="button"
                          onClick={() => void handleCopy('IP Address', selected.ipAddress!, 'ip')}
                          className="inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-900 hover:bg-slate-100 dark:text-white dark:hover:bg-[#16263E]"
                        >
                          {selected.ipAddress}
                          {copiedField === 'ip' ? (
                            <Check className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Copy className="h-3 w-3 text-slate-400" />
                          )}
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-[#7E90AC]">
                        <Server className="h-3.5 w-3.5" /> Active Page
                      </span>
                      <span className="max-w-[180px] truncate rounded bg-[#3978F6]/10 px-2 py-0.5 font-mono text-[11px] text-[#3978F6] dark:text-[#55A6FF]">
                        {selected.currentPath ?? '—'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-[#7E90AC]">
                        <Clock className="h-3.5 w-3.5" /> Last Heartbeat
                      </span>
                      <span className="font-mono text-[11px] font-medium text-slate-900 dark:text-white">
                        {formatRelative(selected.lastHeartbeatAt ?? selected.lastSeenAt, nowMs)}
                      </span>
                    </div>
                  </div>

                  {/* Clean Parsed Device & Browser Info */}
                  {selectedDevice && (
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-[#24344B] dark:bg-[#08111F]">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#7E90AC]">
                          Device &amp; Client
                        </span>
                        {selected.userAgent && (
                          <button
                            type="button"
                            onClick={() => setShowRawUa((v) => !v)}
                            className="text-[10px] font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]"
                          >
                            {showRawUa ? 'Hide raw UA' : 'Raw UA'}
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-[#16263E] dark:text-[#A8B3C5]">
                          <DeviceIcon device={selectedDevice.device} className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 dark:text-white">
                            {selectedDevice.browser} · {selectedDevice.os}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                            {selectedDevice.device} session
                          </div>
                        </div>
                      </div>
                      {showRawUa && selected.userAgent && (
                        <div className="rounded-md bg-slate-100 p-2 font-mono text-[10px] break-all text-slate-600 dark:bg-[#0D1A2D] dark:text-[#7E90AC]">
                          {selected.userAgent}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* ─────────────────── REGIONAL BREAKDOWN STRIP ─────────────────── */}
        {countryBreakdown.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#7E90AC]">
              Regions:
            </span>
            <button
              type="button"
              onClick={() => setCountryFilter('ALL')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                countryFilter === 'ALL'
                  ? 'border-[#3978F6] bg-[#3978F6] text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-[#24344B] dark:bg-[#0D1A2D] dark:text-[#A8B3C5] dark:hover:text-white'
              }`}
            >
              All Regions <span className="opacity-80">({clients.length})</span>
            </button>
            {countryBreakdown.slice(0, 8).map((item) => {
              const active = countryFilter === item.country;
              return (
                <button
                  key={item.country}
                  type="button"
                  onClick={() => setCountryFilter(active ? 'ALL' : item.country)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#3978F6] bg-[#3978F6]/15 text-[#3978F6] dark:text-[#7CB8FF]'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-[#3978F6]/50 dark:border-[#24344B] dark:bg-[#0D1A2D] dark:text-slate-200'
                  }`}
                >
                  <span>{countryCodeToFlag(item.code) || '🌐'}</span>
                  <span>{item.country}</span>
                  <span className="font-mono text-[11px] opacity-75">{item.total}</span>
                  {item.online > 0 && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" title={`${item.online} online`} />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* ─────────────────── LIVE CLIENT DIRECTORY ─────────────────── */}
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-col gap-3 border-b border-slate-200 lg:flex-row lg:items-center lg:justify-between dark:border-[#24344B]">
            <div>
              <CardTitle className="text-sm">Real-Time Client Directory</CardTitle>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#7E90AC]">
                Showing <strong className="text-slate-900 dark:text-white">{filtered.length}</strong> of {clients.length}{' '}
                client{clients.length === 1 ? '' : 's'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Search */}
              <div className="relative flex-1 sm:flex-initial">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search client, city, IP, route…"
                  className="h-8 w-full pl-8 text-xs sm:w-56"
                />
              </div>

              {/* Status Segmented Tabs */}
              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-[#24344B] dark:bg-[#08111F]">
                {(
                  [
                    { id: 'ALL', label: 'All', count: totalAccounts },
                    { id: 'ONLINE', label: 'Online', count: onlineCount },
                    { id: 'IDLE', label: 'Idle', count: idleCount },
                    { id: 'OFFLINE', label: 'Offline', count: offlineCount },
                  ] as const
                ).map((tab) => {
                  const active = statusFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? 'bg-[#3978F6] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white'
                      }`}
                    >
                      {tab.label} <span className="opacity-75">({tab.count})</span>
                    </button>
                  );
                })}
              </div>

              {/* Country Dropdown */}
              {countryBreakdown.length > 1 && (
                <div className="w-36">
                  <Select
                    value={countryFilter}
                    onChange={(e) => setCountryFilter(e.target.value)}
                    aria-label="Filter by country"
                  >
                    <option value="ALL">All countries</option>
                    {countryBreakdown.map((c) => (
                      <option key={c.country} value={c.country}>
                        {c.country} ({c.total})
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              {/* Table / Cards View Toggle */}
              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-[#24344B] dark:bg-[#08111F]">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  title="Table view"
                  aria-label="Table view"
                  className={`rounded-md p-1.5 transition-colors ${
                    viewMode === 'table'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#16263E] dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-[#A8B3C5]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  title="Card view"
                  aria-label="Card view"
                  className={`rounded-md p-1.5 transition-colors ${
                    viewMode === 'cards'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#16263E] dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-[#A8B3C5]'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </CardHeader>

          {viewMode === 'table' ? (
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#7E90AC]">
                  <tr>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Presence</th>
                    <th className="px-4 py-3">Location</th>
                    <th className="px-4 py-3">Device</th>
                    <th className="px-4 py-3">Live Page</th>
                    <th className="px-4 py-3">IP &amp; Source</th>
                    <th className="px-4 py-3 text-right">Last Ping</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1B2C44]">
                  {filtered.map((c) => {
                    const isSelected = selected?.userId === c.userId;
                    const dev = parseUserAgent(c.userAgent);
                    const hasCoords = typeof c.latitude === 'number' && typeof c.longitude === 'number';
                    return (
                      <tr
                        key={c.userId}
                        onClick={() => setSelectedId(c.userId)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#3978F6]/[0.08] dark:bg-[#3978F6]/15'
                            : 'hover:bg-slate-50 dark:hover:bg-[#101D30]/70'
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200/80 text-[11px] font-semibold text-slate-700 dark:bg-[#16263E] dark:text-slate-200">
                              {getInitials(c.name, c.email)}
                            </div>
                            <div className="min-w-0">
                              <div className="truncate font-medium text-slate-900 dark:text-white">{c.name}</div>
                              <div className="truncate font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                                {c.email}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              c.presenceStatus === 'ONLINE'
                                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                                : c.presenceStatus === 'IDLE'
                                  ? 'bg-amber-500/12 text-amber-700 dark:text-amber-400'
                                  : 'bg-slate-100 text-slate-600 dark:bg-[#16263E] dark:text-[#A8B3C5]'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                c.presenceStatus === 'ONLINE'
                                  ? 'animate-pulse bg-emerald-500'
                                  : c.presenceStatus === 'IDLE'
                                    ? 'bg-amber-500'
                                    : 'bg-slate-400'
                              }`}
                            />
                            {c.presenceStatus === 'ONLINE'
                              ? 'Online'
                              : c.presenceStatus === 'IDLE'
                                ? 'Idle'
                                : 'Offline'}
                          </span>
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
                            <span>{countryCodeToFlag(c.countryCode) || '🌍'}</span>
                            <span>{formatPlace(c)}</span>
                          </div>
                          {c.timezone && (
                            <div className="mt-0.5 text-[10px] text-slate-500 dark:text-[#7E90AC]">
                              {c.timezone.replace(/_/g, ' ')}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <div className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                            <DeviceIcon device={dev.device} className="h-3.5 w-3.5 text-slate-400" />
                            <span>{dev.browser}</span>
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-[#7E90AC]">{dev.os}</div>
                        </td>

                        <td className="px-4 py-3">
                          {c.currentPath ? (
                            <span className="inline-block max-w-[160px] truncate rounded bg-[#3978F6]/10 px-2 py-0.5 font-mono text-[11px] text-[#3978F6] dark:text-[#55A6FF]">
                              {c.currentPath}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <div className="font-mono text-[11px] text-slate-700 dark:text-slate-200">
                            {c.ipAddress ?? '—'}
                          </div>
                          <div className="mt-0.5">
                            <Badge tone={c.locationSource === 'BROWSER_GPS' ? 'green' : 'blue'}>
                              {sourceLabel(c.locationSource)}
                            </Badge>
                          </div>
                        </td>

                        <td className="px-4 py-3 text-right font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                          {formatRelative(c.lastHeartbeatAt ?? c.lastSeenAt, nowMs)}
                        </td>

                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {canLoginAsClient(c) && (
                              <button
                                type="button"
                                disabled={impersonatingUserId === c.userId}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleLoginAsClient(c);
                                }}
                                title={`Log in as ${c.name}`}
                                className="inline-flex items-center gap-1 rounded-md bg-[#3978F6] px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-[#2F68DB] disabled:opacity-50"
                              >
                                <LogIn className="h-3 w-3" />
                                {impersonatingUserId === c.userId ? 'Signing in…' : 'Login as Client'}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={!hasCoords}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleLocateClient(c.userId, true);
                              }}
                              title={hasCoords ? 'Zoom to pin on map' : 'No coordinates available'}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-[#3978F6] hover:text-[#3978F6] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#24344B] dark:bg-[#0D1A2D] dark:text-slate-200 dark:hover:border-[#55A6FF] dark:hover:text-[#55A6FF]"
                            >
                              <Crosshair className="h-3 w-3" /> Pin
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-slate-500 dark:text-[#A8B3C5]">
                        No clients match the current filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </CardContent>
          ) : (
            <CardContent className="p-4">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-[#A8B3C5]">
                  No clients match the current filters.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {filtered.map((c) => {
                    const isSelected = selected?.userId === c.userId;
                    const dev = parseUserAgent(c.userAgent);
                    const hasCoords = typeof c.latitude === 'number' && typeof c.longitude === 'number';
                    return (
                      <div
                        key={c.userId}
                        onClick={() => setSelectedId(c.userId)}
                        className={`cursor-pointer rounded-xl border p-4 text-xs transition-all ${
                          isSelected
                            ? 'border-[#3978F6] bg-[#3978F6]/[0.05] ring-2 ring-[#3978F6]/20'
                            : 'border-slate-200 bg-white hover:border-[#3978F6]/50 dark:border-[#24344B] dark:bg-[#08111F]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3978F6] to-[#1D4ED8] text-xs font-semibold text-white">
                              {getInitials(c.name, c.email)}
                            </div>
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-slate-900 dark:text-white">{c.name}</div>
                              <div className="truncate font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                                {c.email}
                              </div>
                            </div>
                          </div>
                          <Badge
                            tone={
                              c.presenceStatus === 'ONLINE'
                                ? 'green'
                                : c.presenceStatus === 'IDLE'
                                  ? 'amber'
                                  : 'neutral'
                            }
                          >
                            {c.presenceStatus}
                          </Badge>
                        </div>

                        <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 dark:border-[#1B2C44]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
                              <span>{countryCodeToFlag(c.countryCode) || '🌍'}</span>
                              <span className="truncate">{formatPlace(c)}</span>
                            </span>
                            <Badge tone={c.locationSource === 'BROWSER_GPS' ? 'green' : 'blue'}>
                              {sourceLabel(c.locationSource)}
                            </Badge>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                            <span className="inline-flex items-center gap-1">
                              <Monitor className="h-3 w-3" /> {dev.browser} · {dev.os}
                            </span>
                            <span className="font-mono">{formatRelative(c.lastHeartbeatAt ?? c.lastSeenAt, nowMs)}</span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <span className="truncate font-mono text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                              {c.ipAddress ?? '—'}
                            </span>
                            <div className="inline-flex items-center gap-1.5">
                              {canLoginAsClient(c) && (
                                <button
                                  type="button"
                                  disabled={impersonatingUserId === c.userId}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleLoginAsClient(c);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md bg-[#3978F6] px-2 py-1 text-[11px] font-medium text-white hover:bg-[#2F68DB] disabled:opacity-50"
                                >
                                  <LogIn className="h-3 w-3" />
                                  {impersonatingUserId === c.userId ? 'Opening…' : 'Login'}
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={!hasCoords}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleLocateClient(c.userId, true);
                                }}
                                className="inline-flex items-center gap-1 rounded-md bg-[#3978F6]/10 px-2 py-1 text-[11px] font-medium text-[#3978F6] hover:bg-[#3978F6]/20 disabled:opacity-40 dark:text-[#55A6FF]"
                              >
                                <Crosshair className="h-3 w-3" /> Locate
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          )}
        </Card>
      </div>
    </AdminShell>
  );
}
