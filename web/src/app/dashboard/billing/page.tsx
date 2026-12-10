'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, CreditCard, RefreshCw, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, StatusBadge, useToast, type Column } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { DashboardShell } from '../../../components/dashboard-shell';
import { useAuth } from '../../../components/providers';
import { apiRequest } from '../../../lib/api-client';

export default function BillingPage() {
  const { activeOrg } = useAuth();
  const { notify } = useToast();
  const [subData, setSubData] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [submittingPlan, setSubmittingPlan] = useState<string | null>(null);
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

  // Verify Flutterwave redirect server-side (never trusts URL parameters alone)
  useEffect(() => {
    if (!activeOrg || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const transactionId = params.get('transaction_id');
    const txRef = params.get('tx_ref') ?? undefined;
    const status = params.get('status');

    if (status === 'cancelled' || status === 'canceled') {
      notify({ tone: 'info', title: 'Checkout canceled', description: 'No charge was completed on Flutterwave.' });
      window.history.replaceState({}, '', '/dashboard/billing');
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
            description: 'Your USD Flutterwave payment was confirmed server-side and recorded in the billing ledger.',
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

  const startCheckout = async (planCode: string) => {
    setSubmittingPlan(planCode);
    try {
      const endpoint = subData?.subscription?.status === 'ACTIVE' ? '/billing/change-plan' : '/billing/checkout';
      const res = await apiRequest<{ url?: string }>(endpoint, {
        method: 'POST',
        body: { planCode, interval },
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

  const invoiceColumns: Column<any>[] = [
    { key: 'num', header: 'Invoice', render: (r) => <span className="font-mono text-xs">{r.number ?? r.id}</span> },
    { key: 'due', header: 'Amount Due', render: (r) => formatUsd(r.amountDueCents, { showCents: true }) },
    { key: 'paid', header: 'Paid (USD)', render: (r) => formatUsd(r.amountPaidCents, { showCents: true }) },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'date', header: 'Issued', render: (r) => new Date(r.issuedAt ?? r.createdAt).toLocaleDateString() },
  ];

  const isFlutterwave = (subData?.paymentProvider ?? 'flutterwave') === 'flutterwave';

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Billing &amp; Subscriptions (USD)</h1>
              <Badge tone="blue">{isFlutterwave ? 'Flutterwave USD' : 'Stripe USD'}</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
              All subscriptions are billed in USD via Flutterwave Hosted Checkout and confirmed exclusively through
              server-side transaction verification and signed webhooks.
            </p>
          </div>
          <div className="flex items-center gap-2">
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
            <span>Verifying your Flutterwave USD transaction server-side…</span>
          </div>
        )}

        {subData && !subData.billingConfigured && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Flutterwave API keys (<code>FLUTTERWAVE_SECRET_KEY</code> and <code>FLUTTERWAVE_WEBHOOK_SECRET_HASH</code>) are not
              configured on this server yet. Checkout buttons will activate immediately once your Flutterwave keys are
              added to the backend environment.
            </span>
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Current Subscription</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 text-xs">
            {subData?.subscription ? (
              <>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-semibold text-slate-900 dark:text-white">
                      {subData.subscription.plan.name}
                    </span>
                    {subData.subscription.cancelAtPeriodEnd && (
                      <Badge tone="amber">Cancels at period end</Badge>
                    )}
                  </div>
                  <div className="text-slate-500 dark:text-[#A8B3C5]">
                    Interval: {subData.subscription.interval} · Gateway: Flutterwave (USD) · Estimated overage:{' '}
                    {formatUsd(subData.overage?.estimatedCents ?? 0, { showCents: true })}
                  </div>
                  {subData.subscription.currentPeriodEnd && (
                    <div className="text-[11px] text-slate-400">
                      Current period ends {new Date(subData.subscription.currentPeriodEnd).toLocaleDateString()}
                    </div>
                  )}
                </div>
                <StatusBadge status={subData.subscription.status} />
              </>
            ) : (
              <p className="text-slate-500 dark:text-[#A8B3C5]">
                No active subscription yet. Choose a USD plan below to subscribe securely via Flutterwave Checkout.
              </p>
            )}
          </CardContent>
        </Card>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Available Plans (USD)</h2>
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

          <div className="grid gap-4 md:grid-cols-4">
            {plans
              .filter((p) => !p.isCustomPricing)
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
                        onClick={() => startCheckout(p.code)}
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        {isCurrent
                          ? 'Active Plan'
                          : subData?.subscription?.status === 'ACTIVE'
                            ? 'Switch via Flutterwave'
                            : 'Pay with Flutterwave'}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
          </div>
        </div>

        <DataTable
          columns={invoiceColumns}
          rows={invoices}
          rowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No invoices yet"
          emptyDescription="Paid USD invoices appear here immediately after Flutterwave verifies a subscription payment."
        />
      </div>
    </DashboardShell>
  );
}
