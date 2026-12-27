'use client';

import React, { useEffect, useState } from 'react';
import { MessageSquare, Plus } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DataTable,
  Input,
  Modal,
  Select,
  StatusBadge,
  Textarea,
  useToast,
  type Column,
} from '@cloudbase/ui';
import { DashboardShell } from '../../../components/dashboard-shell';
import { SupportMessageBody } from '../../../components/support-message-body';
import { useAuth } from '../../../components/providers';
import { apiRequest } from '../../../lib/api-client';

export default function SupportPage() {
  const { activeOrg } = useAuth();
  const { notify } = useToast();
  const [tickets, setTickets] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);

  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('TECHNICAL');
  const [priority, setPriority] = useState('NORMAL');
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      setTickets(await apiRequest<any[]>('/support/tickets'));
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load tickets', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  const openTicket = async (id: string) => {
    try {
      setSelected(await apiRequest(`/support/tickets/${id}`));
    } catch (err) {
      notify({ tone: 'error', title: 'Could not open ticket', description: (err as Error).message });
    }
  };

  useEffect(() => {
    if (!activeOrg) return;
    load();
    const params = new URLSearchParams(window.location.search);
    const ticketId = params.get('ticket');
    if (ticketId) {
      void openTicket(ticketId);
    }
  }, [activeOrg?.id]);

  useEffect(() => {
    const onNotifNav = (e: Event) => {
      const href = (e as CustomEvent<{ href?: string }>).detail?.href ?? '';
      if (!href.startsWith('/dashboard/support')) return;
      const query = href.split('?')[1] ?? '';
      const ticketId = new URLSearchParams(query).get('ticket');
      if (ticketId) void openTicket(ticketId);
    };
    window.addEventListener('cb:notif-nav', onNotifNav);
    return () => window.removeEventListener('cb:notif-nav', onNotifNav);
  }, []);

  const createTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/support/tickets', { method: 'POST', body: { subject, category, priority, message } });
      notify({ tone: 'success', title: 'Support ticket created' });
      setCreateOpen(false);
      setSubject('');
      setMessage('');
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Could not create ticket', description: (err as Error).message });
    }
  };

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      await apiRequest(`/support/tickets/${selected.id}/messages`, { method: 'POST', body: { body: reply } });
      setReply('');
      openTicket(selected.id);
    } catch (err) {
      notify({ tone: 'error', title: 'Reply failed', description: (err as Error).message });
    }
  };

  const columns: Column<any>[] = [
    { key: 'subject', header: 'Subject', render: (r) => <span className="font-medium">{r.subject}</span> },
    { key: 'category', header: 'Category', render: (r) => <Badge>{r.category}</Badge> },
    { key: 'priority', header: 'Priority', render: (r) => <Badge tone={r.priority === 'URGENT' ? 'red' : 'neutral'}>{r.priority}</Badge> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'updated', header: 'Updated', render: (r) => new Date(r.updatedAt).toLocaleString() },
  ];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Support</h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">Open technical or billing tickets and collaborate with Database Orbit support engineers.</p>
          </div>
          <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> New Ticket</Button>
        </div>

        <DataTable
          columns={columns}
          rows={tickets}
          rowKey={(r) => r.id}
          loading={loading}
          onRowClick={(row) => openTicket(row.id)}
          emptyTitle="No support tickets"
          emptyDescription="Create a ticket whenever you need technical, billing or provider integration assistance."
          emptyAction={<Button onClick={() => setCreateOpen(true)}><MessageSquare className="h-4 w-4" /> Open Ticket</Button>}
        />

        {selected && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>{selected.subject}</CardTitle>
                <div className="mt-1 flex gap-2">
                  <Badge>{selected.category}</Badge>
                  <StatusBadge status={selected.status} />
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>Close Panel</Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                {(selected.messages ?? []).map((m: any) => (
                  <div key={m.id} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-[#24344B]">
                    <div className="flex justify-between text-slate-500">
                      <strong className="text-slate-900 dark:text-white">
                        {m.author?.name} {m.author?.isStaff ? '(Database Orbit Support)' : ''}
                      </strong>
                      <span>{new Date(m.createdAt).toLocaleString()}</span>
                    </div>
                    <div className="mt-1.5">
                      <SupportMessageBody body={m.body} />
                    </div>
                  </div>
                ))}
              </div>
              {selected.status !== 'CLOSED' && (
                <form onSubmit={sendReply} className="space-y-2">
                  <Textarea required value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply…" />
                  <Button type="submit" size="sm">Send Reply</Button>
                </form>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Support Ticket">
        <form onSubmit={createTicket} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Subject</label>
            <Input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Unable to connect to cluster" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Category</label>
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="TECHNICAL">Technical</option>
                <option value="BILLING">Billing</option>
                <option value="PROVIDER_INTEGRATION">Provider Integration</option>
                <option value="ACCOUNT">Account</option>
                <option value="OTHER">Other</option>
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Priority</label>
              <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="LOW">Low</option>
                <option value="NORMAL">Normal</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </Select>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">Description</label>
            <Textarea required value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Include deployment ID, region and error details…" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Submit Ticket</Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
