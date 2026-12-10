'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2, UserPlus } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, Input, Modal, Select, useToast, type Column } from '@cloudbase/ui';
import { DashboardShell } from '../../../components/dashboard-shell';
import { useAuth } from '../../../components/providers';
import { apiRequest } from '../../../lib/api-client';

export default function TeamPage() {
  const { activeOrg } = useAuth();
  const { notify } = useToast();
  const [members, setMembers] = useState<any[]>([]);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('DEVELOPER');

  const load = async () => {
    if (!activeOrg) return;
    setLoading(true);
    try {
      const [m, inv] = await Promise.all([
        apiRequest<any[]>(`/organizations/${activeOrg.id}/members`),
        apiRequest<any[]>(`/organizations/${activeOrg.id}/invitations`),
      ]);
      setMembers(m);
      setInvitations(inv);
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load team', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [activeOrg?.id]);

  const sendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrg) return;
    try {
      await apiRequest(`/organizations/${activeOrg.id}/invitations`, { method: 'POST', body: { email, role } });
      notify({ tone: 'success', title: 'Invitation created', description: `Invited ${email} as ${role}.` });
      setInviteOpen(false);
      setEmail('');
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Invite failed', description: (err as Error).message });
    }
  };

  const removeMember = async (userId: string) => {
    if (!activeOrg) return;
    try {
      await apiRequest(`/organizations/${activeOrg.id}/members/${userId}`, { method: 'DELETE' });
      notify({ tone: 'success', title: 'Member removed' });
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Removal failed', description: (err as Error).message });
    }
  };

  const columns: Column<any>[] = [
    { key: 'name', header: 'Member', render: (r) => <div><div className="font-medium">{r.name}</div><div className="text-xs text-slate-500">{r.email}</div></div> },
    { key: 'role', header: 'Role', render: (r) => <Badge tone="blue">{r.role}</Badge> },
    { key: 'mfa', header: 'MFA', render: (r) => <Badge tone={r.mfaEnabled ? 'green' : 'neutral'}>{r.mfaEnabled ? 'Enabled' : 'Off'}</Badge> },
    { key: 'joined', header: 'Joined', render: (r) => new Date(r.joinedAt).toLocaleDateString() },
    {
      key: 'actions',
      header: '',
      render: (r) =>
        r.role !== 'ORGANIZATION_OWNER' ? (
          <Button variant="ghost" size="sm" onClick={() => removeMember(r.userId)}>
            <Trash2 className="h-3.5 w-3.5 text-red-500" />
          </Button>
        ) : null,
    },
  ];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Organization Team</h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">Manage workspace roles and pending invitations for {activeOrg?.name}.</p>
          </div>
          <Button onClick={() => setInviteOpen(true)}><UserPlus className="h-4 w-4" /> Invite Member</Button>
        </div>

        <DataTable columns={columns} rows={members} rowKey={(r) => r.userId} loading={loading} />

        {invitations.length > 0 && (
          <Card>
            <CardHeader><CardTitle>Pending Invitations</CardTitle></CardHeader>
            <CardContent className="divide-y divide-slate-200 dark:divide-[#24344B] text-xs">
              {invitations.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <span className="font-medium">{inv.email}</span>
                    <Badge className="ml-2">{inv.role}</Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await apiRequest(`/organizations/${activeOrg?.id}/invitations/${inv.id}`, { method: 'DELETE' });
                      load();
                    }}
                  >
                    Revoke
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite Team Member">
        <form onSubmit={sendInvite} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Email</label>
            <Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="engineer@company.com" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Role</label>
            <Select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="DEVELOPER">Developer</option>
              <option value="ORGANIZATION_ADMIN">Organization Admin</option>
              <option value="BILLING_MANAGER">Billing Manager</option>
              <option value="CUSTOMER">Read-Only Customer</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button type="submit"><Plus className="h-3.5 w-3.5" /> Send Invitation</Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
