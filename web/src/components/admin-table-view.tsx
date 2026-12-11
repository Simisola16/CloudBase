'use client';

import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button, DataTable, useToast, type Column } from '@cloudbase/ui';
import { AdminShell, useAdminAccess } from './admin-shell';
import { apiRequest } from '../lib/api-client';

export function AdminTableView({
  title,
  subtitle,
  endpoint,
  columns,
  rowKey = (r: any) => r.id,
  emptyTitle = 'No records yet',
  emptyDescription = 'Records will populate as activity occurs on the platform.',
}: {
  title: string;
  subtitle: string;
  endpoint: string;
  columns: Column<any>[];
  rowKey?: (r: any) => string;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const data = await apiRequest<any>(endpoint);
      setRows(Array.isArray(data) ? data : data?.costs ?? []);
    } catch (err) {
      notify({ tone: 'error', title: `Failed to load ${title.toLowerCase()}`, description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    load();
  }, [endpoint, isAdmin]);

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">{title}</h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">{subtitle}</p>
          </div>
          <Button variant="outline" size="sm" onClick={load} loading={loading}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </div>
        <DataTable columns={columns} rows={rows} rowKey={rowKey} loading={loading} emptyTitle={emptyTitle} emptyDescription={emptyDescription} />
      </div>
    </AdminShell>
  );
}
