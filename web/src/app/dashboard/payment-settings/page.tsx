'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  FileText,
  Mail,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Star,
  Trash2,
  Wallet,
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
  Input,
  Skeleton,
  StatusBadge,
  useToast,
} from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { DashboardShell } from '../../../components/dashboard-shell';
import { AddPaymentMethodModal, type SavedPaymentMethodItem } from '../../../components/add-payment-method-modal';
import { useAuth } from '../../../components/providers';
import { apiRequest } from '../../../lib/api-client';
import { VPS_BACKUP_ADDON_PRICE_CENTS, type VpsInstanceDto } from '../../../lib/vps-types';

interface PaymentSettingsResponse {
  autoPayEnabled: boolean;
  billingEmail: string;
  billingConfigured: boolean;
  paypalClientId?: string;
  paypalMode?: 'sandbox' | 'live';
  paymentMethods: SavedPaymentMethodItem[];
  defaultPaymentMethod: SavedPaymentMethodItem | null;
  activeSubscription: {
    id: string;
    planCode: string;
    planName: string;
    status: string;
    interval: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'ANNUAL';
    paymentProvider?: string;
    autoRenew: boolean;
    cancelAtPeriodEnd: boolean;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    nextChargeAmountCents: number | null;
    lastAutoChargeAt: string | null;
    lastAutoChargeError: string | null;
    billingEngine: 'RECURRING_MANDATE' | 'VAULT_AUTO_CHARGE' | 'CARD_ON_FILE';
  } | null;
}

function CardBrandChip({ brand }: { brand: string }) {
  const b = brand.toUpperCase();
  if (b.includes('VISA')) {
    return (
      <span className="inline-flex h-7 w-12 items-center justify-center rounded border border-slate-200 bg-white font-sans text-[11px] font-extrabold tracking-tight text-[#1A1F71] dark:border-[#24344B]">
        VISA
      </span>
    );
  }
  if (b.includes('MASTER')) {
    return (
      <span className="inline-flex h-7 w-12 items-center justify-center rounded border border-slate-200 bg-white dark:border-[#24344B]">
        <span className="h-3.5 w-3.5 rounded-full bg-[#EB001B]" />
        <span className="-ml-1.5 h-3.5 w-3.5 rounded-full bg-[#F79E1B]/90" />
      </span>
    );
  }
  if (b.includes('AMEX') || b.includes('AMERICAN')) {
    return (
      <span className="inline-flex h-7 w-12 items-center justify-center rounded border border-[#016FD0] bg-[#016FD0] text-[10px] font-bold tracking-wider text-white">
        AMEX
      </span>
    );
  }
  return (
    <span className="inline-flex h-7 w-12 items-center justify-center rounded border border-slate-200 bg-slate-50 text-[10px] font-bold text-slate-700 dark:border-[#24344B] dark:bg-[#08111F] dark:text-slate-200">
      {b.slice(0, 4) || 'CARD'}
    </span>
  );
}

function formatIntervalLabel(interval: string): string {
  if (interval === 'DAILY') return 'Daily (every 24h)';
  if (interval === 'WEEKLY') return 'Weekly (every 7 days)';
  if (interval === 'ANNUAL') return 'Annual';
  return 'Monthly';
}

