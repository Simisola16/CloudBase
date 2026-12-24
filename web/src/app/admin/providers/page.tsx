'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, PlugZap } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, StatusBadge, useToast } from '@cloudbase/ui';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { apiRequest } from '../../../lib/api-client';

export default function AdminProvidersPage() {
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();
  const [providers, setProviders] = useState<any[]>([]);
  const [testing, setTesting] = useState<string | null>(null);
  const [showLegacy, setShowLegacy] = useState(false);

  const load = async () => {
    if (!isAdmin) return;
    try {
      setProviders(await apiRequest<any[]>('/admin/providers'));
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load infrastructure nodes', description: (err as Error).message });
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    load();
  }, [isAdmin]);

  const toggleEnabled = async (code: string, isEnabled: boolean) => {
    try {
      await apiRequest(`/admin/providers/${code}`, { method: 'PATCH', body: { isEnabled: !isEnabled } });
      notify({ tone: 'success', title: `Node ${!isEnabled ? 'enabled' : 'disabled'}` });
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Update failed', description: (err as Error).message });
    }
  };

  const testConnection = async (code: string) => {
    setTesting(code);
    try {
      const res = await apiRequest<{ status: string; latencyMs?: number; message?: string }>(`/admin/providers/${code}/test`, { method: 'POST' });
      notify({
        tone: res.status === 'HEALTHY' ? 'success' : 'error',
        title: `${res.status}`,
        description: res.message || (res.latencyMs ? `Verified live in ${res.latencyMs}ms` : undefined),
      });
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Connection test failed', description: (err as Error).message });
    } finally {
      setTesting(null);
    }
  };

  const primaryProviders = providers.filter((p) => p.code === 'orbit-cloud' || p.isEnabled);
  const legacyProviders = providers.filter((p) => p.code !== 'orbit-cloud' && !p.isEnabled);

  const renderCard = (p: any) => (
    <Card key={p.code}>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>{p.name}</CardTitle>
          <div className="font-mono text-[11px] text-slate-500">{p.code} · {p.kind}</div>
        </div>
        <div className="flex gap-1.5">
          <StatusBadge status={p.availability} />
          <StatusBadge status={p.healthStatus} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {(p.regions ?? []).map((r: any) => (
            <Badge key={r.code}>{r.code}</Badge>
          ))}
        </div>
        <div className="space-y-1 text-slate-600 dark:text-[#A8B3C5]">
          <div>Credential source: <strong className="text-slate-900 dark:text-white">{p.credentialSource ?? 'None (awaiting credentials)'}</strong></div>
          <div>Active instances: {p._count?.databaseInstances ?? 0} · Buckets: {p._count?.storageBuckets ?? 0}</div>
          {p.lastHealthError && <div className="text-red-500">Last error: {p.lastHealthError}</div>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={p.isEnabled ? 'outline' : 'primary'} onClick={() => toggleEnabled(p.code, p.isEnabled)}>
            <CheckCircle2 className="h-3.5 w-3.5" /> {p.isEnabled ? 'Disable' : 'Enable'}
          </Button>
          <Button size="sm" variant="secondary" loading={testing === p.code} onClick={() => testConnection(p.code)}>
            <PlugZap className="h-3.5 w-3.5" /> Test Connection
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Infrastructure Management</h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
            Control active database nodes, test live server connectivity, inspect regions, and monitor node health.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {primaryProviders.map(renderCard)}
        </div>

        {legacyProviders.length > 0 && (
          <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-[#24344B]">
            <button
              type="button"
              onClick={() => setShowLegacy((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white"
            >
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showLegacy ? 'rotate-180' : ''}`} />
              {showLegacy ? 'Hide' : 'Show'} disabled external cloud connectors ({legacyProviders.length})
            </button>
            {showLegacy && (
              <div className="grid gap-5 md:grid-cols-2">
                {legacyProviders.map(renderCard)}
              </div>
            )}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
