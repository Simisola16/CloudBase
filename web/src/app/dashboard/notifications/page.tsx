'use client';

import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Bell, CheckCheck, RefreshCw } from 'lucide-react';
import { Badge, Button, Card, CardContent, EmptyState, Skeleton, useToast } from '@cloudbase/ui';
import { DashboardShell } from '../../../components/dashboard-shell';
import {
  NOTIFICATION_TONE_ICON_BG,
  formatRelativeTime,
  resolveNotificationAction,
  useNotifications,
} from '../../../components/notification-bell';

export default function NotificationsPage() {
  const { notify } = useToast();
  const { notifications, unreadCount, loading, refresh, markAllRead, openNotification } = useNotifications();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const visible = filter === 'unread' ? notifications.filter((i) => !i.readAt) : notifications;

  const handleMarkAllRead = async () => {
    await markAllRead();
    notify({ tone: 'success', title: 'All notifications marked as read' });
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Notifications</h1>
              {unreadCount > 0 && <Badge tone="blue">{unreadCount} Unread</Badge>}
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
              Click any notification to jump directly to your custom plan, billing receipt, database deployment, or support reply.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void refresh()}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            {unreadCount > 0 && (
              <Button size="sm" onClick={handleMarkAllRead}>
                <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
              </Button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant={filter === 'all' ? 'primary' : 'outline'} onClick={() => setFilter('all')}>
            All ({notifications.length})
          </Button>
          <Button size="sm" variant={filter === 'unread' ? 'primary' : 'outline'} onClick={() => setFilter('unread')}>
            Unread ({unreadCount})
          </Button>
        </div>

        {loading && notifications.length === 0 ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-5 w-5" />}
            title={filter === 'unread' ? 'All caught up' : 'No notifications yet'}
            description="Custom plan offers, billing updates, deployment alerts, and support replies will appear here."
          />
        ) : (
          <Card className="overflow-hidden">
            <CardContent className="divide-y divide-slate-200 p-0 dark:divide-[#24344B]">
              {visible.map((n) => {
                const { Icon, tone, actionLabel } = resolveNotificationAction(n);
                const isUnread = !n.readAt;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => void openNotification(n)}
                    className={`group flex w-full items-start gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50 dark:hover:bg-[#132238] ${
                      isUnread ? 'bg-[#3978F6]/[0.04] dark:bg-[#3978F6]/[0.07]' : ''
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${NOTIFICATION_TONE_ICON_BG[tone]}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-sm ${
                              isUnread
                                ? 'font-semibold text-slate-900 dark:text-white'
                                : 'font-medium text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {n.title}
                          </span>
                          {isUnread && <span className="h-2 w-2 rounded-full bg-[#3978F6]" />}
                        </div>
                        <span className="text-[11px] text-slate-400">{formatRelativeTime(n.createdAt)}</span>
                      </div>
                      {n.body && (
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B3C5]">{n.body}</p>
                      )}
                      <div className="pt-0.5">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#3978F6] group-hover:underline dark:text-[#55A6FF]">
                          {actionLabel} <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}
