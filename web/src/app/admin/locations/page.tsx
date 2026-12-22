'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  ExternalLink,
  Globe,
  MapPin,
  Monitor,
  Navigation,
  Radio,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@cloudbase/ui';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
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

function projectToMap(lat: number, lon: number): { x: number; y: number } {
  const x = ((lon + 180) / 360) * 1000;
  const y = ((90 - lat) / 180) * 500;
  return { x: Math.max(12, Math.min(988, x)), y: Math.max(12, Math.min(488, y)) };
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

function formatPlace(c: LiveClientLocation): string {
  const parts = [c.city, c.region, c.country].filter(Boolean);
  if (parts.length > 0) return parts.join(', ');
  if (c.timezone) return c.timezone.replace(/_/g, ' ');
  if (c.locationSource === 'LOCAL_NETWORK') return 'Local Network';
  return 'Location pending';
}

function sourceLabel(src: string | null): string {
  if (src === 'BROWSER_GPS') return 'GPS';
  if (src === 'EDGE_HEADER') return 'Edge';
  if (src === 'IP_GEO') return 'IP Geo';
  if (src === 'LOCAL_NETWORK') return 'Local';
  return 'Unknown';
}

export default function AdminLiveLocationsPage() {
  const { isAdmin } = useAdminAccess();
  const [snapshot, setSnapshot] = useState<LiveLocationsSnapshot | null>(null);
  const [streamState, setStreamState] = useState<'connecting' | 'live' | 'polling'>('connecting');
  const streamStateRef = useRef<'connecting' | 'live' | 'polling'>('connecting');
  streamStateRef.current = streamState;
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'ONLINE' | 'IDLE' | 'OFFLINE'>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const abortRef = useRef<AbortController | null>(null);

  const loadOnce = useCallback(async () => {
    try {
      const data = await apiRequest<LiveLocationsSnapshot>('/admin/locations', { organizationId: null });
      setSnapshot(data);
    } catch {
      // Handled via stream state
    }
  }, []);

  // Tick local clock every second so "Xs ago" stays real-time
  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  // Authenticated SSE stream using fetch() ReadableStream (keeps Bearer token out of URLs)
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
              if (active) setSnapshot(parsed);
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

    // Safety fallback poll only when stream is not live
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
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (filter !== 'ALL' && c.presenceStatus !== filter) return false;
      if (!q) return true;
      return `${c.name} ${c.email} ${c.city ?? ''} ${c.region ?? ''} ${c.country ?? ''} ${c.ipAddress ?? ''} ${c.currentPath ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [clients, filter, search]);

  const mappableClients = useMemo(
    () => clients.filter((c) => typeof c.latitude === 'number' && typeof c.longitude === 'number'),
    [clients],
  );

  const selected = useMemo(
    () => clients.find((c) => c.userId === selectedId) ?? clients[0] ?? null,
    [clients, selectedId],
  );

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Live Client Locations</h1>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  streamState === 'live'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    streamState === 'live' ? 'animate-pulse bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                {streamState === 'live' ? 'REAL-TIME SSE CONNECTED' : 'POLLING SYNC'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
              Live geographic presence, active routes, IP telemetry, and GPS/IP coordinates streamed from active client
              sessions.
            </p>
          </div>

          <Button variant="outline" size="sm" onClick={loadOnce}>
            <RefreshCw className="h-3.5 w-3.5" /> Sync Now
          </Button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span>Online Now</span>
                <Radio className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
                {snapshot?.summary.online ?? 0}
              </div>
              <div className="text-[11px] text-slate-500">Heartbeat within last 45s</div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span>Idle Clients</span>
                <Clock className="h-4 w-4 text-amber-500" />
              </div>
              <div className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
                {snapshot?.summary.idle ?? 0}
              </div>
              <div className="text-[11px] text-slate-500">Active within last 5 minutes</div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span>Total Accounts</span>
                <Users className="h-4 w-4 text-[#3978F6]" />
              </div>
              <div className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
                {snapshot?.summary.totalClients ?? 0}
              </div>
              <div className="text-[11px] text-slate-500">{snapshot?.summary.offline ?? 0} currently offline</div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span>Active Countries</span>
                <Globe className="h-4 w-4 text-[#55A6FF]" />
              </div>
              <div className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
                {snapshot?.summary.countries ?? 0}
              </div>
              <div className="text-[11px] text-slate-500">{mappableClients.length} mapped with coordinates</div>
            </CardContent>
          </Card>
        </div>

        {/* Interactive Live Map + Selected Client Inspector */}
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-8 overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Globe className="h-4 w-4 text-[#3978F6]" /> Real-Time Global Session Map
              </CardTitle>
              <span className="font-mono text-[10px] text-slate-500 dark:text-[#A8B3C5]">
                {snapshot?.generatedAt ? `Updated ${formatRelative(snapshot.generatedAt, nowMs)}` : 'Connecting…'}
              </span>
            </CardHeader>
            <CardContent className="p-0">
              <div className="relative bg-[#08111F] p-3">
                <svg
                  viewBox="0 0 1000 500"
                  className="h-auto w-full rounded-lg border border-[#24344B] bg-[#0B1526]"
                  role="group"
                  aria-label="Real-time client geolocation radar map"
                >
                  {/* Lat/Lon Graticule Grid */}
                  {[100, 200, 250, 300, 400].map((y) => (
                    <line key={`h-${y}`} x1="0" y1={y} x2="1000" y2={y} stroke="#172740" strokeWidth="1" />
                  ))}
                  {[125, 250, 375, 500, 625, 750, 875].map((x) => (
                    <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="500" stroke="#172740" strokeWidth="1" />
                  ))}

                  {/* Clean Stylized Continental Landmasses (Equirectangular Projection) */}
                  <g fill="#162844" stroke="#274066" strokeWidth="1.2">
                    {/* North America */}
                    <path d="M90,78 L155,62 L235,68 L288,105 L278,155 L240,185 L222,225 L196,232 L172,202 L135,172 L96,138 Z" />
                    {/* South America */}
                    <path d="M245,250 L292,248 L335,286 L345,332 L310,398 L284,438 L266,422 L260,362 L242,302 Z" />
                    {/* Europe */}
                    <path d="M465,86 L525,74 L575,86 L588,124 L548,148 L512,152 L476,144 L458,118 Z" />
                    {/* Africa */}
                    <path d="M458,175 L524,166 L576,192 L608,244 L585,318 L552,374 L518,382 L494,322 L462,265 L446,214 Z" />
                    {/* Asia */}
                    <path d="M585,78 L715,66 L838,84 L886,125 L862,175 L818,215 L778,255 L740,248 L705,212 L658,218 L612,188 L585,148 Z" />
                    {/* Oceania / Australia */}
                    <path d="M792,315 L858,308 L896,342 L886,386 L832,394 L790,368 Z" />
                  </g>

                  {/* Live Client Location Pins */}
                  {mappableClients.map((c) => {
                    const { x, y } = projectToMap(c.latitude as number, c.longitude as number);
                    const isSelected = selected?.userId === c.userId;
                    const color =
                      c.presenceStatus === 'ONLINE'
                        ? '#10B981'
                        : c.presenceStatus === 'IDLE'
                          ? '#F59E0B'
                          : '#64748B';

                    return (
                      <g
                        key={c.userId}
                        className="cursor-pointer"
                        onClick={() => setSelectedId(c.userId)}
                      >
                        {c.presenceStatus === 'ONLINE' && (
                          <circle cx={x} cy={y} r="14" fill={color} opacity="0.22">
                            <animate attributeName="r" values="8;20;8" dur="2.2s" repeatCount="indefinite" />
                            <animate attributeName="opacity" values="0.35;0.05;0.35" dur="2.2s" repeatCount="indefinite" />
                          </circle>
                        )}
                        {isSelected && (
                          <circle cx={x} cy={y} r="11" fill="none" stroke="#55A6FF" strokeWidth="2" />
                        )}
                        <circle cx={x} cy={y} r="5.5" fill={color} stroke="#08111F" strokeWidth="2" />
                        <text
                          x={x + 10}
                          y={y + 4}
                          fill="#FFFFFF"
                          fontSize="11"
                          fontFamily="ui-monospace, SFMono-Regular, monospace"
                        >
                          {c.city || c.countryCode || c.name.split(' ')[0]}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {mappableClients.length === 0 && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="rounded-lg border border-[#24344B] bg-[#08111F]/90 px-4 py-2.5 text-center text-xs text-[#A8B3C5]">
                      Waiting for active client location heartbeats…
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Selected Client Live Inspector */}
          <Card className="lg:col-span-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Navigation className="h-4 w-4 text-[#3978F6]" /> Client Telemetry Inspector
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              {!selected ? (
                <p className="text-slate-500 dark:text-[#A8B3C5]">Select a client to inspect real-time telemetry.</p>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">{selected.name}</div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">{selected.email}</div>
                    </div>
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
                  </div>

                  <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Location</span>
                      <span className="text-right font-medium text-slate-900 dark:text-white">
                        {formatPlace(selected)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Coordinates</span>
                      <span className="font-mono text-slate-900 dark:text-white">
                        {selected.latitude !== null && selected.longitude !== null
                          ? `${selected.latitude.toFixed(4)}, ${selected.longitude.toFixed(4)}`
                          : 'Unavailable'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Source</span>
                      <span className="font-mono text-[#3978F6] dark:text-[#55A6FF]">
                        {sourceLabel(selected.locationSource)}
                        {selected.accuracyMeters ? ` (±${selected.accuracyMeters}m)` : ''}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">IP Address</span>
                      <span className="font-mono text-slate-900 dark:text-white">{selected.ipAddress ?? '—'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Timezone</span>
                      <span className="font-mono text-slate-900 dark:text-white">{selected.timezone ?? '—'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Live Page</span>
                      <span className="font-mono text-slate-900 dark:text-white">{selected.currentPath ?? '—'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Last Heartbeat</span>
                      <span className="text-slate-900 dark:text-white">
                        {formatRelative(selected.lastHeartbeatAt ?? selected.lastSeenAt, nowMs)}
                      </span>
                    </div>
                  </div>

                  {selected.userAgent && (
                    <div className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                      <Monitor className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span className="break-all">{selected.userAgent}</span>
                    </div>
                  )}

                  {selected.latitude !== null && selected.longitude !== null && (
                    <a
                      href={`https://www.google.com/maps?q=${selected.latitude},${selected.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 hover:border-[#3978F6] hover:text-[#3978F6] dark:border-[#24344B] dark:bg-[#101D30] dark:text-white"
                    >
                      <MapPin className="h-3.5 w-3.5" /> Open Exact Pin in Maps <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Filter Bar + Live Client Table */}
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-sm">All Clients — Real-Time Location Feed</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by client, city, country, IP…"
                  className="h-8 pl-8 text-xs w-56"
                />
              </div>
              {(['ALL', 'ONLINE', 'IDLE', 'OFFLINE'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilter(st)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    filter === st
                      ? 'bg-[#3978F6] text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-[#101D30] dark:text-[#A8B3C5] dark:hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-y border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 dark:border-[#24344B] dark:bg-[#0B1526] dark:text-[#A8B3C5]">
                <tr>
                  <th className="px-4 py-2.5">Client</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Real-Time Location</th>
                  <th className="px-4 py-2.5">Coordinates / Source</th>
                  <th className="px-4 py-2.5">Active Page</th>
                  <th className="px-4 py-2.5">IP Address</th>
                  <th className="px-4 py-2.5 text-right">Last Ping</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#24344B]">
                {filtered.map((c) => (
                  <tr
                    key={c.userId}
                    onClick={() => setSelectedId(c.userId)}
                    className={`cursor-pointer transition-colors ${
                      selected?.userId === c.userId
                        ? 'bg-[#3978F6]/10'
                        : 'hover:bg-slate-50 dark:hover:bg-[#101D30]/60'
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 dark:text-white">{c.name}</div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">{c.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            c.presenceStatus === 'ONLINE'
                              ? 'animate-pulse bg-emerald-500'
                              : c.presenceStatus === 'IDLE'
                                ? 'bg-amber-500'
                                : 'bg-slate-400'
                          }`}
                        />
                        {c.presenceStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
                        <MapPin className="h-3.5 w-3.5 text-[#3978F6]" />
                        {formatPlace(c)}
                      </div>
                      {c.timezone && (
                        <div className="text-[10px] text-slate-500 dark:text-[#A8B3C5]">{c.timezone}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      {c.latitude !== null && c.longitude !== null
                        ? `${c.latitude.toFixed(3)}, ${c.longitude.toFixed(3)}`
                        : '—'}
                      <div>
                        <Badge tone={c.locationSource === 'BROWSER_GPS' ? 'green' : 'blue'}>
                          {sourceLabel(c.locationSource)}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#3978F6] dark:text-[#55A6FF]">
                      {c.currentPath ?? '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                      {c.ipAddress ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                      {formatRelative(c.lastHeartbeatAt ?? c.lastSeenAt, nowMs)}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      No clients match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
