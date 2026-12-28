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
  Eye,
  Globe,
  Laptop,
  LayoutGrid,
  Link2,
  List,
  LocateFixed,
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
import { LiveLocationsMap, type LiveMapPin } from '../../../components/live-locations-map';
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
  district: string | null;
  postalCode: string | null;
  isp: string | null;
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

interface LiveWebsiteVisitor {
  id: string;
  visitorId: string;
  presenceStatus: 'ONLINE' | 'IDLE' | 'OFFLINE';
  ipAddress: string | null;
  country: string | null;
  countryCode: string | null;
  region: string | null;
  city: string | null;
  district: string | null;
  postalCode: string | null;
  isp: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone: string | null;
  locationSource: string | null;
  accuracyMeters: number | null;
  currentPath: string | null;
  landingPath: string | null;
  referrer: string | null;
  pageViews: number;
  userAgent: string | null;
  screenSize: string | null;
  language: string | null;
  firstSeenAt: string;
  lastHeartbeatAt: string;
}

interface LiveLocationsSnapshot {
  generatedAt: string;
  summary: {
    totalClients: number;
    online: number;
    idle: number;
    offline: number;
    countries: number;
    totalVisitors?: number;
    visitorsOnline?: number;
    visitorsIdle?: number;
    visitorsToday?: number;
    gpsPinned?: number;
  };
  clients: LiveClientLocation[];
  visitors?: LiveWebsiteVisitor[];
}

type AudienceTab = 'visitors' | 'clients';
type MapAudienceFilter = 'all' | 'clients' | 'visitors';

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

