'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  Bell,
  BookOpen,
  CreditCard,
  Database,
  FileText,
  HardDrive,
  KeyRound,
  LayoutDashboard,
  Moon,
  Plus,
  Search,
  Server,
  Shield,
  Sun,
  Terminal,
  X,
} from 'lucide-react';
import { DOC_PAGES } from '../lib/docs-content';

interface CommandItem {
  id: string;
  label: string;
  group: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
  action?: () => void;
}

export function CommandPalette({
  open,
  onClose,
  theme,
  toggleTheme,
  isAdmin = false,
}: {
  open: boolean;
  onClose: () => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const items = useMemo<CommandItem[]>(() => {
    const core: CommandItem[] = [
      { id: 'home', label: 'Homepage', group: 'Navigate', keywords: 'home landing start', icon: Server, href: '/' },
      { id: 'products', label: 'Product Catalogue', group: 'Navigate', keywords: 'products database mongodb postgres storage', icon: Database, href: '/products' },
      { id: 'mongodb', label: 'Database Orbit MongoDB', group: 'Products', keywords: 'mongodb clusters nosql document', icon: Server, href: '/products/mongodb' },
      { id: 'postgres', label: 'Database Orbit PostgreSQL & MySQL', group: 'Products', keywords: 'postgresql postgres mysql sql', icon: Database, href: '/products/postgresql' },
      { id: 'storage', label: 'Database Orbit Object Storage', group: 'Products', keywords: 's3 buckets storage files', icon: HardDrive, href: '/products/storage' },
      { id: 'enterprise', label: 'Enterprise Solutions', group: 'Products', keywords: 'enterprise governance dedicated sla', icon: Shield, href: '/solutions/enterprise' },
      { id: 'pricing', label: 'Pricing & USD Estimator', group: 'Navigate', keywords: 'pricing plans usd billing calculator', icon: CreditCard, href: '/pricing' },
      { id: 'vps-public', label: 'VPS Hosting (Public)', group: 'Navigate', keywords: 'vps virtual servers cloud hosting linux windows', icon: Server, href: '/vps' },
      { id: 'status', label: 'System Status', group: 'Navigate', keywords: 'status health outage incidents', icon: Activity, href: '/status' },
      { id: 'dash', label: 'Customer Console Overview', group: 'Console', keywords: 'dashboard console overview', icon: LayoutDashboard, href: '/dashboard' },
      { id: 'dash-db', label: 'Manage Databases', group: 'Console', keywords: 'databases provision clusters', icon: Database, href: '/dashboard/databases' },
      { id: 'dash-vps', label: 'Virtual Servers (VPS)', group: 'Console', keywords: 'vps virtual servers compute linux windows ssh rdp', icon: Server, href: '/dashboard/vps' },
      { id: 'dash-vps-new', label: 'Deploy a Server', group: 'Console', keywords: 'deploy create new vps virtual server order', icon: Plus, href: '/dashboard/vps/new' },
      { id: 'dash-keys', label: 'API Keys', group: 'Console', keywords: 'api keys tokens scopes', icon: KeyRound, href: '/dashboard/api-keys' },
      { id: 'dash-billing', label: 'Billing & Subscriptions', group: 'Console', keywords: 'card checkout plans billing usd daily weekly auto-pay', icon: CreditCard, href: '/dashboard/billing' },
      { id: 'dash-payment-settings', label: 'Payment Settings & Saved Cards', group: 'Console', keywords: 'payment settings cards add card auto-pay billing email', icon: CreditCard, href: '/dashboard/payment-settings' },
      { id: 'dash-invoices', label: 'Invoices & PDF Receipts', group: 'Console', keywords: 'invoices pdf receipts email billing usd', icon: FileText, href: '/dashboard/invoices' },
      { id: 'dash-notifications', label: 'Notifications', group: 'Console', keywords: 'notifications alerts bell inbox messages', icon: Bell, href: '/dashboard/notifications' },
      ...(isAdmin
        ? [{ id: 'admin', label: 'Private Admin Portal', group: 'Internal', keywords: 'admin providers credentials pricing', icon: Shield, href: '/admin' }]
        : []),
      {
        id: 'theme',
        label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`,
        group: 'Actions',
        keywords: 'theme dark light mode appearance',
        icon: theme === 'dark' ? Sun : Moon,
        action: toggleTheme,
      },
    ];

    const docs: CommandItem[] = DOC_PAGES.map((doc) => ({
      id: `doc-${doc.slug}`,
      label: `Docs: ${doc.title}`,
      group: 'Documentation',
      keywords: `${doc.section} ${doc.summary} ${doc.slug}`,
      icon: doc.section === 'Developer API' ? Terminal : BookOpen,
      href: `/docs/${doc.slug}`,
    }));

    return [...core, ...docs];
  }, [theme, toggleTheme, isAdmin]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 12);
    return items
      .filter((it) => `${it.label} ${it.group} ${it.keywords}`.toLowerCase().includes(q))
      .slice(0, 12);
  }, [items, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, open]);

  const runItem = useCallback(
    (item: CommandItem) => {
      onCloseRef.current();
      setQuery('');
      if (item.action) item.action();
      else if (item.href) router.push(item.href);
    },
    [router],
  );

  // Focus input once on open and restore prior focus on close
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = prevOverflow;
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus?.();
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(filtered.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && filtered[selectedIndex]) {
        e.preventDefault();
        runItem(filtered[selectedIndex]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, selectedIndex, runItem]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center bg-black/70 px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current();
      }}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-[#24344B] dark:bg-[#0D182A]"
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-[#24344B]">
          <Search className="h-4 w-4 text-[#3978F6]" />
          <input
            ref={inputRef}
            id="cb-command-search"
            name="cb-command-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to products, docs, console views, or actions…"
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white dark:placeholder:text-[#6B7C96]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-mono text-slate-500 hover:text-slate-900 dark:border-[#24344B] dark:text-[#A8B3C5] dark:hover:text-white"
          >
            ESC
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-[#A8B3C5]">
              No matching pages or actions for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => runItem(item)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs transition-colors ${
                    active
                      ? 'bg-[#3978F6]/15 text-[#3978F6] dark:text-[#55A6FF]'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#16263E]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 font-medium">
                    <item.icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:bg-[#101D30] dark:text-[#A8B3C5]">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-500 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#A8B3C5]">
          <div className="flex items-center gap-3">
            <span><kbd className="font-mono">↑↓</kbd> navigate</span>
            <span><kbd className="font-mono">↵</kbd> select</span>
          </div>
          <button type="button" onClick={onClose} className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
            <X className="h-3 w-3" /> Close
          </button>
        </div>
      </div>
    </div>
  );
}
