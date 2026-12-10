'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, HardDrive, Plus, Trash2, Upload } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDestructiveModal,
  DataTable,
  Input,
  Modal,
  Select,
  useToast,
  type Column,
} from '@cloudbase/ui';
import { formatBytes } from '@cloudbase/shared';
import { DashboardShell } from '../../../components/dashboard-shell';
import { useAuth } from '../../../components/providers';
import { apiRequest } from '../../../lib/api-client';

export default function StoragePage() {
  const { activeOrg } = useAuth();
  const { notify } = useToast();
  const [summary, setSummary] = useState<any>(null);
  const [buckets, setBuckets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [region, setRegion] = useState('auto');
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [selectedBucket, setSelectedBucket] = useState<any>(null);
  const [objects, setObjects] = useState<any[]>([]);
  const [uploadKey, setUploadKey] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [s, b] = await Promise.all([apiRequest('/storage/summary'), apiRequest<any[]>('/storage/buckets')]);
      setSummary(s);
      setBuckets(b);
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load storage', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeOrg) load();
  }, [activeOrg?.id]);

  const createBucket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/storage/buckets', { method: 'POST', body: { name, region, access: 'PRIVATE' } });
      notify({ tone: 'success', title: 'Bucket created', description: `Bucket "${name}" provisioned on Cloudflare R2.` });
      setCreateOpen(false);
      setName('');
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Bucket creation failed', description: (err as Error).message });
    }
  };

  const openBucket = async (bucket: any) => {
    setSelectedBucket(bucket);
    try {
      const res = await apiRequest<{ objects: any[] }>(`/storage/buckets/${bucket.id}/objects`);
      setObjects(res.objects ?? []);
    } catch (err) {
      setObjects([]);
      notify({ tone: 'error', title: 'Unable to list objects', description: (err as Error).message });
    }
  };

  const generateUploadUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBucket) return;
    try {
      const res = await apiRequest<{ url: string }>(`/storage/buckets/${selectedBucket.id}/upload-url`, {
        method: 'POST',
        body: { key: uploadKey, contentType: 'application/octet-stream' },
      });
      await navigator.clipboard?.writeText(res.url).catch(() => {});
      notify({ tone: 'success', title: 'Presigned PUT URL generated', description: 'Valid for 15 minutes (copied to clipboard).' });
      setUploadKey('');
    } catch (err) {
      notify({ tone: 'error', title: 'Could not generate URL', description: (err as Error).message });
    }
  };

  const columns: Column<any>[] = [
    { key: 'name', header: 'Bucket', sortable: true, sortValue: (r) => r.name, render: (r) => <span className="font-mono font-medium">{r.name}</span> },
    { key: 'region', header: 'Region', render: (r) => r.region ?? 'auto' },
    { key: 'access', header: 'Access', render: (r) => <Badge>{r.access}</Badge> },
    { key: 'objects', header: 'Objects', render: (r) => r.objectCount },
    { key: 'size', header: 'Size', render: (r) => formatBytes(r.sizeBytes) },
    {
      key: 'actions',
      header: '',
      render: (r) => (
        <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button variant="outline" size="sm" onClick={() => openBucket(r)}>Objects</Button>
          <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(r)}><Trash2 className="h-3.5 w-3.5 text-red-500" /></Button>
        </div>
      ),
    },
  ];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Object Storage (Cloudflare R2)</h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
              Create organization-isolated S3-compatible buckets and issue short-lived presigned upload/download URLs.
            </p>
          </div>
          <Button onClick={() => setCreateOpen(true)} disabled={summary && !summary.providerAvailable}>
            <Plus className="h-4 w-4" /> Create Bucket
          </Button>
        </div>

        {summary && !summary.providerAvailable && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Cloudflare R2 is currently <strong>{summary.providerAvailability?.replace(/_/g, ' ')}</strong>. Configure R2
              credentials in the Administrator Provider Credentials console to enable bucket operations.
            </span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <Card><CardContent><div className="text-xs text-slate-500">Buckets</div><div className="mt-1 text-2xl font-semibold">{summary?.bucketCount ?? 0}</div></CardContent></Card>
          <Card><CardContent><div className="text-xs text-slate-500">Objects</div><div className="mt-1 text-2xl font-semibold">{summary?.objectCount ?? 0}</div></CardContent></Card>
          <Card><CardContent><div className="text-xs text-slate-500">Storage Used</div><div className="mt-1 text-2xl font-semibold">{formatBytes(summary?.sizeBytes ?? 0)}</div></CardContent></Card>
        </div>

        <DataTable
          columns={columns}
          rows={buckets}
          rowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No storage buckets yet"
          emptyDescription="Create an R2 bucket to store application assets, backups or media."
          emptyAction={<Button onClick={() => setCreateOpen(true)} disabled={summary && !summary.providerAvailable}><HardDrive className="h-4 w-4" /> Create Bucket</Button>}
        />

        {selectedBucket && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Objects in {selectedBucket.name}</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setSelectedBucket(null)}>Close</Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={generateUploadUrl} className="flex flex-wrap gap-2">
                <Input required value={uploadKey} onChange={(e) => setUploadKey(e.target.value)} placeholder="folder/file.json" className="max-w-xs" />
                <Button type="submit" size="md"><Upload className="h-3.5 w-3.5" /> Generate Presigned Upload URL</Button>
              </form>
              {objects.length === 0 ? (
                <p className="text-xs text-slate-500">Bucket is currently empty.</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-[#24344B] text-xs">
                  {objects.map((o) => (
                    <div key={o.key} className="flex items-center justify-between py-2">
                      <span className="font-mono">{o.key}</span>
                      <span className="text-slate-500">{formatBytes(o.sizeBytes)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Storage Bucket">
        <form onSubmit={createBucket} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Bucket name</label>
            <Input required value={name} onChange={(e) => setName(e.target.value.toLowerCase())} placeholder="media-assets" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Location hint</label>
            <Select value={region} onChange={(e) => setRegion(e.target.value)}>
              <option value="auto">Automatic</option>
              <option value="wnam">Western North America</option>
              <option value="enam">Eastern North America</option>
              <option value="weur">Western Europe</option>
              <option value="apac">Asia-Pacific</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create Bucket</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDestructiveModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Delete bucket ${deleteTarget?.name ?? ''}`}
        warning="Empty buckets will be permanently deleted at Cloudflare R2."
        expectedValue={deleteTarget?.name ?? ''}
        onConfirm={async () => {
          await apiRequest(`/storage/buckets/${deleteTarget.id}`, { method: 'DELETE', body: { confirmName: deleteTarget.name } });
          notify({ tone: 'success', title: 'Bucket deleted' });
          setDeleteTarget(null);
          load();
        }}
      />
    </DashboardShell>
  );
}
