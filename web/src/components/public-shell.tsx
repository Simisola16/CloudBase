'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  BookOpen,
  Building2,
  ChevronDown,
  Cloud,
  Code2,
  Globe,
  Menu,
  Monitor,
  Moon,
  Search,
  Sun,
  Terminal,
  X,
} from 'lucide-react';
import { Button, CloudbaseLogo } from '@cloudbase/ui';
import { useAuth, useCommandPalette, useTheme } from './providers';
import { NotificationBell, useNotifications } from './notification-bell';
import { openCookiePreferences } from './cookie-consent';

const PRODUCT_LINKS = [
  { href: '/vps', label: 'Cloud VPS Hosting', desc: 'All Linux & Windows Server cloud plans, deployed in minutes', icon: Cloud },
  { href: '/products/linux-vps', label: 'Linux Cloud VPS', desc: 'Ubuntu, Debian, Rocky & AlmaLinux servers with root SSH', icon: Terminal },
  { href: '/products/windows-vps', label: 'Windows Server VPS', desc: 'Licensed Windows Server 2022 & 2025 with instant RDP', icon: Monitor },
  { href: '/products/global-network', label: 'Global Cloud Regions', desc: 'USA, Europe, UK, Singapore, Tokyo & Sydney data centers', icon: Globe },
  { href: '/products/developer-api', label: 'Cloud VPS REST API', desc: 'Automate deployments, power actions, RBAC & PDF invoices', icon: Code2 },
  { href: '/solutions/enterprise', label: 'Enterprise Cloud Fleet', desc: 'Custom hardware allocations, team RBAC & custom USD billing', icon: Building2 },
];

const DEV_LINKS = [
  { href: '/docs', label: 'Documentation', desc: 'Cloud VPS quickstarts, SSH/RDP, backups & billing', icon: BookOpen },
  { href: '/docs/api-reference', label: 'REST API Reference', desc: 'Live /v1/vps endpoints, scopes & error codes', icon: Code2 },
  { href: '/docs/api-examples', label: 'API Automation Examples', desc: 'cURL, JavaScript, TypeScript & Python workflows', icon: Terminal },
  { href: '/status', label: 'System Status', desc: 'Live Cloud VPS & billing platform health', icon: Activity },
];

