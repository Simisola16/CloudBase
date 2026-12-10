'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, useToast } from '@cloudbase/ui';
import { DashboardShell } from '../../../components/dashboard-shell';
import { useAuth } from '../../../components/providers';
import { apiRequest } from '../../../lib/api-client';

export default function SettingsPage() {
  const { user, refreshSession } = useAuth();
  const { notify } = useToast();
  const [name, setName] = useState(user?.name ?? '');
  const [orgName, setOrgName] = useState('');
  const [sessions, setSessions] = useState<any[]>([]);
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; qrCodeDataUrl: string } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  const loadSessions = async () => {
    try {
      setSessions(await apiRequest<any[]>('/auth/sessions'));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    setName(user?.name ?? '');
    loadSessions();
  }, [user?.id]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/users/me', { method: 'PATCH', body: { name } });
      await refreshSession();
      notify({ tone: 'success', title: 'Profile updated' });
    } catch (err) {
      notify({ tone: 'error', title: 'Update failed', description: (err as Error).message });
    }
  };

  const createOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/organizations', { method: 'POST', body: { name: orgName } });
      setOrgName('');
      await refreshSession();
      notify({ tone: 'success', title: 'Organization created' });
    } catch (err) {
      notify({ tone: 'error', title: 'Creation failed', description: (err as Error).message });
    }
  };

  const beginMfa = async () => {
    try {
      setMfaSetup(await apiRequest('/auth/mfa/setup', { method: 'POST' }));
    } catch (err) {
      notify({ tone: 'error', title: 'MFA setup failed', description: (err as Error).message });
    }
  };

  const enableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ recoveryCodes: string[] }>('/auth/mfa/enable', { method: 'POST', body: { token: mfaCode } });
      setRecoveryCodes(res.recoveryCodes);
      setMfaSetup(null);
      setMfaCode('');
      await refreshSession();
      notify({ tone: 'success', title: 'MFA enabled' });
    } catch (err) {
      notify({ tone: 'error', title: 'Verification failed', description: (err as Error).message });
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Account &amp; Security Settings</h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">Manage your profile, multi-factor authentication, active sessions and organizations.</p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={saveProfile} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-500">Full name</label>
                  <Input required value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-500">Email</label>
                  <Input disabled value={user?.email ?? ''} />
                </div>
                <Button type="submit" size="sm">Save Profile</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Create Organization Workspace</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={createOrg} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-500">Organization name</label>
                  <Input required value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="Production Platform Team" />
                </div>
                <Button type="submit" size="sm">Create Organization</Button>
              </form>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#3978F6]" /> Multi-Factor Authentication (TOTP)</CardTitle>
            <Badge tone={user?.mfaEnabled ? 'green' : 'neutral'}>{user?.mfaEnabled ? 'Enabled' : 'Disabled'}</Badge>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            {!user?.mfaEnabled && !mfaSetup && (
              <Button size="sm" onClick={beginMfa}>Enable Multi-Factor Authentication</Button>
            )}
            {mfaSetup && (
              <div className="space-y-3">
                <img src={mfaSetup.qrCodeDataUrl} alt="MFA QR code" className="h-40 w-40 rounded border border-slate-200 bg-white p-2" />
                <p className="font-mono text-[11px] text-slate-500">Manual key: {mfaSetup.secret}</p>
                <form onSubmit={enableMfa} className="flex gap-2">
                  <Input required value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} placeholder="6-digit code" className="max-w-[160px]" />
                  <Button type="submit" size="md">Confirm &amp; Enable</Button>
                </form>
              </div>
            )}
            {recoveryCodes && (
              <div className="rounded border border-amber-300 bg-amber-50 p-3 dark:border-amber-500/30 dark:bg-amber-500/10">
                <div className="font-semibold mb-1">Save these one-time recovery codes:</div>
                <div className="grid grid-cols-2 gap-1 font-mono">{recoveryCodes.map((c) => <span key={c}>{c}</span>)}</div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Active Sessions</CardTitle></CardHeader>
          <CardContent className="divide-y divide-slate-200 dark:divide-[#24344B] text-xs">
            {sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between py-2.5">
                <div>
                  <div className="font-medium text-slate-900 dark:text-white">
                    {s.userAgent?.slice(0, 60) ?? 'Session'} {s.current && <Badge tone="blue" className="ml-1">Current</Badge>}
                  </div>
                  <div className="text-slate-500">IP: {s.ipAddress ?? '—'} · Last active {new Date(s.lastUsedAt).toLocaleString()}</div>
                </div>
                {!s.current && (
                  <Button variant="outline" size="sm" onClick={async () => { await apiRequest(`/auth/sessions/${s.id}`, { method: 'DELETE' }); loadSessions(); }}>
                    Revoke
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
