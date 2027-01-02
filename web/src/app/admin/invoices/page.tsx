'use client';

import React, { useState } from 'react';
import { Download, Mail } from 'lucide-react';
import { Button, StatusBadge, useToast } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { AdminTableView } from '../../../components/admin-table-view';
import { apiDownloadBlob, apiRequest } from '../../../lib/api-client';

export default function AdminInvoicesPage() {
  const { notify } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  const downloadPdf = async (id: string) => {
    setBusyId(id);
    try {
      const { blob, filename } = await apiDownloadBlob(`/admin/invoices/${id}/pdf`, { organizationId: null });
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
      setBusyId(null);
    }
  };

  const emailInvoice = async (id: string) => {
    setBusyId(`mail:${id}`);
    try {
      const res = await apiRequest<{ sent: boolean; message: string }>(`/admin/invoices/${id}/email`, {
        method: 'POST',
        body: {},
      });
      notify({ tone: res.sent ? 'success' : 'info', title: res.sent ? 'Invoice emailed' : 'Email not sent', description: res.message });
    } catch (err) {
      notify({ tone: 'error', title: 'Email failed', description: (err as Error).message });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminTableView
      title="Invoices"
      subtitle="Customer billing invoices tracked in the Database Orbit ledger with PDF generation and email delivery."
      endpoint="/admin/invoices"
      columns={[
        {
          key: 'num',
          header: 'Invoice #',
          render: (r) => (
            <div>
              <div className="font-mono text-xs font-semibold">{r.number ?? r.id}</div>
              {r.lineDescription && <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">{r.lineDescription}</div>}
            </div>
          ),
        },
        { key: 'org', header: 'Organization', render: (r) => r.organization?.name ?? '—' },
        { key: 'due', header: 'Due', render: (r) => formatUsd(r.amountDueCents, { showCents: true }) },
        { key: 'paid', header: 'Paid', render: (r) => formatUsd(r.amountPaidCents, { showCents: true }) },
        { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        {
          key: 'issued',
          header: 'Issued',
          render: (r) => (
            <span className="text-xs text-slate-500">
              {new Date(r.issuedAt ?? r.createdAt).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: '2-digit',
              })}
            </span>
          ),
        },
        {
          key: 'actions',
          header: 'Receipt',
          render: (r) => (
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="sm" loading={busyId === r.id} onClick={() => downloadPdf(r.id)}>
                <Download className="h-3.5 w-3.5" /> PDF
              </Button>
              <Button variant="ghost" size="sm" loading={busyId === `mail:${r.id}`} onClick={() => emailInvoice(r.id)}>
                <Mail className="h-3.5 w-3.5" /> Email
              </Button>
            </div>
          ),
        },
      ]}
    />
  );
}
