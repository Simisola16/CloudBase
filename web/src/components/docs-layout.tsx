'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Info,
  LifeBuoy,
  Search,
  Server,
  Sparkles,
} from 'lucide-react';
import { Badge, Button, CodeBlock, Input, Select } from '@cloudbase/ui';
import { DOC_PAGES, type DocCallout, type DocPageData } from '../lib/docs-content';
import { PublicShell } from './public-shell';

function CalloutBox({ callout }: { callout: DocCallout }) {
  const styles =
    callout.tone === 'warning'
      ? {
          wrap: 'border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-100',
          icon: <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />,
          title: 'text-amber-900 dark:text-amber-200',
        }
      : callout.tone === 'tip'
        ? {
            wrap: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100',
            icon: <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />,
            title: 'text-emerald-900 dark:text-emerald-200',
          }
        : {
            wrap: 'border-[#3978F6]/30 bg-[#3978F6]/10 text-slate-800 dark:text-slate-100',
            icon: <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#3978F6] dark:text-[#55A6FF]" />,
            title: 'text-slate-900 dark:text-white',
          };

  return (
    <div className={`flex items-start gap-3 rounded-xl border p-4 text-xs leading-relaxed ${styles.wrap}`}>
      {styles.icon}
      <div className="space-y-1">
        <div className={`font-semibold ${styles.title}`}>{callout.title}</div>
        <p className="opacity-90">{callout.text}</p>
      </div>
    </div>
  );
}

