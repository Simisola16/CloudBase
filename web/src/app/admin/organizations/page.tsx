'use client';

import React from 'react';
import { StatusBadge } from '@cloudbase/ui';
import { AdminTableView } from '../../../components/admin-table-view';

export default function AdminOrganizationsPage() {
  return (
    <AdminTableView
      title="Organizations"
      subtitle="All tenant workspaces across the Database Orbit control plane."
      endpoint="/admin/organizations"
      columns={[
        { key: 'name', header: 'Organization', render: (r) => <div><div className="font-medium">{r.name}</div><div className="font-mono text-xs text-slate-500">{r.slug}</div></div> },
        { key: 'owner', header: 'Owner', render: (r) => r.owner?.email ?? '—' },
        { key: 'members', header: 'Members', render: (r) => r._count?.members ?? 0 },
        { key: 'dbs', header: 'Deployments', render: (r) => r._count?.databaseInstances ?? 0 },
        { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      ]}
    />
  );
}
