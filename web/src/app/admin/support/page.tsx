'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCheck,
  CreditCard,
  Inbox,
  Lock,
  Mail,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Ticket,
} from 'lucide-react';
import {
  Badge,
  Button,
  Input,
  Select,
  StatusBadge,
  useToast,
} from '@cloudbase/ui';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { AdminSupportPwaBar, playSupportChime } from '../../../components/admin-support-pwa-bar';
import { extractPrimarySupportMessage, SupportMessageBody } from '../../../components/support-message-body';
import { apiRequest } from '../../../lib/api-client';

type FilterMode = 'all' | 'needs_reply' | 'tickets' | 'leads' | 'resolved';

interface UnifiedConversationItem {
  key: string;
  kind: 'ticket' | 'lead';
  id: string;
  title: string;
  clientName: string;
  clientEmail: string;
  workspaceName?: string;
  preview: string;
  status: string;
  priority?: string;
  needsReply: boolean;
  isResolved: boolean;
  updatedAt: string;
}

const QUICK_REPLIES = [
  "Hi! I'm checking this for you right now.",
  'Your Cloud VPS is active and ready to connect.',
  'Could you share a screenshot or error details?',
  'All sorted! Let us know if you need anything else.',
];

const STAFF_ROLES = new Set(['SUPPORT_AGENT', 'PLATFORM_ADMIN', 'SUPER_ADMIN']);

function formatRelativeTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatMessageTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function AdminSupportPage() {
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();

  const [tickets, setTickets] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [filter, setFilter] = useState<FilterMode>('all');
  const [search, setSearch] = useState('');

  // Selected thread (either a Ticket or a Live Chat / Inquiry Lead)
  const [selectedKind, setSelectedKind] = useState<'ticket' | 'lead' | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [loadingThread, setLoadingThread] = useState(false);

  // Fast reply composer state
  const [replyText, setReplyText] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [leadSubject, setLeadSubject] = useState('');
  const [showSubjectEdit, setShowSubjectEdit] = useState(false);
  const [sending, setSending] = useState(false);

  // Sound preference for live incoming messages
  const [soundEnabled, setSoundEnabled] = useState(true);
  const prevNewestTimestampRef = useRef<number>(0);
  const threadEndRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = window.localStorage.getItem('orbit_support_sound');
    if (saved === '0') setSoundEnabled(false);
  }, []);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('orbit_support_sound', next ? '1' : '0');
      }
      if (next) playSupportChime();
      return next;
    });
  };

  const scrollToBottom = useCallback(() => {
    window.requestAnimationFrame(() => {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });
  }, []);

  const openTicket = useCallback(
    async (id: string, opts?: { silent?: boolean }) => {
      if (!opts?.silent) {
        setSelectedKind('ticket');
        setSelectedLead(null);
        setLoadingThread(true);
      }
      try {
        const detail = await apiRequest<any>(`/admin/support/tickets/${id}`);
        setSelectedTicket((prev: any) => {
          const prevLen = prev?.id === detail.id ? (prev.messages?.length ?? 0) : 0;
          const nextLen = detail.messages?.length ?? 0;
          if (!opts?.silent || nextLen > prevLen) {
            scrollToBottom();
          }
          return detail;
        });
      } catch (err) {
        if (!opts?.silent) {
          notify({ tone: 'error', title: 'Could not open ticket', description: (err as Error).message });
        }
      } finally {
        if (!opts?.silent) setLoadingThread(false);
      }
    },
    [notify, scrollToBottom],
  );

  const openLead = useCallback(
    async (id: string, opts?: { silent?: boolean }) => {
      if (!opts?.silent) {
        setSelectedKind('lead');
        setSelectedTicket(null);
        setLoadingThread(true);
        setShowSubjectEdit(false);
      }
      try {
        const detail = await apiRequest<any>(`/admin/leads/${id}`);
        setSelectedLead((prev: any) => {
          const prevLen = prev?.id === detail.id ? (prev.replies?.length ?? 0) : 0;
          const nextLen = detail.replies?.length ?? 0;
          if (!opts?.silent || nextLen > prevLen) {
            scrollToBottom();
          }
          return detail;
        });
        if (!opts?.silent) {
          setLeadSubject(`Re: Your Database Orbit Inquiry (${detail.company || detail.name})`);
        }
      } catch (err) {
        if (!opts?.silent) {
          notify({ tone: 'error', title: 'Could not open live chat', description: (err as Error).message });
        }
      } finally {
        if (!opts?.silent) setLoadingThread(false);
      }
    },
    [notify, scrollToBottom],
  );

  const applyDeepLink = useCallback(
    (searchOrUrl: string) => {
      const q = searchOrUrl.includes('?') ? searchOrUrl.split('?')[1] : searchOrUrl;
      const params = new URLSearchParams(q);
      const leadId = params.get('lead');
      const ticketId = params.get('ticket');
      const tabParam = params.get('tab');
      if (leadId) {
        setFilter('all');
        void openLead(leadId);
      } else if (ticketId) {
        setFilter('all');
        void openTicket(ticketId);
      } else if (tabParam === 'leads') {
        setFilter('leads');
      } else if (tabParam === 'tickets') {
        setFilter('tickets');
      }
    },
    [openLead, openTicket],
  );

  const loadInbox = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!isAdmin) return;
      if (opts?.silent) setRefreshing(true);
      else setLoading(true);
      try {
        const [t, l] = await Promise.all([
          apiRequest<any[]>('/admin/support/tickets'),
          apiRequest<any[]>('/admin/leads'),
        ]);
        const safeTickets = Array.isArray(t) ? t : [];
        const safeLeads = Array.isArray(l) ? l : [];
        setTickets(safeTickets);
        setLeads(safeLeads);

        // Detect brand-new incoming customer activity for subtle live chime
        const newestTs = Math.max(
          0,
          ...safeTickets.map((x) => new Date(x.updatedAt || x.createdAt).getTime() || 0),
          ...safeLeads.map((x) => new Date(x.createdAt).getTime() || 0),
        );
        if (prevNewestTimestampRef.current > 0 && newestTs > prevNewestTimestampRef.current && soundEnabled) {
          playSupportChime();
        }
        prevNewestTimestampRef.current = Math.max(prevNewestTimestampRef.current, newestTs);
      } catch (err) {
        if (!opts?.silent) {
          notify({ tone: 'error', title: 'Failed to load support desk', description: (err as Error).message });
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAdmin, notify, soundEnabled],
  );

  useEffect(() => {
    if (!isAdmin) return;
    void loadInbox();
    if (typeof window !== 'undefined') {
      applyDeepLink(window.location.search);
    }
  }, [isAdmin, loadInbox, applyDeepLink]);

  // Listen to in-app notification bar clicks
  useEffect(() => {
    if (!isAdmin) return;
    const onNotifNav = (e: Event) => {
      const href = (e as CustomEvent<{ href?: string }>).detail?.href ?? '';
      if (!href.startsWith('/admin/support')) return;
      applyDeepLink(href);
    };
    window.addEventListener('cb:notif-nav', onNotifNav);
    return () => window.removeEventListener('cb:notif-nav', onNotifNav);
  }, [isAdmin, applyDeepLink]);

  // Fast 5-second live polling for inbox + currently open conversation (feels real-time on phone!)
  useEffect(() => {
    if (!isAdmin) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void loadInbox({ silent: true });
      if (selectedKind === 'ticket' && selectedTicket?.id) {
        void openTicket(selectedTicket.id, { silent: true });
      } else if (selectedKind === 'lead' && selectedLead?.id) {
        void openLead(selectedLead.id, { silent: true });
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isAdmin, loadInbox, openTicket, openLead, selectedKind, selectedTicket?.id, selectedLead?.id]);

  // Build unified, newest-first conversation list
  const conversations = useMemo<UnifiedConversationItem[]>(() => {
    const items: UnifiedConversationItem[] = [];

    for (const t of tickets) {
      const lastMsg = Array.isArray(t.messages) && t.messages.length > 0 ? t.messages[0] : null;
      const lastFromStaff = lastMsg?.author?.role ? STAFF_ROLES.has(lastMsg.author.role) : false;
      const isResolved = t.status === 'RESOLVED' || t.status === 'CLOSED';
      const needsReply = !isResolved && (t.status === 'OPEN' || t.status === 'PENDING_SUPPORT' || !lastFromStaff);
      const rawPreview = lastMsg?.body ? extractPrimarySupportMessage(lastMsg.body) : t.subject;
      items.push({
        key: `ticket:${t.id}`,
        kind: 'ticket',
        id: t.id,
        title: t.subject,
        clientName: t.createdBy?.name || t.organization?.name || 'Client',
        clientEmail: t.createdBy?.email || '',
        workspaceName: t.organization?.name || undefined,
        preview: rawPreview,
        status: t.status,
        priority: t.priority,
        needsReply,
        isResolved,
        updatedAt: lastMsg?.createdAt || t.updatedAt || t.createdAt,
      });
    }

    for (const l of leads) {
      const isResolved = l.status === 'CLOSED';
      const needsReply = l.status === 'NEW';
      const primary = extractPrimarySupportMessage(l.message || '');
      items.push({
        key: `lead:${l.id}`,
        kind: 'lead',
        id: l.id,
        title: l.company && !/^Orbito Live Support/i.test(l.company) ? `${l.name} · ${l.company}` : l.name || l.email,
        clientName: l.name || 'Visitor',
        clientEmail: l.email || '',
        workspaceName: l.company || undefined,
        preview: primary || 'Live support inquiry',
        status: l.status,
        needsReply,
        isResolved,
        updatedAt: l.createdAt,
      });
    }

    items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return items;
  }, [tickets, leads]);

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((item) => {
      if (filter === 'needs_reply' && !item.needsReply) return false;
      if (filter === 'tickets' && item.kind !== 'ticket') return false;
      if (filter === 'leads' && item.kind !== 'lead') return false;
      if (filter === 'resolved' && !item.isResolved) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.clientName.toLowerCase().includes(q) ||
        item.clientEmail.toLowerCase().includes(q) ||
        (item.workspaceName ?? '').toLowerCase().includes(q) ||
        item.preview.toLowerCase().includes(q)
      );
    });
  }, [conversations, filter, search]);

  const needsReplyCount = useMemo(() => conversations.filter((c) => c.needsReply).length, [conversations]);

  const handleSelectConversation = (item: UnifiedConversationItem) => {
    setReplyText('');
    setIsInternal(false);
    if (item.kind === 'ticket') void openTicket(item.id);
    else void openLead(item.id);
  };

  const handleCloseThread = () => {
    setSelectedKind(null);
    setSelectedTicket(null);
    setSelectedLead(null);
    setReplyText('');
  };

  const sendFastReply = async (e?: React.FormEvent, overrideText?: string) => {
    e?.preventDefault();
    const messageBody = (overrideText ?? replyText).trim();
    if (!messageBody || sending) return;

    setSending(true);
    try {
      if (selectedKind === 'ticket' && selectedTicket) {
        const res = await apiRequest<{ emailResult?: { sent?: boolean; recipient?: string } }>(
          `/admin/support/tickets/${selectedTicket.id}/messages`,
          { method: 'POST', body: { body: messageBody, isInternal } },
        );
        setReplyText('');
        notify({
          tone: 'success',
          title: isInternal ? 'Internal note saved' : 'Reply sent',
          description:
            !isInternal && res.emailResult?.sent ? `Also emailed ${res.emailResult.recipient}` : undefined,
        });
        await openTicket(selectedTicket.id, { silent: true });
        void loadInbox({ silent: true });
      } else if (selectedKind === 'lead' && selectedLead) {
        const res = await apiRequest<{ emailResult?: { sent?: boolean; recipient?: string } }>(
          `/admin/leads/${selectedLead.id}/reply`,
          {
            method: 'POST',
            body: {
              subject: leadSubject.trim() || `Re: Your Database Orbit Support Request`,
              message: messageBody,
            },
          },
        );
        setReplyText('');
        notify({
          tone: 'success',
          title: 'Reply sent to client',
          description: res.emailResult?.sent
            ? `Delivered in Live Chat & emailed ${selectedLead.email}.`
            : 'Delivered live in client chat.',
        });
        await openLead(selectedLead.id, { silent: true });
        void loadInbox({ silent: true });
      }
      scrollToBottom();
    } catch (err) {
      notify({ tone: 'error', title: 'Could not send reply', description: (err as Error).message });
    } finally {
      setSending(false);
    }
  };

  const updateTicketMeta = async (patch: { status?: string; priority?: string }) => {
    if (!selectedTicket) return;
    try {
      await apiRequest(`/admin/support/tickets/${selectedTicket.id}`, { method: 'PATCH', body: patch });
      await openTicket(selectedTicket.id, { silent: true });
      void loadInbox({ silent: true });
      if (patch.status === 'RESOLVED') {
        notify({ tone: 'success', title: 'Ticket marked Resolved' });
      }
    } catch (err) {
      notify({ tone: 'error', title: 'Update failed', description: (err as Error).message });
    }
  };

  const updateLeadStatus = async (status: string) => {
    if (!selectedLead) return;
    try {
      await apiRequest(`/admin/leads/${selectedLead.id}`, { method: 'PATCH', body: { status } });
      await openLead(selectedLead.id, { silent: true });
      void loadInbox({ silent: true });
      if (status === 'CLOSED') {
        notify({ tone: 'success', title: 'Conversation closed' });
      }
    } catch (err) {
      notify({ tone: 'error', title: 'Update failed', description: (err as Error).message });
    }
  };

  const hasOpenThread = Boolean(
    (selectedKind === 'ticket' && selectedTicket) || (selectedKind === 'lead' && selectedLead),
  );

  // Build normalized message bubbles for whichever thread is open
  const threadMessages = useMemo(() => {
    if (selectedKind === 'ticket' && selectedTicket) {
      return (selectedTicket.messages ?? []).map((m: any) => {
        const isStaff = m.author?.role ? STAFF_ROLES.has(m.author.role) : false;
        return {
          id: m.id,
          sender: isStaff ? ('staff' as const) : ('client' as const),
          isInternal: Boolean(m.isInternal),
          authorLabel: m.isInternal ? 'Internal Note' : isStaff ? 'Agent' : m.author?.name || selectedTicket.createdBy?.name || 'Client',
          body: m.body,
          createdAt: m.createdAt,
        };
      });
    }
    if (selectedKind === 'lead' && selectedLead) {
      const list: Array<{
        id: string;
        sender: 'staff' | 'client';
        isInternal: boolean;
        authorLabel: string;
        body: string;
        createdAt: string;
      }> = [
        {
          id: `init-${selectedLead.id}`,
          sender: 'client',
          isInternal: false,
          authorLabel: selectedLead.name || selectedLead.email || 'Visitor',
          body: selectedLead.message || '',
          createdAt: selectedLead.createdAt,
        },
      ];
      for (const rep of selectedLead.replies ?? []) {
        const isGuest = rep.action === 'guest.lead.message';
        const text = rep.metadata?.message;
        if (!text) continue;
        list.push({
          id: rep.id,
          sender: isGuest ? 'client' : 'staff',
          isInternal: false,
          authorLabel: isGuest ? rep.metadata?.senderName || selectedLead.name || 'Visitor' : 'Agent',
          body: text,
          createdAt: rep.createdAt,
        });
      }
      return list;
    }
    return [];
  }, [selectedKind, selectedTicket, selectedLead]);

  return (
    <AdminShell>
      <div className="space-y-3 sm:space-y-4">
        {/* Compact Top Header (hides on mobile when inside an active full-screen chat thread) */}
        <div className={`${hasOpenThread ? 'hidden lg:block' : 'block'} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  Support Desk
                </h1>
                {needsReplyCount > 0 && (
                  <Badge tone="amber">
                    {needsReplyCount} needs reply
                  </Badge>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
                Fast mobile &amp; desktop live inbox for customer tickets and Orbito live agent chats.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadInbox({ silent: conversations.length > 0 })}
                disabled={refreshing}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </Button>
            </div>
          </div>

          {/* PWA Install + Real Phone Push Notifications Control Strip */}
          <AdminSupportPwaBar
            soundEnabled={soundEnabled}
            onToggleSound={toggleSound}
            onPushMessageReceived={() => {
              if (soundEnabled) playSupportChime();
              void loadInbox({ silent: true });
              if (selectedKind === 'ticket' && selectedTicket?.id) {
                void openTicket(selectedTicket.id, { silent: true });
              } else if (selectedKind === 'lead' && selectedLead?.id) {
                void openLead(selectedLead.id, { silent: true });
              }
            }}
            onNotificationNavigate={(url) => {
              applyDeepLink(url);
            }}
          />
        </div>

        {/* ───────────── MAIN SPLIT-PANE / MOBILE FULL-SCREEN MESSAGING DESK ───────────── */}
        <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:h-[calc(100dvh-16.5rem)] lg:min-h-[540px] lg:grid-cols-12 dark:border-[#24344B] dark:bg-[#0B1526]">
          {/* LEFT PANE: Unified Live Inbox */}
          <div
            className={`flex flex-col border-slate-200 lg:col-span-5 xl:col-span-4 lg:border-r dark:border-[#24344B] ${
              hasOpenThread ? 'hidden lg:flex' : 'flex min-h-[65dvh] lg:min-h-0'
            }`}
          >
            {/* Search & Filter Pills */}
            <div className="space-y-2.5 border-b border-slate-200 p-3 dark:border-[#24344B]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search clients, emails, tickets…"
                  className="h-9 pl-8 text-xs"
                />
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {[
                  { id: 'all' as const, label: 'All', count: conversations.length },
                  { id: 'needs_reply' as const, label: 'Needs Reply', count: needsReplyCount },
                  { id: 'tickets' as const, label: 'Tickets', count: tickets.length },
                  { id: 'leads' as const, label: 'Live Chats', count: leads.length },
                  { id: 'resolved' as const, label: 'Resolved' },
                ].map((pill) => {
                  const active = filter === pill.id;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setFilter(pill.id)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? 'bg-[#3978F6] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#101D30] dark:text-[#A8B3C5] dark:hover:bg-[#16263E]'
                      }`}
                    >
                      <span>{pill.label}</span>
                      {typeof pill.count === 'number' && pill.count > 0 && (
                        <span
                          className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] ${
                            active
                              ? 'bg-white/20 text-white'
                              : pill.id === 'needs_reply'
                                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                                : 'bg-slate-200/80 text-slate-600 dark:bg-[#1D2D44] dark:text-slate-300'
                          }`}
                        >
                          {pill.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Inbox List */}
            <div className="flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-[#1A2940]">
              {loading && conversations.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">Loading support inbox…</div>
              ) : filteredConversations.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-[#101D30]">
                    <Inbox className="h-5 w-5" />
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">Inbox clear</div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-[#A8B3C5]">
                    {search ? 'No conversations match your search.' : 'New client tickets and Orbito live chats will appear here automatically.'}
                  </p>
                </div>
              ) : (
                filteredConversations.map((item) => {
                  const isActive =
                    (selectedKind === 'ticket' && item.kind === 'ticket' && selectedTicket?.id === item.id) ||
                    (selectedKind === 'lead' && item.kind === 'lead' && selectedLead?.id === item.id);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleSelectConversation(item)}
                      className={`flex w-full items-start gap-3 px-3.5 py-3.5 text-left transition-colors active:bg-slate-100 dark:active:bg-[#16263E] ${
                        isActive
                          ? 'bg-[#3978F6]/10 dark:bg-[#3978F6]/15'
                          : 'hover:bg-slate-50 dark:hover:bg-[#0F1C30]'
                      }`}
                    >
                      <div
                        className={`relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                          item.kind === 'ticket'
                            ? 'bg-[#3978F6]/15 text-[#3978F6] dark:text-[#55A6FF]'
                            : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {item.kind === 'ticket' ? (
                          <Ticket className="h-4 w-4" />
                        ) : (
                          <MessageSquare className="h-4 w-4" />
                        )}
                        {item.needsReply && (
                          <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                            {item.clientName}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-slate-400">
                            {formatRelativeTime(item.updatedAt)}
                          </span>
                        </div>
                        <div className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                          {item.title}
                        </div>
                        <p className="line-clamp-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                          {item.preview}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <Badge tone={item.kind === 'ticket' ? 'blue' : 'green'} className="text-[9px] px-1.5 py-0">
                            {item.kind === 'ticket' ? 'Ticket' : 'Live Chat'}
                          </Badge>
                          <StatusBadge status={item.status} />
                          {item.priority && item.priority !== 'NORMAL' && (
                            <Badge tone={item.priority === 'URGENT' || item.priority === 'HIGH' ? 'red' : 'neutral'} className="text-[9px]">
                              {item.priority}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT PANE: Fast-Reply Conversation View (Full-screen on mobile!) */}
          <div
            className={`flex flex-col lg:col-span-7 xl:col-span-8 ${
              hasOpenThread
                ? 'fixed inset-0 z-50 flex h-[100dvh] bg-white lg:static lg:z-auto lg:h-full dark:bg-[#08111F]'
                : 'hidden lg:flex'
            }`}
          >
            {!hasOpenThread ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#3978F6]/10 text-[#3978F6] dark:text-[#55A6FF]">
                  <MessageSquare className="h-6 w-6" />
                </div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Select a conversation to reply
                </h2>
                <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-[#A8B3C5]">
                  Tap any support ticket or Orbito live chat on the left. Your replies appear live in the customer&apos;s chat and are automatically sent by email.
                </p>
              </div>
            ) : (
              <>
                {/* Sticky Conversation Header */}
                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur sm:px-4 lg:pt-2.5 dark:border-[#24344B] dark:bg-[#0B1526]/95">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleCloseThread}
                      aria-label="Back to inbox"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 lg:hidden dark:border-[#24344B] dark:text-slate-200 dark:hover:bg-[#16263E]"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h2 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {selectedKind === 'ticket'
                            ? selectedTicket?.subject
                            : selectedLead?.name || selectedLead?.email}
                        </h2>
                        <Badge tone={selectedKind === 'ticket' ? 'blue' : 'green'} className="hidden sm:inline-flex text-[10px]">
                          {selectedKind === 'ticket' ? 'Ticket' : 'Live Chat'}
                        </Badge>
                      </div>
                      <div className="truncate font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                        {selectedKind === 'ticket'
                          ? `${selectedTicket?.organization?.name ?? ''} · ${selectedTicket?.createdBy?.email ?? ''}`
                          : `${selectedLead?.email ?? ''}${selectedLead?.company ? ` · ${selectedLead.company}` : ''}`}
                      </div>
                    </div>
                  </div>

                  {/* Quick Status Controls */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    {selectedKind === 'ticket' && selectedTicket && (
                      <>
                        {selectedTicket.status !== 'RESOLVED' && selectedTicket.status !== 'CLOSED' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void updateTicketMeta({ status: 'RESOLVED' })}
                            className="h-8 px-2.5 text-[11px] border-emerald-500/40 text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/10"
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Resolve</span>
                          </Button>
                        )}
                        <Select
                          value={selectedTicket.status}
                          onChange={(e) => void updateTicketMeta({ status: e.target.value })}
                          className="h-8 w-28 sm:w-36 text-[11px]"
                        >
                          <option value="OPEN">OPEN</option>
                          <option value="PENDING_CUSTOMER">PENDING CLIENT</option>
                          <option value="PENDING_SUPPORT">NEEDS REPLY</option>
                          <option value="RESOLVED">RESOLVED</option>
                          <option value="CLOSED">CLOSED</option>
                        </Select>
                      </>
                    )}

                    {selectedKind === 'lead' && selectedLead && (
                      <>
                        <Link href="/admin/subscriptions" className="hidden sm:inline-flex">
                          <Button size="sm" variant="outline" className="h-8 px-2.5 text-[11px]">
                            <CreditCard className="h-3.5 w-3.5" /> Assign Plan
                          </Button>
                        </Link>
                        <Select
                          value={selectedLead.status}
                          onChange={(e) => void updateLeadStatus(e.target.value)}
                          className="h-8 w-28 sm:w-32 text-[11px]"
                        >
                          <option value="NEW">NEW</option>
                          <option value="CONTACTED">CONTACTED</option>
                          <option value="QUALIFIED">QUALIFIED</option>
                          <option value="CLOSED">CLOSED</option>
                        </Select>
                      </>
                    )}
                  </div>
                </div>

                {/* Scrollable WhatsApp-Style Chat Thread */}
                <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/80 px-3 py-4 sm:px-5 dark:bg-[#08111F]">
                  {loadingThread && threadMessages.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-500">Loading conversation…</div>
                  ) : (
                    threadMessages.map((msg: {
                      id: string;
                      sender: 'staff' | 'client';
                      isInternal: boolean;
                      authorLabel: string;
                      body: string;
                      createdAt: string;
                    }) => {
                      const isStaff = msg.sender === 'staff';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isStaff ? 'items-end' : 'items-start'}`}
                        >
                          <div className="mb-1 flex items-center gap-1.5 px-1 text-[10px] text-slate-500 dark:text-[#7E90AC]">
                            {msg.isInternal && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 font-semibold text-amber-600 dark:text-amber-300">
                                <Lock className="h-2.5 w-2.5" /> Internal
                              </span>
                            )}
                            <span className="font-medium">{msg.authorLabel}</span>
                            <span>·</span>
                            <span>{formatMessageTime(msg.createdAt)}</span>
                          </div>
                          <div
                            className={`max-w-[92%] sm:max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                              msg.isInternal
                                ? 'border border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-100'
                                : isStaff
                                  ? 'rounded-br-sm bg-[#3978F6] text-white'
                                  : 'rounded-bl-sm border border-slate-200 bg-white text-slate-800 dark:border-[#24344B] dark:bg-[#101D30] dark:text-slate-100'
                            }`}
                          >
                            {isStaff && !msg.isInternal ? (
                              <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                            ) : (
                              <SupportMessageBody body={msg.body} />
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={threadEndRef} />
                </div>

                {/* Sticky Bottom Fast-Reply Composer (Thumb-friendly on mobile!) */}
                <div className="shrink-0 border-t border-slate-200 bg-white px-3 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-4 dark:border-[#24344B] dark:bg-[#0B1526]">
                  {/* 1-Tap Quick Reply Chips */}
                  <div className="mb-2 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#3978F6]" />
                    {QUICK_REPLIES.map((snippet) => (
                      <button
                        key={snippet}
                        type="button"
                        onClick={() => {
                          setReplyText(snippet);
                          composerRef.current?.focus();
                        }}
                        className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 transition-colors hover:border-[#3978F6]/50 hover:bg-[#3978F6]/10 hover:text-[#3978F6] dark:border-[#24344B] dark:bg-[#101D30] dark:text-slate-300 dark:hover:text-[#55A6FF]"
                      >
                        {snippet}
                      </button>
                    ))}
                  </div>

                  {/* Optional Email Subject Editor for Live Chat / Lead replies */}
                  {selectedKind === 'lead' && showSubjectEdit && (
                    <div className="mb-2">
                      <Input
                        value={leadSubject}
                        onChange={(e) => setLeadSubject(e.target.value)}
                        placeholder="Email subject line"
                        className="h-8 text-xs"
                      />
                    </div>
                  )}

                  <form onSubmit={(e) => void sendFastReply(e)} className="space-y-2">
                    <div className="flex items-end gap-2">
                      <textarea
                        ref={composerRef}
                        rows={2}
                        required
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey && typeof window !== 'undefined' && window.innerWidth >= 1024) {
                            e.preventDefault();
                            void sendFastReply();
                          }
                        }}
                        placeholder={
                          isInternal
                            ? 'Write an internal staff note (hidden from client)…'
                            : 'Type a fast reply… (sent live in chat & email)'
                        }
                        className="min-h-[44px] max-h-32 flex-1 resize-none rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm sm:text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3978F6] focus:bg-white focus:outline-none dark:border-[#24344B] dark:bg-[#08111F] dark:text-white dark:focus:bg-[#0C182B]"
                      />
                      <Button
                        type="submit"
                        loading={sending}
                        disabled={!replyText.trim()}
                        className="h-11 shrink-0 rounded-xl px-4"
                        aria-label="Send reply"
                      >
                        <Send className="h-4 w-4" />
                        <span className="hidden sm:inline">{isInternal ? 'Note' : 'Send'}</span>
                      </Button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                      {selectedKind === 'ticket' ? (
                        <label className="inline-flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={isInternal}
                            onChange={(e) => setIsInternal(e.target.checked)}
                            className="rounded border-slate-300"
                          />
                          <span>Internal staff note (not sent to client)</span>
                        </label>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowSubjectEdit((v) => !v)}
                          className="inline-flex items-center gap-1 hover:text-[#3978F6] dark:hover:text-[#55A6FF]"
                        >
                          <Mail className="h-3 w-3" />
                          <span>{showSubjectEdit ? 'Hide email subject' : 'Edit email subject'}</span>
                        </button>
                      )}
                      <span className="hidden sm:inline text-[10px]">Press Enter to send · Shift+Enter for new line</span>
                    </div>
                  </form>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
