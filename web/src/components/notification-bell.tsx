'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  CheckCheck,
  CreditCard,
  Database,
  FileText,
  LifeBuoy,
  Mail,
  Server,
  Sparkles,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api-client';
import { useAuth } from './providers';

export interface NotificationItem {
  id: string;
  userId?: string | null;
  organizationId?: string | null;
  type: string;
  title: string;
  body?: string | null;
  metadata?: Record<string, unknown> | null;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationAction {
  href: string;
  targetPath: string;
  actionLabel: string;
  tone: 'blue' | 'green' | 'amber' | 'red' | 'slate';
  Icon: React.ComponentType<{ className?: string }>;
}

export function resolveNotificationAction(n: NotificationItem): NotificationAction {
  const meta = (n.metadata ?? {}) as Record<string, unknown>;
  const explicitHref = typeof meta.href === 'string' && meta.href.startsWith('/') ? meta.href : null;
  const type = String(n.type ?? '').toLowerCase();

  const build = (
    href: string,
    actionLabel: string,
    tone: NotificationAction['tone'],
    Icon: NotificationAction['Icon'],
  ): NotificationAction => ({
    href,
    targetPath: href.split('?')[0] || '/dashboard',
    actionLabel,
    tone,
    Icon,
  });

  if (type === 'billing.custom_plan_assigned') {
    const orgQ = n.organizationId ? `org=${encodeURIComponent(n.organizationId)}&` : '';
    return build(explicitHref ?? `/dashboard/billing?${orgQ}payCustom=1`, 'View Custom Plan', 'blue', Sparkles);
  }
  if (type === 'billing.payment_failed' || type === 'billing.auto_charge_failed') {
    return build(explicitHref ?? '/dashboard/payment-settings', 'Update Card', 'red', AlertTriangle);
  }
  if (type === 'billing.invoice_sent') {
    return build(explicitHref ?? '/dashboard/invoices', 'Open Invoices', 'green', FileText);
  }
  if (type.startsWith('billing.')) {
    return build(explicitHref ?? '/dashboard/billing', 'Open Billing', 'blue', CreditCard);
  }
  if (type === 'provisioning.ready') {
    const instanceId = typeof meta.instanceId === 'string' ? meta.instanceId : null;
    return build(
      explicitHref ?? (instanceId ? `/dashboard/databases/${instanceId}` : '/dashboard/databases'),
      'Open Database',
      'green',
      Database,
    );
  }
  if (type === 'provisioning.failed') {
    const instanceId = typeof meta.instanceId === 'string' ? meta.instanceId : null;
    return build(
      explicitHref ?? (instanceId ? `/dashboard/databases/${instanceId}` : '/dashboard/databases'),
      'Inspect Deployment',
      'red',
      AlertTriangle,
    );
  }
  if (type.startsWith('provisioning.')) {
    const instanceId = typeof meta.instanceId === 'string' ? meta.instanceId : null;
    return build(
      explicitHref ?? (instanceId ? `/dashboard/databases/${instanceId}` : '/dashboard/databases'),
      'View Deployment',
      'blue',
      Database,
    );
  }
  if (type === 'support.inquiry_reply') {
    return build(explicitHref ?? '/dashboard/notifications', 'Read Response', 'blue', Mail);
  }
  if (type.startsWith('support.')) {
    const ticketId = typeof meta.ticketId === 'string' ? meta.ticketId : null;
    return build(
      explicitHref ?? (ticketId ? `/dashboard/support?ticket=${encodeURIComponent(ticketId)}` : '/dashboard/support'),
      'View Ticket',
      'blue',
      LifeBuoy,
    );
  }
  if (type === 'vps.provisioned') {
    const vpsId = typeof meta.vpsId === 'string' ? meta.vpsId : null;
    return build(
      explicitHref ?? (vpsId ? `/dashboard/vps/${vpsId}` : '/dashboard/vps'),
      'Open Server',
      'green',
      Server,
    );
  }
  if (type === 'vps.provision_failed') {
    const vpsId = typeof meta.vpsId === 'string' ? meta.vpsId : null;
    return build(
      explicitHref ?? (vpsId ? `/dashboard/vps/${vpsId}` : '/dashboard/vps'),
      'Inspect Server',
      'red',
      AlertTriangle,
    );
  }
  if (type === 'vps.payment_failed') {
    const vpsId = typeof meta.vpsId === 'string' ? meta.vpsId : null;
    return build(
      explicitHref ?? (vpsId ? `/dashboard/vps/${vpsId}` : '/dashboard/vps'),
      'Update Billing',
      'red',
      AlertTriangle,
    );
  }
  if (type === 'vps.suspended') {
    const vpsId = typeof meta.vpsId === 'string' ? meta.vpsId : null;
    return build(
      explicitHref ?? (vpsId ? `/dashboard/vps/${vpsId}` : '/dashboard/vps'),
      'Resolve Suspension',
      'red',
      AlertTriangle,
    );
  }
  if (type === 'vps.renewed') {
    const vpsId = typeof meta.vpsId === 'string' ? meta.vpsId : null;
    return build(
      explicitHref ?? (vpsId ? `/dashboard/vps/${vpsId}` : '/dashboard/vps'),
      'View Server',
      'green',
      Server,
    );
  }
  if (type === 'vps.canceled' || type === 'vps.terminated') {
    const vpsId = typeof meta.vpsId === 'string' ? meta.vpsId : null;
    return build(
      explicitHref ?? (vpsId ? `/dashboard/vps/${vpsId}` : '/dashboard/vps'),
      'View Server',
      'slate',
      Server,
    );
  }
  if (type.startsWith('vps.')) {
    const vpsId = typeof meta.vpsId === 'string' ? meta.vpsId : null;
    return build(
      explicitHref ?? (vpsId ? `/dashboard/vps/${vpsId}` : '/dashboard/vps'),
      'Open Server',
      'blue',
      Server,
    );
  }
  if (type === 'admin.vps.order') {
    return build(explicitHref ?? '/admin/vps', 'View VPS Order', 'blue', Server);
  }
  if (type === 'admin.vps.failed') {
    return build(explicitHref ?? '/admin/vps', 'Inspect VPS Failure', 'red', AlertTriangle);
  }
  if (type.startsWith('admin.vps.')) {
    return build(explicitHref ?? '/admin/vps', 'Open VPS Admin', 'amber', Server);
  }
  if (type.startsWith('admin.lead.')) {
    const leadId = typeof meta.leadId === 'string' ? meta.leadId : null;
    return build(
      explicitHref ?? (leadId ? `/admin/support?tab=leads&lead=${encodeURIComponent(leadId)}` : '/admin/support?tab=leads'),
      'Reply to Inquiry',
      'amber',
      Mail,
    );
  }
  if (type.startsWith('admin.ticket.')) {
    const ticketId = typeof meta.ticketId === 'string' ? meta.ticketId : null;
    return build(
      explicitHref ?? (ticketId ? `/admin/support?ticket=${encodeURIComponent(ticketId)}` : '/admin/support'),
      'Open Ticket',
      'amber',
      LifeBuoy,
    );
  }
  return build(explicitHref ?? '/dashboard', 'Open Console', 'slate', Bell);
}

export function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}

