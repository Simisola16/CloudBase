'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CreditCard, Mail, RefreshCw, Send } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DataTable,
  Input,
  Select,
  StatusBadge,
  Tabs,
  Textarea,
  useToast,
  type Column,
} from '@cloudbase/ui';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { extractPrimarySupportMessage, SupportMessageBody } from '../../../components/support-message-body';
import { apiRequest } from '../../../lib/api-client';

export default function AdminSupportPage() {
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();
  const [tab, setTab] = useState('tickets');
  const [tickets, setTickets] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);

  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [reply, setReply] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [sendingTicketReply, setSendingTicketReply] = useState(false);

  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [leadSubject, setLeadSubject] = useState('');
  const [leadReply, setLeadReply] = useState('');
  const [sendingLeadReply, setSendingLeadReply] = useState(false);

  const openTicket = async (id: string) => {
    try {
      setSelectedTicket(await apiRequest(`/admin/support/tickets/${id}`));
    } catch (err) {
      notify({ tone: 'error', title: 'Could not open ticket', description: (err as Error).message });
    }
  };

  const openLead = async (id: string) => {
    try {
      const detail = await apiRequest<any>(`/admin/leads/${id}`);
      setSelectedLead(detail);
      setLeadSubject(`Re: Your Database Orbit Inquiry (${detail.company})`);
      setLeadReply('');
    } catch (err) {
      notify({ tone: 'error', title: 'Could not open inquiry', description: (err as Error).message });
    }
  };

  const applyDeepLink = (search: string) => {
    const params = new URLSearchParams(search);
    if (params.get('tab') === 'leads' || params.get('lead')) {
      setTab('leads');
    } else if (params.get('ticket')) {
      setTab('tickets');
    }
    const leadId = params.get('lead');
    const ticketId = params.get('ticket');
    if (leadId) void openLead(leadId);
    if (ticketId) void openTicket(ticketId);
  };

  const load = async () => {
    if (!isAdmin) return;
    try {
      const [t, l] = await Promise.all([
        apiRequest<any[]>('/admin/support/tickets'),
        apiRequest<any[]>('/admin/leads'),
      ]);
      setTickets(t);
      setLeads(l);
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load support queue', description: (err as Error).message });
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    void load();
    if (typeof window !== 'undefined') {
      applyDeepLink(window.location.search);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    const onNotifNav = (e: Event) => {
      const href = (e as CustomEvent<{ href?: string }>).detail?.href ?? '';
      if (!href.startsWith('/admin/support')) return;
      const query = href.split('?')[1] ?? '';
      applyDeepLink(query);
    };
    window.addEventListener('cb:notif-nav', onNotifNav);
    return () => window.removeEventListener('cb:notif-nav', onNotifNav);
  }, [isAdmin]);

  const sendTicketMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !reply.trim()) return;
    setSendingTicketReply(true);
    try {
      const res = await apiRequest<{ emailResult?: { sent?: boolean; recipient?: string } }>(
        `/admin/support/tickets/${selectedTicket.id}/messages`,
        { method: 'POST', body: { body: reply, isInternal } },
      );
      setReply('');
      notify({
        tone: 'success',
        title: isInternal ? 'Internal note saved' : 'Reply sent to customer',
        description:
          !isInternal && res.emailResult?.sent
            ? `Branded email delivered to ${res.emailResult.recipient}.`
            : undefined,
      });
      await openTicket(selectedTicket.id);
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Reply failed', description: (err as Error).message });
    } finally {
      setSendingTicketReply(false);
    }
  };

  const updateTicketMeta = async (patch: { status?: string; priority?: string }) => {
    if (!selectedTicket) return;
    await apiRequest(`/admin/support/tickets/${selectedTicket.id}`, { method: 'PATCH', body: patch });
    await openTicket(selectedTicket.id);
    void load();
  };

  const updateLeadStatus = async (status: string) => {
    if (!selectedLead) return;
    await apiRequest(`/admin/leads/${selectedLead.id}`, { method: 'PATCH', body: { status } });
    await openLead(selectedLead.id);
    void load();
  };

  const sendLeadReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLead || !leadReply.trim()) return;
    setSendingLeadReply(true);
    try {
      const res = await apiRequest<{ emailResult?: { sent?: boolean; recipient?: string; message?: string } }>(
        `/admin/leads/${selectedLead.id}/reply`,
        {
          method: 'POST',
          body: {
            subject: leadSubject.trim() || undefined,
            message: leadReply,
          },
        },
      );
      setLeadReply('');
      notify({
        tone: res.emailResult?.sent ? 'success' : 'info',
        title: res.emailResult?.sent ? 'Email reply sent to client' : 'Reply logged',
        description: res.emailResult?.sent
          ? `Delivered professionally to ${selectedLead.email}.`
          : res.emailResult?.message,
      });
      await openLead(selectedLead.id);
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Could not send inquiry reply', description: (err as Error).message });
    } finally {
      setSendingLeadReply(false);
    }
  };

  const ticketCols: Column<any>[] = [
    { key: 'subject', header: 'Subject', render: (r) => <span className="font-medium">{r.subject}</span> },
    {
      key: 'org',
      header: 'Client & Workspace',
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-white">{r.organization?.name ?? '—'}</div>
          <div className="text-[11px] text-slate-500">{r.createdBy?.email ?? '—'}</div>
        </div>
      ),
    },
    { key: 'priority', header: 'Priority', render: (r) => <Badge>{r.priority}</Badge> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'updated', header: 'Updated', render: (r) => new Date(r.updatedAt).toLocaleString() },
  ];

  const leadCols: Column<any>[] = [
    {
      key: 'company',
      header: 'Client & Company',
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-white">{r.company}</div>
          <div className="text-[11px] text-slate-500">
            {r.name} ({r.email})
          </div>
        </div>
      ),
    },
    { key: 'size', header: 'Team Size', render: (r) => r.teamSize ?? '—' },
    {
      key: 'msg',
      header: 'Inquiry',
      render: (r) => {
        const preview = extractPrimarySupportMessage(r.message ?? '');
        return (
          <span className="text-xs text-slate-600 dark:text-[#A8B3C5]">
            {preview.slice(0, 110)}
            {preview.length > 110 ? '…' : ''}
          </span>
        );
      },
    },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: '',
      render: (r) => (
        <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="outline" onClick={() => openLead(r.id)}>
            <Mail className="h-3.5 w-3.5" /> Reply by Email
          </Button>
        </div>
      ),
    },
  ];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Support Queue &amp; Client Inquiries</h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
              Reply directly to customer tickets and enterprise inquiries — every staff reply is automatically delivered by branded email.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-[#3978F6]/30 bg-[#3978F6]/5 px-3.5 py-2.5 text-xs text-slate-700 dark:text-[#C8D5E8]">
          <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#3978F6]" />
          <span>
            Incoming client inquiries, new support tickets, and client ticket replies automatically notify{' '}
            <strong className="font-mono text-slate-900 dark:text-white">olamilekanmuhayad@yahoo.com</strong> and{' '}
            <strong className="font-mono text-slate-900 dark:text-white">villagecoders7@gmail.com</strong>.
          </span>
        </div>

        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            { id: 'tickets', label: 'Support Tickets', count: tickets.length },
            { id: 'leads', label: 'Client Inquiries (Contact Sales)', count: leads.length },
          ]}
        />

        {tab === 'tickets' ? (
          <>
            <DataTable
              columns={ticketCols}
              rows={tickets}
              rowKey={(r) => r.id}
              onRowClick={(r) => openTicket(r.id)}
              emptyTitle="No support tickets yet"
              emptyDescription="Customer support tickets appear here and trigger email alerts automatically."
            />
            {selectedTicket && (
              <Card>
                <CardHeader className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle>{selectedTicket.subject}</CardTitle>
                    <div className="text-xs text-slate-500">
                      {selectedTicket.organization?.name} · {selectedTicket.createdBy?.email}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      value={selectedTicket.priority}
                      onChange={(e) => updateTicketMeta({ priority: e.target.value })}
                      className="h-8 w-28 text-xs"
                    >
                      <option value="LOW">LOW</option>
                      <option value="NORMAL">NORMAL</option>
                      <option value="HIGH">HIGH</option>
                      <option value="URGENT">URGENT</option>
                    </Select>
                    <Select
                      value={selectedTicket.status}
                      onChange={(e) => updateTicketMeta({ status: e.target.value })}
                      className="h-8 w-40 text-xs"
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="PENDING_CUSTOMER">PENDING CUSTOMER</option>
                      <option value="PENDING_SUPPORT">PENDING SUPPORT</option>
                      <option value="RESOLVED">RESOLVED</option>
                      <option value="CLOSED">CLOSED</option>
                    </Select>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2.5">
                    {(selectedTicket.messages ?? []).map((m: any) => (
                      <div
                        key={m.id}
                        className={`rounded border p-3 text-xs ${
                          m.isInternal
                            ? 'border-amber-300 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10'
                            : 'border-slate-200 dark:border-[#24344B]'
                        }`}
                      >
                        <div className="flex justify-between text-slate-500">
                          <strong>
                            {m.author?.name} {m.isInternal ? '(Internal Note)' : ''}
                          </strong>
                          <span>{new Date(m.createdAt).toLocaleString()}</span>
                        </div>
                        <div className="mt-1.5">
                          <SupportMessageBody body={m.body} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={sendTicketMessage} className="space-y-2">
                    <Textarea
                      required
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      placeholder="Write a response (automatically emailed to the client) or internal note…"
                    />
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 text-xs">
                        <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} />
                        Internal staff note (hidden from customer &amp; not emailed)
                      </label>
                      <Button type="submit" size="sm" loading={sendingTicketReply}>
                        <Send className="h-3.5 w-3.5" /> {isInternal ? 'Save Note' : 'Send Reply & Email Client'}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}
          </>
        ) : (
          <>
            <DataTable
              columns={leadCols}
              rows={leads}
              rowKey={(r) => r.id}
              onRowClick={(r) => openLead(r.id)}
              emptyTitle="No client inquiries yet"
              emptyDescription="Inquiries submitted via Contact Sales appear here and alert your admin emails."
            />
            {selectedLead && (
              <Card className="border-[#3978F6]/50">
                <CardHeader className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-[#3978F6]" />
                      <span>
                        {selectedLead.company} — {selectedLead.name}
                      </span>
                    </CardTitle>
                    <div className="mt-0.5 font-mono text-xs text-slate-500">
                      {selectedLead.email}
                      {selectedLead.teamSize ? ` · Team: ${selectedLead.teamSize}` : ''} · Received{' '}
                      {new Date(selectedLead.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href="/admin/subscriptions">
                      <Button size="sm" variant="outline">
                        <CreditCard className="h-3.5 w-3.5" /> Assign Custom Plan
                      </Button>
                    </Link>
                    <Select
                      value={selectedLead.status}
                      onChange={(e) => updateLeadStatus(e.target.value)}
                      className="h-8 w-36 text-xs"
                    >
                      <option value="NEW">NEW</option>
                      <option value="CONTACTED">CONTACTED</option>
                      <option value="QUALIFIED">QUALIFIED</option>
                      <option value="CLOSED">CLOSED</option>
                    </Select>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-[#24344B] dark:bg-[#08111F]">
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Client Inquiry Message
                    </div>
                    <SupportMessageBody body={selectedLead.message} defaultTranscriptOpen />
                  </div>

                  {(selectedLead.replies ?? []).length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Live Conversation &amp; Email Replies
                      </div>
                      {selectedLead.replies.map((rep: any) => {
                        const isGuestMsg = rep.action === 'guest.lead.message';
                        return (
                          <div
                            key={rep.id}
                            className={`rounded-lg border p-3 ${
                              isGuestMsg
                                ? 'border-[#3978F6]/30 bg-[#3978F6]/[0.06] dark:bg-[#3978F6]/10'
                                : 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-500/30 dark:bg-emerald-500/10'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                              <strong className="text-slate-900 dark:text-white">
                                {isGuestMsg
                                  ? `${rep.metadata?.senderName ?? selectedLead.name} (Live Agent Chat)`
                                  : `${rep.metadata?.replyAuthor ?? 'Admin'} · ${rep.metadata?.subject ?? 'Staff Reply'}`}
                              </strong>
                              <span>{new Date(rep.createdAt).toLocaleString()}</span>
                            </div>
                            <p className="mt-1 whitespace-pre-wrap text-slate-700 dark:text-slate-200">
                              {rep.metadata?.message}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <form onSubmit={sendLeadReply} className="space-y-3 border-t border-slate-200 pt-4 dark:border-[#24344B]">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Send Branded Email Reply to {selectedLead.email}
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-600 dark:text-[#A8B3C5]">Email Subject</label>
                      <Input
                        required
                        value={leadSubject}
                        onChange={(e) => setLeadSubject(e.target.value)}
                        placeholder={`Re: Your Database Orbit Inquiry (${selectedLead.company})`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-600 dark:text-[#A8B3C5]">Reply Message</label>
                      <Textarea
                        required
                        rows={4}
                        value={leadReply}
                        onChange={(e) => setLeadReply(e.target.value)}
                        placeholder="Write your personalized reply, custom quote, or onboarding instructions…"
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button type="submit" size="sm" loading={sendingLeadReply}>
                        <Send className="h-3.5 w-3.5" /> Send Email Reply to Client
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </AdminShell>
  );
}
