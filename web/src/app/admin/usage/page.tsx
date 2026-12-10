'use client';

import React from 'react';
import { formatUsd } from '@cloudbase/shared';
import { AdminTableView } from '../../../components/admin-table-view';

export default function AdminUsagePage() {
  return (
    <AdminTableView
      title="Platform Usage Metering"
      subtitle="Aggregated daily and monthly resource consumption across organizations."
      endpoint="/admin/usage"
      columns={[
        { key: 'org', header: 'Organization', render: (r) => r.organization?.name ?? '—' },
        { key: 'type', header: 'Metric', render: (r) => <span className="font-mono text-xs">{r.usageType}</span> },
        { key: 'qty', header: 'Quantity', render: (r) => `${r.quantity} ${r.unit}` },
        { key: 'est', header: 'Estimated', render: (r) => formatUsd(r.estimatedCostCents, { showCents: true }) },
        { key: 'fin', header: 'Finalized', render: (r) => formatUsd(r.finalizedCostCents, { showCents: true }) },
      ]}
    />
  );
}
