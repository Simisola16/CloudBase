'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Cpu,
  CreditCard,
  Download,
  Eye,
  FileText,
  HardDrive,
  Monitor,
  RefreshCw,
  Server,
  ShieldCheck,
  Terminal,
  Wallet,
  Wifi,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DataTable,
  Modal,
  StatusBadge,
  useToast,
  type Column,
} from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { DashboardShell } from '../../../components/dashboard-shell';
import { PayPalCardCheckoutModal, preloadPayPalCheckout, type CheckoutPlanSelection } from '../../../components/paypal-card-checkout';
import { useAuth } from '../../../components/providers';
import { apiDownloadBlob, apiRequest } from '../../../lib/api-client';
import {
  VPS_BACKUP_ADDON_PRICE_CENTS,
  formatBandwidth,
  formatRam,
  formatStorage,
  formatVpsPrice,
  type VpsCatalogDto,
  type VpsInstanceDto,
  type VpsOsFamily,
  type VpsPlanDto,
} from '../../../lib/vps-types';

export default function BillingPage() {
  const { activeOrg, user } = useAuth();
  const { notify } = useToast();
  const [subData, setSubData] = useState<any>(null);
  const [vpsCatalog, setVpsCatalog] = useState<VpsCatalogDto | null>(null);
  const [vpsServers, setVpsServers] = useState<VpsInstanceDto[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [osFamily, setOsFamily] = useState<VpsOsFamily>('LINUX');
  const [checkoutPlan, setCheckoutPlan] = useState<CheckoutPlanSelection | null>(null);
  const [detailsVpsPlan, setDetailsVpsPlan] = useState<VpsPlanDto | null>(null);
  const [detailsCustomPlan, setDetailsCustomPlan] = useState<{
    plan: any;
    interval: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'ANNUAL';
    customPriceCents?: number | null;
    isCurrent: boolean;
    note?: string | null;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, cat, servers, inv] = await Promise.all([
        apiRequest('/billing/subscription'),
        apiRequest<VpsCatalogDto>('/vps/catalog').catch(() => null),
        apiRequest<VpsInstanceDto[]>('/vps').catch(() => [] as VpsInstanceDto[]),
        apiRequest<any[]>('/billing/invoices'),
      ]);
      setSubData(s);
      setVpsCatalog(cat);
      setVpsServers(Array.isArray(servers) ? servers : []);
      setInvoices(inv);
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load billing', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (activeOrg) void load();
  }, [activeOrg?.id, load]);

  useEffect(() => {
    if (!activeOrg) return;
    const onFocus = () => {
      void load();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [activeOrg?.id, load]);

  // Auto-open card checkout if client followed the "Review & Pay" email link (?payCustom=1)
  useEffect(() => {
    if (typeof window === 'undefined' || !subData?.subscription || checkoutPlan) return;
    const params = new URLSearchParams(window.location.search);
    if (
      params.get('payCustom') === '1' &&
      subData.subscription.status === 'INCOMPLETE' &&
      subData.subscription.customPriceCents != null &&
      subData.subscription.customPriceCents > 0 &&
      subData.billingConfigured
    ) {
      window.history.replaceState({}, '', '/dashboard/billing');
      void startCustomCheckout(
        subData.subscription.plan,
        subData.subscription.interval,
        subData.subscription.customPriceCents,
      );
    }
  }, [subData, checkoutPlan]);

  // Warm up encrypted card SDK silently so custom plan checkout opens immediately
  useEffect(() => {
    if (subData?.paypalClientId) {
      preloadPayPalCheckout(subData.paypalClientId, subData.paypalMode === 'live' ? 'live' : 'sandbox', 'capture', {
        backgroundPreload: true,
      }).catch(() => {});
    }
  }, [subData?.paypalClientId, subData?.paypalMode]);

  // Verify PayPal (or legacy) redirect server-side
  useEffect(() => {
    if (!activeOrg || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const providerParam = params.get('provider');
    const paypalSubId = params.get('subscription_id');
    const paypalOrderToken = params.get('token');
    const status = params.get('status');

    if (status === 'cancelled' || status === 'canceled') {
      notify({
        tone: 'info',
        title: 'Checkout canceled',
        description: 'No payment was completed.',
      });
      window.history.replaceState({}, '', '/dashboard/billing');
      return;
    }

    if (providerParam === 'paypal_order' && paypalOrderToken) {
      setVerifying(true);
      apiRequest<{ amountCents: number; cardBrand?: string | null; cardLastDigits?: string | null }>(
        `/billing/paypal/orders/${encodeURIComponent(paypalOrderToken)}/capture`,
        { method: 'POST' },
      )
        .then((res) => {
          const cardNote = res.cardBrand && res.cardLastDigits ? ` (${res.cardBrand} •••• ${res.cardLastDigits})` : '';
          notify({
            tone: 'success',
            title: 'Payment confirmed & plan active',
            description: `Charged ${formatUsd(res.amountCents, { showCents: true })} USD${cardNote}. Your PDF invoice is ready below.`,
          });
          return load();
        })
        .catch((err) => {
          notify({
            tone: 'error',
            title: 'Card payment verification failed',
            description: (err as Error).message,
          });
        })
        .finally(() => {
          setVerifying(false);
          window.history.replaceState({}, '', '/dashboard/billing');
        });
      return;
    }

    if (providerParam === 'paypal' && paypalSubId) {
      setVerifying(true);
      apiRequest('/billing/paypal/verify', {
        method: 'POST',
        body: { subscriptionId: paypalSubId },
      })
        .then(() => {
          notify({
            tone: 'success',
            title: 'Payment verified & plan active',
            description: 'Your USD subscription was confirmed server-side and your PDF invoice is ready.',
          });
          return load();
        })
        .catch((err) => {
          notify({
            tone: 'error',
            title: 'Verification pending or failed',
            description: (err as Error).message,
          });
        })
        .finally(() => {
          setVerifying(false);
          window.history.replaceState({}, '', '/dashboard/billing');
        });
    }
  }, [activeOrg?.id, load, notify]);

  const startCustomCheckout = async (
    plan: any,
    overrideInterval: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'ANNUAL',
    overrideAmountCents: number,
  ) => {
    if ((subData?.paymentProvider ?? 'paypal') === 'paypal' && subData?.paypalClientId) {
      setCheckoutPlan({
        code: plan.code,
        name: plan.name,
        interval: overrideInterval,
        amountCents: overrideAmountCents,
        monthlyPriceCents: overrideAmountCents,
        annualDiscountPercent: 0,
        description: plan.description,
        features: Array.isArray(plan.entitlements?.features) ? plan.entitlements.features : [],
        autoRenewRecommended: Boolean(subData?.autoPayEnabled),
      });
      return;
    }
    try {
      const res = await apiRequest<{ url?: string }>('/billing/checkout', {
        method: 'POST',
        body: { planCode: plan.code, interval: overrideInterval },
      });
      if (res.url) {
        window.location.href = res.url;
      } else {
        void load();
      }
    } catch (err) {
      notify({ tone: 'error', title: 'Checkout unavailable', description: (err as Error).message });
    }
  };

  const cancelSub = async () => {
    try {
      await apiRequest('/billing/cancel', { method: 'POST', body: { atPeriodEnd: true } });
      notify({
        tone: 'success',
        title: 'Cancellation scheduled',
        description: 'Your custom subscription will remain active until the end of the current billing period.',
      });
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Cancel failed', description: (err as Error).message });
    }
  };

  const resumeSub = async () => {
    try {
      await apiRequest('/billing/resume', { method: 'POST' });
      notify({ tone: 'success', title: 'Subscription resumed' });
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Resume failed', description: (err as Error).message });
    }
  };

  const downloadPdf = async (inv: any) => {
    setDownloadingId(inv.id);
    try {
      const { blob, filename } = await apiDownloadBlob(`/billing/invoices/${inv.id}/pdf`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      notify({ tone: 'error', title: 'PDF download failed', description: (err as Error).message });
    } finally {
      setDownloadingId(null);
    }
  };

  const invoiceColumns: Column<any>[] = [
    {
      key: 'num',
      header: 'Invoice',
      render: (r) => (
        <div>
          <div className="font-mono text-xs">{r.number ?? r.id}</div>
          {r.lineDescription && <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">{r.lineDescription}</div>}
        </div>
      ),
    },
    { key: 'due', header: 'Amount Due', render: (r) => formatUsd(r.amountDueCents, { showCents: true }) },
    { key: 'paid', header: 'Paid (USD)', render: (r) => formatUsd(r.amountPaidCents, { showCents: true }) },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'date', header: 'Issued', render: (r) => new Date(r.issuedAt ?? r.createdAt).toLocaleDateString(undefined, { timeZone: 'UTC' }) },
    {
      key: 'pdf',
      header: 'Receipt',
      render: (r) => (
        <Button variant="outline" size="sm" loading={downloadingId === r.id} onClick={() => downloadPdf(r)}>
          <Download className="h-3.5 w-3.5" /> PDF
        </Button>
      ),
    },
  ];

  const activeVpsList = vpsServers.filter(
    (s) => s.status === 'ACTIVE' || s.status === 'STOPPED' || s.status === 'PROVISIONING' || s.status === 'REINSTALLING',
  );
  const activeBackupList = activeVpsList.filter((s) => Boolean(s.backup?.enabled));
  const activeVpsMonthlyCents = activeVpsList.reduce(
    (sum, s) => sum + (s.trial?.active ? 0 : s.interval === 'ANNUAL' ? Math.round(s.priceCents / 12) : s.priceCents ?? 0),
    0,
  );
  const activeBackupMonthlyCents = activeBackupList.reduce(
    (sum, s) => sum + (s.backup?.priceCents ?? VPS_BACKUP_ADDON_PRICE_CENTS),
    0,
  );
  const combinedMonthlyCents = activeVpsMonthlyCents + activeBackupMonthlyCents;
  const vpsPlans = (vpsCatalog?.plans ?? []).filter((p) =>
    osFamily === 'WINDOWS' ? p.windowsMonthlyPriceCents !== null : true,
  );
  const hasCustomSub = Boolean(
    subData?.subscription &&
      subData.subscription.status !== 'CANCELED' &&
      (subData.subscription.status === 'TRIALING' ||
        subData.subscription.customPriceCents != null ||
        subData.subscription.plan?.isCustomPricing),
  );
  const isFreeTrialSub = Boolean(
    subData?.subscription &&
      (subData.subscription.status === 'TRIALING' ||
        subData.subscription.paymentProvider === 'ADMIN_TRIAL' ||
        subData.subscription.plan?.code === 'free-trial'),
  );

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Billing &amp; Cloud Server Plans (USD)</h1>
              <Badge tone="blue">USD Billing</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
              All Cloud VPS servers and custom plans are billed in USD via encrypted card checkout with instant PDF invoices emailed to your inbox.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/dashboard/payment-settings">
              <Button variant="outline" size="sm">
                <Wallet className="h-3.5 w-3.5" /> Payment Settings
              </Button>
            </Link>
            <Link href="/dashboard/invoices">
              <Button variant="outline" size="sm">
                <FileText className="h-3.5 w-3.5" /> Invoices
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={() => void load()}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            {subData?.subscription && !subData.subscription.cancelAtPeriodEnd && subData.subscription.status === 'ACTIVE' && (
              <Button variant="danger" size="sm" onClick={cancelSub}>
                Cancel Custom Plan
              </Button>
            )}
            {subData?.subscription?.cancelAtPeriodEnd && (
              <Button variant="outline" size="sm" onClick={resumeSub}>
                Resume Plan
              </Button>
            )}
          </div>
        </div>

        {verifying && (
          <div className="flex items-center gap-2.5 rounded-lg border border-blue-300 bg-blue-50 p-3.5 text-xs text-blue-900 dark:border-[#3978F6]/40 dark:bg-[#3978F6]/10 dark:text-blue-200">
            <ShieldCheck className="h-4 w-4 shrink-0 animate-pulse text-[#3978F6]" />
            <span>Verifying your USD payment server-side…</span>
          </div>
        )}

        {subData && !subData.billingConfigured && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Card payment processing is not configured on this server yet. Checkout buttons will activate once payment gateway credentials are configured.
            </span>
          </div>
        )}

        {/* Admin-Assigned Free Trial or Custom USD Plan Card */}
        {hasCustomSub && (
          <Card
            className={
              subData.subscription.status === 'INCOMPLETE'
                ? 'border-[#3978F6] bg-[#3978F6]/5'
                : 'border-emerald-500/40 bg-emerald-500/5'
            }
          >
            <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={subData.subscription.status === 'INCOMPLETE' ? 'blue' : 'green'}>
                    {isFreeTrialSub
                      ? 'Free Trial Active — No Invoice'
                      : subData.subscription.status === 'INCOMPLETE'
                        ? 'Custom Assigned Plan — Awaiting Payment'
                        : 'Custom Assigned Plan — Active'}
                  </Badge>
                  <span className="text-base font-semibold text-slate-900 dark:text-white">
                    Database Orbit {subData.subscription.plan.name}
                  </span>
                </div>
                {isFreeTrialSub ? (
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">$0.00</span>
                    <span className="text-xs text-slate-500 dark:text-[#A8B3C5]">
                      USD (Free Trial · No Invoice or Card Charge)
                    </span>
                  </div>
                ) : subData.subscription.customPriceCents != null ? (
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-bold text-slate-900 dark:text-white">
                      {formatUsd(subData.subscription.customPriceCents, { showCents: true })}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-[#A8B3C5]">
                      {subData.subscription.customPriceCents === 0
                        ? 'USD (Complimentary Admin-Granted Plan)'
                        : `USD / ${String(subData.subscription.interval ?? 'MONTHLY').toLowerCase()}`}
                    </span>
                  </div>
                ) : null}
                {subData.subscription.assignedNote && (
                  <p className="rounded-md border border-slate-200/80 bg-white/70 px-3 py-2 text-xs text-slate-700 dark:border-[#24344B] dark:bg-[#08111F]/70 dark:text-slate-200">
                    {subData.subscription.assignedNote}
                  </p>
                )}
                <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
                  {isFreeTrialSub
                    ? `Trial window: ${
                        subData.subscription.currentPeriodStart
                          ? new Date(subData.subscription.currentPeriodStart).toLocaleDateString(undefined, { timeZone: 'UTC' })
                          : 'Active'
                      } – ${
                        subData.subscription.currentPeriodEnd
                          ? new Date(subData.subscription.currentPeriodEnd).toLocaleDateString(undefined, { timeZone: 'UTC' })
                          : 'TBD'
                      }. No invoice will be generated.`
                    : subData.subscription.status === 'INCOMPLETE'
                      ? 'An administrator has assigned this custom plan to your workspace. Complete card checkout to activate immediately.'
                      : 'This custom-priced plan was assigned by Database Orbit administration and is active for your workspace.'}
                </p>
              </div>
              {!isFreeTrialSub &&
              subData.subscription.status === 'INCOMPLETE' &&
              subData.subscription.customPriceCents != null &&
              subData.subscription.customPriceCents > 0 ? (
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Button
                    size="md"
                    variant="outline"
                    onClick={() =>
                      setDetailsCustomPlan({
                        plan: subData.subscription.plan,
                        interval: subData.subscription.interval ?? 'MONTHLY',
                        customPriceCents: subData.subscription.customPriceCents,
                        isCurrent: false,
                        note: subData.subscription.assignedNote,
                      })
                    }
                  >
                    <Eye className="h-4 w-4" /> View Details
                  </Button>
                  <Button
                    size="md"
                    disabled={!subData?.billingConfigured}
                    onClick={() =>
                      startCustomCheckout(
                        subData.subscription.plan,
                        subData.subscription.interval ?? 'MONTHLY',
                        subData.subscription.customPriceCents,
                      )
                    }
                  >
                    <CreditCard className="h-4 w-4" /> Pay{' '}
                    {formatUsd(subData.subscription.customPriceCents, { showCents: true })} &amp; Activate
                  </Button>
                </div>
              ) : (
                <div className="flex shrink-0 items-center gap-2">
                  {!isFreeTrialSub && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setDetailsCustomPlan({
                          plan: subData.subscription.plan,
                          interval: subData.subscription.interval ?? 'MONTHLY',
                          customPriceCents: subData.subscription.customPriceCents,
                          isCurrent: true,
                          note: subData.subscription.assignedNote,
                        })
                      }
                    >
                      <Eye className="h-3.5 w-3.5" /> View Details
                    </Button>
                  )}
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" /> {isFreeTrialSub ? 'Active Free Trial' : 'Active Custom Plan'}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Active Subscriptions (Cloud VPS & Automated Backups) */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Server className="h-4 w-4 text-[#3978F6]" /> Active Subscriptions
            </CardTitle>
            <div className="flex items-center gap-3 text-xs font-medium">
              <Link href="/dashboard/backups" className="text-[#3978F6] hover:underline">
                Manage Backups &rarr;
              </Link>
              <Link href="/dashboard/vps" className="text-[#3978F6] hover:underline">
                Manage Servers &rarr;
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-semibold text-slate-900 dark:text-white">
                    {activeVpsList.length} Cloud Server{activeVpsList.length === 1 ? '' : 's'}
                    {activeBackupList.length > 0
                      ? ` · ${activeBackupList.length} Backup Add-on${activeBackupList.length === 1 ? '' : 's'}`
                      : ''}
                  </span>
                  <Badge tone="blue">{formatUsd(combinedMonthlyCents, { showCents: true })} / mo USD</Badge>
                </div>
                <div className="text-slate-500 dark:text-[#A8B3C5]">
                  Payment Card:{' '}
                  {subData?.defaultPaymentMethod
                    ? `${subData.defaultPaymentMethod.brand} •••• ${subData.defaultPaymentMethod.last4}`
                    : 'Managed in Payment Settings'}{' '}
                  · Currency: USD · Auto-renewal per subscription
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link href="/dashboard/backups">
                  <Button variant="outline" size="sm">
                    <ShieldCheck className="h-3.5 w-3.5" /> Add Backup ($11/mo)
                  </Button>
                </Link>
                <Link href="/dashboard/vps/new">
                  <Button size="sm">
                    <Server className="h-3.5 w-3.5" /> Deploy New Cloud VPS
                  </Button>
                </Link>
              </div>
            </div>

            {(activeVpsList.length > 0 || activeBackupList.length > 0) && (
              <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-[#24344B] dark:border-[#24344B]">
                {activeVpsList.map((srv) => (
                  <div key={srv.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Server className="h-3.5 w-3.5 text-[#3978F6]" />
                      <Link href={`/dashboard/vps/${srv.id}`} className="font-semibold text-slate-900 hover:text-[#3978F6] dark:text-white dark:hover:text-[#55A6FF]">
                        {srv.label}
                      </Link>
                      <span className="text-slate-500 dark:text-[#A8B3C5]">
                        ({srv.plan.name} · {srv.os.name})
                      </span>
                      <StatusBadge status={srv.status} />
                      {srv.trial?.active && <Badge tone="green">Free Trial</Badge>}
                    </div>
                    <div className="text-right font-mono font-semibold text-slate-900 dark:text-white">
                      {srv.trial?.active ? (
                        <div>
                          <span className="text-emerald-600 dark:text-emerald-400">$0.00 Trial</span>
                          <div className="text-[10px] font-normal text-slate-500 dark:text-[#A8B3C5]">
                            Then {formatUsd(srv.priceCents, { showCents: true })} / {srv.interval === 'ANNUAL' ? 'yr' : 'mo'}
                            {srv.trial.endsAt || srv.currentPeriodEnd
                              ? ` on ${new Date(srv.trial.endsAt ?? srv.currentPeriodEnd!).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}`
                              : ''}
                          </div>
                        </div>
                      ) : (
                        `${formatUsd(srv.priceCents, { showCents: true })} / ${srv.interval === 'ANNUAL' ? 'yr' : 'mo'}`
                      )}
                    </div>
                  </div>
                ))}
                {activeBackupList.map((srv) => (
                  <div key={`bkp-${srv.id}`} className="flex flex-wrap items-center justify-between gap-2 bg-emerald-500/[0.04] px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                      <Link href="/dashboard/backups" className="font-semibold text-slate-900 hover:text-[#3978F6] dark:text-white dark:hover:text-[#55A6FF]">
                        Automated Cloud Backup — {srv.label}
                      </Link>
                      <StatusBadge
                        status={srv.backup?.cancelAtPeriodEnd ? 'CANCELED' : 'ACTIVE'}
                        label={srv.backup?.cancelAtPeriodEnd ? 'Ends at Period End' : 'ACTIVE'}
                      />
                    </div>
                    <div className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatUsd(srv.backup?.priceCents ?? VPS_BACKUP_ADDON_PRICE_CENTS, { showCents: true })} / mo
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Cloud VPS Server Plans (USD) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Predictable Cloud Server Tiers (USD)</h2>
              <p className="text-xs text-slate-500 dark:text-[#A8B3C5]">
                Choose Linux or Windows Server and launch a dedicated Cloud VPS with full root/Administrator access.
              </p>
            </div>
            <div className="flex gap-1.5">
              <Button
                variant={osFamily === 'LINUX' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setOsFamily('LINUX')}
              >
                <Terminal className="h-3.5 w-3.5" /> Linux
              </Button>
              <Button
                variant={osFamily === 'WINDOWS' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setOsFamily('WINDOWS')}
              >
                <Monitor className="h-3.5 w-3.5" /> Windows Server
              </Button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {vpsPlans.map((plan) => {
              const priceCents =
                osFamily === 'WINDOWS' && plan.windowsMonthlyPriceCents != null
                  ? plan.windowsMonthlyPriceCents
                  : plan.monthlyPriceCents;
              const deployHref = `/dashboard/vps/new?plan=${encodeURIComponent(plan.code)}&os=${osFamily.toLowerCase()}`;
              return (
                <Card key={plan.code} className="flex flex-col justify-between">
                  <CardContent className="flex h-full flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-semibold text-slate-900 dark:text-white">{plan.name}</div>
                        <Badge tone={osFamily === 'WINDOWS' ? 'blue' : 'neutral'}>
                          {osFamily === 'WINDOWS' ? 'Windows' : 'Linux'}
                        </Badge>
                      </div>

                      <div>
                        <div className="text-2xl font-semibold text-slate-900 dark:text-white">
                          {formatVpsPrice(priceCents)}
                          <span className="text-xs font-normal text-slate-500">/mo</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                          Billed monthly in USD · Dedicated IPv4 &amp; IPv6
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 border-t border-slate-200 pt-2.5 text-[11px] dark:border-[#24344B]">
                        <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 font-medium text-slate-700 dark:bg-[#16263E] dark:text-slate-200">
                          <Cpu className="h-3 w-3 text-[#3978F6]" /> {plan.vcpu} vCPU Cores
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 font-medium text-slate-700 dark:bg-[#16263E] dark:text-slate-200">
                          <Server className="h-3 w-3 text-[#3978F6]" /> {formatRam(plan.ramMb)} RAM
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 font-medium text-slate-700 dark:bg-[#16263E] dark:text-slate-200">
                          <HardDrive className="h-3 w-3 text-[#3978F6]" /> {formatStorage(plan.diskGb)} SSD
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 font-medium text-slate-700 dark:bg-[#16263E] dark:text-slate-200">
                          <Wifi className="h-3 w-3 text-[#3978F6]" /> {formatBandwidth(plan.bandwidthGb)}
                        </span>
                      </div>

                      {(plan.highlights ?? []).length > 0 && (
                        <ul className="space-y-1.5 text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                          {plan.highlights.slice(0, 3).map((feat) => (
                            <li key={feat} className="flex items-start gap-1.5">
                              <Check className="mt-0.5 h-3 w-3 shrink-0 text-[#3978F6]" />
                              <span className="line-clamp-1">{feat}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="space-y-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        onClick={() => setDetailsVpsPlan(plan)}
                      >
                        <Eye className="h-3.5 w-3.5" /> View Details
                      </Button>
                      <Link href={deployHref} className="block">
                        <Button size="sm" className="w-full">
                          Deploy {plan.name} <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Recent Invoices */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Invoices</h2>
            <Link href="/dashboard/invoices" className="text-xs font-medium text-[#3978F6] hover:underline">
              View All Invoices &amp; PDFs →
            </Link>
          </div>
          <DataTable
            columns={invoiceColumns}
            rows={invoices}
            rowKey={(r) => r.id}
            loading={loading}
            emptyTitle="No invoices yet"
            emptyDescription="Paid USD invoices and downloadable PDF receipts appear here immediately after a verified payment."
          />
        </div>

        {/* Cloud VPS Plan Details Modal */}
        <Modal
          open={Boolean(detailsVpsPlan)}
          onClose={() => setDetailsVpsPlan(null)}
          title={detailsVpsPlan ? `Database Orbit ${detailsVpsPlan.name} — Server Specs` : 'Server Details'}
          description={detailsVpsPlan?.description ?? 'Full hardware allocation, Linux & Windows monthly USD pricing, and included features.'}
          maxWidthClassName="max-w-xl"
        >
          {detailsVpsPlan && (
            <div className="space-y-5 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#3978F6]/30 bg-[#3978F6]/[0.06] p-4 dark:bg-[#3978F6]/10">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-[#A8B3C5]">Linux Monthly Rate</div>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-2xl font-bold text-slate-900 dark:text-white">
                      {formatVpsPrice(detailsVpsPlan.monthlyPriceCents)}
                    </span>
                    <span className="text-slate-500">/ mo USD</span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">Ubuntu, Debian, Rocky, AlmaLinux</div>
                </div>
                {detailsVpsPlan.windowsMonthlyPriceCents != null && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-[#24344B] dark:bg-[#08111F]">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-[#A8B3C5]">Windows Server Monthly Rate</div>
                    <div className="mt-1 flex items-baseline gap-1">
                      <span className="text-2xl font-bold text-slate-900 dark:text-white">
                        {formatVpsPrice(detailsVpsPlan.windowsMonthlyPriceCents)}
                      </span>
                      <span className="text-slate-500">/ mo USD</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">Windows Server 2022 / 2025 + RDP</div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <Cpu className="h-3.5 w-3.5 text-[#3978F6]" /> Compute
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {detailsVpsPlan.vcpu} vCPU Cores
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <Server className="h-3.5 w-3.5 text-[#3978F6]" /> Memory
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {formatRam(detailsVpsPlan.ramMb)} RAM
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <HardDrive className="h-3.5 w-3.5 text-[#3978F6]" /> Storage
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {formatStorage(detailsVpsPlan.diskGb)} SSD
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <Wifi className="h-3.5 w-3.5 text-[#3978F6]" /> Network Port
                  </div>
                  <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {formatBandwidth(detailsVpsPlan.bandwidthGb)}
                  </div>
                </div>
              </div>

              {(detailsVpsPlan.highlights ?? []).length > 0 && (
                <ul className="space-y-2 rounded-lg border border-slate-200 p-3.5 dark:border-[#24344B]">
                  {detailsVpsPlan.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2 text-slate-700 dark:text-slate-200">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4 dark:border-[#24344B]">
                <Button variant="outline" size="sm" onClick={() => setDetailsVpsPlan(null)}>
                  Close
                </Button>
                <Link
                  href={`/dashboard/vps/new?plan=${encodeURIComponent(detailsVpsPlan.code)}&os=${osFamily.toLowerCase()}`}
                >
                  <Button size="sm">
                    Deploy {detailsVpsPlan.name} ({osFamily === 'WINDOWS' ? 'Windows' : 'Linux'}) <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </Modal>

        {/* Admin Custom Plan Details Modal */}
        <Modal
          open={Boolean(detailsCustomPlan)}
          onClose={() => setDetailsCustomPlan(null)}
          title={detailsCustomPlan ? `Database Orbit ${detailsCustomPlan.plan.name} — Custom Plan Details` : 'Custom Plan Details'}
          description={detailsCustomPlan?.plan?.description ?? 'Custom-priced workspace plan assigned by Database Orbit administration.'}
          maxWidthClassName="max-w-lg"
        >
          {detailsCustomPlan && (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-[#3978F6]/30 bg-[#3978F6]/[0.06] p-4 dark:bg-[#3978F6]/10">
                <div className="flex items-center gap-2">
                  <Badge tone="blue">Custom Assigned</Badge>
                  {detailsCustomPlan.isCurrent && <Badge tone="green">Active</Badge>}
                </div>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold text-slate-900 dark:text-white">
                    {detailsCustomPlan.customPriceCents != null
                      ? formatUsd(detailsCustomPlan.customPriceCents, { showCents: true })
                      : 'Custom'}
                  </span>
                  <span className="text-slate-500">/ {detailsCustomPlan.interval.toLowerCase()} USD</span>
                </div>
              </div>
              {detailsCustomPlan.note && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Admin Note</div>
                  <p className="text-slate-700 dark:text-slate-200">{detailsCustomPlan.note}</p>
                </div>
              )}
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-[#24344B]">
                <Button variant="outline" size="sm" onClick={() => setDetailsCustomPlan(null)}>
                  Close
                </Button>
                {!detailsCustomPlan.isCurrent &&
                  detailsCustomPlan.customPriceCents != null &&
                  detailsCustomPlan.customPriceCents > 0 && (
                    <Button
                      size="sm"
                      disabled={!subData?.billingConfigured}
                      onClick={() => {
                        const target = detailsCustomPlan;
                        setDetailsCustomPlan(null);
                        void startCustomCheckout(target.plan, target.interval, target.customPriceCents!);
                      }}
                    >
                      <CreditCard className="h-3.5 w-3.5" /> Pay{' '}
                      {formatUsd(detailsCustomPlan.customPriceCents, { showCents: true })} &amp; Activate
                    </Button>
                  )}
              </div>
            </div>
          )}
        </Modal>

        {subData?.paypalClientId && (
          <PayPalCardCheckoutModal
            open={Boolean(checkoutPlan)}
            onClose={() => setCheckoutPlan(null)}
            clientId={subData.paypalClientId}
            mode={subData.paypalMode === 'live' ? 'live' : 'sandbox'}
            plan={checkoutPlan}
            customerEmail={subData.billingEmail ?? user?.email}
            organizationName={activeOrg?.name}
            defaultPaymentMethod={subData.defaultPaymentMethod}
            onSuccess={(res) => {
              const cardNote =
                res.cardBrand && res.cardLastDigits ? ` (${res.cardBrand} •••• ${res.cardLastDigits})` : '';
              notify({
                tone: 'success',
                title: 'Payment confirmed & plan active',
                description: `Charged ${formatUsd(res.amountCents, { showCents: true })} USD${cardNote}. Your invoice is ready below.`,
              });
              setCheckoutPlan(null);
              void load();
            }}
          />
        )}
      </div>
    </DashboardShell>
  );
}
