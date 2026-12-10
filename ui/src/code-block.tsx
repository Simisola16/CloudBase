'use client';

import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from './cn';

export interface CodeSnippet {
  language: string;
  label: string;
  code: string;
}

export function CodeBlock({
  snippets,
  title,
  className,
}: {
  snippets: CodeSnippet[];
  title?: string;
  className?: string;
}) {
  const [selected, setSelected] = useState(0);
  const [copied, setCopied] = useState(false);
  const active = snippets[selected] ?? snippets[0];

  const handleCopy = async () => {
    if (!active) return;
    try {
      await navigator.clipboard.writeText(active.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in insecure contexts.
    }
  };

  if (!active) return null;

  return (
    <div className={cn('overflow-hidden rounded-lg border border-slate-200 dark:border-[#24344B] bg-[#08111F] text-slate-100', className)}>
      <div className="flex items-center justify-between gap-2 border-b border-[#24344B] bg-[#0D182A] px-3 py-2">
        <div className="flex items-center gap-1 overflow-x-auto">
          {title && <span className="mr-3 text-xs font-medium text-[#A8B3C5]">{title}</span>}
          {snippets.map((snippet, index) => (
            <button
              key={snippet.label}
              type="button"
              onClick={() => setSelected(index)}
              className={cn(
                'rounded px-2.5 py-1 text-xs font-medium transition-colors',
                index === selected
                  ? 'bg-[#3978F6]/20 text-[#55A6FF]'
                  : 'text-[#A8B3C5] hover:text-white',
              )}
            >
              {snippet.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded border border-[#24344B] px-2 py-1 text-xs text-[#A8B3C5] hover:border-[#3978F6] hover:text-white"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-6 text-slate-100">
        <code>{active.code}</code>
      </pre>
    </div>
  );
}