export function PublicNavbar() {
  const { theme, toggleTheme } = useTheme();
  const { openCommandPalette } = useCommandPalette();
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<'products' | 'developers' | null>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!openMenu && !mobileOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (openMenu && navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu, mobileOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-[#24344B] dark:bg-[#08111F]/90">
      {/* Slim operational announcement strip */}
      <div className="border-b border-slate-200/80 bg-slate-50 px-4 py-1.5 text-center text-[11px] text-slate-600 dark:border-[#24344B]/80 dark:bg-[#0B1526] dark:text-[#A8B3C5]">
        <span className="inline-flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-[#3978F6]" />
          <span>High-Performance Linux &amp; Windows Cloud VPS Servers on Database Orbit Cloud</span>
          <Link href="/status" className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
            System Status &rarr;
          </Link>
        </span>
      </div>

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="focus:outline-none">
            <CloudbaseLogo size="md" />
          </Link>

          <nav ref={navRef} className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
            {/* Products Mega-Menu */}
            <div
              className="relative"
              onMouseEnter={() => setOpenMenu('products')}
              onMouseLeave={() => setOpenMenu(null)}
            >
              <button
                type="button"
                aria-expanded={openMenu === 'products'}
                aria-haspopup="true"
                onClick={() => setOpenMenu((m) => (m === 'products' ? null : 'products'))}
                className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white"
              >
                Products <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {openMenu === 'products' && (
                <div className="absolute left-0 top-full pt-2 w-[420px]">
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xl dark:border-[#24344B] dark:bg-[#101D30]">
                    {PRODUCT_LINKS.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpenMenu(null)}
                        className="flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-[#16263E]"
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-[#3978F6] dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#55A6FF]">
                          <item.icon className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="text-sm font-medium text-slate-900 dark:text-white">{item.label}</div>
                          <div className="text-xs text-slate-500 dark:text-[#A8B3C5]">{item.desc}</div>
                        </div>
                      </Link>
                    ))}
                    <div className="mt-1.5 border-t border-slate-200 pt-1.5 dark:border-[#24344B]">
                      <Link
                        href="/products"
                        onClick={() => setOpenMenu(null)}
                        className="block rounded-md px-3 py-2 text-xs font-medium text-[#3978F6] hover:bg-slate-50 dark:text-[#55A6FF] dark:hover:bg-[#16263E]"
                      >
                        Explore complete product catalogue &rarr;
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/solutions/enterprise"
              className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white"
            >
              Solutions
            </Link>
            <Link
              href="/pricing"
              className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white"
            >
              Pricing
            </Link>

            {/* Developers Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setOpenMenu('developers')}
              onMouseLeave={() => setOpenMenu(null)}
            >
              <button
                type="button"
                aria-expanded={openMenu === 'developers'}
                aria-haspopup="true"
                onClick={() => setOpenMenu((m) => (m === 'developers' ? null : 'developers'))}
                className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white"
              >
                Developers <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {openMenu === 'developers' && (
                <div className="absolute left-0 top-full pt-2 w-80">
                  <div className="rounded-xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-[#24344B] dark:bg-[#101D30]">
                    {DEV_LINKS.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpenMenu(null)}
                        className="flex items-start gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-[#16263E]"
                      >
                        <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-[#3978F6] dark:text-[#55A6FF]" />
                        <div>
                          <div className="text-sm font-medium text-slate-900 dark:text-white">{item.label}</div>
                          <div className="text-xs text-slate-500 dark:text-[#A8B3C5]">{item.desc}</div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Link
              href="/resources"
              className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white"
            >
              Resources
            </Link>
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-2">
          <button
            type="button"
            onClick={openCommandPalette}
            className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-500 transition-colors hover:border-[#3978F6] hover:text-slate-900 dark:border-[#24344B] dark:bg-[#101D30] dark:text-[#A8B3C5] dark:hover:text-white"
            aria-label="Open command search"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Search</span>
            <kbd className="rounded border border-slate-300 bg-white px-1 font-mono text-[10px] dark:border-[#24344B] dark:bg-[#08111F]">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="rounded-md border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-[#24344B] dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {user ? (
            <>
              <NotificationBell />
              <Link href="/dashboard">
                <Button size="md">Open Console</Button>
              </Link>
            </>
          ) : (
            <>
              <Link href="/auth/sign-in">
                <Button variant="ghost" size="md">
                  Sign In
                </Button>
              </Link>
              <Link href="/auth/sign-up">
                <Button size="md">Get Started</Button>
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          {user && <NotificationBell />}
          <button
            type="button"
            onClick={openCommandPalette}
            aria-label="Open search"
            className="rounded-md border border-slate-200 p-2 text-slate-600 dark:border-[#24344B] dark:text-[#A8B3C5]"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="rounded-md border border-slate-200 p-2 text-slate-600 dark:border-[#24344B] dark:text-[#A8B3C5]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="rounded-md border border-slate-200 p-2 text-slate-700 dark:border-[#24344B] dark:text-white"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 space-y-4 md:hidden dark:border-[#24344B] dark:bg-[#08111F]">
          <div className="space-y-1">
            <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
              Products
            </div>
            {PRODUCT_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="block rounded-md px-2 py-2 text-sm text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#101D30]"
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="border-t border-slate-200 pt-3 space-y-1 dark:border-[#24344B]">
            {[
              ['/vps', 'VPS Hosting'],
              ['/solutions/enterprise', 'Enterprise Solutions'],
              ['/pricing', 'Pricing'],
              ['/docs', 'Documentation'],
              ['/resources', 'Developer Resources'],
              ['/about', 'About'],
              ['/status', 'System Status'],
              ['/contact-sales', 'Contact Sales'],
            ].map(([href, label]) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className="block rounded-md px-2 py-2 text-sm text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#101D30]"
              >
                {label}
              </Link>
            ))}
          </div>
          <div className="flex flex-col gap-2 border-t border-slate-200 pt-3 dark:border-[#24344B]">
            {user ? (
              <>
                <Link href="/dashboard/notifications" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" className="w-full">
                    Notifications{unreadCount > 0 ? ` (${unreadCount} unread)` : ''}
                  </Button>
                </Link>
                <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
                  <Button className="w-full">Open Console</Button>
                </Link>
              </>
            ) : (
              <>
                <Link href="/auth/sign-in" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" className="w-full">Sign In</Button>
                </Link>
                <Link href="/auth/sign-up" onClick={() => setMobileOpen(false)}>
                  <Button className="w-full">Get Started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#08111F]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-5">
          <div className="col-span-2 space-y-4">
            <CloudbaseLogo size="md" />
            <p className="max-w-xs text-xs leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
              Automated Linux &amp; licensed Windows Server Cloud VPS hosting with dedicated IPv4, custom SSH/RDP credentials,
              team RBAC workspaces, and transparent monthly USD billing.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">Cloud VPS</h4>
            <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-[#A8B3C5]">
              <li><Link href="/vps" className="hover:text-[#3978F6]">Cloud VPS Hosting</Link></li>
              <li><Link href="/products/linux-vps" className="hover:text-[#3978F6]">Linux Cloud VPS</Link></li>
              <li><Link href="/products/windows-vps" className="hover:text-[#3978F6]">Windows Server VPS</Link></li>
              <li><Link href="/products/global-network" className="hover:text-[#3978F6]">Global Regions</Link></li>
              <li><Link href="/products/developer-api" className="hover:text-[#3978F6]">Cloud VPS API</Link></li>
              <li><Link href="/solutions/enterprise" className="hover:text-[#3978F6]">Enterprise Fleet</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">Developers</h4>
            <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-[#A8B3C5]">
              <li><Link href="/docs" className="hover:text-[#3978F6]">Documentation</Link></li>
              <li><Link href="/docs/api-reference" className="hover:text-[#3978F6]">API Reference</Link></li>
              <li><Link href="/resources" className="hover:text-[#3978F6]">Developer Resources</Link></li>
              <li><Link href="/status" className="hover:text-[#3978F6]">System Status</Link></li>
              <li><Link href="/pricing" className="hover:text-[#3978F6]">Pricing (USD)</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">Company</h4>
            <ul className="mt-3 space-y-2 text-xs text-slate-600 dark:text-[#A8B3C5]">
              <li><Link href="/about" className="hover:text-[#3978F6]">About Database Orbit</Link></li>
              <li><Link href="/contact-sales" className="hover:text-[#3978F6]">Contact Sales</Link></li>
              <li><Link href="/legal/privacy" className="hover:text-[#3978F6]">Privacy Policy</Link></li>
              <li><Link href="/legal/terms" className="hover:text-[#3978F6]">Terms of Service</Link></li>
              <li>
                <button type="button" onClick={openCookiePreferences} className="hover:text-[#3978F6]">
                  Cookie Preferences
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center dark:border-[#24344B] dark:text-[#A8B3C5]">
          <p>&copy; {new Date().getFullYear()} Database Orbit.</p>
          <p>Dedicated Linux &amp; Windows Cloud VPS servers with encrypted credentials, full SSH/RDP access &amp; instant USD PDF invoices.</p>
        </div>
      </div>
    </footer>
  );
}

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
