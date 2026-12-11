'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, ErrorState, Skeleton, StatusBadge } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { AdminShell, useAdminAccess } from '../../components/admin-shell';
import { apiRequest } from '../../lib/api-client';

export default function AdminOverviewPage() {
  const { isAdmin } = useAdminAccess();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      setData(await apiRequest('/admin/overview'));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    load();
  }, [isAdmin]);

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Platform Operations Overview</h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
            Live customer, subscription, MRR, deployment and provider health metrics from the control plane.
          </p>
        </div>

        {loading && !data ? (
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : data ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ['Total Customers', data.totalCustomers],
                ['Active Subscriptions', data.activeSubscriptions],
                ['Monthly Recurring Revenue', formatUsd(data.mrrCents, { showCents: true })],
                ['New Registrations (30d)', data.newRegistrations30d],
                ['Active Deployments', data.activeDeployments],
                ['Provisioning Failures (24h)', data.provisioningFailures24h],
              ].map(([label, val]) => (
                <Card key={String(label)}>
                  <CardContent>
                    <div className="text-xs text-slate-500 dark:text-[#A8B3C5]">{String(label)}</div>
                    <div className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">{String(val)}</div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader><CardTitle>Provider Integration Health</CardTitle></CardHeader>
                <CardContent className="divide-y divide-slate-200 dark:divide-[#24344B] text-xs">
                  {(data.providerHealth ?? []).map((p: any) => (
                    <div key={p.code} className="flex items-center justify-between py-2.5">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{p.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">{p.code}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={p.availability} />
                        <StatusBadge status={p.healthStatus} />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle>Recent Platform Audit Activity</CardTitle></CardHeader>
                <CardContent className="divide-y divide-slate-200 dark:divide-[#24344B] text-xs">
                  {(data.recentActivity ?? []).map((a: any) => (
                    <div key={a.id} className="flex items-center justify-between py-2">
                      <span className="font-mono text-slate-800 dark:text-slate-200">{a.action}</span>
                      <span className="text-slate-500">{new Date(a.createdAt).toLocaleString()}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </>
        ) : null}
      </div>
    </AdminShell>
  );
}
