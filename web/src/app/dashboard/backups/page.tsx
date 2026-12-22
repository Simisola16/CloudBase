'use client';

import React, { useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import { Badge, Card, CardContent, DataTable, StatusBadge, useToast, type Column } from '@cloudbase/ui';
import { formatBytes } from '@cloudbase/shared';
import { DashboardShell } from '../../../components/dashboard-shell';
import { useAuth } from '../../../components/providers';
import { apiRequest } from '../../../lib/api-client';

export default function BackupsPage() {
  const { activeOrg } = useAuth();
  const { notify } = useToast();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeOrg) return;
    setLoading(true);
    apiRequest<any[]>('/backups')
      .then(setRows)
      .catch((err) => notify({ tone: 'error', title: 'Failed to load backups', description: (err as Error).message }))
      .finally(() => setLoading(false));
  }, [activeOrg?.id]);

  const columns: Column<any>[] = [
    { key: 'instance', header: 'Deployment', sortable: true, sortValue: (r) => r.instanceName ?? '', render: (r) => <span className="font-medium">{r.instanceName ?? r.instanceId}</span> },
    { key: 'type', header: 'Type', render: (r) => <Badge>{r.type}</Badge> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'size', header: 'Size', render: (r) => (r.sizeBytes ? formatBytes(r.sizeBytes) : '—') },
    { key: 'created', header: 'Requested', render: (r) => new Date(r.createdAt).toLocaleString() },
    { key: 'completed', header: 'Confirmed At', render: (r) => (r.completedAt ? new Date(r.completedAt).toLocaleString() : 'Awaiting provider') },
  ];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Backups &amp; Disaster Recovery</h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
            Backup status is updated only after confirmation from the external provider. Point-in-time recovery is
            available exclusively on providers and tiers that natively support it.
          </p>
        </div>

        <Card>
          <CardContent className="flex items-start gap-3 text-xs text-slate-600 dark:text-[#A8B3C5]">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#3978F6]" />
            <span>
              <strong>Shared responsibility:</strong> Database Orbit schedules, triggers and audits backup/restore jobs via
              each provider’s API; snapshot storage durability and physical restoration are performed by MongoDB Atlas,
              Supabase or Amazon RDS. Trigger manual snapshots or restores from each deployment’s Backups tab.
            </span>
          </CardContent>
        </Card>

        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No backups recorded"
          emptyDescription="Backups appear here once initiated on a backup-capable deployment."
        />
      </div>
    </DashboardShell>
  );
}
