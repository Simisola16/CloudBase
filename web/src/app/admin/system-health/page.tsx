'use client';

import React, { useEffect, useState } from 'react';
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, StatusBadge, Textarea, useToast } from '@cloudbase/ui';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { apiRequest } from '../../../lib/api-client';

export default function AdminSystemHealthPage() {
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();
  const [health, setHealth] = useState<any>(null);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [impact, setImpact] = useState('DEGRADED_PERFORMANCE');

  const load = async () => {
    if (!isAdmin) return;
    try {
      const [h, inc] = await Promise.all([apiRequest('/admin/system-health'), apiRequest<any[]>('/admin/incidents')]);
      setHealth(h);
      setIncidents(inc);
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load system health', description: (err as Error).message });
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    load();
  }, [isAdmin]);

  const createIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/incidents', { method: 'POST', body: { title, body, impact, status: 'INVESTIGATING' } });
      setTitle('');
      setBody('');
      notify({ tone: 'success', title: 'Status incident published' });
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Could not publish incident', description: (err as Error).message });
    }
  };

  const resolveIncident = async (id: string) => {
    await apiRequest(`/admin/incidents/${id}`, { method: 'PATCH', body: { status: 'RESOLVED', message: 'Issue resolved.' } });
    load();
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">System Health &amp; Status Incidents</h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">Monitor control-plane dependencies, queues, config flags and publish public status updates.</p>
        </div>

        {health && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card><CardContent><div className="text-xs text-slate-500">PostgreSQL Control Plane</div><div className="mt-2"><StatusBadge status={health.database === 'up' ? 'OPERATIONAL' : 'MAJOR_OUTAGE'} /></div></CardContent></Card>
            <Card><CardContent><div className="text-xs text-slate-500">Redis / BullMQ Queue</div><div className="mt-2"><StatusBadge status={health.redis?.status === 'up' ? 'OPERATIONAL' : health.redis?.status === 'unconfigured' ? 'NOT_CONFIGURED' : 'DEGRADED_PERFORMANCE'} /></div></CardContent></Card>
            <Card><CardContent><div className="text-xs text-slate-500">PayPal Billing (USD{health.configFlags?.paypalMode ? ` · ${health.configFlags.paypalMode}` : ''})</div><div className="mt-2"><StatusBadge status={health.configFlags?.isPayPalConfigured ? 'OPERATIONAL' : 'NOT_CONFIGURED'} /></div></CardContent></Card>
            <Card><CardContent><div className="text-xs text-slate-500">Failed Provisioning Jobs</div><div className="mt-1 text-2xl font-semibold">{health.failedJobs}</div></CardContent></Card>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Publish Public Status Incident</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={createIncident} className="space-y-3">
                <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Incident title" />
                <Select value={impact} onChange={(e) => setImpact(e.target.value)}>
                  <option value="DEGRADED_PERFORMANCE">Degraded Performance</option>
                  <option value="PARTIAL_OUTAGE">Partial Outage</option>
                  <option value="MAJOR_OUTAGE">Major Outage</option>
                  <option value="UNDER_MAINTENANCE">Scheduled Maintenance</option>
                </Select>
                <Textarea required value={body} onChange={(e) => setBody(e.target.value)} placeholder="Customer-facing status update…" />
                <Button type="submit" size="sm">Publish Incident</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Incident History</CardTitle></CardHeader>
            <CardContent className="divide-y divide-slate-200 dark:divide-[#24344B] text-xs">
              {incidents.length === 0 ? (
                <p className="text-slate-500">No incidents recorded.</p>
              ) : (
                incidents.map((inc) => (
                  <div key={inc.id} className="flex items-center justify-between py-2.5 gap-3">
                    <div>
                      <div className="font-semibold">{inc.title}</div>
                      <div className="text-slate-500">{inc.status} · {new Date(inc.startedAt).toLocaleString()}</div>
                    </div>
                    {inc.status !== 'RESOLVED' && (
                      <Button variant="outline" size="sm" onClick={() => resolveIncident(inc.id)}>Resolve</Button>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}
