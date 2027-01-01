'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Check,
  Copy,
  Cpu,
  CreditCard,
  Eye,
  EyeOff,
  Globe,
  HardDrive,
  KeyRound,
  Monitor,
  Pencil,
  Play,
  Power,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
  Wallet,
  Wifi,
  X,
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
  ErrorState,
  Input,
  Modal,
  Skeleton,
  useToast,
} from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { DashboardShell } from '../../../../components/dashboard-shell';
import {
  PayPalCardCheckoutModal,
  preloadPayPalCheckout,
  type CheckoutPlanSelection,
  type DefaultCardSummary,
} from '../../../../components/paypal-card-checkout';
import { useAuth } from '../../../../components/providers';
import { apiRequest } from '../../../../lib/api-client';
import {
  VPS_BACKUP_ADDON_PRICE_CENTS,
  VPS_STATUS_LABEL,
  VPS_STATUS_TONE,
  formatBandwidth,
  formatRam,
  formatStorage,
  isVpsTransitioning,
  planSpecLine,
  type VpsCheckoutResultDto,
  type VpsCredentialsDto,
  type VpsInstanceDto,
  type VpsStatus,
} from '../../../../lib/vps-types';

interface BillingMetaResponse {
  billingConfigured?: boolean;
  paypalClientId?: string | null;
  paypalMode?: 'sandbox' | 'live';
  defaultPaymentMethod?: DefaultCardSummary | null;
  billingEmail?: string | null;
}

type PowerAction = 'start' | 'stop' | 'reboot' | 'reinstall';

