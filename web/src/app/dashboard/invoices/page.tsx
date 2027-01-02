'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Mail,
  RefreshCw,
  Send,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CloudbaseLogo,
  DataTable,
  Input,
  Modal,
  StatusBadge,
  useToast,
  type Column,
} from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { DashboardShell } from '../../../components/dashboard-shell';
import { useAuth } from '../../../components/providers';
import { apiDownloadBlob, apiRequest } from '../../../lib/api-client';

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

export default function InvoicesPage() {
  const { activeOrg, user } = useAuth();
  const { notify } = useToast();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PAID' | 'OPEN' | 'VOID'>('ALL');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [emailModalInvoice, setEmailModalInvoice] = useState<any | null>(null);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await apiRequest<any[]>('/billing/invoices');
      setInvoices(Array.isArray(rows) ? rows : []);
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load invoices', description: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (activeOrg) void load();
  }, [activeOrg?.id, load]);

  const handleDownloadPdf = async (inv: any) => {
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
      notify({ tone: 'success', title: 'Invoice PDF downloaded', description: filename });
    } catch (err) {
      notify({ tone: 'error', title: 'PDF download failed', description: (err as Error).message });
    } finally {
      setDownloadingId(null);
    }
  };

  const openEmailModal = (inv: any) => {
    setEmailModalInvoice(inv);
    setRecipientEmail(inv.organization?.owner?.email || user?.email || '');
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailModalInvoice) return;
    setSendingEmail(true);
    try {
      const res = await apiRequest<{ sent: boolean; configured: boolean; recipient: string; message: string }>(
        `/billing/invoices/${emailModalInvoice.id}/email`,
        {
          method: 'POST',
          body: { email: recipientEmail.trim() || undefined },
        },
      );
      if (res.sent) {
        notify({ tone: 'success', title: 'Invoice PDF emailed', description: res.message });
      } else {
        notify({
          tone: 'info',
          title: res.configured ? 'Email delivery failed' : 'Email service awaiting server setup',
          description: res.message,
        });
      }
      setEmailModalInvoice(null);
    } catch (err) {
      notify({ tone: 'error', title: 'Unable to send invoice', description: (err as Error).message });
    } finally {
      setSendingEmail(false);
    }
  };

  const summary = useMemo(() => {
    const totalPaidCents = invoices.reduce((acc, i) => acc + Number(i.amountPaidCents ?? 0), 0);
    const openBalanceCents = invoices.reduce(
      (acc, i) => acc + Math.max(0, Number(i.amountDueCents ?? 0) - Number(i.amountPaidCents ?? 0)),
      0,
    );
    const paidCount = invoices.filter((i) => i.status === 'PAID').length;
    return { totalPaidCents, openBalanceCents, paidCount, totalCount: invoices.length };
  }, [invoices]);

  const filtered = useMemo(() => {
    if (statusFilter === 'ALL') return invoices;
    return invoices.filter((i) => i.status === statusFilter);
  }, [invoices, statusFilter]);

  const columns: Column<any>[] = [
    {
      key: 'number',
      header: 'Invoice #',
      sortable: true,
      sortValue: (r) => r.number ?? r.id,
      render: (r) => (
        <div>
          <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
            {r.number ?? `CB-${r.id.slice(-8).toUpperCase()}`}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
            {r.lineDescription || (r.subscription?.plan?.name ? `Database Orbit ${r.subscription.plan.name}` : 'Infrastructure Plan')}
          </div>
        </div>
      ),
    },
    {
      key: 'period',
      header: 'Billing Period',
      render: (r) => (
        <span className="text-xs text-slate-600 dark:text-[#A8B3C5]">
          {r.periodStart && r.periodEnd
            ? `${formatShortDate(r.periodStart)} – ${formatShortDate(r.periodEnd)}`
            : formatShortDate(r.issuedAt ?? r.createdAt)}
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'Amount (USD)',
      sortable: true,
      sortValue: (r) => r.amountDueCents,
      render: (r) => (
        <span className="font-semibold text-slate-900 dark:text-white">
          {formatUsd(r.amountDueCents, { showCents: true })}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'issued',
      header: 'Issued',
      sortable: true,
      sortValue: (r) => new Date(r.issuedAt ?? r.createdAt).getTime(),
      render: (r) => <span className="text-xs text-slate-500">{formatShortDate(r.issuedAt ?? r.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button variant="outline" size="sm" onClick={() => setSelectedInvoice(r)}>
            <Eye className="h-3.5 w-3.5" /> View
          </Button>
          <Button
            variant="outline"
            size="sm"
            loading={downloadingId === r.id}
            onClick={() => handleDownloadPdf(r)}
          >
            <Download className="h-3.5 w-3.5" /> PDF
          </Button>
          <Button variant="ghost" size="sm" onClick={() => openEmailModal(r)}>
            <Mail className="h-3.5 w-3.5" /> Email
          </Button>
        </div>
      ),
    },
  ];

  const previewPeriod =
    selectedInvoice?.periodStart && selectedInvoice?.periodEnd
      ? `${formatShortDate(selectedInvoice.periodStart)} – ${formatShortDate(selectedInvoice.periodEnd)}`
      : formatShortDate(selectedInvoice?.issuedAt ?? selectedInvoice?.createdAt);
  const previewBalance = selectedInvoice
    ? Math.max(0, Number(selectedInvoice.amountDueCents ?? 0) - Number(selectedInvoice.amountPaidCents ?? 0))
    : 0;

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Invoices &amp; Receipts</h1>
              <Badge tone="blue">PDF · USD</Badge>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
              View, download professional PDF receipts, or email copies of your Database Orbit USD invoices anytime.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/dashboard/billing">
              <Button variant="outline" size="sm">Manage Plan</Button>
            </Link>
            <Button variant="outline" size="sm" onClick={load} loading={loading}>
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent>
              <div className="text-xs text-slate-500 dark:text-[#A8B3C5]">Total Paid (USD)</div>
              <div className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
                {formatUsd(summary.totalPaidCents, { showCents: true })}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <div className="text-xs text-slate-500 dark:text-[#A8B3C5]">Paid Invoices</div>
              <div className="mt-1 flex items-center gap-2 text-2xl font-semibold text-slate-900 dark:text-white">
                {summary.paidCount}
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <div className="text-xs text-slate-500 dark:text-[#A8B3C5]">Open Balance</div>
              <div className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
                {formatUsd(summary.openBalanceCents, { showCents: true })}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <div className="text-xs text-slate-500 dark:text-[#A8B3C5]">Auto-Email Delivery</div>
              <div className="mt-1 truncate text-sm font-semibold text-slate-900 dark:text-white">
                {user?.email ?? 'Workspace Email'}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">Sent automatically on payment</div>
            </CardContent>
          </Card>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'PAID', 'OPEN', 'VOID'] as const).map((st) => (
            <Button
              key={st}
              size="sm"
              variant={statusFilter === st ? 'primary' : 'outline'}
              onClick={() => setStatusFilter(st)}
            >
              {st === 'ALL' ? `All (${invoices.length})` : st}
            </Button>
          ))}
        </div>

        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(r) => r.id}
          loading={loading}
          searchPlaceholder="Search invoices by number or plan…"
          onRowClick={(r) => setSelectedInvoice(r)}
          emptyTitle="No invoices yet"
          emptyDescription="Your paid USD invoices and downloadable PDF receipts appear here immediately after subscribing in Billing."
        />

        {/* Executive On-Screen Invoice Document Preview Modal */}
        <Modal
          open={Boolean(selectedInvoice)}
          onClose={() => setSelectedInvoice(null)}
          title={`Invoice ${selectedInvoice?.number ?? ''}`}
          description="Official Database Orbit USD billing receipt."
          maxWidthClassName="max-w-2xl"
          footer={
            selectedInvoice && (
              <>
                <Button variant="outline" size="sm" onClick={() => openEmailModal(selectedInvoice)}>
                  <Mail className="h-3.5 w-3.5" /> Email PDF
                </Button>
                <Button
                  size="sm"
                  loading={downloadingId === selectedInvoice.id}
                  onClick={() => handleDownloadPdf(selectedInvoice)}
                >
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </Button>
              </>
            )
          }
        >
          {selectedInvoice && (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white text-slate-900 shadow-sm dark:border-[#24344B]">
              {/* Dark Navy Branded Header matching the Vector PDF */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b-[3px] border-[#3978F6] bg-[#08111F] px-6 py-5 text-white">
                <div>
                  <CloudbaseLogo size="md" />
                  <div className="mt-1 text-[10px] tracking-widest text-[#A8B3C5] uppercase">
                    Cloud VPS &amp; Infrastructure Platform
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold tracking-tight">INVOICE</div>
                  <div className="font-mono text-xs text-[#A8B3C5]">
                    #{selectedInvoice.number ?? selectedInvoice.id.slice(-8).toUpperCase()}
                  </div>
                  <div className="mt-1.5">
                    <StatusBadge status={selectedInvoice.status} />
                  </div>
                </div>
              </div>

              {/* Metadata */}
              <div className="grid gap-4 border-b border-slate-200 px-6 py-5 sm:grid-cols-2 text-xs">
                <div className="space-y-1">
                  <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Bill To</div>
                  <div className="text-sm font-semibold text-slate-900">
                    {selectedInvoice.organization?.name ?? activeOrg?.name}
                  </div>
                  <div className="text-slate-600">
                    {selectedInvoice.organization?.owner?.email ?? user?.email}
                  </div>
                  <div className="font-mono text-[11px] text-slate-400">
                    Workspace: {selectedInvoice.organization?.slug ?? activeOrg?.slug}
                  </div>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Issue Date</span>
                    <span className="font-medium">{formatShortDate(selectedInvoice.issuedAt ?? selectedInvoice.createdAt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Paid Date</span>
                    <span className="font-medium">{selectedInvoice.paidAt ? formatShortDate(selectedInvoice.paidAt) : 'Due on Receipt'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Billing Period</span>
                    <span className="font-medium">{previewPeriod}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Currency</span>
                    <span className="font-semibold">USD ($)</span>
                  </div>
                </div>
              </div>

              {/* Line Items */}
              <div className="px-6 py-4">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                      <th className="pb-2 font-semibold">Description</th>
                      <th className="pb-2 text-right font-semibold">Qty</th>
                      <th className="pb-2 text-right font-semibold">Amount (USD)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-3">
                        <div className="font-semibold text-slate-900">
                          {selectedInvoice.lineDescription ||
                            (selectedInvoice.subscription?.plan?.name
                              ? `Database Orbit ${selectedInvoice.subscription.plan.name} Plan (${selectedInvoice.subscription.interval === 'ANNUAL' ? 'Annual' : 'Monthly'})`
                              : 'Database Orbit Infrastructure Subscription')}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {selectedInvoice.lineSubtext
                            ? `${selectedInvoice.lineSubtext} · Period: ${previewPeriod}`
                            : `Period: ${previewPeriod}`}
                        </div>
                      </td>
                      <td className="py-3 text-right">1</td>
                      <td className="py-3 text-right font-semibold">
                        {formatUsd(selectedInvoice.amountDueCents, { showCents: true })}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Totals */}
                <div className="mt-4 ml-auto max-w-xs space-y-1.5 border-t border-slate-200 pt-3 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatUsd(selectedInvoice.amountDueCents, { showCents: true })}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Tax (0%)</span>
                    <span>$0.00</span>
                  </div>
                  <div className="flex justify-between font-semibold text-slate-900">
                    <span>Total (USD)</span>
                    <span>{formatUsd(selectedInvoice.amountDueCents, { showCents: true })}</span>
                  </div>
                  {selectedInvoice.amountPaidCents > 0 && (
                    <div className="flex justify-between text-emerald-600">
                      <span>Amount Paid</span>
                      <span>-{formatUsd(selectedInvoice.amountPaidCents, { showCents: true })}</span>
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between rounded-md bg-[#08111F] px-3 py-2 text-white">
                    <span className="text-[10px] font-bold tracking-wider text-[#A8B3C5] uppercase">Balance Due</span>
                    <span className="text-sm font-bold">{formatUsd(previewBalance, { showCents: true })} USD</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-[#3978F6]" />
                  Official Database Orbit Ledger Receipt
                </span>
                <span>billing@databaseorbit.com</span>
              </div>
            </div>
          )}
        </Modal>

        {/* Email Invoice Modal */}
        <Modal
          open={Boolean(emailModalInvoice)}
          onClose={() => setEmailModalInvoice(null)}
          title="Email PDF Invoice"
          description="Send a professional PDF copy of this invoice directly to your inbox or finance team."
          maxWidthClassName="max-w-md"
        >
          <form onSubmit={handleSendEmail} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-[#A8B3C5]">
                Recipient Email Address
              </label>
              <Input
                type="email"
                required
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="finance@company.com"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setEmailModalInvoice(null)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" loading={sendingEmail}>
                <Send className="h-3.5 w-3.5" /> Send PDF Invoice
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </DashboardShell>
  );
}