function formatVisitorTag(visitorId: string): string {
  const clean = visitorId.replace(/^vis_/i, '').toUpperCase();
  return `Visitor #${clean.slice(0, 6)}`;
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

function formatPlace(item: {
  district: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  timezone: string | null;
  locationSource: string | null;
}): string {
  const parts = [item.district, item.city, item.region, item.country]
    .filter((p): p is string => Boolean(p && p.trim()))
    .filter((p, idx, arr) => arr.findIndex((x) => x.toLowerCase() === p.toLowerCase()) === idx);
  if (parts.length > 0) return parts.join(', ');
  if (item.timezone) return item.timezone.replace(/_/g, ' ');
  if (item.locationSource === 'LOCAL_NETWORK') return 'Local Network';
  return 'Location pending';
}

function sourceLabel(src: string | null, accuracyMeters?: number | null): string {
  if (src === 'BROWSER_GPS') return accuracyMeters ? `Exact GPS ±${Math.round(accuracyMeters)}m` : 'Exact GPS';
  if (src === 'EDGE_HEADER') return 'Edge Geo';
  if (src === 'IP_GEO') return 'IP Approx';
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
  if (/Windows/i.test(ua)) os = 'Windows';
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

  const [audienceTab, setAudienceTab] = useState<AudienceTab>('visitors');
  const [mapFilter, setMapFilter] = useState<MapAudienceFilter>('all');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ONLINE' | 'IDLE' | 'OFFLINE'>('ALL');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  // Unified pin id: `client:<userId>` or `visitor:<id>`
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [showRawUa, setShowRawUa] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const abortRef = useRef<AbortController | null>(null);
  const mapSectionRef = useRef<HTMLDivElement | null>(null);
  const directorySectionRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  // Authenticated SSE stream via fetch ReadableStream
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
              // Ignore keepalive frames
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
  const visitors = snapshot?.visitors ?? [];

  // Unified map pins across both Clients & Website Visitors
  const allPins = useMemo<LiveMapPin[]>(() => {
    const clientPins: LiveMapPin[] = clients.map((c) => ({
      id: `client:${c.userId}`,
      kind: 'client',
      name: c.name,
      subtitle: c.email,
      presenceStatus: c.presenceStatus,
      district: c.district,
      city: c.city,
      region: c.region,
      country: c.country,
      countryCode: c.countryCode,
      latitude: c.latitude,
      longitude: c.longitude,
      locationSource: c.locationSource,
      accuracyMeters: c.accuracyMeters,
      currentPath: c.currentPath,
    }));

    const visitorPins: LiveMapPin[] = visitors.map((v) => ({
      id: `visitor:${v.id}`,
      kind: 'visitor',
      name: formatVisitorTag(v.visitorId),
      subtitle: v.referrer ? `via ${v.referrer}` : 'Direct website visit',
      presenceStatus: v.presenceStatus,
      district: v.district,
      city: v.city,
      region: v.region,
      country: v.country,
      countryCode: v.countryCode,
      latitude: v.latitude,
      longitude: v.longitude,
      locationSource: v.locationSource,
      accuracyMeters: v.accuracyMeters,
      currentPath: v.currentPath,
    }));

    return [...visitorPins, ...clientPins];
  }, [clients, visitors]);

  const mapPins = useMemo(() => {
    if (mapFilter === 'clients') return allPins.filter((p) => p.kind === 'client');
    if (mapFilter === 'visitors') return allPins.filter((p) => p.kind === 'visitor');
    return allPins;
  }, [allPins, mapFilter]);

  const countryBreakdown = useMemo(() => {
    const source = audienceTab === 'visitors' ? visitors : clients;
    const map = new Map<string, { country: string; code: string | null; total: number; online: number }>();
    for (const item of source) {
      const label = item.country?.trim() || 'Unknown';
      const existing = map.get(label);
      if (existing) {
        existing.total += 1;
        if (item.presenceStatus === 'ONLINE') existing.online += 1;
        if (!existing.code && item.countryCode) existing.code = item.countryCode;
      } else {
        map.set(label, {
          country: label,
          code: item.countryCode,
          total: 1,
          online: item.presenceStatus === 'ONLINE' ? 1 : 0,
        });
      }
    }
    return [...map.values()].sort((a, b) => b.online - a.online || b.total - a.total);
  }, [audienceTab, clients, visitors]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (statusFilter !== 'ALL' && c.presenceStatus !== statusFilter) return false;
      if (countryFilter !== 'ALL' && (c.country?.trim() || 'Unknown') !== countryFilter) return false;
      if (!q) return true;
      return `${c.name} ${c.email} ${c.district ?? ''} ${c.city ?? ''} ${c.region ?? ''} ${c.country ?? ''} ${c.isp ?? ''} ${c.ipAddress ?? ''} ${c.currentPath ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [clients, statusFilter, countryFilter, search]);

  const filteredVisitors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visitors.filter((v) => {
      if (statusFilter !== 'ALL' && v.presenceStatus !== statusFilter) return false;
      if (countryFilter !== 'ALL' && (v.country?.trim() || 'Unknown') !== countryFilter) return false;
      if (!q) return true;
      return `${v.visitorId} ${v.district ?? ''} ${v.city ?? ''} ${v.region ?? ''} ${v.country ?? ''} ${v.isp ?? ''} ${v.ipAddress ?? ''} ${v.currentPath ?? ''} ${v.landingPath ?? ''} ${v.referrer ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [visitors, statusFilter, countryFilter, search]);

  // Resolve selected Client OR selected Website Visitor for the right-hand inspector
  const selectedEntity = useMemo<
    | { kind: 'client'; client: LiveClientLocation; pinId: string }
    | { kind: 'visitor'; visitor: LiveWebsiteVisitor; pinId: string }
    | null
  >(() => {
    if (selectedPinId?.startsWith('client:')) {
      const uid = selectedPinId.slice('client:'.length);
      const hit = clients.find((c) => c.userId === uid);
      if (hit) return { kind: 'client', client: hit, pinId: selectedPinId };
    }
    if (selectedPinId?.startsWith('visitor:')) {
      const vid = selectedPinId.slice('visitor:'.length);
      const hit = visitors.find((v) => v.id === vid);
      if (hit) return { kind: 'visitor', visitor: hit, pinId: selectedPinId };
    }
    if (audienceTab === 'visitors' && filteredVisitors[0]) {
      return { kind: 'visitor', visitor: filteredVisitors[0], pinId: `visitor:${filteredVisitors[0].id}` };
    }
    if (filteredClients[0]) {
      return { kind: 'client', client: filteredClients[0], pinId: `client:${filteredClients[0].userId}` };
    }
    if (visitors[0]) {
      return { kind: 'visitor', visitor: visitors[0], pinId: `visitor:${visitors[0].id}` };
    }
    if (clients[0]) {
      return { kind: 'client', client: clients[0], pinId: `client:${clients[0].userId}` };
    }
    return null;
  }, [selectedPinId, clients, visitors, audienceTab, filteredVisitors, filteredClients]);

  useEffect(() => {
    setShowRawUa(false);
  }, [selectedEntity?.pinId]);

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

  const handleLocatePin = (pinId: string, scrollToMap = false) => {
    setSelectedPinId(pinId);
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
  const onlineClients = snapshot?.summary.online ?? 0;
  const totalVisitors = snapshot?.summary.totalVisitors ?? visitors.length;
  const visitorsOnline = snapshot?.summary.visitorsOnline ?? visitors.filter((v) => v.presenceStatus === 'ONLINE').length;
  const visitorsToday = snapshot?.summary.visitorsToday ?? 0;
  const gpsPinned = snapshot?.summary.gpsPinned ?? allPins.filter((p) => p.locationSource === 'BROWSER_GPS').length;
  const mappableCount = mapPins.filter((p) => typeof p.latitude === 'number' && typeof p.longitude === 'number').length;

  const activeAudienceList = audienceTab === 'visitors' ? visitors : clients;
  const activeOnline = activeAudienceList.filter((x) => x.presenceStatus === 'ONLINE').length;
  const activeIdle = activeAudienceList.filter((x) => x.presenceStatus === 'IDLE').length;
  const activeOffline = activeAudienceList.filter((x) => x.presenceStatus === 'OFFLINE').length;

  const selCommon = selectedEntity
    ? selectedEntity.kind === 'client'
      ? selectedEntity.client
      : selectedEntity.visitor
    : null;
  const selectedDevice = selCommon ? parseUserAgent(selCommon.userAgent) : null;
  const selectedLocalTime = selCommon ? formatLocalTime(selCommon.timezone, nowMs) : null;
  const selectedHasCoords = Boolean(
    selCommon && typeof selCommon.latitude === 'number' && typeof selCommon.longitude === 'number',
  );

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* ─────────────────── TOP COMMAND HEADER ─────────────────── */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                Live Locations &amp; Website Visitors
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
              Real-time website visitors, logged-in clients, high-precision GPS &amp; Edge geolocation, ISP details, and live page views.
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

        {/* ─────────────────── INTERACTIVE KPI STRIP (5 CARDS) ─────────────────── */}
        {initialLoading && !snapshot ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {/* Website Visitors KPI */}
            <button
              type="button"
              onClick={() => {
                setAudienceTab('visitors');
                setMapFilter('visitors');
                setStatusFilter('ALL');
                directorySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className={`group rounded-xl border p-4 text-left transition-all ${
                audienceTab === 'visitors'
                  ? 'border-violet-500/60 bg-violet-500/[0.07] ring-2 ring-violet-500/20'
                  : 'border-slate-200 bg-white hover:border-violet-400/60 dark:border-[#24344B] dark:bg-[#0D1A2D] dark:hover:border-violet-500/40'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span className="font-medium">Website Visitors</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-400">
                  <Eye className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  {visitorsOnline}
                </span>
                <span className="text-[11px] font-medium text-violet-600 dark:text-violet-400">Live now</span>
              </div>
              <div className="mt-1 text-[10px] text-slate-500 dark:text-[#7E90AC]">
                {visitorsToday} today · {totalVisitors} last 7d
              </div>
            </button>

            {/* Online Clients KPI */}
            <button
              type="button"
              onClick={() => {
                setAudienceTab('clients');
                setMapFilter('clients');
                setStatusFilter((prev) => (prev === 'ONLINE' ? 'ALL' : 'ONLINE'));
              }}
              className={`group rounded-xl border p-4 text-left transition-all ${
                audienceTab === 'clients' && statusFilter === 'ONLINE'
                  ? 'border-emerald-500/60 bg-emerald-500/[0.06] ring-2 ring-emerald-500/20'
                  : 'border-slate-200 bg-white hover:border-emerald-400/60 dark:border-[#24344B] dark:bg-[#0D1A2D] dark:hover:border-emerald-500/40'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span className="font-medium">Clients Online</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <Radio className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  {onlineClients}
                </span>
                <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">Active &lt;45s</span>
              </div>
              <div className="mt-1 text-[10px] text-slate-500 dark:text-[#7E90AC]">
                {totalAccounts} registered accounts
              </div>
            </button>

            {/* GPS Precision KPI */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#24344B] dark:bg-[#0D1A2D]">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span className="font-medium">GPS Precise Pins</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <LocateFixed className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  {gpsPinned}
                </span>
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400">Exact street/area</span>
              </div>
              <div className="mt-1 text-[10px] text-slate-500 dark:text-[#7E90AC]">
                Auto-upgrades when granted
              </div>
            </div>

            {/* Registered Accounts KPI */}
            <button
              type="button"
              onClick={() => {
                setAudienceTab('clients');
                setMapFilter('all');
                setStatusFilter('ALL');
                setCountryFilter('ALL');
              }}
              className={`group rounded-xl border p-4 text-left transition-all ${
                audienceTab === 'clients' && statusFilter === 'ALL'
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
                <span className="text-[11px] text-slate-500 dark:text-[#7E90AC]">
                  {snapshot?.summary.idle ?? 0} idle
                </span>
              </div>
              <div className="mt-1 text-[10px] text-slate-500 dark:text-[#7E90AC]">
                Click to view all clients
              </div>
            </button>

            {/* Global Reach KPI */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#24344B] dark:bg-[#0D1A2D]">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span className="font-medium">Global Reach</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                  <Globe className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  {snapshot?.summary.countries ?? 0}
                </span>
                <span className="text-xs text-slate-500 dark:text-[#A8B3C5]">
                  {(snapshot?.summary.countries ?? 0) === 1 ? 'country' : 'countries'}
                </span>
              </div>
              <div className="mt-1 font-mono text-[10px] text-slate-500 dark:text-[#7E90AC]">
                {mappableCount} active pins on map
              </div>
            </div>
          </div>
        )}

        {/* ─────────────────── INTERACTIVE MAP + INSPECTOR SPLIT ─────────────────── */}
        <div ref={mapSectionRef} className="grid gap-5 lg:grid-cols-12">
          {/* Interactive Leaflet Map */}
          <Card className="overflow-hidden lg:col-span-8">
            <CardHeader className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 py-3 dark:border-[#24344B]">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#3978F6]/10 text-[#3978F6] dark:text-[#55A6FF]">
                  <Compass className="h-4 w-4" />
                </span>
                <div>
                  <CardTitle className="text-sm">Interactive Global Presence Map</CardTitle>
                  <p className="text-[11px] text-slate-500 dark:text-[#7E90AC]">
                    Live clients (circles) &amp; website visitors (diamonds). GPS pins show an exact precision ring.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] dark:border-[#24344B] dark:bg-[#08111F]">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'visitors', label: `Visitors (${visitors.length})` },
                      { id: 'clients', label: `Clients (${clients.length})` },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMapFilter(opt.id)}
                      className={`rounded-md px-2 py-1 font-medium transition-colors ${
                        mapFilter === opt.id
                          ? 'bg-[#3978F6] text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <Badge tone="blue">{mappableCount} Pins</Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <LiveLocationsMap
                pins={mapPins}
                selectedId={selectedEntity?.pinId ?? null}
                focusTrigger={focusTrigger}
                onSelect={(pinId) => setSelectedPinId(pinId)}
              />
            </CardContent>
          </Card>

          {/* Unified Client & Website Visitor Telemetry Inspector */}
          <Card className="flex flex-col overflow-hidden lg:col-span-4 lg:h-[603px]">
            <CardHeader className="border-b border-slate-200 py-3 dark:border-[#24344B]">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Navigation className="h-4 w-4 text-[#3978F6]" />
                  {selectedEntity?.kind === 'visitor' ? 'Website Visitor Inspector' : 'Client Inspector'}
                </CardTitle>
                {selCommon && (
                  <Badge
                    tone={
                      selCommon.presenceStatus === 'ONLINE'
                        ? 'green'
                        : selCommon.presenceStatus === 'IDLE'
                          ? 'amber'
                          : 'neutral'
                    }
                  >
                    {selCommon.presenceStatus}
                  </Badge>
                )}
              </div>
            </CardHeader>

            <CardContent className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
              {!selectedEntity || !selCommon ? (
                <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center text-slate-500 dark:text-[#A8B3C5]">
                  <MapPin className="mb-2 h-8 w-8 opacity-30" />
                  <p className="font-medium text-slate-700 dark:text-slate-300">No session selected</p>
                  <p className="mt-1 text-[11px]">Click any pin on the map or any row below to inspect live telemetry.</p>
                </div>
              ) : (
                <>
                  {/* Identity Banner */}
                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
                    <div
                      className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-semibold text-sm text-white shadow-sm ${
                        selectedEntity.kind === 'visitor'
                          ? 'bg-gradient-to-br from-violet-500 to-indigo-600'
                          : 'bg-gradient-to-br from-[#3978F6] to-[#1D4ED8]'
                      }`}
                    >
                      {selectedEntity.kind === 'visitor' ? (
                        <Eye className="h-5 w-5" />
                      ) : (
                        getInitials(selectedEntity.client.name, selectedEntity.client.email)
                      )}
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white dark:border-[#08111F] ${
                          selCommon.presenceStatus === 'ONLINE'
                            ? 'bg-emerald-500'
                            : selCommon.presenceStatus === 'IDLE'
                              ? 'bg-amber-500'
                              : 'bg-slate-400'
                        }`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {selectedEntity.kind === 'visitor'
                          ? formatVisitorTag(selectedEntity.visitor.visitorId)
                          : selectedEntity.client.name}
                      </div>
                      <div className="truncate font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                        {selectedEntity.kind === 'visitor'
                          ? selectedEntity.visitor.referrer
                            ? `From ${selectedEntity.visitor.referrer}`
                            : 'Direct website visitor'
                          : selectedEntity.client.email}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {selectedEntity.kind === 'visitor' ? (
                          <>
                            <span className="inline-flex items-center gap-1 rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-medium text-violet-600 dark:text-violet-300">
                              Website Visitor
                            </span>
                            <span className="inline-flex items-center gap-1 rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-[#16263E] dark:text-[#A8B3C5]">
                              {selectedEntity.visitor.pageViews} page view{selectedEntity.visitor.pageViews === 1 ? '' : 's'}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="inline-flex items-center gap-1 rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-[#16263E] dark:text-[#A8B3C5]">
                              <Shield className="h-2.5 w-2.5" /> {selectedEntity.client.role.replace(/_/g, ' ')}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded bg-[#3978F6]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#3978F6] dark:text-[#55A6FF]">
                              {selectedEntity.client.activeSessionsCount} session
                              {selectedEntity.client.activeSessionsCount === 1 ? '' : 's'}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="space-y-2">
                    {selectedEntity.kind === 'client' && canLoginAsClient(selectedEntity.client) && (
                      <Button
                        size="sm"
                        variant="primary"
                        loading={impersonatingUserId === selectedEntity.client.userId}
                        onClick={() => void handleLoginAsClient(selectedEntity.client)}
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
                        onClick={() => handleLocatePin(selectedEntity.pinId, false)}
                        className="w-full"
                      >
                        <Crosshair className="h-3.5 w-3.5" /> Focus on Map
                      </Button>
                      {selectedHasCoords ? (
                        <a
                          href={`https://www.google.com/maps?q=${selCommon.latitude},${selCommon.longitude}`}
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
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#7E90AC]">
                        Geographic Precision
                      </span>
                      <Badge tone={selCommon.locationSource === 'BROWSER_GPS' ? 'green' : 'blue'}>
                        {sourceLabel(selCommon.locationSource, selCommon.accuracyMeters)}
                      </Badge>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 text-lg leading-none" aria-hidden="true">
                        {countryCodeToFlag(selCommon.countryCode) || '🌍'}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-slate-900 dark:text-white">{formatPlace(selCommon)}</div>
                        {selCommon.postalCode && (
                          <div className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-[#7E90AC]">
                            Postal: {selCommon.postalCode}
                          </div>
                        )}
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                          {selCommon.timezone ? selCommon.timezone.replace(/_/g, ' ') : 'Timezone unknown'}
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
                              `${selCommon.latitude!.toFixed(6)}, ${selCommon.longitude!.toFixed(6)}`,
                              'coords',
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 font-mono text-[11px] text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#16263E]"
                        >
                          {selCommon.latitude!.toFixed(5)}, {selCommon.longitude!.toFixed(5)}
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

                    {selCommon.locationSource !== 'BROWSER_GPS' && (
                      <div className="rounded-md bg-slate-100/80 px-2.5 py-1.5 text-[10px] text-slate-500 dark:bg-[#0F1E34] dark:text-[#8CA0BD]">
                        Showing ISP/Edge city estimate. Automatically upgrades to exact street-level GPS (±15m) when the user grants browser location.
                      </div>
                    )}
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
                      {selCommon.ipAddress ? (
                        <button
                          type="button"
                          onClick={() => void handleCopy('IP Address', selCommon.ipAddress!, 'ip')}
                          className="inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-900 hover:bg-slate-100 dark:text-white dark:hover:bg-[#16263E]"
                        >
                          {selCommon.ipAddress}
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

                    {selCommon.isp && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-[#7E90AC]">ISP / Carrier</span>
                        <span className="max-w-[180px] truncate text-right font-medium text-slate-800 dark:text-slate-200">
                          {selCommon.isp}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-[#7E90AC]">
                        <Server className="h-3.5 w-3.5" /> Live Page
                      </span>
                      <span className="max-w-[180px] truncate rounded bg-[#3978F6]/10 px-2 py-0.5 font-mono text-[11px] text-[#3978F6] dark:text-[#55A6FF]">
                        {selCommon.currentPath ?? '/'}
                      </span>
                    </div>

                    {selectedEntity.kind === 'visitor' && (
                      <>
                        {selectedEntity.visitor.landingPath && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500 dark:text-[#7E90AC]">Entry Page</span>
                            <span className="max-w-[180px] truncate font-mono text-[11px] text-slate-700 dark:text-slate-300">
                              {selectedEntity.visitor.landingPath}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-[#7E90AC]">
                            <Link2 className="h-3.5 w-3.5" /> Referrer
                          </span>
                          <span className="max-w-[180px] truncate text-slate-700 dark:text-slate-300">
                            {selectedEntity.visitor.referrer || 'Direct'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500 dark:text-[#7E90AC]">First Seen</span>
                          <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                            {formatRelative(selectedEntity.visitor.firstSeenAt, nowMs)}
                          </span>
                        </div>
                      </>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-[#7E90AC]">
                        <Clock className="h-3.5 w-3.5" /> Last Ping
                      </span>
                      <span className="font-mono text-[11px] font-medium text-slate-900 dark:text-white">
                        {formatRelative(
                          selectedEntity.kind === 'client'
                            ? selectedEntity.client.lastHeartbeatAt ?? selectedEntity.client.lastSeenAt
                            : selectedEntity.visitor.lastHeartbeatAt,
                          nowMs,
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Clean Parsed Device & Browser Info */}
                  {selectedDevice && (
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-[#24344B] dark:bg-[#08111F]">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#7E90AC]">
                          Device &amp; Browser
                        </span>
                        {selCommon.userAgent && (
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
                            {selectedDevice.device}
                            {selectedEntity.kind === 'visitor' && selectedEntity.visitor.screenSize
                              ? ` · ${selectedEntity.visitor.screenSize}`
                              : ''}
                            {selectedEntity.kind === 'visitor' && selectedEntity.visitor.language
                              ? ` · ${selectedEntity.visitor.language}`
                              : ''}
                          </div>
                        </div>
                      </div>
                      {showRawUa && selCommon.userAgent && (
                        <div className="rounded-md bg-slate-100 p-2 font-mono text-[10px] break-all text-slate-600 dark:bg-[#0D1A2D] dark:text-[#7E90AC]">
                          {selCommon.userAgent}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* ─────────────────── AUDIENCE SWITCHER: WEBSITE VISITORS vs REGISTERED CLIENTS ─────────────────── */}
        <div ref={directorySectionRef} className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-xs dark:border-[#24344B] dark:bg-[#0D1A2D]">
            <button
              type="button"
              onClick={() => {
                setAudienceTab('visitors');
                setCountryFilter('ALL');
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
                audienceTab === 'visitors'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Website Visitors</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                  audienceTab === 'visitors'
                    ? 'bg-white/20 text-white'
                    : 'bg-violet-500/15 text-violet-600 dark:text-violet-400'
                }`}
              >
                {visitorsOnline > 0 ? `${visitorsOnline} live · ` : ''}
                {totalVisitors}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAudienceTab('clients');
                setCountryFilter('ALL');
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
                audienceTab === 'clients'
                  ? 'bg-[#3978F6] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Registered Clients</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                  audienceTab === 'clients'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#3978F6]/15 text-[#3978F6] dark:text-[#55A6FF]'
                }`}
              >
                {onlineClients > 0 ? `${onlineClients} online · ` : ''}
                {totalAccounts}
              </span>
            </button>
          </div>

          {/* Regional Pills for Active Tab */}
          {countryBreakdown.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCountryFilter('ALL')}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  countryFilter === 'ALL'
                    ? 'border-[#3978F6] bg-[#3978F6] text-white'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-[#24344B] dark:bg-[#0D1A2D] dark:text-[#A8B3C5]'
                }`}
              >
                All Regions
              </button>
              {countryBreakdown.slice(0, 6).map((item) => {
                const active = countryFilter === item.country;
                return (
                  <button
                    key={item.country}
                    type="button"
                    onClick={() => setCountryFilter(active ? 'ALL' : item.country)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-[#3978F6] bg-[#3978F6]/15 text-[#3978F6] dark:text-[#7CB8FF]'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-[#3978F6]/50 dark:border-[#24344B] dark:bg-[#0D1A2D] dark:text-slate-200'
                    }`}
                  >
                    <span>{countryCodeToFlag(item.code) || '🌐'}</span>
                    <span>{item.country}</span>
                    <span className="font-mono opacity-75">{item.total}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ─────────────────── LIVE DIRECTORY CARD (VISITORS OR CLIENTS) ─────────────────── */}
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-col gap-3 border-b border-slate-200 lg:flex-row lg:items-center lg:justify-between dark:border-[#24344B]">
            <div>
              <CardTitle className="text-sm">
                {audienceTab === 'visitors' ? 'Live Website Visitors (Public Site)' : 'Real-Time Registered Clients'}
              </CardTitle>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#7E90AC]">
                {audienceTab === 'visitors' ? (
                  <>
                    Showing <strong className="text-slate-900 dark:text-white">{filteredVisitors.length}</strong> of{' '}
                    {visitors.length} website visitor{visitors.length === 1 ? '' : 's'} (real browsers, bots filtered automatically)
                  </>
                ) : (
                  <>
                    Showing <strong className="text-slate-900 dark:text-white">{filteredClients.length}</strong> of{' '}
                    {clients.length} client{clients.length === 1 ? '' : 's'}
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    audienceTab === 'visitors'
                      ? 'Search city, street, ISP, page, referrer…'
                      : 'Search client, city, IP, route…'
                  }
                  className="h-8 w-full pl-8 text-xs sm:w-56"
                />
              </div>

              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-[#24344B] dark:bg-[#08111F]">
                {(
                  [
                    { id: 'ALL', label: 'All', count: activeAudienceList.length },
                    { id: 'ONLINE', label: 'Online', count: activeOnline },
                    { id: 'IDLE', label: 'Idle', count: activeIdle },
                    { id: 'OFFLINE', label: audienceTab === 'visitors' ? 'Recent' : 'Offline', count: activeOffline },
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

          {/* ─────────── WEBSITE VISITORS VIEW ─────────── */}
          {audienceTab === 'visitors' ? (
            viewMode === 'table' ? (
              <CardContent className="overflow-x-auto p-0">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#7E90AC]">
                    <tr>
                      <th className="px-4 py-3">Visitor</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Exact Location</th>
                      <th className="px-4 py-3">Viewing Page</th>
                      <th className="px-4 py-3">Source &amp; Views</th>
                      <th className="px-4 py-3">Device &amp; ISP</th>
                      <th className="px-4 py-3 text-right">Last Active</th>
                      <th className="px-4 py-3 text-right">Map</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1B2C44]">
                    {filteredVisitors.map((v) => {
                      const pinId = `visitor:${v.id}`;
                      const isSelected = selectedEntity?.pinId === pinId;
                      const dev = parseUserAgent(v.userAgent);
                      const hasCoords = typeof v.latitude === 'number' && typeof v.longitude === 'number';
                      return (
                        <tr
                          key={v.id}
                          onClick={() => setSelectedPinId(pinId)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-violet-500/[0.08] dark:bg-violet-500/15'
                              : 'hover:bg-slate-50 dark:hover:bg-[#101D30]/70'
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-violet-600 dark:text-violet-300">
                                <Eye className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-slate-900 dark:text-white">
                                  {formatVisitorTag(v.visitorId)}
                                </div>
                                <div className="truncate font-mono text-[10px] text-slate-500 dark:text-[#A8B3C5]">
                                  {v.ipAddress ?? '—'}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                v.presenceStatus === 'ONLINE'
                                  ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300'
                                  : v.presenceStatus === 'IDLE'
                                    ? 'bg-amber-500/12 text-amber-700 dark:text-amber-400'
                                    : 'bg-slate-100 text-slate-600 dark:bg-[#16263E] dark:text-[#A8B3C5]'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  v.presenceStatus === 'ONLINE'
                                    ? 'animate-pulse bg-violet-500'
                                    : v.presenceStatus === 'IDLE'
                                      ? 'bg-amber-500'
                                      : 'bg-slate-400'
                                }`}
                              />
                              {v.presenceStatus === 'ONLINE'
                                ? 'Live'
                                : v.presenceStatus === 'IDLE'
                                  ? 'Idle'
                                  : 'Recent'}
                            </span>
                          </td>

                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
                              <span>{countryCodeToFlag(v.countryCode) || '🌍'}</span>
                              <span>{formatPlace(v)}</span>
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <Badge tone={v.locationSource === 'BROWSER_GPS' ? 'green' : 'blue'}>
                                {sourceLabel(v.locationSource, v.accuracyMeters)}
                              </Badge>
                              {v.postalCode && (
                                <span className="font-mono text-[10px] text-slate-500 dark:text-[#7E90AC]">
                                  {v.postalCode}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-3">
                            <span className="inline-block max-w-[160px] truncate rounded bg-violet-500/10 px-2 py-0.5 font-mono text-[11px] text-violet-600 dark:text-violet-300">
                              {v.currentPath || '/'}
                            </span>
                            {v.landingPath && v.landingPath !== v.currentPath && (
                              <div className="mt-0.5 text-[10px] text-slate-500 dark:text-[#7E90AC]">
                                Entry: {v.landingPath}
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-3">
                            <div className="max-w-[150px] truncate text-slate-800 dark:text-slate-200">
                              {v.referrer || 'Direct'}
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-500 dark:text-[#7E90AC]">
                              {v.pageViews} page view{v.pageViews === 1 ? '' : 's'}
                            </div>
                          </td>

                          <td className="px-4 py-3">
                            <div className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                              <DeviceIcon device={dev.device} className="h-3.5 w-3.5 text-slate-400" />
                              <span>
                                {dev.browser} · {dev.os}
                              </span>
                            </div>
                            <div className="max-w-[170px] truncate text-[10px] text-slate-500 dark:text-[#7E90AC]">
                              {v.isp || v.screenSize || '—'}
                            </div>
                          </td>

                          <td className="px-4 py-3 text-right font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                            {formatRelative(v.lastHeartbeatAt, nowMs)}
                          </td>

                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              disabled={!hasCoords}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleLocatePin(pinId, true);
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-violet-500 hover:text-violet-600 disabled:opacity-40 dark:border-[#24344B] dark:bg-[#0D1A2D] dark:text-slate-200 dark:hover:border-violet-400 dark:hover:text-violet-300"
                            >
                              <Crosshair className="h-3 w-3" /> Pin
                            </button>
                          </td>
                        </tr>
                      );
                    })}

                    {filteredVisitors.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-4 py-12 text-center text-slate-500 dark:text-[#A8B3C5]">
                          {visitors.length === 0
                            ? 'No public website visitors recorded yet. As soon as anyone visits databaseorbit.com (logged out), they appear here live in real time.'
                            : 'No website visitors match the current filters.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </CardContent>
            ) : (
              <CardContent className="p-4">
                {filteredVisitors.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-[#A8B3C5]">
                    No website visitors match the current filters.
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {filteredVisitors.map((v) => {
                      const pinId = `visitor:${v.id}`;
                      const isSelected = selectedEntity?.pinId === pinId;
                      const dev = parseUserAgent(v.userAgent);
                      const hasCoords = typeof v.latitude === 'number' && typeof v.longitude === 'number';
                      return (
                        <div
                          key={v.id}
                          onClick={() => setSelectedPinId(pinId)}
                          className={`cursor-pointer rounded-xl border p-4 text-xs transition-all ${
                            isSelected
                              ? 'border-violet-500 bg-violet-500/[0.06] ring-2 ring-violet-500/20'
                              : 'border-slate-200 bg-white hover:border-violet-400/60 dark:border-[#24344B] dark:bg-[#08111F]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-white">
                                <Eye className="h-4 w-4" />
                              </div>
                              <div>
                                <div className="font-semibold text-slate-900 dark:text-white">
                                  {formatVisitorTag(v.visitorId)}
                                </div>
                                <div className="font-mono text-[10px] text-slate-500 dark:text-[#A8B3C5]">
                                  {v.currentPath || '/'} · {v.pageViews} view{v.pageViews === 1 ? '' : 's'}
                                </div>
                              </div>
                            </div>
                            <Badge tone={v.presenceStatus === 'ONLINE' ? 'green' : v.presenceStatus === 'IDLE' ? 'amber' : 'neutral'}>
                              {v.presenceStatus === 'ONLINE' ? 'LIVE' : v.presenceStatus}
                            </Badge>
                          </div>
                          <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 dark:border-[#1B2C44]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
                                <span>{countryCodeToFlag(v.countryCode) || '🌍'}</span>
                                <span className="truncate">{formatPlace(v)}</span>
                              </span>
                              <Badge tone={v.locationSource === 'BROWSER_GPS' ? 'green' : 'blue'}>
                                {sourceLabel(v.locationSource, v.accuracyMeters)}
                              </Badge>
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                              <span className="inline-flex items-center gap-1">
                                <Monitor className="h-3 w-3" /> {dev.browser} · {dev.os}
                              </span>
                              <span className="font-mono">{formatRelative(v.lastHeartbeatAt, nowMs)}</span>
                            </div>
                            <div className="flex items-center justify-between pt-1">
                              <span className="truncate font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                                {v.isp || v.ipAddress || '—'}
                              </span>
                              <button
                                type="button"
                                disabled={!hasCoords}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleLocatePin(pinId, true);
                                }}
                                className="inline-flex items-center gap-1 rounded-md bg-violet-500/15 px-2.5 py-1 text-[11px] font-medium text-violet-600 hover:bg-violet-500/25 disabled:opacity-40 dark:text-violet-300"
                              >
                                <Crosshair className="h-3 w-3" /> Locate
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            )
          ) : viewMode === 'table' ? (
            /* ─────────── REGISTERED CLIENTS TABLE VIEW ─────────── */
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#7E90AC]">
                  <tr>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Presence</th>
                    <th className="px-4 py-3">Exact Location</th>
                    <th className="px-4 py-3">Device</th>
                    <th className="px-4 py-3">Live Page</th>
                    <th className="px-4 py-3">IP &amp; Precision</th>
                    <th className="px-4 py-3 text-right">Last Ping</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1B2C44]">
                  {filteredClients.map((c) => {
                    const pinId = `client:${c.userId}`;
                    const isSelected = selectedEntity?.pinId === pinId;
                    const dev = parseUserAgent(c.userAgent);
                    const hasCoords = typeof c.latitude === 'number' && typeof c.longitude === 'number';
                    return (
                      <tr
                        key={c.userId}
                        onClick={() => setSelectedPinId(pinId)}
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
                          {c.isp && (
                            <div className="mt-0.5 max-w-[180px] truncate text-[10px] text-slate-500 dark:text-[#7E90AC]">
                              {c.isp}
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
                              {sourceLabel(c.locationSource, c.accuracyMeters)}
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
                                handleLocatePin(pinId, true);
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

                  {filteredClients.length === 0 && (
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
            /* ─────────── REGISTERED CLIENTS CARDS VIEW ─────────── */
            <CardContent className="p-4">
              {filteredClients.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-[#A8B3C5]">
                  No clients match the current filters.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredClients.map((c) => {
                    const pinId = `client:${c.userId}`;
                    const isSelected = selectedEntity?.pinId === pinId;
                    const dev = parseUserAgent(c.userAgent);
                    const hasCoords = typeof c.latitude === 'number' && typeof c.longitude === 'number';
                    return (
                      <div
                        key={c.userId}
                        onClick={() => setSelectedPinId(pinId)}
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
                              {sourceLabel(c.locationSource, c.accuracyMeters)}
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
                              {c.isp || c.ipAddress || '—'}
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
                                  handleLocatePin(pinId, true);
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
