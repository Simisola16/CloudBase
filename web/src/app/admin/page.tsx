'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { HardDrive, PlugZap, RefreshCw, Server, TrendingUp, Users } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, ErrorState, Skeleton, StatusBadge, useToast } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { AdminShell, useAdminAccess } from '../../components/admin-shell';
import { apiRequest } from '../../lib/api-client';

interface VpsHealthEntry {
  code: string;
  name: string;
  category: string;
  status: string;
  availability: string;
  detail: string;
  error?: string | null;
}

interface AdminOverviewData {
  totalCustomers: number;
  activeSubscriptions: number;
  mrrCents: number;
  subscriptionMrrCents?: number;
  newRegistrations30d: number;
  vpsSummary?: {
    active: number;
    provisioning: number;
    stopped: number;
    suspended: number;
    failed: number;
    pendingPayment: number;
    total: number;
    activePublicPlans: number;
    monthlyRecurringCents: number;
    estimatedMonthlyCostCents: number;
    marginCents: number;
    provisioningFailures24h: number;
  };
  vpsInfrastructureHealth?: VpsHealthEntry[];
  recentActivity?: Array<{ id: string; action: string; createdAt: string }>;
}

export default function AdminOverviewPage() {
  const { isAdmin } = useAdminAccess();
  const { notify } = useToast();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [testingContabo, setTestingContabo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      setData(await apiRequest<AdminOverviewData>('/admin/overview'));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    void load();
  }, [isAdmin]);

  const handleTestContabo = async () => {
    setTestingContabo(true);
    try {
      const res = await apiRequest<{ status: string; accountName?: string | null; error?: string | null }>(
        '/admin/vps/test-connection',
        { method: 'POST' },
      );
      notify({
        tone: res.status === 'HEALTHY' ? 'success' : 'error',
        title: res.status === 'HEALTHY' ? 'Contabo VPS API Healthy' : `Contabo Check: ${res.status}`,
        description: res.accountName || res.error || undefined,
      });
      await load();
    } catch (err) {
      notify({ tone: 'error', title: 'Connection test failed', description: (err as Error).message });
    } finally {
      setTestingContabo(false);
    }
  };

  const vps = data?.vpsSummary;

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Platform Operations Overview</h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
              Live customers, Cloud VPS fleet, recurring revenue, and VPS infrastructure health across Database Orbit.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" loading={loading} onClick={() => void load()}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            <Link href="/admin/vps">
              <Button size="sm">
                <HardDrive className="h-3.5 w-3.5" /> Manage VPS Fleet
              </Button>
            </Link>
          </div>
        </div>

        {loading && !data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : data ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Card>
                <CardContent className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                    <span>Total Customers</span>
                    <Users className="h-4 w-4 text-[#3978F6]" />
                  </div>
                  <div className="text-2xl font-semibold text-slate-900 dark:text-white">{data.totalCustomers}</div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    +{data.newRegistrations30d} new registrations (30d)
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                    <span>Active Cloud VPS</span>
                    <Server className="h-4 w-4 text-[#3978F6]" />
                  </div>
                  <div className="text-2xl font-semibold text-slate-900 dark:text-white">{vps?.active ?? 0}</div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    {vps?.total ?? 0} total · {vps?.provisioning ?? 0} provisioning · {vps?.stopped ?? 0} stopped · {vps?.suspended ?? 0} suspended
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                    <span>Monthly Recurring Revenue</span>
                    <TrendingUp className="h-4 w-4 text-emerald-500" />
                  </div>
                  <div className="text-2xl font-semibold text-slate-900 dark:text-white">
                    {formatUsd(data.mrrCents, { showCents: true })}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    VPS: {formatUsd(vps?.monthlyRecurringCents ?? 0, { showCents: true })}/mo · Plans:{' '}
                    {formatUsd(data.subscriptionMrrCents ?? 0, { showCents: true })}/mo
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-1">
                  <div className="text-xs text-slate-500 dark:text-[#A8B3C5]">Est. Monthly VPS Profit Margin</div>
                  <div className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400">
                    {formatUsd(vps?.marginCents ?? 0, { showCents: true })}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    Est. wholesale cost: {formatUsd(vps?.estimatedMonthlyCostCents ?? 0, { showCents: true })}/mo
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-1">
                  <div className="text-xs text-slate-500 dark:text-[#A8B3C5]">Active Custom Subscriptions</div>
                  <div className="text-2xl font-semibold text-slate-900 dark:text-white">{data.activeSubscriptions}</div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    <Link href="/admin/subscriptions" className="text-[#3978F6] hover:underline">
                      Assign or manage custom USD plans &rarr;
                    </Link>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-1">
                  <div className="text-xs text-slate-500 dark:text-[#A8B3C5]">VPS Provisioning Issues (24h)</div>
                  <div className="text-2xl font-semibold text-slate-900 dark:text-white">
                    {vps?.provisioningFailures24h ?? 0}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    {vps?.failed ?? 0} failed total · {vps?.pendingPayment ?? 0} awaiting payment
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle>VPS Infrastructure Health</CardTitle>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                      Live upstream Contabo API, VPS catalog, PayPal billing, email &amp; control plane.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" loading={testingContabo} onClick={() => void handleTestContabo()}>
                      <PlugZap className="h-3.5 w-3.5" /> Test Contabo
                    </Button>
                    <Link href="/admin/vps" className="text-xs font-medium text-[#3978F6] hover:underline">
                      VPS Console &rarr;
                    </Link>
                  </div>
                </CardHeader>
                <CardContent className="divide-y divide-slate-200 dark:divide-[#24344B] text-xs">
                  {(data.vpsInfrastructureHealth ?? []).map((svc) => (
                    <div key={svc.code} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">{svc.name}</span>
                          <Badge tone="neutral">{svc.category}</Badge>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">{svc.detail}</div>
                        {svc.error && <div className="mt-0.5 text-[11px] text-red-500">{svc.error}</div>}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <StatusBadge status={svc.availability} />
                        <StatusBadge status={svc.status} />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Recent Platform Audit Activity</CardTitle>
                  <Link href="/admin/audit-logs" className="text-xs font-medium text-[#3978F6] hover:underline">
                    View all &rarr;
                  </Link>
                </CardHeader>
                <CardContent className="divide-y divide-slate-200 dark:divide-[#24344B] text-xs">
                  {(data.recentActivity ?? []).length === 0 ? (
                    <p className="py-4 text-slate-500 dark:text-[#A8B3C5]">No recent audit events recorded.</p>
                  ) : (
                    (data.recentActivity ?? []).map((a) => (
                      <div key={a.id} className="flex items-center justify-between gap-3 py-2">
                        <span className="truncate font-mono text-slate-800 dark:text-slate-200">{a.action}</span>
                        <span className="shrink-0 text-slate-500">{new Date(a.createdAt).toLocaleString()}</span>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        ) : null}
      </div>
    </AdminShell>
  );
}
