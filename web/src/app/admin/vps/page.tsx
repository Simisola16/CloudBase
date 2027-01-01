'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Edit3,
  ExternalLink,
  EyeOff,
  Globe,
  HardDrive,
  Lock,
  PauseCircle,
  Play,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Square,
  Trash2,
  TrendingUp,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDestructiveModal,
  DataTable,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Select,
  Skeleton,
  StatusBadge,
  Tabs,
  Textarea,
  useToast,
  type Column,
} from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { ApiClientError, apiRequest } from '../../../lib/api-client';
import {
  VPS_STATUS_LABEL,
  VPS_STATUS_TONE,
  formatBandwidth,
  formatRam,
  formatStorage,
  planSpecLine,
  type VpsAdminInstanceDto,
  type VpsAdminOverviewDto,
  type VpsAdminPlanDto,
  type VpsStatus,
} from '../../../lib/vps-types';
import {
  CONTABO_FAMILY_LABELS,
  CONTABO_FAMILY_ORDER,
  CONTABO_PACKAGE_PRESETS,
  centsToUsdInput,
  findContaboPreset,
  recommendContaboPresetForSpecs,
} from '../../../lib/admin-contabo-catalog';

type AdminTab = 'servers' | 'plans' | 'infrastructure';
type AdminVpsAction =
  | 'start'
  | 'stop'
  | 'reboot'
  | 'suspend'
  | 'resume'
  | 'terminate'
  | 'retry-provision';

interface VpsPlanInput {
  code: string;
  name: string;
  description?: string;
  contaboProductId: string;
  vcpu: number;
  ramMb: number;
  diskGb: number;
  bandwidthGb: number;
  allocatedVcpu?: number | null;
  allocatedRamMb?: number | null;
  allocatedDiskGb?: number | null;
  allocatedBandwidthGb?: number | null;
  allocationNote?: string | null;
  monthlyPriceCents: number;
  windowsMonthlyPriceCents?: number | null;
  estimatedCostCents: number;
  estimatedWindowsCostCents?: number | null;
  highlights?: string[];
  isActive?: boolean;
  isPublic?: boolean;
  sortOrder?: number;
}

interface VpsPlanFormState {
  mode: 'create' | 'edit';
  code: string;
  codeManuallyEdited: boolean;
  name: string;
  description: string;
  useCustomProductId: boolean;
  contaboProductId: string;
  vcpu: string;
  ramGb: string;
  diskGb: string;
  bandwidthGb: string;
  allocatedVcpu: string;
  allocatedRamGb: string;
  allocatedDiskGb: string;
  allocatedBandwidthGb: string;
  allocationNote: string;
  monthlyPriceUsd: string;
  estimatedCostUsd: string;
  offerWindows: boolean;
  windowsMonthlyPriceUsd: string;
  estimatedWindowsCostUsd: string;
  highlightsText: string;
  isActive: boolean;
  isPublic: boolean;
  sortOrder: string;
}

const STATUS_FILTER_OPTIONS: Array<{ value: 'ALL' | VpsStatus; label: string }> = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'ACTIVE', label: 'Running' },
  { value: 'PROVISIONING', label: 'Deploying' },
  { value: 'PENDING_PAYMENT', label: 'Awaiting Payment' },
  { value: 'STOPPED', label: 'Stopped' },
  { value: 'REINSTALLING', label: 'Reinstalling' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'CANCELED', label: 'Terminated' },
];

const AUTO_REFRESH_MS = 15_000;

function slugifyPlanCode(name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);
  if (!clean) return '';
  return /^[a-z]/.test(clean) ? clean : `vps-${clean}`.slice(0, 30);
}

function calcMarginPct(retailCents: number | null, costCents: number | null): number | null {
  if (retailCents == null || retailCents <= 0 || costCents == null || costCents < 0) return null;
  return Math.round(((retailCents - costCents) / retailCents) * 100);
}

function marginTone(pct: number | null): 'green' | 'amber' | 'red' | 'neutral' {
  if (pct === null) return 'neutral';
  if (pct >= 30) return 'green';
  if (pct > 0) return 'amber';
  return 'red';
}

