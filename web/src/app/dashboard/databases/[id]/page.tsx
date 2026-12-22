'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, KeyRound, Plug, Plus, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDestructiveModal,
  ErrorState,
  Input,
  Modal,
  Skeleton,
  StatusBadge,
  Tabs,
  useToast,
} from '@cloudbase/ui';
import { DashboardShell } from '../../../../components/dashboard-shell';
import { ConnectDatabaseModal } from '../../../../components/connect-modal';
import { apiRequest } from '../../../../lib/api-client';

export default function DatabaseDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { notify } = useToast();
  const [tab, setTab] = useState('overview');
  const [detail, setDetail] = useState<any>(null);
  const [conn, setConn] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [backups, setBackups] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [newUsername, setNewUsername] = useState('');
  const [newRole, setNewRole] = useState('readWrite');
  const [revealedSecret, setRevealedSecret] = useState<{ label: string; value: string } | null>(null);
  const [connectOpen, setConnectOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [d, c, u, b, m] = await Promise.all([
        apiRequest(`/databases/${params.id}`),
        apiRequest(`/databases/${params.id}/connection`).catch(() => null),
        apiRequest(`/databases/${params.id}/users`).catch(() => []),
        apiRequest(`/databases/${params.id}/backups`).catch(() => []),
        apiRequest(`/databases/${params.id}/metrics`).catch(() => null),
      ]);
      setDetail(d);
      setConn(c);
      setUsers(u);
      setBackups(b);
      setMetrics(m);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (params?.id) load();
  }, [params?.id]);

  const createDbUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ user: { username: string }; password: string }>(`/databases/${params.id}/users`, {
        method: 'POST',
        body: { username: newUsername, roleName: newRole },
      });
      setRevealedSecret({ label: `Password for ${res.user.username}`, value: res.password });
      setNewUsername('');
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Could not create database user', description: (err as Error).message });
    }
  };

  const rotateCreds = async (username?: string) => {
    try {
      const res = await apiRequest<{ username: string; password: string }>(`/databases/${params.id}/credentials/rotate`, {
        method: 'POST',
        body: username ? { username } : {},
      });
      setRevealedSecret({ label: `Rotated password for ${res.username}`, value: res.password });
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Credential rotation unavailable', description: (err as Error).message });
    }
  };

  const triggerBackup = async () => {
    try {
      await apiRequest(`/databases/${params.id}/backups`, { method: 'POST', body: { description: 'Manual snapshot' } });
      notify({ tone: 'success', title: 'Backup queued', description: 'Status will update once confirmed by the provider.' });
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Backup unavailable', description: (err as Error).message });
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await apiRequest(`/databases/${params.id}`, { method: 'DELETE', body: { confirmName: detail.name } });
      notify({ tone: 'success', title: 'Deletion queued', description: `Deletion job submitted for ${detail.name}.` });
      router.push('/dashboard/databases');
    } catch (err) {
      notify({ tone: 'error', title: 'Deletion failed', description: (err as Error).message });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <Link href="/dashboard/databases" className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-[#3978F6] dark:text-[#A8B3C5]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Databases
        </Link>

        {loading && !detail ? (
          <Skeleton className="h-48 w-full" />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : detail ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">{detail.name}</h1>
                  <StatusBadge status={detail.status} />
                </div>
                <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
                  {detail.provider.name} · {detail.engine} · {detail.regionDisplayName} · Tier {detail.tier ?? 'default'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={() => setConnectOpen(true)}>
                  <Plug className="h-3.5 w-3.5" /> Connect
                </Button>
                <Button variant="outline" size="sm" onClick={load}>
                  <RefreshCw className="h-3.5 w-3.5" /> Refresh
                </Button>
                <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </Button>
              </div>
            </div>

            <Tabs
              active={tab}
              onChange={setTab}
              tabs={[
                { id: 'overview', label: 'Connection & Overview' },
                { id: 'users', label: 'Database Users', count: users.length },
                { id: 'backups', label: 'Backups', count: backups.length },
                { id: 'metrics', label: 'Metrics' },
              ]}
            />

            {tab === 'overview' && (
              <div className="grid gap-5 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Connection Details</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <div className="flex justify-between"><span className="text-slate-500">Host</span><span className="font-mono">{conn?.host ?? detail.host ?? 'Pending readiness'}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Port</span><span className="font-mono">{conn?.port ?? detail.port ?? '—'}</span></div>
                    {conn?.uri && (
                      <div className="rounded border border-slate-200 bg-slate-50 p-2.5 font-mono break-all dark:border-[#24344B] dark:bg-[#08111F]">
                        {conn.uri}
                      </div>
                    )}
                    {(conn?.notes ?? []).map((n: string) => (
                      <p key={n} className="text-slate-500 dark:text-[#A8B3C5]">{n}</p>
                    ))}
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => setConnectOpen(true)}>
                        <Plug className="h-3.5 w-3.5" /> Guided Connect Wizard
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!detail.capabilities?.supportsCredentialRotation}
                        onClick={() => rotateCreds()}
                      >
                        <KeyRound className="h-3.5 w-3.5" /> Rotate Admin Credentials
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Provider Capabilities</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs">
                    {[
                      ['Database Users', detail.capabilities?.supportsDatabaseUsers],
                      ['Network Access Lists', detail.capabilities?.supportsNetworkAccessRules],
                      ['Manual Backups', detail.capabilities?.supportsManualBackup],
                      ['Backup Restore', detail.capabilities?.supportsBackupRestore],
                      ['Point-in-Time Recovery', detail.capabilities?.supportsPointInTimeRecovery],
                      ['Credential Rotation', detail.capabilities?.supportsCredentialRotation],
                    ].map(([label, ok]) => (
                      <div key={String(label)} className="flex items-center justify-between">
                        <span className="text-slate-600 dark:text-[#A8B3C5]">{String(label)}</span>
                        <Badge tone={ok ? 'green' : 'neutral'}>{ok ? 'Supported' : 'Not Supported'}</Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </div>
            )}

            {tab === 'users' && (
              <Card>
                <CardHeader>
                  <CardTitle>Database Users</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {detail.capabilities?.supportsDatabaseUsers ? (
                    <form onSubmit={createDbUser} className="flex flex-wrap gap-2">
                      <Input required value={newUsername} onChange={(e) => setNewUsername(e.target.value)} placeholder="app_service" className="max-w-xs" />
                      <Input value={newRole} onChange={(e) => setNewRole(e.target.value)} placeholder="readWrite" className="max-w-[160px]" />
                      <Button type="submit" size="md"><Plus className="h-3.5 w-3.5" /> Add User</Button>
                    </form>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-[#A8B3C5]">
                      {detail.provider.name} manages database users at the platform or engine level rather than through this API.
                    </p>
                  )}
                  <div className="divide-y divide-slate-200 dark:divide-[#24344B]">
                    {users.map((u) => (
                      <div key={u.id} className="flex items-center justify-between py-2.5 text-xs">
                        <div>
                          <span className="font-mono font-medium text-slate-900 dark:text-white">{u.username}</span>
                          <span className="ml-2 text-slate-500">{u.roleName}</span>
                        </div>
                        <Button variant="outline" size="sm" onClick={() => rotateCreds(u.username)}>Rotate</Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {tab === 'backups' && (
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Snapshots &amp; Backups</CardTitle>
                  <Button size="sm" disabled={!detail.capabilities?.supportsManualBackup} onClick={triggerBackup}>
                    Create Manual Backup
                  </Button>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  {!detail.capabilities?.supportsManualBackup && (
                    <p className="text-slate-500 dark:text-[#A8B3C5]">
                      On-demand backups are not supported by {detail.provider.name}. Backups remain provider-managed.
                    </p>
                  )}
                  {backups.length === 0 ? (
                    <p className="text-slate-500 dark:text-[#A8B3C5]">No backups recorded for this deployment.</p>
                  ) : (
                    <div className="divide-y divide-slate-200 dark:divide-[#24344B]">
                      {backups.map((b) => (
                        <div key={b.id} className="flex items-center justify-between py-2.5">
                          <div>
                            <div className="font-mono text-slate-900 dark:text-white">{b.id}</div>
                            <div className="text-slate-500">{b.type} · {new Date(b.createdAt).toLocaleString()}</div>
                          </div>
                          <StatusBadge status={b.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {tab === 'metrics' && (
              <Card>
                <CardHeader><CardTitle>Provider Metrics</CardTitle></CardHeader>
                <CardContent className="space-y-3 text-xs">
                  {metrics?.note && <p className="text-slate-500 dark:text-[#A8B3C5]">{metrics.note}</p>}
                  {(metrics?.metrics ?? []).length === 0 ? (
                    <p className="text-slate-500 dark:text-[#A8B3C5]">No live telemetry points reported yet.</p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {metrics.metrics.map((m: any) => (
                        <div key={m.name} className="rounded border border-slate-200 p-3 dark:border-[#24344B]">
                          <div className="font-mono text-[11px] text-slate-500">{m.name}</div>
                          <div className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">
                            {m.value !== null ? `${m.value} ${m.unit}` : 'No data'}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </>
        ) : null}
      </div>

      <ConnectDatabaseModal
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
        deployment={
          detail
            ? {
                id: detail.id,
                name: detail.name,
                engine: detail.engine,
                provider: detail.provider,
                host: conn?.host ?? detail.host,
                port: conn?.port ?? detail.port,
                status: detail.status,
              }
            : null
        }
      />

      <ConfirmDestructiveModal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={`Delete ${detail?.name ?? 'deployment'}`}
        warning="This queues deletion of the database deployment at the external provider. This action cannot be undone."
        expectedValue={detail?.name ?? ''}
        confirmLabel="Queue Deletion"
        loading={deleting}
        onConfirm={handleDelete}
      />

      <Modal
        open={Boolean(revealedSecret)}
        onClose={() => setRevealedSecret(null)}
        title={revealedSecret?.label ?? 'Credential'}
        description="Copy this password now. Database Orbit will not display it again."
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0" /> Shown once only. Store in a secret manager.
          </div>
          <pre className="rounded border border-[#24344B] bg-[#08111F] p-3 font-mono text-xs text-white break-all">
            {revealedSecret?.value}
          </pre>
        </div>
      </Modal>
    </DashboardShell>
  );
}
