'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  Cpu,
  CreditCard,
  Globe,
  HardDrive,
  LayoutGrid,
  List,
  Monitor,
  Plus,
  RefreshCw,
  Server,
  Terminal,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  DataTable,
  EmptyState,
  ErrorState,
  Modal,
  Skeleton,
  useToast,
  type Column,
} from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { DashboardShell } from '../../../components/dashboard-shell';
import { useAuth } from '../../../components/providers';
import { apiRequest } from '../../../lib/api-client';
import {
  VPS_STATUS_LABEL,
  VPS_STATUS_TONE,
  formatBandwidth,
  formatStorage,
  isVpsTransitioning,
  planSpecLine,
  type VpsInstanceDto,
  type VpsStatus,
} from '../../../lib/vps-types';

function VpsStatusPill({ status }: { status: VpsStatus }) {
  const tone = VPS_STATUS_TONE[status];
  const transitioning = isVpsTransitioning(status);
  const dotColor =
    tone === 'green'
      ? 'bg-emerald-500'
      : tone === 'blue'
        ? 'bg-[#3978F6]'
        : tone === 'amber'
          ? 'bg-amber-500'
          : tone === 'red'
            ? 'bg-red-500'
            : 'bg-slate-400';

  return (
    <Badge tone={tone}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor} ${transitioning ? 'animate-pulse' : ''}`} />
      {VPS_STATUS_LABEL[status]}
    </Badge>
  );
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

export default function VpsListPage() {
  const router = useRouter();
  const { activeOrg } = useAuth();
  const { notify } = useToast();

  const [servers, setServers] = useState<VpsInstanceDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [discardTarget, setDiscardTarget] = useState<VpsInstanceDto | null>(null);
  const [discarding, setDiscarding] = useState(false);

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = Boolean(opts?.silent);
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
        setError(null);
      }
      try {
        const list = await apiRequest<VpsInstanceDto[]>('/vps');
        setServers(Array.isArray(list) ? list : []);
        setError(null);
      } catch (err) {
        if (!silent) {
          setError((err as Error).message || 'Unable to load virtual servers.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (activeOrg) {
      void load();
    }
  }, [activeOrg?.id, load]);

  const hasTransitioning = useMemo(
    () => servers.some((s) => isVpsTransitioning(s.status)),
    [servers],
  );

  // Auto-poll every 6 seconds while any server is deploying or reinstalling
  useEffect(() => {
    if (!activeOrg || !hasTransitioning) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void load({ silent: true });
      }
    }, 6000);
    return () => window.clearInterval(timer);
  }, [activeOrg?.id, hasTransitioning, load]);

  const pendingDrafts = useMemo(
    () => servers.filter((s) => s.status === 'PENDING_PAYMENT'),
    [servers],
  );
  const provisionedServers = useMemo(
    () => servers.filter((s) => s.status !== 'PENDING_PAYMENT'),
    [servers],
  );

  const stats = useMemo(() => {
    const running = provisionedServers.filter((s) => s.status === 'ACTIVE').length;
    const deploying = provisionedServers.filter((s) => isVpsTransitioning(s.status)).length;
    const billableCents = provisionedServers
      .filter((s) => s.status !== 'CANCELED' && s.status !== 'FAILED')
      .reduce(
        (acc, s) =>
          acc +
          (s.trial?.active ? 0 : s.interval === 'ANNUAL' ? Math.round(s.priceCents / 12) : s.priceCents) +
          (s.backup?.enabled ? s.backup.priceCents : 0),
        0,
      );
    return { running, deploying, billableCents };
  }, [provisionedServers]);

  const copyIp = async (server: VpsInstanceDto) => {
    if (!server.mainIp) return;
    try {
      await navigator.clipboard.writeText(server.mainIp);
      setCopiedId(server.id);
      notify({ tone: 'success', title: 'IP address copied', description: server.mainIp });
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === server.id ? null : prev));
      }, 2000);
    } catch {
      notify({ tone: 'error', title: 'Copy failed', description: 'Unable to access the clipboard.' });
    }
  };

  const handleDiscard = async () => {
    if (!discardTarget) return;
    setDiscarding(true);
    try {
      await apiRequest<{ deleted: boolean }>(`/vps/${encodeURIComponent(discardTarget.id)}`, {
        method: 'DELETE',
      });
      setServers((prev) => prev.filter((s) => s.id !== discardTarget.id));
      notify({
        tone: 'success',
        title: 'Draft order discarded',
        description: `${discardTarget.label} was removed.`,
      });
      setDiscardTarget(null);
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Could not discard order',
        description: (err as Error).message,
      });
    } finally {
      setDiscarding(false);
    }
  };

  const tableColumns: Column<VpsInstanceDto>[] = [
    {
      key: 'label',
      header: 'Server',
      sortable: true,
      sortValue: (s) => s.label,
      render: (s) => (
        <div className="min-w-0">
          <div className="truncate font-semibold text-slate-900 dark:text-white">{s.label}</div>
          <div className="truncate font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
            {s.plan.name} · {planSpecLine(s.plan)}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (s) => s.status,
      render: (s) => <VpsStatusPill status={s.status} />,
    },
    {
      key: 'os',
      header: 'Operating System',
      render: (s) => (
        <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200">
          {s.os.family === 'WINDOWS' ? (
            <Monitor className="h-3.5 w-3.5 shrink-0 text-[#3978F6]" />
          ) : (
            <Terminal className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
          )}
          <span className="truncate">{s.os.name}</span>
        </div>
      ),
    },
    {
      key: 'region',
      header: 'Region',
      sortable: true,
      sortValue: (s) => s.region.name,
      render: (s) => <span className="text-xs text-slate-700 dark:text-slate-200">{s.region.name}</span>,
    },
    {
      key: 'ip',
      header: 'IP Address',
      render: (s) =>
        s.mainIp ? (
          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <span className="font-mono text-xs text-slate-900 dark:text-white">{s.mainIp}</span>
            <button
              type="button"
              onClick={() => void copyIp(s)}
              aria-label={`Copy IP address ${s.mainIp}`}
              title="Copy IP"
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#16263E] dark:hover:text-white"
            >
              {copiedId === s.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          </div>
        ) : (
          <span className="font-mono text-xs text-slate-400">
            {isVpsTransitioning(s.status) ? 'Assigning…' : '—'}
          </span>
        ),
    },
    {
      key: 'price',
      header: 'Billing',
      sortable: true,
      sortValue: (s) => s.priceCents,
      render: (s) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
            {s.trial?.active ? (
              <span className="text-emerald-600 dark:text-emerald-400">
                Free Trial
              </span>
            ) : (
              `${formatUsd(s.priceCents, { showCents: true })}/${s.interval === 'ANNUAL' ? 'yr' : 'mo'}`
            )}
          </div>
          <div className="text-[10px] text-slate-500 dark:text-[#A8B3C5]">
            {s.trial?.active
              ? `Ends ${formatDate(s.trial.endsAt ?? s.currentPeriodEnd)} · then ${formatUsd(s.priceCents, { showCents: true })}/${s.interval === 'ANNUAL' ? 'yr' : 'mo'}`
              : `${s.backup?.enabled ? `+ ${formatUsd(s.backup.priceCents, { showCents: false })}/mo Backup · ` : ''}${
                  s.cancelAtPeriodEnd
                    ? `Ends ${formatDate(s.currentPeriodEnd)}`
                    : s.currentPeriodEnd
                      ? `Next ${formatDate(s.currentPeriodEnd)}`
                      : '—'
                }`}
          </div>
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (s) => (
        <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Link href={`/dashboard/vps/${s.id}`}>
            <Button size="sm" variant="outline">
              Open <ArrowRight className="h-3 w-3" />
            </Button>
          </Link>
        </div>
      ),
    },
  ];

  return (
    <DashboardShell>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                Virtual Servers
              </h1>
              <Badge tone="blue">Database Orbit Cloud</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
              Deploy, connect to, and manage dedicated Linux and Windows virtual servers with predictable monthly USD pricing.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 dark:border-[#24344B] dark:bg-[#101D30]">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-label="Card view"
                aria-pressed={viewMode === 'cards'}
                className={`rounded px-2.5 py-1.5 text-xs transition-colors ${
                  viewMode === 'cards' ? 'bg-[#3978F6] text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                aria-pressed={viewMode === 'table'}
                className={`rounded px-2.5 py-1.5 text-xs transition-colors ${
                  viewMode === 'table' ? 'bg-[#3978F6] text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
            <Button variant="outline" size="sm" onClick={() => void load({ silent: servers.length > 0 })} disabled={refreshing}>
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
            </Button>
            <Link href="/dashboard/vps/new">
              <Button>
                <Plus className="h-4 w-4" /> Deploy Server
              </Button>
            </Link>
          </div>
        </div>

        {/* Auto-polling indicator when servers are mid-transition */}
        {hasTransitioning && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-[#3978F6]/30 bg-[#3978F6]/[0.07] px-4 py-2.5 text-xs text-slate-800 dark:border-[#3978F6]/35 dark:bg-[#3978F6]/10 dark:text-slate-100">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#3978F6] animate-pulse" />
              <span>
                One or more servers are currently deploying or reinstalling. Status updates automatically every 6 seconds.
              </span>
            </div>
            <span className="hidden sm:inline font-mono text-[11px] text-[#3978F6] dark:text-[#55A6FF]">
              Live sync
            </span>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-52 w-full" />
            <Skeleton className="h-52 w-full" />
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : servers.length === 0 ? (
          <EmptyState
            icon={<Server className="h-5 w-5" />}
            title="No virtual servers yet"
            description="Launch a dedicated Linux or Windows virtual server on Database Orbit Cloud in minutes with SSH or RDP access and automated monthly billing."
            action={
              <Link href="/dashboard/vps/new">
                <Button>
                  <Plus className="h-4 w-4" /> Deploy Your First Server
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-6">
            {/* Compact Overview Stats */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Card>
                <CardContent className="p-4">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-[#A8B3C5]">Total Servers</div>
                  <div className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">
                    {provisionedServers.length}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-[#A8B3C5]">Running</div>
                  <div className="mt-1 text-xl font-semibold text-emerald-600 dark:text-emerald-400">
                    {stats.running}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-[#A8B3C5]">
                    {pendingDrafts.length > 0 ? 'Awaiting Payment' : 'Deploying'}
                  </div>
                  <div className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">
                    {pendingDrafts.length > 0 ? pendingDrafts.length : stats.deploying}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-[#A8B3C5]">Monthly Total</div>
                  <div className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-white">
                    {formatUsd(stats.billableCents, { showCents: true })}
                    <span className="text-xs font-normal text-slate-500 dark:text-[#A8B3C5]">/mo</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* PENDING_PAYMENT Drafts */}
            {pendingDrafts.length > 0 && (
              <section aria-label="Orders awaiting payment" className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-amber-500" />
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Pending Orders ({pendingDrafts.length})
                    </h2>
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    Complete payment to start automated provisioning
                  </span>
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                  {pendingDrafts.map((draft) => (
                    <Card
                      key={draft.id}
                      className="border-amber-300/80 bg-amber-50/40 dark:border-amber-500/35 dark:bg-amber-500/[0.06]"
                    >
                      <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/dashboard/vps/${draft.id}`}
                              className="truncate text-sm font-semibold text-slate-900 hover:text-[#3978F6] dark:text-white dark:hover:text-[#55A6FF]"
                            >
                              {draft.label}
                            </Link>
                            <VpsStatusPill status={draft.status} />
                          </div>
                          <div className="font-mono text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                            {draft.plan.name} · {planSpecLine(draft.plan)}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
                            <span>{draft.os.name}</span>
                            <span>·</span>
                            <span>{draft.region.name}</span>
                            <span>·</span>
                            <span className="font-mono font-semibold text-slate-900 dark:text-white">
                              {formatUsd(draft.priceCents, { showCents: true })}/{draft.interval === 'ANNUAL' ? 'yr' : 'mo'}
                            </span>
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <Link href={`/dashboard/vps/${draft.id}`}>
                            <Button size="sm">
                              <CreditCard className="h-3.5 w-3.5" /> Complete Payment
                            </Button>
                          </Link>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setDiscardTarget(draft)}
                            aria-label={`Discard pending order ${draft.label}`}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-500" /> Discard
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </section>
            )}

            {/* Provisioned Virtual Servers */}
            {provisionedServers.length > 0 && (
              <section aria-label="Provisioned virtual servers" className="space-y-3">
                {pendingDrafts.length > 0 && (
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Your Servers ({provisionedServers.length})
                  </h2>
                )}

                {viewMode === 'cards' ? (
                  <div className="grid gap-5 lg:grid-cols-2">
                    {provisionedServers.map((s) => (
                      <Card
                        key={s.id}
                        className="overflow-hidden transition-colors hover:border-[#3978F6]/70"
                      >
                        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4 dark:border-[#24344B] dark:bg-[#0C1728]">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/dashboard/vps/${s.id}`}
                                className="truncate text-base font-semibold text-slate-900 hover:text-[#3978F6] dark:text-white dark:hover:text-[#55A6FF]"
                              >
                                {s.label}
                              </Link>
                              <Badge tone="neutral" className="text-[10px]">
                                {s.plan.name}
                              </Badge>
                              {s.backup?.enabled && (
                                <Badge tone="green" className="text-[10px]">
                                  Backup Active
                                </Badge>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Cpu className="h-3 w-3 text-[#3978F6]" />
                                {planSpecLine(s.plan)}
                              </span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1">
                                <HardDrive className="h-3 w-3" />
                                {formatBandwidth(s.plan.bandwidthGb)}
                              </span>
                            </div>
                          </div>
                          <VpsStatusPill status={s.status} />
                        </div>

                        <CardContent className="space-y-4 p-5">
                          <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-xs sm:grid-cols-4 dark:border-[#24344B] dark:bg-[#08111F]">
                            <div className="min-w-0">
                              <div className="text-[10px] uppercase tracking-wider text-slate-400">IP Address</div>
                              {s.mainIp ? (
                                <div className="mt-1 flex items-center gap-1">
                                  <span className="truncate font-mono font-semibold text-slate-900 dark:text-white">
                                    {s.mainIp}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => void copyIp(s)}
                                    aria-label={`Copy IP address ${s.mainIp}`}
                                    title="Copy IP address"
                                    className="shrink-0 rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-[#16263E] dark:hover:text-white"
                                  >
                                    {copiedId === s.id ? (
                                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </div>
                              ) : (
                                <div className="mt-1 font-mono text-slate-400">
                                  {isVpsTransitioning(s.status) ? 'Assigning…' : '—'}
                                </div>
                              )}
                            </div>

                            <div className="min-w-0">
                              <div className="text-[10px] uppercase tracking-wider text-slate-400">OS</div>
                              <div className="mt-1 flex items-center gap-1 truncate font-medium text-slate-900 dark:text-white" title={s.os.name}>
                                {s.os.family === 'WINDOWS' ? (
                                  <Monitor className="h-3 w-3 shrink-0 text-[#3978F6]" />
                                ) : (
                                  <Terminal className="h-3 w-3 shrink-0 text-emerald-500" />
                                )}
                                <span className="truncate">{s.os.name}</span>
                              </div>
                            </div>

                            <div className="min-w-0">
                              <div className="text-[10px] uppercase tracking-wider text-slate-400">Region</div>
                              <div className="mt-1 flex items-center gap-1 truncate font-medium text-slate-900 dark:text-white" title={s.region.name}>
                                <Globe className="h-3 w-3 shrink-0 text-slate-400" />
                                <span className="truncate">{s.region.name}</span>
                              </div>
                            </div>

                            <div className="min-w-0">
                              <div className="text-[10px] uppercase tracking-wider text-slate-400">Billing</div>
                              <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-white">
                                {s.trial?.active ? (
                                  <span className="text-emerald-600 dark:text-emerald-400">$0.00 Trial</span>
                                ) : (
                                  `${formatUsd(s.priceCents, { showCents: true })}/${s.interval === 'ANNUAL' ? 'yr' : 'mo'}`
                                )}
                              </div>
                              <div className="truncate text-[10px] text-slate-500 dark:text-[#A8B3C5]">
                                {s.status === 'CANCELED'
                                  ? 'Terminated'
                                  : s.trial?.active
                                    ? `Then ${formatUsd(s.priceCents, { showCents: true })}/${s.interval === 'ANNUAL' ? 'yr' : 'mo'} on ${formatDate(s.trial.endsAt ?? s.currentPeriodEnd)}`
                                    : s.cancelAtPeriodEnd
                                      ? `Ends ${formatDate(s.currentPeriodEnd)}`
                                      : s.currentPeriodEnd
                                        ? `Renews ${formatDate(s.currentPeriodEnd)}`
                                        : s.interval === 'ANNUAL'
                                          ? 'Yearly'
                                          : 'Monthly'}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                              <span className="font-mono">{s.os.family === 'WINDOWS' ? `RDP :${s.connectPort}` : `SSH :${s.connectPort}`}</span>
                              {s.trial?.active && s.status !== 'CANCELED' && (
                                <Badge tone="green" className="text-[10px]">Free Trial</Badge>
                              )}
                              {s.cancelAtPeriodEnd && s.status !== 'CANCELED' && (
                                <Badge tone="amber" className="text-[10px]">Cancels at period end</Badge>
                              )}
                              {s.status === 'SUSPENDED' && (
                                <Link href="/dashboard/payment-settings" className="font-medium text-red-600 hover:underline dark:text-red-400">
                                  Payment required →
                                </Link>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              {s.mainIp && (
                                <Button size="sm" variant="outline" onClick={() => void copyIp(s)}>
                                  {copiedId === s.id ? (
                                    <>
                                      <Check className="h-3.5 w-3.5 text-emerald-500" /> Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3.5 w-3.5" /> Copy IP
                                    </>
                                  )}
                                </Button>
                              )}
                              <Link href={`/dashboard/vps/${s.id}`}>
                                <Button size="sm">
                                  Open <ArrowRight className="h-3.5 w-3.5" />
                                </Button>
                              </Link>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <DataTable
                    columns={tableColumns}
                    rows={provisionedServers}
                    rowKey={(s) => s.id}
                    searchPlaceholder="Filter servers by label, OS, region, or IP…"
                    onRowClick={(row) => router.push(`/dashboard/vps/${row.id}`)}
                  />
                )}
              </section>
            )}
          </div>
        )}
      </div>

      {/* Discard Pending Order Confirmation Modal */}
      <Modal
        open={Boolean(discardTarget)}
        onClose={() => {
          if (!discarding) setDiscardTarget(null);
        }}
        title="Discard pending server order?"
        description="This removes the unpaid draft order. No payment has been taken and no server was provisioned."
        maxWidthClassName="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setDiscardTarget(null)} disabled={discarding}>
              Keep Order
            </Button>
            <Button variant="danger" loading={discarding} onClick={() => void handleDiscard()}>
              <Trash2 className="h-3.5 w-3.5" /> Discard Order
            </Button>
          </>
        }
      >
        {discardTarget && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5 dark:border-[#24344B] dark:bg-[#08111F]">
            <div className="flex justify-between">
              <span className="text-slate-500">Server Name</span>
              <span className="font-semibold text-slate-900 dark:text-white">{discardTarget.label}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Plan</span>
              <span className="font-mono text-slate-900 dark:text-white">{discardTarget.plan.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Configuration</span>
              <span className="text-slate-700 dark:text-slate-300">
                {discardTarget.os.name} · {discardTarget.region.name}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
