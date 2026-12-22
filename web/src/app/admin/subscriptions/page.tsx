'use client';

import React from 'react';
import { StatusBadge } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { AdminTableView } from '../../../components/admin-table-view';

export default function AdminSubscriptionsPage() {
  return (
    <AdminTableView
      title="Subscriptions"
      subtitle="Customer organization USD subscriptions synced with the billing engine."
      endpoint="/admin/subscriptions"
      columns={[
        { key: 'org', header: 'Organization', render: (r) => r.organization?.name ?? '—' },
        { key: 'plan', header: 'Plan', render: (r) => r.plan?.name ?? '—' },
        { key: 'int', header: 'Interval', render: (r) => r.interval },
        { key: 'price', header: 'Monthly Base', render: (r) => (r.plan?.monthlyPriceCents != null ? formatUsd(r.plan.monthlyPriceCents) : 'Custom') },
        { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      ]}
    />
  );
}