function VpsStatusPill({ status }: { status: VpsStatus }) {
  const tone = VPS_STATUS_TONE[status];
  const transitioning = isVpsTransitioning(status);
  const dotColor =
    tone === 'green'
      ? 'bg-emerald-500'
      : tone === 'blue'
        ? 'bg-[#3978F6]'
        : tone === 'amber'
          ? 'bg-amber-500'
          : tone === 'red'
            ? 'bg-red-500'
            : 'bg-slate-400';

  return (
    <Badge tone={tone}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotColor} ${transitioning ? 'animate-pulse' : ''}`} />
      {VPS_STATUS_LABEL[status]}
    </Badge>
  );
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function VpsDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { activeOrg, user } = useAuth();
  const { notify } = useToast();
  const vpsId = params?.id ?? '';

  const [vps, setVps] = useState<VpsInstanceDto | null>(null);
  const [billing, setBilling] = useState<BillingMetaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifying3ds, setVerifying3ds] = useState(false);

  // Inline rename state
  const [editingLabel, setEditingLabel] = useState(false);
  const [labelDraft, setLabelDraft] = useState('');
  const [savingLabel, setSavingLabel] = useState(false);

  // Credentials state (memory only — never stored in localStorage)
  const [credentials, setCredentials] = useState<VpsCredentialsDto | null>(null);
  const [loadingCreds, setLoadingCreds] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Power actions & confirmation modals
  const [actionLoading, setActionLoading] = useState<PowerAction | null>(null);
  const [confirmAction, setConfirmAction] = useState<'stop' | 'reboot' | 'reinstall' | null>(null);
  const [reinstallUsername, setReinstallUsername] = useState('administrator');
  const [reinstallPassword, setReinstallPassword] = useState('');
  const [showReinstallPassword, setShowReinstallPassword] = useState(false);

  // Billing & lifecycle actions
  const [togglingAutoRenew, setTogglingAutoRenew] = useState(false);
  const [togglingDraftBackup, setTogglingDraftBackup] = useState(false);
  const [cancelPeriodEndOpen, setCancelPeriodEndOpen] = useState(false);
  const [cancelingPeriodEnd, setCancelingPeriodEnd] = useState(false);
  const [terminateOpen, setTerminateOpen] = useState(false);
  const [terminating, setTerminating] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [discarding, setDiscarding] = useState(false);

  // Checkout modal for PENDING_PAYMENT state
  const [checkoutPlan, setCheckoutPlan] = useState<CheckoutPlanSelection | null>(null);

  const handled3dsRef = useRef(false);
  const prevStatusRef = useRef<VpsStatus | null>(null);

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!vpsId) return;
      const silent = Boolean(opts?.silent);
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
        setError(null);
      }
      try {
        const data = await apiRequest<VpsInstanceDto>(`/vps/${encodeURIComponent(vpsId)}`);
        setVps(data);
        setError(null);
      } catch (err) {
        if (!silent) {
          setError((err as Error).message || 'Unable to load virtual server details.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [vpsId],
  );

  // Initial load of server + billing metadata
  useEffect(() => {
    if (!activeOrg || !vpsId) return;
    void load();
    apiRequest<BillingMetaResponse>('/billing/subscription')
      .then((res) => setBilling(res))
      .catch(() => {});
  }, [activeOrg?.id, vpsId, load]);

  // Clear credentials from memory when navigating away or switching server ID
  useEffect(() => {
    return () => {
      setCredentials(null);
      setShowPassword(false);
    };
  }, [vpsId]);

  // Notify when a transitioning server finishes provisioning/reinstalling
  useEffect(() => {
    if (!vps) return;
    const prev = prevStatusRef.current;
    if (prev && isVpsTransitioning(prev) && vps.status === 'ACTIVE') {
      notify({
        tone: 'success',
        title: prev === 'REINSTALLING' ? 'Reinstall complete' : 'Server is ready',
        description: `${vps.label} is now running on Database Orbit Cloud.`,
      });
    }
    prevStatusRef.current = vps.status;
  }, [vps?.status, vps?.label, notify]);

  // Preload card SDK when order is awaiting payment
  useEffect(() => {
    if (vps?.status === 'PENDING_PAYMENT' && billing?.paypalClientId) {
      preloadPayPalCheckout(
        billing.paypalClientId,
        billing.paypalMode === 'live' ? 'live' : 'sandbox',
        'capture',
        { backgroundPreload: true },
      ).catch(() => {});
    }
  }, [vps?.status, billing?.paypalClientId, billing?.paypalMode]);

  // Handle 3-D Secure return (?provider=paypal_vps&status=approved&token=...)
  useEffect(() => {
    if (!activeOrg || !vpsId || typeof window === 'undefined' || handled3dsRef.current) return;
    const search = new URLSearchParams(window.location.search);
    const provider = search.get('provider');
    const status = search.get('status');
    const token = search.get('token');

    if (provider !== 'paypal_vps') return;
    handled3dsRef.current = true;
    const cleanPath = `/dashboard/vps/${encodeURIComponent(vpsId)}`;

    if (status === 'cancelled' || status === 'canceled') {
      notify({
        tone: 'info',
        title: 'Payment canceled',
        description: 'No charge was completed. You can retry payment anytime below.',
      });
      window.history.replaceState({}, '', cleanPath);
      return;
    }

    if (status === 'approved' && token) {
      setVerifying3ds(true);
      apiRequest<VpsCheckoutResultDto>(
        `/vps/paypal/orders/${encodeURIComponent(token)}/capture`,
        { method: 'POST' },
      )
        .then((res) => {
          const cardNote =
            res.cardBrand && res.cardLastDigits ? ` (${res.cardBrand} •••• ${res.cardLastDigits})` : '';
          notify({
            tone: 'success',
            title: 'Payment verified — deploying server',
            description: `Charged ${formatUsd(res.amountCents, { showCents: true })} USD${cardNote}. Provisioning has started.`,
          });
          if (res.vps) {
            setVps(res.vps);
          }
          return load({ silent: true });
        })
        .catch((err) => {
          notify({
            tone: 'error',
            title: '3-D Secure payment confirmation failed',
            description: (err as Error).message,
          });
        })
        .finally(() => {
          setVerifying3ds(false);
          window.history.replaceState({}, '', cleanPath);
        });
    } else {
      window.history.replaceState({}, '', cleanPath);
    }
  }, [activeOrg?.id, vpsId, load, notify]);

  // Poll every 5 seconds while server is PROVISIONING or REINSTALLING
  const transitioning = Boolean(vps && isVpsTransitioning(vps.status));
  useEffect(() => {
    if (!activeOrg || !vpsId || !transitioning) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void load({ silent: true });
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [activeOrg?.id, vpsId, transitioning, load]);

  const copyValue = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      notify({ tone: 'success', title: `${label} copied` });
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      notify({ tone: 'error', title: 'Copy failed', description: 'Unable to access clipboard.' });
    }
  };

  const startEditingLabel = () => {
    if (!vps) return;
    setLabelDraft(vps.label);
    setEditingLabel(true);
  };

  const saveLabel = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!vps) return;
    const trimmed = labelDraft.trim();
    if (!trimmed) {
      notify({ tone: 'error', title: 'Server name cannot be empty' });
      return;
    }
    if (trimmed === vps.label) {
      setEditingLabel(false);
      return;
    }
    setSavingLabel(true);
    try {
      const updated = await apiRequest<VpsInstanceDto>(`/vps/${encodeURIComponent(vps.id)}`, {
        method: 'PATCH',
        body: { label: trimmed },
      });
      setVps(updated);
      setEditingLabel(false);
      notify({ tone: 'success', title: 'Server renamed', description: `Updated label to ${updated.label}.` });
    } catch (err) {
      notify({ tone: 'error', title: 'Rename failed', description: (err as Error).message });
    } finally {
      setSavingLabel(false);
    }
  };

  const handleRevealCredentials = async () => {
    if (!vps) return;
    setLoadingCreds(true);
    try {
      const creds = await apiRequest<VpsCredentialsDto>(
        `/vps/${encodeURIComponent(vps.id)}/credentials`,
      );
      setCredentials(creds);
      setShowPassword(false);
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Credentials unavailable',
        description: (err as Error).message,
      });
    } finally {
      setLoadingCreds(false);
    }
  };

  const runPowerAction = async (action: PowerAction) => {
    if (!vps) return;
    setActionLoading(action);
    try {
      const updated = await apiRequest<VpsInstanceDto>(
        `/vps/${encodeURIComponent(vps.id)}/actions`,
        {
          method: 'POST',
          body: {
            action,
            ...(action === 'reinstall'
              ? {
                  username: (reinstallUsername.trim().toLowerCase() || 'administrator'),
                  ...(reinstallPassword ? { rootPassword: reinstallPassword } : {}),
                }
              : {}),
          },
        },
      );
      setVps(updated);
      if (action === 'reinstall') {
        setCredentials(null);
        setShowPassword(false);
        setReinstallPassword('');
        setShowReinstallPassword(false);
      }
      const actionLabels: Record<PowerAction, { title: string; description: string }> = {
        start: { title: 'Server starting', description: `${vps.label} is powering on.` },
        stop: { title: 'Server stopping', description: `${vps.label} is shutting down.` },
        reboot: { title: 'Server rebooting', description: `${vps.label} is restarting.` },
        reinstall: {
          title: 'OS reinstallation started',
          description: `${vps.label} is wiping disks and reinstalling ${vps.os.name}.`,
        },
      };
      notify({ tone: 'success', ...actionLabels[action] });
      setConfirmAction(null);
    } catch (err) {
      notify({
        tone: 'error',
        title: `Could not ${action} server`,
        description: (err as Error).message,
      });
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleAutoRenew = async () => {
    if (!vps || togglingAutoRenew) return;
    setTogglingAutoRenew(true);
    const nextValue = !vps.autoRenew;
    try {
      const updated = await apiRequest<VpsInstanceDto>(`/vps/${encodeURIComponent(vps.id)}`, {
        method: 'PATCH',
        body: { autoRenew: nextValue },
      });
      setVps(updated);
      notify({
        tone: 'success',
        title: nextValue ? 'Auto-renew enabled' : 'Auto-renew disabled',
        description: nextValue
          ? 'Your server will renew automatically each month on your saved card.'
          : 'Automatic renewal is paused. Make sure to renew manually before the current period ends.',
      });
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Could not update auto-renew',
        description: (err as Error).message,
      });
    } finally {
      setTogglingAutoRenew(false);
    }
  };

  const handleCancelAtPeriodEnd = async () => {
    if (!vps) return;
    setCancelingPeriodEnd(true);
    try {
      const updated = await apiRequest<VpsInstanceDto>(
        `/vps/${encodeURIComponent(vps.id)}/cancel`,
        {
          method: 'POST',
          body: { atPeriodEnd: true },
        },
      );
      setVps(updated);
      setCancelPeriodEndOpen(false);
      notify({
        tone: 'success',
        title: 'Cancellation scheduled',
        description: updated.currentPeriodEnd
          ? `${updated.label} will remain online until ${formatDateTime(updated.currentPeriodEnd)}.`
          : `${updated.label} is scheduled to cancel at the end of the billing cycle.`,
      });
    } catch (err) {
      notify({ tone: 'error', title: 'Cancellation failed', description: (err as Error).message });
    } finally {
      setCancelingPeriodEnd(false);
    }
  };

  const handleTerminateNow = async () => {
    if (!vps) return;
    setTerminating(true);
    try {
      const updated = await apiRequest<VpsInstanceDto>(
        `/vps/${encodeURIComponent(vps.id)}/cancel`,
        {
          method: 'POST',
          body: { atPeriodEnd: false },
        },
      );
      setVps(updated);
      setCredentials(null);
      setShowPassword(false);
      setTerminateOpen(false);
      notify({
        tone: 'success',
        title: 'Server terminated',
        description: `${vps.label} has been permanently destroyed and billing stopped.`,
      });
    } catch (err) {
      notify({ tone: 'error', title: 'Termination failed', description: (err as Error).message });
    } finally {
      setTerminating(false);
    }
  };

  const handleDiscardPending = async () => {
    if (!vps) return;
    setDiscarding(true);
    try {
      await apiRequest<{ deleted: boolean }>(`/vps/${encodeURIComponent(vps.id)}`, {
        method: 'DELETE',
      });
      notify({ tone: 'success', title: 'Pending order discarded', description: `${vps.label} was removed.` });
      router.push('/dashboard/vps');
    } catch (err) {
      notify({ tone: 'error', title: 'Could not discard order', description: (err as Error).message });
    } finally {
      setDiscarding(false);
    }
  };

  const getPendingTotalCents = (target: VpsInstanceDto) => {
    const bkMonthly = target.backup?.priceCents ?? VPS_BACKUP_ADDON_PRICE_CENTS;
    const bkCharge = target.backup?.enabled ? (target.interval === 'ANNUAL' ? bkMonthly * 12 : bkMonthly) : 0;
    return target.priceCents + bkCharge;
  };

  const handleToggleDraftBackup = async (nextInclude: boolean) => {
    if (!vps || vps.status !== 'PENDING_PAYMENT' || togglingDraftBackup) return;
    setTogglingDraftBackup(true);
    try {
      const updated = await apiRequest<VpsInstanceDto>(`/vps/${encodeURIComponent(vps.id)}`, {
        method: 'PATCH',
        body: { includeBackup: nextInclude },
      });
      setVps(updated);
    } catch (err) {
      notify({ tone: 'error', title: 'Could not update backup option', description: (err as Error).message });
    } finally {
      setTogglingDraftBackup(false);
    }
  };

  const openPayNowModal = () => {
    if (!vps) return;
    if (!billing?.billingConfigured || !billing?.paypalClientId) {
      notify({
        tone: 'error',
        title: 'Payment gateway unavailable',
        description: 'Card checkout is not configured on this environment yet.',
      });
      return;
    }
    const isAnnual = vps.interval === 'ANNUAL';
    const hasBackup = Boolean(vps.backup?.enabled);
    const totalCents = getPendingTotalCents(vps);
    setCheckoutPlan({
      code: vps.plan.code,
      name: hasBackup ? `${vps.plan.name} + Backup` : vps.plan.name,
      interval: vps.interval,
      amountCents: totalCents,
      monthlyPriceCents: isAnnual ? Math.round(totalCents / 12) : totalCents,
      description: `${vps.os.name} in ${vps.region.name}`,
      features: [
        planSpecLine(vps.plan),
        `${formatBandwidth(vps.plan.bandwidthGb)} bandwidth`,
        `OS: ${vps.os.name}${vps.os.family === 'WINDOWS' ? ' (Windows license included)' : ''}`,
        `Region: ${vps.region.name}`,
        ...(hasBackup ? [`Automated Cloud Backup (${formatUsd(VPS_BACKUP_ADDON_PRICE_CENTS, { showCents: true })}/mo)`] : []),
        `Server: ${vps.label}`,
      ],
      autoRenewRecommended: true,
      vps: { id: vps.id },
    });
  };

  const isWindows = vps?.os.family === 'WINDOWS';
  const defaultUsername = vps
    ? credentials?.username || vps.adminUsername || (isWindows ? 'Administrator' : 'root')
    : '';
  const derivedConnectCommand =
    credentials?.connectCommand ||
    (vps?.mainIp
      ? isWindows
        ? `${vps.mainIp}:${vps.connectPort}`
        : `ssh ${defaultUsername}@${vps.mainIp}${vps.connectPort !== 22 ? ` -p ${vps.connectPort}` : ''}`
      : null);

  const canRevealCredentials = Boolean(
    vps && ['ACTIVE', 'STOPPED', 'SUSPENDED'].includes(vps.status),
  );
  const showOperations = Boolean(
    vps && !['PENDING_PAYMENT', 'CANCELED', 'FAILED'].includes(vps.status),
  );

  return (
    <DashboardShell>
      <div className="space-y-6">
        <Link
          href="/dashboard/vps"
          className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-[#3978F6] dark:text-[#A8B3C5] dark:hover:text-[#55A6FF]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Virtual Servers
        </Link>

        {verifying3ds && (
          <div className="flex items-center gap-2.5 rounded-lg border border-[#3978F6]/40 bg-[#3978F6]/10 p-4 text-xs text-slate-900 dark:text-blue-100">
            <ShieldCheck className="h-4 w-4 shrink-0 animate-pulse text-[#3978F6]" />
            <span>Confirming your 3-D Secure card verification and starting server provisioning…</span>
          </div>
        )}

        {loading && !vps ? (
          <div className="space-y-4">
            <Skeleton className="h-16 w-full" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <Skeleton className="h-64 w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : vps ? (
          <>
            {/* ───────────── STATUS HEADER + INLINE RENAME ───────────── */}
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  {editingLabel ? (
                    <form onSubmit={(e) => void saveLabel(e)} className="flex flex-wrap items-center gap-2">
                      <Input
                        value={labelDraft}
                        onChange={(e) => setLabelDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setEditingLabel(false);
                        }}
                        maxLength={64}
                        aria-label="Server name"
                        className="h-9 w-64 text-sm font-semibold"
                        autoFocus
                      />
                      <Button type="submit" size="sm" loading={savingLabel}>
                        <Check className="h-3.5 w-3.5" /> Save
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={savingLabel}
                        onClick={() => setEditingLabel(false)}
                      >
                        <X className="h-3.5 w-3.5" /> Cancel
                      </Button>
                    </form>
                  ) : (
                    <>
                      <h1 className="truncate text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                        {vps.label}
                      </h1>
                      {vps.status !== 'CANCELED' && (
                        <button
                          type="button"
                          onClick={startEditingLabel}
                          aria-label="Rename server"
                          title="Rename server"
                          className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#16263E] dark:hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </>
                  )}
                  <VpsStatusPill status={vps.status} />
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
                  <span className="font-medium text-slate-900 dark:text-slate-200">{vps.plan.name}</span>
                  <span>·</span>
                  <span>{vps.os.name}</span>
                  <span>·</span>
                  <span>{vps.region.name}</span>
                  {vps.hostname && (
                    <>
                      <span>·</span>
                      <span className="font-mono text-[11px]">{vps.hostname}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => void load({ silent: true })} disabled={refreshing}>
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
                </Button>
                {vps.status === 'PENDING_PAYMENT' && (
                  <Button
                    size="sm"
                    disabled={!billing?.billingConfigured}
                    onClick={openPayNowModal}
                  >
                    <CreditCard className="h-3.5 w-3.5" /> Pay Now ({formatUsd(vps.priceCents, { showCents: true })})
                  </Button>
                )}
              </div>
            </div>

            {/* ───────────── STATUS-SPECIFIC BANNERS ───────────── */}
            {vps.status === 'PROVISIONING' && (
              <div className="flex items-start gap-3 rounded-xl border border-[#3978F6]/35 bg-[#3978F6]/[0.08] p-4 text-xs text-slate-800 dark:bg-[#3978F6]/10 dark:text-slate-100">
                <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#3978F6]" />
                <div className="space-y-1">
                  <div className="font-semibold">Deploying your virtual server on Database Orbit Cloud…</div>
                  <p className="text-slate-600 dark:text-[#C5D0E0]">
                    {vps.statusMessage ||
                      (isWindows
                        ? 'Windows Server provisioning typically completes in 5–10 minutes. This page refreshes automatically every 5 seconds.'
                        : 'Linux server provisioning typically completes in 1–3 minutes. This page refreshes automatically every 5 seconds.')}
                  </p>
                </div>
              </div>
            )}

            {vps.status === 'REINSTALLING' && (
              <div className="flex items-start gap-3 rounded-xl border border-[#3978F6]/35 bg-[#3978F6]/[0.08] p-4 text-xs text-slate-800 dark:bg-[#3978F6]/10 dark:text-slate-100">
                <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#3978F6]" />
                <div className="space-y-1">
                  <div className="font-semibold">Reinstalling {vps.os.name}…</div>
                  <p className="text-slate-600 dark:text-[#C5D0E0]">
                    {vps.statusMessage ||
                      'Your server is rebuilding with a clean OS image and new admin credentials. Status updates automatically every 5 seconds.'}
                  </p>
                </div>
              </div>
            )}

            {vps.status === 'SUSPENDED' && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-900 dark:border-red-500/35 dark:bg-red-500/10 dark:text-red-200">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                  <div className="space-y-1">
                    <div className="font-semibold">Server Suspended — Payment Failed</div>
                    <p className="leading-relaxed">
                      {vps.lastChargeError ||
                        vps.statusMessage ||
                        'Automatic monthly renewal could not be collected on your saved card. Update your payment method to restore service and avoid permanent termination.'}
                    </p>
                    {vps.suspendedAt && (
                      <div className="text-[11px] opacity-80">
                        Suspended on {formatDateTime(vps.suspendedAt)}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link href="/dashboard/payment-settings">
                    <Button size="sm" variant="danger">
                      <Wallet className="h-3.5 w-3.5" /> Update Payment Method
                    </Button>
                  </Link>
                  <Link href="/dashboard/support">
                    <Button size="sm" variant="outline">
                      Contact Support
                    </Button>
                  </Link>
                </div>
              </div>
            )}

            {vps.status === 'FAILED' && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-900 dark:border-red-500/35 dark:bg-red-500/10 dark:text-red-200">
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                  <div className="space-y-1">
                    <div className="font-semibold">Provisioning Failed</div>
                    <p className="leading-relaxed">
                      {vps.statusMessage ||
                        'An unexpected infrastructure error prevented this server from finishing deployment. Our engineering team has been alerted — reach out to support for immediate assistance or a retry.'}
                    </p>
                  </div>
                </div>
                <Link href="/dashboard/support">
                  <Button size="sm" variant="outline">
                    Open Support Ticket
                  </Button>
                </Link>
              </div>
            )}

            {vps.status === 'CANCELED' && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-300 bg-slate-100/80 p-4 text-xs text-slate-700 dark:border-[#24344B] dark:bg-[#101D30] dark:text-[#C5D0E0]">
                <div className="flex items-start gap-3">
                  <Power className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">Server Terminated</div>
                    <p>
                      This virtual server has been permanently canceled and all compute, IP, and storage resources have been released. No further monthly charges will occur.
                    </p>
                  </div>
                </div>
                <Link href="/dashboard/vps/new">
                  <Button size="sm">Deploy New Server</Button>
                </Link>
              </div>
            )}

            {vps.trial?.active && vps.status !== 'CANCELED' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/50 bg-emerald-50 p-3.5 text-xs text-emerald-950 dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-100">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <div className="font-semibold">
                      Free Trial Server — $0.00 until {formatDateTime(vps.trial.endsAt ?? vps.currentPeriodEnd)}
                    </div>
                    <p className="mt-0.5 text-[11px] opacity-90">
                      When your Free Trial ends, your default saved card will be billed{' '}
                      <strong>
                        {formatUsd(vps.priceCents, { showCents: true })}/{vps.interval === 'ANNUAL' ? 'yr' : 'mo'} USD
                      </strong>{' '}
                      automatically to keep this server online. Cancel anytime before then if you do not wish to continue.
                    </p>
                  </div>
                </div>
                <Link href="/dashboard/payment-settings">
                  <Button size="sm" variant="outline">
                    Payment Settings →
                  </Button>
                </Link>
              </div>
            )}

            {vps.pastDueSince && vps.status === 'ACTIVE' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    A recent renewal charge failed{vps.lastChargeError ? ` (${vps.lastChargeError})` : ''}. Update your card to prevent service suspension.
                  </span>
                </div>
                <Link href="/dashboard/payment-settings">
                  <Button size="sm" variant="outline">
                    Payment Settings →
                  </Button>
                </Link>
              </div>
            )}

            {vps.cancelAtPeriodEnd && vps.status !== 'CANCELED' && (
              <div className="flex items-center gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200">
                <CalendarClock className="h-4 w-4 shrink-0" />
                <span>
                  Scheduled for cancellation at the end of the billing period ({formatDateTime(vps.currentPeriodEnd)}). Data will be removed after that date.
                </span>
              </div>
            )}

            {/* ───────────── PENDING_PAYMENT ORDER SUMMARY CARD ───────────── */}
            {vps.status === 'PENDING_PAYMENT' && (
              <Card className="border-amber-300 bg-amber-50/40 dark:border-amber-500/35 dark:bg-amber-500/[0.06]">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle>Complete Payment to Deploy</CardTitle>
                      <CardDescription>
                        Your server order is reserved. Complete card checkout to begin automated provisioning immediately.
                      </CardDescription>
                    </div>
                    <Badge tone="amber">Awaiting Payment</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-[#24344B] dark:bg-[#08111F]">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">Plan</div>
                      <div className="mt-1 font-semibold text-slate-900 dark:text-white">{vps.plan.name}</div>
                      <div className="font-mono text-[11px] text-slate-500">{planSpecLine(vps.plan)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">Operating System</div>
                      <div className="mt-1 font-semibold text-slate-900 dark:text-white">{vps.os.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {isWindows ? 'Windows · RDP (3389)' : 'Linux · SSH (22)'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">Region</div>
                      <div className="mt-1 font-semibold text-slate-900 dark:text-white">{vps.region.name}</div>
                      <div className="font-mono text-[11px] text-slate-500">{vps.region.code}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">Amount Due</div>
                      <div className="mt-1 font-mono text-lg font-bold text-slate-900 dark:text-white">
                        {formatUsd(getPendingTotalCents(vps), { showCents: true })}
                        <span className="text-xs font-normal text-slate-500">/{vps.interval === 'ANNUAL' ? 'yr' : 'mo'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Ask whether client wants to add $1/mo Automated Cloud Backup before paying */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3.5 dark:border-[#24344B] dark:bg-[#08111F]">
                    <div className="flex items-start gap-2.5">
                      <ShieldCheck className={`mt-0.5 h-4 w-4 shrink-0 ${vps.backup?.enabled ? 'text-emerald-500' : 'text-[#3978F6]'}`} />
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          Add Automated Cloud Backup? (+{formatUsd(vps.interval === 'ANNUAL' ? VPS_BACKUP_ADDON_PRICE_CENTS * 12 : VPS_BACKUP_ADDON_PRICE_CENTS, { showCents: true })}/{vps.interval === 'ANNUAL' ? 'yr' : 'mo'})
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                          Daily automated full-disk backups &amp; off-site snapshots for {formatUsd(VPS_BACKUP_ADDON_PRICE_CENTS, { showCents: true })}/mo.
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant={vps.backup?.enabled ? 'primary' : 'outline'}
                        loading={togglingDraftBackup}
                        onClick={() => void handleToggleDraftBackup(!vps.backup?.enabled)}
                      >
                        {vps.backup?.enabled ? 'Backup Added (Remove)' : 'Yes, Add Backup (+$1/mo)'}
                      </Button>
                    </div>
                  </div>

                  {billing && !billing.billingConfigured && (
                    <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-100/70 px-3 py-2 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>Card checkout is not configured on this environment yet.</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    <Button
                      disabled={!billing?.billingConfigured || !billing?.paypalClientId}
                      onClick={openPayNowModal}
                    >
                      <CreditCard className="h-4 w-4" />
                      Pay Now — {formatUsd(getPendingTotalCents(vps), { showCents: true })} USD
                    </Button>
                    <Button variant="outline" onClick={() => setDiscardOpen(true)}>
                      <Trash2 className="h-3.5 w-3.5 text-red-500" /> Discard Order
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* ───────────── SPECS TILES ───────────── */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-[#A8B3C5]">
                    <Cpu className="h-3.5 w-3.5 text-[#3978F6]" /> Compute
                  </div>
                  <div className="mt-1.5 font-mono text-lg font-semibold text-slate-900 dark:text-white">
                    {vps.plan.vcpu} vCPU
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">{vps.plan.name}</div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-[#A8B3C5]">
                    <Server className="h-3.5 w-3.5 text-[#3978F6]" /> Memory
                  </div>
                  <div className="mt-1.5 font-mono text-lg font-semibold text-slate-900 dark:text-white">
                    {formatRam(vps.plan.ramMb)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">Dedicated RAM</div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-[#A8B3C5]">
                    <HardDrive className="h-3.5 w-3.5 text-[#3978F6]" /> NVMe / SSD
                  </div>
                  <div className="mt-1.5 font-mono text-lg font-semibold text-slate-900 dark:text-white">
                    {formatStorage(vps.plan.diskGb)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">Primary disk</div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-[#A8B3C5]">
                    <Wifi className="h-3.5 w-3.5 text-[#3978F6]" /> Bandwidth
                  </div>
                  <div className="mt-1.5 font-mono text-lg font-semibold text-slate-900 dark:text-white">
                    {formatBandwidth(vps.plan.bandwidthGb)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">Monthly transfer</div>
                </CardContent>
              </Card>
            </div>

            {/* ───────────── MAIN DETAIL CARDS ───────────── */}
            <div className="grid gap-5 lg:grid-cols-12">
              {/* Connection & Credentials Card */}
              <Card className="lg:col-span-7">
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      {isWindows ? (
                        <Monitor className="h-4 w-4 text-[#3978F6]" />
                      ) : (
                        <Terminal className="h-4 w-4 text-emerald-500" />
                      )}
                      <span>Connection &amp; Credentials</span>
                    </CardTitle>
                    <CardDescription>
                      {isWindows
                        ? 'Connect via Windows Remote Desktop (RDP / mstsc).'
                        : 'Connect securely over SSH using your terminal client.'}
                    </CardDescription>
                  </div>
                  <Badge tone={isWindows ? 'blue' : 'green'}>
                    {isWindows ? `RDP · ${vps.connectPort}` : `SSH · ${vps.connectPort}`}
                  </Badge>
                </CardHeader>

                <CardContent className="space-y-4 text-xs">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">IPv4 Address</div>
                      <div className="mt-1 flex items-center justify-between gap-1">
                        <span className="truncate font-mono font-semibold text-slate-900 dark:text-white">
                          {vps.mainIp ?? (transitioning ? 'Assigning…' : 'Not assigned')}
                        </span>
                        {vps.mainIp && (
                          <button
                            type="button"
                            onClick={() => void copyValue('ip', vps.mainIp!, 'IP address')}
                            aria-label="Copy IP address"
                            className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-[#16263E] dark:hover:text-white"
                          >
                            {copiedKey === 'ip' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">Username</div>
                      <div className="mt-1 flex items-center justify-between gap-1">
                        <span className="truncate font-mono font-semibold text-slate-900 dark:text-white">
                          {defaultUsername}
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyValue('user', defaultUsername, 'Username')}
                          aria-label="Copy username"
                          className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-900 dark:hover:bg-[#16263E] dark:hover:text-white"
                        >
                          {copiedKey === 'user' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">Port &amp; Region</div>
                      <div className="mt-1 font-mono font-semibold text-slate-900 dark:text-white">
                        {vps.connectPort} · {vps.region.code}
                      </div>
                      <div className="truncate text-[10px] text-slate-500 dark:text-[#A8B3C5]">{vps.region.name}</div>
                    </div>
                  </div>

                  {/* Connect Command Box */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                      {isWindows ? 'Remote Desktop Address (mstsc)' : 'SSH Connect Command'}
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-950 px-3.5 py-2.5 font-mono text-xs text-slate-100 dark:border-[#24344B] dark:bg-[#060D18]">
                      <span className="truncate">
                        {derivedConnectCommand ?? 'Will appear once IP address is assigned'}
                      </span>
                      {derivedConnectCommand && (
                        <button
                          type="button"
                          onClick={() => void copyValue('cmd', derivedConnectCommand, 'Connect command')}
                          aria-label="Copy connect command"
                          className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-800"
                        >
                          {copiedKey === 'cmd' ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-400" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Copy
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    {isWindows && vps.mainIp && (
                      <p className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                        Tip: Press <kbd className="rounded border border-slate-300 px-1 py-0.5 font-mono text-[10px] dark:border-[#24344B]">Win + R</kbd>, run <code className="font-mono">mstsc /v:{vps.mainIp}:{vps.connectPort}</code>, and sign in as <code className="font-mono">{defaultUsername}</code>.
                      </p>
                    )}
                  </div>

                  {/* Admin Password Reveal Box */}
                  <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-[#24344B]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">Initial Admin Password</div>
                        <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                          Fetched on demand and cleared when you leave this page.
                        </div>
                      </div>
                      {!credentials ? (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={loadingCreds}
                          disabled={!canRevealCredentials}
                          onClick={() => void handleRevealCredentials()}
                        >
                          <KeyRound className="h-3.5 w-3.5" /> Reveal Credentials
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setCredentials(null);
                            setShowPassword(false);
                          }}
                        >
                          <EyeOff className="h-3.5 w-3.5" /> Hide &amp; Clear
                        </Button>
                      )}
                    </div>

                    {credentials && (
                      <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-[#24344B] dark:bg-[#08111F]">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1 font-mono text-xs text-slate-900 dark:text-white break-all">
                            {credentials.password
                              ? showPassword
                                ? credentials.password
                                : '••••••••••••••••••••'
                              : 'Password not available (configure via SSH key or console).'}
                          </div>
                          {credentials.password && (
                            <div className="flex shrink-0 items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setShowPassword((v) => !v)}
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                              >
                                {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                {showPassword ? 'Hide' : 'Show'}
                              </Button>
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => void copyValue('pw', credentials.password!, 'Password')}
                                aria-label="Copy password"
                              >
                                {copiedKey === 'pw' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                Copy
                              </Button>
                            </div>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                          {isWindows
                            ? 'Change the Administrator password after your first Remote Desktop login.'
                            : 'For best security, change the root password or add an SSH public key after logging in.'}
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Right Column: Power Controls + Billing */}
              <div className="space-y-5 lg:col-span-5">
                {/* Power & OS Controls */}
                {showOperations && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Power className="h-4 w-4 text-[#3978F6]" />
                        <span>Power &amp; OS Controls</span>
                      </CardTitle>
                      <CardDescription>
                        Manage power state or reinstall the operating system image.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-2 gap-2.5">
                        <Button
                          size="sm"
                          variant="outline"
                          loading={actionLoading === 'start'}
                          disabled={transitioning || actionLoading !== null || vps.status !== 'STOPPED'}
                          onClick={() => void runPowerAction('start')}
                        >
                          <Play className="h-3.5 w-3.5 text-emerald-500" /> Start
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          loading={actionLoading === 'stop'}
                          disabled={transitioning || actionLoading !== null || vps.status !== 'ACTIVE'}
                          onClick={() => setConfirmAction('stop')}
                        >
                          <Power className="h-3.5 w-3.5 text-amber-500" /> Stop
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          loading={actionLoading === 'reboot'}
                          disabled={transitioning || actionLoading !== null || vps.status !== 'ACTIVE'}
                          onClick={() => setConfirmAction('reboot')}
                        >
                          <RefreshCw className="h-3.5 w-3.5 text-[#3978F6]" /> Reboot
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          loading={actionLoading === 'reinstall'}
                          disabled={
                            transitioning ||
                            actionLoading !== null ||
                            (vps.status !== 'ACTIVE' && vps.status !== 'STOPPED')
                          }
                          onClick={() => {
                            setReinstallUsername((vps.adminUsername || 'administrator').toLowerCase());
                            setReinstallPassword('');
                            setShowReinstallPassword(false);
                            setConfirmAction('reinstall');
                          }}
                        >
                          <RotateCcw className="h-3.5 w-3.5 text-red-500" /> Reinstall OS
                        </Button>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                        Note: Stopped servers retain their IP address and SSD data, so monthly billing continues while stopped.
                      </p>
                    </CardContent>
                  </Card>
                )}

                {/* Billing & Lifecycle Card */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-[#3978F6]" />
                      <span>Billing &amp; Lifecycle</span>
                    </CardTitle>
                    <CardDescription>
                      {vps.interval === 'ANNUAL' ? 'Yearly' : 'Monthly'} USD billing, backup protection, auto-renewal, and server cancellation controls.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4 text-xs">
                    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-[#24344B] dark:bg-[#08111F]">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-[#A8B3C5]">
                          {vps.interval === 'ANNUAL' ? 'Yearly Rate (12 Mos)' : 'Monthly Rate'}
                        </span>
                        <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white">
                          {formatUsd(vps.priceCents, { showCents: true })} / {vps.interval === 'ANNUAL' ? 'yr' : 'mo'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-[#A8B3C5]">Backup Protection</span>
                        {vps.backup?.enabled ? (
                          <Link
                            href="/dashboard/backups"
                            className="inline-flex items-center gap-1.5 font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Active ({formatUsd(vps.backup.priceCents, { showCents: true })}/mo)
                          </Link>
                        ) : ['ACTIVE', 'STOPPED', 'PROVISIONING', 'REINSTALLING'].includes(vps.status) ? (
                          <Link
                            href={`/dashboard/backups?vps=${encodeURIComponent(vps.id)}`}
                            className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]"
                          >
                            Add Backup ($1/mo) →
                          </Link>
                        ) : (
                          <span className="text-slate-400">Not enabled</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-[#A8B3C5]">Current Period Start</span>
                        <span className="text-slate-900 dark:text-slate-200">
                          {formatDateTime(vps.currentPeriodStart)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-[#A8B3C5]">
                          {vps.trial?.active
                            ? 'Trial Ends (Auto-Bills)'
                            : vps.cancelAtPeriodEnd
                              ? 'Scheduled End Date'
                              : 'Next Renewal'}
                        </span>
                        <span className="font-medium text-slate-900 dark:text-white">
                          {vps.status === 'CANCELED'
                            ? 'Ended'
                            : formatDateTime(vps.trial?.active ? vps.trial.endsAt ?? vps.currentPeriodEnd : vps.currentPeriodEnd)}
                        </span>
                      </div>
                    </div>

                    {/* Auto-Renew Toggle */}
                    {vps.status !== 'CANCELED' && vps.status !== 'PENDING_PAYMENT' && vps.status !== 'FAILED' && (
                      <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3.5 py-3 dark:border-[#24344B]">
                        <div>
                          <div className="font-medium text-slate-900 dark:text-white">
                            Auto-Renew {vps.interval === 'ANNUAL' ? 'Yearly' : 'Monthly'}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                            {vps.cancelAtPeriodEnd
                              ? 'Disabled while cancellation at period end is active'
                              : vps.autoRenew
                                ? 'Charges your default saved card automatically'
                                : 'Auto-renewal is turned off'}
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={vps.autoRenew}
                          aria-label="Toggle automatic monthly renewal"
                          disabled={togglingAutoRenew || vps.cancelAtPeriodEnd}
                          onClick={() => void handleToggleAutoRenew()}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3978F6] disabled:cursor-not-allowed disabled:opacity-50 ${
                            vps.autoRenew && !vps.cancelAtPeriodEnd
                              ? 'bg-[#3978F6]'
                              : 'bg-slate-300 dark:bg-[#24344B]'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                              vps.autoRenew && !vps.cancelAtPeriodEnd ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 dark:text-[#A8B3C5]">Need to change your billing card?</span>
                      <Link
                        href="/dashboard/payment-settings"
                        className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]"
                      >
                        Payment Settings →
                      </Link>
                    </div>

                    {/* Cancellation & Termination Actions */}
                    {vps.status !== 'CANCELED' && vps.status !== 'PENDING_PAYMENT' && (
                      <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-3.5 dark:border-[#24344B]">
                        {!vps.cancelAtPeriodEnd && vps.status !== 'FAILED' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setCancelPeriodEndOpen(true)}
                          >
                            Cancel at Period End
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setTerminateOpen(true)}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Terminate Now
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Metadata Footer Card */}
                <Card>
                  <CardContent className="flex flex-wrap items-center justify-between gap-2 p-4 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    <span className="inline-flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5" />
                      Created {formatDateTime(vps.createdAt)}
                    </span>
                    <span className="font-mono">ID: {vps.id}</span>
                  </CardContent>
                </Card>
              </div>
            </div>
          </>
        ) : null}
      </div>

      {/* ───────────── STOP / REBOOT / REINSTALL CONFIRMATION MODAL ───────────── */}
      <Modal
        open={Boolean(confirmAction)}
        onClose={() => {
          if (!actionLoading) setConfirmAction(null);
        }}
        title={
          confirmAction === 'stop'
            ? `Stop ${vps?.label ?? 'server'}?`
            : confirmAction === 'reboot'
              ? `Reboot ${vps?.label ?? 'server'}?`
              : `Reinstall OS on ${vps?.label ?? 'server'}?`
        }
        description={
          confirmAction === 'stop'
            ? 'Shut down the operating system and power off this virtual server.'
            : confirmAction === 'reboot'
              ? 'Restart the virtual server. Active SSH/RDP sessions and running services will briefly disconnect.'
              : 'Reinstall a fresh operating system image onto this server.'
        }
        maxWidthClassName="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmAction(null)} disabled={Boolean(actionLoading)}>
              Cancel
            </Button>
            {confirmAction && (
              <Button
                variant={confirmAction === 'reinstall' ? 'danger' : 'primary'}
                loading={actionLoading === confirmAction}
                onClick={() => void runPowerAction(confirmAction)}
              >
                {confirmAction === 'stop'
                  ? 'Confirm Stop'
                  : confirmAction === 'reboot'
                    ? 'Confirm Reboot'
                    : 'Wipe & Reinstall OS'}
              </Button>
            )}
          </>
        }
      >
        {confirmAction === 'stop' && (
          <div className="space-y-3 text-xs text-slate-600 dark:text-[#A8B3C5]">
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Stopping <strong>{vps?.label}</strong> immediately powers off the instance and interrupts any active applications or connections. Monthly billing continues while resources remain reserved.
              </span>
            </div>
          </div>
        )}
        {confirmAction === 'reboot' && (
          <div className="text-xs text-slate-600 dark:text-[#A8B3C5]">
            <strong>{vps?.label}</strong> will restart immediately and usually returns online within 30–60 seconds.
          </div>
        )}
        {confirmAction === 'reinstall' && (
          <div className="space-y-3 text-xs">
            <div className="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 p-3 text-red-900 dark:border-red-500/35 dark:bg-red-500/10 dark:text-red-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1">
                <div className="font-semibold">Warning: This WIPES ALL DATA permanently</div>
                <p>
                  Reinstalling completely formats the disk on <strong>{vps?.label}</strong>, permanently erasing all files, databases, configurations, and SSH keys, and installs a fresh copy of{' '}
                  <strong>{vps?.os.name}</strong>.
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div className="space-y-1.5">
                <label htmlFor="reinstall-username" className="block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                  Username
                </label>
                <Input
                  id="reinstall-username"
                  value={reinstallUsername}
                  onChange={(e) => setReinstallUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                  maxLength={32}
                  placeholder="administrator"
                  className="font-mono text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reinstall-root-password" className="block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                  New Password (Optional)
                </label>
                <div className="relative">
                  <Input
                    id="reinstall-root-password"
                    type={showReinstallPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    maxLength={64}
                    value={reinstallPassword}
                    onChange={(e) => setReinstallPassword(e.target.value)}
                    placeholder="Leave blank to auto-generate a strong password"
                    className="pr-9 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowReinstallPassword((v) => !v)}
                    aria-label={showReinstallPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    {showReinstallPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  If provided, use 10+ characters with uppercase, lowercase, a number, and a symbol (no spaces).
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* ───────────── CANCEL AT PERIOD END CONFIRMATION MODAL ───────────── */}
      <Modal
        open={cancelPeriodEndOpen}
        onClose={() => {
          if (!cancelingPeriodEnd) setCancelPeriodEndOpen(false);
        }}
        title={`Cancel ${vps?.label ?? 'server'} at period end?`}
        description="Your server stays online through the end of the current paid period, then terminates automatically."
        maxWidthClassName="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setCancelPeriodEndOpen(false)} disabled={cancelingPeriodEnd}>
              Keep Server
            </Button>
            <Button variant="danger" loading={cancelingPeriodEnd} onClick={() => void handleCancelAtPeriodEnd()}>
              Confirm Cancellation
            </Button>
          </>
        }
      >
        <div className="space-y-2.5 text-xs text-slate-600 dark:text-[#A8B3C5]">
          <p>
            Auto-renewal will be disabled and <strong>{vps?.label}</strong> will remain accessible until{' '}
            <strong className="text-slate-900 dark:text-white">{formatDateTime(vps?.currentPeriodEnd ?? null)}</strong>.
          </p>
          <p>
            Be sure to back up any important files before the billing period ends, as all server data will be permanently deleted upon termination.
          </p>
        </div>
      </Modal>

      {/* ───────────── TERMINATE NOW (TYPED CONFIRMATION) ───────────── */}
      <ConfirmDestructiveModal
        open={terminateOpen}
        onClose={() => {
          if (!terminating) setTerminateOpen(false);
        }}
        title={`Terminate ${vps?.label ?? 'server'} immediately`}
        warning="This immediately destroys the virtual server, releases its IP address, and permanently wipes all disks and data. This action cannot be undone."
        expectedValue={(vps?.label ?? '').trim()}
        confirmLabel="Terminate Server Now"
        loading={terminating}
        onConfirm={handleTerminateNow}
      />

      {/* ───────────── DISCARD PENDING ORDER MODAL ───────────── */}
      <Modal
        open={discardOpen}
        onClose={() => {
          if (!discarding) setDiscardOpen(false);
        }}
        title="Discard pending server order?"
        description="This removes the unpaid draft order. No payment was collected."
        maxWidthClassName="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setDiscardOpen(false)} disabled={discarding}>
              Keep Order
            </Button>
            <Button variant="danger" loading={discarding} onClick={() => void handleDiscardPending()}>
              <Trash2 className="h-3.5 w-3.5" /> Discard Order
            </Button>
          </>
        }
      >
        <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
          Are you sure you want to remove draft order <strong className="text-slate-900 dark:text-white">{vps?.label}</strong>? You can create a new server configuration anytime.
        </p>
      </Modal>

      {/* ───────────── CHECKOUT MODAL FOR PENDING_PAYMENT ───────────── */}
      {billing?.paypalClientId && (
        <PayPalCardCheckoutModal
          open={Boolean(checkoutPlan)}
          onClose={() => setCheckoutPlan(null)}
          clientId={billing.paypalClientId}
          mode={billing.paypalMode === 'live' ? 'live' : 'sandbox'}
          plan={checkoutPlan}
          customerEmail={billing.billingEmail ?? user?.email}
          organizationName={activeOrg?.name}
          defaultPaymentMethod={billing.defaultPaymentMethod}
          onSuccess={(res) => {
            const cardNote =
              res.cardBrand && res.cardLastDigits ? ` (${res.cardBrand} •••• ${res.cardLastDigits})` : '';
            notify({
              tone: 'success',
              title: 'Payment confirmed — deploying server',
              description: `Charged ${formatUsd(res.amountCents, { showCents: true })} USD${cardNote}. Provisioning has started on Database Orbit Cloud.`,
            });
            setCheckoutPlan(null);
            if (res.vps) {
              setVps(res.vps);
            }
            void load({ silent: true });
          }}
        />
      )}
    </DashboardShell>
  );
}
