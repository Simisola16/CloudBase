'use client';

import React, { useEffect, useState } from 'react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, Select, StatusBadge, Tabs, Textarea, useToast, type Column } from '@cloudbase/ui';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { apiRequest } from '../../../lib/api-client';

export default function AdminSupportPage() {
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();
  const [tab, setTab] = useState('tickets');
  const [tickets, setTickets] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [reply, setReply] = useState('');
  const [isInternal, setIsInternal] = useState(false);

  const load = async () => {
    if (!isAdmin) return;
    try {
      const [t, l] = await Promise.all([apiRequest<any[]>('/admin/support/tickets'), apiRequest<any[]>('/admin/leads')]);
      setTickets(t);
      setLeads(l);
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load support queue', description: (err as Error).message });
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    load();
  }, [isAdmin]);

  const openTicket = async (id: string) => {
    setSelected(await apiRequest(`/admin/support/tickets/${id}`));
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    await apiRequest(`/admin/support/tickets/${selected.id}/messages`, { method: 'POST', body: { body: reply, isInternal } });
    setReply('');
    notify({ tone: 'success', title: isInternal ? 'Internal note saved' : 'Reply sent to customer' });
    openTicket(selected.id);
    load();
  };

  const updateMeta = async (patch: { status?: string; priority?: string }) => {
    if (!selected) return;
    await apiRequest(`/admin/support/tickets/${selected.id}`, { method: 'PATCH', body: patch });
    openTicket(selected.id);
    load();
  };

  const ticketCols: Column<any>[] = [
    { key: 'subject', header: 'Subject', render: (r) => <span className="font-medium">{r.subject}</span> },
    { key: 'org', header: 'Organization', render: (r) => r.organization?.name ?? '—' },
    { key: 'priority', header: 'Priority', render: (r) => <Badge>{r.priority}</Badge> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'updated', header: 'Updated', render: (r) => new Date(r.updatedAt).toLocaleString() },
  ];

  const leadCols: Column<any>[] = [
    { key: 'company', header: 'Company', render: (r) => <div><div className="font-medium">{r.company}</div><div className="text-xs text-slate-500">{r.name} ({r.email})</div></div> },
    { key: 'size', header: 'Team Size', render: (r) => r.teamSize ?? '—' },
    { key: 'msg', header: 'Inquiry', render: (r) => <span className="text-xs">{r.message.slice(0, 120)}</span> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Support Queue &amp; Sales Leads</h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">Manage customer support tickets, internal notes and enterprise sales inquiries.</p>
        </div>

        <Tabs active={tab} onChange={setTab} tabs={[{ id: 'tickets', label: 'Support Tickets', count: tickets.length }, { id: 'leads', label: 'Contact Sales Leads', count: leads.length }]} />

        {tab === 'tickets' ? (
          <>
            <DataTable columns={ticketCols} rows={tickets} rowKey={(r) => r.id} onRowClick={(r) => openTicket(r.id)} />
            {selected && (
              <Card>
                <CardHeader className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle>{selected.subject}</CardTitle>
                    <div className="text-xs text-slate-500">{selected.organization?.name} · {selected.createdBy?.email}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select value={selected.priority} onChange={(e) => updateMeta({ priority: e.target.value })} className="h-8 w-28 text-xs">
                      <option value="LOW">LOW</option><option value="NORMAL">NORMAL</option><option value="HIGH">HIGH</option><option value="URGENT">URGENT</option>
                    </Select>
                    <Select value={selected.status} onChange={(e) => updateMeta({ status: e.target.value })} className="h-8 w-40 text-xs">
                      <option value="OPEN">OPEN</option><option value="PENDING_CUSTOMER">PENDING CUSTOMER</option><option value="PENDING_SUPPORT">PENDING SUPPORT</option><option value="RESOLVED">RESOLVED</option><option value="CLOSED">CLOSED</option>
                    </Select>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2.5">
                    {(selected.messages ?? []).map((m: any) => (
                      <div key={m.id} className={`rounded border p-3 text-xs ${m.isInternal ? 'border-amber-300 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10' : 'border-slate-200 dark:border-[#24344B]'}`}>
                        <div className="flex justify-between text-slate-500">
                          <strong>{m.author?.name} {m.isInternal ? '(Internal Note)' : ''}</strong>
                          <span>{new Date(m.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={sendMessage} className="space-y-2">
                    <Textarea required value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a response or internal staff note…" />
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 text-xs">
                        <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} />
                        Internal staff note (hidden from customer)
                      </label>
                      <Button type="submit" size="sm">{isInternal ? 'Save Note' : 'Send Reply'}</Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}
          </>
        ) : (
          <DataTable columns={leadCols} rows={leads} rowKey={(r) => r.id} />
        )}
      </div>
    </AdminShell>
  );
}