export function DocsLayoutView({ page }: { page: DocPageData }) {
  const router = useRouter();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DOC_PAGES;
    return DOC_PAGES.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.section.toLowerCase().includes(q) ||
        p.body.some(
          (b) =>
            b.heading.toLowerCase().includes(q) ||
            (b.paragraphs ?? []).some((t) => t.toLowerCase().includes(q)) ||
            (b.bullets ?? []).some((t) => t.toLowerCase().includes(q)),
        ),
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

  const currentIdx = useMemo(() => DOC_PAGES.findIndex((p) => p.slug === page.slug), [page.slug]);
  const prevPage = currentIdx > 0 ? DOC_PAGES[currentIdx - 1] : null;
  const nextPage = currentIdx >= 0 && currentIdx < DOC_PAGES.length - 1 ? DOC_PAGES[currentIdx + 1] : null;

  return (
    <PublicShell>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        {/* Mobile Quick Article Switcher */}
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 lg:hidden dark:border-[#24344B] dark:bg-[#0D1A2D]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
              <BookOpen className="h-4 w-4 text-[#3978F6]" /> Documentation Menu
            </span>
            <Badge tone="blue">Cloud VPS · API v1</Badge>
          </div>
          <Select
            aria-label="Select documentation article"
            value={page.slug}
            onChange={(e) => router.push(`/docs/${e.target.value}`)}
          >
            {DOC_PAGES.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.section} — {p.title}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid gap-10 lg:grid-cols-12">
          {/* Left Navigation Sidebar (Desktop) */}
          <aside className="hidden lg:col-span-3 lg:block">
            <div className="sticky top-24 space-y-5 border-r border-slate-200 pr-6 dark:border-[#24344B]">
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
                  placeholder="Filter guides & endpoints…"
                  className="pl-8 text-xs"
                />
              </div>

              <nav className="space-y-5 max-h-[calc(100vh-14rem)] overflow-y-auto pr-1" aria-label="Documentation sections">
                {sections.map(([sectionName, pages]) => (
                  <div key={sectionName} className="space-y-1">
                    <div className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#7E90AC]">
                      {sectionName}
                    </div>
                    {pages.map((p) => {
                      const active = p.slug === page.slug;
                      return (
                        <Link
                          key={p.slug}
                          href={`/docs/${p.slug}`}
                          className={`block rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                            active
                              ? 'bg-[#3978F6]/15 font-semibold text-[#3978F6] dark:text-[#55A6FF]'
                              : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white'
                          }`}
                        >
                          {p.title}
                        </Link>
                      );
                    })}
                  </div>
                ))}
                {sections.length === 0 && (
                  <p className="px-2.5 text-xs text-slate-500 dark:text-[#A8B3C5]">No matching documentation pages.</p>
                )}
              </nav>
            </div>
          </aside>

          {/* Main Article Column */}
          <article className="lg:col-span-9 xl:col-span-7 space-y-9 min-w-0">
            {/* Article Header */}
            <header className="space-y-3 border-b border-slate-200 pb-6 dark:border-[#24344B]">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Link href="/docs" className="text-slate-500 hover:text-[#3978F6] dark:text-[#7E90AC]">
                  Docs
                </Link>
                <span className="text-slate-400">/</span>
                <span className="font-medium text-[#3978F6] dark:text-[#55A6FF]">{page.section}</span>
                <span className="ml-auto inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] text-slate-500 dark:border-[#24344B] dark:bg-[#0D1A2D] dark:text-[#A8B3C5]">
                  <Clock className="h-3 w-3" /> {page.readTime}
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                {page.title}
              </h1>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A8B3C5]">{page.summary}</p>
            </header>

            {/* Structured Content Sections */}
            <div className="space-y-10">
              {page.body.map((section) => (
                <section key={section.id} id={section.id} className="scroll-mt-24 space-y-4">
                  <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
                    {section.heading}
                  </h2>

                  {section.paragraphs?.map((text, idx) => (
                    <p key={idx} className="text-sm leading-relaxed text-slate-700 dark:text-[#C0CBDC]">
                      {text}
                    </p>
                  ))}

                  {section.steps && (
                    <ol className="space-y-3">
                      {section.steps.map((step, idx) => (
                        <li
                          key={step.title}
                          className="flex items-start gap-3.5 rounded-xl border border-slate-200 bg-white p-4 dark:border-[#24344B] dark:bg-[#0D1A2D]"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#3978F6]/15 font-mono text-xs font-semibold text-[#3978F6] dark:text-[#55A6FF]">
                            {idx + 1}
                          </span>
                          <div className="space-y-1">
                            <div className="text-sm font-semibold text-slate-900 dark:text-white">{step.title}</div>
                            <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B3C5]">{step.detail}</p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}

                  {section.bullets && (
                    <ul className="space-y-2">
                      {section.bullets.map((b) => (
                        <li key={b} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#3978F6] dark:text-[#55A6FF]" />
                          <span className="leading-relaxed">{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {section.table && (
                    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#0D1A2D]">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 bg-slate-50/90 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#7E90AC]">
                          <tr>
                            {section.table.headers.map((h) => (
                              <th key={h} className="px-4 py-3">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-[#1B2C44]">
                          {section.table.rows.map((row, rIdx) => (
                            <tr key={rIdx} className="hover:bg-slate-50/70 dark:hover:bg-[#101D30]/60">
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`px-4 py-3 align-top leading-relaxed ${
                                    cIdx === 0
                                      ? 'font-medium text-slate-900 dark:text-white whitespace-nowrap'
                                      : 'text-slate-600 dark:text-[#A8B3C5]'
                                  }`}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {section.callout && <CalloutBox callout={section.callout} />}
                </section>
              ))}
            </div>

            {page.snippets && (
              <section id="code-examples" className="scroll-mt-24 space-y-3">
                <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
                  {page.snippets.title}
                </h2>
                <CodeBlock title={page.snippets.title} snippets={page.snippets.items} />
              </section>
            )}

            {/* Previous / Next Article Pagination */}
            <nav
              aria-label="Article pagination"
              className="grid gap-3 border-t border-slate-200 pt-6 sm:grid-cols-2 dark:border-[#24344B]"
            >
              {prevPage ? (
                <Link
                  href={`/docs/${prevPage.slug}`}
                  className="group flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-[#3978F6] dark:border-[#24344B] dark:bg-[#0D1A2D] dark:hover:border-[#55A6FF]"
                >
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-[#7E90AC]">
                    <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" /> Previous
                  </span>
                  <span className="text-sm font-semibold text-slate-900 group-hover:text-[#3978F6] dark:text-white dark:group-hover:text-[#55A6FF]">
                    {prevPage.title}
                  </span>
                </Link>
              ) : (
                <div />
              )}

              {nextPage && (
                <Link
                  href={`/docs/${nextPage.slug}`}
                  className="group flex flex-col items-end gap-1 rounded-xl border border-slate-200 bg-white p-4 text-right transition-colors hover:border-[#3978F6] dark:border-[#24344B] dark:bg-[#0D1A2D] dark:hover:border-[#55A6FF]"
                >
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-[#7E90AC]">
                    Next <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                  <span className="text-sm font-semibold text-slate-900 group-hover:text-[#3978F6] dark:text-white dark:group-hover:text-[#55A6FF]">
                    {nextPage.title}
                  </span>
                </Link>
              )}
            </nav>
          </article>

          {/* Right-Hand "On This Page" TOC & Quick CTA (XL Desktop) */}
          <aside className="hidden xl:col-span-2 xl:block">
            <div className="sticky top-24 space-y-6">
              <div className="space-y-2.5">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#7E90AC]">
                  On This Page
                </div>
                <ul className="space-y-2 border-l border-slate-200 pl-3 text-xs dark:border-[#24344B]">
                  {page.body.map((sec) => (
                    <li key={sec.id}>
                      <a
                        href={`#${sec.id}`}
                        className="block leading-snug text-slate-600 transition-colors hover:text-[#3978F6] dark:text-[#A8B3C5] dark:hover:text-[#55A6FF]"
                      >
                        {sec.heading}
                      </a>
                    </li>
                  ))}
                  {page.snippets && (
                    <li>
                      <a
                        href="#code-examples"
                        className="block leading-snug text-slate-600 transition-colors hover:text-[#3978F6] dark:text-[#A8B3C5] dark:hover:text-[#55A6FF]"
                      >
                        Code Examples
                      </a>
                    </li>
                  )}
                </ul>
              </div>

              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-[#24344B] dark:bg-[#0D1A2D]">
                <div className="font-semibold text-slate-900 dark:text-white">Quick Actions</div>
                <div className="space-y-2">
                  <Link href="/dashboard/vps/new" className="block">
                    <Button size="sm" className="w-full justify-center">
                      <Server className="h-3.5 w-3.5" /> Deploy Cloud VPS
                    </Button>
                  </Link>
                  <Link href="/contact-sales" className="block">
                    <Button size="sm" variant="outline" className="w-full justify-center">
                      <LifeBuoy className="h-3.5 w-3.5" /> Contact Support
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </PublicShell>
  );
}
