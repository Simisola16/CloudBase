'use client';

import React from 'react';
import { StatusBadge } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { AdminTableView } from '../../../components/admin-table-view';

export default function AdminInvoicesPage() {
  return (
    <AdminTableView
      title="Invoices"
      subtitle="Customer billing invoices tracked in the Cloudbase ledger."
      endpoint="/admin/invoices"
      columns={[
        { key: 'num', header: 'Invoice #', render: (r) => <span className="font-mono text-xs">{r.number ?? r.id}</span> },
        { key: 'org', header: 'Organization', render: (r) => r.organization?.name ?? '—' },
        { key: 'due', header: 'Due', render: (r) => formatUsd(r.amountDueCents, { showCents: true }) },
        { key: 'paid', header: 'Paid', render: (r) => formatUsd(r.amountPaidCents, { showCents: true }) },
        { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      ]}
    />
  );
}
