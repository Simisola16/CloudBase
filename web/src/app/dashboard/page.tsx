'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, Cpu, CreditCard, Plus, Server, Sparkles } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, ErrorState, Skeleton, StatusBadge } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { DashboardShell } from '../../components/dashboard-shell';
import { useAuth } from '../../components/providers';
import { apiRequest } from '../../lib/api-client';
import { formatRam, formatStorage, type VpsInstanceDto } from '../../lib/vps-types';

interface OverviewPayload {
  subscription: {
    id?: string;
    planName: string;
    planCode: string;
    status: string;
    interval: string;
    isCustomPricing?: boolean;
    customPriceCents?: number | null;
    paymentProvider?: string | null;
    currentPeriodStart?: string | null;
    currentPeriodEnd?: string | null;
    assignedNote?: string | null;
  } | null;
  spendEstimatedCents: number;
  spendFinalizedCents: number;
  recentActivity: Array<{ id: string; action: string; resourceType: string; createdAt: string }>;
  recentInvoices: Array<{ id: string; number: string | null; status: string; amountDueCents: number; createdAt: string }>;
}

export default function DashboardOverviewPage() {
  const { activeOrg, loading: authLoading } = useAuth();
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [vpsServers, setVpsServers] = useState<VpsInstanceDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, servers] = await Promise.all([
        apiRequest<OverviewPayload>('/dashboard/overview'),
        apiRequest<VpsInstanceDto[]>('/vps').catch(() => [] as VpsInstanceDto[]),
      ]);
      setData(res);
      setVpsServers(Array.isArray(servers) ? servers : []);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeOrg) {
      void load();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [activeOrg?.id, authLoading]);

  useEffect(() => {
    if (!activeOrg) return;
    const onFocus = () => {
      void load();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [activeOrg?.id]);

  const nonCanceled = vpsServers.filter((s) => s.status !== 'CANCELED');
  const runningVps = nonCanceled.filter((s) => s.status === 'ACTIVE').length;
  const provisioningVps = nonCanceled.filter((s) => s.status === 'PROVISIONING' || s.status === 'REINSTALLING').length;
  const stoppedVps = nonCanceled.filter((s) => s.status === 'STOPPED').length;
  const billableVps = nonCanceled.filter(
    (s) => s.status === 'ACTIVE' || s.status === 'STOPPED' || s.status === 'PROVISIONING' || s.status === 'REINSTALLING',
  );
  const totalVcpu = billableVps.reduce((sum, s) => sum + (s.plan?.vcpu ?? 0), 0);
  const totalRamMb = billableVps.reduce((sum, s) => sum + (s.plan?.ramMb ?? 0), 0);
  const totalDiskGb = billableVps.reduce((sum, s) => sum + (s.plan?.diskGb ?? 0), 0);
  const activeBackupCount = billableVps.filter((s) => Boolean(s.backup?.enabled)).length;
  const vpsMonthlyCents = billableVps.reduce(
    (sum, s) =>
      sum +
      (s.interval === 'ANNUAL' ? Math.round((s.priceCents ?? 0) / 12) : s.priceCents ?? 0) +
      (s.backup?.enabled ? s.backup.priceCents : 0),
    0,
  );

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Cloud Infrastructure Overview</h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
              Live summary of your Cloud VPS servers, billing, and invoices for {activeOrg?.name}.
            </p>
          </div>
          <Link href="/dashboard/vps/new">
            <Button size="md">
              <Plus className="h-4 w-4" /> Deploy Cloud VPS
            </Button>
          </Link>
        </div>

        {loading && !data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : data ? (
          <>
            {data.subscription &&
              data.subscription.status !== 'CANCELED' &&
              (data.subscription.status === 'TRIALING' ||
                data.subscription.customPriceCents != null ||
                data.subscription.isCustomPricing) && (() => {
                const isFreeTrial =
                  data.subscription.status === 'TRIALING' ||
                  data.subscription.paymentProvider === 'ADMIN_TRIAL' ||
                  data.subscription.planCode === 'free-trial';
                return (
                <Card
                  className={
                    data.subscription.status === 'INCOMPLETE'
                      ? 'border-[#3978F6] bg-[#3978F6]/5'
                      : 'border-emerald-500/40 bg-emerald-500/5'
                  }
                >
                  <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={data.subscription.status === 'INCOMPLETE' ? 'blue' : 'green'}>
                          <Sparkles className="mr-1 inline h-3 w-3" />
                          {isFreeTrial
                            ? 'Free Trial Active — No Invoice'
                            : data.subscription.status === 'INCOMPLETE'
                              ? 'Custom Plan Assigned — Ready to Activate'
                              : 'Active Custom Plan'}
                        </Badge>
                        <span className="text-base font-semibold text-slate-900 dark:text-white">
                          Database Orbit {data.subscription.planName}
                        </span>
                      </div>
                      {isFreeTrial ? (
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">$0.00</span>
                          <span className="text-xs text-slate-500 dark:text-[#A8B3C5]">
                            USD (Free Trial · No Invoice or Card Charge)
                          </span>
                        </div>
                      ) : data.subscription.customPriceCents != null ? (
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-2xl font-bold text-slate-900 dark:text-white">
                            {data.subscription.customPriceCents === 0
                              ? '$0.00'
                              : formatUsd(data.subscription.customPriceCents, { showCents: true })}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-[#A8B3C5]">
                            {data.subscription.customPriceCents === 0
                              ? 'USD (Complimentary Admin Plan)'
                              : `USD / ${String(data.subscription.interval ?? 'MONTHLY').toLowerCase()}`}
                          </span>
                        </div>
                      ) : null}
                      {data.subscription.assignedNote && (
                        <p className="text-xs text-slate-700 dark:text-slate-300">
                          {data.subscription.assignedNote}
                        </p>
                      )}
                      <p className="text-xs text-slate-500 dark:text-[#A8B3C5]">
                        {isFreeTrial
                          ? `Trial period: ${
                              data.subscription.currentPeriodStart
                                ? new Date(data.subscription.currentPeriodStart).toLocaleDateString(undefined, { timeZone: 'UTC' })
                                : 'Active'
                            } – ${
                              data.subscription.currentPeriodEnd
                                ? new Date(data.subscription.currentPeriodEnd).toLocaleDateString(undefined, { timeZone: 'UTC' })
                                : 'TBD'
                            }.`
                          : data.subscription.status === 'INCOMPLETE'
                            ? 'Your custom-priced plan is ready in Billing. Complete card checkout to activate immediately.'
                            : data.subscription.currentPeriodEnd
                              ? `Active through ${new Date(data.subscription.currentPeriodEnd).toLocaleDateString()}.`
                              : 'Your custom infrastructure plan is active for this workspace.'}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {!isFreeTrial &&
                      data.subscription.status === 'INCOMPLETE' &&
                      data.subscription.customPriceCents != null &&
                      data.subscription.customPriceCents > 0 ? (
                        <Link href="/dashboard/billing?payCustom=1">
                          <Button size="md">
                            <CreditCard className="h-4 w-4" /> Pay{' '}
                            {formatUsd(data.subscription.customPriceCents, { showCents: true })} &amp; Activate
                          </Button>
                        </Link>
                      ) : (
                        <Link href="/dashboard/billing">
                          <Button size="sm" variant="outline">
                            {isFreeTrial ? 'View Trial in Billing' : 'Manage Plan in Billing'}
                          </Button>
                        </Link>
                      )}
                    </div>
                  </CardContent>
                </Card>
                );
              })()}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                    <span>Running Cloud VPS</span>
                    <Server className="h-4 w-4 text-[#3978F6]" />
                  </div>
                  <div className="text-2xl font-semibold text-slate-900 dark:text-white">{runningVps}</div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    {nonCanceled.length} total · {provisioningVps} provisioning · {stoppedVps} stopped
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                    <span>Allocated Compute</span>
                    <Cpu className="h-4 w-4 text-[#3978F6]" />
                  </div>
                  <div className="text-2xl font-semibold text-slate-900 dark:text-white">
                    {totalVcpu} vCPU · {formatRam(totalRamMb)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    {formatStorage(totalDiskGb)} SSD across {billableVps.length} active server{billableVps.length === 1 ? '' : 's'}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                    <span>
                      {data.subscription?.status === 'TRIALING'
                        ? 'Free Trial Plan'
                        : data.subscription?.status !== 'CANCELED' && data.subscription?.customPriceCents != null
                          ? 'Custom Plan'
                          : 'Monthly VPS Rate'}
                    </span>
                    <Server className="h-4 w-4 text-[#3978F6]" />
                  </div>
                  {data.subscription && data.subscription.status === 'TRIALING' ? (
                    <>
                      <div className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400">
                        Free Trial
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <StatusBadge status="TRIALING" label="No Invoice" />
                        <span className="font-mono text-slate-500 dark:text-[#A8B3C5]">
                          Ends{' '}
                          {data.subscription.currentPeriodEnd
                            ? new Date(data.subscription.currentPeriodEnd).toLocaleDateString(undefined, { timeZone: 'UTC' })
                            : 'TBD'}
                        </span>
                      </div>
                    </>
                  ) : data.subscription && data.subscription.status !== 'CANCELED' && data.subscription.customPriceCents != null ? (
                    <>
                      <div className="text-2xl font-semibold text-slate-900 dark:text-white">
                        {data.subscription.planName}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <StatusBadge
                          status={data.subscription.status}
                          label={data.subscription.status === 'INCOMPLETE' ? 'Awaiting Payment' : undefined}
                        />
                        <span className="font-mono font-semibold text-[#3978F6] dark:text-[#55A6FF]">
                          {formatUsd(data.subscription.customPriceCents, { showCents: true })}/
                          {String(data.subscription.interval ?? 'MONTHLY').toLowerCase()}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-2xl font-semibold text-slate-900 dark:text-white">
                        {formatUsd(vpsMonthlyCents, { showCents: true })}
                        <span className="text-xs font-normal text-slate-500">/mo</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                        {activeBackupCount > 0
                          ? `Includes ${activeBackupCount} active backup add-on${activeBackupCount === 1 ? '' : 's'} · `
                          : ''}
                        <Link href="/dashboard/billing" className="text-[#3978F6] hover:underline">
                          Active subscriptions &rarr;
                        </Link>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                    <span>Total Paid Spend (USD)</span>
                    <CreditCard className="h-4 w-4 text-[#3978F6]" />
                  </div>
                  <div className="text-2xl font-semibold text-slate-900 dark:text-white">
                    {formatUsd(data.spendFinalizedCents, { showCents: true })}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    <Link href="/dashboard/invoices" className="text-[#3978F6] hover:underline">
                      View invoices &amp; PDF receipts &rarr;
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Server className="h-4 w-4 text-[#3978F6]" /> Cloud VPS Health
                  </CardTitle>
                  <Link href="/dashboard/vps" className="text-xs text-[#3978F6] hover:underline">
                    Manage all &rarr;
                  </Link>
                </CardHeader>
                <CardContent>
                  {nonCanceled.length === 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-[#A8B3C5]">
                      <span>No Cloud VPS servers deployed in this workspace yet.</span>
                      <Link href="/dashboard/vps/new">
                        <Button size="sm" variant="outline">
                          <Plus className="h-3.5 w-3.5" /> Deploy Server
                        </Button>
                      </Link>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200 dark:divide-[#24344B]">
                      {nonCanceled.slice(0, 6).map((srv) => (
                        <Link
                          key={srv.id}
                          href={`/dashboard/vps/${srv.id}`}
                          className="flex items-center justify-between py-3 text-xs hover:opacity-80"
                        >
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">{srv.label}</div>
                            <div className="text-slate-500 dark:text-[#A8B3C5]">
                              {srv.plan.name} · {srv.os.name} · {srv.region.name}
                              {srv.mainIp ? ` · ${srv.mainIp}` : ''}
                            </div>
                          </div>
                          <StatusBadge status={srv.status} />
                        </Link>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[#3978F6]" /> Recent Activity
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {data.recentActivity.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-[#A8B3C5]">No activity logged yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {data.recentActivity.map((act) => (
                        <div key={act.id} className="flex items-center justify-between text-xs">
                          <span className="font-mono text-slate-700 dark:text-slate-300">{act.action}</span>
                          <span className="text-[11px] text-slate-400">
                            {new Date(act.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Recent Invoices</CardTitle>
                <Link href="/dashboard/billing" className="text-xs text-[#3978F6] hover:underline">
                  Billing console &rarr;
                </Link>
              </CardHeader>
              <CardContent>
                {data.recentInvoices.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-[#A8B3C5]">No invoices issued yet.</p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-[#24344B]">
                    {data.recentInvoices.map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between py-2.5 text-xs">
                        <span className="font-mono text-slate-800 dark:text-slate-200">{inv.number ?? inv.id}</span>
                        <div className="flex items-center gap-3">
                          <span className="font-medium text-slate-900 dark:text-white">
                            {formatUsd(inv.amountDueCents, { showCents: true })}
                          </span>
                          <StatusBadge status={inv.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        ) : null}
      </div>
    </DashboardShell>
  );
}
