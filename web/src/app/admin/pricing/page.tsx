'use client';

import React, { useEffect, useState } from 'react';
import {
  Cpu,
  Edit3,
  Globe,
  HardDrive,
  Lock,
  Plus,
  RefreshCw,
  Server,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Modal,
  Select,
  StatusBadge,
  Textarea,
  useToast,
} from '@cloudbase/ui';
import { formatGb, formatUsd } from '@cloudbase/shared';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { apiRequest } from '../../../lib/api-client';

type PricingMode = 'MONTHLY' | 'DAILY' | 'WEEKLY' | 'CUSTOM';
type VpsTierCode = 'nano' | 'starter' | 'growth' | 'professional' | 'business';

const VPS_TIERS: Record<
  VpsTierCode,
  { label: string; specs: string; defaultCostCents: number; defaultStorageGb: number }
> = {
  nano: { label: 'Micro (0.5 vCPU · 512 MB RAM)', specs: '0.5 vCPU · 512 MB RAM', defaultCostCents: 150, defaultStorageGb: 5 },
  starter: { label: 'Starter (1 vCPU · 1 GB RAM)', specs: '1 vCPU · 1 GB RAM', defaultCostCents: 250, defaultStorageGb: 15 },
  growth: { label: 'Growth (2 vCPU · 2 GB RAM)', specs: '2 vCPU · 2 GB RAM', defaultCostCents: 750, defaultStorageGb: 50 },
  professional: { label: 'Professional (4 vCPU · 4 GB RAM)', specs: '4 vCPU · 4 GB RAM', defaultCostCents: 1800, defaultStorageGb: 120 },
  business: { label: 'Business (6 vCPU · 8 GB RAM)', specs: '6 vCPU · 8 GB RAM', defaultCostCents: 3600, defaultStorageGb: 250 },
};

function slugifyPlanCode(name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);
  if (!clean) return '';
  return /^[a-z]/.test(clean) ? clean : `plan-${clean}`.slice(0, 30);
}

interface PlanFormState {
  mode: 'create' | 'edit';
  code: string;
  codeManuallyEdited: boolean;
  name: string;
  description: string;
  pricingMode: PricingMode;
  monthlyUsd: string;
  dailyUsd: string;
  weeklyUsd: string;
  annualDiscountPercent: string;
  vpsTier: VpsTierCode;
  maxDatabaseInstances: string;
  includedStorageGb: string;
  includedTransferGb: string;
  estimatedCostUsd: string;
  backups: 'DAILY_WHERE_SUPPORTED' | 'AUTOMATED' | 'ADVANCED' | 'ENHANCED' | 'CUSTOM';
  monitoring: 'BASIC' | 'ADVANCED' | 'CUSTOM';
  support: 'COMMUNITY' | 'PRIORITY_EMAIL' | 'PRIORITY_TECHNICAL' | 'DEDICATED_CHANNEL' | 'ENTERPRISE';
  teamCollaboration: boolean;
  highAvailabilityOptions: boolean;
  featuresText: string;
  isActive: boolean;
  isPublic: boolean;
  sortOrder: string;
}

function defaultCreateForm(nextSortOrder: number): PlanFormState {
  return {
    mode: 'create',
    code: '',
    codeManuallyEdited: false,
    name: '',
    description: 'Managed PostgreSQL 16, MySQL 8.0 & MongoDB 7 on Database Orbit Cloud (USA).',
    pricingMode: 'MONTHLY',
    monthlyUsd: '25',
    dailyUsd: '',
    weeklyUsd: '',
    annualDiscountPercent: '17',
    vpsTier: 'starter',
    maxDatabaseInstances: '2',
    includedStorageGb: '25',
    includedTransferGb: '1000',
    estimatedCostUsd: '5',
    backups: 'AUTOMATED',
    monitoring: 'ADVANCED',
    support: 'PRIORITY_EMAIL',
    teamCollaboration: true,
    highAvailabilityOptions: false,
    featuresText: [
      'Up to 2 managed databases (PostgreSQL 16, MySQL 8.0 or MongoDB 7)',
      '1 vCPU · 1 GB dedicated RAM per database',
      '25 GB SSD storage · 1 TB transfer (500 Mbps USA node)',
      'Automated backups & instant USD PDF invoices',
    ].join('\n'),
    isActive: true,
    isPublic: true,
    sortOrder: String(nextSortOrder),
  };
}

