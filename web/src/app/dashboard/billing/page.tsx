'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, CreditCard, Download, FileText, RefreshCw, ShieldCheck, Wallet, Zap } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, StatusBadge, useToast, type Column } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { DashboardShell } from '../../../components/dashboard-shell';
import { PayPalCardCheckoutModal, preloadPayPalCheckout, type CheckoutPlanSelection } from '../../../components/paypal-card-checkout';
import { useAuth } from '../../../components/providers';
import { apiDownloadBlob, apiRequest } from '../../../lib/api-client';

export default function BillingPage() {
  const { activeOrg, user } = useAuth();
  const { notify } = useToast();
  const [subData, setSubData] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [submittingPlan, setSubmittingPlan] = useState<string | null>(null);
  const [checkoutPlan, setCheckoutPlan] = useState<CheckoutPlanSelection | null>(null);
  const [interval, setInterval] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, p, inv] = await Promise.all([
        apiRequest('/billing/subscription'),
        apiRequest<any[]>('/plans'),
        apiRequest<any[]>('/billing/invoices'),
      ]);
      setSubData(s);
      setPlans(p);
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
      void startCheckout(
        subData.subscription.plan,
        subData.subscription.interval,
        subData.subscription.customPriceCents,
      );
    }
  }, [subData, checkoutPlan]);

  // Warm up the encrypted card SDK silently in the background as soon as Billing loads so clicking Subscribe is instant
  useEffect(() => {
    if (subData?.paypalClientId) {
      preloadPayPalCheckout(subData.paypalClientId, subData.paypalMode === 'live' ? 'live' : 'sandbox').catch(() => {});
    }
  }, [subData?.paypalClientId, subData?.paypalMode]);

  // Verify PayPal (or legacy Flutterwave) redirect server-side (never trusts URL parameters alone)
  useEffect(() => {
    if (!activeOrg || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const providerParam = params.get('provider');
    const paypalSubId = params.get('subscription_id');
    const paypalOrderToken = params.get('token');
    const transactionId = params.get('transaction_id');
    const txRef = params.get('tx_ref') ?? undefined;
    const status = params.get('status');

    if (status === 'cancelled' || status === 'canceled') {
      notify({
        tone: 'info',
        title: 'Checkout canceled',
        description: 'No subscription charge was completed.',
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
            title: 'Payment confirmed & subscription active',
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
            title: 'Payment verified & subscription active',
            description: 'Your USD subscription was confirmed server-side and your PDF invoice is ready.',
          });
          return load();
        })
        .catch((err) => {
          notify({
            tone: 'error',
            title: 'Subscription verification pending or failed',
            description: (err as Error).message,
          });
        })
        .finally(() => {
          setVerifying(false);
          window.history.replaceState({}, '', '/dashboard/billing');
        });
      return;
    }

    if (transactionId) {
      setVerifying(true);
      apiRequest('/billing/flutterwave/verify', {
        method: 'POST',
        body: { transactionId, txRef },
      })
        .then(() => {
          notify({
            tone: 'success',
            title: 'Payment verified & subscription active',
            description: 'Your USD payment was confirmed server-side and recorded in the billing ledger.',
          });
          return load();
        })
        .catch((err) => {
          notify({
            tone: 'error',
            title: 'Payment verification pending or failed',
            description: (err as Error).message,
          });
        })
        .finally(() => {
          setVerifying(false);
          window.history.replaceState({}, '', '/dashboard/billing');
        });
    }
  }, [activeOrg?.id, load, notify]);

  const startCheckout = async (
    plan: any,
    overrideInterval?: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'ANNUAL',
    overrideAmountCents?: number | null,
  ) => {
    const activeInterval = overrideInterval ?? interval;
    // Open embedded PCI-compliant Checkout Sheet directly on our website when PayPal is active
    if ((subData?.paymentProvider ?? 'paypal') === 'paypal' && subData?.paypalClientId) {
      const amountCents =
        overrideAmountCents != null
          ? overrideAmountCents
          : activeInterval === 'DAILY' && plan.dailyPriceCents != null
            ? plan.dailyPriceCents
            : activeInterval === 'WEEKLY' && plan.weeklyPriceCents != null
              ? plan.weeklyPriceCents
              : activeInterval === 'ANNUAL' && plan.annualPriceCents != null
                ? plan.annualPriceCents
                : plan.monthlyPriceCents;
      setCheckoutPlan({
        code: plan.code,
        name: plan.name,
        interval: activeInterval,
        amountCents,
        monthlyPriceCents: overrideAmountCents ?? plan.monthlyPriceCents,
        annualDiscountPercent: overrideAmountCents != null ? 0 : plan.annualDiscountPercent,
        description: plan.description,
        features: Array.isArray(plan.entitlements?.features) ? plan.entitlements.features : [],
        autoRenewRecommended: activeInterval === 'DAILY' || activeInterval === 'WEEKLY' || Boolean(subData?.autoPayEnabled),
      });
      return;
    }

    setSubmittingPlan(plan.code);
    try {
      const endpoint = subData?.subscription?.status === 'ACTIVE' ? '/billing/change-plan' : '/billing/checkout';
      const res = await apiRequest<{ url?: string }>(endpoint, {
        method: 'POST',
        body: { planCode: plan.code, interval: activeInterval },
      });
      if (res.url) {
        window.location.href = res.url;
      } else {
        notify({ tone: 'success', title: 'Plan updated', description: 'Billing records refreshed.' });
        void load();
      }
    } catch (err) {
      notify({ tone: 'error', title: 'Checkout unavailable', description: (err as Error).message });
    } finally {
      setSubmittingPlan(null);
    }
  };

  const cancelSub = async () => {
    try {
      await apiRequest('/billing/cancel', { method: 'POST', body: { atPeriodEnd: true } });
      notify({
        tone: 'success',
        title: 'Cancellation scheduled',
        description: 'Your subscription will remain active until the end of the current billing period.',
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
    { key: 'num', header: 'Invoice', render: (r) => <span className="font-mono text-xs">{r.number ?? r.id}</span> },
    { key: 'due', header: 'Amount Due', render: (r) => formatUsd(r.amountDueCents, { showCents: true }) },
    { key: 'paid', header: 'Paid (USD)', render: (r) => formatUsd(r.amountPaidCents, { showCents: true }) },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'date', header: 'Issued', render: (r) => new Date(r.issuedAt ?? r.createdAt).toLocaleDateString() },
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

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Billing &amp; Subscriptions (USD)</h1>
              <Badge tone="blue">USD Billing</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
              All subscriptions are billed in USD via encrypted card checkout and confirmed exclusively through
              server-side verification, signed webhooks, and PDF invoices emailed to your inbox.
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
            <Button variant="outline" size="sm" onClick={load}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
            {subData?.subscription && !subData.subscription.cancelAtPeriodEnd && subData.subscription.status === 'ACTIVE' && (
              <Button variant="danger" size="sm" onClick={cancelSub}>
                Cancel at Period End
              </Button>
            )}
            {subData?.subscription?.cancelAtPeriodEnd && (
              <Button variant="outline" size="sm" onClick={resumeSub}>
                Resume Subscription
              </Button>
            )}
          </div>
        </div>

        {verifying && (
          <div className="flex items-center gap-2.5 rounded-lg border border-blue-300 bg-blue-50 p-3.5 text-xs text-blue-900 dark:border-[#3978F6]/40 dark:bg-[#3978F6]/10 dark:text-blue-200">
            <ShieldCheck className="h-4 w-4 shrink-0 animate-pulse text-[#3978F6]" />
            <span>Verifying your USD subscription server-side…</span>
          </div>
        )}

        {subData && !subData.billingConfigured && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Card payment processing is not configured on this server yet. Checkout buttons will activate immediately
              once payment gateway credentials are configured in the backend environment.
            </span>
          </div>
        )}

        {subData?.subscription &&
          (subData.subscription.customPriceCents != null || subData.subscription.plan?.isCustomPricing) && (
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
                      {subData.subscription.status === 'INCOMPLETE'
                        ? 'Custom Assigned Plan — Awaiting Payment'
                        : 'Custom Assigned Plan — Active'}
                    </Badge>
                    <span className="text-base font-semibold text-slate-900 dark:text-white">
                      Database Orbit {subData.subscription.plan.name}
                    </span>
                  </div>
                  {subData.subscription.customPriceCents != null && (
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
                  )}
                  {subData.subscription.assignedNote && (
                    <p className="rounded-md border border-slate-200/80 bg-white/70 px-3 py-2 text-xs text-slate-700 dark:border-[#24344B] dark:bg-[#08111F]/70 dark:text-slate-200">
                      {subData.subscription.assignedNote}
                    </p>
                  )}
                  <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
                    {subData.subscription.status === 'INCOMPLETE'
                      ? 'An administrator has assigned this custom plan to your workspace. Complete card checkout to activate immediately.'
                      : 'This custom-priced plan was assigned by Database Orbit administration and is currently active for your workspace.'}
                  </p>
                </div>
                {subData.subscription.status === 'INCOMPLETE' &&
                subData.subscription.customPriceCents != null &&
                subData.subscription.customPriceCents > 0 ? (
                  <Button
                    size="md"
                    className="shrink-0"
                    disabled={!subData?.billingConfigured}
                    onClick={() =>
                      startCheckout(
                        subData.subscription.plan,
                        subData.subscription.interval,
                        subData.subscription.customPriceCents,
                      )
                    }
                  >
                    <CreditCard className="h-4 w-4" /> Pay{' '}
                    {formatUsd(subData.subscription.customPriceCents, { showCents: true })} &amp; Activate
                  </Button>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" /> Active Custom Plan
                  </div>
                )}
              </CardContent>
            </Card>
          )}

        <Card>
          <CardHeader>
            <CardTitle>Current Subscription</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 text-xs">
            {subData?.subscription ? (
              <>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-semibold text-slate-900 dark:text-white">
                      {String(subData.subscription.plan.name ?? '').replace(/\s*Auto-Pay\b/gi, '').trim() || subData.subscription.plan.name}
                    </span>
                    {subData.subscription.customPriceCents != null && (
                      <Badge tone="blue">
                        {formatUsd(subData.subscription.customPriceCents, { showCents: true })} /{' '}
                        {String(subData.subscription.interval ?? 'MONTHLY').toLowerCase()}
                      </Badge>
                    )}
                    {subData.subscription.cancelAtPeriodEnd && (
                      <Badge tone="amber">Cancels at period end</Badge>
                    )}
                  </div>
                  <div className="text-slate-500 dark:text-[#A8B3C5]">
                    Interval: {subData.subscription.interval} · Currency: USD · Card:{' '}
                    {subData.defaultPaymentMethod
                      ? `${subData.defaultPaymentMethod.brand} •••• ${subData.defaultPaymentMethod.last4}`
                      : 'Managed in Payment Settings'}{' '}
                    · Estimated overage: {formatUsd(subData.overage?.estimatedCents ?? 0, { showCents: true })}
                  </div>
                  {subData.subscription.currentPeriodEnd && (
                    <div className="text-[11px] text-slate-400">
                      {subData.subscription.cancelAtPeriodEnd ? 'Current period ends ' : 'Next billing date: '}
                      {new Date(subData.subscription.currentPeriodEnd).toLocaleString()}
                    </div>
                  )}
                </div>
                <StatusBadge
                  status={subData.subscription.status}
                  label={subData.subscription.status === 'INCOMPLETE' ? 'Awaiting Payment' : undefined}
                />
              </>
            ) : (
              <p className="text-slate-500 dark:text-[#A8B3C5]">
                No active subscription yet. Choose a USD plan below to subscribe securely with your card.
              </p>
            )}
          </CardContent>
        </Card>

        {/* Flexible Short-Term Plans ($1/day & $2/week) */}
        {(subData?.testingPlans ?? []).length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-[#3978F6]" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Flexible Short-Term Plans (USD)
                </h2>
              </div>
              <Link href="/dashboard/payment-settings" className="text-xs font-medium text-[#3978F6] hover:underline">
                Payment Settings →
              </Link>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {(subData.testingPlans as any[]).map((tp) => {
                const isDaily = tp.dailyPriceCents != null;
                const planInterval: 'DAILY' | 'WEEKLY' = isDaily ? 'DAILY' : 'WEEKLY';
                const priceCents = isDaily ? tp.dailyPriceCents : tp.weeklyPriceCents;
                const displayName = String(tp.name ?? '').replace(/\s*Auto-Pay\b/gi, '').trim() || (isDaily ? 'Daily' : 'Weekly');
                const isCurrent =
                  subData?.subscription?.status === 'ACTIVE' &&
                  subData?.subscription?.plan?.code === tp.code &&
                  subData?.subscription?.interval === planInterval;
                return (
                  <Card key={tp.code} className={isCurrent ? 'border-[#3978F6]' : 'border-slate-200 dark:border-[#24344B]'}>
                    <CardContent className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">{displayName} Plan</span>
                          <Badge tone="blue">{isDaily ? 'Daily' : 'Weekly'}</Badge>
                          {isCurrent && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#3978F6]">
                              <CheckCircle2 className="h-3 w-3" /> Current
                            </span>
                          )}
                        </div>
                        <div className="flex items-baseline gap-1">
                          <span className="text-2xl font-bold text-slate-900 dark:text-white">
                            {formatUsd(priceCents, { showCents: true })}
                          </span>
                          <span className="text-xs text-slate-500">/ {isDaily ? 'day' : 'week'} USD</span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-[#A8B3C5]">
                          {isDaily
                            ? 'Billed daily in USD with instant PDF invoice delivery.'
                            : 'Billed weekly in USD with instant PDF invoice delivery.'}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        className="shrink-0"
                        loading={submittingPlan === tp.code}
                        disabled={!subData?.billingConfigured || isCurrent}
                        onClick={() => startCheckout(tp, planInterval)}
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        {isCurrent
                          ? 'Active Plan'
                          : `Subscribe (${formatUsd(priceCents, { showCents: true })}/${isDaily ? 'day' : 'week'})`}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Standard Infrastructure Plans (USD)</h2>
            <div className="flex gap-1">
              <Button
                variant={interval === 'MONTHLY' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setInterval('MONTHLY')}
              >
                Monthly
              </Button>
              <Button
                variant={interval === 'ANNUAL' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setInterval('ANNUAL')}
              >
                Annual (Save 17%)
              </Button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {plans
              .filter((p) => !p.isCustomPricing && p.monthlyPriceCents !== null && p.dailyPriceCents == null && p.weeklyPriceCents == null)
              .map((p) => {
                const isCurrent =
                  subData?.subscription?.status === 'ACTIVE' &&
                  subData?.subscription?.plan?.code === p.code &&
                  subData?.subscription?.interval === interval;
                return (
                  <Card key={p.code} className={isCurrent ? 'border-[#3978F6]' : ''}>
                    <CardContent className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="font-semibold text-slate-900 dark:text-white">{p.name}</div>
                        {isCurrent && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#3978F6]">
                            <CheckCircle2 className="h-3 w-3" /> Current
                          </span>
                        )}
                      </div>
                      <div className="text-2xl font-semibold text-slate-900 dark:text-white">
                        {formatUsd(
                          interval === 'ANNUAL' && p.annualPriceCents
                            ? Math.round(p.annualPriceCents / 12)
                            : p.monthlyPriceCents,
                          { showCents: false },
                        )}
                        <span className="text-xs font-normal text-slate-500">/mo</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                        {interval === 'ANNUAL' && p.annualPriceCents
                          ? `Billed ${formatUsd(p.annualPriceCents)} USD annually`
                          : 'Billed monthly in USD'}
                      </div>
                      <Button
                        size="sm"
                        className="w-full"
                        loading={submittingPlan === p.code}
                        disabled={!subData?.billingConfigured || isCurrent}
                        onClick={() => startCheckout(p)}
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        {isCurrent
                          ? 'Active Plan'
                          : subData?.subscription?.status === 'ACTIVE'
                            ? 'Switch Plan'
                            : 'Subscribe'}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
          </div>
        </div>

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
                title: 'Payment confirmed & subscription active',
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
