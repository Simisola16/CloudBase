'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  CheckCircle2,
  CreditCard,
  DollarSign,
  ExternalLink,
  Gift,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  DataTable,
  Input,
  Modal,
  Select,
  StatusBadge,
  Textarea,
  useToast,
  type Column,
} from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { apiRequest } from '../../../lib/api-client';
import { formatVpsPrice, type VpsAdminInstanceDto, type VpsCatalogDto } from '../../../lib/vps-types';

interface AssignFormState {
  organizationId: string;
  planCode: string;
  customPriceDollars: string;
  interval: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'ANNUAL';
  activationMode: 'AWAITING_PAYMENT' | 'ACTIVE_NOW';
  note: string;
  sendEmail: boolean;
}

interface FreeTrialFormState {
  organizationId: string;
  startDate: string;
  endDate: string;
  note: string;
  sendEmail: boolean;
  includeVps: boolean;
  vpsPlanCode: string;
  vpsOsCode: string;
  vpsRegion: string;
  vpsInterval: 'MONTHLY' | 'ANNUAL';
  vpsLabel: string;
  vpsUsername: string;
  vpsPassword: string;
}

type UnifiedRowKind = 'VPS' | 'VPS_BACKUP' | 'FREE_TRIAL' | 'CUSTOM';

interface UnifiedAdminSubscriptionRow {
  rowKey: string;
  kind: UnifiedRowKind;
  organizationId: string;
  organizationName: string;
  clientEmail: string;
  title: string;
  subtitle: string;
  interval: string;
  priceCents: number | null;
  status: string;
  statusLabel?: string;
  startDate: string | null;
  endDate: string | null;
  rawSub?: any;
  rawVps?: VpsAdminInstanceDto;
}

function toYmd(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDaysYmd(baseYmd: string, days: number): string {
  const parts = baseYmd.split('-').map(Number);
  const d =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]))
      : new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatIsoDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function diffDays(startYmd: string, endYmd: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startYmd) || !/^\d{4}-\d{2}-\d{2}$/.test(endYmd)) return null;
  const s = new Date(`${startYmd}T00:00:00Z`).getTime();
  const e = new Date(`${endYmd}T00:00:00Z`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return null;
  return Math.round((e - s) / (24 * 60 * 60 * 1000));
}

const DEFAULT_FORM: AssignFormState = {
  organizationId: '',
  planCode: 'custom-assigned',
  customPriceDollars: '150.00',
  interval: 'MONTHLY',
  activationMode: 'AWAITING_PAYMENT',
  note: '',
  sendEmail: true,
};

