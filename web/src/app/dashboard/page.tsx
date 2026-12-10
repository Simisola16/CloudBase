'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, CreditCard, Database, HardDrive, Plus, Server } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, ErrorState, Skeleton, StatusBadge } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { DashboardShell } from '../../components/dashboard-shell';
import { UsageBarChart } from '../../components/usage-chart';
import { useAuth } from '../../components/providers';
import { apiRequest } from '../../lib/api-client';

interface OverviewPayload {
  activeDeployments: number;
  totalDeployments: number;
  failedDeployments: number;
  storageGb: number;
  bucketCount: number;
  transferGbMonth: number;
  subscription: { planName: string; planCode: string; status: string; interval: string } | null;
  spendEstimatedCents: number;
  spendFinalizedCents: number;
  databaseHealth: Array<{ id: string; name: string; status: string; engine: string; region: string; provider: string }>;
  recentActivity: Array<{ id: string; action: string; resourceType: string; createdAt: string }>;
  usageSeries?: Array<{ date: string; quantity: number; estimatedCostCents: number }>;
  recentInvoices: Array<{ id: string; number: string | null; status: string; amountDueCents: number; createdAt: string }>;
}

export default function DashboardOverviewPage() {
  const { activeOrg, loading: authLoading } = useAuth();
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<OverviewPayload>('/dashboard/overview');
      setData(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeOrg) {
      load();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [activeOrg?.id, authLoading]);

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Infrastructure Overview</h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
              Live summary of deployments, storage, subscription and billing for {activeOrg?.name}.
            </p>
          </div>
          <Link href="/dashboard/databases">
            <Button size="md">
              <Plus className="h-4 w-4" /> New Deployment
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
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                    <span>Active Deployments</span>
                    <Database className="h-4 w-4 text-[#3978F6]" />
                  </div>
                  <div className="text-2xl font-semibold text-slate-900 dark:text-white">{data.activeDeployments}</div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    {data.totalDeployments} total · {data.failedDeployments} failed
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                    <span>Total Storage</span>
                    <HardDrive className="h-4 w-4 text-[#3978F6]" />
                  </div>
                  <div className="text-2xl font-semibold text-slate-900 dark:text-white">{data.storageGb} GB</div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    {data.bucketCount} R2 buckets · {data.transferGbMonth} GB transfer
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                    <span>Current Subscription</span>
                    <Server className="h-4 w-4 text-[#3978F6]" />
                  </div>
                  <div className="text-2xl font-semibold text-slate-900 dark:text-white">
                    {data.subscription?.planName ?? 'None'}
                  </div>
                  <div className="text-[11px]">
                    {data.subscription ? (
                      <StatusBadge status={data.subscription.status} />
                    ) : (
                      <Link href="/dashboard/billing" className="text-[#3978F6] hover:underline">
                        Select a plan &rarr;
                      </Link>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                    <span>Current Spend (USD)</span>
                    <CreditCard className="h-4 w-4 text-[#3978F6]" />
                  </div>
                  <div className="text-2xl font-semibold text-slate-900 dark:text-white">
                    {formatUsd(data.spendFinalizedCents, { showCents: true })}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    Estimated usage: {formatUsd(data.spendEstimatedCents, { showCents: true })}
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Database Health</CardTitle>
                  <Link href="/dashboard/databases" className="text-xs text-[#3978F6] hover:underline">
                    Manage all &rarr;
                  </Link>
                </CardHeader>
                <CardContent>
                  {data.databaseHealth.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-[#A8B3C5]">
                      No database deployments in this workspace yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-200 dark:divide-[#24344B]">
                      {data.databaseHealth.map((db) => (
                        <Link
                          key={db.id}
                          href={`/dashboard/databases/${db.id}`}
                          className="flex items-center justify-between py-3 text-xs hover:opacity-80"
                        >
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">{db.name}</div>
                            <div className="text-slate-500 dark:text-[#A8B3C5]">
                              {db.provider} · {db.engine} · {db.region}
                            </div>
                          </div>
                          <StatusBadge status={db.status} />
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
                <CardTitle>Resource Usage &amp; Estimated Daily Spend</CardTitle>
                <Link href="/dashboard/usage" className="text-xs text-[#3978F6] hover:underline">
                  Usage &amp; budgets &rarr;
                </Link>
              </CardHeader>
              <CardContent>
                <UsageBarChart series={data.usageSeries ?? []} />
              </CardContent>
            </Card>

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
