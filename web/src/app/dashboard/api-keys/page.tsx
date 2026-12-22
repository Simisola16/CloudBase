'use client';

import React, { useEffect, useState } from 'react';
import { Copy, KeyRound, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { Badge, Button, DataTable, Input, Modal, StatusBadge, useToast, type Column } from '@cloudbase/ui';
import { API_KEY_SCOPES } from '@cloudbase/shared';
import { DashboardShell } from '../../../components/dashboard-shell';
import { useAuth } from '../../../components/providers';
import { apiRequest } from '../../../lib/api-client';

export default function ApiKeysPage() {
  const { activeOrg } = useAuth();
  const { notify } = useToast();
  const [keys, setKeys] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<string[]>(['databases:read', 'providers:read']);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setKeys(await apiRequest<any[]>('/api-keys'));
    } catch (err) {
      notify({ tone: 'error', title: 'Unable to load API keys', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeOrg) load();
  }, [activeOrg?.id]);

  const toggleScope = (scope: string) => {
    setScopes((prev) => (prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]));
  };

  const createKey = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ secret: string }>('/api-keys', { method: 'POST', body: { name, scopes } });
      setCreatedSecret(res.secret);
      setOpen(false);
      setName('');
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Could not generate API key', description: (err as Error).message });
    }
  };

  const revokeKey = async (id: string) => {
    try {
      await apiRequest(`/api-keys/${id}`, { method: 'DELETE' });
      notify({ tone: 'success', title: 'API key revoked' });
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Revoke failed', description: (err as Error).message });
    }
  };

  const columns: Column<any>[] = [
    { key: 'name', header: 'Name', sortable: true, sortValue: (r) => r.name, render: (r) => <span className="font-medium">{r.name}</span> },
    { key: 'prefix', header: 'Key Prefix', render: (r) => <code className="font-mono text-xs">{r.prefix}…</code> },
    { key: 'scopes', header: 'Scopes', render: (r) => <div className="flex flex-wrap gap-1">{r.scopes.map((s: string) => <Badge key={s}>{s}</Badge>)}</div> },
    { key: 'lastUsed', header: 'Last Used', render: (r) => (r.lastUsedAt ? new Date(r.lastUsedAt).toLocaleString() : 'Never') },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.revokedAt ? 'DISABLED' : 'ACTIVE'} label={r.revokedAt ? 'Revoked' : 'Active'} /> },
    {
      key: 'actions',
      header: '',
      render: (r) =>
        !r.revokedAt ? (
          <Button variant="ghost" size="sm" onClick={() => revokeKey(r.id)}>
            <Trash2 className="h-3.5 w-3.5 text-red-500" /> Revoke
          </Button>
        ) : null,
    },
  ];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">API Keys</h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
              Issue scoped organization API keys for automated infrastructure management. Secrets are shown once at creation.
            </p>
          </div>
          <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Generate API Key</Button>
        </div>

        <DataTable
          columns={columns}
          rows={keys}
          rowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No API keys generated"
          emptyDescription="Generate a scoped API key to authenticate against the Database Orbit Developer REST API."
          emptyAction={<Button onClick={() => setOpen(true)}><KeyRound className="h-4 w-4" /> Generate API Key</Button>}
        />
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Generate Scoped API Key">
        <form onSubmit={createKey} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Key name</label>
            <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="CI/CD Deployment Pipeline" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Permission scopes</label>
            <div className="grid grid-cols-2 gap-2">
              {API_KEY_SCOPES.map((s) => (
                <label key={s} className="flex items-center gap-2 rounded border border-slate-200 px-2.5 py-2 text-xs dark:border-[#24344B]">
                  <input type="checkbox" checked={scopes.includes(s)} onChange={() => toggleScope(s)} />
                  <span className="font-mono">{s}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={scopes.length === 0}>Generate Key</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(createdSecret)}
        onClose={() => setCreatedSecret(null)}
        title="Copy Your API Key Now"
        description="Database Orbit only stores a SHA-256 hash. This secret will never be displayed again."
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0" /> Store securely in your environment or secret manager.
          </div>
          <pre className="rounded border border-[#24344B] bg-[#08111F] p-3 font-mono text-xs text-white break-all">
            {createdSecret}
          </pre>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (createdSecret) navigator.clipboard?.writeText(createdSecret);
              notify({ tone: 'success', title: 'Copied to clipboard' });
            }}
          >
            <Copy className="h-3.5 w-3.5" /> Copy Secret
          </Button>
        </div>
      </Modal>
    </DashboardShell>
  );
}
