'use client';

import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Gift,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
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
  const [organizations, setOrganizations] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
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
    };
  });

  const load = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [subs, orgs, planList] = await Promise.all([
        apiRequest<any[]>('/admin/subscriptions'),
        apiRequest<any[]>('/admin/organizations?pageSize=200').catch(() => []),
        apiRequest<any[]>('/admin/plans').catch(() => []),
      ]);
      setSubscriptions(Array.isArray(subs) ? subs : []);
      setOrganizations(Array.isArray(orgs) ? orgs : []);
      setPlans(Array.isArray(planList) ? planList : []);
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load subscriptions', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin]);

  const openAssignModal = (existing?: any) => {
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
        organizationId: organizations[0]?.id ?? '',
      });
    }
    setModalOpen(true);
  };

  const openFreeTrialModal = (existing?: any) => {
    const today = toYmd(new Date());
    if (existing) {
      const startYmd = existing.currentPeriodStart ? new Date(existing.currentPeriodStart).toISOString().slice(0, 10) : today;
      const endYmd = existing.currentPeriodEnd ? new Date(existing.currentPeriodEnd).toISOString().slice(0, 10) : addDaysYmd(startYmd, 7);
      setTrialForm({
        organizationId: existing.organizationId ?? existing.organization?.id ?? '',
        startDate: startYmd,
        endDate: endYmd,
        note: '',
        sendEmail: true,
      });
    } else {
      setTrialForm({
        organizationId: organizations[0]?.id ?? '',
        startDate: today,
        endDate: addDaysYmd(today, 7),
        note: '',
        sendEmail: true,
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
    setSubmittingTrial(true);
    try {
      const res = await apiRequest<{ subscription: any; emailResult?: { sent?: boolean; recipient?: string } }>(
        '/admin/subscriptions/assign-free-trial',
        {
          method: 'POST',
          body: {
            organizationId: trialForm.organizationId,
            startDate: trialForm.startDate,
            endDate: trialForm.endDate,
            note: trialForm.note.trim() || undefined,
            sendEmail: trialForm.sendEmail,
          },
        },
      );
      const emailMsg = res.emailResult?.sent ? ` Notified ${res.emailResult.recipient} (no invoice).` : ' No invoice created.';
      notify({
        tone: 'success',
        title: 'Free Trial assigned',
        description: `${days}-day Free Trial (${trialForm.startDate} to ${trialForm.endDate}) activated.${emailMsg}`,
      });
      setTrialModalOpen(false);
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Free trial assignment failed', description: (err as Error).message });
    } finally {
      setSubmittingTrial(false);
    }
  };

  const handleEndSubscription = async (row: any) => {
    setCancelingId(row.id);
    try {
      await apiRequest(`/admin/subscriptions/${encodeURIComponent(row.id)}/cancel`, { method: 'POST' });
      notify({
        tone: 'success',
        title: row.status === 'TRIALING' ? 'Free Trial ended' : 'Subscription canceled',
        description: `Updated ${row.organization?.name ?? 'client workspace'}.`,
      });
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Action failed', description: (err as Error).message });
    } finally {
      setCancelingId(null);
    }
  };

  const activeCount = subscriptions.filter((s) => s.status === 'ACTIVE').length;
  const trialCount = subscriptions.filter((s) => s.status === 'TRIALING').length;
  const awaitingCount = subscriptions.filter((s) => s.status === 'INCOMPLETE').length;

  const isRowFreeTrial = (r: any) => r.status === 'TRIALING' || r.paymentProvider === 'ADMIN_TRIAL' || r.plan?.code === 'free-trial';

  const columns: Column<any>[] = [
    {
      key: 'org',
      header: 'Client & Organization',
      sortable: true,
      sortValue: (r) => r.organization?.name ?? '',
      render: (r) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-white">{r.organization?.name ?? '—'}</div>
          <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
            {r.organization?.billingEmail ?? r.organization?.owner?.email ?? '—'}
          </div>
        </div>
      ),
    },
    {
      key: 'plan',
      header: 'Plan',
      render: (r) => {
        const isTrial = isRowFreeTrial(r);
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium">{r.plan?.name ?? '—'}</span>
            {isTrial ? (
              <Badge tone="green">Free Trial · No Invoice</Badge>
            ) : r.customPriceCents != null ? (
              <Badge tone="blue">Custom Price</Badge>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'period',
      header: 'Start → End Date',
      render: (r) => (
        <div className="font-mono text-[11px] text-slate-700 dark:text-slate-200">
          {r.currentPeriodStart || r.currentPeriodEnd ? (
            <>
              <div>
                {formatIsoDate(r.currentPeriodStart)} &rarr; {formatIsoDate(r.currentPeriodEnd)}
              </div>
              {isRowFreeTrial(r) && r.currentPeriodStart && r.currentPeriodEnd && (
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                  {Math.max(
                    1,
                    Math.round(
                      (new Date(r.currentPeriodEnd).getTime() - new Date(r.currentPeriodStart).getTime()) /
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
        if (isRowFreeTrial(r)) {
          return (
            <div>
              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">$0.00</span>
              <div className="text-[10px] text-slate-500">No invoice</div>
            </div>
          );
        }
        const cents =
          r.customPriceCents != null
            ? r.customPriceCents
            : r.interval === 'DAILY' && r.plan?.dailyPriceCents != null
              ? r.plan.dailyPriceCents
              : r.interval === 'WEEKLY' && r.plan?.weeklyPriceCents != null
                ? r.plan.weeklyPriceCents
                : r.plan?.monthlyPriceCents;
        return (
          <span className="font-mono font-semibold text-slate-900 dark:text-white">
            {cents != null ? `${formatUsd(cents, { showCents: true })}/${String(r.interval ?? 'MONTHLY').toLowerCase()}` : 'Custom'}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <StatusBadge
          status={r.status}
          label={
            r.status === 'TRIALING'
              ? 'Free Trial'
              : r.status === 'INCOMPLETE'
                ? 'Awaiting Payment'
                : undefined
          }
        />
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (r) => {
        const isTrial = isRowFreeTrial(r);
        return (
          <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            {isTrial ? (
              <>
                <Button size="sm" variant="outline" onClick={() => openFreeTrialModal(r)}>
                  <Calendar className="h-3.5 w-3.5" /> Edit Dates
                </Button>
                {r.status === 'TRIALING' && (
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={cancelingId === r.id}
                    onClick={() => void handleEndSubscription(r)}
                    className="text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-500/10"
                  >
                    <XCircle className="h-3.5 w-3.5" /> End
                  </Button>
                )}
              </>
            ) : (
              <Button size="sm" variant="outline" onClick={() => openAssignModal(r)}>
                <Pencil className="h-3.5 w-3.5" /> Edit Plan
              </Button>
            )}
          </div>
        );
      },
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

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">
              Subscriptions, Free Trials &amp; Custom Plans
            </h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
              Assign zero-invoice Free Trials with custom start and end dates, or configure custom USD plans for any client workspace.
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
              <div className="text-[11px] uppercase tracking-wider text-slate-500">Total Records</div>
              <div className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">{subscriptions.length}</div>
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
              <div className="text-[11px] uppercase tracking-wider text-slate-500">Active Custom Plans</div>
              <div className="mt-1 text-2xl font-semibold text-[#3978F6] dark:text-[#55A6FF]">{activeCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-500">Awaiting Payment</div>
              <div className="mt-1 text-2xl font-semibold text-amber-600 dark:text-amber-400">{awaitingCount}</div>
            </CardContent>
          </Card>
        </div>

        <DataTable
          columns={columns}
          rows={subscriptions}
          rowKey={(r) => r.id}
          loading={loading}
          searchPlaceholder="Filter by organization, client email, or plan…"
          emptyTitle="No subscriptions or free trials yet"
          emptyDescription="Click Assign Free Trial or Assign Custom Plan above to get started."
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
            <Button type="submit" loading={submittingTrial} disabled={!trialDurationDays || !trialForm.organizationId}>
              <Gift className="h-3.5 w-3.5" /> Assign Free Trial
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
