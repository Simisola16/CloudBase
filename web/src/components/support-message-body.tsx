'use client';

import React, { useMemo, useState } from 'react';
import { Bot, ChevronDown, MessageSquare, User } from 'lucide-react';

export interface ParsedTranscriptTurn {
  speaker: string;
  isAssistant: boolean;
  text: string;
}

const TRANSCRIPT_MARKER_RE = /\s*---\s*Recent Orbito Conversation\s*---\s*/i;

function stripMarkdownPlain(raw: string): string {
  return String(raw ?? '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(^|\s)\*([^*\n]+)\*(?=\s|$)/g, '$1$2')
    .replace(/\s+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function parseSupportMessage(raw: string): {
  primaryMessage: string;
  turns: ParsedTranscriptTurn[];
} {
  const text = String(raw ?? '');
  const parts = text.split(TRANSCRIPT_MARKER_RE);
  const primaryMessage = (parts[0] ?? '').trim() || text.trim();

  if (parts.length < 2 || !parts[1]?.trim()) {
    return { primaryMessage, turns: [] };
  }

  const transcriptRaw = parts.slice(1).join('\n').trim();
  const turnSplitRe = /(?:^|\n|\s+)(?=(?:Visitor|Client|Customer|User|Orbito)\s*:)/gi;
  const chunks = transcriptRaw
    .split(turnSplitRe)
    .map((c) => c.trim())
    .filter(Boolean);

  const turns: ParsedTranscriptTurn[] = [];
  for (const chunk of chunks) {
    const match = /^(Visitor|Client|Customer|User|Orbito)\s*:\s*([\s\S]+)$/i.exec(chunk);
    if (match) {
      const isAssistant = match[1].toLowerCase() === 'orbito';
      const cleaned = stripMarkdownPlain(match[2]);
      if (!cleaned) continue;
      const prev = turns[turns.length - 1];
      if (isAssistant && prev?.isAssistant && prev.text === cleaned) continue;
      turns.push({
        speaker: isAssistant ? 'Orbito AI' : 'Client',
        isAssistant,
        text: cleaned,
      });
    } else if (turns.length > 0) {
      turns[turns.length - 1].text = `${turns[turns.length - 1].text}\n${stripMarkdownPlain(chunk)}`.trim();
    } else {
      turns.push({ speaker: 'Transcript', isAssistant: false, text: stripMarkdownPlain(chunk) });
    }
  }

  return { primaryMessage, turns };
}

export function extractPrimarySupportMessage(raw: string): string {
  return parseSupportMessage(raw).primaryMessage;
}

export function SupportMessageBody({
  body,
  defaultTranscriptOpen = false,
}: {
  body: string;
  defaultTranscriptOpen?: boolean;
}) {
  const { primaryMessage, turns } = useMemo(() => parseSupportMessage(body), [body]);
  const [open, setOpen] = useState(defaultTranscriptOpen);

  return (
    <div className="space-y-3">
      <p className="whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200">{primaryMessage}</p>

      {turns.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50/70 dark:border-[#24344B] dark:bg-[#08111F]">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[11px] font-semibold text-slate-600 transition-colors hover:bg-slate-100/80 dark:text-[#A8B3C5] dark:hover:bg-[#101D30]"
          >
            <span className="inline-flex items-center gap-1.5">
              <MessageSquare className="h-3.5 w-3.5 text-[#3978F6]" />
              <span>Orbito AI Conversation Context</span>
              <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700 dark:bg-[#16263E] dark:text-slate-300">
                {turns.length} {turns.length === 1 ? 'message' : 'messages'}
              </span>
            </span>
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>

          {open && (
            <div className="divide-y divide-slate-200 border-t border-slate-200 dark:divide-[#24344B] dark:border-[#24344B]">
              {turns.map((turn, idx) => (
                <div
                  key={`${turn.speaker}-${idx}`}
                  className={`px-3.5 py-2.5 text-xs ${
                    turn.isAssistant ? 'bg-white/70 dark:bg-[#0D182A]/70' : 'bg-transparent'
                  }`}
                >
                  <div className="mb-1 flex items-center gap-1.5">
                    {turn.isAssistant ? (
                      <span className="inline-flex items-center gap-1 rounded bg-[#3978F6]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#3978F6] dark:text-[#55A6FF]">
                        <Bot className="h-3 w-3" /> Orbito AI
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700 dark:bg-[#16263E] dark:text-slate-200">
                        <User className="h-3 w-3" /> Client
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-300">{turn.text}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
