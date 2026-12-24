'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertCircle,
  Check,
  Database,
  History,
  LayoutGrid,
  List,
  Plug,
  Plus,
  Settings2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  DataTable,
  EmptyState,
  Input,
  Modal,
  Select,
  Skeleton,
  StatusBadge,
  useToast,
  type Column,
} from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { DashboardShell } from './dashboard-shell';
import { ConnectDatabaseModal } from './connect-modal';
import { useAuth } from './providers';
import { apiRequest } from '../lib/api-client';

interface DatabaseRow {
  id: string;
  name: string;
  provider: { code: string; name: string };
  engine: string;
  region: string;
  regionDisplayName: string;
  tier: string | null;
  status: string;
  storageGb: number | null;
  host?: string | null;
  port?: number | null;
  highAvailability: boolean;
  estimatedMonthlyCostCents?: number | null;
  createdAt: string;
}

interface ProviderOption {
  code: string;
  name: string;
  kind: string;
  isEnabled?: boolean;
  availability: string;
  engines: string[];
  regions: Array<{ code: string; displayName: string }>;
}

/**
 * Cluster Cards + Table view paired with a 3-step Deployment Creation Wizard and Connect Modal.
 */
export function DatabasesView({
  title,
  subtitle,
  providerFilter,
  engineFilter,
}: {
  title: string;
  subtitle: string;
  providerFilter?: string;
  engineFilter?: string;
}) {
  const router = useRouter();
  const { activeOrg } = useAuth();
  const { notify } = useToast();
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [rows, setRows] = useState<DatabaseRow[]>([]);
  const [providers, setProviders] = useState<ProviderOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [connectTarget, setConnectTarget] = useState<DatabaseRow | null>(null);

  const [providerCode, setProviderCode] = useState(providerFilter ?? 'orbit-cloud');
  const [engine, setEngine] = useState(engineFilter ?? 'POSTGRESQL');
  const [region, setRegion] = useState('us-central');
  const [name, setName] = useState('');
  const [storageGb, setStorageGb] = useState('10');
  const [highAvailability, setHighAvailability] = useState(false);
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (providerFilter) qs.set('provider', providerFilter);
      if (engineFilter) qs.set('engine', engineFilter);
      const q = qs.toString() ? `?${qs.toString()}` : '';
      const [dbs, provs] = await Promise.all([
        apiRequest<DatabaseRow[]>(`/databases${q}`),
        apiRequest<ProviderOption[]>('/providers'),
      ]);
      setRows(dbs);
      const allDbProvs = provs.filter((p) => p.kind === 'DATABASE');
      const primaryProvs = allDbProvs.filter((p) => p.code === 'orbit-cloud');
      const visibleProvs = providerFilter
        ? allDbProvs.filter((p) => p.code === providerFilter)
        : primaryProvs.length > 0
          ? primaryProvs
          : allDbProvs.filter((p) => p.isEnabled || p.availability === 'AVAILABLE');
      setProviders(visibleProvs);
      const initial =
        visibleProvs.find((p) => p.code === (providerFilter ?? providerCode)) ??
        visibleProvs.find((p) => p.code === 'orbit-cloud') ??
        visibleProvs[0];
      if (initial) {
        setProviderCode(initial.code);
        const preferredEngine = engineFilter && initial.engines.includes(engineFilter) ? engineFilter : initial.engines[0];
        setEngine(preferredEngine ?? 'POSTGRESQL');
        setRegion(initial.regions[0]?.code ?? 'us-central');
      }
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load deployments', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeOrg) load();
  }, [activeOrg?.id, providerFilter, engineFilter]);

  const selectedProvider = providers.find((p) => p.code === providerCode);
  const providerAvailable = selectedProvider?.availability === 'AVAILABLE';

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await apiRequest<{ instance: DatabaseRow; job: { id: string } }>('/databases', {
        method: 'POST',
        headers: { 'Idempotency-Key': `ui-${name}-${Date.now()}` },
        body: {
          provider: providerCode,
          name,
          engine,
          region,
          storageGb: Number(storageGb) || undefined,
          highAvailability,
        },
      });
      notify({ tone: 'success', title: 'Provisioning queued', description: `Job ${res.job.id} created for ${res.instance.name}.` });
      setCreateOpen(false);
      setWizardStep(1);
      setName('');
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Provisioning rejected', description: (err as Error).message });
    } finally {
      setCreating(false);
    }
  };

  const columns: Column<DatabaseRow>[] = [
    {
      key: 'name',
      header: 'Cluster / Deployment',
      sortable: true,
      sortValue: (r) => r.name,
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-white">{r.name}</div>
          <div className="font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">{r.engine}</div>
        </div>
      ),
    },
    { key: 'provider', header: 'Provider', sortable: true, sortValue: (r) => r.provider.name, render: (r) => r.provider.name },
    { key: 'region', header: 'Region', render: (r) => r.regionDisplayName },
    { key: 'tier', header: 'Tier', render: (r) => <Badge tone="blue">{r.tier ?? 'default'}</Badge> },
    { key: 'status', header: 'Status', sortable: true, sortValue: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: '',
      render: (r) => (
        <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="primary" onClick={() => setConnectTarget(r)}>Connect</Button>
          <Button size="sm" variant="outline" onClick={() => router.push(`/dashboard/databases/${r.id}`)}>Manage</Button>
        </div>
      ),
    },
  ];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 dark:border-[#24344B] dark:bg-[#101D30]">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-label="Cluster cards view"
                className={`rounded px-2.5 py-1.5 text-xs ${viewMode === 'cards' ? 'bg-[#3978F6] text-white' : 'text-slate-500'}`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                className={`rounded px-2.5 py-1.5 text-xs ${viewMode === 'table' ? 'bg-[#3978F6] text-white' : 'text-slate-500'}`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
            <Button onClick={() => { setWizardStep(1); setCreateOpen(true); }}>
              <Plus className="h-4 w-4" /> Build a Deployment
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
          </div>
        ) : viewMode === 'cards' ? (
          rows.length === 0 ? (
            <EmptyState
              icon={<Database className="h-5 w-5" />}
              title="No database deployments yet"
              description="Launch a dedicated PostgreSQL, MySQL, or MongoDB database on Database Orbit in seconds."
              action={<Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> Build a Deployment</Button>}
            />
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              {rows.map((db) => (
                <Card key={db.id} className="overflow-hidden transition-colors hover:border-[#3978F6]/70">
                  <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4 dark:border-[#24344B] dark:bg-[#0C1728]">
                    <div>
                      <div className="flex items-center gap-2">
                        <Link href={`/dashboard/databases/${db.id}`} className="text-base font-semibold text-slate-900 hover:text-[#3978F6] dark:text-white dark:hover:text-[#55A6FF]">
                          {db.name}
                        </Link>
                        <Badge tone="blue">{db.tier ?? 'default'}</Badge>
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                        {db.provider.name} · {db.engine} · {db.regionDisplayName}
                      </div>
                    </div>
                    <StatusBadge status={db.status} />
                  </div>

                  <CardContent className="space-y-4 p-5">
                    <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-xs dark:border-[#24344B] dark:bg-[#08111F]">
                      <div>
                        <div className="text-[10px] uppercase text-slate-400">Storage</div>
                        <div className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-white">{db.storageGb ?? '—'} GB</div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-slate-400">Availability</div>
                        <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">{db.highAvailability ? 'Multi-AZ / HA' : 'Standard'}</div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-slate-400">Est. Cost</div>
                        <div className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-white">
                          {db.estimatedMonthlyCostCents ? `${formatUsd(db.estimatedMonthlyCostCents)}/mo` : 'Plan Included'}
                        </div>
                      </div>
                    </div>

                    {/* Atlas-style Primary Action Footer */}
                    <div className="flex flex-wrap items-center gap-2">
                      <Button size="sm" onClick={() => setConnectTarget(db)}>
                        <Plug className="h-3.5 w-3.5" /> Connect
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => router.push(`/dashboard/databases/${db.id}`)}>
                        <Activity className="h-3.5 w-3.5" /> Metrics
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => router.push(`/dashboard/databases/${db.id}`)}>
                        <History className="h-3.5 w-3.5" /> Backups
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => router.push(`/dashboard/databases/${db.id}`)}>
                        <Settings2 className="h-3.5 w-3.5" /> Configure
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )
        ) : (
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(r) => r.id}
            searchPlaceholder="Filter deployments by name, provider or region…"
            onRowClick={(row) => router.push(`/dashboard/databases/${row.id}`)}
          />
        )}
      </div>

      {/* CloudClusters-Style 3-Step Deployment Wizard Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Deploy Managed Database"
        description="Step through provider selection, region sizing and review before queueing provisioning."
        maxWidthClassName="max-w-xl"
      >
        <form onSubmit={handleCreate} className="space-y-5">
          {/* Step Indicator */}
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            {[
              [1, 'Engine'],
              [2, 'Region & Specs'],
              [3, 'Review & Deploy'],
            ].map(([n, label]) => {
              const active = wizardStep === n;
              const done = wizardStep > (n as number);
              return (
                <button
                  key={String(n)}
                  type="button"
                  onClick={() => setWizardStep(n as 1 | 2 | 3)}
                  className={`flex items-center gap-1.5 rounded-md border px-2.5 py-2 font-medium ${
                    active
                      ? 'border-[#3978F6] bg-[#3978F6]/10 text-[#3978F6] dark:text-[#55A6FF]'
                      : done
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'border-slate-200 text-slate-500 dark:border-[#24344B]'
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : <span className="font-mono">{n}.</span>}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {wizardStep === 1 && (
            <div className="space-y-4">
              {providers.length > 1 ? (
                <div className={`grid gap-2.5 ${providers.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
                  {providers.map((p) => {
                    const sel = p.code === providerCode;
                    return (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => {
                          setProviderCode(p.code);
                          const preferred = engineFilter && p.engines.includes(engineFilter) ? engineFilter : p.engines[0];
                          setEngine(preferred ?? 'POSTGRESQL');
                          setRegion(p.regions[0]?.code ?? 'us-central');
                        }}
                        className={`min-w-0 overflow-hidden rounded-lg border p-3.5 text-left transition-colors ${
                          sel ? 'border-[#3978F6] bg-[#3978F6]/10' : 'border-slate-200 dark:border-[#24344B]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">{p.name}</div>
                          <StatusBadge
                            status={p.availability}
                            label={p.availability === 'AWAITING_CREDENTIALS' ? 'Awaiting Setup' : undefined}
                          />
                        </div>
                        <div className="mt-1 truncate font-mono text-[10px] text-slate-500">{p.engines.join(' · ')}</div>
                      </button>
                    );
                  })}
                </div>
              ) : selectedProvider ? (
                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-[#24344B] dark:bg-[#08111F]">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{selectedProvider.name}</div>
                    <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">Dedicated isolated cloud database node</div>
                  </div>
                  <StatusBadge
                    status={selectedProvider.availability}
                    label={selectedProvider.availability === 'AWAITING_CREDENTIALS' ? 'Awaiting Setup' : undefined}
                  />
                </div>
              ) : null}

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Select Database Engine</label>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {(selectedProvider?.engines ?? ['POSTGRESQL', 'MYSQL', 'MONGODB']).map((eng) => {
                    const sel = eng === engine;
                    const meta: Record<string, { label: string; version: string }> = {
                      POSTGRESQL: { label: 'PostgreSQL', version: 'v16 · Relational SQL' },
                      MYSQL: { label: 'MySQL', version: 'v8.0 · Relational SQL' },
                      MONGODB: { label: 'MongoDB', version: 'v7 · Document NoSQL' },
                    };
                    const info = meta[eng] ?? { label: eng, version: 'Managed Engine' };
                    return (
                      <button
                        key={eng}
                        type="button"
                        onClick={() => setEngine(eng)}
                        className={`rounded-lg border p-3.5 text-left transition-colors ${
                          sel
                            ? 'border-[#3978F6] bg-[#3978F6]/10'
                            : 'border-slate-200 hover:border-[#3978F6]/50 dark:border-[#24344B]'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">{info.label}</div>
                        <div className="mt-1 font-mono text-[10px] text-slate-500 dark:text-[#A8B3C5]">{info.version}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {wizardStep === 2 && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Deployment Region</label>
                  <Select value={region} onChange={(e) => setRegion(e.target.value)}>
                    {(selectedProvider?.regions ?? [{ code: 'us-east', displayName: 'US East' }]).map((r) => (
                      <option key={r.code} value={r.code}>{r.displayName}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Allocated Storage (GB)</label>
                  <Input type="number" min={5} max={16384} value={storageGb} onChange={(e) => setStorageGb(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Cluster / Deployment Name</label>
                <Input
                  required
                  pattern="^[a-z][a-z0-9-]{1,38}[a-z0-9]$"
                  value={name}
                  onChange={(e) => setName(e.target.value.toLowerCase())}
                  placeholder="production-cluster"
                />
              </div>
              <label className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2.5 text-xs dark:border-[#24344B]">
                <span>Enable High Availability / Multi-AZ where supported</span>
                <input type="checkbox" checked={highAvailability} onChange={(e) => setHighAvailability(e.target.checked)} />
              </label>
            </div>
          )}

          {wizardStep === 3 && (
            <div className="space-y-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 dark:border-[#24344B] dark:bg-[#08111F]">
                <div className="flex justify-between"><span className="text-slate-500">Provider</span><strong>{selectedProvider?.name}</strong></div>
                <div className="flex justify-between"><span className="text-slate-500">Engine</span><strong className="font-mono">{engine}</strong></div>
                <div className="flex justify-between"><span className="text-slate-500">Deployment Name</span><strong className="font-mono">{name || '(enter name in step 2)'}</strong></div>
                <div className="flex justify-between"><span className="text-slate-500">Region &amp; Storage</span><strong>{region} · {storageGb} GB</strong></div>
                <div className="flex justify-between"><span className="text-slate-500">High Availability</span><strong>{highAvailability ? 'Enabled' : 'Standard'}</strong></div>
              </div>
            </div>
          )}

          {selectedProvider && !providerAvailable && (
            <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {selectedProvider.name} is currently <strong>{selectedProvider.availability.replace(/_/g, ' ')}</strong>.
                An administrator must configure credentials before provisioning can proceed.
              </span>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-[#24344B]">
            <Button type="button" variant="outline" onClick={() => (wizardStep > 1 ? setWizardStep((s) => (s - 1) as 1 | 2 | 3) : setCreateOpen(false))}>
              {wizardStep > 1 ? 'Back' : 'Cancel'}
            </Button>
            {wizardStep < 3 ? (
              <Button type="button" onClick={() => setWizardStep((s) => (s + 1) as 1 | 2 | 3)}>
                Continue
              </Button>
            ) : (
              <Button type="submit" loading={creating} disabled={!providerAvailable || !name}>
                Queue Provisioning
              </Button>
            )}
          </div>
        </form>
      </Modal>

      <ConnectDatabaseModal open={Boolean(connectTarget)} onClose={() => setConnectTarget(null)} deployment={connectTarget} />
    </DashboardShell>
  );
}
