'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { KeyRound, LogIn, MapPin, RefreshCw } from 'lucide-react';
import { Badge, Button, DataTable, Input, Modal, StatusBadge, useToast, type Column } from '@cloudbase/ui';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { useAuth, type UserSummary } from '../../../components/providers';
import { apiRequest } from '../../../lib/api-client';

export default function AdminCustomersPage() {
  const router = useRouter();
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();
  const { user: currentUser, startImpersonation } = useAuth();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [suspendTarget, setSuspendTarget] = useState<any>(null);
  const [reason, setReason] = useState('');
  const [impersonatingId, setImpersonatingId] = useState<string | null>(null);
  const [resettingId, setResettingId] = useState<string | null>(null);

  const load = async () => {
    if (!isAdmin) return;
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
    if (!isAdmin) return;
    load();
    const timer = window.setInterval(() => {
      apiRequest<any[]>('/admin/customers').then(setRows).catch(() => {});
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [isAdmin]);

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

  const canImpersonate = (r: any) =>
    Boolean(
      currentUser &&
        (currentUser.role === 'SUPER_ADMIN' || currentUser.role === 'PLATFORM_ADMIN') &&
        r.id !== currentUser.id &&
        r.role !== 'SUPER_ADMIN' &&
        (currentUser.role === 'SUPER_ADMIN' || r.role !== 'PLATFORM_ADMIN') &&
        r.status !== 'SUSPENDED',
    );

  const loginAsClient = async (r: any) => {
    setImpersonatingId(r.id);
    try {
      const res = await apiRequest<{
        accessToken: string;
        organizationId: string | null;
        user: UserSummary;
        impersonatedBy: { id: string; email: string; name: string };
      }>(`/admin/customers/${encodeURIComponent(r.id)}/impersonate`, {
        method: 'POST',
        organizationId: null,
      });
      await startImpersonation({
        accessToken: res.accessToken,
        user: res.user,
        organizationId: res.organizationId,
        impersonatedBy: res.impersonatedBy,
        returnPath: '/admin/customers',
      });
      notify({
        tone: 'success',
        title: `Logged in as ${res.user.name}`,
        description: 'Click Return to Admin in the top banner when done.',
      });
      router.push('/dashboard');
    } catch (err) {
      notify({ tone: 'error', title: 'Login as client failed', description: (err as Error).message });
    } finally {
      setImpersonatingId(null);
    }
  };

  const sendPasswordResetEmail = async (r: any) => {
    setResettingId(r.id);
    try {
      await apiRequest(`/admin/customers/${encodeURIComponent(r.id)}/send-password-reset`, {
        method: 'POST',
        organizationId: null,
      });
      notify({
        tone: 'success',
        title: 'Password reset email sent',
        description: `Sent a 1-click reset link to ${r.email}.`,
      });
    } catch (err) {
      notify({ tone: 'error', title: 'Could not send reset email', description: (err as Error).message });
    } finally {
      setResettingId(null);
    }
  };

  const columns: Column<any>[] = [
    { key: 'name', header: 'Customer', sortable: true, sortValue: (r) => r.email, render: (r) => <div><div className="font-medium">{r.name}</div><div className="text-xs text-slate-500">{r.email}</div></div> },
    { key: 'role', header: 'Role', render: (r) => <span className="font-mono text-xs">{r.role}</span> },
    {
      key: 'location',
      header: 'Real-Time Location',
      render: (r) => {
        const loc = r.location;
        const status = loc?.presenceStatus ?? 'OFFLINE';
        const place = [loc?.city, loc?.region, loc?.country].filter(Boolean).join(', ') || loc?.timezone || 'Pending';
        return (
          <div className="space-y-0.5 text-xs">
            <div className="flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  status === 'ONLINE'
                    ? 'animate-pulse bg-emerald-500'
                    : status === 'IDLE'
                      ? 'bg-amber-500'
                      : 'bg-slate-400'
                }`}
              />
              <span className="font-medium text-slate-900 dark:text-white">{place}</span>
              {loc?.locationSource && (
                <Badge tone={loc.locationSource === 'BROWSER_GPS' ? 'green' : 'neutral'}>
                  {loc.locationSource === 'BROWSER_GPS' ? 'GPS' : loc.locationSource === 'IP_GEO' ? 'IP' : 'Net'}
                </Badge>
              )}
            </div>
            <div className="font-mono text-[10px] text-slate-500 dark:text-[#A8B3C5]">
              {loc?.currentPath ? `${loc.currentPath} · ` : ''}
              {loc?.ipAddress ?? 'No active IP'}
            </div>
          </div>
        );
      },
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'mfa', header: 'MFA', render: (r) => (r.mfaEnabled ? 'Yes' : 'No') },
    { key: 'created', header: 'Registered', render: (r) => new Date(r.createdAt).toLocaleDateString() },
    {
      key: 'actions',
      header: '',
      render: (r) => (
        <div className="flex items-center justify-end gap-1.5">
          {canImpersonate(r) && (
            <Button
              size="sm"
              loading={impersonatingId === r.id}
              onClick={() => void loginAsClient(r)}
            >
              <LogIn className="h-3.5 w-3.5" /> Login as Client
            </Button>
          )}
          {!String(r.email || '').endsWith('.internal') && (
            <Button
              variant="outline"
              size="sm"
              loading={resettingId === r.id}
              onClick={() => void sendPasswordResetEmail(r)}
              title={`Send password reset email to ${r.email}`}
            >
              <KeyRound className="h-3.5 w-3.5" /> Reset Email
            </Button>
          )}
          {r.status === 'SUSPENDED' ? (
            <Button variant="outline" size="sm" onClick={() => reactivate(r.id)}>Reactivate</Button>
          ) : (
            <Button variant="danger" size="sm" onClick={() => setSuspendTarget(r)}>Suspend</Button>
          )}
        </div>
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
          <div className="flex items-center gap-2">
            <Link href="/admin/locations">
              <Button size="sm">
                <MapPin className="h-3.5 w-3.5" /> Live Map View
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={load}><RefreshCw className="h-3.5 w-3.5" /> Refresh</Button>
          </div>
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
