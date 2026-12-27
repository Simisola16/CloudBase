'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Headphones,
  Mail,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ASSISTANT_STARTER_PROMPTS,
  ORBITO_NAME,
  queryTrainedKnowledge,
  type AssistantAction,
  type AssistantReply,
} from '@cloudbase/shared';
import { apiRequest } from '../lib/api-client';
import { useAuth } from './providers';
import { extractPrimarySupportMessage } from './support-message-body';

type ChatTab = 'ai' | 'agent';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: Array<{ title: string; href: string }>;
  followUps?: string[];
  codeSnippet?: { label: string; language: string; code: string };
  mode?: string;
  action?: AssistantAction;
}

interface HandoffResponse {
  received: boolean;
  kind: 'guest_email' | 'ticket';
  email: string;
  ticketId?: string;
  leadId?: string;
  guestChatToken?: string;
}

interface AgentChatBubble {
  id: string;
  sender: 'client' | 'agent';
  authorName: string;
  body: string;
  createdAt: string;
}

interface TicketSummary {
  id: string;
  subject: string;
  status: string;
  updatedAt: string;
}

interface GuestAgentSessionResponse {
  leadId: string;
  email: string;
  name: string;
  status: string;
  messages: AgentChatBubble[];
}

const EMAIL_EXTRACT_RE = /\b([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})\b/i;
const GUEST_CHAT_STORAGE_KEY = 'cb_orbito_guest_agent_token';

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text:
    `Hi! I'm **${ORBITO_NAME}**, your **Database Orbit** AI assistant.\n\n` +
    'Ask me anything about our **Linux & Windows Cloud VPS plans**, pricing, global regions, SSH/RDP access, card billing, PDF invoices, or account security — or switch to the **Live Agent** tab anytime to chat directly with a human.',
  followUps: [
    ASSISTANT_STARTER_PROMPTS[0],
    ASSISTANT_STARTER_PROMPTS[1],
    ASSISTANT_STARTER_PROMPTS[2],
    ASSISTANT_STARTER_PROMPTS[5],
  ],
};

export function renderFormattedText(text: string) {
  return text.split('\n').map((line, i) => {
    if (line.trim() === '---') {
      return <hr key={i} className="my-2 border-slate-200 dark:border-[#24344B]" />;
    }
    if (line.trim() === '') return <div key={i} className="h-1.5" />;

    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|_[^_]+_)/g);
    const rendered = parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code
            key={idx}
            className="rounded bg-slate-200/80 px-1 py-0.5 font-mono text-[11px] text-slate-900 dark:bg-[#08111F] dark:text-[#55A6FF]"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith('_') && part.endsWith('_')) {
        return (
          <em key={idx} className="text-slate-500 dark:text-[#A8B3C5]">
            {part.slice(1, -1)}
          </em>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });

    if (line.startsWith('- ')) {
      return (
        <div key={i} className="flex gap-1.5 pl-1">
          <span className="text-[#3978F6]">•</span>
          <span>{rendered}</span>
        </div>
      );
    }

    return (
      <p key={i} className="leading-relaxed">
        {rendered}
      </p>
    );
  });
}

function formatShortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function ChatAssistant({
  openExternal,
  onOpenChange,
}: {
  openExternal?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const { user, activeOrg } = useAuth();
  const isAuthenticated = Boolean(user);

  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<ChatTab>('ai');

  // ── Orbito AI Tab State ──
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // ── Live Human Agent Tab State ──
  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [activeTicketSubject, setActiveTicketSubject] = useState<string>('');
  const [activeTicketStatus, setActiveTicketStatus] = useState<string>('');
  const [creatingNewThread, setCreatingNewThread] = useState(false);

  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [guestEmail, setGuestEmail] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestActiveEmail, setGuestActiveEmail] = useState('');
  const [guestStartMessage, setGuestStartMessage] = useState('');

  const [agentMessages, setAgentMessages] = useState<AgentChatBubble[]>([]);
  const [agentInput, setAgentInput] = useState('');
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentSending, setAgentSending] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [unreadAgentCount, setUnreadAgentCount] = useState(0);
  const seenAgentMsgCountRef = useRef<number>(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const agentScrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const agentInputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  useEffect(() => {
    if (openExternal !== undefined) setOpen(openExternal);
  }, [openExternal]);

  // Restore saved guest live-agent token on mount
  useEffect(() => {
    if (typeof window === 'undefined' || isAuthenticated) return;
    const saved = window.localStorage.getItem(GUEST_CHAT_STORAGE_KEY);
    if (saved) setGuestToken(saved);
  }, [isAuthenticated]);

  const setOpenState = (next: boolean) => {
    setOpen(next);
    onOpenChangeRef.current?.(next);
  };

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      if (activeTab === 'ai') inputRef.current?.focus();
      else agentInputRef.current?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && panelRef.current?.contains(document.activeElement)) {
        setOpen(false);
        onOpenChangeRef.current?.(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, activeTab]);

  useEffect(() => {
    if (scrollRef.current && activeTab === 'ai') {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, thinking, open, activeTab]);

  useEffect(() => {
    if (agentScrollRef.current && activeTab === 'agent') {
      agentScrollRef.current.scrollTop = agentScrollRef.current.scrollHeight;
    }
  }, [agentMessages, agentSending, open, activeTab, creatingNewThread]);

  // Reset unread indicator when viewing Live Agent tab
  useEffect(() => {
    if (open && activeTab === 'agent') {
      const staffCount = agentMessages.filter((m) => m.sender === 'agent').length;
      seenAgentMsgCountRef.current = staffCount;
      setUnreadAgentCount(0);
    }
  }, [open, activeTab, agentMessages]);

  const getRecentAiTranscript = () =>
    messages
      .filter((m) => m.id !== 'welcome')
      .slice(-8)
      .map((m) => ({
        role: m.role,
        text: m.text.slice(0, 350),
      }));

  const getRecentContextNote = (list: ChatMessage[]): string => {
    const userMsgs = list.filter((m) => m.role === 'user').slice(-3);
    const nonEscalation = [...userMsgs]
      .reverse()
      .find((m) => !/\b(human|real person|live agent|talk to|speak to|agent)\b/i.test(m.text));
    return nonEscalation?.text ?? '';
  };

  // ── Load signed-in customer ticket detail ──
  const loadTicketThread = useCallback(
    async (ticketId: string, silent = false) => {
      if (!isAuthenticated || !activeOrg) return;
      if (!silent) setAgentLoading(true);
      try {
        const detail = await apiRequest<{
          id: string;
          subject: string;
          status: string;
          messages: Array<{
            id: string;
            body: string;
            createdAt: string;
            author?: { name?: string; isStaff?: boolean };
          }>;
        }>(`/support/tickets/${ticketId}`);

        const mapped: AgentChatBubble[] = (detail.messages ?? []).map((m) => ({
          id: m.id,
          sender: m.author?.isStaff ? 'agent' : 'client',
          authorName: m.author?.isStaff
            ? m.author?.name || 'Database Orbit Agent'
            : m.author?.name || user?.name || 'You',
          body: m.author?.isStaff ? m.body : extractPrimarySupportMessage(m.body),
          createdAt: m.createdAt,
        }));

        setActiveTicketId(detail.id);
        setActiveTicketSubject(detail.subject);
        setActiveTicketStatus(detail.status);
        setAgentMessages(mapped);
        setAgentError(null);

        const staffCount = mapped.filter((m) => m.sender === 'agent').length;
        if (!open || activeTab !== 'agent') {
          if (staffCount > seenAgentMsgCountRef.current) {
            setUnreadAgentCount(staffCount - seenAgentMsgCountRef.current);
          }
        } else {
          seenAgentMsgCountRef.current = staffCount;
          setUnreadAgentCount(0);
        }
      } catch (err) {
        if (!silent) {
          setAgentError(err instanceof Error ? err.message : 'Unable to load agent conversation.');
        }
      } finally {
        if (!silent) setAgentLoading(false);
      }
    },
    [isAuthenticated, activeOrg, user?.name, open, activeTab],
  );

  // ── Load signed-in customer ticket list ──
  const loadSignedInAgentChats = useCallback(
    async (silent = false) => {
      if (!isAuthenticated || !activeOrg) return;
      if (!silent) setAgentLoading(true);
      try {
        const list = await apiRequest<TicketSummary[]>('/support/tickets');
        const safeList = Array.isArray(list) ? list : [];
        setTickets(safeList);
        if (!creatingNewThread) {
          const targetId =
            activeTicketId && safeList.some((t) => t.id === activeTicketId)
              ? activeTicketId
              : (safeList.find((t) => t.status !== 'CLOSED')?.id ?? safeList[0]?.id ?? null);
          if (targetId) {
            await loadTicketThread(targetId, silent);
          } else {
            setActiveTicketId(null);
            setAgentMessages([]);
          }
        }
      } catch {
        // Ignore transient failures
      } finally {
        if (!silent) setAgentLoading(false);
      }
    },
    [isAuthenticated, activeOrg, activeTicketId, creatingNewThread, loadTicketThread],
  );

  // ── Load guest agent chat session ──
  const loadGuestAgentChat = useCallback(
    async (token: string, silent = false) => {
      if (!silent) setAgentLoading(true);
      try {
        const session = await apiRequest<GuestAgentSessionResponse>(
          `/assistant/agent-chat/${encodeURIComponent(token)}`,
          { organizationId: null, skipAuthRetry: true },
        );
        setGuestActiveEmail(session.email);
        setActiveTicketStatus(session.status);
        setAgentMessages(session.messages ?? []);
        setAgentError(null);

        const staffCount = (session.messages ?? []).filter((m) => m.sender === 'agent').length;
        if (!open || activeTab !== 'agent') {
          if (staffCount > seenAgentMsgCountRef.current) {
            setUnreadAgentCount(staffCount - seenAgentMsgCountRef.current);
          }
        } else {
          seenAgentMsgCountRef.current = staffCount;
          setUnreadAgentCount(0);
        }
      } catch {
        if (!silent) {
          // Invalid or expired guest token — reset cleanly to start form
          if (typeof window !== 'undefined') window.localStorage.removeItem(GUEST_CHAT_STORAGE_KEY);
          setGuestToken(null);
          setAgentMessages([]);
        }
      } finally {
        if (!silent) setAgentLoading(false);
      }
    },
    [open, activeTab],
  );

  // Initial load when opening Live Agent tab
  useEffect(() => {
    if (!open || activeTab !== 'agent') return;
    if (isAuthenticated && activeOrg) {
      void loadSignedInAgentChats();
    } else if (!isAuthenticated && guestToken) {
      void loadGuestAgentChat(guestToken);
    }
  }, [open, activeTab, isAuthenticated, activeOrg?.id, guestToken, loadSignedInAgentChats, loadGuestAgentChat]);

  // Live 5-second polling while agent chat is active
  useEffect(() => {
    if (!open || activeTab !== 'agent') return;
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (isAuthenticated && activeTicketId && !creatingNewThread) {
        void loadTicketThread(activeTicketId, true);
      } else if (!isAuthenticated && guestToken) {
        void loadGuestAgentChat(guestToken, true);
      }
    }, 5000);
    return () => window.clearInterval(interval);
  }, [
    open,
    activeTab,
    isAuthenticated,
    activeTicketId,
    creatingNewThread,
    guestToken,
    loadTicketThread,
    loadGuestAgentChat,
  ]);

  const switchToAgentTab = (prefill?: string) => {
    setActiveTab('agent');
    setAgentError(null);
    const suggestion = (prefill ?? getRecentContextNote(messages)).trim();
    if (suggestion) {
      if (!isAuthenticated && !guestToken && !guestStartMessage) {
        setGuestStartMessage(suggestion);
      } else if ((isAuthenticated || guestToken) && !agentInput) {
        setAgentInput(suggestion);
      }
    }
  };

  // ── Start new guest live agent chat ──
  const handleStartGuestAgentChat = async (e: React.FormEvent) => {
    e.preventDefault();
    setAgentError(null);
    const cleanEmail = guestEmail.trim().toLowerCase();
    const cleanMsg = guestStartMessage.trim();
    if (!EMAIL_EXTRACT_RE.test(cleanEmail)) {
      setAgentError('Please enter a valid active email address so our human agent can reach you.');
      return;
    }
    if (!cleanMsg) {
      setAgentError('Please enter your message for our live agent.');
      return;
    }
    setAgentSending(true);
    try {
      const res = await apiRequest<HandoffResponse>('/assistant/handoff', {
        method: 'POST',
        organizationId: null,
        skipAuthRetry: true,
        body: {
          email: cleanEmail,
          name: guestName.trim() || undefined,
          message: cleanMsg,
          transcript: getRecentAiTranscript(),
        },
      });
      if (res.guestChatToken) {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(GUEST_CHAT_STORAGE_KEY, res.guestChatToken);
        }
        setGuestToken(res.guestChatToken);
        setGuestActiveEmail(res.email);
        setGuestStartMessage('');
        await loadGuestAgentChat(res.guestChatToken);
      }
    } catch (err) {
      setAgentError(err instanceof Error ? err.message : 'Unable to start agent chat right now.');
    } finally {
      setAgentSending(false);
    }
  };

  // ── Send message in Live Agent tab (both signed-in & guest) ──
  const handleSendAgentMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = agentInput.trim();
    if (!text || agentSending) return;
    setAgentError(null);
    setAgentSending(true);

    try {
      if (isAuthenticated && activeOrg) {
        if (activeTicketId && !creatingNewThread && activeTicketStatus !== 'CLOSED') {
          await apiRequest(`/support/tickets/${activeTicketId}/messages`, {
            method: 'POST',
            body: { body: text },
          });
          setAgentInput('');
          await loadTicketThread(activeTicketId, true);
        } else {
          const res = await apiRequest<HandoffResponse>('/assistant/handoff', {
            method: 'POST',
            body: {
              message: text,
              transcript: getRecentAiTranscript(),
            },
          });
          setAgentInput('');
          setCreatingNewThread(false);
          if (res.ticketId) {
            setActiveTicketId(res.ticketId);
            await loadSignedInAgentChats(true);
            await loadTicketThread(res.ticketId, true);
          }
        }
      } else if (guestToken) {
        await apiRequest(`/assistant/agent-chat/${encodeURIComponent(guestToken)}/messages`, {
          method: 'POST',
          organizationId: null,
          skipAuthRetry: true,
          body: { message: text },
        });
        setAgentInput('');
        await loadGuestAgentChat(guestToken, true);
      }
    } catch (err) {
      setAgentError(err instanceof Error ? err.message : 'Could not send message. Please try again.');
    } finally {
      setAgentSending(false);
    }
  };

  const resetGuestAgentChat = () => {
    if (typeof window !== 'undefined') window.localStorage.removeItem(GUEST_CHAT_STORAGE_KEY);
    setGuestToken(null);
    setGuestActiveEmail('');
    setAgentMessages([]);
    setAgentError(null);
  };

  // ── Orbito AI Tab Message Sending ──
  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setThinking(true);

    try {
      const res = await apiRequest<AssistantReply>('/assistant/chat', {
        method: 'POST',
        body: { message: trimmed, isAuthenticated },
        skipAuthRetry: true,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          sources: res.sources,
          followUps: res.suggestedFollowUps,
          codeSnippet: res.codeSnippet,
          mode: res.mode,
          action: res.action,
        },
      ]);
    } catch {
      const local = queryTrainedKnowledge(trimmed, [], undefined, { isAuthenticated });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: local.reply,
          sources: local.sources,
          followUps: local.suggestedFollowUps,
          codeSnippet: local.codeSnippet,
          mode: local.mode,
          action: local.action,
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  const copyCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const resetChat = () => {
    setMessages([INITIAL_MESSAGE]);
  };

  const hasActiveAgentConversation = isAuthenticated
    ? Boolean(activeTicketId && !creatingNewThread)
    : Boolean(guestToken);

  return (
    <>
      {/* Floating Launcher Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpenState(true)}
          aria-label={`Open ${ORBITO_NAME} & Live Agent Chat`}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-full border border-[#3978F6]/50 bg-[#08111F] px-4 py-3 text-xs font-semibold text-white shadow-2xl transition-all hover:scale-[1.02] hover:border-[#55A6FF] hover:bg-[#101D30]"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </span>
          <Bot className="h-4 w-4 text-[#55A6FF]" />
          <span>Ask {ORBITO_NAME}</span>
          {unreadAgentCount > 0 && (
            <span className="rounded-full bg-emerald-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
              {unreadAgentCount}
            </span>
          )}
        </button>
      )}

      {/* Chat Panel */}
      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={`${ORBITO_NAME} & Live Support Agent`}
          className={`fixed bottom-4 right-4 z-50 flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl transition-all dark:border-[#24344B] dark:bg-[#0D182A] ${
            expanded
              ? 'h-[84vh] w-[min(94vw,640px)]'
              : 'h-[min(80vh,620px)] w-[min(94vw,430px)]'
          }`}
        >
          {/* Header */}
          <div className="bg-[#08111F] text-white">
            <div className="flex items-center justify-between px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                    activeTab === 'agent'
                      ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-400'
                      : 'border-[#3978F6]/40 bg-[#3978F6]/20 text-[#55A6FF]'
                  }`}
                >
                  {activeTab === 'agent' ? <Headphones className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <span>{activeTab === 'agent' ? 'Live Support Agent' : ORBITO_NAME}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9px] font-medium ${
                        activeTab === 'agent'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-[#3978F6]/20 text-[#7CB8FF]'
                      }`}
                    >
                      {activeTab === 'agent' ? 'HUMAN' : 'AI'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-[#A8B3C5]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    {activeTab === 'agent'
                      ? 'Direct chat with Database Orbit Specialists'
                      : 'Database Orbit AI Assistant · Instant Answers'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {activeTab === 'ai' ? (
                  <button
                    type="button"
                    title="Reset AI conversation"
                    onClick={resetChat}
                    className="rounded p-1.5 text-[#A8B3C5] hover:bg-[#16263E] hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    title="Refresh agent messages"
                    onClick={() => {
                      if (isAuthenticated && activeTicketId) void loadTicketThread(activeTicketId);
                      else if (!isAuthenticated && guestToken) void loadGuestAgentChat(guestToken);
                    }}
                    className="rounded p-1.5 text-[#A8B3C5] hover:bg-[#16263E] hover:text-white"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${agentLoading ? 'animate-spin' : ''}`} />
                  </button>
                )}
                <button
                  type="button"
                  title={expanded ? 'Compact view' : 'Expand chat'}
                  onClick={() => setExpanded((v) => !v)}
                  className="rounded p-1.5 text-[#A8B3C5] hover:bg-[#16263E] hover:text-white"
                >
                  {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  aria-label="Close chat"
                  onClick={() => setOpenState(false)}
                  className="rounded p-1.5 text-[#A8B3C5] hover:bg-[#16263E] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Dedicated Orbito AI / Live Agent Switcher Bar */}
            <div className="grid grid-cols-2 gap-1.5 border-t border-white/10 bg-[#0B1526] px-3 py-2">
              <button
                type="button"
                onClick={() => setActiveTab('ai')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'ai'
                    ? 'bg-[#3978F6] text-white shadow-sm'
                    : 'text-[#A8B3C5] hover:bg-[#16263E] hover:text-white'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{ORBITO_NAME} AI</span>
              </button>
              <button
                type="button"
                onClick={() => switchToAgentTab()}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'agent'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-[#A8B3C5] hover:bg-[#16263E] hover:text-white'
                }`}
              >
                <Headphones className="h-3.5 w-3.5" />
                <span>Live Agent</span>
                {unreadAgentCount > 0 ? (
                  <span className="rounded-full bg-white px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-700">
                    {unreadAgentCount}
                  </span>
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                )}
              </button>
            </div>
          </div>

          {/* ────────────────────────── TAB 1: ORBITO AI ────────────────────────── */}
          {activeTab === 'ai' ? (
            <>
              <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto bg-[#F7F9FC] p-4 dark:bg-[#08111F]">
                {messages.map((msg) => (
                  <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs ${
                        msg.role === 'user'
                          ? 'bg-[#3978F6] text-white'
                          : 'border border-slate-200 bg-white text-slate-700 dark:border-[#24344B] dark:bg-[#101D30] dark:text-[#A8B3C5]'
                      }`}
                    >
                      {msg.role === 'user' ? (
                        <p>{msg.text}</p>
                      ) : (
                        <div className="space-y-1">{renderFormattedText(msg.text)}</div>
                      )}

                      {/* Direct Switch CTA when user asks Orbito for a human */}
                      {msg.role === 'assistant' &&
                        (msg.action === 'REQUEST_HUMAN_EMAIL' || msg.action === 'REQUEST_HUMAN_TICKET') && (
                          <div className="mt-3 rounded-lg border border-emerald-500/35 bg-emerald-50/70 p-3 dark:bg-emerald-500/10">
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                              <Headphones className="h-3.5 w-3.5" />
                              <span>Dedicated Live Agent Room Ready</span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                              Switch to the <strong>Live Agent</strong> tab to talk directly with a Database Orbit support specialist right here in chat.
                            </p>
                            <button
                              type="button"
                              onClick={() => switchToAgentTab()}
                              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                            >
                              <Headphones className="h-3.5 w-3.5" />
                              <span>Open Live Agent Chat</span>
                            </button>
                          </div>
                        )}

                      {msg.codeSnippet && (
                        <div className="mt-3 overflow-hidden rounded-lg border border-[#24344B] bg-[#08111F]">
                          <div className="flex items-center justify-between border-b border-[#24344B] px-2.5 py-1.5 text-[10px] text-[#A8B3C5]">
                            <span className="font-mono">{msg.codeSnippet.label}</span>
                            <button
                              type="button"
                              onClick={() => copyCode(msg.id, msg.codeSnippet!.code)}
                              className="inline-flex items-center gap-1 hover:text-white"
                            >
                              {copiedId === msg.id ? (
                                <Check className="h-3 w-3 text-emerald-400" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              {copiedId === msg.id ? 'Copied' : 'Copy'}
                            </button>
                          </div>
                          <pre className="overflow-x-auto p-2.5 font-mono text-[11px] leading-relaxed text-slate-100">
                            <code>{msg.codeSnippet.code}</code>
                          </pre>
                        </div>
                      )}

                      {msg.sources && msg.sources.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-200 pt-2 dark:border-[#24344B]">
                          {msg.sources.map((src) => (
                            <Link
                              key={src.href}
                              href={src.href}
                              onClick={() => setOpenState(false)}
                              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-[#3978F6] hover:border-[#3978F6] dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#55A6FF]"
                            >
                              {src.title} <ArrowUpRight className="h-2.5 w-2.5" />
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>

                    {msg.role === 'assistant' &&
                      msg.followUps &&
                      msg.followUps.length > 0 &&
                      msg.id === messages[messages.length - 1]?.id && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {msg.followUps.map((q) => (
                            <button
                              key={q}
                              type="button"
                              onClick={() => {
                                if (/talk to a human/i.test(q)) {
                                  switchToAgentTab();
                                } else {
                                  void sendMessage(q);
                                }
                              }}
                              className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-700 transition-colors hover:border-[#3978F6] hover:text-[#3978F6] dark:border-[#24344B] dark:bg-[#101D30] dark:text-[#A8B3C5] dark:hover:text-[#55A6FF]"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                ))}

                {thinking && (
                  <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500 dark:border-[#24344B] dark:bg-[#101D30] dark:text-[#A8B3C5]">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#3978F6]" />
                    {ORBITO_NAME} is thinking…
                  </div>
                )}
              </div>

              {/* Orbito AI Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage(input);
                }}
                className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 dark:border-[#24344B] dark:bg-[#101D30]"
              >
                <input
                  ref={inputRef}
                  id="orbito-ai-input"
                  name="orbito-ai-input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={`Ask ${ORBITO_NAME} anything about Database Orbit…`}
                  className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3978F6] focus:outline-none dark:border-[#24344B] dark:bg-[#08111F] dark:text-white"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || thinking}
                  aria-label="Send message to Orbito AI"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#3978F6] text-white hover:bg-[#2B66DE] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </>
          ) : (
            /* ────────────────────────── TAB 2: LIVE HUMAN AGENT ────────────────────────── */
            <>
              {/* Agent Thread Toolbar */}
              {isAuthenticated && (
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11px] dark:border-[#24344B] dark:bg-[#0B1526]">
                  {tickets.length > 0 && !creatingNewThread ? (
                    <select
                      aria-label="Select conversation"
                      value={activeTicketId ?? ''}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setCreatingNewThread(false);
                        setActiveTicketId(nextId);
                        void loadTicketThread(nextId);
                      }}
                      className="max-w-[72%] truncate rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-800 focus:border-[#3978F6] focus:outline-none dark:border-[#24344B] dark:bg-[#101D30] dark:text-slate-200"
                    >
                      {tickets.slice(0, 10).map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.subject.slice(0, 42)} ({t.status.replace(/_/g, ' ')})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                      New Live Agent Conversation · {user?.email}
                    </span>
                  )}

                  <div className="flex shrink-0 items-center gap-1.5">
                    {creatingNewThread && tickets.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCreatingNewThread(false);
                          if (tickets[0]?.id) void loadTicketThread(tickets[0].id);
                        }}
                        className="rounded border border-slate-300 px-2 py-1 text-[10px] font-medium text-slate-600 hover:bg-slate-100 dark:border-[#24344B] dark:text-[#A8B3C5] dark:hover:bg-[#16263E]"
                      >
                        Back
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setCreatingNewThread(true);
                          setActiveTicketId(null);
                          setActiveTicketSubject('');
                          setActiveTicketStatus('');
                          setAgentMessages([]);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-[#3978F6]/40 bg-[#3978F6]/10 px-2 py-1 text-[10px] font-semibold text-[#3978F6] hover:bg-[#3978F6]/20 dark:text-[#55A6FF]"
                      >
                        <MessageSquarePlus className="h-3 w-3" /> New
                      </button>
                    )}
                  </div>
                </div>
              )}

              {!isAuthenticated && guestToken && (
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11px] dark:border-[#24344B] dark:bg-[#0B1526]">
                  <span className="truncate text-slate-600 dark:text-[#A8B3C5]">
                    Connected as <strong className="font-mono text-slate-900 dark:text-white">{guestActiveEmail}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={resetGuestAgentChat}
                    className="shrink-0 text-[10px] font-medium text-slate-500 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white"
                  >
                    New Chat
                  </button>
                </div>
              )}

              {/* Agent Messages Area */}
              <div ref={agentScrollRef} className="flex-1 space-y-3 overflow-y-auto bg-[#F7F9FC] p-4 dark:bg-[#08111F]">
                {!isAuthenticated && !guestToken ? (
                  /* Guest Starter Card */
                  <div className="space-y-4">
                    <div className="rounded-xl border border-emerald-500/30 bg-white p-4 text-xs shadow-sm dark:border-emerald-500/30 dark:bg-[#101D30]">
                      <div className="flex items-center gap-2 text-slate-900 dark:text-white">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                          <UserCheck className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="font-semibold">Talk Directly with a Human Agent</div>
                          <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                            Replies appear live here and are also sent to your email.
                          </div>
                        </div>
                      </div>

                      <form onSubmit={handleStartGuestAgentChat} className="mt-4 space-y-3">
                        <div>
                          <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-700 dark:text-[#A8B3C5]">
                            <Mail className="h-3 w-3 text-[#3978F6]" /> Your Active Email Address *
                          </label>
                          <input
                            type="email"
                            required
                            value={guestEmail}
                            onChange={(e) => setGuestEmail(e.target.value)}
                            placeholder="you@company.com"
                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3978F6] focus:outline-none dark:border-[#24344B] dark:bg-[#08111F] dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-700 dark:text-[#A8B3C5]">
                            Your Name (optional)
                          </label>
                          <input
                            type="text"
                            value={guestName}
                            onChange={(e) => setGuestName(e.target.value)}
                            placeholder="e.g. Alex Morgan"
                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3978F6] focus:outline-none dark:border-[#24344B] dark:bg-[#08111F] dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-slate-700 dark:text-[#A8B3C5]">
                            How can our team help you? *
                          </label>
                          <textarea
                            required
                            rows={3}
                            value={guestStartMessage}
                            onChange={(e) => setGuestStartMessage(e.target.value)}
                            placeholder="Tell our support specialist what you need help with…"
                            className="w-full resize-none rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3978F6] focus:outline-none dark:border-[#24344B] dark:bg-[#08111F] dark:text-white"
                          />
                        </div>

                        {agentError && (
                          <p className="text-[11px] font-medium text-red-600 dark:text-red-400">{agentError}</p>
                        )}

                        <button
                          type="submit"
                          disabled={agentSending}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                        >
                          <Headphones className="h-3.5 w-3.5" />
                          <span>{agentSending ? 'Connecting to Live Agent…' : 'Start Live Agent Chat'}</span>
                        </button>
                      </form>
                    </div>

                    <p className="text-center text-[11px] text-slate-500 dark:text-[#7E90AC]">
                      Already have an account?{' '}
                      <Link
                        href="/auth/sign-in"
                        onClick={() => setOpenState(false)}
                        className="font-medium text-[#3978F6] hover:underline"
                      >
                        Sign in
                      </Link>{' '}
                      to sync chats with your Support Center.
                    </p>
                  </div>
                ) : agentLoading && agentMessages.length === 0 ? (
                  <div className="flex items-center justify-center py-12 text-xs text-slate-500 dark:text-[#A8B3C5]">
                    Loading live agent conversation…
                  </div>
                ) : agentMessages.length === 0 ? (
                  /* Signed-in customer with no messages yet in new/first thread */
                  <div className="rounded-xl border border-emerald-500/30 bg-white p-4 text-xs space-y-2.5 dark:bg-[#101D30]">
                    <div className="flex items-center gap-2 text-slate-900 dark:text-white">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                        <Headphones className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-semibold">Live Human Support</div>
                        <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                          Connected as <span className="font-mono">{user?.email}</span>
                        </div>
                      </div>
                    </div>
                    <p className="leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
                      Send your message below to talk directly with a <strong>Database Orbit</strong> support specialist.
                      Replies appear live right here and are also delivered to your email inbox.
                    </p>
                  </div>
                ) : (
                  /* Active Two-Way Live Agent Conversation */
                  <>
                    <div className="flex items-center justify-between rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] px-3 py-2 text-[11px] text-emerald-800 dark:text-emerald-300">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {activeTicketSubject
                            ? activeTicketSubject.slice(0, 48)
                            : 'Live Agent Chat Active'}
                        </span>
                      </span>
                      {isAuthenticated && activeTicketId && (
                        <Link
                          href={`/dashboard/support?ticket=${encodeURIComponent(activeTicketId)}`}
                          onClick={() => setOpenState(false)}
                          className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#3978F6] hover:underline dark:text-[#55A6FF]"
                        >
                          Full view <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      )}
                    </div>

                    {agentMessages.map((m) => (
                      <div
                        key={m.id}
                        className={`flex flex-col ${m.sender === 'client' ? 'items-end' : 'items-start'}`}
                      >
                        <div className="mb-1 flex items-center gap-1.5 px-1 text-[10px] text-slate-500 dark:text-[#7E90AC]">
                          {m.sender === 'agent' && (
                            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-semibold uppercase text-emerald-700 dark:text-emerald-400">
                              Agent
                            </span>
                          )}
                          <span className="font-medium">{m.authorName}</span>
                          <span>·</span>
                          <span>{formatShortTime(m.createdAt)}</span>
                        </div>
                        <div
                          className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                            m.sender === 'client'
                              ? 'bg-[#3978F6] text-white'
                              : 'border border-emerald-500/30 bg-white text-slate-800 dark:border-emerald-500/30 dark:bg-[#101D30] dark:text-slate-100'
                          }`}
                        >
                          {m.body}
                        </div>
                      </div>
                    ))}

                    {agentMessages.every((m) => m.sender === 'client') && (
                      <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-500 dark:border-[#24344B] dark:bg-[#101D30] dark:text-[#A8B3C5]">
                        Our support team has been notified by email &amp; console alert. You can send additional details anytime — replies will appear live here automatically.
                      </div>
                    )}
                  </>
                )}

                {agentError && hasActiveAgentConversation && (
                  <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-[11px] text-red-700 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300">
                    {agentError}
                  </p>
                )}
              </div>

              {/* Live Agent Message Input (shown whenever signed in OR guest has active session) */}
              {(isAuthenticated || guestToken) && (
                <form
                  onSubmit={handleSendAgentMessage}
                  className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 dark:border-[#24344B] dark:bg-[#101D30]"
                >
                  <input
                    ref={agentInputRef}
                    id="orbito-agent-input"
                    name="orbito-agent-input"
                    value={agentInput}
                    onChange={(e) => setAgentInput(e.target.value)}
                    placeholder={
                      activeTicketStatus === 'CLOSED'
                        ? 'This chat is closed — click New to start a fresh chat'
                        : 'Write a message to our live human agent…'
                    }
                    disabled={activeTicketStatus === 'CLOSED'}
                    className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none disabled:opacity-60 dark:border-[#24344B] dark:bg-[#08111F] dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={!agentInput.trim() || agentSending || activeTicketStatus === 'CLOSED'}
                    aria-label="Send message to live agent"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
