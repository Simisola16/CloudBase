'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Search } from 'lucide-react';
import { Badge, CodeBlock, Input } from '@cloudbase/ui';
import { DOC_PAGES, type DocPageData } from '../lib/docs-content';
import { PublicShell } from './public-shell';

export function DocsLayoutView({ page }: { page: DocPageData }) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DOC_PAGES;
    return DOC_PAGES.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.body.some((b) => b.heading.toLowerCase().includes(q) || b.paragraphs.some((t) => t.toLowerCase().includes(q))),
    );
  }, [query]);

  const sections = useMemo(() => {
    const map = new Map<string, DocPageData[]>();
    for (const item of filtered) {
      const list = map.get(item.section) ?? [];
      list.push(item);
      map.set(item.section, list);
    }
    return [...map.entries()];
  }, [filtered]);

  return (
    <PublicShell>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Sidebar */}
          <aside className="lg:col-span-3 space-y-5 lg:border-r lg:border-slate-200 lg:pr-6 dark:lg:border-[#24344B]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                <BookOpen className="h-4 w-4 text-[#3978F6]" /> Documentation
              </div>
              <Badge tone="blue">API v1</Badge>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                id="docs-search"
                name="docs-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search docs…"
                className="pl-8 text-xs"
              />
            </div>

            <nav className="space-y-5" aria-label="Documentation sections">
              {sections.map(([sectionName, pages]) => (
                <div key={sectionName} className="space-y-1">
                  <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                    {sectionName}
                  </div>
                  {pages.map((p) => {
                    const active = p.slug === page.slug;
                    return (
                      <Link
                        key={p.slug}
                        href={`/docs/${p.slug}`}
                        className={`block rounded-md px-2.5 py-1.5 text-xs transition-colors ${
                          active
                            ? 'bg-[#3978F6]/15 font-semibold text-[#3978F6] dark:text-[#55A6FF]'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white'
                        }`}
                      >
                        {p.title}
                      </Link>
                    );
                  })}
                </div>
              ))}
              {sections.length === 0 && (
                <p className="px-2 text-xs text-slate-500 dark:text-[#A8B3C5]">No matching documentation pages.</p>
              )}
            </nav>
          </aside>

          {/* Content */}
          <article className="lg:col-span-9 space-y-8">
            <div className="space-y-2 border-b border-slate-200 pb-6 dark:border-[#24344B]">
              <div className="text-xs font-medium text-[#3978F6] dark:text-[#55A6FF]">{page.section}</div>
              <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">{page.title}</h1>
              <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">{page.summary}</p>
            </div>

            <div className="space-y-8">
              {page.body.map((section) => (
                <section key={section.heading} className="space-y-3">
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{section.heading}</h2>
                  {section.paragraphs.map((text, idx) => (
                    <p key={idx} className="text-sm leading-relaxed text-slate-700 dark:text-[#A8B3C5]">
                      {text}
                    </p>
                  ))}
                  {section.bullets && (
                    <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                      {section.bullets.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>

            {page.snippets && (
              <div className="space-y-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">Code Examples</h2>
                <CodeBlock title={page.snippets.title} snippets={page.snippets.items} />
              </div>
            )}
          </article>
        </div>
      </div>
    </PublicShell>
  );
}
