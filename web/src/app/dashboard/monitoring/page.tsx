'use client';

import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, DataTable, StatusBadge, useToast, type Column } from '@cloudbase/ui';
import { DashboardShell } from '../../../components/dashboard-shell';
import { useAuth } from '../../../components/providers';
import { apiRequest } from '../../../lib/api-client';

export default function MonitoringPage() {
  const { activeOrg } = useAuth();
  const { notify } = useToast();
  const [deployments, setDeployments] = useState<any[]>([]);
  const [queues, setQueues] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [d, q] = await Promise.all([apiRequest<any[]>('/monitoring/deployments'), apiRequest('/monitoring/queues')]);
      setDeployments(d);
      setQueues(q);
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load monitoring', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeOrg) load();
  }, [activeOrg?.id]);

  const columns: Column<any>[] = [
    { key: 'name', header: 'Deployment', render: (r) => <span className="font-medium">{r.name}</span> },
    { key: 'provider', header: 'Provider', render: (r) => r.provider },
    { key: 'status', header: 'Deployment State', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'phealth', header: 'Provider Health', render: (r) => <StatusBadge status={r.providerHealth} /> },
    { key: 'reconciled', header: 'Last Reconciled', render: (r) => (r.lastReconciledAt ? new Date(r.lastReconciledAt).toLocaleString() : 'Pending') },
  ];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Monitoring &amp; Observability</h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
              Reconciled deployment health, provider API availability and provisioning job queue telemetry.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={load} loading={loading}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </div>

        {queues && (
          <div className="grid gap-4 sm:grid-cols-4">
            {['QUEUED', 'PROVISIONING', 'ACTIVE', 'FAILED'].map((st) => (
              <Card key={st}>
                <CardContent>
                  <div className="text-xs text-slate-500">Jobs: {st}</div>
                  <div className="mt-1 text-2xl font-semibold">{queues.byStatus?.[st] ?? 0}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <DataTable columns={columns} rows={deployments} rowKey={(r) => r.id} loading={loading} emptyTitle="No deployments monitored" emptyDescription="Provision a database to see live health and reconciliation status." />

        {queues?.recentFailures?.length > 0 && (
          <Card>
            <CardHeader><CardTitle>Recent Provisioning Failures</CardTitle></CardHeader>
            <CardContent className="divide-y divide-slate-200 dark:divide-[#24344B] text-xs">
              {queues.recentFailures.map((j: any) => (
                <div key={j.id} className="py-2.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-mono font-medium">{j.type} · {j.errorCode ?? 'FAILED'}</div>
                    <div className="text-slate-500">{j.errorMessage}</div>
                  </div>
                  <StatusBadge status="FAILED" />
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}