export const NOTIFICATION_TONE_ICON_BG: Record<NotificationAction['tone'], string> = {
  blue: 'bg-[#3978F6]/15 text-[#3978F6] dark:text-[#55A6FF]',
  green: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  amber: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  red: 'bg-red-500/15 text-red-600 dark:text-red-400',
  slate: 'bg-slate-200/80 text-slate-600 dark:bg-[#16263E] dark:text-[#A8B3C5]',
};

const BANNER_TONE_STYLES: Record<NotificationAction['tone'], string> = {
  blue: 'border-[#3978F6]/30 bg-[#3978F6]/[0.07] dark:border-[#3978F6]/35 dark:bg-[#3978F6]/10',
  green: 'border-emerald-500/30 bg-emerald-500/[0.07] dark:border-emerald-500/35 dark:bg-emerald-500/10',
  amber: 'border-amber-500/35 bg-amber-500/[0.08] dark:border-amber-500/35 dark:bg-amber-500/10',
  red: 'border-red-500/35 bg-red-500/[0.08] dark:border-red-500/35 dark:bg-red-500/10',
  slate: 'border-slate-300 bg-slate-100/80 dark:border-[#24344B] dark:bg-[#101D30]',
};

interface NotificationsContextValue {
  notifications: NotificationItem[];
  unreadCount: number;
  adminUnreadCount: number;
  loading: boolean;
  refresh: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  openNotification: (n: NotificationItem) => Promise<void>;
}

