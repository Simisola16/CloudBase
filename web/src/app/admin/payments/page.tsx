'use client';

import React from 'react';
import { StatusBadge } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { AdminTableView } from '../../../components/admin-table-view';

export default function AdminPaymentsPage() {
  return (
    <AdminTableView
      title="Payments"
      subtitle="Flutterwave USD payment attempts, successes, failures and refunds."
      endpoint="/admin/payments"
      columns={[
        { key: 'org', header: 'Organization', render: (r) => r.organization?.name ?? '—' },
        { key: 'amt', header: 'Amount (USD)', render: (r) => formatUsd(r.amountCents, { showCents: true }) },
        { key: 'ref', header: 'Refunded', render: (r) => formatUsd(r.refundedCents, { showCents: true }) },
        { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        { key: 'date', header: 'Date', render: (r) => new Date(r.createdAt).toLocaleString() },
      ]}
    />
  );
}
