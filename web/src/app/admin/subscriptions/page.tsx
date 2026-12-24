'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, DollarSign, Mail, Pencil, Plus, RefreshCw, Sparkles } from 'lucide-react';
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

  const activeCount = subscriptions.filter((s) => s.status === 'ACTIVE').length;
  const awaitingCount = subscriptions.filter((s) => s.status === 'INCOMPLETE').length;
  const customCount = subscriptions.filter((s) => s.customPriceCents != null).length;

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
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium">{r.plan?.name ?? '—'}</span>
          {r.customPriceCents != null && <Badge tone="blue">Custom Price</Badge>}
        </div>
      ),
    },
    {
      key: 'int',
      header: 'Interval',
      render: (r) => <span className="font-mono text-xs">{r.interval}</span>,
    },
    {
      key: 'price',
      header: 'Assigned Price (USD)',
      render: (r) => {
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
            {cents != null ? formatUsd(cents, { showCents: true }) : 'Custom'}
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
          label={r.status === 'INCOMPLETE' ? 'Awaiting Payment' : undefined}
        />
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (r) => (
        <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="outline" onClick={() => openAssignModal(r)}>
            <Pencil className="h-3.5 w-3.5" /> Edit Price / Plan
          </Button>
        </div>
      ),
    },
  ];

  const availablePlans = [
    { code: 'custom-assigned', name: 'Custom Plan (Admin-Assigned)' },
    ...plans
      .filter((p) => p.code !== 'custom-assigned')
      .map((p) => ({
        code: p.code,
        name: `${p.name}${p.monthlyPriceCents != null ? ` (Base ${formatUsd(p.monthlyPriceCents)}/mo)` : ' (Custom)'}`,
      })),
  ];

  const previewDollars = Number(form.customPriceDollars);
  const isComplimentary = Number.isFinite(previewDollars) && previewDollars === 0;

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Subscriptions &amp; Custom Client Plans</h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
              Assign custom-priced USD plans directly to any client organization, activate immediately or send an email checkout offer.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={load}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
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
              <div className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">{subscriptions.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-500">Active</div>
              <div className="mt-1 text-2xl font-semibold text-emerald-600 dark:text-emerald-400">{activeCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-500">Awaiting Client Payment</div>
              <div className="mt-1 text-2xl font-semibold text-amber-600 dark:text-amber-400">{awaitingCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-[11px] uppercase tracking-wider text-slate-500">Custom-Priced Plans</div>
              <div className="mt-1 text-2xl font-semibold text-[#3978F6] dark:text-[#55A6FF]">{customCount}</div>
            </CardContent>
          </Card>
        </div>

        <DataTable
          columns={columns}
          rows={subscriptions}
          rowKey={(r) => r.id}
          loading={loading}
          searchPlaceholder="Filter by organization, client email, or plan…"
          emptyTitle="No subscriptions yet"
          emptyDescription="Assign a custom plan to any client organization to get started."
        />
      </div>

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
              placeholder="e.g. Includes 5 dedicated PostgreSQL nodes, 200 GB NVMe storage, and priority support as discussed."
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