const NotificationsContext = createContext<NotificationsContextValue>({
  notifications: [],
  unreadCount: 0,
  adminUnreadCount: 0,
  loading: false,
  refresh: async () => {},
  markRead: async () => {},
  markAllRead: async () => {},
  openNotification: async () => {},
});

export function useNotifications() {
  return useContext(NotificationsContext);
}

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, activeOrg, organizations, selectOrg } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      return;
    }
    setLoading(true);
    try {
      const list = await apiRequest<NotificationItem[]>('/notifications');
      setNotifications(Array.isArray(list) ? list : []);
    } catch {
      // Keep previous list on transient network hiccup
    } finally {
      setLoading(false);
    }
  }, [user?.id, activeOrg?.id]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, 30_000);
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [user?.id, activeOrg?.id, refresh]);

  const markRead = useCallback(async (id: string) => {
    const nowIso = new Date().toISOString();
    setNotifications((prev) => prev.map((item) => (item.id === id ? { ...item, readAt: nowIso } : item)));
    await apiRequest(`/notifications/${id}/read`, { method: 'POST' }).catch(() => {});
  }, []);

  const markAllRead = useCallback(async () => {
    const nowIso = new Date().toISOString();
    setNotifications((prev) => prev.map((n) => (n.readAt ? n : { ...n, readAt: nowIso })));
    await apiRequest('/notifications/read-all', { method: 'POST' }).catch(() => {});
  }, []);

  const openNotification = useCallback(
    async (n: NotificationItem) => {
      const action = resolveNotificationAction(n);

      if (!n.readAt) {
        void markRead(n.id);
      }

      if (
        n.organizationId &&
        n.organizationId !== activeOrg?.id &&
        organizations.some((o) => o.id === n.organizationId)
      ) {
        selectOrg(n.organizationId);
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('cb:notif-nav', { detail: { href: action.href, notification: n } }));
      }

      router.push(action.href);
    },
    [activeOrg?.id, markRead, organizations, router, selectOrg],
  );

  const unreadCount = useMemo(() => notifications.filter((n) => !n.readAt).length, [notifications]);
  const adminUnreadCount = useMemo(
    () => notifications.filter((n) => !n.readAt && String(n.type ?? '').toLowerCase().startsWith('admin.')).length,
    [notifications],
  );

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      adminUnreadCount,
      loading,
      refresh,
      markRead,
      markAllRead,
      openNotification,
    }),
    [notifications, unreadCount, adminUnreadCount, loading, refresh, markRead, markAllRead, openNotification],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function NotificationBell() {
  const { user } = useAuth();
  const { notifications, unreadCount, refresh, markAllRead, openNotification } = useNotifications();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    void refresh();
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, refresh]);

  if (!user) return null;

  const visible = filter === 'unread' ? notifications.filter((n) => !n.readAt) : notifications;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="true"
        className="relative rounded-md border border-slate-200 p-1.5 text-slate-600 transition-colors hover:border-[#3978F6]/60 hover:bg-slate-100 hover:text-slate-900 dark:border-[#24344B] dark:text-[#A8B3C5] dark:hover:bg-[#101D30] dark:hover:text-white"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#3978F6] px-1 text-[9px] font-bold text-white shadow-sm ring-2 ring-white dark:ring-[#08111F]">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[360px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-[#24344B] dark:bg-[#0D182A]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-[#24344B] dark:bg-[#0B1526]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-900 dark:text-white">Notifications</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-[#3978F6]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3978F6] dark:text-[#55A6FF]">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1 border-b border-slate-200 px-3 py-1.5 text-[11px] dark:border-[#24344B]">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                filter === 'all'
                  ? 'bg-[#3978F6]/15 text-[#3978F6] dark:text-[#55A6FF]'
                  : 'text-slate-500 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                filter === 'unread'
                  ? 'bg-[#3978F6]/15 text-[#3978F6] dark:text-[#55A6FF]'
                  : 'text-slate-500 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {/* Clickable List */}
          <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto dark:divide-[#1B2A40]">
            {visible.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <Bell className="mx-auto h-6 w-6 text-slate-300 dark:text-[#2B3E5A]" />
                <p className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  {filter === 'unread' ? 'You are all caught up' : 'No notifications yet'}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  Billing updates, deployments, and support replies appear here.
                </p>
              </div>
            ) : (
              visible.slice(0, 12).map((n) => {
                const { Icon, tone, actionLabel } = resolveNotificationAction(n);
                const isUnread = !n.readAt;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      void openNotification(n);
                    }}
                    className={`group flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-[#132238] ${
                      isUnread ? 'bg-[#3978F6]/[0.04] dark:bg-[#3978F6]/[0.07]' : ''
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${NOTIFICATION_TONE_ICON_BG[tone]}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`text-xs leading-snug ${
                            isUnread
                              ? 'font-semibold text-slate-900 dark:text-white'
                              : 'font-medium text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {n.title}
                        </span>
                        {isUnread && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#3978F6]" />}
                      </div>
                      {n.body && (
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-[#A8B3C5]">
                          {n.body}
                        </p>
                      )}
                      <div className="mt-1.5 flex items-center justify-between text-[10px]">
                        <span className="text-slate-400">{formatRelativeTime(n.createdAt)}</span>
                        <span className="inline-flex items-center gap-0.5 font-semibold text-[#3978F6] group-hover:underline dark:text-[#55A6FF]">
                          {actionLabel} <ArrowUpRight className="h-3 w-3" />
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-slate-200 bg-slate-50/80 px-4 py-2.5 text-center dark:border-[#24344B] dark:bg-[#0B1526]">
            <Link
              href="/dashboard/notifications"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#3978F6] hover:underline dark:text-[#55A6FF]"
            >
              View all notifications <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Renders a sleek, dismissible, clickable contextual notification banner at the top of any page
 * that has unread notifications relevant to it (as well as top unread alerts on Overview pages).
 */
export function PageNotificationStrip({
  scope,
  excludeTypes,
}: {
  scope: 'client' | 'admin';
  excludeTypes?: string[];
}) {
  const pathname = usePathname();
  const { notifications, markRead, openNotification } = useNotifications();

  const relevant = useMemo(() => {
    if (!pathname || pathname === '/dashboard/notifications') return [];
    const excluded = new Set((excludeTypes ?? []).map((t) => t.toLowerCase()));

    return notifications
      .filter((n) => {
        if (n.readAt) return false;
        const type = String(n.type ?? '').toLowerCase();
        if (excluded.has(type)) return false;

        const isAdminNotif = type.startsWith('admin.');
        if (scope === 'admin' && !isAdminNotif) return false;
        if (scope === 'client' && isAdminNotif) return false;

        const { targetPath } = resolveNotificationAction(n);

        // Overview pages surface the latest unread notifications in their scope
        if (scope === 'client' && pathname === '/dashboard') return true;
        if (scope === 'admin' && pathname === '/admin') return true;

        // Any specific page shows notifications targeting that page or a detail route under it
        return (
          pathname === targetPath ||
          targetPath.startsWith(`${pathname}/`) ||
          pathname.startsWith(`${targetPath}/`)
        );
      })
      .slice(0, 2);
  }, [notifications, pathname, scope, excludeTypes]);

  if (relevant.length === 0) return null;

  return (
    <div className="mb-5 space-y-2.5" role="region" aria-label="Page notifications">
      {relevant.map((n) => {
        const { Icon, tone, actionLabel } = resolveNotificationAction(n);
        return (
          <div
            key={n.id}
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 shadow-sm transition-colors ${BANNER_TONE_STYLES[tone]}`}
          >
            <button
              type="button"
              onClick={() => void openNotification(n)}
              className="group flex min-w-0 flex-1 items-start gap-3 text-left"
            >
              <div
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${NOTIFICATION_TONE_ICON_BG[tone]}`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#3978F6]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#3978F6] dark:text-[#55A6FF]">
                    Notification
                  </span>
                  <span className="text-xs font-semibold text-slate-900 group-hover:underline dark:text-white">
                    {n.title}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    · {formatRelativeTime(n.createdAt)}
                  </span>
                </div>
                {n.body && (
                  <p className="mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-[#C5D0E0]">{n.body}</p>
                )}
              </div>
            </button>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => void openNotification(n)}
                className="inline-flex items-center gap-1 rounded-md bg-[#3978F6] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#2F68DB]"
              >
                {actionLabel} <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void markRead(n.id)}
                aria-label="Dismiss notification"
                title="Mark as read"
                className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-black/5 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
