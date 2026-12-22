'use client';

import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Badge, Button, Card, CardContent, ErrorState, Skeleton, StatusBadge } from '@cloudbase/ui';
import { PublicShell } from '../../components/public-shell';
import { apiRequest } from '../../lib/api-client';

interface StatusComponent {
  key: string;
  name: string;
  status: string;
  message?: string;
  lastCheckedAt: string | null;
}

interface StatusIncident {
  id: string;
  title: string;
  body: string;
  status: string;
  impact: string;
  startedAt: string;
  resolvedAt?: string | null;
}

interface PublicStatusPayload {
  overall: string;
  checkedAt: string;
  components: StatusComponent[];
  incidents: StatusIncident[];
  scheduledMaintenance: StatusIncident[];
  recentlyResolved: StatusIncident[];
}

export default function StatusPage() {
  const [data, setData] = useState<PublicStatusPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<PublicStatusPayload>('/monitoring/status');
      setData(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <PublicShell>
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <Badge tone="blue">Live Telemetry</Badge>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">System Status</h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
              Real-time status reported by the Database Orbit control plane and configured provider integrations. No uptime
              percentages are fabricated.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={load} loading={loading}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </div>

        {loading && !data ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : error ? (
          <ErrorState title="Status endpoint unreachable" message={error} onRetry={load} />
        ) : data ? (
          <>
            <Card>
              <CardContent className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">Platform Status</div>
                  <div className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">
                    {data.overall.replace(/_/g, ' ')}
                  </div>
                </div>
                <div className="text-right space-y-1">
                  <StatusBadge status={data.overall} />
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    Checked {new Date(data.checkedAt).toLocaleString()}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <div className="divide-y divide-slate-200 dark:divide-[#24344B]">
                {data.components.map((comp) => (
                  <div key={comp.key} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div>
                      <div className="text-sm font-medium text-slate-900 dark:text-white">{comp.name}</div>
                      {comp.message && <p className="mt-0.5 text-xs text-slate-500 dark:text-[#A8B3C5]">{comp.message}</p>}
                    </div>
                    <StatusBadge status={comp.status} />
                  </div>
                ))}
              </div>
            </Card>

            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Active Incidents &amp; Maintenance</h2>
              {data.incidents.length === 0 && data.scheduledMaintenance.length === 0 ? (
                <Card>
                  <CardContent className="text-xs text-slate-600 dark:text-[#A8B3C5]">
                    No active incidents or scheduled maintenance windows reported.
                  </CardContent>
                </Card>
              ) : (
                [...data.incidents, ...data.scheduledMaintenance].map((inc) => (
                  <Card key={inc.id}>
                    <CardContent className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{inc.title}</h3>
                        <StatusBadge status={inc.impact} label={inc.status} />
                      </div>
                      <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">{inc.body}</p>
                      <div className="text-[11px] text-slate-400">Started {new Date(inc.startedAt).toLocaleString()}</div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </>
        ) : null}
      </div>
    </PublicShell>
  );
}