export default function AdminSubscriptionsPage() {
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [vpsInstances, setVpsInstances] = useState<VpsAdminInstanceDto[]>([]);
  const [vpsCatalog, setVpsCatalog] = useState<VpsCatalogDto | null>(null);
  const [organizations, setOrganizations] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [filterKind, setFilterKind] = useState<'ALL' | UnifiedRowKind>('ALL');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<AssignFormState>(DEFAULT_FORM);

  const [trialModalOpen, setTrialModalOpen] = useState(false);
  const [submittingTrial, setSubmittingTrial] = useState(false);
  const [cancelingId, setCancelingId] = useState<string | null>(null);
  const [trialForm, setTrialForm] = useState<FreeTrialFormState>(() => {
    const today = toYmd(new Date());
    return {
      organizationId: '',
      startDate: today,
      endDate: addDaysYmd(today, 7),
      note: '',
      sendEmail: true,
      includeVps: true,
      vpsPlanCode: '',
      vpsOsCode: 'ubuntu-24.04',
      vpsRegion: 'EU',
      vpsInterval: 'MONTHLY',
      vpsLabel: '',
      vpsUsername: 'administrator',
      vpsPassword: '',
    };
  });

  const load = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [subs, vps, orgs, planList, cat] = await Promise.all([
        apiRequest<any[]>('/admin/subscriptions').catch(() => []),
        apiRequest<VpsAdminInstanceDto[]>('/admin/vps').catch(() => []),
        apiRequest<any[]>('/admin/organizations?pageSize=200').catch(() => []),
        apiRequest<any[]>('/admin/plans').catch(() => []),
        apiRequest<VpsCatalogDto>('/vps/catalog').catch(() => null),
      ]);
      setSubscriptions(Array.isArray(subs) ? subs : []);
      setVpsInstances(Array.isArray(vps) ? vps : []);
      setOrganizations(Array.isArray(orgs) ? orgs : []);
      setPlans(Array.isArray(planList) ? planList : []);
      setVpsCatalog(cat);
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load subscriptions', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin]);

  const openAssignModal = (existing?: any, presetOrgId?: string) => {
    if (existing) {
      const cents = existing.customPriceCents ?? existing.plan?.monthlyPriceCents ?? 0;
      setForm({
        organizationId: existing.organizationId ?? existing.organization?.id ?? '',
        planCode: existing.plan?.code ?? 'custom-assigned',
        customPriceDollars: (cents / 100).toFixed(2),
        interval: existing.interval ?? 'MONTHLY',
        activationMode: existing.status === 'ACTIVE' ? 'ACTIVE_NOW' : 'AWAITING_PAYMENT',
        note: '',
        sendEmail: true,
      });
    } else {
      setForm({
        ...DEFAULT_FORM,
        organizationId: presetOrgId || organizations[0]?.id || '',
      });
    }
    setModalOpen(true);
  };

  const openFreeTrialModal = (existing?: any, presetOrgId?: string, opts?: { includeVps?: boolean }) => {
    const today = toYmd(new Date());
    const defaultPlanCode = vpsCatalog?.plans?.[0]?.code ?? '';
    const defaultOsCode = vpsCatalog?.operatingSystems?.[0]?.code ?? 'ubuntu-24.04';
    const defaultRegion = vpsCatalog?.regions?.[0]?.code ?? 'EU';
    const baseVps = {
      includeVps: opts?.includeVps ?? !existing,
      vpsPlanCode: defaultPlanCode,
      vpsOsCode: defaultOsCode,
      vpsRegion: defaultRegion,
      vpsInterval: 'MONTHLY' as const,
      vpsLabel: '',
      vpsUsername: 'administrator',
      vpsPassword: '',
    };
    if (existing) {
      const startYmd = existing.currentPeriodStart ? new Date(existing.currentPeriodStart).toISOString().slice(0, 10) : today;
      const endYmd = existing.currentPeriodEnd ? new Date(existing.currentPeriodEnd).toISOString().slice(0, 10) : addDaysYmd(startYmd, 7);
      setTrialForm({
        organizationId: existing.organizationId ?? existing.organization?.id ?? '',
        startDate: startYmd,
        endDate: endYmd,
        note: '',
        sendEmail: true,
        ...baseVps,
      });
    } else {
      setTrialForm({
        organizationId: presetOrgId || organizations[0]?.id || '',
        startDate: today,
        endDate: addDaysYmd(today, 7),
        note: '',
        sendEmail: true,
        ...baseVps,
      });
    }
    setTrialModalOpen(true);
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.organizationId) {
      notify({ tone: 'error', title: 'Select a client organization first.' });
      return;
    }
    const parsedDollars = Number(form.customPriceDollars);
    if (!Number.isFinite(parsedDollars) || parsedDollars < 0) {
      notify({ tone: 'error', title: 'Enter a valid USD price (0.00 or higher).' });
      return;
    }
    const customPriceCents = Math.round(parsedDollars * 100);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ subscription: any; emailResult?: { sent?: boolean; recipient?: string } }>(
        '/admin/subscriptions/assign',
        {
          method: 'POST',
          body: {
            organizationId: form.organizationId,
            planCode: form.planCode,
            customPriceCents,
            interval: form.interval,
            activationMode: customPriceCents === 0 ? 'ACTIVE_NOW' : form.activationMode,
            note: form.note.trim() || undefined,
            sendEmail: form.sendEmail,
          },
        },
      );
      const emailMsg = res.emailResult?.sent
        ? ` Notification emailed to ${res.emailResult.recipient}.`
        : '';
      notify({
        tone: 'success',
        title: 'Custom plan assigned',
        description: `Assigned ${formatUsd(customPriceCents, { showCents: true })} / ${form.interval.toLowerCase()} USD.${emailMsg}`,
      });
      setModalOpen(false);
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Assignment failed', description: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignFreeTrial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trialForm.organizationId) {
      notify({ tone: 'error', title: 'Select a client organization first.' });
      return;
    }
    const days = diffDays(trialForm.startDate, trialForm.endDate);
    if (!days || days <= 0) {
      notify({ tone: 'error', title: 'End date must be after start date.' });
      return;
    }
    if (trialForm.includeVps) {
      if (!trialForm.vpsPlanCode || !trialForm.vpsOsCode || !trialForm.vpsRegion) {
        notify({ tone: 'error', title: 'Choose a Cloud VPS plan, OS, and region for this Free Trial.' });
        return;
      }
      if (new Date(`${trialForm.endDate}T23:59:59.999Z`).getTime() <= Date.now()) {
        notify({ tone: 'error', title: 'End date must be in the future to deploy a Free Trial server.' });
        return;
      }
    }
    setSubmittingTrial(true);
    try {
      const res = await apiRequest<{
        subscription: any;
        vps?: { id: string; label: string; mainIp: string | null } | null;
        autoBilling?: {
          priceCents: number;
          interval: 'MONTHLY' | 'ANNUAL';
          hasSavedCard: boolean;
          cardBrand: string | null;
          cardLast4: string | null;
        } | null;
        emailResult?: { sent?: boolean; recipient?: string };
      }>('/admin/subscriptions/assign-free-trial', {
        method: 'POST',
        body: {
          organizationId: trialForm.organizationId,
          startDate: trialForm.startDate,
          endDate: trialForm.endDate,
          note: trialForm.note.trim() || undefined,
          sendEmail: trialForm.sendEmail,
          ...(trialForm.includeVps
            ? {
                vps: {
                  planCode: trialForm.vpsPlanCode,
                  osCode: trialForm.vpsOsCode,
                  region: trialForm.vpsRegion,
                  interval: trialForm.vpsInterval,
                  label: trialForm.vpsLabel.trim() || undefined,
                  username: trialForm.vpsUsername.trim() || 'administrator',
                  rootPassword: trialForm.vpsPassword || undefined,
                },
              }
            : {}),
        },
      });
      const vpsMsg = res.vps
        ? ` Server "${res.vps.label}" is deploying — ${
            res.autoBilling?.hasSavedCard
              ? `auto-billing ${formatVpsPrice(res.autoBilling.priceCents)}/${res.autoBilling.interval === 'ANNUAL' ? 'yr' : 'mo'} starts on ${trialForm.endDate} on ${res.autoBilling.cardBrand ?? 'card'} •••• ${res.autoBilling.cardLast4}.`
              : `no saved card yet (client will be reminded to add one before ${trialForm.endDate}).`
          }`
        : '';
      const emailMsg = res.emailResult?.sent ? ` Notified ${res.emailResult.recipient} (no invoice).` : ' No invoice created.';
      notify({
        tone: 'success',
        title: res.vps ? 'Free Trial & Cloud VPS assigned' : 'Free Trial assigned',
        description: `${days}-day Free Trial (${trialForm.startDate} to ${trialForm.endDate}) activated.${vpsMsg}${emailMsg}`,
      });
      setTrialModalOpen(false);
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Free trial assignment failed', description: (err as Error).message });
    } finally {
      setSubmittingTrial(false);
    }
  };

  const handleEndSubscription = async (sub: any) => {
    setCancelingId(sub.id);
    try {
      await apiRequest(`/admin/subscriptions/${encodeURIComponent(sub.id)}/cancel`, { method: 'POST' });
      notify({
        tone: 'success',
        title: sub.status === 'TRIALING' ? 'Free Trial ended' : 'Subscription canceled',
        description: `Updated ${sub.organization?.name ?? 'client workspace'}.`,
      });
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Action failed', description: (err as Error).message });
    } finally {
      setCancelingId(null);
    }
  };

  // Combine Cloud VPS subscriptions, $1/mo Backup add-ons, Free Trials, and Custom Plans into one live list
  const unifiedRows = useMemo<UnifiedAdminSubscriptionRow[]>(() => {
    const list: UnifiedAdminSubscriptionRow[] = [];

    // 1. Live Cloud VPS Server Subscriptions & Backup Add-ons
    for (const v of vpsInstances) {
      if (v.status === 'CANCELED') continue;
      list.push({
        rowKey: `vps:${v.id}`,
        kind: 'VPS',
        organizationId: v.organization?.id ?? v.organizationId,
        organizationName: v.organization?.name ?? '—',
        clientEmail: v.owner?.email ?? '—',
        title: `${v.label} — ${v.plan.name}`,
        subtitle: `${v.os.name} · ${v.region.name}${v.mainIp ? ` · ${v.mainIp}` : ''}`,
        interval: v.interval,
        priceCents: v.priceCents,
        status: v.status,
        statusLabel: v.status === 'PENDING_PAYMENT' ? 'Awaiting Payment' : undefined,
        startDate: v.currentPeriodStart,
        endDate: v.currentPeriodEnd,
        rawVps: v,
      });

      if (v.backup?.enabled) {
        list.push({
          rowKey: `vps-backup:${v.id}`,
          kind: 'VPS_BACKUP',
          organizationId: v.organization?.id ?? v.organizationId,
          organizationName: v.organization?.name ?? '—',
          clientEmail: v.owner?.email ?? '—',
          title: `Automated Cloud Backup — ${v.label}`,
          subtitle: `${v.plan.name} · ${v.region.name}`,
          interval: 'MONTHLY',
          priceCents: v.backup.priceCents,
          status: v.backup.cancelAtPeriodEnd ? 'CANCELED' : 'ACTIVE',
          statusLabel: v.backup.cancelAtPeriodEnd ? 'Ends at Period End' : 'ACTIVE',
          startDate: v.backup.periodStart ?? v.backup.purchasedAt,
          endDate: v.backup.periodEnd,
          rawVps: v,
        });
      }
    }

    // 2. Admin Free Trials & Custom Plans
    for (const s of subscriptions) {
      const isTrial = s.status === 'TRIALING' || s.paymentProvider === 'ADMIN_TRIAL' || s.plan?.code === 'free-trial';
      const cents =
        isTrial
          ? 0
          : s.customPriceCents != null
            ? s.customPriceCents
            : s.interval === 'DAILY' && s.plan?.dailyPriceCents != null
              ? s.plan.dailyPriceCents
              : s.interval === 'WEEKLY' && s.plan?.weeklyPriceCents != null
                ? s.plan.weeklyPriceCents
                : s.plan?.monthlyPriceCents ?? null;

      list.push({
        rowKey: `sub:${s.id}`,
        kind: isTrial ? 'FREE_TRIAL' : 'CUSTOM',
        organizationId: s.organizationId ?? s.organization?.id ?? '',
        organizationName: s.organization?.name ?? '—',
        clientEmail: s.organization?.billingEmail ?? s.organization?.owner?.email ?? '—',
        title: s.plan?.name ?? (isTrial ? 'Free Trial' : 'Custom Plan'),
        subtitle: isTrial
          ? vpsInstances.some((v) => v.organizationId === (s.organizationId ?? s.organization?.id) && v.trial?.active && v.status !== 'CANCELED')
            ? 'Trial Cloud VPS attached · auto-bills at end'
            : 'Workspace only · click Add Trial VPS to deploy a server'
          : `${s.interval ?? 'MONTHLY'} workspace plan`,
        interval: s.interval ?? 'MONTHLY',
        priceCents: cents,
        status: s.status,
        statusLabel:
          s.status === 'TRIALING'
            ? 'Free Trial'
            : s.status === 'INCOMPLETE'
              ? 'Awaiting Payment'
              : undefined,
        startDate: s.currentPeriodStart ?? null,
        endDate: s.currentPeriodEnd ?? null,
        rawSub: s,
      });
    }

    return list;
  }, [vpsInstances, subscriptions]);

  const filteredRows = useMemo(
    () => (filterKind === 'ALL' ? unifiedRows : unifiedRows.filter((r) => r.kind === filterKind)),
    [unifiedRows, filterKind],
  );

  const vpsCount = unifiedRows.filter((r) => r.kind === 'VPS').length;
  const backupCount = unifiedRows.filter((r) => r.kind === 'VPS_BACKUP').length;
  const trialCount = unifiedRows.filter((r) => r.kind === 'FREE_TRIAL' && r.status === 'TRIALING').length;
  const customCount = unifiedRows.filter((r) => r.kind === 'CUSTOM').length;
  const activeVpsAndBackupsCount = unifiedRows.filter(
    (r) => (r.kind === 'VPS' || r.kind === 'VPS_BACKUP') && (r.status === 'ACTIVE' || r.status === 'STOPPED' || r.status === 'PROVISIONING'),
  ).length;
  const awaitingCount = unifiedRows.filter((r) => r.status === 'INCOMPLETE' || r.status === 'PENDING_PAYMENT').length;

  const columns: Column<UnifiedAdminSubscriptionRow>[] = [
    {
      key: 'org',
      header: 'Client & Organization',
      sortable: true,
      sortValue: (r) => r.organizationName,
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-white">{r.organizationName}</div>
          <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">{r.clientEmail}</div>
        </div>
      ),
    },
    {
      key: 'plan',
      header: 'Subscription / Server',
      sortable: true,
      sortValue: (r) => r.title,
      render: (r) => (
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {r.kind === 'VPS' && <Server className="h-3.5 w-3.5 text-[#3978F6]" />}
            {r.kind === 'VPS_BACKUP' && <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />}
            {r.kind === 'FREE_TRIAL' && <Gift className="h-3.5 w-3.5 text-emerald-500" />}
            <span className="font-medium text-slate-900 dark:text-white">{r.title}</span>
            {r.kind === 'VPS' && <Badge tone="blue">Cloud VPS</Badge>}
            {r.kind === 'VPS' && r.rawVps?.trial?.active && <Badge tone="green">Free Trial Server</Badge>}
            {r.kind === 'VPS_BACKUP' && <Badge tone="green">Backup Add-on</Badge>}
            {r.kind === 'FREE_TRIAL' && <Badge tone="green">Free Trial · No Invoice</Badge>}
            {r.kind === 'CUSTOM' && <Badge tone="blue">Custom Plan</Badge>}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">{r.subtitle}</div>
        </div>
      ),
    },
    {
      key: 'period',
      header: 'Start → End Date',
      render: (r) => (
        <div className="font-mono text-[11px] text-slate-700 dark:text-slate-200">
          {r.startDate || r.endDate ? (
            <>
              <div>
                {formatIsoDate(r.startDate)} &rarr; {formatIsoDate(r.endDate)}
              </div>
              {r.kind === 'FREE_TRIAL' && r.startDate && r.endDate && (
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                  {Math.max(
                    1,
                    Math.round(
                      (new Date(r.endDate).getTime() - new Date(r.startDate).getTime()) /
                        (24 * 60 * 60 * 1000),
                    ),
                  )}{' '}
                  days
                </div>
              )}
            </>
          ) : (
            <span className="text-slate-400">{r.interval}</span>
          )}
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Price (USD)',
      render: (r) => {
        if (r.kind === 'VPS' && r.rawVps?.trial?.active) {
          const suffix = r.interval === 'ANNUAL' ? 'yr' : 'mo';
          return (
            <div>
              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">$0.00 trial</span>
              <div className="font-mono text-[10px] text-slate-500 dark:text-[#A8B3C5]">
                Then {r.priceCents != null ? `${formatVpsPrice(r.priceCents)}/${suffix}` : '—'}
              </div>
            </div>
          );
        }
        if (r.kind === 'FREE_TRIAL') {
          return (
            <div>
              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">$0.00</span>
              <div className="text-[10px] text-slate-500">No invoice</div>
            </div>
          );
        }
        const suffix =
          r.interval === 'ANNUAL'
            ? 'yr'
            : r.interval === 'DAILY'
              ? 'day'
              : r.interval === 'WEEKLY'
                ? 'wk'
                : 'mo';
        return (
          <span className="font-mono font-semibold text-slate-900 dark:text-white">
            {r.priceCents != null ? `${formatUsd(r.priceCents, { showCents: true })}/${suffix}` : 'Custom'}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.status} label={r.statusLabel} />,
    },
    {
      key: 'actions',
      header: '',
      render: (r) => (
        <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          {r.kind === 'FREE_TRIAL' && r.rawSub ? (
            <>
              {!vpsInstances.some((v) => v.organizationId === r.organizationId && v.trial?.active && v.status !== 'CANCELED') && (
                <Button
                  size="sm"
                  onClick={() => openFreeTrialModal(r.rawSub, r.organizationId, { includeVps: true })}
                >
                  <Server className="h-3.5 w-3.5" /> Add Trial VPS
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => openFreeTrialModal(r.rawSub, undefined, { includeVps: false })}>
                <Calendar className="h-3.5 w-3.5" /> Edit Dates
              </Button>
              {r.status === 'TRIALING' && (
                <Button
                  size="sm"
                  variant="ghost"
                  loading={cancelingId === r.rawSub.id}
                  onClick={() => void handleEndSubscription(r.rawSub)}
                  className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-500/10"
                >
                  <XCircle className="h-3.5 w-3.5" /> End
                </Button>
              )}
            </>
          ) : r.kind === 'CUSTOM' && r.rawSub ? (
            <Button size="sm" variant="outline" onClick={() => openAssignModal(r.rawSub)}>
              <Pencil className="h-3.5 w-3.5" /> Edit Plan
            </Button>
          ) : (
            <Link href="/admin/vps">
              <Button size="sm" variant="outline">
                <ExternalLink className="h-3.5 w-3.5" /> Manage VPS
              </Button>
            </Link>
          )}
        </div>
      ),
    },
  ];

  const availablePlans = [
    { code: 'custom-assigned', name: 'Custom Plan (Admin-Assigned)' },
    ...plans
      .filter((p) => p.code !== 'custom-assigned' && p.code !== 'free-trial')
      .map((p) => ({
        code: p.code,
        name: `${p.name}${p.monthlyPriceCents != null ? ` (Base ${formatUsd(p.monthlyPriceCents)}/mo)` : ' (Custom)'}`,
      })),
  ];

  const previewDollars = Number(form.customPriceDollars);
  const isComplimentary = Number.isFinite(previewDollars) && previewDollars === 0;
  const trialDurationDays = diffDays(trialForm.startDate, trialForm.endDate);
  const selectedTrialPlan = vpsCatalog?.plans.find((p) => p.code === trialForm.vpsPlanCode) ?? null;
  const selectedTrialOs = vpsCatalog?.operatingSystems.find((o) => o.code === trialForm.vpsOsCode) ?? null;
  const selectedTrialMonthlyCents = selectedTrialPlan
    ? selectedTrialOs?.family === 'WINDOWS'
      ? selectedTrialPlan.windowsMonthlyPriceCents ?? null
      : selectedTrialPlan.monthlyPriceCents
    : null;
  const selectedTrialBillCents =
    selectedTrialMonthlyCents != null
      ? trialForm.vpsInterval === 'ANNUAL'
        ? selectedTrialMonthlyCents * 12
        : selectedTrialMonthlyCents
      : null;

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
              Subscriptions, Free Trials &amp; Custom Plans
            </h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
              View all active Cloud VPS servers, $1/mo Backup add-ons, zero-invoice Free Trials, and custom USD client plans in one place.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={load}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => openFreeTrialModal()}
              className="border-emerald-500/50 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500/40 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
            >
              <Gift className="h-4 w-4" /> Assign Free Trial
            </Button>
            <Button size="sm" onClick={() => openAssignModal()}>
              <Plus className="h-4 w-4" /> Assign Custom Plan
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-500">Total Subscriptions</div>
              <div className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">{unifiedRows.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-500">Active VPS &amp; Backups</div>
              <div className="mt-1 text-2xl font-semibold text-[#3978F6] dark:text-[#55A6FF]">
                {activeVpsAndBackupsCount}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-500">Active Free Trials</div>
              <div className="mt-1 text-2xl font-semibold text-emerald-600 dark:text-emerald-400">{trialCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-500">Awaiting Payment</div>
              <div className="mt-1 text-2xl font-semibold text-amber-600 dark:text-amber-400">{awaitingCount}</div>
            </CardContent>
          </Card>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'ALL' as const, label: `All (${unifiedRows.length})` },
            { id: 'VPS' as const, label: `Cloud VPS (${vpsCount})` },
            { id: 'VPS_BACKUP' as const, label: `Backups ($1/mo) (${backupCount})` },
            { id: 'FREE_TRIAL' as const, label: `Free Trials (${unifiedRows.filter((r) => r.kind === 'FREE_TRIAL').length})` },
            { id: 'CUSTOM' as const, label: `Custom Plans (${customCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterKind(tab.id)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                filterKind === tab.id
                  ? 'border-[#3978F6] bg-[#3978F6] text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-[#24344B] dark:bg-[#101D30] dark:text-[#A8B3C5] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <DataTable
          columns={columns}
          rows={filteredRows}
          rowKey={(r) => r.rowKey}
          loading={loading}
          searchPlaceholder="Filter by organization, client email, server, or plan…"
          emptyTitle="No subscriptions in this category yet"
          emptyDescription="Active Cloud VPS servers, $1/mo Backup add-ons, Free Trials, and Custom Plans appear here automatically."
        />
      </div>

      {/* ───────────── ASSIGN FREE TRIAL MODAL (NO INVOICE) ───────────── */}
      <Modal
        open={trialModalOpen}
        onClose={() => setTrialModalOpen(false)}
        title="Assign Free Trial to Client"
        description="Choose the client workspace and exact start and end dates. No invoice or payment charge will be created."
        maxWidthClassName="max-w-xl"
      >
        <form onSubmit={handleAssignFreeTrial} className="space-y-4 text-xs">
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/35 bg-emerald-500/[0.08] p-3 text-emerald-800 dark:text-emerald-200">
            <Gift className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            <div>
              <div className="font-semibold">Zero-Invoice Free Trial ($0.00)</div>
              <p className="mt-0.5 text-[11px] opacity-90">
                Assigning this Free Trial will <strong>not</strong> create any invoice, payment record, or card charge. It automatically ends on the chosen end date.
              </p>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-medium text-slate-700 dark:text-[#A8B3C5]">
              Client Organization *
            </label>
            <Select
              required
              value={trialForm.organizationId}
              onChange={(e) => setTrialForm((prev) => ({ ...prev, organizationId: e.target.value }))}
            >
              <option value="">Select client workspace…</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} — {org.owner?.email ?? org.slug}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="trial-start-date" className="mb-1.5 block font-medium text-slate-700 dark:text-[#A8B3C5]">
                Start Day *
              </label>
              <Input
                id="trial-start-date"
                type="date"
                required
                value={trialForm.startDate}
                onChange={(e) => setTrialForm((prev) => ({ ...prev, startDate: e.target.value }))}
                className="font-mono"
              />
            </div>
            <div>
              <label htmlFor="trial-end-date" className="mb-1.5 block font-medium text-slate-700 dark:text-[#A8B3C5]">
                End Day *
              </label>
              <Input
                id="trial-end-date"
                type="date"
                required
                min={trialForm.startDate ? addDaysYmd(trialForm.startDate, 1) : undefined}
                value={trialForm.endDate}
                onChange={(e) => setTrialForm((prev) => ({ ...prev, endDate: e.target.value }))}
                className="font-mono"
              />
            </div>
          </div>

          {/* Quick Duration Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">Quick duration from start day:</span>
            {[3, 7, 14, 30].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() =>
                  setTrialForm((prev) => ({
                    ...prev,
                    endDate: addDaysYmd(prev.startDate || toYmd(new Date()), d),
                  }))
                }
                className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                  trialDurationDays === d
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#A8B3C5]'
                }`}
              >
                {d} days
              </button>
            ))}
          </div>

          {trialDurationDays ? (
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#24344B] dark:bg-[#08111F]">
              <span className="text-slate-600 dark:text-[#A8B3C5]">Trial Window</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {trialForm.startDate} &rarr; {trialForm.endDate} ({trialDurationDays} day{trialDurationDays === 1 ? '' : 's'} · $0.00 · No Invoice)
              </span>
            </div>
          ) : (
            <p className="text-[11px] text-red-600 dark:text-red-400">
              End day must be later than the start day.
            </p>
          )}

          {/* Optional Cloud VPS Plan Selection for Free Trial */}
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-[#24344B] dark:bg-[#08111F]">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={trialForm.includeVps}
                onChange={(e) => setTrialForm((prev) => ({ ...prev, includeVps: e.target.checked }))}
                className="mt-0.5"
              />
              <div>
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                  <Server className="h-3.5 w-3.5 text-[#3978F6]" /> Deploy a Cloud VPS Server for this Free Trial
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  Deploys the chosen Cloud VPS immediately at <strong>$0.00</strong> (no invoice). When the trial ends on <strong>{trialForm.endDate || 'the end day'}</strong>, the client&apos;s saved card is charged automatically to keep the server running.
                </p>
              </div>
            </label>

            {trialForm.includeVps && (
              <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-[#24344B]">
                <div>
                  <label className="mb-1 block font-medium text-slate-700 dark:text-[#A8B3C5]">
                    VPS Server Plan *
                  </label>
                  <Select
                    required={trialForm.includeVps}
                    value={trialForm.vpsPlanCode}
                    onChange={(e) => {
                      const nextCode = e.target.value;
                      const nextPlan = vpsCatalog?.plans.find((p) => p.code === nextCode);
                      const osNow = vpsCatalog?.operatingSystems.find((o) => o.code === trialForm.vpsOsCode);
                      const fallbackOs =
                        osNow?.family === 'WINDOWS' && nextPlan?.windowsMonthlyPriceCents == null
                          ? vpsCatalog?.operatingSystems.find((o) => o.family === 'LINUX')?.code ?? 'ubuntu-24.04'
                          : trialForm.vpsOsCode;
                      setTrialForm((prev) => ({ ...prev, vpsPlanCode: nextCode, vpsOsCode: fallbackOs }));
                    }}
                  >
                    <option value="">Select VPS plan…</option>
                    {(vpsCatalog?.plans ?? []).map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name} ({p.vcpu} vCPU · {Math.round(p.ramMb / 1024)} GB RAM · {p.diskGb} GB SSD) — {formatVpsPrice(p.monthlyPriceCents)}/mo Linux
                        {p.windowsMonthlyPriceCents != null ? ` · ${formatVpsPrice(p.windowsMonthlyPriceCents)}/mo Win` : ''}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-medium text-slate-700 dark:text-[#A8B3C5]">
                      Operating System *
                    </label>
                    <Select
                      required={trialForm.includeVps}
                      value={trialForm.vpsOsCode}
                      onChange={(e) => setTrialForm((prev) => ({ ...prev, vpsOsCode: e.target.value }))}
                    >
                      {(vpsCatalog?.operatingSystems ?? [])
                        .filter((o) =>
                          o.family === 'WINDOWS' ? selectedTrialPlan?.windowsMonthlyPriceCents != null : true,
                        )
                        .map((o) => (
                          <option key={o.code} value={o.code}>
                            {o.name} ({o.family === 'WINDOWS' ? 'Windows RDP' : 'Linux SSH'})
                          </option>
                        ))}
                    </Select>
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700 dark:text-[#A8B3C5]">
                      Region *
                    </label>
                    <Select
                      required={trialForm.includeVps}
                      value={trialForm.vpsRegion}
                      onChange={(e) => setTrialForm((prev) => ({ ...prev, vpsRegion: e.target.value }))}
                    >
                      {(vpsCatalog?.regions ?? []).map((r) => (
                        <option key={r.code} value={r.code}>
                          {r.name} ({r.code})
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-medium text-slate-700 dark:text-[#A8B3C5]">
                      Server Name (optional)
                    </label>
                    <Input
                      value={trialForm.vpsLabel}
                      onChange={(e) => setTrialForm((prev) => ({ ...prev, vpsLabel: e.target.value }))}
                      placeholder={selectedTrialPlan ? `${selectedTrialPlan.name} Trial` : 'Trial Server'}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700 dark:text-[#A8B3C5]">
                      Billing After Trial Ends
                    </label>
                    <Select
                      value={trialForm.vpsInterval}
                      onChange={(e) =>
                        setTrialForm((prev) => ({
                          ...prev,
                          vpsInterval: e.target.value === 'ANNUAL' ? 'ANNUAL' : 'MONTHLY',
                        }))
                      }
                    >
                      <option value="MONTHLY">Monthly (auto-renew)</option>
                      <option value="ANNUAL">Annual — price × 12 (auto-renew)</option>
                    </Select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-medium text-slate-700 dark:text-[#A8B3C5]">
                      Login Username
                    </label>
                    <Input
                      value={trialForm.vpsUsername}
                      onChange={(e) => setTrialForm((prev) => ({ ...prev, vpsUsername: e.target.value }))}
                      placeholder="administrator"
                      className="font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-slate-700 dark:text-[#A8B3C5]">
                      Password (blank = auto-generate)
                    </label>
                    <Input
                      type="password"
                      value={trialForm.vpsPassword}
                      onChange={(e) => setTrialForm((prev) => ({ ...prev, vpsPassword: e.target.value }))}
                      placeholder="Leave blank to auto-generate"
                    />
                  </div>
                </div>

                {selectedTrialBillCents != null && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#3978F6]/30 bg-[#3978F6]/10 px-3 py-2 text-[11px] text-slate-800 dark:text-slate-100">
                    <span>Auto-billing starts <strong>{trialForm.endDate}</strong>:</span>
                    <span className="font-mono font-semibold text-[#3978F6] dark:text-[#7CB8FF]">
                      {formatVpsPrice(selectedTrialBillCents)} / {trialForm.vpsInterval === 'ANNUAL' ? 'yr' : 'mo'} USD
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1.5 block font-medium text-slate-700 dark:text-[#A8B3C5]">
              Note for Client (optional)
            </label>
            <Textarea
              rows={2}
              value={trialForm.note}
              onChange={(e) => setTrialForm((prev) => ({ ...prev, note: e.target.value }))}
              placeholder="e.g. Complimentary trial period granted to evaluate Database Orbit Cloud VPS."
            />
          </div>

          <label className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#24344B] dark:bg-[#08111F]">
            <input
              type="checkbox"
              checked={trialForm.sendEmail}
              onChange={(e) => setTrialForm((prev) => ({ ...prev, sendEmail: e.target.checked }))}
            />
            <Mail className="h-3.5 w-3.5 text-emerald-500" />
            <span>Email free trial confirmation to the client (no invoice attached)</span>
          </label>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3 dark:border-[#24344B]">
            <Button type="button" variant="outline" onClick={() => setTrialModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              loading={submittingTrial}
              disabled={!trialDurationDays || !trialForm.organizationId || (trialForm.includeVps && !trialForm.vpsPlanCode)}
            >
              <Gift className="h-3.5 w-3.5" /> {trialForm.includeVps ? 'Assign Free Trial & Deploy VPS' : 'Assign Free Trial'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ───────────── ASSIGN CUSTOM PLAN MODAL ───────────── */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Assign Custom Plan to Client"
        description="Set any custom USD price and billing interval for a client organization. The client is notified automatically by email."
        maxWidthClassName="max-w-xl"
      >
        <form onSubmit={handleAssign} className="space-y-4 text-xs">
          <div>
            <label className="mb-1.5 block font-medium text-slate-700 dark:text-[#A8B3C5]">Client Organization *</label>
            <Select
              required
              value={form.organizationId}
              onChange={(e) => setForm((prev) => ({ ...prev, organizationId: e.target.value }))}
            >
              <option value="">Select client workspace…</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} — {org.owner?.email ?? org.slug}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block font-medium text-slate-700 dark:text-[#A8B3C5]">Assigned Plan</label>
              <Select
                value={form.planCode}
                onChange={(e) => setForm((prev) => ({ ...prev, planCode: e.target.value }))}
              >
                {availablePlans.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1.5 block font-medium text-slate-700 dark:text-[#A8B3C5]">Billing Interval</label>
              <Select
                value={form.interval}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    interval: e.target.value as AssignFormState['interval'],
                  }))
                }
              >
                <option value="MONTHLY">Monthly</option>
                <option value="ANNUAL">Annual</option>
                <option value="WEEKLY">Weekly</option>
                <option value="DAILY">Daily</option>
              </Select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-medium text-slate-700 dark:text-[#A8B3C5]">
              Custom Price (USD per {form.interval.toLowerCase()}) *
            </label>
            <div className="relative">
              <DollarSign className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                required
                type="number"
                step="0.01"
                min="0"
                max="1000000"
                value={form.customPriceDollars}
                onChange={(e) => setForm((prev) => ({ ...prev, customPriceDollars: e.target.value }))}
                placeholder="150.00"
                className="pl-8 font-mono"
              />
            </div>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
              Enter any USD amount (e.g. 49.00, 150.00, 1200.00). Enter 0.00 for a complimentary admin-granted plan.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block font-medium text-slate-700 dark:text-[#A8B3C5]">Activation Mode</label>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={isComplimentary}
                onClick={() => setForm((prev) => ({ ...prev, activationMode: 'AWAITING_PAYMENT' }))}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  !isComplimentary && form.activationMode === 'AWAITING_PAYMENT'
                    ? 'border-[#3978F6] bg-[#3978F6]/10'
                    : 'border-slate-200 dark:border-[#24344B]'
                } ${isComplimentary ? 'opacity-50' : ''}`}
              >
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                  <CreditCard className="h-3.5 w-3.5 text-[#3978F6]" /> Client Pays by Card
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  Assigns the custom price and lets the client pay &amp; activate in Billing.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, activationMode: 'ACTIVE_NOW' }))}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  isComplimentary || form.activationMode === 'ACTIVE_NOW'
                    ? 'border-[#3978F6] bg-[#3978F6]/10'
                    : 'border-slate-200 dark:border-[#24344B]'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Activate Immediately
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  Activates the plan right away (offline payment, wire, or complimentary).
                </p>
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-medium text-slate-700 dark:text-[#A8B3C5]">
              Message / Terms for Client Email (optional)
            </label>
            <Textarea
              rows={3}
              value={form.note}
              onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
              placeholder="e.g. Includes 2 dedicated Cloud VPS servers, 400 GB SSD storage, and priority support as discussed."
            />
          </div>

          <label className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 dark:border-[#24344B] dark:bg-[#08111F]">
            <input
              type="checkbox"
              checked={form.sendEmail}
              onChange={(e) => setForm((prev) => ({ ...prev, sendEmail: e.target.checked }))}
            />
            <Mail className="h-3.5 w-3.5 text-[#3978F6]" />
            <span>Email this custom plan assignment to the client immediately</span>
          </label>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3 dark:border-[#24344B]">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              <Sparkles className="h-3.5 w-3.5" /> Assign Custom Plan
            </Button>
          </div>
        </form>
      </Modal>
    </AdminShell>
  );
}
