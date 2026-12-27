'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  CreditCard,
  HardDrive,
  Monitor,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Terminal,
  Wallet,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Select,
  Skeleton,
  StatusBadge,
  useToast,
} from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { DashboardShell } from '../../../components/dashboard-shell';
import {
  PayPalCardCheckoutModal,
  preloadPayPalCheckout,
  type CheckoutPlanSelection,
  type DefaultCardSummary,
} from '../../../components/paypal-card-checkout';
import { useAuth } from '../../../components/providers';
import { apiRequest } from '../../../lib/api-client';
import {
  VPS_BACKUP_ADDON_PRICE_CENTS,
  VPS_STATUS_LABEL,
  VPS_STATUS_TONE,
  planSpecLine,
  type VpsCheckoutResultDto,
  type VpsInstanceDto,
} from '../../../lib/vps-types';

interface BillingMetaResponse {
  billingConfigured?: boolean;
  paypalClientId?: string | null;
  paypalMode?: 'sandbox' | 'live';
  defaultPaymentMethod?: DefaultCardSummary | null;
  billingEmail?: string | null;
}

const BACKUP_FEATURES = [
  'Daily automated full-disk server snapshots',
  'Off-site AES-256 encrypted backup replication',
  'Point-in-time disaster recovery & rapid restore support',
  'Listed in Active Subscriptions & Billing Schedule',
  'Instant USD PDF invoice emailed after every payment',
];

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function BackupsPage() {
  const { activeOrg, user } = useAuth();
  const { notify } = useToast();

  const [servers, setServers] = useState<VpsInstanceDto[]>([]);
  const [billing, setBilling] = useState<BillingMetaResponse | null>(null);
  const [selectedVpsId, setSelectedVpsId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifying3ds, setVerifying3ds] = useState(false);
  const [updatingBackupId, setUpdatingBackupId] = useState<string | null>(null);
  const [checkoutPlan, setCheckoutPlan] = useState<CheckoutPlanSelection | null>(null);
  const handled3dsRef = useRef(false);

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = Boolean(opts?.silent);
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
      setError(null);
    }
    try {
      const [list, bill] = await Promise.all([
        apiRequest<VpsInstanceDto[]>('/vps'),
        apiRequest<BillingMetaResponse>('/billing/subscription').catch(() => null),
      ]);
      setServers(Array.isArray(list) ? list : []);
      setBilling(bill);
      setError(null);
    } catch (err) {
      if (!silent) {
        setError((err as Error).message || 'Failed to load virtual servers for backup protection.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (activeOrg) void load();
  }, [activeOrg?.id, load]);

  // Warm up PayPal card SDK silently so backup checkout opens immediately
  useEffect(() => {
    if (billing?.paypalClientId) {
      preloadPayPalCheckout(
        billing.paypalClientId,
        billing.paypalMode === 'live' ? 'live' : 'sandbox',
        'capture',
        { backgroundPreload: true },
      ).catch(() => {});
    }
  }, [billing?.paypalClientId, billing?.paypalMode]);

  // Handle 3DS return (?provider=paypal_vps_backup&vpsId=...&status=approved&token=...)
  useEffect(() => {
    if (!activeOrg || typeof window === 'undefined' || handled3dsRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('provider') !== 'paypal_vps_backup') return;
    handled3dsRef.current = true;
    const status = params.get('status');
    const token = params.get('token');

    if (status === 'cancelled' || status === 'canceled') {
      notify({
        tone: 'info',
        title: 'Backup checkout canceled',
        description: 'No charge was completed. You can activate backup protection anytime.',
      });
      window.history.replaceState({}, '', '/dashboard/backups');
      return;
    }

    if (status === 'approved' && token) {
      setVerifying3ds(true);
      apiRequest<VpsCheckoutResultDto>(
        `/vps/backup-addon/paypal/orders/${encodeURIComponent(token)}/capture`,
        { method: 'POST' },
      )
        .then((res) => {
          const cardNote =
            res.cardBrand && res.cardLastDigits ? ` (${res.cardBrand} •••• ${res.cardLastDigits})` : '';
          notify({
            tone: 'success',
            title: 'Backup Protection activated',
            description: `Charged ${formatUsd(res.amountCents, { showCents: true })} USD${cardNote}. Automated backups are now active and listed in Active Subscriptions.`,
          });
          return load({ silent: true });
        })
        .catch((err) => {
          notify({
            tone: 'error',
            title: 'Backup payment verification failed',
            description: (err as Error).message,
          });
        })
        .finally(() => {
          setVerifying3ds(false);
          window.history.replaceState({}, '', '/dashboard/backups');
        });
    } else {
      window.history.replaceState({}, '', '/dashboard/backups');
    }
  }, [activeOrg?.id, load, notify]);

  const eligibleServers = useMemo(
    () =>
      servers.filter(
        (s) => s.status === 'ACTIVE' || s.status === 'STOPPED' || s.status === 'PROVISIONING' || s.status === 'REINSTALLING',
      ),
    [servers],
  );

  const protectedServers = useMemo(
    () => eligibleServers.filter((s) => Boolean(s.backup?.enabled)),
    [eligibleServers],
  );

  const unprotectedServers = useMemo(
    () => eligibleServers.filter((s) => !s.backup?.enabled),
    [eligibleServers],
  );

  // Honor ?vps=<id> query param or default to first unprotected server
  useEffect(() => {
    if (eligibleServers.length === 0) {
      setSelectedVpsId('');
      return;
    }
    const paramVpsId =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('vps')?.trim() || '' : '';
    if (paramVpsId && unprotectedServers.some((s) => s.id === paramVpsId)) {
      setSelectedVpsId(paramVpsId);
      return;
    }
    if (selectedVpsId && unprotectedServers.some((s) => s.id === selectedVpsId)) {
      return;
    }
    setSelectedVpsId(unprotectedServers[0]?.id ?? '');
  }, [eligibleServers, unprotectedServers, selectedVpsId]);

  const selectedServer = useMemo(
    () => unprotectedServers.find((s) => s.id === selectedVpsId) ?? null,
    [unprotectedServers, selectedVpsId],
  );

  const billingReady = Boolean(billing?.billingConfigured && billing?.paypalClientId);
  const totalBackupMonthlyCents = protectedServers.reduce(
    (sum, s) => sum + (s.backup?.priceCents ?? VPS_BACKUP_ADDON_PRICE_CENTS),
    0,
  );

  const openBackupCheckout = (target: VpsInstanceDto) => {
    if (!billingReady) {
      notify({
        tone: 'error',
        title: 'Card checkout unavailable',
        description: 'Payment processing is not configured on this environment yet.',
      });
      return;
    }
    setCheckoutPlan({
      code: `vps-backup-${target.id.slice(-6)}`,
      name: target.label,
      interval: 'MONTHLY',
      amountCents: VPS_BACKUP_ADDON_PRICE_CENTS,
      monthlyPriceCents: VPS_BACKUP_ADDON_PRICE_CENTS,
      description: `Automated Cloud Backup for ${target.label} (${target.plan.name})`,
      features: [
        `Protected Server: ${target.label}`,
        `Specs: ${planSpecLine(target.plan)}`,
        `Region: ${target.region.name}`,
        'Daily automated full-disk backups',
        'Off-site encrypted snapshot storage',
        'Shows in Active Subscriptions & Billing',
      ],
      autoRenewRecommended: true,
      vpsBackup: { vpsId: target.id, vpsLabel: target.label },
    });
  };

  const handleUpdateBackup = async (
    srv: VpsInstanceDto,
    patch: { autoRenew?: boolean; cancelAtPeriodEnd?: boolean },
  ) => {
    setUpdatingBackupId(srv.id);
    try {
      const updated = await apiRequest<VpsInstanceDto>(
        `/vps/${encodeURIComponent(srv.id)}/backup-addon`,
        {
          method: 'PATCH',
          body: patch,
        },
      );
      setServers((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      notify({
        tone: 'success',
        title: patch.cancelAtPeriodEnd
          ? 'Backup cancellation scheduled'
          : updated.backup?.autoRenew
            ? 'Backup auto-renew enabled'
            : 'Backup auto-renew paused',
        description: patch.cancelAtPeriodEnd
          ? `Backup protection for ${srv.label} will remain active until ${formatDate(updated.backup?.periodEnd)}.`
          : `Updated backup billing preferences for ${srv.label}.`,
      });
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Could not update backup settings',
        description: (err as Error).message,
      });
    } finally {
      setUpdatingBackupId(null);
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                Cloud VPS Backups
              </h1>
              <Badge tone="blue">$30 / mo per VPS</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
              Purchase automated off-site backup protection for any Cloud VPS in your workspace. Active backup plans appear automatically in your Active Subscriptions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/dashboard/payment-settings">
              <Button variant="outline" size="sm">
                <Wallet className="h-3.5 w-3.5" /> Active Subscriptions
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              disabled={refreshing}
              onClick={() => void load({ silent: servers.length > 0 })}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
            </Button>
          </div>
        </div>

        {verifying3ds && (
          <div className="flex items-center gap-2.5 rounded-lg border border-blue-300 bg-blue-50 p-3.5 text-xs text-blue-900 dark:border-[#3978F6]/40 dark:bg-[#3978F6]/10 dark:text-blue-200">
            <ShieldCheck className="h-4 w-4 shrink-0 animate-pulse text-[#3978F6]" />
            <span>Confirming your Backup Protection card payment server-side…</span>
          </div>
        )}

        {/* KPI Overview Strip */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                    <span>Protected Servers</span>
                    <ShieldCheck className="h-4 w-4 text-emerald-500" />
                  </div>
                  <div className="mt-1.5 text-2xl font-semibold text-slate-900 dark:text-white">
                    {protectedServers.length}
                    <span className="ml-1 text-xs font-normal text-slate-500">/ {eligibleServers.length}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Active automated backups</div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                    <span>Available to Protect</span>
                    <Server className="h-4 w-4 text-[#3978F6]" />
                  </div>
                  <div className="mt-1.5 text-2xl font-semibold text-slate-900 dark:text-white">
                    {unprotectedServers.length}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {unprotectedServers.length === 0 ? 'All active servers covered' : 'Select a server below to add'}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                    <span>Backup Plan Rate</span>
                    <HardDrive className="h-4 w-4 text-[#3978F6]" />
                  </div>
                  <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white">
                    {formatUsd(VPS_BACKUP_ADDON_PRICE_CENTS, { showCents: false })}
                    <span className="text-xs font-normal text-slate-500"> / mo</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Flat USD per protected VPS</div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                    <span>Active Backup Spend</span>
                    <CalendarClock className="h-4 w-4 text-[#55A6FF]" />
                  </div>
                  <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white">
                    {formatUsd(totalBackupMonthlyCents, { showCents: true })}
                    <span className="text-xs font-normal text-slate-500"> / mo</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Included in Active Subscriptions</div>
                </CardContent>
              </Card>
            </div>

            {eligibleServers.length === 0 ? (
              <EmptyState
                icon={<Server className="h-5 w-5" />}
                title="No active Cloud VPS servers yet"
                description="Deploy a Linux or Windows Cloud VPS first, then return here to purchase $30/mo Automated Backup Protection for your server."
                action={
                  <Link href="/dashboard/vps/new">
                    <Button>
                      <Plus className="h-4 w-4" /> Deploy Cloud VPS
                    </Button>
                  </Link>
                }
              />
            ) : (
              <>
                {/* ───────────── PURCHASE BACKUP PROTECTION ($30/mo) ───────────── */}
                <div className="grid gap-6 lg:grid-cols-12">
                  {/* Left: VPS Selector */}
                  <Card className="lg:col-span-7">
                    <CardHeader>
                      <CardTitle>Buy Automated Cloud Backup ($30/mo)</CardTitle>
                      <CardDescription>
                        {eligibleServers.length > 1
                          ? 'Choose which Cloud VPS server you want to add Automated Backup Protection to.'
                          : 'Select your Cloud VPS server below to activate daily automated off-site backups.'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {unprotectedServers.length === 0 ? (
                        <div className="flex items-start gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/[0.07] p-4 text-xs text-emerald-800 dark:text-emerald-200">
                          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                          <div className="space-y-1">
                            <div className="font-semibold">All active Cloud VPS servers are protected</div>
                            <p className="leading-relaxed opacity-90">
                              Every active server in your workspace already has Automated Backup Protection enabled. Need another server? Deploy a new VPS and add backups anytime.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <>
                          {eligibleServers.length > 1 && (
                            <div className="space-y-1.5">
                              <label
                                htmlFor="backup-vps-select"
                                className="block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]"
                              >
                                Select Virtual Server ({unprotectedServers.length} eligible)
                              </label>
                              <Select
                                id="backup-vps-select"
                                value={selectedVpsId}
                                onChange={(e) => setSelectedVpsId(e.target.value)}
                              >
                                {unprotectedServers.map((srv) => (
                                  <option key={srv.id} value={srv.id}>
                                    {srv.label} — {srv.plan.name} ({srv.os.name} · {srv.region.name})
                                    {srv.mainIp ? ` · ${srv.mainIp}` : ''}
                                  </option>
                                ))}
                              </Select>
                            </div>
                          )}

                          <div className="space-y-2.5">
                            {eligibleServers.map((srv) => {
                              const isProtected = Boolean(srv.backup?.enabled);
                              const isSelected = !isProtected && srv.id === selectedVpsId;
                              const tone = VPS_STATUS_TONE[srv.status];
                              return (
                                <button
                                  key={srv.id}
                                  type="button"
                                  disabled={isProtected}
                                  onClick={() => setSelectedVpsId(srv.id)}
                                  aria-pressed={isSelected}
                                  className={`flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-left transition-all ${
                                    isProtected
                                      ? 'cursor-default border-emerald-500/30 bg-emerald-500/[0.04] opacity-85'
                                      : isSelected
                                        ? 'border-[#3978F6] bg-[#3978F6]/[0.07] ring-2 ring-[#3978F6]/20'
                                        : 'border-slate-200 bg-white hover:border-[#3978F6]/50 dark:border-[#24344B] dark:bg-[#0B1526]'
                                  }`}
                                >
                                  <div className="flex min-w-0 items-start gap-3">
                                    <span
                                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                        isProtected
                                          ? 'border-emerald-500 bg-emerald-500 text-white'
                                          : isSelected
                                            ? 'border-[#3978F6] bg-[#3978F6] text-white'
                                            : 'border-slate-300 dark:border-[#24344B]'
                                      }`}
                                    >
                                      {(isProtected || isSelected) && <Check className="h-3 w-3" />}
                                    </span>
                                    <div className="min-w-0 space-y-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                          {srv.label}
                                        </span>
                                        <Badge tone={tone} className="text-[10px]">
                                          {VPS_STATUS_LABEL[srv.status]}
                                        </Badge>
                                      </div>
                                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                                        <span className="inline-flex items-center gap-1">
                                          {srv.os.family === 'WINDOWS' ? (
                                            <Monitor className="h-3 w-3 text-[#3978F6]" />
                                          ) : (
                                            <Terminal className="h-3 w-3 text-emerald-500" />
                                          )}
                                          {srv.os.name}
                                        </span>
                                        <span>·</span>
                                        <span className="font-mono">{srv.plan.name}</span>
                                        <span>·</span>
                                        <span>{srv.region.name}</span>
                                        {srv.mainIp && (
                                          <>
                                            <span>·</span>
                                            <span className="font-mono">{srv.mainIp}</span>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="shrink-0 text-right">
                                    {isProtected ? (
                                      <Badge tone="green">Backup Active</Badge>
                                    ) : (
                                      <div className="font-mono text-xs font-semibold text-[#3978F6] dark:text-[#55A6FF]">
                                        $30.00/mo
                                      </div>
                                    )}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </CardContent>
                  </Card>

                  {/* Right: Checkout Summary Card */}
                  <Card className="flex flex-col justify-between lg:col-span-5">
                    <div>
                      <CardHeader>
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle>Backup Order Summary</CardTitle>
                          <Badge tone="blue">Monthly USD</Badge>
                        </div>
                        <CardDescription>
                          Flat monthly protection billed in USD with automatic renewal.
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4 text-xs">
                        {selectedServer ? (
                          <>
                            <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-[#24344B] dark:bg-[#08111F]">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500 dark:text-[#A8B3C5]">Selected Server</span>
                                <span className="truncate font-semibold text-slate-900 dark:text-white">
                                  {selectedServer.label}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500 dark:text-[#A8B3C5]">Server Specs</span>
                                <span className="font-mono text-[11px] text-slate-800 dark:text-slate-200">
                                  {selectedServer.plan.name} · {selectedServer.region.code}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500 dark:text-[#A8B3C5]">Backup Protection</span>
                                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                                  {formatUsd(VPS_BACKUP_ADDON_PRICE_CENTS, { showCents: true })} / mo
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500 dark:text-[#A8B3C5]">Yearly Equivalent (×12)</span>
                                <span className="font-mono text-slate-700 dark:text-slate-300">
                                  {formatUsd(VPS_BACKUP_ADDON_PRICE_CENTS * 12, { showCents: true })} / yr
                                </span>
                              </div>
                              <div className="flex items-baseline justify-between border-t border-slate-200 pt-2.5 dark:border-[#24344B]">
                                <span className="text-sm font-semibold text-slate-900 dark:text-white">Due Today</span>
                                <div className="text-right">
                                  <span className="font-mono text-2xl font-bold text-slate-900 dark:text-white">
                                    {formatUsd(VPS_BACKUP_ADDON_PRICE_CENTS, { showCents: true })}
                                  </span>
                                  <span className="ml-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">USD / mo</span>
                                </div>
                              </div>
                            </div>

                            <ul className="space-y-2 text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                              {BACKUP_FEATURES.map((feat) => (
                                <li key={feat} className="flex items-start gap-2">
                                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                                  <span>{feat}</span>
                                </li>
                              ))}
                            </ul>

                            {billing?.defaultPaymentMethod?.autoChargeReady && (
                              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#A8B3C5]">
                                Saved card available:{' '}
                                <strong className="font-mono text-slate-900 dark:text-white">
                                  {billing.defaultPaymentMethod.brand} •••• {billing.defaultPaymentMethod.last4}
                                </strong>
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-slate-500 dark:border-[#24344B] dark:text-[#A8B3C5]">
                            Every active server is already covered by Automated Backup Protection.
                          </div>
                        )}
                      </CardContent>
                    </div>

                    <div className="border-t border-slate-200 p-5 space-y-2 dark:border-[#24344B]">
                      <Button
                        className="w-full"
                        size="lg"
                        disabled={!selectedServer || !billingReady}
                        onClick={() => selectedServer && openBackupCheckout(selectedServer)}
                      >
                        <CreditCard className="h-4 w-4" />
                        {selectedServer
                          ? `Buy Backup for ${selectedServer.label} ($30.00)`
                          : 'All Servers Protected'}
                      </Button>
                      {!billingReady && billing && (
                        <p className="flex items-center justify-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-300">
                          <AlertCircle className="h-3.5 w-3.5" /> Card payment gateway is currently unavailable.
                        </p>
                      )}
                    </div>
                  </Card>
                </div>

                {/* ───────────── ACTIVE BACKUP SUBSCRIPTIONS ───────────── */}
                <Card>
                  <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-emerald-500" />
                        Active Backup Subscriptions
                      </CardTitle>
                      <CardDescription>
                        All purchased Cloud VPS backup add-ons in this workspace. These also appear under Active Subscriptions in Payment Settings &amp; Billing.
                      </CardDescription>
                    </div>
                    <Badge tone={protectedServers.length > 0 ? 'green' : 'neutral'}>
                      {protectedServers.length} Active
                    </Badge>
                  </CardHeader>
                  <CardContent>
                    {protectedServers.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500 dark:border-[#24344B] dark:text-[#A8B3C5]">
                        No active backup subscriptions yet. Select a Cloud VPS above and click{' '}
                        <strong className="text-slate-900 dark:text-white">Buy Backup ($30.00)</strong> to activate protection immediately.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-[#24344B] dark:border-[#24344B]">
                        {protectedServers.map((srv) => {
                          const bk = srv.backup!;
                          const busy = updatingBackupId === srv.id;
                          return (
                            <div
                              key={srv.id}
                              className="flex flex-wrap items-center justify-between gap-4 p-4 text-xs"
                            >
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <Link
                                    href={`/dashboard/vps/${srv.id}`}
                                    className="text-sm font-semibold text-slate-900 hover:text-[#3978F6] dark:text-white dark:hover:text-[#55A6FF]"
                                  >
                                    {srv.label}
                                  </Link>
                                  <StatusBadge
                                    status={bk.cancelAtPeriodEnd ? 'CANCELED' : 'ACTIVE'}
                                    label={bk.cancelAtPeriodEnd ? 'Cancels at Period End' : 'ACTIVE'}
                                  />
                                  <Badge tone="blue">
                                    {formatUsd(bk.priceCents, { showCents: true })} / mo
                                  </Badge>
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                                  {srv.plan.name} · {srv.os.name} · {srv.region.name}
                                  {srv.mainIp ? ` · ${srv.mainIp}` : ''}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                                  Activated {formatDate(bk.purchasedAt ?? bk.periodStart)} ·{' '}
                                  {bk.cancelAtPeriodEnd
                                    ? `Protection ends ${formatDate(bk.periodEnd)}`
                                    : `Next renewal ${formatDate(bk.periodEnd)} (${bk.autoRenew ? 'Auto-Renew' : 'Manual'})`}
                                </div>
                                {bk.lastChargeError && (
                                  <div className="flex items-center gap-1.5 text-[11px] text-red-600 dark:text-red-400">
                                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                    <span>{bk.lastChargeError}</span>
                                  </div>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                {bk.cancelAtPeriodEnd ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    loading={busy}
                                    onClick={() => void handleUpdateBackup(srv, { autoRenew: true, cancelAtPeriodEnd: false })}
                                  >
                                    Resume Auto-Renew
                                  </Button>
                                ) : (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      loading={busy}
                                      onClick={() => void handleUpdateBackup(srv, { autoRenew: !bk.autoRenew })}
                                    >
                                      {bk.autoRenew ? 'Pause Auto-Renew' : 'Enable Auto-Renew'}
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      loading={busy}
                                      onClick={() => void handleUpdateBackup(srv, { cancelAtPeriodEnd: true })}
                                      className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-500/10"
                                    >
                                      Cancel Backup
                                    </Button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </>
        )}
      </div>

      {/* Embedded Card Checkout Modal for $30 Backup Add-on */}
      {billing?.paypalClientId && (
        <PayPalCardCheckoutModal
          open={Boolean(checkoutPlan)}
          onClose={() => setCheckoutPlan(null)}
          clientId={billing.paypalClientId}
          mode={billing.paypalMode === 'live' ? 'live' : 'sandbox'}
          plan={checkoutPlan}
          customerEmail={billing.billingEmail ?? user?.email}
          organizationName={activeOrg?.name}
          defaultPaymentMethod={billing.defaultPaymentMethod}
          onSuccess={(res) => {
            const label = res.vps?.label ?? checkoutPlan?.vpsBackup?.vpsLabel ?? 'your server';
            const cardNote =
              res.cardBrand && res.cardLastDigits ? ` (${res.cardBrand} •••• ${res.cardLastDigits})` : '';
            notify({
              tone: 'success',
              title: 'Backup Protection active',
              description: `Charged ${formatUsd(res.amountCents, { showCents: true })} USD${cardNote}. Automated backups are now active for ${label} and shown in Active Subscriptions.`,
            });
            setCheckoutPlan(null);
            if (res.vps) {
              setServers((prev) => prev.map((s) => (s.id === res.vps!.id ? res.vps! : s)));
            }
            void load({ silent: true });
          }}
        />
      )}
    </DashboardShell>
  );
}
