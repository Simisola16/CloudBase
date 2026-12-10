'use client';

import React from 'react';
import { Badge } from '@cloudbase/ui';
import { AdminTableView } from '../../../components/admin-table-view';

export default function AdminAuditLogsPage() {
  return (
    <AdminTableView
      title="Immutable Audit Logs"
      subtitle="Complete security and operational trail of sensitive user, API key and administrative actions."
      endpoint="/admin/audit-logs"
      columns={[
        { key: 'action', header: 'Action', render: (r) => <span className="font-mono text-xs font-medium">{r.action}</span> },
        { key: 'res', header: 'Resource', render: (r) => <span className="text-xs">{r.resourceType} {r.resourceId ? `(${r.resourceId.slice(0, 10)})` : ''}</span> },
        { key: 'actor', header: 'Actor Type', render: (r) => <Badge>{r.actorType}</Badge> },
        { key: 'reason', header: 'Reason', render: (r) => r.reason ?? '—' },
        { key: 'date', header: 'Timestamp', render: (r) => new Date(r.createdAt).toLocaleString() },
      ]}
    />
  );
}
