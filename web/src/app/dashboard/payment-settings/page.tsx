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
import { preloadPayPalCheckout } from '../../../components/paypal-card-checkout';
import { useAuth } from '../../../components/providers';
import { apiRequest } from '../../../lib/api-client';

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
  const [loading, setLoading] = useState(true);
  const [addCardOpen, setAddCardOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<SavedPaymentMethodItem | null>(null);
  const [removing, setRemoving] = useState(false);
  const [settingDefaultId, setSettingDefaultId] = useState<string | null>(null);
  const [billingEmail, setBillingEmail] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [togglingAutoPay, setTogglingAutoPay] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<PaymentSettingsResponse>('/billing/payment-settings');
      setData(res);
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

  // Preload encrypted card SDK with intent=authorize so "$1 auth + immediate void ($0 settled)" matches SDK intent
  useEffect(() => {
    if (data?.paypalClientId) {
      preloadPayPalCheckout(data.paypalClientId, data.paypalMode === 'live' ? 'live' : 'sandbox', 'authorize').catch(() => {});
    }
  }, [data?.paypalClientId, data?.paypalMode]);

  const handleToggleAutoPay = async () => {
    if (!data) return;
    setTogglingAutoPay(true);
    try {
      const next = !data.autoPayEnabled;
      const updated = await apiRequest<PaymentSettingsResponse>('/billing/payment-settings', {
        method: 'PATCH',
        body: { autoPayEnabled: next },
      });
      setData(updated);
      notify({
        tone: 'success',
        title: next ? 'Automatic billing enabled' : 'Automatic billing paused',
        description: next
          ? 'Your active plan will renew and charge automatically on schedule.'
          : 'Automatic renewal is paused. Your current billing period remains active until expiry.',
      });
    } catch (err) {
      notify({ tone: 'error', title: 'Update failed', description: (err as Error).message });
    } finally {
      setTogglingAutoPay(false);
    }
  };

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
        description: `All automatic PDF invoices will be sent to ${updated.billingEmail}.`,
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
      notify({ tone: 'success', title: 'Default card updated', description: `${pm.brand} •••• ${pm.last4} is now your default payment method.` });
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
      notify({ tone: 'success', title: 'Payment method removed', description: `${removeTarget.brand} •••• ${removeTarget.last4} has been removed.` });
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
        description: `Checked ${res.checked} subscription(s) · ${res.renewedVault + res.syncedPayPal} renewal(s) applied.`,
      });
      void load();
    } catch (err) {
      notify({ tone: 'error', title: 'Sync failed', description: (err as Error).message });
    } finally {
      setSyncing(false);
    }
  };

  const sub = data?.activeSubscription;

  return (
    <DashboardShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Payment Settings</h1>
              <Badge tone="blue">PCI-DSS · Auto-Pay</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
              Manage saved debit &amp; credit cards, automatic recurring billing preferences, and PDF invoice delivery for{' '}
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
                  <span>Automatic Billing</span>
                  <RefreshCw className="h-4 w-4 text-emerald-500" />
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <StatusBadge
                    status={data?.autoPayEnabled ? 'ACTIVE' : 'SUSPENDED'}
                    label={data?.autoPayEnabled ? 'Auto-Pay ON' : 'Auto-Pay Paused'}
                  />
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {data?.autoPayEnabled ? 'Charges automatically on renewal' : 'Manual renewal required'}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A8B3C5]">
                  <span>Next Automatic Charge</span>
                  <CalendarClock className="h-4 w-4 text-[#55A6FF]" />
                </div>
                <div className="mt-1.5 text-base font-semibold text-slate-900 dark:text-white">
                  {sub && sub.nextChargeAmountCents !== null
                    ? `${formatUsd(sub.nextChargeAmountCents, { showCents: true })} USD`
                    : 'No active plan'}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {sub?.currentPeriodEnd
                    ? `${formatIntervalLabel(sub.interval)} · ${new Date(sub.currentPeriodEnd).toLocaleString()}`
                    : 'Choose Daily ($1) or Weekly ($2) in Billing'}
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
                <div className="mt-0.5 text-[11px] text-slate-500">Sent automatically on every charge</div>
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
                Cards are bank-verified through encrypted hosted fields. CloudBase only retains tokenized identifiers and masked last-4 digits.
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
                  Add a Visa, Mastercard, American Express, or Discover card to verify it for your workspace and streamline automatic recurring billing.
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
                          <Badge tone={pm.autoChargeReady ? 'green' : 'neutral'}>
                            {pm.autoChargeReady ? 'Vault Auto-Charge Ready' : 'Bank Verified'}
                          </Badge>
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

        {/* Auto-Pay Preferences + Active Automatic Renewal Schedule */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Automatic Billing &amp; Receipt Preferences</CardTitle>
              <CardDescription>
                Control automatic subscription renewals and where official CloudBase USD PDF invoices are emailed.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 text-xs">
              {/* Master Auto-Pay Toggle */}
              <div className="flex items-start justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-[#24344B] dark:bg-[#08111F]">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Automatic Recurring Charges (Auto-Pay)
                  </div>
                  <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
                    Automatically renew your active plan (Daily $1/day, Weekly $2/week, Monthly, or Annual) at the end of each billing cycle without service interruption.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(data?.autoPayEnabled)}
                  disabled={togglingAutoPay || !data}
                  onClick={handleToggleAutoPay}
                  className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-[#3978F6] focus:ring-offset-2 dark:focus:ring-offset-[#08111F] disabled:opacity-50 ${
                    data?.autoPayEnabled ? 'bg-[#3978F6]' : 'bg-slate-300 dark:bg-[#24344B]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      data?.autoPayEnabled ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Billing Email Form */}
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
                    Every automatic daily, weekly, monthly, or annual charge emails a branded PDF receipt to this address.
                  </p>
                </div>
              </form>

              <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#A8B3C5]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <span>
                  Automatic retry policy: up to 4 dunning retries with instant email notifications before any account suspension. All charges are billed strictly in USD.
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Active Auto-Renewal Schedule</CardTitle>
                <CardDescription>Live server-verified recurring billing status for this organization.</CardDescription>
              </div>
              <Button variant="outline" size="sm" loading={syncing} onClick={handleSyncRenewals}>
                <RefreshCw className="h-3.5 w-3.5" /> Sync Now
              </Button>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              {sub ? (
                <>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5 dark:border-[#24344B] dark:bg-[#08111F]">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        CloudBase {sub.planName}
                      </span>
                      <StatusBadge status={sub.status} />
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Billing Cycle</span>
                      <span className="font-medium text-slate-900 dark:text-white">{formatIntervalLabel(sub.interval)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Recurring Amount</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white">
                        {sub.nextChargeAmountCents !== null ? `${formatUsd(sub.nextChargeAmountCents, { showCents: true })} USD` : 'Custom'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Next Automatic Charge</span>
                      <span className="font-mono text-slate-900 dark:text-white">
                        {sub.autoRenew && sub.currentPeriodEnd
                          ? new Date(sub.currentPeriodEnd).toLocaleString()
                          : 'Paused / Canceled at period end'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Renewal Engine</span>
                      <Badge tone={sub.billingEngine === 'CARD_ON_FILE' ? 'neutral' : 'green'}>
                        {sub.billingEngine === 'RECURRING_MANDATE'
                          ? 'Automatic Recurring Mandate'
                          : sub.billingEngine === 'VAULT_AUTO_CHARGE'
                            ? 'Vault Auto-Charge Active'
                            : 'Direct Card Checkout'}
                      </Badge>
                    </div>
                    {sub.lastAutoChargeAt && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Last Charge Verified</span>
                        <span className="text-slate-900 dark:text-white">{new Date(sub.lastAutoChargeAt).toLocaleString()}</span>
                      </div>
                    )}
                  </div>

                  {sub.lastAutoChargeError && (
                    <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>Last renewal warning: {sub.lastAutoChargeError}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <Link href="/dashboard/billing">
                      <Button size="sm">Switch Plan / Test Daily ($1) or Weekly ($2)</Button>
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
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">Ready for Automatic Billing</div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-[#A8B3C5]">
                      Start with the $1/day Daily Auto-Pay or $2/week Weekly Auto-Pay testing plan in Billing to watch automatic recurring charges &amp; PDF receipts run end-to-end.
                    </p>
                  </div>
                  <Link href="/dashboard/billing" className="inline-block">
                    <Button size="sm">Go to Billing &amp; Auto-Pay Plans</Button>
                  </Link>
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
