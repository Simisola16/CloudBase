'use client';

import React from 'react';
import { StatusBadge } from '@cloudbase/ui';
import { AdminTableView } from '../../../components/admin-table-view';

export default function AdminDeploymentsPage() {
  return (
    <AdminTableView
      title="Database Deployments"
      subtitle="Cross-tenant overview of every provisioned database instance and its confirmed state."
      endpoint="/admin/deployments"
      columns={[
        { key: 'name', header: 'Deployment', render: (r) => <div><div className="font-medium">{r.name}</div><div className="font-mono text-xs text-slate-500">{r.engine} · {r.region}</div></div> },
        { key: 'org', header: 'Organization', render: (r) => r.organization?.name ?? '—' },
        { key: 'prov', header: 'Provider', render: (r) => r.provider?.name ?? '—' },
        { key: 'tier', header: 'Tier', render: (r) => r.tier ?? 'default' },
        { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      ]}
    />
  );
}
