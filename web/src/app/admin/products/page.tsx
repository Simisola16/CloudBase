'use client';

import React from 'react';
import { Badge, StatusBadge } from '@cloudbase/ui';
import { AdminTableView } from '../../../components/admin-table-view';

export default function AdminProductsPage() {
  return (
    <AdminTableView
      title="Products Catalogue"
      subtitle="Manage Database Orbit products and backing provider links."
      endpoint="/admin/products"
      columns={[
        { key: 'name', header: 'Product', render: (r) => <div><div className="font-medium">{r.name}</div><div className="text-xs text-slate-500">{r.tagline}</div></div> },
        { key: 'provs', header: 'Backing Providers', render: (r) => <div className="flex flex-wrap gap-1">{(r.providerCodes ?? []).map((c: string) => <Badge key={c}>{c}</Badge>)}</div> },
        { key: 'feat', header: 'Features', render: (r) => r.features?.length ?? 0 },
        { key: 'status', header: 'Active', render: (r) => <StatusBadge status={r.isActive ? 'ACTIVE' : 'DISABLED'} /> },
      ]}
    />
  );
}
