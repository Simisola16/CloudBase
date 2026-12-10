'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, ExternalLink } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, DataTable, StatusBadge, useToast, type Column } from '@cloudbase/ui';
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
  const [interval, setInterval] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');

  const load = async () => {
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
  };

  useEffect(() => {
    if (activeOrg) load();
  }, [activeOrg?.id]);

  const startCheckout = async (planCode: string) => {
    try {
      const res = await apiRequest<{ url: string }>('/billing/checkout', {
        method: 'POST',
        body: { planCode, interval },
      });
      if (res.url) window.location.href = res.url;
    } catch (err) {
      notify({ tone: 'error', title: 'Checkout unavailable', description: (err as Error).message });
    }
  };

  const openPortal = async () => {
    try {
      const res = await apiRequest<{ url: string }>('/billing/portal', { method: 'POST' });
      if (res.url) window.location.href = res.url;
    } catch (err) {
      notify({ tone: 'error', title: 'Portal unavailable', description: (err as Error).message });
    }
  };

  const cancelSub = async () => {
    try {
      await apiRequest('/billing/cancel', { method: 'POST', body: { atPeriodEnd: true } });
      notify({ tone: 'success', title: 'Cancellation scheduled', description: 'Your subscription will remain active until the end of the billing period.' });
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Cancel failed', description: (err as Error).message });
    }
  };

  const invoiceColumns: Column<any>[] = [
    { key: 'num', header: 'Invoice', render: (r) => <span className="font-mono text-xs">{r.number ?? r.id}</span> },
    { key: 'due', header: 'Amount Due', render: (r) => formatUsd(r.amountDueCents, { showCents: true }) },
    { key: 'paid', header: 'Paid', render: (r) => formatUsd(r.amountPaidCents, { showCents: true }) },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'date', header: 'Issued', render: (r) => new Date(r.issuedAt ?? r.createdAt).toLocaleDateString() },
  ];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Billing &amp; Subscriptions (USD)</h1>
            <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
              Subscriptions are processed via Stripe Checkout and confirmed exclusively via verified Stripe webhooks.
            </p>
          </div>
          {subData?.subscription && (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={openPortal}><ExternalLink className="h-3.5 w-3.5" /> Stripe Customer Portal</Button>
              {!subData.subscription.cancelAtPeriodEnd && (
                <Button variant="danger" size="sm" onClick={cancelSub}>Cancel at Period End</Button>
              )}
            </div>
          )}
        </div>

        {subData && !subData.billingConfigured && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Stripe billing keys (`STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`) are not configured on this server yet.
              Checkout buttons will activate once Stripe credentials are provided.
            </span>
          </div>
        )}

        <Card>
          <CardHeader><CardTitle>Current Subscription</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 text-xs">
            {subData?.subscription ? (
              <>
                <div className="space-y-1">
                  <div className="text-lg font-semibold text-slate-900 dark:text-white">{subData.subscription.plan.name}</div>
                  <div className="text-slate-500">Interval: {subData.subscription.interval} · Estimated overage: {formatUsd(subData.overage?.estimatedCents ?? 0, { showCents: true })}</div>
                </div>
                <StatusBadge status={subData.subscription.status} />
              </>
            ) : (
              <p className="text-slate-500">No active subscription. Choose a plan below to subscribe via Stripe Checkout.</p>
            )}
          </CardContent>
        </Card>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Available Plans (USD)</h2>
            <div className="flex gap-1">
              <Button variant={interval === 'MONTHLY' ? 'primary' : 'outline'} size="sm" onClick={() => setInterval('MONTHLY')}>Monthly</Button>
              <Button variant={interval === 'ANNUAL' ? 'primary' : 'outline'} size="sm" onClick={() => setInterval('ANNUAL')}>Annual</Button>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-4">
            {plans.filter((p) => !p.isCustomPricing).map((p) => (
              <Card key={p.code}>
                <CardContent className="space-y-3">
                  <div className="font-semibold text-slate-900 dark:text-white">{p.name}</div>
                  <div className="text-2xl font-semibold">
                    {formatUsd(interval === 'ANNUAL' && p.annualPriceCents ? Math.round(p.annualPriceCents / 12) : p.monthlyPriceCents, { showCents: false })}
                    <span className="text-xs font-normal text-slate-500">/mo</span>
                  </div>
                  <Button
                    size="sm"
                    className="w-full"
                    disabled={!subData?.billingConfigured}
                    onClick={() => startCheckout(p.code)}
                  >
                    Subscribe
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        <DataTable columns={invoiceColumns} rows={invoices} rowKey={(r) => r.id} loading={loading} emptyTitle="No invoices yet" emptyDescription="Invoices appear here after Stripe finalizes a billing period." />
      </div>
    </DashboardShell>
  );
}
