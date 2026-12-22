'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent, DataTable, StatusBadge, useToast, type Column } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { AdminShell } from '../../../components/admin-shell';
import { apiRequest } from '../../../lib/api-client';

export default function AdminInfrastructureCostsPage() {
  const { notify } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/admin/infrastructure-costs')
      .then(setData)
      .catch((err) => notify({ tone: 'error', title: 'Failed to load costs', description: (err as Error).message }))
      .finally(() => setLoading(false));
  }, []);

  const columns: Column<any>[] = [
    { key: 'prov', header: 'Provider', render: (r) => r.provider?.name ?? r.providerId },
    { key: 'org', header: 'Organization', render: (r) => r.organization?.name ?? 'Platform' },
    { key: 'amt', header: 'Provider Cost', render: (r) => formatUsd(r.amountCents, { showCents: true }) },
    { key: 'src', header: 'Source', render: (r) => r.source },
    { key: 'status', header: 'Reconciliation', render: (r) => <StatusBadge status={r.reconciliationStatus} /> },
    { key: 'date', header: 'Period', render: (r) => new Date(r.periodStart).toLocaleDateString() },
  ];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Infrastructure Costs &amp; Margin</h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">Compare underlying provider costs against Database Orbit retail subscription revenue.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Card><CardContent><div className="text-xs text-slate-500">Retail Revenue</div><div className="mt-1 text-2xl font-semibold">{formatUsd(data?.summary?.retailMonthlyCents ?? 0, { showCents: true })}</div></CardContent></Card>
          <Card><CardContent><div className="text-xs text-slate-500">Provider Costs</div><div className="mt-1 text-2xl font-semibold">{formatUsd(data?.summary?.providerCostCents ?? 0, { showCents: true })}</div></CardContent></Card>
          <Card><CardContent><div className="text-xs text-slate-500">Gross Margin</div><div className="mt-1 text-2xl font-semibold">{formatUsd(data?.summary?.marginCents ?? 0, { showCents: true })} {data?.summary?.marginPercent !== null && data?.summary?.marginPercent !== undefined ? `(${data.summary.marginPercent}%)` : ''}</div></CardContent></Card>
        </div>
        <DataTable columns={columns} rows={data?.costs ?? []} rowKey={(r) => r.id} loading={loading} />
      </div>
    </AdminShell>
  );
}