export default function PaymentSettingsPage() {
  const { activeOrg } = useAuth();
  const { notify } = useToast();
  const [data, setData] = useState<PaymentSettingsResponse | null>(null);
  const [vpsServers, setVpsServers] = useState<VpsInstanceDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [addCardOpen, setAddCardOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<SavedPaymentMethodItem | null>(null);
  const [removing, setRemoving] = useState(false);
  const [settingDefaultId, setSettingDefaultId] = useState<string | null>(null);
  const [billingEmail, setBillingEmail] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, servers] = await Promise.all([
        apiRequest<PaymentSettingsResponse>('/billing/payment-settings'),
        apiRequest<VpsInstanceDto[]>('/vps').catch(() => [] as VpsInstanceDto[]),
      ]);
      setData(res);
      setVpsServers(Array.isArray(servers) ? servers : []);
      setBillingEmail(res.billingEmail ?? '');
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load payment settings', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (activeOrg) void load();
  }, [activeOrg?.id, load]);

  const handleSaveBillingEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await apiRequest<PaymentSettingsResponse>('/billing/payment-settings', {
        method: 'PATCH',
        body: { billingEmail },
      });
      setData(updated);
      notify({
        tone: 'success',
        title: 'Billing receipt email saved',
        description: `PDF invoices will be sent to ${updated.billingEmail}.`,
      });
    } catch (err) {
      notify({ tone: 'error', title: 'Could not save email', description: (err as Error).message });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSetDefault = async (pm: SavedPaymentMethodItem) => {
    setSettingDefaultId(pm.id);
    try {
      await apiRequest(`/billing/payment-methods/${pm.id}/default`, { method: 'PATCH' });
      notify({
        tone: 'success',
        title: 'Default card updated',
        description: `${pm.brand} •••• ${pm.last4} is now your default payment method.`,
      });
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Update failed', description: (err as Error).message });
    } finally {
      setSettingDefaultId(null);
    }
  };

  const handleRemoveCard = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await apiRequest(`/billing/payment-methods/${removeTarget.id}`, { method: 'DELETE' });
      notify({
        tone: 'success',
        title: 'Payment method removed',
        description: `${removeTarget.brand} •••• ${removeTarget.last4} has been removed.`,
      });
      setRemoveTarget(null);
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Removal failed', description: (err as Error).message });
    } finally {
      setRemoving(false);
    }
  };

  const handleSyncRenewals = async () => {
    setSyncing(true);
    try {
      const res = await apiRequest<{ checked: number; renewedVault: number; syncedPayPal: number; failed: number }>(
        '/billing/subscriptions/sync',
        { method: 'POST' },
      );
      notify({
        tone: 'success',
        title: 'Billing schedule synchronized',
        description: `Checked ${res.checked} billing schedule(s) · ${res.renewedVault + res.syncedPayPal} renewal(s) applied.`,
      });
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Sync failed', description: (err as Error).message });
    } finally {
      setSyncing(false);
    }
  };

  const sub = data?.activeSubscription;
  const activeVps = vpsServers.filter(
    (s) => s.status === 'ACTIVE' || s.status === 'STOPPED' || s.status === 'PROVISIONING' || s.status === 'REINSTALLING',
  );
  const activeBackupVps = activeVps.filter((s) => Boolean(s.backup?.enabled));
  const activeVpsMonthlyCents = activeVps.reduce(
    (sum, s) => sum + (s.interval === 'ANNUAL' ? Math.round(s.priceCents / 12) : s.priceCents ?? 0),
    0,
  );
  const activeBackupsMonthlyCents = activeBackupVps.reduce(
    (sum, s) => sum + (s.backup?.priceCents ?? VPS_BACKUP_ADDON_PRICE_CENTS),
    0,
  );
  const totalMonthlyEquivalentCents = activeVpsMonthlyCents + activeBackupsMonthlyCents;

  // Pick the earliest upcoming billing renewal across active VPS servers, Backup Add-ons & custom subscription
  const upcomingRenewals: Array<{ date: Date; amountCents: number; label: string; interval: string }> = [];
  for (const srv of activeVps) {
    if (srv.currentPeriodEnd && !srv.cancelAtPeriodEnd) {
      upcomingRenewals.push({
        date: new Date(srv.currentPeriodEnd),
        amountCents: srv.priceCents,
        label: srv.label,
        interval: srv.interval === 'ANNUAL' ? 'Yearly' : 'Monthly',
      });
    }
    if (srv.backup?.enabled && srv.backup.periodEnd && !srv.backup.cancelAtPeriodEnd) {
      upcomingRenewals.push({
        date: new Date(srv.backup.periodEnd),
        amountCents: srv.backup.priceCents,
        label: `Backup — ${srv.label}`,
        interval: 'Monthly',
      });
    }
  }
  if (
    sub?.currentPeriodEnd &&
    !sub.cancelAtPeriodEnd &&
    sub.status !== 'TRIALING' &&
    sub.paymentProvider !== 'ADMIN_TRIAL' &&
    sub.nextChargeAmountCents != null &&
    sub.nextChargeAmountCents > 0
  ) {
    upcomingRenewals.push({
      date: new Date(sub.currentPeriodEnd),
      amountCents: sub.nextChargeAmountCents,
      label: sub.planName,
      interval: formatIntervalLabel(sub.interval),
    });
  }
  upcomingRenewals.sort((a, b) => a.date.getTime() - b.date.getTime());
  const nextRenewal = upcomingRenewals[0] ?? null;

  const hasActiveBilling = activeVps.length > 0 || activeBackupVps.length > 0 || Boolean(sub);
  const primaryStatus =
    activeVps.length > 0
      ? activeVps.some((s) => s.status === 'ACTIVE')
        ? 'ACTIVE'
        : activeVps[0].status
      : sub?.status ?? 'INACTIVE';

  const statusParts: string[] = [];
  if (activeVps.length > 0) {
    statusParts.push(activeVps.length === 1 ? `${activeVps[0].label} (${activeVps[0].plan.name})` : `${activeVps.length} Cloud VPS`);
  }
  if (activeBackupVps.length > 0) {
    statusParts.push(`${activeBackupVps.length} Backup Add-on${activeBackupVps.length === 1 ? '' : 's'}`);
  }
  if (sub) {
    statusParts.push(sub.planName.replace(/\s*Auto-Pay\b/gi, '').trim());
  }
  const statusSubtitle = statusParts.length > 0 ? statusParts.join(' · ') : 'Deploy a Cloud VPS in Billing';

  return (
    <DashboardShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Payment Settings</h1>
              <Badge tone="blue">PCI-DSS Encrypted</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
              Manage saved debit &amp; credit cards, Cloud VPS billing schedules, and PDF invoice delivery for{' '}
              <strong className="text-slate-900 dark:text-white">{activeOrg?.name}</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href="/dashboard/billing">
              <Button variant="outline" size="sm">
                <CreditCard className="h-3.5 w-3.5" /> Plans &amp; Billing
              </Button>
            </Link>
            <Link href="/dashboard/invoices">
              <Button variant="outline" size="sm">
                <FileText className="h-3.5 w-3.5" /> Invoices
              </Button>
            </Link>
            <Button
              size="sm"
              disabled={!data?.billingConfigured || !data?.paypalClientId}
              onClick={() => setAddCardOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" /> Add Payment Card
            </Button>
          </div>
        </div>

        {/* KPI Overview Strip */}
        {loading && !data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                  <span>Default Card</span>
                  <Wallet className="h-4 w-4 text-[#3978F6]" />
                </div>
                <div className="mt-1.5 text-base font-semibold text-slate-900 dark:text-white">
                  {data?.defaultPaymentMethod
                    ? `${data.defaultPaymentMethod.brand} •••• ${data.defaultPaymentMethod.last4}`
                    : 'No card saved'}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {data?.defaultPaymentMethod?.expiryMonth && data?.defaultPaymentMethod?.expiryYear
                    ? `Expires ${String(data.defaultPaymentMethod.expiryMonth).padStart(2, '0')}/${String(data.defaultPaymentMethod.expiryYear).slice(-2)}`
                    : 'Add a card below'}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                  <span>Billing Status</span>
                  <ShieldCheck className="h-4 w-4 text-emerald-500" />
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <StatusBadge
                    status={primaryStatus}
                    label={hasActiveBilling ? primaryStatus : 'No Active Servers'}
                  />
                </div>
                <div className="mt-1 truncate text-[11px] text-slate-500">{statusSubtitle}</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                  <span>Next Billing Date</span>
                  <CalendarClock className="h-4 w-4 text-[#55A6FF]" />
                </div>
                <div className="mt-1.5 text-base font-semibold text-slate-900 dark:text-white">
                  {nextRenewal
                    ? `${formatUsd(nextRenewal.amountCents, { showCents: true })} USD`
                    : activeVps.length > 0
                      ? `${formatUsd(totalMonthlyEquivalentCents, { showCents: true })} USD / mo`
                      : 'No upcoming charge'}
                </div>
                <div className="mt-0.5 truncate text-[11px] text-slate-500">
                  {nextRenewal
                    ? `${nextRenewal.label} · ${nextRenewal.interval} · ${nextRenewal.date.toLocaleDateString(undefined, { timeZone: 'UTC' })}`
                    : activeVps.length > 0
                      ? 'Auto-renewal managed per Cloud VPS & Backup'
                      : 'Deploy a Cloud VPS to start billing'}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                  <span>PDF Invoice Email</span>
                  <Mail className="h-4 w-4 text-[#3978F6]" />
                </div>
                <div className="mt-1.5 truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {data?.billingEmail || 'Not configured'}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">Sent after every payment</div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Saved Payment Methods Section */}
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Saved Payment Methods</CardTitle>
              <CardDescription>
                Cards are bank-verified through encrypted hosted fields. Database Orbit only retains tokenized identifiers and masked last-4 digits.
              </CardDescription>
            </div>
            <Button
              size="sm"
              disabled={!data?.billingConfigured || !data?.paypalClientId}
              onClick={() => setAddCardOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" /> Add Card
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading && !data ? (
              <Skeleton className="h-20 w-full" />
            ) : (data?.paymentMethods ?? []).length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 px-6 py-10 text-center dark:border-[#24344B]">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-slate-100 text-[#3978F6] dark:bg-[#16263E] dark:text-[#55A6FF]">
                  <CreditCard className="h-5 w-5" />
                </div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">No payment cards saved yet</h4>
                <p className="mt-1 max-w-md text-xs text-slate-600 dark:text-[#A8B3C5]">
                  Add a Visa, Mastercard, American Express, or Discover card to keep on file for your Cloud VPS renewals.
                </p>
                <Button
                  className="mt-4"
                  size="sm"
                  disabled={!data?.billingConfigured || !data?.paypalClientId}
                  onClick={() => setAddCardOpen(true)}
                >
                  <Plus className="h-3.5 w-3.5" /> Add Debit or Credit Card
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-[#24344B] dark:border-[#24344B]">
                {(data?.paymentMethods ?? []).map((pm) => (
                  <div
                    key={pm.id}
                    className="flex flex-wrap items-center justify-between gap-4 p-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-[#0D182A]"
                  >
                    <div className="flex items-center gap-3.5">
                      <CardBrandChip brand={pm.brand} />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white">
                            •••• •••• •••• {pm.last4}
                          </span>
                          {pm.isDefault && <Badge tone="blue">Default</Badge>}
                          <Badge tone="green">Verified</Badge>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500 dark:text-[#A8B3C5]">
                          {pm.cardholderName ? `${pm.cardholderName} · ` : ''}
                          {pm.expiryMonth && pm.expiryYear
                            ? `Expires ${String(pm.expiryMonth).padStart(2, '0')}/${pm.expiryYear}`
                            : 'Active card'}
                          {' · '}Verified {new Date(pm.verifiedAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {!pm.isDefault && (
                        <Button
                          variant="outline"
                          size="sm"
                          loading={settingDefaultId === pm.id}
                          onClick={() => handleSetDefault(pm)}
                        >
                          <Star className="h-3.5 w-3.5" /> Set Default
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" onClick={() => setRemoveTarget(pm)}>
                        <Trash2 className="h-3.5 w-3.5 text-red-500" /> Remove
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Receipt Preferences + Active Billing Schedule */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Billing &amp; Receipt Preferences</CardTitle>
              <CardDescription>
                Choose where official Database Orbit USD PDF invoices are emailed after every payment.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 text-xs">
              <form onSubmit={handleSaveBillingEmail} className="space-y-3">
                <div>
                  <label htmlFor="billing-receipt-email" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                    Billing &amp; PDF Invoice Email
                  </label>
                  <div className="flex gap-2">
                    <Input
                      id="billing-receipt-email"
                      type="email"
                      required
                      value={billingEmail}
                      onChange={(e) => setBillingEmail(e.target.value)}
                      placeholder="billing@company.com"
                    />
                    <Button type="submit" size="md" loading={savingSettings}>
                      Save
                    </Button>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Official branded PDF receipts are emailed to this address for every paid invoice.
                  </p>
                </div>
              </form>

              <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#A8B3C5]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <span>
                  All billing is processed in USD over 256-bit TLS encrypted connections with server-side verification and full invoice history.
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Active Subscriptions &amp; Billing Schedule</CardTitle>
                <CardDescription>Live Cloud VPS servers, Automated Backups, and active plans for this organization.</CardDescription>
              </div>
              <Button variant="outline" size="sm" loading={syncing} onClick={handleSyncRenewals}>
                <RefreshCw className="h-3.5 w-3.5" /> Sync Now
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              {hasActiveBilling ? (
                <>
                  {activeVps.length > 0 && (
                    <div className="space-y-2.5">
                      {activeVps.map((srv) => (
                        <div
                          key={srv.id}
                          className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2 dark:border-[#24344B] dark:bg-[#08111F]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <Link
                              href={`/dashboard/vps/${srv.id}`}
                              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:text-[#3978F6] dark:text-white dark:hover:text-[#55A6FF]"
                            >
                              <Server className="h-3.5 w-3.5 text-[#3978F6]" />
                              {srv.label}
                            </Link>
                            <StatusBadge status={srv.status} />
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Server Plan</span>
                            <span className="font-medium text-slate-900 dark:text-white">
                              {srv.plan.name} · {srv.os.name}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">{srv.trial?.active ? 'Free Trial Rate' : srv.interval === 'ANNUAL' ? 'Yearly Rate' : 'Monthly Rate'}</span>
                            <span className="font-mono font-semibold text-slate-900 dark:text-white">
                              {srv.trial?.active
                                ? `$0.00 Trial (then ${formatUsd(srv.priceCents, { showCents: true })} USD / ${srv.interval === 'ANNUAL' ? 'yr' : 'mo'})`
                                : `${formatUsd(srv.priceCents, { showCents: true })} USD / ${srv.interval === 'ANNUAL' ? 'yr' : 'mo'}`}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">{srv.trial?.active ? 'Trial Ends (Auto-Bills)' : 'Next Billing Date'}</span>
                            <span className="font-mono text-slate-900 dark:text-white">
                              {srv.cancelAtPeriodEnd
                                ? `Cancels ${srv.currentPeriodEnd ? new Date(srv.currentPeriodEnd).toLocaleDateString(undefined, { timeZone: 'UTC' }) : 'at period end'}`
                                : srv.currentPeriodEnd
                                  ? `${new Date(srv.currentPeriodEnd).toLocaleDateString(undefined, { timeZone: 'UTC' })} (${srv.autoRenew ? 'Auto-Renew' : 'Manual'})`
                                  : srv.interval === 'ANNUAL'
                                    ? 'Yearly'
                                    : 'Monthly'}
                            </span>
                          </div>
                          {srv.lastChargeError && (
                            <div className="flex items-start gap-2 rounded border border-red-200 bg-red-50 p-2 text-[11px] text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                              <span>{srv.lastChargeError}</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {activeBackupVps.length > 0 && (
                    <div className="space-y-2.5">
                      {activeBackupVps.map((srv) => {
                        const bk = srv.backup!;
                        return (
                          <div
                            key={`backup-${srv.id}`}
                            className="rounded-lg border border-emerald-500/30 bg-emerald-500/[0.04] p-3.5 space-y-2 dark:border-emerald-500/30 dark:bg-emerald-500/[0.06]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <Link
                                href="/dashboard/backups"
                                className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:text-[#3978F6] dark:text-white dark:hover:text-[#55A6FF]"
                              >
                                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                                Automated Cloud Backup — {srv.label}
                              </Link>
                              <StatusBadge
                                status={bk.cancelAtPeriodEnd ? 'CANCELED' : 'ACTIVE'}
                                label={bk.cancelAtPeriodEnd ? 'Ends at Period End' : 'ACTIVE'}
                              />
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">Protected Server</span>
                              <span className="font-medium text-slate-900 dark:text-white">
                                {srv.label} ({srv.plan.name})
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">Backup Add-on Rate</span>
                              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                                {formatUsd(bk.priceCents, { showCents: true })} USD / mo
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">Next Billing Date</span>
                              <span className="font-mono text-slate-900 dark:text-white">
                                {bk.cancelAtPeriodEnd
                                  ? `Ends ${bk.periodEnd ? new Date(bk.periodEnd).toLocaleDateString(undefined, { timeZone: 'UTC' }) : 'at period end'}`
                                  : bk.periodEnd
                                    ? `${new Date(bk.periodEnd).toLocaleDateString(undefined, { timeZone: 'UTC' })} (${bk.autoRenew ? 'Auto-Renew' : 'Manual'})`
                                    : 'Monthly'}
                              </span>
                            </div>
                            {bk.lastChargeError && (
                              <div className="flex items-start gap-2 rounded border border-red-200 bg-red-50 p-2 text-[11px] text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                <span>{bk.lastChargeError}</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {sub && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2 dark:border-[#24344B] dark:bg-[#08111F]">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          Database Orbit {sub.planName.replace(/\s*Auto-Pay\b/gi, '').trim() || sub.planName}
                        </span>
                        <StatusBadge
                          status={sub.status}
                          label={sub.status === 'TRIALING' ? 'Free Trial' : undefined}
                        />
                      </div>
                      {sub.status === 'TRIALING' || sub.paymentProvider === 'ADMIN_TRIAL' || sub.planCode === 'free-trial' ? (
                        <>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Trial Price</span>
                            <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                              $0.00 USD (No Invoice)
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Trial Window</span>
                            <span className="font-mono text-slate-900 dark:text-white">
                              {sub.currentPeriodStart ? new Date(sub.currentPeriodStart).toLocaleDateString(undefined, { timeZone: 'UTC' }) : '—'}
                              {' → '}
                              {sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd).toLocaleDateString(undefined, { timeZone: 'UTC' }) : '—'}
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Billing Cycle</span>
                            <span className="font-medium text-slate-900 dark:text-white">{formatIntervalLabel(sub.interval)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Plan Amount</span>
                            <span className="font-mono font-semibold text-slate-900 dark:text-white">
                              {sub.nextChargeAmountCents !== null
                                ? `${formatUsd(sub.nextChargeAmountCents, { showCents: true })} USD`
                                : 'Custom'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500">Next Billing Date</span>
                            <span className="font-mono text-slate-900 dark:text-white">
                              {sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd).toLocaleDateString(undefined, { timeZone: 'UTC' }) : 'N/A'}
                            </span>
                          </div>
                        </>
                      )}
                      {sub.lastAutoChargeError && (
                        <div className="flex items-start gap-2 rounded border border-red-200 bg-red-50 p-2 text-[11px] text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>Payment notice: {sub.lastAutoChargeError}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <Link href="/dashboard/vps">
                      <Button size="sm">Manage Cloud VPS</Button>
                    </Link>
                    <Link href="/dashboard/backups">
                      <Button variant="outline" size="sm">Manage Backups</Button>
                    </Link>
                    <Link href="/dashboard/invoices">
                      <Button variant="outline" size="sm">View Paid Receipts</Button>
                    </Link>
                  </div>
                </>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center space-y-3 dark:border-[#24344B]">
                  <CheckCircle2 className="mx-auto h-7 w-7 text-[#3978F6]" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">No Active Cloud Servers</div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-[#A8B3C5]">
                      Deploy a Linux or Windows Cloud VPS server to activate monthly USD billing and automatic renewals.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    <Link href="/dashboard/vps/new" className="inline-block">
                      <Button size="sm">Deploy Cloud VPS</Button>
                    </Link>
                    <Link href="/dashboard/billing" className="inline-block">
                      <Button variant="outline" size="sm">View Server Plans</Button>
                    </Link>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {data?.paypalClientId && (
        <AddPaymentMethodModal
          open={addCardOpen}
          onClose={() => setAddCardOpen(false)}
          clientId={data.paypalClientId}
          mode={data.paypalMode === 'live' ? 'live' : 'sandbox'}
          onSaved={(pm) => {
            notify({
              tone: 'success',
              title: 'Card verified & saved',
              description: `${pm.brand} •••• ${pm.last4} was bank-verified ($0.00 settled) and saved to Payment Settings.`,
            });
            setAddCardOpen(false);
            void load();
          }}
        />
      )}

      <ConfirmDestructiveModal
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title={`Remove card ending in ${removeTarget?.last4 ?? ''}`}
        warning="This card will be removed from your organization's Payment Settings and any stored payment token will be revoked."
        expectedValue={removeTarget?.last4 ?? ''}
        confirmLabel="Remove Card"
        loading={removing}
        onConfirm={handleRemoveCard}
      />
    </DashboardShell>
  );
}
