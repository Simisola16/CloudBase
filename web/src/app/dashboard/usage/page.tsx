'use client';

import React, { useEffect, useState } from 'react';
import { Button, Card, CardContent, CardHeader, CardTitle, DataTable, Input, StatusBadge, useToast, type Column } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { DashboardShell } from '../../../components/dashboard-shell';
import { useAuth } from '../../../components/providers';
import { apiRequest } from '../../../lib/api-client';

export default function UsagePage() {
  const { activeOrg } = useAuth();
  const { notify } = useToast();
  const [period, setPeriod] = useState<'daily' | 'monthly'>('monthly');
  const [summary, setSummary] = useState<any>(null);
  const [records, setRecords] = useState<any[]>([]);
  const [budgetUsd, setBudgetUsd] = useState('');
  const [threshold, setThreshold] = useState('80');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [s, r] = await Promise.all([apiRequest(`/usage/summary?period=${period}`), apiRequest<any[]>('/usage')]);
      setSummary(s);
      setRecords(r);
      if (s?.budget?.monthlyBudgetCents) setBudgetUsd(String(s.budget.monthlyBudgetCents / 100));
      if (s?.budget?.thresholdPercent) setThreshold(String(s.budget.thresholdPercent));
    } catch (err) {
      notify({ tone: 'error', title: 'Unable to load usage', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeOrg) load();
  }, [activeOrg?.id, period]);

  const saveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/usage/budget', {
        method: 'PUT',
        body: {
          monthlyBudgetCents: budgetUsd ? Math.round(Number(budgetUsd) * 100) : null,
          thresholdPercent: Number(threshold) || 80,
        },
      });
      notify({ tone: 'success', title: 'Budget alert saved' });
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Could not save budget', description: (err as Error).message });
    }
  };

  const columns: Column<any>[] = [
    { key: 'type', header: 'Usage Type', render: (r) => <span className="font-mono text-xs">{r.usageType}</span> },
    { key: 'qty', header: 'Quantity', render: (r) => `${r.quantity} ${r.unit}` },
    { key: 'cost', header: 'Estimated Cost', render: (r) => formatUsd(r.estimatedCostCents, { showCents: true }) },
    { key: 'source', header: 'Source', render: (r) => r.source },
    { key: 'status', header: 'Reconciliation', render: (r) => <StatusBadge status={r.reconciliationStatus} /> },
    { key: 'date', header: 'Recorded', render: (r) => new Date(r.recordedAt).toLocaleString() },
  ];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Usage Metering &amp; Budgets</h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
              Estimated mid-period usage is displayed separately from finalized invoice totals.
            </p>
          </div>
          <div className="flex gap-1.5">
            <Button variant={period === 'daily' ? 'primary' : 'outline'} size="sm" onClick={() => setPeriod('daily')}>Daily</Button>
            <Button variant={period === 'monthly' ? 'primary' : 'outline'} size="sm" onClick={() => setPeriod('monthly')}>Monthly</Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <Card><CardContent><div className="text-xs text-slate-500">Estimated Usage Charges</div><div className="mt-1 text-2xl font-semibold">{formatUsd(summary?.totals?.estimatedCents ?? 0, { showCents: true })}</div></CardContent></Card>
          <Card><CardContent><div className="text-xs text-slate-500">Finalized Usage Charges</div><div className="mt-1 text-2xl font-semibold">{formatUsd(summary?.totals?.finalizedCents ?? 0, { showCents: true })}</div></CardContent></Card>
          <Card><CardContent><div className="text-xs text-slate-500">Active Instances</div><div className="mt-1 text-2xl font-semibold">{summary?.current?.instances ?? 0}</div></CardContent></Card>
          <Card><CardContent><div className="text-xs text-slate-500">Storage / Transfer</div><div className="mt-1 text-lg font-semibold">{summary?.current?.storageGb ?? 0} GB / {summary?.current?.transferGb ?? 0} GB</div></CardContent></Card>
        </div>

        <Card>
          <CardHeader><CardTitle>Monthly Budget Alert (USD)</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={saveBudget} className="flex flex-wrap items-end gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-500">Monthly budget (USD)</label>
                <Input type="number" step="1" min="0" value={budgetUsd} onChange={(e) => setBudgetUsd(e.target.value)} placeholder="500" className="w-40" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-500">Alert threshold (%)</label>
                <Input type="number" min="10" max="100" value={threshold} onChange={(e) => setThreshold(e.target.value)} className="w-28" />
              </div>
              <Button type="submit" size="md">Save Budget</Button>
            </form>
          </CardContent>
        </Card>

        <DataTable columns={columns} rows={records} rowKey={(r) => r.id} loading={loading} emptyTitle="No metered usage records" emptyDescription="Usage records are created hourly for active deployments and storage buckets." />
      </div>
    </DashboardShell>
  );
}
