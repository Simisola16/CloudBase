'use client';

import React, { useEffect, useState } from 'react';
import { Copy, KeyRound, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { Badge, Button, Card, CardContent, DataTable, Input, Modal, StatusBadge, useToast, type Column } from '@cloudbase/ui';
import { DashboardShell } from '../../../components/dashboard-shell';
import { useAuth } from '../../../components/providers';
import { apiRequest } from '../../../lib/api-client';

interface VpsApiPermission {
  scope: string;
  label: string;
  description: string;
}

const VPS_API_PERMISSIONS: VpsApiPermission[] = [
  {
    scope: 'databases:read',
    label: 'Read Cloud Servers',
    description: 'List Cloud VPS servers, live status, specs, and IP addresses.',
  },
  {
    scope: 'databases:write',
    label: 'Manage Power & Reinstall',
    description: 'Start, stop, reboot, rename, toggle auto-renew, or reinstall OS.',
  },
  {
    scope: 'backups:read',
    label: 'Read Snapshots & Backups',
    description: 'View server snapshots and backup history.',
  },
  {
    scope: 'backups:write',
    label: 'Manage Snapshots & Backups',
    description: 'Create and restore server snapshots.',
  },
  {
    scope: 'billing:read',
    label: 'Read Billing & Invoices',
    description: 'Fetch billing status, invoices, and PDF receipts.',
  },
];

const SCOPE_LABELS: Record<string, string> = {
  'databases:read': 'Read Cloud Servers',
  'databases:write': 'Manage Power & Reinstall',
  'databases:delete': 'Delete Servers',
  'backups:read': 'Read Snapshots',
  'backups:write': 'Manage Snapshots',
  'billing:read': 'Read Billing & Invoices',
  'storage:read': 'Read Storage',
  'storage:write': 'Manage Storage',
  'usage:read': 'Read Usage',
  'providers:read': 'Read Regions & Catalog',
};

function formatScopeLabel(scope: string): string {
  return SCOPE_LABELS[scope] ?? scope;
}

export default function ApiKeysPage() {
  const { activeOrg } = useAuth();
  const { notify } = useToast();
  const [keys, setKeys] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<string[]>(['databases:read']);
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
    if (activeOrg) void load();
  }, [activeOrg?.id]);

  const toggleScope = (scope: string) => {
    setScopes((prev) => (prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]));
  };

  const createKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await apiRequest<{ secret: string }>('/api-keys', { method: 'POST', body: { name, scopes } });
      setCreatedSecret(res.secret);
      setOpen(false);
      setName('');
      setScopes(['databases:read']);
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Could not generate API key', description: (err as Error).message });
    } finally {
      setCreating(false);
    }
  };

  const revokeKey = async (id: string) => {
    try {
      await apiRequest(`/api-keys/${id}`, { method: 'DELETE' });
      notify({ tone: 'success', title: 'API key revoked' });
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Revoke failed', description: (err as Error).message });
    }
  };

  const columns: Column<any>[] = [
    {
      key: 'name',
      header: 'Name',
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => <span className="font-medium">{r.name}</span>,
    },
    {
      key: 'prefix',
      header: 'Key Prefix',
      render: (r) => <code className="font-mono text-xs">{r.prefix}…</code>,
    },
    {
      key: 'scopes',
      header: 'Cloud VPS Permissions',
      render: (r) => (
        <div className="flex flex-wrap gap-1">
          {(r.scopes ?? []).map((s: string) => (
            <Badge key={s} tone="blue">
              {formatScopeLabel(s)}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: 'lastUsed',
      header: 'Last Used',
      render: (r) => (r.lastUsedAt ? new Date(r.lastUsedAt).toLocaleString() : 'Never'),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.revokedAt ? 'DISABLED' : 'ACTIVE'} label={r.revokedAt ? 'Revoked' : 'Active'} />,
    },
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
              Issue scoped workspace API keys to automate Cloud VPS power actions, snapshots, monitoring, and billing via the REST API.
            </p>
          </div>
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> Generate API Key
          </Button>
        </div>

        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs text-slate-600 dark:text-[#A8B3C5]">
            <span>
              Pass your key in the <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-900 dark:bg-[#16263E] dark:text-white">x-api-key</code> header when calling{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-900 dark:bg-[#16263E] dark:text-white">https://api.databaseorbit.com/v1/vps</code>.
            </span>
            <Badge tone="neutral">SHA-256 Hashed at Rest</Badge>
          </CardContent>
        </Card>

        <DataTable
          columns={columns}
          rows={keys}
          rowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No API keys generated"
          emptyDescription="Generate a scoped API key to automate your Cloud VPS servers and billing via the Database Orbit REST API."
          emptyAction={
            <Button onClick={() => setOpen(true)}>
              <KeyRound className="h-4 w-4" /> Generate API Key
            </Button>
          }
        />
      </div>

      <Modal
        open={open}
        onClose={() => !creating && setOpen(false)}
        title="Generate Cloud VPS API Key"
        description="Choose the exact permissions this key is allowed to use in your workspace."
      >
        <form onSubmit={createKey} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Key Name</label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. CI/CD Automation or Monitoring Script"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
              Cloud VPS Permissions
            </label>
            <div className="space-y-2">
              {VPS_API_PERMISSIONS.map((perm) => (
                <label
                  key={perm.scope}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 text-xs transition-colors ${
                    scopes.includes(perm.scope)
                      ? 'border-[#3978F6]/60 bg-[#3978F6]/[0.06]'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-[#24344B] dark:hover:bg-[#101D30]'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={scopes.includes(perm.scope)}
                    onChange={() => toggleScope(perm.scope)}
                  />
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{perm.label}</div>
                    <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">{perm.description}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button type="submit" loading={creating} disabled={scopes.length === 0}>
              Generate Key
            </Button>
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