function formFromPlan(plan: any): PlanFormState {
  const pricingMode: PricingMode = plan.isCustomPricing
    ? 'CUSTOM'
    : plan.dailyPriceCents != null
      ? 'DAILY'
      : plan.weeklyPriceCents != null
        ? 'WEEKLY'
        : 'MONTHLY';
  const orbitMapping = Array.isArray(plan.providerMappings)
    ? plan.providerMappings.find((m: any) => m.providerCode === 'orbit-cloud') ?? plan.providerMappings[0]
    : null;
  const rawTier = String(orbitMapping?.providerTier ?? 'starter').toLowerCase();
  const vpsTier: VpsTierCode =
    rawTier in VPS_TIERS
      ? (rawTier as VpsTierCode)
      : rawTier === 'daily-test' || rawTier === 'weekly-test'
        ? 'nano'
        : 'starter';
  const ent = plan.entitlements ?? {};

  return {
    mode: 'edit',
    code: plan.code,
    codeManuallyEdited: true,
    name: plan.name ?? '',
    description: plan.description ?? '',
    pricingMode,
    monthlyUsd: plan.monthlyPriceCents != null ? String(plan.monthlyPriceCents / 100) : '',
    dailyUsd: plan.dailyPriceCents != null ? String(plan.dailyPriceCents / 100) : '',
    weeklyUsd: plan.weeklyPriceCents != null ? String(plan.weeklyPriceCents / 100) : '',
    annualDiscountPercent: String(plan.annualDiscountPercent ?? 0),
    vpsTier,
    maxDatabaseInstances: ent.maxDatabaseInstances != null ? String(ent.maxDatabaseInstances) : '',
    includedStorageGb: ent.includedStorageGb != null ? String(ent.includedStorageGb) : '',
    includedTransferGb: ent.includedTransferGb != null ? String(ent.includedTransferGb) : '',
    estimatedCostUsd:
      orbitMapping?.estimatedMonthlyCostCents != null
        ? String(orbitMapping.estimatedMonthlyCostCents / 100)
        : String(VPS_TIERS[vpsTier].defaultCostCents / 100),
    backups: ent.backups ?? 'AUTOMATED',
    monitoring: ent.monitoring ?? 'ADVANCED',
    support: ent.support ?? 'PRIORITY_EMAIL',
    teamCollaboration: Boolean(ent.teamCollaboration),
    highAvailabilityOptions: Boolean(ent.highAvailabilityOptions),
    featuresText: Array.isArray(ent.features) ? ent.features.join('\n') : '',
    isActive: Boolean(plan.isActive),
    isPublic: Boolean(plan.isPublic),
    sortOrder: String(plan.sortOrder ?? 0),
  };
}