function formatDateShort(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function defaultCreatePlanForm(nextSortOrder: number): VpsPlanFormState {
  return {
    mode: 'create',
    code: '',
    codeManuallyEdited: false,
    name: '',
    description: 'High-performance SSD cloud VPS with dedicated IPv4 and full root/Administrator access.',
    useCustomProductId: false,
    contaboProductId: 'V153',
    vcpu: '4',
    ramGb: '8',
    diskGb: '80',
    bandwidthGb: '200',
    allocatedVcpu: '4',
    allocatedRamGb: '8',
    allocatedDiskGb: '100',
    allocatedBandwidthGb: '200',
    allocationNote: '',
    monthlyPriceUsd: '22',
    estimatedCostUsd: '8.93',
    offerWindows: true,
    windowsMonthlyPriceUsd: '45',
    estimatedWindowsCostUsd: '18.53',
    highlightsText: [
      '4 CPU Cores · 8 GB RAM · 80 GB SSD',
      '200 Mbps Unmetered Network · Dedicated IPv4',
      'Full SSH root / Windows RDP Administrator access',
      'Self-service power controls & instant USD PDF invoices',
    ].join('\n'),
    isActive: true,
    isPublic: true,
    sortOrder: String(nextSortOrder),
  };
}

function formFromAdminPlan(plan: VpsAdminPlanDto): VpsPlanFormState {
  const ramGbNum = Math.round((plan.ramMb / 1024) * 100) / 100;
  const offerWindows = plan.windowsMonthlyPriceCents != null;
  const effectiveUpstreamId = (plan.contaboProductId || 'V153').trim().toUpperCase();
  const preset = findContaboPreset(effectiveUpstreamId);
  const allocRamMb = plan.allocatedRamMb ?? preset?.ramMb ?? null;
  const allocRamGbNum = allocRamMb != null ? Math.round((allocRamMb / 1024) * 100) / 100 : null;
  return {
    mode: 'edit',
    code: plan.code,
    codeManuallyEdited: true,
    name: plan.name,
    description: plan.description ?? '',
    useCustomProductId: !preset,
    contaboProductId: effectiveUpstreamId,
    vcpu: String(plan.vcpu),
    ramGb: String(ramGbNum),
    diskGb: String(plan.diskGb),
    bandwidthGb: String(plan.bandwidthGb),
    allocatedVcpu:
      plan.allocatedVcpu != null
        ? String(plan.allocatedVcpu)
        : preset
          ? String(preset.vcpu)
          : '',
    allocatedRamGb: allocRamGbNum != null ? String(allocRamGbNum) : '',
    allocatedDiskGb:
      plan.allocatedDiskGb != null
        ? String(plan.allocatedDiskGb)
        : preset
          ? String(preset.diskGb)
          : '',
    allocatedBandwidthGb:
      plan.allocatedBandwidthGb != null
        ? String(plan.allocatedBandwidthGb)
        : preset
          ? String(preset.bandwidthGb)
          : '',
    allocationNote: plan.allocationNote ?? '',
    monthlyPriceUsd: String(plan.monthlyPriceCents / 100),
    estimatedCostUsd: String(plan.estimatedCostCents / 100),
    offerWindows,
    windowsMonthlyPriceUsd:
      plan.windowsMonthlyPriceCents != null ? String(plan.windowsMonthlyPriceCents / 100) : '',
    estimatedWindowsCostUsd:
      plan.estimatedWindowsCostCents != null ? String(plan.estimatedWindowsCostCents / 100) : '',
    highlightsText: Array.isArray(plan.highlights) ? plan.highlights.join('\n') : '',
    isActive: plan.isActive,
    isPublic: plan.isPublic,
    sortOrder: String(plan.sortOrder),
  };
}

function VpsStatusPill({ status }: { status: VpsStatus }) {
  const tone = VPS_STATUS_TONE[status];
  const dotColor =
    tone === 'green'
      ? 'bg-emerald-500'
      : tone === 'blue'
        ? 'bg-[#3978F6] animate-pulse'
        : tone === 'amber'
          ? 'bg-amber-500'
          : tone === 'red'
            ? 'bg-red-500'
            : 'bg-slate-400';
  return (
    <Badge tone={tone}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
      {VPS_STATUS_LABEL[status]}
    </Badge>
  );
}

export default function AdminVpsPage() {
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();

  const [activeTab, setActiveTab] = useState<AdminTab>('servers');
  const [statusFilter, setStatusFilter] = useState<'ALL' | VpsStatus>('ALL');

  const [overview, setOverview] = useState<VpsAdminOverviewDto | null>(null);
  const [instances, setInstances] = useState<VpsAdminInstanceDto[]>([]);
  const [plans, setPlans] = useState<VpsAdminPlanDto[]>([]);

  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date | null>(null);

  const [actionBusy, setActionBusy] = useState<{ id: string; action: AdminVpsAction } | null>(null);
  const [terminateTarget, setTerminateTarget] = useState<VpsAdminInstanceDto | null>(null);
  const [terminating, setTerminating] = useState(false);

  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [planForm, setPlanForm] = useState<VpsPlanFormState>(() => defaultCreatePlanForm(1));
  const [savingPlan, setSavingPlan] = useState(false);
  const [togglingPlanCode, setTogglingPlanCode] = useState<string | null>(null);
  const [deletePlanTarget, setDeletePlanTarget] = useState<VpsAdminPlanDto | null>(null);
  const [deletingPlan, setDeletingPlan] = useState(false);

  const [testingConnection, setTestingConnection] = useState(false);

  const loadData = useCallback(
    async (opts?: { silent?: boolean; status?: 'ALL' | VpsStatus }) => {
      if (!isAdmin) return;
      const effectiveStatus = opts?.status ?? statusFilter;
      if (!opts?.silent) {
        setRefreshing(true);
      }
      try {
        const instancesUrl =
          effectiveStatus === 'ALL'
            ? '/admin/vps'
            : `/admin/vps?status=${encodeURIComponent(effectiveStatus)}`;
        const [overviewData, instanceList, planList] = await Promise.all([
          apiRequest<VpsAdminOverviewDto>('/admin/vps/overview'),
          apiRequest<VpsAdminInstanceDto[]>(instancesUrl),
          apiRequest<VpsAdminPlanDto[]>('/admin/vps-plans'),
        ]);
        setOverview(overviewData);
        setInstances(Array.isArray(instanceList) ? instanceList : []);
        setPlans(Array.isArray(planList) ? planList : []);
        setLoadError(null);
        setLastRefreshedAt(new Date());
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load VPS operations data.';
        setLoadError(message);
        if (!opts?.silent) {
          notify({ tone: 'error', title: 'Failed to load VPS data', description: message });
        }
      } finally {
        setInitialLoading(false);
        setRefreshing(false);
      }
    },
    [isAdmin, statusFilter, notify],
  );

  useEffect(() => {
    if (!isAdmin) return;
    void loadData({ silent: false });
  }, [isAdmin, loadData]);

  useEffect(() => {
    if (!isAdmin) return;
    const timer = window.setInterval(() => {
      void loadData({ silent: true });
    }, AUTO_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [isAdmin, loadData]);

  const runServerAction = async (instance: VpsAdminInstanceDto, action: Exclude<AdminVpsAction, 'terminate'>) => {
    setActionBusy({ id: instance.id, action });
    try {
      const updated = await apiRequest<VpsAdminInstanceDto>(
        `/admin/vps/${encodeURIComponent(instance.id)}/actions`,
        { method: 'POST', body: { action } },
      );
      setInstances((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      notify({
        tone: 'success',
        title: `Action "${action}" queued`,
        description: `${instance.label} (${instance.organization.name}) updated to ${VPS_STATUS_LABEL[updated.status]}.`,
      });
      void loadData({ silent: true });
    } catch (err) {
      notify({
        tone: 'error',
        title: `Could not ${action} server`,
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    } finally {
      setActionBusy(null);
    }
  };

  const confirmTerminate = async () => {
    if (!terminateTarget) return;
    setTerminating(true);
    try {
      await apiRequest<VpsAdminInstanceDto>(
        `/admin/vps/${encodeURIComponent(terminateTarget.id)}/actions`,
        { method: 'POST', body: { action: 'terminate' } },
      );
      notify({
        tone: 'success',
        title: `Server "${terminateTarget.label}" terminated`,
        description: 'The VPS node has been destroyed and billing has been stopped.',
      });
      setTerminateTarget(null);
      void loadData({ silent: true });
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Termination failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    } finally {
      setTerminating(false);
    }
  };

  const openCreatePlanModal = () => {
    const maxSort = plans.reduce((acc, p) => Math.max(acc, Number(p.sortOrder ?? 0)), 0);
    setPlanForm(defaultCreatePlanForm(maxSort + 1));
    setPlanModalOpen(true);
  };

  const openEditPlanModal = (plan: VpsAdminPlanDto) => {
    setPlanForm(formFromAdminPlan(plan));
    setPlanModalOpen(true);
  };

  const togglePlanActive = async (plan: VpsAdminPlanDto) => {
    setTogglingPlanCode(plan.code);
    try {
      const updated = await apiRequest<VpsAdminPlanDto>(
        `/admin/vps-plans/${encodeURIComponent(plan.code)}`,
        { method: 'PATCH', body: { isActive: !plan.isActive } },
      );
      setPlans((prev) => prev.map((p) => (p.code === updated.code ? updated : p)));
      notify({
        tone: 'success',
        title: `${plan.name} ${updated.isActive ? 'enabled' : 'disabled'}`,
        description: updated.isActive
          ? 'Plan is active and available for new VPS orders.'
          : 'Plan is disabled for new orders. Existing servers remain unaffected.',
      });
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Plan update failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    } finally {
      setTogglingPlanCode(null);
    }
  };

  const submitPlanForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = planForm.code.trim().toLowerCase();
    if (!/^[a-z][a-z0-9-]{1,30}$/.test(cleanCode)) {
      notify({
        tone: 'error',
        title: 'Invalid plan code',
        description: 'Use 2–31 lowercase letters, numbers, or hyphens starting with a letter (e.g. vps-standard-4).',
      });
      return;
    }
    if (planForm.name.trim().length < 2) {
      notify({ tone: 'error', title: 'Plan name required', description: 'Enter at least 2 characters.' });
      return;
    }
    if (!planForm.contaboProductId.trim()) {
      notify({
        tone: 'error',
        title: 'Contabo Product ID required',
        description: 'Select a Contabo package preset or enter a Contabo Product ID (e.g. V153–V158).',
      });
      return;
    }

    const vcpu = Math.round(Number(planForm.vcpu));
    const ramGb = Number(planForm.ramGb);
    const diskGb = Math.round(Number(planForm.diskGb));
    const bandwidthGb = Math.round(Number(planForm.bandwidthGb));
    const monthlyUsd = Number(planForm.monthlyPriceUsd);
    const estCostUsd = Number(planForm.estimatedCostUsd);

    if (!Number.isFinite(vcpu) || vcpu < 1) {
      notify({ tone: 'error', title: 'Invalid vCPU count', description: 'vCPU must be at least 1.' });
      return;
    }
    if (!Number.isFinite(ramGb) || ramGb <= 0) {
      notify({ tone: 'error', title: 'Invalid RAM', description: 'Enter RAM in GB (greater than 0).' });
      return;
    }
    if (!Number.isFinite(diskGb) || diskGb < 1) {
      notify({ tone: 'error', title: 'Invalid disk size', description: 'Disk must be at least 1 GB.' });
      return;
    }
    if (!Number.isFinite(bandwidthGb) || bandwidthGb < 1) {
      notify({ tone: 'error', title: 'Invalid bandwidth', description: 'Bandwidth must be at least 1 GB.' });
      return;
    }
    if (!Number.isFinite(monthlyUsd) || monthlyUsd < 0) {
      notify({ tone: 'error', title: 'Invalid Linux price', description: 'Enter a valid USD monthly price.' });
      return;
    }
    if (!Number.isFinite(estCostUsd) || estCostUsd < 0) {
      notify({ tone: 'error', title: 'Invalid wholesale cost', description: 'Enter a valid USD wholesale cost.' });
      return;
    }

    let windowsMonthlyPriceCents: number | null = null;
    let estimatedWindowsCostCents: number | null = null;
    if (planForm.offerWindows) {
      const winUsd = Number(planForm.windowsMonthlyPriceUsd);
      if (!planForm.windowsMonthlyPriceUsd.trim() || !Number.isFinite(winUsd) || winUsd <= 0) {
        notify({
          tone: 'error',
          title: 'Windows price required',
          description: 'Enter a Windows monthly USD price or turn off "Offer Windows on this plan".',
        });
        return;
      }
      windowsMonthlyPriceCents = Math.round(winUsd * 100);
      if (planForm.estimatedWindowsCostUsd.trim()) {
        const winCostUsd = Number(planForm.estimatedWindowsCostUsd);
        if (!Number.isFinite(winCostUsd) || winCostUsd < 0) {
          notify({
            tone: 'error',
            title: 'Invalid Windows wholesale cost',
            description: 'Enter a valid non-negative USD cost or leave blank.',
          });
          return;
        }
        estimatedWindowsCostCents = Math.round(winCostUsd * 100);
      }
    }

    const highlights = planForm.highlightsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const parseOptionalNum = (raw: string): number | null => {
      const trimmed = raw.trim();
      if (!trimmed) return null;
      const n = Number(trimmed);
      return Number.isFinite(n) && n > 0 ? n : null;
    };
    const allocVcpuVal = parseOptionalNum(planForm.allocatedVcpu);
    const allocRamGbVal = parseOptionalNum(planForm.allocatedRamGb);
    const allocDiskVal = parseOptionalNum(planForm.allocatedDiskGb);
    const allocBwVal = parseOptionalNum(planForm.allocatedBandwidthGb);

    const payload: VpsPlanInput = {
      code: cleanCode,
      name: planForm.name.trim(),
      description: planForm.description.trim() || undefined,
      contaboProductId: planForm.contaboProductId.trim().toUpperCase(),
      vcpu,
      ramMb: Math.round(ramGb * 1024),
      diskGb,
      bandwidthGb,
      allocatedVcpu: allocVcpuVal != null ? Math.round(allocVcpuVal) : null,
      allocatedRamMb: allocRamGbVal != null ? Math.round(allocRamGbVal * 1024) : null,
      allocatedDiskGb: allocDiskVal != null ? Math.round(allocDiskVal) : null,
      allocatedBandwidthGb: allocBwVal != null ? Math.round(allocBwVal) : null,
      allocationNote: planForm.allocationNote.trim() || null,
      monthlyPriceCents: Math.round(monthlyUsd * 100),
      windowsMonthlyPriceCents,
      estimatedCostCents: Math.round(estCostUsd * 100),
      estimatedWindowsCostCents,
      highlights,
      isActive: planForm.isActive,
      isPublic: planForm.isPublic,
      sortOrder: Math.round(Number(planForm.sortOrder) || 0),
    };

    setSavingPlan(true);
    try {
      if (planForm.mode === 'create') {
        await apiRequest<VpsAdminPlanDto>('/admin/vps-plans', { method: 'POST', body: payload });
        notify({
          tone: 'success',
          title: `VPS plan "${payload.name}" created`,
          description: payload.isPublic && payload.isActive
            ? 'Live immediately on the public VPS catalog and client deploy wizard.'
            : 'Saved to admin VPS catalog.',
        });
      } else {
        const { code: _code, ...patchBody } = payload;
        await apiRequest<VpsAdminPlanDto>(`/admin/vps-plans/${encodeURIComponent(cleanCode)}`, {
          method: 'PATCH',
          body: patchBody,
        });
        notify({
          tone: 'success',
          title: `VPS plan "${payload.name}" updated`,
          description: 'Pricing, hardware specs, and availability updated.',
        });
      }
      setPlanModalOpen(false);
      void loadData({ silent: true });
    } catch (err) {
      notify({
        tone: 'error',
        title: planForm.mode === 'create' ? 'Could not create plan' : 'Could not update plan',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    } finally {
      setSavingPlan(false);
    }
  };

  const confirmDeletePlan = async () => {
    if (!deletePlanTarget) return;
    setDeletingPlan(true);
    try {
      await apiRequest<{ deleted: true }>(
        `/admin/vps-plans/${encodeURIComponent(deletePlanTarget.code)}`,
        { method: 'DELETE' },
      );
      notify({
        tone: 'success',
        title: `Plan "${deletePlanTarget.name}" deleted`,
        description: 'Removed permanently from the VPS plan catalog.',
      });
      setDeletePlanTarget(null);
      void loadData({ silent: true });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        notify({
          tone: 'error',
          title: 'Cannot delete plan in use',
          description:
            err.message ||
            'One or more live VPS servers currently use this plan. Disable the plan instead to stop new orders.',
        });
      } else {
        notify({
          tone: 'error',
          title: 'Could not delete plan',
          description: err instanceof Error ? err.message : 'Unexpected error',
        });
      }
      void loadData({ silent: true });
    } finally {
      setDeletingPlan(false);
    }
  };

  const handleTestConnection = async () => {
    setTestingConnection(true);
    try {
      const contaboHealth = await apiRequest<VpsAdminOverviewDto['contabo']>(
        '/admin/vps/test-connection',
        { method: 'POST' },
      );
      setOverview((prev) => (prev ? { ...prev, contabo: contaboHealth } : prev));
      if (contaboHealth.status === 'HEALTHY') {
        notify({
          tone: 'success',
          title: 'Contabo connection healthy',
          description: contaboHealth.accountName
            ? `Connected as ${contaboHealth.accountName}.`
            : 'Contabo API credentials verified successfully.',
        });
      } else if (contaboHealth.status === 'UNCONFIGURED') {
        notify({
          tone: 'info',
          title: 'Contabo API not configured',
          description: 'Add your Contabo API credentials in /opt/database-orbit/.env and restart the API.',
        });
      } else {
        notify({
          tone: 'error',
          title: 'Connection check failed',
          description: contaboHealth.error || 'Contabo API returned an error.',
        });
      }
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Connection test failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
      });
    } finally {
      setTestingConnection(false);
    }
  };

  const mrrCents = overview?.monthlyRecurringCents ?? 0;
  const estMonthlyCostCents = overview?.estimatedMonthlyCostCents ?? 0;
  const overallMarginPct = calcMarginPct(mrrCents, estMonthlyCostCents);
  const netMarginCents = mrrCents - estMonthlyCostCents;

  const modalLinuxMarginPct = useMemo(() => {
    const retail = Math.round((Number(planForm.monthlyPriceUsd) || 0) * 100);
    const cost = Math.round((Number(planForm.estimatedCostUsd) || 0) * 100);
    return calcMarginPct(retail, cost);
  }, [planForm.monthlyPriceUsd, planForm.estimatedCostUsd]);

  const modalWindowsMarginPct = useMemo(() => {
    if (!planForm.offerWindows) return null;
    const retail = Math.round((Number(planForm.windowsMonthlyPriceUsd) || 0) * 100);
    const cost = planForm.estimatedWindowsCostUsd.trim()
      ? Math.round((Number(planForm.estimatedWindowsCostUsd) || 0) * 100)
      : null;
    return calcMarginPct(retail, cost);
  }, [planForm.offerWindows, planForm.windowsMonthlyPriceUsd, planForm.estimatedWindowsCostUsd]);

  const selectedContaboPreset = useMemo(
    () => findContaboPreset(planForm.contaboProductId),
    [planForm.contaboProductId],
  );

  const recommendedContaboPreset = useMemo(
    () =>
      recommendContaboPresetForSpecs({
        vcpu: Number(planForm.allocatedVcpu) || Number(planForm.vcpu),
        ramGb: Number(planForm.allocatedRamGb) || Number(planForm.ramGb),
        diskGb: Number(planForm.allocatedDiskGb) || Number(planForm.diskGb),
      }),
    [
      planForm.allocatedVcpu,
      planForm.allocatedRamGb,
      planForm.allocatedDiskGb,
      planForm.vcpu,
      planForm.ramGb,
      planForm.diskGb,
    ],
  );

  const activeCostPreset = selectedContaboPreset ?? recommendedContaboPreset;
  const isCustomCostMode = planForm.useCustomProductId || !selectedContaboPreset;
  const effectiveLinuxCostCents = isCustomCostMode
    ? Math.round((Number(planForm.estimatedCostUsd) || 0) * 100)
    : activeCostPreset.linuxEuMonthlyCents;
  const effectiveWindowsCostCents = isCustomCostMode
    ? Math.round((Number(planForm.estimatedWindowsCostUsd) || 0) * 100)
    : activeCostPreset.windowsEuMonthlyCents;
  const modalLinuxRetailCents = Math.round((Number(planForm.monthlyPriceUsd) || 0) * 100);
  const modalWindowsRetailCents = Math.round((Number(planForm.windowsMonthlyPriceUsd) || 0) * 100);
  const modalLinuxNetEuCents = modalLinuxRetailCents - effectiveLinuxCostCents;
  const modalWindowsNetEuCents = modalWindowsRetailCents - effectiveWindowsCostCents;

  const serverColumns: Column<VpsAdminInstanceDto>[] = [
    {
      key: 'customer',
      header: 'Customer',
      sortable: true,
      sortValue: (r) => r.organization.name.toLowerCase(),
      render: (r) => (
        <div className="min-w-[140px]">
          <div className="font-medium text-slate-900 dark:text-white">{r.organization.name}</div>
          <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">{r.owner?.email ?? '—'}</div>
        </div>
      ),
    },
    {
      key: 'server',
      header: 'Server & Node ID',
      sortable: true,
      sortValue: (r) => r.label.toLowerCase(),
      render: (r) => (
        <div className="min-w-[160px]">
          <div className="font-medium text-slate-900 dark:text-white">{r.label}</div>
          <div className="font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">{r.hostname}</div>
          <div
            className="mt-0.5 max-w-[180px] truncate font-mono text-[10px] text-slate-500 dark:text-[#7E90AC]"
            title={r.contaboInstanceId ?? 'Unassigned'}
          >
            Node ID: {r.contaboInstanceId ? r.contaboInstanceId : 'unassigned'}
          </div>
        </div>
      ),
    },
    {
      key: 'planOs',
      header: 'Plan & OS',
      sortable: true,
      sortValue: (r) => r.plan.name.toLowerCase(),
      render: (r) => (
        <div className="min-w-[160px] space-y-0.5">
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-slate-900 dark:text-white">{r.plan.name}</span>
            <Badge tone={r.os.family === 'WINDOWS' ? 'blue' : 'neutral'} className="text-[10px] px-1.5 py-0">
              {r.os.family === 'WINDOWS' ? 'Windows' : 'Linux'}
            </Badge>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">{planSpecLine(r.plan)}</div>
          <div className="text-[11px] text-slate-600 dark:text-slate-300">{r.os.name}</div>
        </div>
      ),
    },
    {
      key: 'regionIp',
      header: 'Region & IP',
      sortable: true,
      sortValue: (r) => r.region.name.toLowerCase(),
      render: (r) => (
        <div className="min-w-[130px]">
          <div className="text-xs font-medium text-slate-900 dark:text-white">
            {r.region.name}{' '}
            <span className="font-mono text-[10px] uppercase text-slate-500 dark:text-[#A8B3C5]">
              ({r.region.code})
            </span>
          </div>
          <div className="font-mono text-[11px] text-slate-600 dark:text-[#A8B3C5]">
            {r.mainIp ? `${r.mainIp}:${r.connectPort}` : 'IP pending'}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (r) => r.status,
      render: (r) => (
        <div className="min-w-[130px] space-y-1">
          <VpsStatusPill status={r.status} />
          {r.statusMessage && (
            <div
              className="max-w-[190px] truncate text-[10px] text-slate-500 dark:text-[#A8B3C5]"
              title={r.statusMessage}
            >
              {r.statusMessage}
            </div>
          )}
          {r.lastChargeError && (
            <div
              className="max-w-[190px] truncate text-[10px] text-red-600 dark:text-red-400"
              title={r.lastChargeError}
            >
              Billing: {r.lastChargeError}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'pricing',
      header: 'Price / Est. Cost',
      sortable: true,
      sortValue: (r) => r.priceCents,
      render: (r) => {
        const margin = calcMarginPct(r.priceCents, r.estimatedCostCents);
        return (
          <div className="min-w-[130px] font-mono text-xs">
            <div className="font-semibold text-slate-900 dark:text-white">
              {r.trial?.active ? (
                <span className="text-emerald-600 dark:text-emerald-400">
                  $0 trial → {formatUsd(r.priceCents, { showCents: true })}/{r.interval === 'ANNUAL' ? 'yr' : 'mo'}
                </span>
              ) : (
                `${formatUsd(r.priceCents, { showCents: true })}/${r.interval === 'ANNUAL' ? 'yr' : 'mo'}`
              )}
            </div>
            {r.backup?.enabled && (
              <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                + {formatUsd(r.backup.priceCents, { showCents: true })}/mo Backup
              </div>
            )}
            <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
              Cost: {formatUsd(r.estimatedCostCents, { showCents: true })}
              {margin !== null ? ` (${margin}%)` : ''}
            </div>
          </div>
        );
      },
    },
    {
      key: 'renewal',
      header: 'Next Renewal',
      sortable: true,
      sortValue: (r) => r.currentPeriodEnd ?? '',
      render: (r) => (
        <div className="min-w-[115px] text-xs">
          <div className="text-slate-900 dark:text-white">{formatDateShort(r.currentPeriodEnd)}</div>
          {r.trial?.active ? (
            <div className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">Trial ends · auto-bills</div>
          ) : r.cancelAtPeriodEnd ? (
            <div className="text-[10px] text-amber-600 dark:text-amber-400">Cancels at period end</div>
          ) : !r.autoRenew ? (
            <div className="text-[10px] text-slate-500 dark:text-[#A8B3C5]">Auto-renew off</div>
          ) : (
            <div className="text-[10px] text-emerald-600 dark:text-emerald-400">Auto-renew on</div>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => {
        const rowBusy = actionBusy?.id === r.id;
        const isBusy = (a: AdminVpsAction) => rowBusy && actionBusy?.action === a;
        const canStart = r.status === 'STOPPED';
        const canStop = r.status === 'ACTIVE';
        const canReboot = r.status === 'ACTIVE';
        const canSuspend = r.status === 'ACTIVE' || r.status === 'STOPPED';
        const canResume = r.status === 'SUSPENDED';
        const canRetry = r.status === 'FAILED' || r.status === 'PROVISIONING';
        const canTerminate = r.status !== 'CANCELED';

        return (
          <div className="flex flex-wrap items-center justify-end gap-1 min-w-[200px]" onClick={(e) => e.stopPropagation()}>
            {canStart && (
              <Button
                size="sm"
                variant="outline"
                loading={isBusy('start')}
                disabled={rowBusy}
                onClick={() => void runServerAction(r, 'start')}
                title="Start server"
              >
                <Play className="h-3 w-3" /> Start
              </Button>
            )}
            {canStop && (
              <Button
                size="sm"
                variant="outline"
                loading={isBusy('stop')}
                disabled={rowBusy}
                onClick={() => void runServerAction(r, 'stop')}
                title="Stop server"
              >
                <Square className="h-3 w-3" /> Stop
              </Button>
            )}
            {canReboot && (
              <Button
                size="sm"
                variant="outline"
                loading={isBusy('reboot')}
                disabled={rowBusy}
                onClick={() => void runServerAction(r, 'reboot')}
                title="Reboot server"
              >
                <RotateCcw className="h-3 w-3" /> Reboot
              </Button>
            )}
            {canSuspend && (
              <Button
                size="sm"
                variant="outline"
                loading={isBusy('suspend')}
                disabled={rowBusy}
                onClick={() => void runServerAction(r, 'suspend')}
                title="Suspend server"
              >
                <PauseCircle className="h-3 w-3" /> Suspend
              </Button>
            )}
            {canResume && (
              <Button
                size="sm"
                variant="outline"
                loading={isBusy('resume')}
                disabled={rowBusy}
                onClick={() => void runServerAction(r, 'resume')}
                title="Resume suspended server"
              >
                <Power className="h-3 w-3" /> Resume
              </Button>
            )}
            {canRetry && (
              <Button
                size="sm"
                variant="secondary"
                loading={isBusy('retry-provision')}
                disabled={rowBusy}
                onClick={() => void runServerAction(r, 'retry-provision')}
                title="Retry server provisioning"
              >
                <Wrench className="h-3 w-3" /> Retry Provision
              </Button>
            )}
            {canTerminate && (
              <Button
                size="sm"
                variant="danger"
                disabled={rowBusy}
                onClick={() => setTerminateTarget(r)}
                title="Permanently terminate server"
              >
                <Trash2 className="h-3 w-3" /> Terminate
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const contaboHealth = overview?.contabo;

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">VPS Servers</h1>
              {contaboHealth && (
                <Badge
                  tone={
                    contaboHealth.status === 'HEALTHY'
                      ? 'green'
                      : contaboHealth.status === 'UNCONFIGURED'
                        ? 'amber'
                        : 'red'
                  }
                >
                  {contaboHealth.status === 'HEALTHY'
                    ? 'Contabo Connected'
                    : contaboHealth.status === 'UNCONFIGURED'
                      ? 'Contabo Unconfigured'
                      : 'Contabo Error'}
                </Badge>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
              Monitor customer Linux &amp; Windows VPS nodes, manage retail hosting plans &amp; margins, and verify upstream infrastructure health.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {lastRefreshedAt && (
              <span className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                Auto-refresh 15s · Updated {lastRefreshedAt.toLocaleTimeString()}
              </span>
            )}
            <Button
              variant="outline"
              size="sm"
              loading={refreshing}
              onClick={() => void loadData({ silent: false })}
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            {activeTab === 'plans' && (
              <Button size="sm" onClick={openCreatePlanModal}>
                <Plus className="h-4 w-4" /> Create Plan
              </Button>
            )}
          </div>
        </div>

        {/* Error banner */}
        {loadError && (
          <ErrorState
            title="Could not sync latest VPS operations data"
            message={loadError}
            onRetry={() => void loadData({ silent: false })}
          />
        )}

        {/* Overview KPI Stat Cards */}
        {initialLoading && !overview ? (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                  Running / Active
                </div>
                <div className="mt-1 text-2xl font-semibold text-emerald-600 dark:text-emerald-400">
                  {overview?.counts.active ?? 0}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  {overview?.counts.stopped ?? 0} stopped
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                  Deploying
                </div>
                <div className="mt-1 text-2xl font-semibold text-[#3978F6] dark:text-[#55A6FF]">
                  {overview?.counts.provisioning ?? 0}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  In-flight provisioning
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                  Suspended
                </div>
                <div className="mt-1 text-2xl font-semibold text-amber-600 dark:text-amber-400">
                  {overview?.counts.suspended ?? 0}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  Past-due or admin hold
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                  Failed
                </div>
                <div className="mt-1 text-2xl font-semibold text-red-600 dark:text-red-400">
                  {overview?.counts.failed ?? 0}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  Needs retry or review
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                  Pending Payment
                </div>
                <div className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
                  {overview?.counts.pendingPayment ?? 0}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  Awaiting card checkout
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                  Monthly Recurring Revenue
                </div>
                <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 dark:text-white">
                  {formatUsd(mrrCents, { showCents: true })}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  Active monthly VPS billing
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                  Est. Monthly Cost
                </div>
                <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 dark:text-white">
                  {formatUsd(estMonthlyCostCents, { showCents: true })}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  Estimated wholesale run-rate
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                  Estimated Margin
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span
                    className={`text-2xl font-semibold ${
                      overallMarginPct === null
                        ? 'text-slate-900 dark:text-white'
                        : overallMarginPct >= 30
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : overallMarginPct > 0
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {overallMarginPct !== null ? `${overallMarginPct}%` : '—'}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  {mrrCents > 0 ? `${formatUsd(netMarginCents, { showCents: true })} est. net/mo` : 'No active MRR yet'}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Navigation Tabs */}
        <Tabs
          active={activeTab}
          onChange={(id) => setActiveTab(id as AdminTab)}
          tabs={[
            { id: 'servers', label: 'Servers', count: instances.length },
            { id: 'plans', label: 'Plans', count: plans.length },
            { id: 'infrastructure', label: 'Infrastructure' },
          ]}
        />

        {/* ───────────────────────── SERVERS TAB ───────────────────────── */}
        {activeTab === 'servers' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="vps-status-filter"
                  className="text-xs font-medium text-slate-600 dark:text-[#A8B3C5]"
                >
                  Status filter:
                </label>
                <div className="w-52">
                  <Select
                    id="vps-status-filter"
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value as 'ALL' | VpsStatus);
                    }}
                  >
                    {STATUS_FILTER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div className="text-xs text-slate-500 dark:text-[#A8B3C5]">
                Showing <strong className="text-slate-900 dark:text-white">{instances.length}</strong> server
                {instances.length === 1 ? '' : 's'}
              </div>
            </div>

            <DataTable
              columns={serverColumns}
              rows={instances}
              rowKey={(r) => r.id}
              loading={initialLoading && instances.length === 0}
              searchPlaceholder="Search org, owner email, label, plan, OS, region, IP, or Node ID…"
              searchFilter={(r, q) =>
                [
                  r.organization.name,
                  r.owner?.email ?? '',
                  r.owner?.name ?? '',
                  r.label,
                  r.hostname,
                  r.plan.name,
                  r.plan.code,
                  r.os.name,
                  r.os.code,
                  r.region.name,
                  r.region.code,
                  r.mainIp ?? '',
                  r.contaboInstanceId ?? '',
                  r.status,
                  VPS_STATUS_LABEL[r.status],
                ]
                  .join(' ')
                  .toLowerCase()
                  .includes(q)
              }
              emptyTitle="No VPS servers found"
              emptyDescription={
                statusFilter === 'ALL'
                  ? 'Customer VPS orders and provisioned servers will appear here automatically.'
                  : `No VPS servers currently match the "${VPS_STATUS_LABEL[statusFilter]}" status.`
              }
            />
          </div>
        )}

        {/* ───────────────────────── PLANS TAB ───────────────────────── */}
        {activeTab === 'plans' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
                Configure Linux and optional Windows Server monthly USD pricing, hardware specs, and wholesale cost estimates.
              </p>
              <Button size="sm" onClick={openCreatePlanModal}>
                <Plus className="h-4 w-4" /> Create Plan
              </Button>
            </div>

            {initialLoading && plans.length === 0 ? (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-72 w-full" />
                ))}
              </div>
            ) : plans.length === 0 ? (
              <EmptyState
                icon={<HardDrive className="h-5 w-5" />}
                title="No VPS plans configured"
                description="Create your first Linux or Windows VPS plan to populate the public VPS catalog and client deploy wizard."
                action={
                  <Button size="sm" onClick={openCreatePlanModal}>
                    <Plus className="h-4 w-4" /> Create Plan
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {plans.map((plan) => {
                  const linuxMargin = calcMarginPct(plan.monthlyPriceCents, plan.estimatedCostCents);
                  const windowsMargin = calcMarginPct(
                    plan.windowsMonthlyPriceCents,
                    plan.estimatedWindowsCostCents,
                  );
                  const hasLiveInstances = plan.liveInstanceCount > 0;
                  const resolvedPid = (plan.contaboProductId || '').toUpperCase();
                  const contaboPreset = findContaboPreset(resolvedPid);
                  const hasCustomAlloc =
                    plan.allocatedVcpu != null ||
                    plan.allocatedRamMb != null ||
                    plan.allocatedDiskGb != null ||
                    plan.allocatedBandwidthGb != null;
                  const allocVcpu = plan.allocatedVcpu ?? contaboPreset?.vcpu ?? null;
                  const allocRamMb = plan.allocatedRamMb ?? contaboPreset?.ramMb ?? null;
                  const allocDiskGb = plan.allocatedDiskGb ?? contaboPreset?.diskGb ?? null;
                  const allocBwGb = plan.allocatedBandwidthGb ?? contaboPreset?.bandwidthGb ?? null;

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
                              <span className="rounded bg-[#3978F6]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#3978F6] dark:text-[#55A6FF]">
                                {resolvedPid}
                                {contaboPreset ? ` · ${contaboPreset.label}` : ''}
                              </span>
                              <Badge tone={plan.isPublic ? 'blue' : 'neutral'}>
                                {plan.isPublic ? (
                                  <span className="inline-flex items-center gap-1">
                                    <Globe className="h-2.5 w-2.5" /> Public
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1">
                                    <Lock className="h-2.5 w-2.5" /> Private
                                  </span>
                                )}
                              </Badge>
                            </div>
                          </div>
                          <StatusBadge status={plan.isActive ? 'ACTIVE' : 'DISABLED'} />
                        </div>
                      </CardHeader>

                      <CardContent className="space-y-3 text-xs">
                        {plan.description && (
                          <p className="line-clamp-2 text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                            {plan.description}
                          </p>
                        )}

                        {/* Customer Storefront Specs */}
                        <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-[#24344B] dark:bg-[#08111F]">
                          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#7E90AC]">
                            Storefront Display (Client-Facing)
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-700 dark:text-slate-200">
                            <span className="inline-flex items-center gap-1 font-medium">
                              <Cpu className="h-3 w-3 text-[#3978F6]" />
                              {plan.vcpu} vCPU
                            </span>
                            <span>{formatRam(plan.ramMb)} RAM</span>
                            <span>{formatStorage(plan.diskGb)} SSD</span>
                            <span>{formatBandwidth(plan.bandwidthGb)}</span>
                          </div>
                        </div>

                        {/* Admin-Only Upstream Allocation Specs */}
                        <div className="rounded-lg border border-[#3978F6]/25 bg-[#3978F6]/[0.04] px-3 py-2 dark:border-[#55A6FF]/25 dark:bg-[#3978F6]/[0.08]">
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#3978F6] dark:text-[#55A6FF]">
                              <EyeOff className="h-3 w-3" /> Admin Allocation (Hidden from Clients)
                            </span>
                            <span className="rounded bg-[#3978F6]/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#3978F6] dark:text-[#7CB8FF]">
                              {hasCustomAlloc ? 'Custom' : 'Preset'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-slate-800 dark:text-slate-200">
                            <span className="font-mono text-[#3978F6] dark:text-[#55A6FF]">
                              {resolvedPid}
                            </span>
                            {allocVcpu != null && <span>{allocVcpu} vCPU</span>}
                            {allocRamMb != null && <span>{formatRam(allocRamMb)} RAM</span>}
                            {allocDiskGb != null && (
                              <span>
                                {formatStorage(allocDiskGb)} {contaboPreset?.storageType ?? 'SSD'}
                              </span>
                            )}
                            {allocBwGb != null && <span>{formatBandwidth(allocBwGb)}</span>}
                          </div>
                          {plan.allocationNote && (
                            <p className="mt-1 text-[10px] text-slate-600 dark:text-[#A8B3C5]">
                              Note: {plan.allocationNote}
                            </p>
                          )}
                          {contaboPreset && (
                            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[#3978F6]/15 pt-1.5 text-[10px]">
                              <span className="text-slate-600 dark:text-[#A8B3C5]">
                                Contabo Cost:{' '}
                                <strong className="font-mono text-slate-900 dark:text-white">
                                  {formatUsd(contaboPreset.linuxEuMonthlyCents, { showCents: true })}
                                </strong>{' '}
                                Linux ·{' '}
                                <strong className="font-mono text-slate-900 dark:text-white">
                                  {formatUsd(contaboPreset.windowsEuMonthlyCents, { showCents: true })}
                                </strong>{' '}
                                Win
                              </span>
                              <span
                                className={`font-mono font-semibold ${
                                  plan.monthlyPriceCents - contaboPreset.linuxEuMonthlyCents >= 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-red-600 dark:text-red-400'
                                }`}
                              >
                                Linux Net:{' '}
                                {plan.monthlyPriceCents - contaboPreset.linuxEuMonthlyCents >= 0 ? '+' : ''}
                                {formatUsd(plan.monthlyPriceCents - contaboPreset.linuxEuMonthlyCents, {
                                  showCents: true,
                                })}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Retail vs Cost & Margin */}
                        <div className="space-y-2 rounded-lg border border-slate-200 p-2.5 dark:border-[#24344B]">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                                Linux
                              </div>
                              <div className="font-mono font-semibold text-slate-900 dark:text-white">
                                {formatUsd(plan.monthlyPriceCents, { showCents: plan.monthlyPriceCents % 100 !== 0 })}/mo
                                <span className="ml-1.5 font-normal text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                                  (est. {formatUsd(plan.estimatedCostCents, { showCents: true })})
                                </span>
                              </div>
                            </div>
                            {linuxMargin !== null && (
                              <Badge tone={marginTone(linuxMargin)}>
                                <TrendingUp className="h-2.5 w-2.5" /> {linuxMargin}%
                              </Badge>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-2 dark:border-[#24344B]">
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                                Windows Server
                              </div>
                              {plan.windowsMonthlyPriceCents != null ? (
                                <div className="font-mono font-semibold text-slate-900 dark:text-white">
                                  {formatUsd(plan.windowsMonthlyPriceCents, { showCents: plan.windowsMonthlyPriceCents % 100 !== 0 })}/mo
                                  {plan.estimatedWindowsCostCents != null && (
                                    <span className="ml-1.5 font-normal text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                                      (est. {formatUsd(plan.estimatedWindowsCostCents, { showCents: true })})
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                                  Not offered on this tier
                                </div>
                              )}
                            </div>
                            {windowsMargin !== null && (
                              <Badge tone={marginTone(windowsMargin)}>
                                <TrendingUp className="h-2.5 w-2.5" /> {windowsMargin}%
                              </Badge>
                            )}
                          </div>
                        </div>

                        {/* Live Instance Count & Sort Order */}
                        <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                          <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                            <Server className="h-3.5 w-3.5 text-[#3978F6]" />
                            {plan.liveInstanceCount} live server{plan.liveInstanceCount === 1 ? '' : 's'}
                          </span>
                          <span className="font-mono text-[10px]">Sort #{plan.sortOrder}</span>
                        </div>

                        {/* Action buttons */}
                        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200 pt-2.5 dark:border-[#24344B]">
                          <Button
                            size="sm"
                            variant="outline"
                            loading={togglingPlanCode === plan.code}
                            onClick={() => void togglePlanActive(plan)}
                          >
                            {plan.isActive ? 'Disable' : 'Enable'}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => openEditPlanModal(plan)}>
                            <Edit3 className="h-3.5 w-3.5" /> Edit
                          </Button>
                          <span
                            title={
                              hasLiveInstances
                                ? `Cannot delete: ${plan.liveInstanceCount} live server(s) currently use this plan. Disable it instead.`
                                : `Delete ${plan.name}`
                            }
                            className="inline-flex"
                          >
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={hasLiveInstances}
                              onClick={() => setDeletePlanTarget(plan)}
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Delete
                            </Button>
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ───────────────────────── INFRASTRUCTURE TAB ───────────────────────── */}
        {activeTab === 'infrastructure' && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Connection Health Card */}
            <Card className="lg:col-span-6">
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle>Contabo Infrastructure Health</CardTitle>
                  <CardDescription>
                    Live OAuth2 &amp; Compute API status for your connected Contabo VPS backend.
                  </CardDescription>
                </div>
                {contaboHealth && (
                  <Badge
                    tone={
                      contaboHealth.status === 'HEALTHY'
                        ? 'green'
                        : contaboHealth.status === 'UNCONFIGURED'
                          ? 'amber'
                          : 'red'
                    }
                  >
                    {contaboHealth.status === 'HEALTHY' ? (
                      <Wifi className="h-3 w-3" />
                    ) : (
                      <WifiOff className="h-3 w-3" />
                    )}
                    {contaboHealth.status}
                  </Badge>
                )}
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                {!contaboHealth ? (
                  <div className="space-y-3">
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                  </div>
                ) : (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
                        <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                          Account Balance
                        </div>
                        <div className="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-white">
                          {contaboHealth.balanceCents != null
                            ? formatUsd(contaboHealth.balanceCents, { showCents: true })
                            : '—'}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
                        <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                          Pending Charges
                        </div>
                        <div className="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-white">
                          {contaboHealth.pendingChargesCents != null
                            ? formatUsd(contaboHealth.pendingChargesCents, { showCents: true })
                            : '—'}
                        </div>
                      </div>
                    </div>

                    <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-[#24344B] dark:border-[#24344B]">
                      <div className="flex items-center justify-between px-3 py-2.5">
                        <span className="text-slate-500 dark:text-[#A8B3C5]">API Key Configured</span>
                        <span className="font-medium text-slate-900 dark:text-white">
                          {contaboHealth.configured ? 'Yes (stored securely in environment)' : 'Not configured'}
                        </span>
                      </div>
                      {contaboHealth.accountName && (
                        <div className="flex items-center justify-between px-3 py-2.5">
                          <span className="text-slate-500 dark:text-[#A8B3C5]">Account Name</span>
                          <span className="font-medium text-slate-900 dark:text-white">
                            {contaboHealth.accountName}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between px-3 py-2.5">
                        <span className="text-slate-500 dark:text-[#A8B3C5]">Last Checked</span>
                        <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                          {formatDateTime(contaboHealth.checkedAt)}
                        </span>
                      </div>
                    </div>

                    {contaboHealth.error && (
                      <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold">Connection Error</div>
                          <p className="mt-0.5 break-words text-[11px]">{contaboHealth.error}</p>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#3978F6]" />
                        API secrets are never returned to the browser.
                      </span>
                      <Button size="sm" loading={testingConnection} onClick={() => void handleTestConnection()}>
                        <RefreshCw className="h-3.5 w-3.5" /> Test Connection
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Step-by-Step Setup Guide Card */}
            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle>Contabo REST API Setup Guide</CardTitle>
                <CardDescription>
                  Complete these three steps to enable automated Linux &amp; Windows VPS provisioning on Contabo.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <ol className="space-y-3.5">
                  <li className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-[#24344B] dark:bg-[#08111F]">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#3978F6]/15 font-mono text-xs font-semibold text-[#3978F6] dark:text-[#55A6FF]">
                      1
                    </span>
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        Open Contabo Customer Control Panel → API Settings
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
                        Sign in to{' '}
                        <a
                          href="https://new.contabo.com/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]"
                        >
                          new.contabo.com
                          <ExternalLink className="h-3 w-3" />
                        </a>{' '}
                        → <strong>Account → Security &amp; Access → API</strong>. Copy your <strong>Client ID</strong>,{' '}
                        <strong>Client Secret</strong>, and <strong>API User</strong> (your account email).
                      </p>
                    </div>
                  </li>

                  <li className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-[#24344B] dark:bg-[#08111F]">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#3978F6]/15 font-mono text-xs font-semibold text-[#3978F6] dark:text-[#55A6FF]">
                      2
                    </span>
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        Set Your Dedicated Contabo API Password
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
                        On the same Contabo API screen, click the button to generate or set your dedicated{' '}
                        <strong>API Password</strong> (separate from your panel login password). Contabo uses OAuth2 with no IP allowlist restriction, so Render&apos;s dynamic IPs work out of the box.
                      </p>
                    </div>
                  </li>

                  <li className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-[#24344B] dark:bg-[#08111F]">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#3978F6]/15 font-mono text-xs font-semibold text-[#3978F6] dark:text-[#55A6FF]">
                      3
                    </span>
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        Configure Environment Variables on Your VPS Backend
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
                        Store{' '}
                        <code className="rounded bg-slate-200/80 px-1 py-0.5 font-mono text-slate-900 dark:bg-[#16263E] dark:text-white">CONTABO_CLIENT_ID</code>,{' '}
                        <code className="rounded bg-slate-200/80 px-1 py-0.5 font-mono text-slate-900 dark:bg-[#16263E] dark:text-white">CONTABO_CLIENT_SECRET</code>,{' '}
                        <code className="rounded bg-slate-200/80 px-1 py-0.5 font-mono text-slate-900 dark:bg-[#16263E] dark:text-white">CONTABO_API_USER</code>, and{' '}
                        <code className="rounded bg-slate-200/80 px-1 py-0.5 font-mono text-slate-900 dark:bg-[#16263E] dark:text-white">CONTABO_API_PASSWORD</code> in{' '}
                        <code className="rounded bg-slate-200/80 px-1 py-0.5 font-mono text-slate-900 dark:bg-[#16263E] dark:text-white">/opt/database-orbit/.env</code>, restart the API container, and click{' '}
                        <strong>Test Connection</strong> to confirm{' '}
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">HEALTHY</span>.
                      </p>
                    </div>
                  </li>
                </ol>

                {contaboHealth?.status === 'HEALTHY' && (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      Infrastructure is connected and ready. Customers can self-order active public VPS plans immediately.
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* ─────────────────── TERMINATE SERVER CONFIRM MODAL ─────────────────── */}
      <ConfirmDestructiveModal
        open={Boolean(terminateTarget)}
        onClose={() => !terminating && setTerminateTarget(null)}
        title={`Terminate VPS — ${terminateTarget?.label ?? ''}`}
        warning={`This will permanently destroy "${terminateTarget?.label ?? ''}" (${terminateTarget?.organization.name ?? ''}), erase all disks and data on the node, and cancel billing immediately. This action cannot be undone.`}
        expectedValue={terminateTarget?.label || terminateTarget?.hostname || 'TERMINATE'}
        confirmLabel="Terminate Server"
        loading={terminating}
        onConfirm={confirmTerminate}
      />

      {/* ─────────────────── CREATE / EDIT PLAN MODAL ─────────────────── */}
      <Modal
        open={planModalOpen}
        onClose={() => !savingPlan && setPlanModalOpen(false)}
        title={planForm.mode === 'create' ? 'Create VPS Plan (USD)' : `Edit VPS Plan — ${planForm.name}`}
        description="Define hardware specs, Linux & optional Windows retail USD pricing, wholesale cost estimates, and public visibility."
        maxWidthClassName="max-w-2xl"
      >
        <form onSubmit={submitPlanForm} className="space-y-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                Plan Name *
              </label>
              <Input
                required
                placeholder="e.g. Standard 4GB"
                value={planForm.name}
                onChange={(e) => {
                  const nextName = e.target.value;
                  setPlanForm((prev) => ({
                    ...prev,
                    name: nextName,
                    code:
                      prev.mode === 'create' && !prev.codeManuallyEdited
                        ? slugifyPlanCode(nextName)
                        : prev.code,
                  }));
                }}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                Plan Code * <span className="font-normal text-slate-400">(auto-slug)</span>
              </label>
              <Input
                required
                disabled={planForm.mode === 'edit'}
                placeholder="e.g. standard-4gb"
                value={planForm.code}
                onChange={(e) =>
                  setPlanForm((prev) => ({
                    ...prev,
                    code: e.target.value.toLowerCase(),
                    codeManuallyEdited: true,
                  }))
                }
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                Short Description <span className="font-normal text-slate-400">(shown to customers)</span>
              </label>
              <Input
                placeholder="Best for web apps, APIs, and production workloads..."
                value={planForm.description}
                onChange={(e) => setPlanForm((prev) => ({ ...prev, description: e.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
                Sort Order
              </label>
              <Input
                type="number"
                value={planForm.sortOrder}
                onChange={(e) => setPlanForm((prev) => ({ ...prev, sortOrder: e.target.value }))}
              />
            </div>
          </div>

          {/* Customer-Facing Storefront Specs */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3 dark:border-[#24344B] dark:bg-[#08111F]">
            <div>
              <div className="font-semibold text-slate-900 dark:text-white">
                Customer Storefront Specs (Shown on /vps &amp; Pricing)
              </div>
              <p className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                These are the specs displayed to clients on the website and checkout page.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">vCPU *</label>
                <Input
                  required
                  type="number"
                  min="1"
                  step="1"
                  value={planForm.vcpu}
                  onChange={(e) => setPlanForm((prev) => ({ ...prev, vcpu: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">RAM (GB) *</label>
                <Input
                  required
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={planForm.ramGb}
                  onChange={(e) => setPlanForm((prev) => ({ ...prev, ramGb: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">Disk (GB) *</label>
                <Input
                  required
                  type="number"
                  min="1"
                  step="1"
                  value={planForm.diskGb}
                  onChange={(e) => setPlanForm((prev) => ({ ...prev, diskGb: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">Bandwidth (Mbps/GB) *</label>
                <Input
                  required
                  type="number"
                  min="1"
                  step="1"
                  value={planForm.bandwidthGb}
                  onChange={(e) => setPlanForm((prev) => ({ ...prev, bandwidthGb: e.target.value }))}
                />
              </div>
            </div>
          </div>

          {/* Admin-Only Contabo Upstream Allocation Specs */}
          <div className="rounded-lg border border-[#3978F6]/30 bg-[#3978F6]/[0.04] p-3.5 space-y-3 dark:border-[#55A6FF]/30 dark:bg-[#3978F6]/[0.08]">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                  <EyeOff className="h-3.5 w-3.5 text-[#3978F6] dark:text-[#55A6FF]" />
                  Admin Upstream Allocation (Contabo — Hidden from Customers)
                </div>
                <p className="mt-0.5 text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                  Choose the exact Contabo package provisioned on checkout and record the allocated hardware specs for Admin view only. Editing this never changes what clients see on the storefront or pricing page.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium text-slate-700 dark:text-slate-200">
                  Contabo Package Preset
                </label>
                <Select
                  value={
                    !planForm.useCustomProductId && findContaboPreset(planForm.contaboProductId)
                      ? planForm.contaboProductId.trim().toUpperCase()
                      : 'CUSTOM'
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'CUSTOM') {
                      setPlanForm((prev) => ({
                        ...prev,
                        useCustomProductId: true,
                      }));
                      return;
                    }
                    const preset = findContaboPreset(val);
                    if (preset) {
                      setPlanForm((prev) => ({
                        ...prev,
                        useCustomProductId: false,
                        contaboProductId: preset.productId,
                        allocatedVcpu: String(preset.vcpu),
                        allocatedRamGb: String(Math.round((preset.ramMb / 1024) * 100) / 100),
                        allocatedDiskGb: String(preset.diskGb),
                        allocatedBandwidthGb: String(preset.bandwidthGb),
                        estimatedCostUsd: centsToUsdInput(preset.linuxEuMonthlyCents),
                        estimatedWindowsCostUsd: centsToUsdInput(preset.windowsEuMonthlyCents),
                      }));
                    }
                  }}
                >
                  {CONTABO_FAMILY_ORDER.map((family) => (
                    <optgroup key={family} label={CONTABO_FAMILY_LABELS[family]}>
                      {CONTABO_PACKAGE_PRESETS.filter((p) => p.family === family).map((p) => (
                        <option key={p.productId} value={p.productId}>
                          {p.productId} — {p.label} ({p.vcpu} vCPU · {p.ramMb / 1024} GB RAM · {p.diskGb} GB {p.storageType}) ·{' '}
                          {formatUsd(p.linuxEuMonthlyCents, { showCents: true })}/mo Linux ·{' '}
                          {formatUsd(p.windowsEuMonthlyCents, { showCents: true })}/mo Win
                        </option>
                      ))}
                    </optgroup>
                  ))}
                  <option value="CUSTOM">Custom Contabo Product ID…</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-700 dark:text-slate-200">
                  Contabo Product ID *{' '}
                  {planForm.useCustomProductId && (
                    <span className="font-normal text-[#3978F6] dark:text-[#7CB8FF]">(Custom mode)</span>
                  )}
                </label>
                <Input
                  required
                  placeholder="e.g. V153–V164, V93–V105, V8–V16"
                  className="font-mono"
                  value={planForm.contaboProductId}
                  onChange={(e) => {
                    const nextId = e.target.value.toUpperCase();
                    const matched = findContaboPreset(nextId);
                    setPlanForm((prev) => ({
                      ...prev,
                      contaboProductId: nextId,
                      useCustomProductId: !matched ? true : prev.useCustomProductId,
                    }));
                  }}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">Allocated vCPU</label>
                <Input
                  type="number"
                  min="1"
                  step="1"
                  placeholder="4"
                  value={planForm.allocatedVcpu}
                  onChange={(e) => setPlanForm((prev) => ({ ...prev, allocatedVcpu: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">Allocated RAM (GB)</label>
                <Input
                  type="number"
                  min="0.5"
                  step="0.5"
                  placeholder="8"
                  value={planForm.allocatedRamGb}
                  onChange={(e) => setPlanForm((prev) => ({ ...prev, allocatedRamGb: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">Allocated Disk (GB)</label>
                <Input
                  type="number"
                  min="1"
                  step="1"
                  placeholder="100"
                  value={planForm.allocatedDiskGb}
                  onChange={(e) => setPlanForm((prev) => ({ ...prev, allocatedDiskGb: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">Allocated Speed (Mbps/GB)</label>
                <Input
                  type="number"
                  min="1"
                  step="1"
                  placeholder="200"
                  value={planForm.allocatedBandwidthGb}
                  onChange={(e) => setPlanForm((prev) => ({ ...prev, allocatedBandwidthGb: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">
                Internal Allocation Note <span className="font-normal text-slate-400">(optional, admin-only)</span>
              </label>
              <Input
                placeholder="e.g. Provisions Contabo Cloud VPS 8 (V155) in EU/US-east"
                value={planForm.allocationNote}
                onChange={(e) => setPlanForm((prev) => ({ ...prev, allocationNote: e.target.value }))}
              />
            </div>

            {/* Live Contabo Wholesale Cost & Profit Preview */}
            <div className="rounded-lg border border-slate-200 bg-white/85 p-3 space-y-2.5 dark:border-[#24344B] dark:bg-[#08111F]/90">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-semibold text-slate-900 dark:text-white">
                  {isCustomCostMode ? (
                    <>
                      Custom Contabo Product Cost —{' '}
                      <span className="font-mono text-[#3978F6] dark:text-[#55A6FF]">
                        {planForm.contaboProductId.trim().toUpperCase() || 'CUSTOM'}
                      </span>{' '}
                      <span className="font-normal text-[10px] text-slate-500 dark:text-[#A8B3C5]">
                        (uses your Wholesale Cost fields below; closest preset: {recommendedContaboPreset.productId})
                      </span>
                    </>
                  ) : (
                    <>
                      Estimated Contabo Wholesale Cost —{' '}
                      <span className="font-mono text-[#3978F6] dark:text-[#55A6FF]">
                        {activeCostPreset.productId} ({activeCostPreset.label})
                      </span>
                    </>
                  )}
                </div>
                {(isCustomCostMode || recommendedContaboPreset.productId !== activeCostPreset.productId) && (
                  <button
                    type="button"
                    onClick={() =>
                      setPlanForm((prev) => ({
                        ...prev,
                        useCustomProductId: false,
                        contaboProductId: recommendedContaboPreset.productId,
                        allocatedVcpu: String(recommendedContaboPreset.vcpu),
                        allocatedRamGb: String(Math.round((recommendedContaboPreset.ramMb / 1024) * 100) / 100),
                        allocatedDiskGb: String(recommendedContaboPreset.diskGb),
                        allocatedBandwidthGb: String(recommendedContaboPreset.bandwidthGb),
                        estimatedCostUsd: centsToUsdInput(recommendedContaboPreset.linuxEuMonthlyCents),
                        estimatedWindowsCostUsd: centsToUsdInput(recommendedContaboPreset.windowsEuMonthlyCents),
                      }))
                    }
                    className="rounded border border-[#3978F6]/40 bg-[#3978F6]/10 px-2 py-0.5 text-[10px] font-semibold text-[#3978F6] hover:bg-[#3978F6]/20 dark:text-[#7CB8FF]"
                  >
                    Match specs → {recommendedContaboPreset.productId} ({recommendedContaboPreset.label})
                  </button>
                )}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2 text-[11px]">
                <div className="rounded border border-slate-200 bg-slate-50/80 p-2.5 dark:border-[#24344B] dark:bg-[#0D1A2D]">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#7E90AC]">
                    {isCustomCostMode ? 'Custom Linux Wholesale Cost' : 'Contabo Linux Cost'}
                  </div>
                  <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-white">
                    {isCustomCostMode ? (
                      <>
                        {formatUsd(effectiveLinuxCostCents, { showCents: true })}/mo{' '}
                        <span className="font-sans text-[10px] font-normal text-slate-500 dark:text-[#A8B3C5]">
                          (custom · ref {recommendedContaboPreset.productId}:{' '}
                          {formatUsd(recommendedContaboPreset.linuxEuMonthlyCents, { showCents: true })})
                        </span>
                      </>
                    ) : (
                      <>
                        {formatUsd(activeCostPreset.linuxEuMonthlyCents, { showCents: true })}/mo{' '}
                        <span className="font-sans text-[10px] font-normal text-slate-500 dark:text-[#A8B3C5]">(EU)</span>
                        {' · '}
                        {formatUsd(activeCostPreset.linuxUsMonthlyCents, { showCents: true })}/mo{' '}
                        <span className="font-sans text-[10px] font-normal text-slate-500 dark:text-[#A8B3C5]">(US)</span>
                      </>
                    )}
                  </div>
                  <div
                    className={`mt-1 text-[10px] font-semibold ${
                      modalLinuxNetEuCents >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {modalLinuxNetEuCents >= 0
                      ? `Est. Profit: +${formatUsd(modalLinuxNetEuCents, { showCents: true })}/mo`
                      : `Warning: Retail price is ${formatUsd(Math.abs(modalLinuxNetEuCents), { showCents: true })}/mo below wholesale cost`}
                  </div>
                </div>

                <div className="rounded border border-slate-200 bg-slate-50/80 p-2.5 dark:border-[#24344B] dark:bg-[#0D1A2D]">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#7E90AC]">
                    {isCustomCostMode
                      ? 'Custom Windows Wholesale Cost'
                      : `Contabo Windows Cost (+${formatUsd(activeCostPreset.windowsLicenseAddonCents, { showCents: true })} license)`}
                  </div>
                  <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-white">
                    {isCustomCostMode ? (
                      <>
                        {formatUsd(effectiveWindowsCostCents, { showCents: true })}/mo{' '}
                        <span className="font-sans text-[10px] font-normal text-slate-500 dark:text-[#A8B3C5]">
                          (custom · ref {recommendedContaboPreset.productId}:{' '}
                          {formatUsd(recommendedContaboPreset.windowsEuMonthlyCents, { showCents: true })})
                        </span>
                      </>
                    ) : (
                      <>
                        {formatUsd(activeCostPreset.windowsEuMonthlyCents, { showCents: true })}/mo{' '}
                        <span className="font-sans text-[10px] font-normal text-slate-500 dark:text-[#A8B3C5]">(EU)</span>
                        {' · '}
                        {formatUsd(activeCostPreset.windowsUsMonthlyCents, { showCents: true })}/mo{' '}
                        <span className="font-sans text-[10px] font-normal text-slate-500 dark:text-[#A8B3C5]">(US)</span>
                      </>
                    )}
                  </div>
                  {planForm.offerWindows ? (
                    <div
                      className={`mt-1 text-[10px] font-semibold ${
                        modalWindowsNetEuCents >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {modalWindowsNetEuCents >= 0
                        ? `Est. Profit: +${formatUsd(modalWindowsNetEuCents, { showCents: true })}/mo`
                        : `Warning: Windows retail price is ${formatUsd(Math.abs(modalWindowsNetEuCents), { showCents: true })}/mo below wholesale cost`}
                    </div>
                  ) : (
                    <div className="mt-1 text-[10px] text-slate-500 dark:text-[#A8B3C5]">
                      Windows disabled on this plan
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Retail & Wholesale Pricing */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3 dark:border-[#24344B] dark:bg-[#08111F]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-900 dark:text-white">
                Monthly Pricing &amp; Margin (USD)
              </span>
              <div className="flex items-center gap-1.5">
                {modalLinuxMarginPct !== null && (
                  <Badge tone={marginTone(modalLinuxMarginPct)}>Linux ~{modalLinuxMarginPct}%</Badge>
                )}
                {modalWindowsMarginPct !== null && (
                  <Badge tone={marginTone(modalWindowsMarginPct)}>Windows ~{modalWindowsMarginPct}%</Badge>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">
                  Linux Retail Price (USD/mo) *
                </label>
                <Input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="29.00"
                  value={planForm.monthlyPriceUsd}
                  onChange={(e) => setPlanForm((prev) => ({ ...prev, monthlyPriceUsd: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">
                  Est. Linux Wholesale Cost (USD/mo) *
                </label>
                <Input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="18.00"
                  value={planForm.estimatedCostUsd}
                  onChange={(e) => setPlanForm((prev) => ({ ...prev, estimatedCostUsd: e.target.value }))}
                />
              </div>
            </div>

            {/* Offer Windows Switch */}
            <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-3 dark:border-[#24344B]">
              <div>
                <div className="font-medium text-slate-900 dark:text-white">
                  Offer Windows on this plan
                </div>
                <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  Enable Windows Server deployment (license cost included in Windows retail price).
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={planForm.offerWindows}
                aria-label="Offer Windows on this plan"
                onClick={() =>
                  setPlanForm((prev) => ({ ...prev, offerWindows: !prev.offerWindows }))
                }
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3978F6] ${
                  planForm.offerWindows ? 'bg-[#3978F6]' : 'bg-slate-300 dark:bg-[#24344B]'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    planForm.offerWindows ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            {planForm.offerWindows && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">
                    Windows Retail Price (USD/mo) *
                  </label>
                  <Input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="75.00"
                    value={planForm.windowsMonthlyPriceUsd}
                    onChange={(e) =>
                      setPlanForm((prev) => ({ ...prev, windowsMonthlyPriceUsd: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-600 dark:text-[#A8B3C5]">
                    Est. Windows Wholesale Cost (USD/mo)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="50.00"
                    value={planForm.estimatedWindowsCostUsd}
                    onChange={(e) =>
                      setPlanForm((prev) => ({ ...prev, estimatedWindowsCostUsd: e.target.value }))
                    }
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block font-medium text-slate-700 dark:text-slate-300">
              Plan Highlights <span className="font-normal text-slate-400">(one bullet per line)</span>
            </label>
            <Textarea
              rows={4}
              value={planForm.highlightsText}
              onChange={(e) => setPlanForm((prev) => ({ ...prev, highlightsText: e.target.value }))}
              placeholder={'Dedicated IPv4 address\nNVMe SSD storage\nFull root / Administrator access'}
            />
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={planForm.isActive}
                onChange={(e) => setPlanForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                className="rounded border-slate-300 accent-[#3978F6]"
              />
              <span className="text-slate-700 dark:text-slate-300">Active (orderable by customers)</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={planForm.isPublic}
                onChange={(e) => setPlanForm((prev) => ({ ...prev, isPublic: e.target.checked }))}
                className="rounded border-slate-300 accent-[#3978F6]"
              />
              <span className="text-slate-700 dark:text-slate-300">Public (visible on /vps page)</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-[#24344B]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPlanModalOpen(false)}
              disabled={savingPlan}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingPlan}>
              {planForm.mode === 'create' ? 'Create VPS Plan' : 'Save Plan Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ─────────────────── DELETE PLAN CONFIRM MODAL ─────────────────── */}
      <Modal
        open={Boolean(deletePlanTarget)}
        onClose={() => !deletingPlan && setDeletePlanTarget(null)}
        title={`Delete VPS Plan — ${deletePlanTarget?.name ?? ''}`}
        description="This permanently removes the plan from the VPS catalog."
        maxWidthClassName="max-w-md"
      >
        {deletePlanTarget && (
          <div className="space-y-4 text-xs">
            {deletePlanTarget.liveInstanceCount > 0 ? (
              <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                <strong>{deletePlanTarget.liveInstanceCount}</strong> live VPS server(s) currently use{' '}
                <strong>{deletePlanTarget.name}</strong>. Disable this plan instead to stop new orders while keeping active customers online.
              </div>
            ) : (
              <p className="text-slate-600 dark:text-[#A8B3C5]">
                Are you sure you want to permanently delete{' '}
                <strong className="text-slate-900 dark:text-white">{deletePlanTarget.name}</strong> (
                <code className="font-mono">{deletePlanTarget.code}</code>)? Historical billing records remain intact.
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setDeletePlanTarget(null)}
                disabled={deletingPlan}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={deletingPlan}
                disabled={deletePlanTarget.liveInstanceCount > 0}
                onClick={() => void confirmDeletePlan()}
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
