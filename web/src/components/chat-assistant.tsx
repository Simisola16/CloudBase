'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Bot,
  Check,
  Copy,
  Maximize2,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ASSISTANT_STARTER_PROMPTS,
  queryTrainedKnowledge,
  type AssistantReply,
} from '@cloudbase/shared';
import { apiRequest } from '../lib/api-client';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: Array<{ title: string; href: string }>;
  followUps?: string[];
  codeSnippet?: { label: string; language: string; code: string };
  mode?: string;
}

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Welcome to **Database Orbit AI Assistant**. I can help you deploy and manage **PostgreSQL 16**, **MySQL 8.0**, and **MongoDB 7** instances on Database Orbit Cloud, configure backups, use the REST API, and manage USD billing.\n\nWhat can I help you build or configure?',
  followUps: ASSISTANT_STARTER_PROMPTS.slice(0, 4),
};

export function renderFormattedText(text: string) {
  return text.split('\n').map((line, i) => {
    if (line.trim() === '---') {
      return <hr key={i} className="my-2 border-slate-200 dark:border-[#24344B]" />;
    }
    if (line.trim() === '') return <div key={i} className="h-1.5" />;

    // Parse **bold**, `code`, and _italic_
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|_[^_]+_)/g);
    const rendered = parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={idx} className="font-semibold text-slate-900 dark:text-white">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code key={idx} className="rounded bg-slate-200/80 px-1 py-0.5 font-mono text-[11px] text-slate-900 dark:bg-[#08111F] dark:text-[#55A6FF]">
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith('_') && part.endsWith('_')) {
        return <em key={idx} className="text-slate-500 dark:text-[#A8B3C5]">{part.slice(1, -1)}</em>;
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });

    if (line.startsWith('- ')) {
      return (
        <div key={i} className="flex gap-1.5 pl-1">
          <span className="text-[#3978F6]">•</span>
          <span>{rendered.map((r, j) => (j === 0 && typeof r === 'object' ? r : r)).slice(0)}</span>
        </div>
      );
    }

    return <p key={i} className="leading-relaxed">{rendered}</p>;
  });
}

export function ChatAssistant({ openExternal, onOpenChange }: { openExternal?: boolean; onOpenChange?: (open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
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
  }, [messages, thinking, open]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setThinking(true);

    try {
      const res = await apiRequest<AssistantReply>('/assistant/chat', {
        method: 'POST',
        body: { message: trimmed },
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
        },
      ]);
    } catch {
      // Seamless local trained fallback if API server on :4000 is offline
      const local = queryTrainedKnowledge(trimmed);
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

  return (
    <>
      {/* Floating Launcher Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpenState(true)}
          aria-label="Open Database Orbit AI Assistant"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-full border border-[#3978F6]/50 bg-[#08111F] px-4 py-3 text-xs font-semibold text-white shadow-2xl transition-all hover:scale-[1.02] hover:border-[#55A6FF] hover:bg-[#101D30]"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#55A6FF] opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#3978F6]" />
          </span>
          <Bot className="h-4 w-4 text-[#55A6FF]" />
          <span>Ask Database Orbit AI</span>
        </button>
      )}

      {/* Chat Panel */}
      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="Database Orbit AI Assistant"
          className={`fixed bottom-4 right-4 z-50 flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl transition-all dark:border-[#24344B] dark:bg-[#0D182A] ${
            expanded
              ? 'h-[82vh] w-[min(94vw,620px)]'
              : 'h-[min(76vh,580px)] w-[min(94vw,410px)]'
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-[#08111F] px-4 py-3 text-white dark:border-[#24344B]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3978F6]/20 border border-[#3978F6]/40 text-[#55A6FF]">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-semibold">Database Orbit AI Assistant</div>
                <div className="flex items-center gap-1.5 text-[10px] text-[#A8B3C5]">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Trained on Database Orbit Docs, API &amp; Providers
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                title="Reset conversation"
                onClick={() => setMessages([INITIAL_MESSAGE])}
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
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4 bg-[#F7F9FC] dark:bg-[#08111F]">
            {messages.map((msg) => (
              <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-xs ${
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

                  {msg.codeSnippet && (
                    <div className="mt-3 overflow-hidden rounded-lg border border-[#24344B] bg-[#08111F]">
                      <div className="flex items-center justify-between border-b border-[#24344B] px-2.5 py-1.5 text-[10px] text-[#A8B3C5]">
                        <span className="font-mono">{msg.codeSnippet.label}</span>
                        <button
                          type="button"
                          onClick={() => copyCode(msg.id, msg.codeSnippet!.code)}
                          className="inline-flex items-center gap-1 hover:text-white"
                        >
                          {copiedId === msg.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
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

                {msg.role === 'assistant' && msg.followUps && msg.followUps.length > 0 && msg.id === messages[messages.length - 1]?.id && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {msg.followUps.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => sendMessage(q)}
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
                Searching trained Database Orbit knowledge…
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 dark:border-[#24344B] dark:bg-[#101D30]"
          >
            <input
              ref={inputRef}
              id="cloudbase-ai-input"
              name="cloudbase-ai-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about PostgreSQL, MySQL, MongoDB, pricing, API…"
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
