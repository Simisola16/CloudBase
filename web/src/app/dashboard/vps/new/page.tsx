'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Cpu,
  CreditCard,
  Eye,
  EyeOff,
  Globe,
  HardDrive,
  KeyRound,
  Monitor,
  RefreshCw,
  Server,
  ShieldCheck,
  Terminal,
  Wifi,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  Input,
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
  formatBandwidth,
  formatRam,
  formatStorage,
  planSpecLine,
  type VpsCatalogDto,
  type VpsInstanceDto,
  type VpsOsDto,
  type VpsOsFamily,
  type VpsPlanDto,
  type VpsRegionDto,
} from '../../../../lib/vps-types';

interface BillingMetaResponse {
  billingConfigured?: boolean;
  paypalClientId?: string | null;
  paypalMode?: 'sandbox' | 'live';
  defaultPaymentMethod?: DefaultCardSummary | null;
  billingEmail?: string | null;
}

type CreatedVpsOrder = VpsInstanceDto & { amountCents?: number };

function generateClientStrongPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#%^&*-_+=';
  const all = upper + lower + digits + symbols;
  const arr = new Uint32Array(16);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 100000);
  }
  const chars = [
    upper[arr[0] % upper.length],
    lower[arr[1] % lower.length],
    digits[arr[2] % digits.length],
    symbols[arr[3] % symbols.length],
  ];
  for (let i = 4; i < 16; i++) chars.push(all[arr[i] % all.length]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = arr[i % arr.length] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function getPasswordChecks(pw: string, confirm: string) {
  return {
    minLen: pw.length >= 10 && pw.length <= 64,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    number: /\d/.test(pw),
    symbol: /[^A-Za-z0-9]/.test(pw),
    noSpaces: !/\s/.test(pw) && /^[\x21-\x7E]*$/.test(pw),
    matches: pw.length > 0 && pw === confirm,
  };
}

export default function DeployVpsPage() {
  const router = useRouter();
  const { activeOrg, user } = useAuth();
  const { notify } = useToast();

  const [catalog, setCatalog] = useState<VpsCatalogDto | null>(null);
  const [billing, setBilling] = useState<BillingMetaResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [osFamily, setOsFamily] = useState<VpsOsFamily>('LINUX');
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const [includeBackup, setIncludeBackup] = useState<boolean>(false);
  const [selectedPlanCode, setSelectedPlanCode] = useState<string>('');
  const [selectedOsCode, setSelectedOsCode] = useState<string>('');
  const [selectedRegionCode, setSelectedRegionCode] = useState<string>('');
  const [serverLabel, setServerLabel] = useState<string>('');
  const [adminUsername, setAdminUsername] = useState<string>('administrator');
  const [rootPassword, setRootPassword] = useState<string>('');
  const [confirmRootPassword, setConfirmRootPassword] = useState<string>('');
  const [showRootPassword, setShowRootPassword] = useState(false);

  const [creatingOrder, setCreatingOrder] = useState(false);
  const [draftOrder, setDraftOrder] = useState<{ fingerprint: string; order: CreatedVpsOrder } | null>(null);
  const [checkoutPlan, setCheckoutPlan] = useState<CheckoutPlanSelection | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cat, bill] = await Promise.all([
        apiRequest<VpsCatalogDto>('/vps/catalog'),
        apiRequest<BillingMetaResponse>('/billing/subscription').catch(() => null),
      ]);
      setCatalog(cat);
      setBilling(bill);
    } catch (err) {
      setError((err as Error).message || 'Unable to load virtual server catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeOrg) {
      void load();
    }
  }, [activeOrg?.id, load]);

  // Preload encrypted payment SDK early so checkout opens immediately on Step 3
  useEffect(() => {
    if (billing?.paypalClientId) {
      preloadPayPalCheckout(
        billing.paypalClientId,
        billing.paypalMode === 'live' ? 'live' : 'sandbox',
        'capture',
        { backgroundPreload: true },
      ).catch(() => {});
    }
  }, [billing?.paypalClientId, billing?.paypalMode]);

  // Initialize selections & honor ?plan=<code>&os=<code> query params via window.location.search
  useEffect(() => {
    if (!catalog) return;

    const params =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
    const planParam = params.get('plan')?.trim() || '';
    const osParam = params.get('os')?.trim() || '';

    let initialFamily: VpsOsFamily = 'LINUX';
    let initialOs: VpsOsDto | undefined;

    if (osParam) {
      const matchedOs = catalog.operatingSystems.find(
        (o) => o.code.toLowerCase() === osParam.toLowerCase(),
      );
      if (matchedOs) {
        initialOs = matchedOs;
        initialFamily = matchedOs.family;
      } else if (osParam.toLowerCase() === 'windows') {
        initialFamily = 'WINDOWS';
        initialOs = catalog.operatingSystems.find((o) => o.family === 'WINDOWS');
      } else if (osParam.toLowerCase() === 'linux') {
        initialFamily = 'LINUX';
        initialOs = catalog.operatingSystems.find((o) => o.family === 'LINUX');
      }
    }

    if (!initialOs) {
      initialOs =
        catalog.operatingSystems.find((o) => o.family === initialFamily) ??
        catalog.operatingSystems[0];
      if (initialOs) initialFamily = initialOs.family;
    }

    const eligiblePlans =
      initialFamily === 'WINDOWS'
        ? catalog.plans.filter((p) => p.windowsMonthlyPriceCents !== null)
        : catalog.plans;

    let initialPlan: VpsPlanDto | undefined;
    if (planParam) {
      initialPlan = eligiblePlans.find((p) => p.code.toLowerCase() === planParam.toLowerCase());
      // If user requested a specific plan without specifying Windows, allow it under Linux
      if (!initialPlan && !osParam) {
        initialPlan = catalog.plans.find((p) => p.code.toLowerCase() === planParam.toLowerCase());
      }
    }
    if (!initialPlan) {
      initialPlan = eligiblePlans[0] ?? catalog.plans[0];
    }

    setOsFamily(initialFamily);
    setSelectedPlanCode(initialPlan?.code ?? '');
    setSelectedOsCode(initialOs?.code ?? '');
    setSelectedRegionCode(catalog.regions[0]?.code ?? '');
  }, [catalog]);

  const visiblePlans = useMemo(() => {
    if (!catalog) return [];
    return osFamily === 'WINDOWS'
      ? catalog.plans.filter((p) => p.windowsMonthlyPriceCents !== null)
      : catalog.plans;
  }, [catalog, osFamily]);

  const linuxOsList = useMemo(
    () => (catalog?.operatingSystems ?? []).filter((o) => o.family === 'LINUX'),
    [catalog],
  );
  const windowsOsList = useMemo(
    () => (catalog?.operatingSystems ?? []).filter((o) => o.family === 'WINDOWS'),
    [catalog],
  );

  const regionsByContinent = useMemo(() => {
    const groups: Array<{ continent: string; regions: VpsRegionDto[] }> = [];
    const map = new Map<string, VpsRegionDto[]>();
    for (const r of catalog?.regions ?? []) {
      const key = r.continent || 'Other Regions';
      const existing = map.get(key);
      if (existing) {
        existing.push(r);
      } else {
        const list = [r];
        map.set(key, list);
        groups.push({ continent: key, regions: list });
      }
    }
    return groups;
  }, [catalog]);

  const selectedPlan = useMemo(
    () => catalog?.plans.find((p) => p.code === selectedPlanCode) ?? null,
    [catalog, selectedPlanCode],
  );
  const selectedOs = useMemo(
    () => catalog?.operatingSystems.find((o) => o.code === selectedOsCode) ?? null,
    [catalog, selectedOsCode],
  );
  const selectedRegion = useMemo(
    () => catalog?.regions.find((r) => r.code === selectedRegionCode) ?? null,
    [catalog, selectedRegionCode],
  );

  const handleToggleFamily = (nextFamily: VpsOsFamily) => {
    setOsFamily(nextFamily);
    if (!catalog) return;

    const nextEligiblePlans =
      nextFamily === 'WINDOWS'
        ? catalog.plans.filter((p) => p.windowsMonthlyPriceCents !== null)
        : catalog.plans;

    if (!nextEligiblePlans.some((p) => p.code === selectedPlanCode)) {
      setSelectedPlanCode(nextEligiblePlans[0]?.code ?? '');
    }

    const currentOs = catalog.operatingSystems.find((o) => o.code === selectedOsCode);
    if (!currentOs || currentOs.family !== nextFamily) {
      const firstMatchingOs = catalog.operatingSystems.find((o) => o.family === nextFamily);
      if (firstMatchingOs) setSelectedOsCode(firstMatchingOs.code);
    }
  };

  const handleSelectOs = (os: VpsOsDto) => {
    if (os.family === 'WINDOWS' && selectedPlan && selectedPlan.windowsMonthlyPriceCents === null) {
      return;
    }
    setSelectedOsCode(os.code);
    if (os.family !== osFamily) {
      setOsFamily(os.family);
    }
  };

  const activePriceCents = useMemo(() => {
    if (!selectedPlan) return 0;
    if (osFamily === 'WINDOWS') {
      return selectedPlan.windowsMonthlyPriceCents ?? selectedPlan.monthlyPriceCents;
    }
    return selectedPlan.monthlyPriceCents;
  }, [selectedPlan, osFamily]);

  const backupMonthlyCents = includeBackup ? VPS_BACKUP_ADDON_PRICE_CENTS : 0;
  const backupCycleCents = billingCycle === 'ANNUAL' ? backupMonthlyCents * 12 : backupMonthlyCents;
  const combinedMonthlyCents = activePriceCents + backupMonthlyCents;
  const yearlyPriceCents = combinedMonthlyCents * 12;
  const dueTodayCents = billingCycle === 'ANNUAL' ? yearlyPriceCents : combinedMonthlyCents;

  const normalizedUsername = adminUsername.trim().toLowerCase() || 'administrator';
  const usernameValid = /^[a-z][a-z0-9_-]{2,31}$/.test(normalizedUsername);

  const passwordChecks = useMemo(
    () => getPasswordChecks(rootPassword, confirmRootPassword),
    [rootPassword, confirmRootPassword],
  );

  const hasCustomPassword = rootPassword.length > 0 || confirmRootPassword.length > 0;
  const customPasswordValid =
    !hasCustomPassword ||
    (passwordChecks.minLen &&
      passwordChecks.upper &&
      passwordChecks.lower &&
      passwordChecks.number &&
      passwordChecks.symbol &&
      passwordChecks.noSpaces &&
      passwordChecks.matches);

  const canOrder = Boolean(
    catalog?.configured &&
      selectedPlan &&
      selectedOs &&
      selectedRegion &&
      usernameValid &&
      customPasswordValid &&
      (osFamily !== 'WINDOWS' || selectedPlan.windowsMonthlyPriceCents !== null),
  );

  const billingReady = Boolean(billing?.billingConfigured && billing?.paypalClientId);

  const openCheckoutForOrder = (order: CreatedVpsOrder) => {
    const amountCents = order.amountCents ?? order.priceCents;
    const isAnnual = order.interval === 'ANNUAL';
    const monthlyRate = isAnnual ? Math.round(amountCents / 12) : amountCents;
    const hasBackup = Boolean(order.backup?.enabled);
    setCheckoutPlan({
      code: order.plan.code,
      name: hasBackup ? `${order.plan.name} + Backup` : order.plan.name,
      interval: order.interval,
      amountCents,
      monthlyPriceCents: monthlyRate,
      description: `${order.os.name} in ${order.region.name}`,
      features: [
        planSpecLine(order.plan),
        `${formatBandwidth(order.plan.bandwidthGb)} bandwidth`,
        `OS: ${order.os.name}${order.os.family === 'WINDOWS' ? ' (Windows license included)' : ''}`,
        `Region: ${order.region.name}`,
        ...(hasBackup
          ? [
              `Automated Cloud Backup: ${formatUsd(VPS_BACKUP_ADDON_PRICE_CENTS, { showCents: true })}/mo (${formatUsd(VPS_BACKUP_ADDON_PRICE_CENTS * 12, { showCents: true })}/yr)`,
            ]
          : []),
        isAnnual
          ? `Yearly Billing: ${formatUsd(monthlyRate, { showCents: true })} × 12 = ${formatUsd(amountCents, { showCents: true })}/yr`
          : `Server: ${order.label}`,
      ],
      autoRenewRecommended: true,
      vps: { id: order.id },
    });
  };

  const handleContinueToPayment = async () => {
    if (!canOrder || !selectedPlan || !selectedOs || !selectedRegion) return;
    if (!billingReady) {
      notify({
        tone: 'error',
        title: 'Payment gateway unavailable',
        description: 'Card checkout is not configured on this environment yet.',
      });
      return;
    }

    const trimmedLabel = serverLabel.trim();
    const fingerprint = `${selectedPlan.code}|${selectedOs.code}|${selectedRegion.code}|${billingCycle}|${includeBackup ? 'bk1' : 'bk0'}|${trimmedLabel}|${normalizedUsername}|${rootPassword.length}:${rootPassword ? rootPassword.slice(0, 2) + rootPassword.slice(-2) : 'auto'}`;

    // Reuse existing unpaid draft if the user reopened checkout without modifying options
    if (draftOrder && draftOrder.fingerprint === fingerprint) {
      openCheckoutForOrder(draftOrder.order);
      return;
    }

    setCreatingOrder(true);
    try {
      const created = await apiRequest<CreatedVpsOrder>('/vps', {
        method: 'POST',
        body: {
          planCode: selectedPlan.code,
          osCode: selectedOs.code,
          region: selectedRegion.code,
          interval: billingCycle,
          includeBackup,
          username: normalizedUsername,
          ...(trimmedLabel ? { label: trimmedLabel } : {}),
          ...(rootPassword ? { rootPassword } : {}),
        },
      });
      setDraftOrder({ fingerprint, order: created });
      openCheckoutForOrder(created);
    } catch (err) {
      notify({
        tone: 'error',
        title: 'Could not create server order',
        description: (err as Error).message,
      });
    } finally {
      setCreatingOrder(false);
    }
  };

  const stepItems: Array<{ num: 1 | 2 | 3; label: string; detail: string }> = [
    { num: 1, label: 'Choose Plan', detail: selectedPlan ? selectedPlan.name : 'Sizing' },
    {
      num: 2,
      label: 'OS & Region',
      detail: selectedOs && selectedRegion ? `${selectedOs.name} · ${selectedRegion.code}` : 'Location',
    },
    {
      num: 3,
      label: 'Review & Pay',
      detail:
        activePriceCents > 0
          ? billingCycle === 'ANNUAL'
            ? `${formatUsd(yearlyPriceCents, { showCents: true })}/yr`
            : `${formatUsd(combinedMonthlyCents, { showCents: true })}/mo · ${formatUsd(yearlyPriceCents, { showCents: true })}/yr`
          : 'Summary',
    },
  ];

  const hasWindowsPlans = Boolean(catalog?.plans.some((p) => p.windowsMonthlyPriceCents !== null));

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/dashboard/vps"
            className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-[#3978F6] dark:text-[#A8B3C5] dark:hover:text-[#55A6FF]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Virtual Servers
          </Link>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                Deploy Virtual Server
              </h1>
              <Badge tone="blue">{billingCycle === 'ANNUAL' ? 'Yearly USD' : 'Monthly USD'}</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
              Configure your compute plan, operating system, and global region on Database Orbit Cloud. Provisioning starts automatically after payment.
            </p>
          </div>

          {selectedPlan && (
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-right dark:border-[#24344B] dark:bg-[#101D30]">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Estimated Total
              </div>
              <div className="font-mono text-lg font-bold text-slate-900 dark:text-white">
                {formatUsd(dueTodayCents, { showCents: true })}
                <span className="text-xs font-normal text-slate-500 dark:text-[#A8B3C5]">
                  {' '}/ {billingCycle === 'ANNUAL' ? 'yr' : 'mo'}
                </span>
              </div>
              <div className="font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                {billingCycle === 'ANNUAL'
                  ? `${formatUsd(combinedMonthlyCents, { showCents: true })} × 12 months`
                  : `Yearly: ${formatUsd(yearlyPriceCents, { showCents: true })} / yr`}
              </div>
            </div>
          )}
        </div>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-14 w-full" />
            <div className="grid gap-4 md:grid-cols-3">
              <Skeleton className="h-56 w-full" />
              <Skeleton className="h-56 w-full" />
              <Skeleton className="h-56 w-full" />
            </div>
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : catalog ? (
          <div className="space-y-6">
            {/* Unconfigured infrastructure notice */}
            {!catalog.configured && (
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="space-y-1">
                    <div className="font-semibold">Virtual Server Provisioning Coming Soon</div>
                    <p className="leading-relaxed">
                      Self-service virtual server deployment is currently being finalized on Database Orbit Cloud. You can preview plans and regions below, or reach out to our team for early dedicated capacity.
                    </p>
                  </div>
                </div>
                <Link href="/dashboard/support">
                  <Button size="sm" variant="outline">
                    Contact Support
                  </Button>
                </Link>
              </div>
            )}

            {/* Billing not configured warning */}
            {catalog.configured && billing && !billingReady && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Card payment processing is not configured on this server yet. Checkout will activate as soon as billing credentials are enabled.
                </span>
              </div>
            )}

            {/* 3-Step Indicator */}
            <nav aria-label="Order steps" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {stepItems.map((item) => {
                const isActive = step === item.num;
                const isDone = step > item.num;
                const disabled = item.num > 1 && !selectedPlan;
                return (
                  <button
                    key={item.num}
                    type="button"
                    disabled={disabled}
                    onClick={() => setStep(item.num)}
                    className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-colors ${
                      isActive
                        ? 'border-[#3978F6] bg-[#3978F6]/10 text-[#3978F6] dark:text-[#55A6FF]'
                        : isDone
                          ? 'border-emerald-500/40 bg-emerald-500/[0.06] text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-[#24344B] dark:bg-[#101D30] dark:text-[#A8B3C5]'
                    } disabled:opacity-50`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold ${
                          isActive
                            ? 'bg-[#3978F6] text-white'
                            : isDone
                              ? 'bg-emerald-500 text-white'
                              : 'bg-slate-100 text-slate-600 dark:bg-[#16263E] dark:text-[#A8B3C5]'
                        }`}
                      >
                        {isDone ? <Check className="h-3.5 w-3.5" /> : item.num}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold">{item.label}</div>
                        <div className="truncate text-[11px] opacity-80">{item.detail}</div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>

            {/* ───────────── STEP 1: CHOOSE PLAN ───────────── */}
            {step === 1 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                      1. Select Compute Size &amp; Platform
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-[#A8B3C5]">
                      Switch between Linux and Windows to view matching plans and monthly USD pricing.
                    </p>
                  </div>

                  {/* Linux vs Windows Toggle */}
                  <div
                    role="radiogroup"
                    aria-label="Operating system family"
                    className="inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-[#24344B] dark:bg-[#101D30]"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={osFamily === 'LINUX'}
                      onClick={() => handleToggleFamily('LINUX')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                        osFamily === 'LINUX'
                          ? 'bg-[#3978F6] text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white'
                      }`}
                    >
                      <Terminal className="h-3.5 w-3.5" /> Linux
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={osFamily === 'WINDOWS'}
                      disabled={!hasWindowsPlans}
                      onClick={() => handleToggleFamily('WINDOWS')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                        osFamily === 'WINDOWS'
                          ? 'bg-[#3978F6] text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white'
                      }`}
                    >
                      <Monitor className="h-3.5 w-3.5" /> Windows
                    </button>
                  </div>
                </div>

                {osFamily === 'WINDOWS' && (
                  <div className="rounded-lg border border-[#3978F6]/25 bg-[#3978F6]/[0.06] px-4 py-2.5 text-xs text-slate-700 dark:border-[#3978F6]/30 dark:bg-[#3978F6]/10 dark:text-slate-200">
                    Showing plans that support Windows Server (official Windows license included in the monthly price).
                  </div>
                )}

                {visiblePlans.length === 0 ? (
                  <Card>
                    <CardContent className="py-10 text-center text-xs text-slate-500 dark:text-[#A8B3C5]">
                      No plans are currently available for {osFamily === 'WINDOWS' ? 'Windows' : 'Linux'}.
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {visiblePlans.map((plan) => {
                      const isSelected = plan.code === selectedPlanCode;
                      const priceCents =
                        osFamily === 'WINDOWS'
                          ? (plan.windowsMonthlyPriceCents ?? plan.monthlyPriceCents)
                          : plan.monthlyPriceCents;
                      return (
                        <button
                          key={plan.code}
                          type="button"
                          onClick={() => setSelectedPlanCode(plan.code)}
                          aria-pressed={isSelected}
                          className={`group flex flex-col justify-between rounded-xl border p-5 text-left transition-all ${
                            isSelected
                              ? 'border-[#3978F6] bg-[#3978F6]/[0.06] ring-2 ring-[#3978F6]/25 dark:bg-[#3978F6]/10'
                              : 'border-slate-200 bg-white hover:border-[#3978F6]/60 dark:border-[#24344B] dark:bg-[#101D30]'
                          }`}
                        >
                          <div className="space-y-4">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-base font-semibold text-slate-900 dark:text-white">
                                  {plan.name}
                                </div>
                                {plan.description && (
                                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                                    {plan.description}
                                  </p>
                                )}
                              </div>
                              <span
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                  isSelected
                                    ? 'border-[#3978F6] bg-[#3978F6] text-white'
                                    : 'border-slate-300 dark:border-[#24344B]'
                                }`}
                              >
                                {isSelected && <Check className="h-3 w-3" />}
                              </span>
                            </div>

                            <div className="flex items-baseline gap-1">
                              <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                                {formatUsd(priceCents, { showCents: true })}
                              </span>
                              <span className="text-xs text-slate-500 dark:text-[#A8B3C5]">/ month</span>
                            </div>

                            <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-[#24344B] dark:bg-[#08111F]">
                              <div className="flex items-center gap-1.5">
                                <Cpu className="h-3.5 w-3.5 text-[#3978F6]" />
                                <span className="font-mono font-medium text-slate-900 dark:text-white">
                                  {plan.vcpu} vCPU
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Server className="h-3.5 w-3.5 text-[#3978F6]" />
                                <span className="font-mono font-medium text-slate-900 dark:text-white">
                                  {formatRam(plan.ramMb)} RAM
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <HardDrive className="h-3.5 w-3.5 text-[#3978F6]" />
                                <span className="font-mono font-medium text-slate-900 dark:text-white">
                                  {formatStorage(plan.diskGb)} SSD
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Wifi className="h-3.5 w-3.5 text-[#3978F6]" />
                                <span className="font-mono font-medium text-slate-900 dark:text-white">
                                  {formatBandwidth(plan.bandwidthGb)}
                                </span>
                              </div>
                            </div>

                            {plan.highlights.length > 0 && (
                              <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                                {plan.highlights.slice(0, 4).map((h) => (
                                  <li key={h} className="flex items-start gap-1.5">
                                    <Check className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />
                                    <span>{h}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-slate-200/80 pt-3 text-[11px] dark:border-[#24344B]">
                            <span className="text-slate-500 dark:text-[#A8B3C5]">
                              {osFamily === 'WINDOWS' ? 'Windows license included' : 'Linux · Full root SSH'}
                            </span>
                            <span className="font-semibold text-[#3978F6] dark:text-[#55A6FF]">
                              {isSelected ? 'Selected' : 'Select'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-[#24344B]">
                  <Button
                    disabled={!selectedPlan}
                    onClick={() => setStep(2)}
                  >
                    Continue to OS &amp; Region <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {/* ───────────── STEP 2: OS, REGION & NAME ───────────── */}
            {step === 2 && (
              <div className="space-y-6">
                {/* Operating System Selection */}
                <Card>
                  <CardHeader>
                    <CardTitle>2. Choose Operating System</CardTitle>
                    <CardDescription>
                      Select a Linux distribution (SSH access) or Windows Server image (Remote Desktop / RDP).
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    {/* Linux Group */}
                    {linuxOsList.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                          <Terminal className="h-3.5 w-3.5 text-emerald-500" />
                          <span>Linux Distributions</span>
                          <Badge tone="green" className="text-[10px]">SSH · Port 22</Badge>
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                          {linuxOsList.map((os) => {
                            const selected = os.code === selectedOsCode;
                            return (
                              <button
                                key={os.code}
                                type="button"
                                onClick={() => handleSelectOs(os)}
                                aria-pressed={selected}
                                className={`flex items-start justify-between gap-2 rounded-lg border p-3.5 text-left transition-colors ${
                                  selected
                                    ? 'border-[#3978F6] bg-[#3978F6]/10'
                                    : 'border-slate-200 hover:border-[#3978F6]/50 dark:border-[#24344B]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                                    {os.name}
                                  </div>
                                  {os.description && (
                                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                                      {os.description}
                                    </div>
                                  )}
                                </div>
                                {selected && <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3978F6]" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Windows Group */}
                    {windowsOsList.length > 0 && (
                      <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-[#24344B]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                            <Monitor className="h-3.5 w-3.5 text-[#3978F6]" />
                            <span>Windows Server</span>
                            <Badge tone="blue" className="text-[10px]">RDP · Port 3389</Badge>
                          </div>
                          {selectedPlan && selectedPlan.windowsMonthlyPriceCents === null && hasWindowsPlans && (
                            <button
                              type="button"
                              onClick={() => {
                                handleToggleFamily('WINDOWS');
                                setStep(1);
                              }}
                              className="text-[11px] font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]"
                            >
                              Switch to a Windows-compatible plan →
                            </button>
                          )}
                        </div>

                        {selectedPlan && selectedPlan.windowsMonthlyPriceCents === null && (
                          <p className="text-[11px] text-amber-700 dark:text-amber-300">
                            Your selected plan ({selectedPlan.name}) is Linux-only. Choose a Windows-compatible plan in Step 1 to deploy Windows Server.
                          </p>
                        )}

                        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                          {windowsOsList.map((os) => {
                            const selected = os.code === selectedOsCode;
                            const incompatible = Boolean(
                              selectedPlan && selectedPlan.windowsMonthlyPriceCents === null,
                            );
                            return (
                              <button
                                key={os.code}
                                type="button"
                                disabled={incompatible}
                                onClick={() => handleSelectOs(os)}
                                aria-pressed={selected}
                                className={`flex items-start justify-between gap-2 rounded-lg border p-3.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                                  selected
                                    ? 'border-[#3978F6] bg-[#3978F6]/10'
                                    : 'border-slate-200 hover:border-[#3978F6]/50 dark:border-[#24344B]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                                    {os.name}
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                                    {os.description ||
                                      (selectedPlan?.windowsMonthlyPriceCents != null
                                        ? `${formatUsd(selectedPlan.windowsMonthlyPriceCents, { showCents: true })}/mo incl. license`
                                        : 'Requires Windows-compatible plan')}
                                  </div>
                                </div>
                                {selected && <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3978F6]" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Region Selection Grouped by Continent */}
                <Card>
                  <CardHeader>
                    <CardTitle>Choose Datacenter Region</CardTitle>
                    <CardDescription>
                      Deploy close to your users or application databases for minimal network latency.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    {regionsByContinent.map((group) => (
                      <div key={group.continent} className="space-y-2.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                          <Globe className="h-3.5 w-3.5 text-[#3978F6]" />
                          <span>{group.continent}</span>
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                          {group.regions.map((region) => {
                            const selected = region.code === selectedRegionCode;
                            return (
                              <button
                                key={region.code}
                                type="button"
                                onClick={() => setSelectedRegionCode(region.code)}
                                aria-pressed={selected}
                                className={`flex items-center justify-between gap-2 rounded-lg border p-3 text-left transition-colors ${
                                  selected
                                    ? 'border-[#3978F6] bg-[#3978F6]/10'
                                    : 'border-slate-200 hover:border-[#3978F6]/50 dark:border-[#24344B]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                                    {region.name}
                                  </div>
                                  <div className="truncate text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                                    {region.country} · <span className="font-mono">{region.code}</span>
                                  </div>
                                </div>
                                {selected && <Check className="h-4 w-4 shrink-0 text-[#3978F6]" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                {/* Optional Server Name & Custom Root / Administrator Password */}
                <div className="grid gap-5 lg:grid-cols-2">
                  <Card>
                    <CardHeader>
                      <CardTitle>Server Name (Optional)</CardTitle>
                      <CardDescription>
                        Give this server a recognizable label in your dashboard, or leave blank to auto-generate one.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-1.5">
                        <label htmlFor="vps-server-label" className="block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                          Label / Hostname
                        </label>
                        <Input
                          id="vps-server-label"
                          value={serverLabel}
                          onChange={(e) => setServerLabel(e.target.value)}
                          maxLength={64}
                          placeholder={osFamily === 'WINDOWS' ? 'win-app-server-01' : 'prod-api-01'}
                        />
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <CardTitle className="flex items-center gap-1.5">
                            <KeyRound className="h-4 w-4 text-[#3978F6]" />
                            Server Login Credentials
                          </CardTitle>
                          <CardDescription>
                            Customize your server username (default: <code className="font-mono">administrator</code>) and password, or leave password blank to auto-generate.
                          </CardDescription>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const gen = generateClientStrongPassword();
                            setRootPassword(gen);
                            setConfirmRootPassword(gen);
                            setShowRootPassword(true);
                          }}
                        >
                          <RefreshCw className="h-3 w-3" /> Generate
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="space-y-1.5">
                        <label htmlFor="vps-admin-username" className="block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                          Username
                        </label>
                        <Input
                          id="vps-admin-username"
                          value={adminUsername}
                          onChange={(e) => setAdminUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                          maxLength={32}
                          placeholder="administrator"
                          className="font-mono text-xs"
                        />
                        {!usernameValid ? (
                          <p className="text-[11px] text-red-600 dark:text-red-400">
                            Must be 3–32 characters, start with a letter, and use only lowercase letters, numbers, hyphens, or underscores.
                          </p>
                        ) : (
                          <p className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                            Default is <code className="font-mono">administrator</code>. You can change it to any custom admin username.
                          </p>
                        )}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <label htmlFor="vps-root-password" className="block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                            Password
                          </label>
                          <div className="relative">
                            <Input
                              id="vps-root-password"
                              type={showRootPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              maxLength={64}
                              value={rootPassword}
                              onChange={(e) => setRootPassword(e.target.value)}
                              placeholder="Leave blank to auto-generate"
                              className="pr-9 font-mono text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => setShowRootPassword((v) => !v)}
                              aria-label={showRootPassword ? 'Hide password' : 'Show password'}
                              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              {showRootPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor="vps-confirm-password" className="block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                            Confirm Password
                          </label>
                          <Input
                            id="vps-confirm-password"
                            type={showRootPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            maxLength={64}
                            value={confirmRootPassword}
                            onChange={(e) => setConfirmRootPassword(e.target.value)}
                            placeholder="Re-enter password"
                            className="font-mono text-xs"
                          />
                        </div>
                      </div>

                      {hasCustomPassword ? (
                        <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] dark:border-[#24344B] dark:bg-[#08111F]">
                          {[
                            { ok: passwordChecks.minLen, label: '10–64 characters' },
                            { ok: passwordChecks.upper, label: 'Uppercase (A–Z)' },
                            { ok: passwordChecks.lower, label: 'Lowercase (a–z)' },
                            { ok: passwordChecks.number, label: 'Number (0–9)' },
                            { ok: passwordChecks.symbol, label: 'Symbol (!@#$…)' },
                            { ok: passwordChecks.noSpaces, label: 'No spaces / ASCII only' },
                            { ok: passwordChecks.matches, label: 'Passwords match' },
                          ].map((rule) => (
                            <div
                              key={rule.label}
                              className={`flex items-center gap-1.5 ${
                                rule.ok
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-500 dark:text-[#7E90AC]'
                              }`}
                            >
                              <CheckCircle2 className={`h-3 w-3 shrink-0 ${rule.ok ? 'opacity-100' : 'opacity-35'}`} />
                              <span>{rule.label}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                          Your password is encrypted with AES-256-GCM at rest and always revealable from your server console.
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </div>

                <div className="flex items-center justify-between border-t border-slate-200 pt-4 dark:border-[#24344B]">
                  <Button variant="outline" onClick={() => setStep(1)}>
                    <ArrowLeft className="h-4 w-4" /> Back to Plans
                  </Button>
                  <Button
                    disabled={!selectedPlan || !selectedOs || !selectedRegion || !usernameValid || !customPasswordValid}
                    onClick={() => setStep(3)}
                  >
                    Review Order <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {/* ───────────── STEP 3: ORDER SUMMARY & PAYMENT ───────────── */}
            {step === 3 && selectedPlan && selectedOs && selectedRegion && (
              <div className="grid gap-6 lg:grid-cols-12">
                <Card className="lg:col-span-7">
                  <CardHeader>
                    <CardTitle>3. Order Summary</CardTitle>
                    <CardDescription>
                      Review your server configuration before completing card checkout.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4 text-xs">
                    <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/60 dark:divide-[#24344B] dark:border-[#24344B] dark:bg-[#08111F]">
                      <div className="flex items-center justify-between px-4 py-3">
                        <span className="text-slate-500 dark:text-[#A8B3C5]">Compute Plan</span>
                        <div className="text-right">
                          <div className="font-semibold text-slate-900 dark:text-white">{selectedPlan.name}</div>
                          <div className="font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                            {planSpecLine(selectedPlan)} · {formatBandwidth(selectedPlan.bandwidthGb)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between px-4 py-3">
                        <span className="text-slate-500 dark:text-[#A8B3C5]">Operating System</span>
                        <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-white">
                          <span>{selectedOs.name}</span>
                          <Badge tone={selectedOs.family === 'WINDOWS' ? 'blue' : 'green'} className="text-[10px]">
                            {selectedOs.family === 'WINDOWS' ? 'Windows' : 'Linux'}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex items-center justify-between px-4 py-3">
                        <span className="text-slate-500 dark:text-[#A8B3C5]">Remote Access</span>
                        <span className="font-mono text-slate-900 dark:text-white">
                          {selectedOs.family === 'WINDOWS'
                            ? `RDP (${normalizedUsername} · Port 3389)`
                            : `SSH (${normalizedUsername} · Port 22)`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-4 py-3">
                        <span className="text-slate-500 dark:text-[#A8B3C5]">Region</span>
                        <span className="font-medium text-slate-900 dark:text-white">
                          {selectedRegion.name}, {selectedRegion.country} ({selectedRegion.code})
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-4 py-3">
                        <span className="text-slate-500 dark:text-[#A8B3C5]">Server Name</span>
                        <span className="font-mono font-medium text-slate-900 dark:text-white">
                          {serverLabel.trim() || 'Auto-generated'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-4 py-3">
                        <span className="text-slate-500 dark:text-[#A8B3C5]">Access Password</span>
                        <span className="font-medium text-slate-900 dark:text-white">
                          {rootPassword ? 'Custom password set (encrypted)' : 'Auto-generated on deployment'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3.5 text-xs text-slate-600 dark:border-[#24344B] dark:bg-[#0B1526] dark:text-[#A8B3C5]">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">Automated Delivery</div>
                        <p className="mt-0.5 leading-relaxed">
                          Your server provisions automatically as soon as payment clears — typically{' '}
                          {selectedOs.family === 'WINDOWS' ? '5–10 minutes for Windows Server' : '1–3 minutes for Linux'}.
                          Credentials and connection details will appear directly in your server dashboard.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button variant="outline" size="sm" onClick={() => setStep(1)}>
                        Change Plan
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setStep(2)}>
                        Change OS / Region
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card className="flex flex-col justify-between lg:col-span-5">
                  <div>
                    <CardHeader>
                      <CardTitle>Billing Summary</CardTitle>
                      <CardDescription>
                        {billingCycle === 'ANNUAL'
                          ? 'Billed yearly (12 months) in USD with automatic annual renewal.'
                          : 'Billed monthly in USD with transparent yearly cost calculation.'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4 text-xs">
                      {/* Billing Cycle Selector: Monthly vs Yearly (Price × 12) */}
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                          Choose Billing Cycle
                        </div>
                        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Billing cycle">
                          <button
                            type="button"
                            role="radio"
                            aria-checked={billingCycle === 'MONTHLY'}
                            onClick={() => setBillingCycle('MONTHLY')}
                            className={`rounded-lg border p-3 text-left transition-all ${
                              billingCycle === 'MONTHLY'
                                ? 'border-[#3978F6] bg-[#3978F6]/10 ring-1 ring-[#3978F6]/30'
                                : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-[#24344B] dark:bg-[#08111F]'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-slate-900 dark:text-white">Monthly</span>
                              {billingCycle === 'MONTHLY' && <Check className="h-3.5 w-3.5 text-[#3978F6]" />}
                            </div>
                            <div className="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-white">
                              {formatUsd(combinedMonthlyCents, { showCents: true })}
                              <span className="text-[10px] font-normal text-slate-500 dark:text-[#A8B3C5]">/mo</span>
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-500 dark:text-[#A8B3C5]">Pay month-to-month</div>
                          </button>

                          <button
                            type="button"
                            role="radio"
                            aria-checked={billingCycle === 'ANNUAL'}
                            onClick={() => setBillingCycle('ANNUAL')}
                            className={`rounded-lg border p-3 text-left transition-all ${
                              billingCycle === 'ANNUAL'
                                ? 'border-[#3978F6] bg-[#3978F6]/10 ring-1 ring-[#3978F6]/30'
                                : 'border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-[#24344B] dark:bg-[#08111F]'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-slate-900 dark:text-white">Yearly</span>
                              {billingCycle === 'ANNUAL' && <Check className="h-3.5 w-3.5 text-[#3978F6]" />}
                            </div>
                            <div className="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-white">
                              {formatUsd(yearlyPriceCents, { showCents: true })}
                              <span className="text-[10px] font-normal text-slate-500 dark:text-[#A8B3C5]">/yr</span>
                            </div>
                            <div className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-[#A8B3C5]">
                              {formatUsd(combinedMonthlyCents, { showCents: true })} × 12 mos
                            </div>
                          </button>
                        </div>
                      </div>

                      {/* Optional Automated Cloud Backup Upsell Prompt ($1/mo) */}
                      <div
                        className={`rounded-xl border p-3.5 transition-all ${
                          includeBackup
                            ? 'border-emerald-500/50 bg-emerald-500/[0.07]'
                            : 'border-slate-200 bg-slate-50/70 dark:border-[#24344B] dark:bg-[#08111F]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            <ShieldCheck className={`mt-0.5 h-4 w-4 shrink-0 ${includeBackup ? 'text-emerald-500' : 'text-[#3978F6]'}`} />
                            <div>
                              <div className="font-semibold text-slate-900 dark:text-white">
                                Would you like to add Automated Cloud Backup?
                              </div>
                              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                                Daily automated full-disk backups &amp; off-site encrypted snapshots for just{' '}
                                <strong className="font-mono text-slate-900 dark:text-white">
                                  {formatUsd(VPS_BACKUP_ADDON_PRICE_CENTS, { showCents: true })}/mo
                                </strong>
                                .
                              </p>
                            </div>
                          </div>
                          {includeBackup && <Badge tone="green">Added</Badge>}
                        </div>
                        <div className="mt-2.5 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setIncludeBackup(true)}
                            aria-pressed={includeBackup}
                            className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition-colors ${
                              includeBackup
                                ? 'border-emerald-500 bg-emerald-500 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-500/60 dark:border-[#24344B] dark:bg-[#101D30] dark:text-slate-200'
                            }`}
                          >
                            {includeBackup && <Check className="h-3.5 w-3.5" />}
                            Yes, Add (+{formatUsd(billingCycle === 'ANNUAL' ? VPS_BACKUP_ADDON_PRICE_CENTS * 12 : VPS_BACKUP_ADDON_PRICE_CENTS, { showCents: true })}/{billingCycle === 'ANNUAL' ? 'yr' : 'mo'})
                          </button>
                          <button
                            type="button"
                            onClick={() => setIncludeBackup(false)}
                            aria-pressed={!includeBackup}
                            className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition-colors ${
                              !includeBackup
                                ? 'border-[#3978F6] bg-[#3978F6]/10 text-[#3978F6] dark:text-[#55A6FF]'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-[#24344B] dark:bg-[#101D30] dark:text-[#A8B3C5]'
                            }`}
                          >
                            No, Server Only
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex justify-between">
                          <span className="text-slate-500 dark:text-[#A8B3C5]">
                            {selectedPlan.name} ({selectedOs.family === 'WINDOWS' ? 'Windows' : 'Linux'}) — Monthly
                          </span>
                          <span className="font-mono font-medium text-slate-900 dark:text-white">
                            {formatUsd(activePriceCents, { showCents: true })} / mo
                          </span>
                        </div>
                        {includeBackup && (
                          <div className="flex justify-between">
                            <span className="text-emerald-700 dark:text-emerald-400">
                              Automated Cloud Backup
                            </span>
                            <span className="font-mono font-medium text-emerald-700 dark:text-emerald-400">
                              +{formatUsd(backupCycleCents, { showCents: true })} / {billingCycle === 'ANNUAL' ? 'yr' : 'mo'}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between rounded-md border border-[#3978F6]/25 bg-[#3978F6]/[0.06] px-3 py-2 dark:border-[#3978F6]/30 dark:bg-[#3978F6]/10">
                          <div>
                            <div className="font-medium text-slate-900 dark:text-white">Yearly Price (12 Months)</div>
                            <div className="font-mono text-[10px] text-slate-500 dark:text-[#A8B3C5]">
                              {formatUsd(combinedMonthlyCents, { showCents: true })} × 12
                            </div>
                          </div>
                          <span className="font-mono text-sm font-bold text-[#3978F6] dark:text-[#55A6FF]">
                            {formatUsd(yearlyPriceCents, { showCents: true })} / yr
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500 dark:text-[#A8B3C5]">Billing Cycle</span>
                          <span className="font-medium text-slate-900 dark:text-white">
                            {billingCycle === 'ANNUAL' ? 'Yearly · 12 Months (Auto-Renew)' : 'Monthly (Auto-Renew)'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500 dark:text-[#A8B3C5]">Setup Fee</span>
                          <span className="font-mono text-emerald-600 dark:text-emerald-400">
                            {formatUsd(0, { showCents: true })}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between border-t border-slate-200 pt-3 dark:border-[#24344B]">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">Due Today</span>
                          <div className="text-right">
                            <span className="font-mono text-2xl font-bold text-slate-900 dark:text-white">
                              {formatUsd(dueTodayCents, { showCents: true })}
                            </span>
                            <span className="ml-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                              USD / {billingCycle === 'ANNUAL' ? 'yr' : 'mo'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {billing?.defaultPaymentMethod?.autoChargeReady && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#A8B3C5]">
                          Saved card available:{' '}
                          <strong className="font-mono text-slate-900 dark:text-white">
                            {billing.defaultPaymentMethod.brand} •••• {billing.defaultPaymentMethod.last4}
                          </strong>
                        </div>
                      )}

                      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-[#A8B3C5]">
                        {billingCycle === 'ANNUAL'
                          ? 'Renews automatically every 12 months on your saved card. You can turn off auto-renew or cancel anytime from the server page.'
                          : 'Renews automatically each month on your saved card. You can turn off auto-renew or cancel anytime from the server page.'}
                      </p>
                    </CardContent>
                  </div>

                  <div className="border-t border-slate-200 p-5 space-y-2.5 dark:border-[#24344B]">
                    <Button
                      className="w-full"
                      size="lg"
                      loading={creatingOrder}
                      disabled={!canOrder || !billingReady}
                      onClick={() => void handleContinueToPayment()}
                    >
                      <CreditCard className="h-4 w-4" />
                      {!catalog.configured
                        ? 'Ordering Currently Unavailable'
                        : `Continue to Payment (${formatUsd(dueTodayCents, { showCents: true })})`}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full"
                      onClick={() => setStep(2)}
                    >
                      <ArrowLeft className="h-3.5 w-3.5" /> Back to Configuration
                    </Button>
                  </div>
                </Card>
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* Embedded Card Checkout Modal for VPS Order */}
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
            const targetId = res.vps?.id ?? checkoutPlan?.vps?.id ?? draftOrder?.order.id;
            const targetLabel = res.vps?.label ?? draftOrder?.order.label ?? 'Your server';
            const cardNote =
              res.cardBrand && res.cardLastDigits ? ` (${res.cardBrand} •••• ${res.cardLastDigits})` : '';
            notify({
              tone: 'success',
              title: 'Payment confirmed — deploying server',
              description: `Charged ${formatUsd(res.amountCents, { showCents: true })} USD${cardNote}. ${targetLabel} is now provisioning on Database Orbit Cloud.`,
            });
            setCheckoutPlan(null);
            setDraftOrder(null);
            if (targetId) {
              router.push(`/dashboard/vps/${targetId}`);
            } else {
              router.push('/dashboard/vps');
            }
          }}
        />
      )}
    </DashboardShell>
  );
}
