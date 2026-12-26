'use client';

import React, { useEffect, useRef, useState } from 'react';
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
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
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

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: Array<{ title: string; href: string }>;
  followUps?: string[];
  codeSnippet?: { label: string; language: string; code: string };
  mode?: string;
  action?: AssistantAction;
  handoffSubmitted?: {
    kind: 'guest_email' | 'ticket';
    email: string;
    ticketId?: string;
  };
}

interface HandoffResponse {
  received: boolean;
  kind: 'guest_email' | 'ticket';
  email: string;
  ticketId?: string;
  leadId?: string;
}

const EMAIL_EXTRACT_RE = /\b([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})\b/i;

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text:
    `Hi! I'm **${ORBITO_NAME}**, your **Database Orbit** AI assistant.\n\n` +
    'Ask me anything about our **Linux & Windows Cloud VPS plans**, pricing, global regions, SSH/RDP access, card billing, PDF invoices, or account security — or ask to **talk to a human** anytime.',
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

export function ChatAssistant({
  openExternal,
  onOpenChange,
}: {
  openExternal?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const { user } = useAuth();
  const isAuthenticated = Boolean(user);

  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Inline human handoff form state (used for both guests without an account & signed-in customers)
  const [handoffEmail, setHandoffEmail] = useState('');
  const [handoffName, setHandoffName] = useState('');
  const [handoffNote, setHandoffNote] = useState('');
  const [handoffSubmittingId, setHandoffSubmittingId] = useState<string | null>(null);
  const [handoffError, setHandoffError] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  useEffect(() => {
    if (openExternal !== undefined) setOpen(openExternal);
  }, [openExternal]);

  const setOpenState = (next: boolean) => {
    setOpen(next);
    onOpenChangeRef.current?.(next);
  };

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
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
  }, [open]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, thinking, open, handoffError]);

  const getRecentContextNote = (list: ChatMessage[]): string => {
    const userMsgs = list.filter((m) => m.role === 'user').slice(-3);
    const nonEscalation = [...userMsgs]
      .reverse()
      .find((m) => !/\b(human|real person|live agent|talk to|speak to)\b/i.test(m.text));
    return nonEscalation?.text ?? userMsgs[userMsgs.length - 1]?.text ?? '';
  };

  const submitHumanHandoff = async (
    targetMsgId: string,
    payload: { email?: string; name?: string; message?: string },
    historySnapshot?: ChatMessage[],
  ) => {
    setHandoffError(null);
    const emailToSend = (payload.email ?? '').trim().toLowerCase();
    if (!isAuthenticated && !EMAIL_EXTRACT_RE.test(emailToSend)) {
      setHandoffError('Please enter a valid active email address so our support team can reply to you.');
      return;
    }

    setHandoffSubmittingId(targetMsgId);
    try {
      const sourceMessages = historySnapshot ?? messages;
      const transcript = sourceMessages.slice(-8).map((m) => ({
        role: m.role,
        text: m.text.slice(0, 400),
      }));

      const res = await apiRequest<HandoffResponse>('/assistant/handoff', {
        method: 'POST',
        body: {
          ...(isAuthenticated ? {} : { email: emailToSend, name: payload.name?.trim() || undefined }),
          message: payload.message?.trim() || getRecentContextNote(sourceMessages) || 'Requested human assistance via Orbito.',
          transcript,
        },
        skipAuthRetry: !isAuthenticated,
      });

      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === targetMsgId
            ? {
                ...m,
                handoffSubmitted: {
                  kind: res.kind,
                  email: res.email,
                  ticketId: res.ticketId,
                },
              }
            : m,
        ),
        {
          id: `a-handoff-${Date.now()}`,
          role: 'assistant',
          text:
            res.kind === 'ticket'
              ? `Done! I've opened a priority support ticket for your account (**${res.email}**) and alerted our human support team. You'll receive updates both in your inbox and inside **Support**.`
              : `Thank you! I've connected your request with our **Database Orbit** human support team and sent a confirmation email to **${res.email}**.\n\nA specialist will reply directly to your active email inbox shortly. Feel free to keep asking me anything in the meantime.`,
          sources:
            res.kind === 'ticket'
              ? [{ title: 'Open Support Center', href: '/dashboard/support' }]
              : [
                  { title: 'Explore Cloud VPS Plans', href: '/vps' },
                  { title: 'Create Free Account', href: '/auth/sign-up' },
                ],
          followUps: ['Show Cloud VPS plans & USD pricing', 'How do I deploy a Cloud VPS?'],
        },
      ]);
      setHandoffEmail('');
      setHandoffName('');
      setHandoffNote('');
    } catch (err) {
      setHandoffError(
        err instanceof Error ? err.message : 'Unable to send your request right now. Please try again.',
      );
    } finally {
      setHandoffSubmittingId(null);
    }
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;

    const lastMsg = messages[messages.length - 1];
    const awaitingGuestEmail =
      !isAuthenticated &&
      lastMsg?.role === 'assistant' &&
      lastMsg.action === 'REQUEST_HUMAN_EMAIL' &&
      !lastMsg.handoffSubmitted;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setHandoffError(null);

    // If Orbito just asked a guest for their active email and they typed an email directly in chat, submit immediately!
    if (awaitingGuestEmail) {
      const emailMatch = trimmed.match(EMAIL_EXTRACT_RE);
      if (emailMatch?.[1]) {
        const extractedEmail = emailMatch[1].toLowerCase();
        const extraNote = trimmed.replace(emailMatch[0], '').replace(/^[\s,:-]+|[\s,:-]+$/g, '');
        await submitHumanHandoff(
          lastMsg.id,
          {
            email: extractedEmail,
            message: extraNote || handoffNote || getRecentContextNote(messages),
          },
          nextHistory,
        );
        return;
      }
    }

    setThinking(true);
    try {
      const res = await apiRequest<AssistantReply>('/assistant/chat', {
        method: 'POST',
        body: { message: trimmed, isAuthenticated },
        skipAuthRetry: true,
      });
      if (res.action === 'REQUEST_HUMAN_EMAIL' || res.action === 'REQUEST_HUMAN_TICKET') {
        const contextNote = getRecentContextNote(nextHistory);
        if (contextNote && !handoffNote) setHandoffNote(contextNote);
      }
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
      if (local.action === 'REQUEST_HUMAN_EMAIL' || local.action === 'REQUEST_HUMAN_TICKET') {
        const contextNote = getRecentContextNote(nextHistory);
        if (contextNote && !handoffNote) setHandoffNote(contextNote);
      }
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
    setHandoffEmail('');
    setHandoffName('');
    setHandoffNote('');
    setHandoffError(null);
  };

  return (
    <>
      {/* Floating Launcher Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpenState(true)}
          aria-label={`Open ${ORBITO_NAME} — Database Orbit AI`}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-full border border-[#3978F6]/50 bg-[#08111F] px-4 py-3 text-xs font-semibold text-white shadow-2xl transition-all hover:scale-[1.02] hover:border-[#55A6FF] hover:bg-[#101D30]"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#55A6FF] opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#3978F6]" />
          </span>
          <Bot className="h-4 w-4 text-[#55A6FF]" />
          <span>Ask {ORBITO_NAME}</span>
        </button>
      )}

      {/* Chat Panel */}
      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={`${ORBITO_NAME} — Database Orbit AI`}
          className={`fixed bottom-4 right-4 z-50 flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl transition-all dark:border-[#24344B] dark:bg-[#0D182A] ${
            expanded
              ? 'h-[82vh] w-[min(94vw,620px)]'
              : 'h-[min(78vh,600px)] w-[min(94vw,420px)]'
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-[#08111F] px-4 py-3 text-white dark:border-[#24344B]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#3978F6]/40 bg-[#3978F6]/20 text-[#55A6FF]">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <span>{ORBITO_NAME}</span>
                  <span className="rounded bg-[#3978F6]/20 px-1.5 py-0.5 text-[9px] font-medium text-[#7CB8FF]">
                    AI
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-[#A8B3C5]">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Database Orbit Assistant · Online
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                title="Connect with a human specialist"
                onClick={() => void sendMessage('I want to talk to a human')}
                className="mr-1 inline-flex items-center gap-1 rounded-md border border-[#3978F6]/40 bg-[#3978F6]/15 px-2 py-1 text-[10px] font-medium text-[#7CB8FF] transition-colors hover:bg-[#3978F6]/25 hover:text-white"
              >
                <Headphones className="h-3 w-3" />
                <span>Human</span>
              </button>
              <button
                type="button"
                title="Reset conversation"
                onClick={resetChat}
                className="rounded p-1.5 text-[#A8B3C5] hover:bg-[#16263E] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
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

          {/* Messages */}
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

                  {/* Inline Human Escalation Card — Guest (No Account Yet -> Active Email) */}
                  {msg.role === 'assistant' && msg.action === 'REQUEST_HUMAN_EMAIL' && (
                    <div className="mt-3 rounded-lg border border-[#3978F6]/30 bg-slate-50 p-3 dark:border-[#3978F6]/35 dark:bg-[#08111F]">
                      {msg.handoffSubmitted ? (
                        <div className="flex items-start gap-2 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                          <div className="text-[11px]">
                            <div className="font-semibold">Human Support Notified</div>
                            <p className="mt-0.5 text-slate-600 dark:text-[#A8B3C5]">
                              Confirmation sent to <strong className="text-slate-900 dark:text-white">{msg.handoffSubmitted.email}</strong>.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void submitHumanHandoff(msg.id, {
                              email: handoffEmail,
                              name: handoffName,
                              message: handoffNote,
                            });
                          }}
                          className="space-y-2.5"
                        >
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-900 dark:text-white">
                            <Mail className="h-3.5 w-3.5 text-[#3978F6]" />
                            <span>Share Your Active Email Address</span>
                          </div>
                          <input
                            type="email"
                            required
                            value={handoffEmail}
                            onChange={(e) => setHandoffEmail(e.target.value)}
                            placeholder="your.active@email.com"
                            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3978F6] focus:outline-none dark:border-[#24344B] dark:bg-[#101D30] dark:text-white"
                          />
                          <input
                            type="text"
                            value={handoffName}
                            onChange={(e) => setHandoffName(e.target.value)}
                            placeholder="Your name (optional)"
                            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3978F6] focus:outline-none dark:border-[#24344B] dark:bg-[#101D30] dark:text-white"
                          />
                          <textarea
                            rows={2}
                            value={handoffNote}
                            onChange={(e) => setHandoffNote(e.target.value)}
                            placeholder="Briefly tell our specialist how we can help…"
                            className="w-full resize-none rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3978F6] focus:outline-none dark:border-[#24344B] dark:bg-[#101D30] dark:text-white"
                          />
                          {handoffError && (
                            <p className="text-[11px] font-medium text-red-600 dark:text-red-400">{handoffError}</p>
                          )}
                          <button
                            type="submit"
                            disabled={handoffSubmittingId === msg.id}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#3978F6] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2B66DE] disabled:opacity-60"
                          >
                            <Headphones className="h-3.5 w-3.5" />
                            <span>
                              {handoffSubmittingId === msg.id
                                ? 'Connecting you to our team…'
                                : 'Connect Me with a Human'}
                            </span>
                          </button>
                          <p className="text-[10px] text-slate-500 dark:text-[#7E90AC]">
                            Our support team will reply directly to your active email inbox.
                          </p>
                        </form>
                      )}
                    </div>
                  )}

                  {/* Inline Human Escalation Card — Signed-in User */}
                  {msg.role === 'assistant' && msg.action === 'REQUEST_HUMAN_TICKET' && (
                    <div className="mt-3 rounded-lg border border-[#3978F6]/30 bg-slate-50 p-3 dark:border-[#3978F6]/35 dark:bg-[#08111F]">
                      {msg.handoffSubmitted ? (
                        <div className="flex items-start gap-2 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                          <div className="text-[11px]">
                            <div className="font-semibold">Priority Ticket Opened</div>
                            <p className="mt-0.5 text-slate-600 dark:text-[#A8B3C5]">
                              Updates will be sent to <strong className="text-slate-900 dark:text-white">{msg.handoffSubmitted.email}</strong>.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void submitHumanHandoff(msg.id, { message: handoffNote });
                          }}
                          className="space-y-2.5"
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-slate-900 dark:text-white">Account Email</span>
                            <span className="font-mono text-[10px] text-[#3978F6] dark:text-[#55A6FF]">
                              {user?.email}
                            </span>
                          </div>
                          <textarea
                            rows={2}
                            value={handoffNote}
                            onChange={(e) => setHandoffNote(e.target.value)}
                            placeholder="Add any extra details for our support specialist…"
                            className="w-full resize-none rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3978F6] focus:outline-none dark:border-[#24344B] dark:bg-[#101D30] dark:text-white"
                          />
                          {handoffError && (
                            <p className="text-[11px] font-medium text-red-600 dark:text-red-400">{handoffError}</p>
                          )}
                          <button
                            type="submit"
                            disabled={handoffSubmittingId === msg.id}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#3978F6] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2B66DE] disabled:opacity-60"
                          >
                            <Headphones className="h-3.5 w-3.5" />
                            <span>
                              {handoffSubmittingId === msg.id
                                ? 'Opening Support Ticket…'
                                : 'Open Priority Support Ticket'}
                            </span>
                          </button>
                        </form>
                      )}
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
                          onClick={() => void sendMessage(q)}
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

          {/* Input */}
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
              aria-label="Send message"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#3978F6] text-white hover:bg-[#2B66DE] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