export default function AdminPricingPage() {
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [edits, setEdits] = useState<Record<string, { monthlyUsd: string; dailyUsd: string; weeklyUsd: string; discount: string }>>({});

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<PlanFormState>(() => defaultCreateForm(5));
  const [savingForm, setSavingForm] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const data = await apiRequest<any[]>('/admin/plans');
      setPlans(data);
      const map: Record<string, { monthlyUsd: string; dailyUsd: string; weeklyUsd: string; discount: string }> = {};
      for (const p of data) {
        map[p.code] = {
          monthlyUsd: p.monthlyPriceCents !== null ? String(p.monthlyPriceCents / 100) : '',
          dailyUsd: p.dailyPriceCents != null ? String(p.dailyPriceCents / 100) : '',
          weeklyUsd: p.weeklyPriceCents != null ? String(p.weeklyPriceCents / 100) : '',
          discount: String(p.annualDiscountPercent ?? 0),
        };
      }
      setEdits(map);
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load plans', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    void load();
  }, [isAdmin]);

  const saveQuickPricing = async (plan: any) => {
    const ed = edits[plan.code];
    try {
      await apiRequest(`/admin/plans/${plan.code}`, {
        method: 'PATCH',
        body: {
          monthlyPriceCents: plan.isCustomPricing ? null : ed.monthlyUsd !== '' ? Math.round(Number(ed.monthlyUsd) * 100) : plan.monthlyPriceCents,
          ...(plan.dailyPriceCents != null || ed.dailyUsd ? { dailyPriceCents: ed.dailyUsd ? Math.round(Number(ed.dailyUsd) * 100) : null } : {}),
          ...(plan.weeklyPriceCents != null || ed.weeklyUsd ? { weeklyPriceCents: ed.weeklyUsd ? Math.round(Number(ed.weeklyUsd) * 100) : null } : {}),
          annualDiscountPercent: Number(ed.discount) || 0,
        },
      });
      notify({ tone: 'success', title: `${plan.name} pricing saved`, description: 'Public pricing and client checkout reflect this immediately.' });
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Update failed', description: (err as Error).message });
    }
  };

  const toggleField = async (plan: any, field: 'isActive' | 'isPublic') => {
    try {
      await apiRequest(`/admin/plans/${plan.code}`, {
        method: 'PATCH',
        body: { [field]: !plan[field] },
      });
      notify({
        tone: 'success',
        title:
          field === 'isActive'
            ? `${plan.name} ${plan.isActive ? 'disabled' : 'enabled'}`
            : `${plan.name} ${plan.isPublic ? 'hidden from public pricing' : 'published on public pricing'}`,
      });
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Update failed', description: (err as Error).message });
    }
  };

  const openCreateModal = () => {
    const maxSort = plans.reduce((acc, p) => Math.max(acc, Number(p.sortOrder ?? 0)), 0);
    setForm(defaultCreateForm(maxSort + 1));
    setModalOpen(true);
  };

  const openEditModal = (plan: any) => {
    setForm(formFromPlan(plan));
    setModalOpen(true);
  };

  const regenerateFeaturesFromSpecs = () => {
    const tierInfo = VPS_TIERS[form.vpsTier];
    const maxInst = form.maxDatabaseInstances.trim();
    const storage = form.includedStorageGb.trim();
    const transfer = form.includedTransferGb.trim();
    const lines = [
      maxInst ? `Up to ${maxInst} managed database${maxInst === '1' ? '' : 's'} (PostgreSQL 16, MySQL 8.0 or MongoDB 7)` : 'Custom managed database count (PostgreSQL, MySQL or MongoDB)',
      `${tierInfo.specs} dedicated per database`,
      `${storage ? `${storage} GB SSD storage` : 'Custom SSD storage'} · ${transfer ? `${formatGb(Number(transfer))} transfer` : 'Unmetered transfer'} (500 Mbps USA node)`,
      'Automated backups, live telemetry & instant USD PDF invoices',
    ];
    setForm((prev) => ({ ...prev, featuresText: lines.join('\n') }));
  };

  const submitPlanForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = form.code.trim().toLowerCase();
    if (!/^[a-z][a-z0-9-]{1,30}$/.test(cleanCode)) {
      notify({
        tone: 'error',
        title: 'Invalid plan code',
        description: 'Plan code must start with a letter and use 2–31 lowercase letters, numbers, or hyphens (e.g. starter-plus).',
      });
      return;
    }
    if (form.name.trim().length < 2) {
      notify({ tone: 'error', title: 'Plan name required', description: 'Enter at least 2 characters for the plan name.' });
      return;
    }

    const isCustomPricing = form.pricingMode === 'CUSTOM';
    const monthlyPriceCents =
      isCustomPricing
        ? null
        : form.pricingMode === 'MONTHLY'
          ? Math.round(Number(form.monthlyUsd) * 100)
          : form.pricingMode === 'DAILY'
            ? Math.round(Number(form.dailyUsd) * 100 * 30)
            : Math.round(Number(form.weeklyUsd) * 100 * 4);
    const dailyPriceCents = form.pricingMode === 'DAILY' ? Math.round(Number(form.dailyUsd) * 100) : null;
    const weeklyPriceCents = form.pricingMode === 'WEEKLY' ? Math.round(Number(form.weeklyUsd) * 100) : null;

    if (!isCustomPricing) {
      const activePrice =
        form.pricingMode === 'DAILY'
          ? dailyPriceCents
          : form.pricingMode === 'WEEKLY'
            ? weeklyPriceCents
            : monthlyPriceCents;
      if (activePrice == null || !Number.isFinite(activePrice) || activePrice < 0) {
        notify({ tone: 'error', title: 'Invalid USD price', description: 'Enter a valid non-negative USD amount.' });
        return;
      }
    }

    const storageGbNum = form.includedStorageGb.trim() ? Number(form.includedStorageGb) : null;
    const transferGbNum = form.includedTransferGb.trim() ? Number(form.includedTransferGb) : null;
    const maxInstNum = form.maxDatabaseInstances.trim() ? Math.round(Number(form.maxDatabaseInstances)) : null;
    const estCostCents = Math.max(0, Math.round((Number(form.estimatedCostUsd) || 0) * 100));
    const features = form.featuresText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const payload = {
      code: cleanCode,
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      monthlyPriceCents,
      dailyPriceCents,
      weeklyPriceCents,
      annualDiscountPercent: form.pricingMode === 'MONTHLY' ? Math.min(60, Math.max(0, Number(form.annualDiscountPercent) || 0)) : 0,
      isCustomPricing,
      isActive: form.isActive,
      isPublic: form.isPublic,
      sortOrder: Math.round(Number(form.sortOrder) || 0),
      entitlements: {
        maxDatabaseInstances: maxInstNum,
        includedStorageGb: storageGbNum,
        includedTransferGb: transferGbNum,
        features: features.length > 0 ? features : [`Database Orbit ${form.name.trim()} plan`],
        backups: form.backups,
        monitoring: form.monitoring,
        support: form.support,
        teamCollaboration: form.teamCollaboration,
        highAvailabilityOptions: form.highAvailabilityOptions,
      },
      overageRates: { storagePerGbCents: 20, transferPerGbCents: 4, extraInstanceCents: 1200 },
      providerMappings: [
        { providerCode: 'orbit-cloud', engine: 'POSTGRESQL', providerTier: form.vpsTier, estimatedMonthlyCostCents: estCostCents, storageGb: Math.max(1, Math.round(storageGbNum ?? 20)) },
        { providerCode: 'orbit-cloud', engine: 'MYSQL', providerTier: form.vpsTier, estimatedMonthlyCostCents: estCostCents, storageGb: Math.max(1, Math.round(storageGbNum ?? 20)) },
        { providerCode: 'orbit-cloud', engine: 'MONGODB', providerTier: form.vpsTier, estimatedMonthlyCostCents: estCostCents, storageGb: Math.max(1, Math.round(storageGbNum ?? 20)) },
      ],
    };

    setSavingForm(true);
    try {
      if (form.mode === 'create') {
        await apiRequest('/admin/plans', { method: 'POST', body: payload });
        notify({
          tone: 'success',
          title: `Plan "${payload.name}" created`,
          description: payload.isPublic
            ? 'Live immediately on the public Pricing page and client Billing console.'
            : 'Created as a private plan (available for short-term billing or Admin assignment).',
        });
      } else {
        await apiRequest(`/admin/plans/${encodeURIComponent(cleanCode)}`, { method: 'PATCH', body: payload });
        notify({
          tone: 'success',
          title: `Plan "${payload.name}" updated`,
          description: 'Pricing, specs, and features are live immediately.',
        });
      }
      setModalOpen(false);
      void load();
    } catch (err) {
      notify({ tone: 'error', title: form.mode === 'create' ? 'Could not create plan' : 'Could not update plan', description: (err as Error).message });
    } finally {
      setSavingForm(false);
    }
  };

  const confirmDeletePlan = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/admin/plans/${encodeURIComponent(deleteTarget.code)}`, { method: 'DELETE' });
      notify({
        tone: 'success',
        title: `Plan "${deleteTarget.name}" deleted`,
        description: 'Removed from Pricing, Billing, and startup seeding permanently.',
      });
      setDeleteTarget(null);
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Could not delete plan', description: (err as Error).message });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Pricing &amp; Plan Management (USD)</h1>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
              Create, edit, publish, disable, or delete subscription plans. All live changes sync immediately to the public Pricing page and client checkout.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void load()}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            <Button size="sm" onClick={openCreateModal}>
              <Plus className="h-4 w-4" /> Create New Plan
            </Button>
          </div>
        </div>

        {/* Dedicated Node Capacity & Margin Reference */}
        <Card className="border-[#3978F6]/30 bg-[#3978F6]/[0.04] dark:bg-[#3978F6]/[0.07]">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 py-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3978F6]/15 text-[#3978F6] dark:text-[#55A6FF]">
                <Server className="h-4 w-4" />
              </div>
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  Database Orbit Cloud USA Node Envelope
                </div>
                <div className="text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                  16 CPU Cores · 32 GB RAM (~29 GB allocatable) · 400 GB SSD (~360 GB allocatable) · 500 Mbps Unmetered · Bi-Weekly Host Snapshots
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="blue">{plans.filter((p) => p.isActive && p.isPublic).length} Public Plans</Badge>
              <Badge tone="green">{plans.reduce((s, p) => s + Number(p.activeSubscriptionCount ?? 0), 0)} Active Subscribers</Badge>
            </div>
          </CardContent>
        </Card>

        {loading && plans.length === 0 ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#101D30]" />
            ))}
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => {
              const orbitMapping = Array.isArray(plan.providerMappings)
                ? plan.providerMappings.find((m: any) => m.providerCode === 'orbit-cloud') ?? plan.providerMappings[0]
                : null;
              const estCost = Number(orbitMapping?.estimatedMonthlyCostCents ?? 0);
              const monthlyRev = Number(plan.monthlyPriceCents ?? 0);
              const marginPct =
                !plan.isCustomPricing && monthlyRev > 0 && estCost >= 0
                  ? Math.max(0, Math.round(((monthlyRev - estCost) / monthlyRev) * 100))
                  : null;
              const isProtectedTemplate = plan.code === 'custom-assigned';
              const activeSubs = Number(plan.activeSubscriptionCount ?? 0);
              const ent = plan.entitlements ?? {};

              return (
                <Card key={plan.code} className={!plan.isActive ? 'opacity-75' : ''}>
                  <CardHeader className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <CardTitle className="truncate">{plan.name}</CardTitle>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-[#16263E] dark:text-[#A8B3C5]">
                            {plan.code}
                          </span>
                          <Badge tone={plan.isPublic ? 'blue' : 'neutral'}>
                            {plan.isPublic ? (
                              <span className="inline-flex items-center gap-1"><Globe className="h-2.5 w-2.5" /> Public</span>
                            ) : (
                              <span className="inline-flex items-center gap-1"><Lock className="h-2.5 w-2.5" /> Private</span>
                            )}
                          </Badge>
                          {marginPct !== null && (
                            <Badge tone="green">
                              <span className="inline-flex items-center gap-0.5"><TrendingUp className="h-2.5 w-2.5" /> ~{marginPct}% margin</span>
                            </Badge>
                          )}
                        </div>
                      </div>
                      <StatusBadge status={plan.isActive ? 'ACTIVE' : 'DISABLED'} />
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3 text-xs">
                    {plan.description && (
                      <p className="line-clamp-2 text-[11px] text-slate-600 dark:text-[#A8B3C5]">{plan.description}</p>
                    )}

                    {/* Live Price & Specs Strip */}
                    <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-2.5 space-y-1.5 dark:border-[#24344B] dark:bg-[#08111F]">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Current Rate</span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {plan.dailyPriceCents != null
                            ? `${formatUsd(plan.dailyPriceCents, { showCents: true })}/day`
                            : plan.weeklyPriceCents != null
                              ? `${formatUsd(plan.weeklyPriceCents, { showCents: true })}/week`
                              : plan.monthlyPriceCents !== null
                                ? `${formatUsd(plan.monthlyPriceCents, { showCents: false })}/mo`
                                : 'Custom USD'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                        <span className="inline-flex items-center gap-1">
                          <Cpu className="h-3 w-3 text-[#3978F6]" />
                          {ent.maxDatabaseInstances != null ? `${ent.maxDatabaseInstances} DB${ent.maxDatabaseInstances === 1 ? '' : 's'}` : 'Custom DBs'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <HardDrive className="h-3 w-3 text-[#3978F6]" />
                          {ent.includedStorageGb != null ? `${formatGb(ent.includedStorageGb)} SSD` : 'Custom SSD'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3 w-3 text-[#3978F6]" />
                          {activeSubs} active
                        </span>
                      </div>
                    </div>

                    {/* Quick Price Controls */}
                    {!plan.isCustomPricing && (
                      <div className="grid grid-cols-2 gap-2">
                        {plan.dailyPriceCents != null ? (
                          <div className="col-span-2">
                            <label className="mb-1 block text-[11px] text-slate-500">Daily Price (USD)</label>
                            <Input
                              type="number"
                              step="0.5"
                              min="0.5"
                              value={edits[plan.code]?.dailyUsd ?? ''}
                              onChange={(e) => setEdits((p) => ({ ...p, [plan.code]: { ...p[plan.code], dailyUsd: e.target.value } }))}
                            />
                          </div>
                        ) : plan.weeklyPriceCents != null ? (
                          <div className="col-span-2">
                            <label className="mb-1 block text-[11px] text-slate-500">Weekly Price (USD)</label>
                            <Input
                              type="number"
                              step="0.5"
                              min="0.5"
                              value={edits[plan.code]?.weeklyUsd ?? ''}
                              onChange={(e) => setEdits((p) => ({ ...p, [plan.code]: { ...p[plan.code], weeklyUsd: e.target.value } }))}
                            />
                          </div>
                        ) : (
                          <>
                            <div>
                              <label className="mb-1 block text-[11px] text-slate-500">Monthly (USD)</label>
                              <Input
                                type="number"
                                step="1"
                                min="0"
                                value={edits[plan.code]?.monthlyUsd ?? ''}
                                onChange={(e) => setEdits((p) => ({ ...p, [plan.code]: { ...p[plan.code], monthlyUsd: e.target.value } }))}
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] text-slate-500">Annual Off (%)</label>
                              <Input
                                type="number"
                                min="0"
                                max="60"
                                value={edits[plan.code]?.discount ?? '0'}
                                onChange={(e) => setEdits((p) => ({ ...p, [plan.code]: { ...p[plan.code], discount: e.target.value } }))}
                              />
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {/* Action Row */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {!plan.isCustomPricing && (
                        <Button size="sm" onClick={() => void saveQuickPricing(plan)}>
                          Save Price
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => openEditModal(plan)}>
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => void toggleField(plan, 'isActive')}>
                        {plan.isActive ? 'Disable' : 'Enable'}
                      </Button>
                      {!isProtectedTemplate && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setDeleteTarget(plan)}
                          title={activeSubs > 0 ? `${activeSubs} active subscription(s) use this plan` : `Delete ${plan.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Full Plan Modal */}
      <Modal
        open={modalOpen}
        onClose={() => !savingForm && setModalOpen(false)}
        title={form.mode === 'create' ? 'Create New Subscription Plan (USD)' : `Edit Plan — ${form.name}`}
        description="Configure retail USD pricing, VPS CPU/RAM slice, SSD storage, transfer, and visibility."
        maxWidthClassName="max-w-2xl"
      >
        <form onSubmit={submitPlanForm} className="space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Plan Name *</label>
              <Input
                required
                placeholder="e.g. Starter Plus"
                value={form.name}
                onChange={(e) => {
                  const nextName = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    name: nextName,
                    code: prev.mode === 'create' && !prev.codeManuallyEdited ? slugifyPlanCode(nextName) : prev.code,
                  }));
                }}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                Plan Code * <span className="font-normal text-slate-400">(lowercase slug)</span>
              </label>
              <Input
                required
                disabled={form.mode === 'edit'}
                placeholder="e.g. starter-plus"
                value={form.code}
                onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value.toLowerCase(), codeManuallyEdited: true }))}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Short Description</label>
            <Input
              placeholder="Who this plan is built for..."
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Billing Model</label>
              <Select
                value={form.pricingMode}
                onChange={(e) => setForm((prev) => ({ ...prev, pricingMode: e.target.value as PricingMode }))}
              >
                <option value="MONTHLY">Monthly / Annual (USD)</option>
                <option value="DAILY">Daily Short-Term (USD)</option>
                <option value="WEEKLY">Weekly Short-Term (USD)</option>
                <option value="CUSTOM">Custom / Contact Sales</option>
              </Select>
            </div>

            {form.pricingMode === 'MONTHLY' && (
              <>
                <div>
                  <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Monthly Price (USD) *</label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.monthlyUsd}
                    onChange={(e) => setForm((prev) => ({ ...prev, monthlyUsd: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Annual Discount (%)</label>
                  <Input
                    type="number"
                    min="0"
                    max="60"
                    value={form.annualDiscountPercent}
                    onChange={(e) => setForm((prev) => ({ ...prev, annualDiscountPercent: e.target.value }))}
                  />
                </div>
              </>
            )}

            {form.pricingMode === 'DAILY' && (
              <div className="sm:col-span-2">
                <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Daily Price (USD) *</label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.5"
                  required
                  placeholder="1.00"
                  value={form.dailyUsd}
                  onChange={(e) => setForm((prev) => ({ ...prev, dailyUsd: e.target.value }))}
                />
              </div>
            )}

            {form.pricingMode === 'WEEKLY' && (
              <div className="sm:col-span-2">
                <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">Weekly Price (USD) *</label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.5"
                  required
                  placeholder="2.00"
                  value={form.weeklyUsd}
                  onChange={(e) => setForm((prev) => ({ ...prev, weeklyUsd: e.target.value }))}
                />
              </div>
            )}

            {form.pricingMode === 'CUSTOM' && (
              <div className="sm:col-span-2 flex items-end pb-2 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                Displays &ldquo;Custom&rdquo; with a Contact Sales CTA (admin assigns exact USD price per client).
              </div>
            )}
          </div>

          {/* Hardware Slice Allocation on Your 16-Core / 32 GB / 400 GB VPS */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3 dark:border-[#24344B] dark:bg-[#08111F]">
            <div className="font-semibold text-slate-900 dark:text-white">
              VPS Compute &amp; Storage Allocation (Per Customer)
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">Per-Database Resource Slice</label>
                <Select
                  value={form.vpsTier}
                  onChange={(e) => {
                    const nextTier = e.target.value as VpsTierCode;
                    setForm((prev) => ({
                      ...prev,
                      vpsTier: nextTier,
                      estimatedCostUsd: String(VPS_TIERS[nextTier].defaultCostCents / 100),
                    }));
                  }}
                >
                  {(Object.entries(VPS_TIERS) as Array<[VpsTierCode, (typeof VPS_TIERS)[VpsTierCode]]>).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">Est. Wholesale Cost (USD/mo)</label>
                <Input
                  type="number"
                  step="0.5"
                  min="0"
                  value={form.estimatedCostUsd}
                  onChange={(e) => setForm((prev) => ({ ...prev, estimatedCostUsd: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">Max Databases</label>
                <Input
                  type="number"
                  min="1"
                  placeholder="Blank = Custom"
                  value={form.maxDatabaseInstances}
                  onChange={(e) => setForm((prev) => ({ ...prev, maxDatabaseInstances: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">Included SSD (GB)</label>
                <Input
                  type="number"
                  min="1"
                  placeholder="Blank = Custom"
                  value={form.includedStorageGb}
                  onChange={(e) => setForm((prev) => ({ ...prev, includedStorageGb: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">Transfer (GB)</label>
                <Input
                  type="number"
                  min="1"
                  placeholder="Blank = Custom"
                  value={form.includedTransferGb}
                  onChange={(e) => setForm((prev) => ({ ...prev, includedTransferGb: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">Sort Order</label>
                <Input
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) => setForm((prev) => ({ ...prev, sortOrder: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="font-medium text-slate-700 dark:text-slate-300">
                Plan Features <span className="font-normal text-slate-400">(one bullet per line)</span>
              </label>
              <button
                type="button"
                onClick={regenerateFeaturesFromSpecs}
                className="text-[11px] font-medium text-[#3978F6] hover:underline"
              >
                Auto-fill from specs
              </button>
            </div>
            <Textarea
              rows={4}
              value={form.featuresText}
              onChange={(e) => setForm((prev) => ({ ...prev, featuresText: e.target.value }))}
              placeholder="1 managed database&#10;15 GB SSD storage&#10;Automated backups"
            />
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                className="rounded border-slate-300 accent-[#3978F6]"
              />
              <span className="text-slate-700 dark:text-slate-300">Active (can be subscribed)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isPublic}
                onChange={(e) => setForm((prev) => ({ ...prev, isPublic: e.target.checked }))}
                className="rounded border-slate-300 accent-[#3978F6]"
              />
              <span className="text-slate-700 dark:text-slate-300">Show on Public Pricing Page</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.teamCollaboration}
                onChange={(e) => setForm((prev) => ({ ...prev, teamCollaboration: e.target.checked }))}
                className="rounded border-slate-300 accent-[#3978F6]"
              />
              <span className="text-slate-700 dark:text-slate-300">Team Collaboration</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-[#24344B]">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)} disabled={savingForm}>
              Cancel
            </Button>
            <Button type="submit" loading={savingForm}>
              {form.mode === 'create' ? 'Create Plan' : 'Save Plan Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Plan Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title={`Delete Plan — ${deleteTarget?.name ?? ''}`}
        description="This permanently removes the plan from public pricing, client checkout, and future server restarts."
        maxWidthClassName="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4 text-xs">
            {Number(deleteTarget.activeSubscriptionCount ?? 0) > 0 ? (
              <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                <strong>{deleteTarget.activeSubscriptionCount}</strong> active or pending subscription(s) currently use{' '}
                <strong>{deleteTarget.name}</strong>. Disable this plan to hide it from new customers, or reassign those organizations in{' '}
                <strong>Admin → Subscriptions</strong> before deleting.
              </div>
            ) : (
              <p className="text-slate-600 dark:text-[#A8B3C5]">
                Are you sure you want to permanently delete <strong>{deleteTarget.name}</strong> (
                <code className="font-mono">{deleteTarget.code}</code>)? Any historical canceled billing records are preserved safely for auditing.
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={deleting}
                disabled={Number(deleteTarget.activeSubscriptionCount ?? 0) > 0}
                onClick={confirmDeletePlan}
              >
                <Trash2 className="h-3.5 w-3.5" /> Confirm Delete
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </AdminShell>
  );
}
