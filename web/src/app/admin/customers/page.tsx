'use client';

import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button, DataTable, Input, Modal, StatusBadge, useToast, type Column } from '@cloudbase/ui';
import { AdminShell } from '../../../components/admin-shell';
import { apiRequest } from '../../../lib/api-client';

export default function AdminCustomersPage() {
  const { notify } = useToast();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [suspendTarget, setSuspendTarget] = useState<any>(null);
  const [reason, setReason] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      setRows(await apiRequest<any[]>('/admin/customers'));
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load customers', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const suspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget) return;
    try {
      await apiRequest(`/admin/customers/${suspendTarget.id}/suspend`, { method: 'POST', body: { reason } });
      notify({ tone: 'success', title: 'Customer suspended' });
      setSuspendTarget(null);
      setReason('');
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Suspension failed', description: (err as Error).message });
    }
  };

  const reactivate = async (id: string) => {
    try {
      await apiRequest(`/admin/customers/${id}/reactivate`, { method: 'POST', body: { reason: 'Reactivated by administrator' } });
      notify({ tone: 'success', title: 'Customer reactivated' });
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Reactivation failed', description: (err as Error).message });
    }
  };

  const columns: Column<any>[] = [
    { key: 'name', header: 'Customer', sortable: true, sortValue: (r) => r.email, render: (r) => <div><div className="font-medium">{r.name}</div><div className="text-xs text-slate-500">{r.email}</div></div> },
    { key: 'role', header: 'Role', render: (r) => <span className="font-mono text-xs">{r.role}</span> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'mfa', header: 'MFA', render: (r) => (r.mfaEnabled ? 'Yes' : 'No') },
    { key: 'created', header: 'Registered', render: (r) => new Date(r.createdAt).toLocaleDateString() },
    {
      key: 'actions',
      header: '',
      render: (r) =>
        r.status === 'SUSPENDED' ? (
          <Button variant="outline" size="sm" onClick={() => reactivate(r.id)}>Reactivate</Button>
        ) : (
          <Button variant="danger" size="sm" onClick={() => setSuspendTarget(r)}>Suspend</Button>
        ),
    },
  ];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Customers</h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">Inspect accounts, review statuses and suspend/reactivate with mandatory audit reasons.</p>
          </div>
          <Button variant="outline" size="sm" onClick={load}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
        </div>

        <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} loading={loading} />
      </div>

      <Modal open={Boolean(suspendTarget)} onClose={() => setSuspendTarget(null)} title={`Suspend ${suspendTarget?.email ?? ''}`}>
        <form onSubmit={suspend} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Mandatory audit reason</label>
            <Input required minLength={5} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Policy violation or billing delinquency…" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSuspendTarget(null)}>Cancel</Button>
            <Button type="submit" variant="danger">Confirm Suspension</Button>
          </div>
        </form>
      </Modal>
    </AdminShell>
  );
}
