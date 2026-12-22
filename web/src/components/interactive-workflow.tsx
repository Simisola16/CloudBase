'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, CreditCard, Database, History, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { Badge, Card, CardContent } from '@cloudbase/ui';

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Create Account & Workspace',
    summary: 'Register, enroll TOTP multi-factor authentication and structure isolated team organizations.',
    detail:
      'Every account automatically receives a personal organization workspace with Organization Owner permissions. Invite engineers, billing managers or admins with least-privilege RBAC roles.',
    artifact: 'POST /v1/auth/register -> Organization + RBAC + Session Rotation',
  },
  {
    num: '02',
    title: 'Select Provider & Engine',
    summary: 'Pick from enabled external providers — MongoDB Atlas, Supabase, Amazon RDS or Cloudflare R2.',
    detail:
      'Database Orbit reads live provider availability and declared capabilities from the Provider Registry. Unconfigured providers are transparently marked Awaiting Credentials rather than failing silently.',
    artifact: 'GET /v1/providers -> Capabilities + Enabled Regions + Tier Mappings',
  },
  {
    num: '03',
    title: 'Queue Idempotent Provisioning',
    summary: 'Validate plan quotas and dispatch a locked, retry-safe BullMQ deployment job.',
    detail:
      'Every provisioning call validates account status, active subscription, instance quotas and region availability. Sending the same Idempotency-Key safely deduplicates retries.',
    artifact: 'POST /v1/databases (Idempotency-Key) -> 202 Accepted { jobId, QUEUED }',
  },
  {
    num: '04',
    title: 'Confirm Readiness & Connect',
    summary: 'Workers poll the provider until ACTIVE, store metadata and expose secure connection info.',
    detail:
      'Database Orbit never treats an accepted API call as proof of readiness. Once confirmed by the provider, create scoped database users, configure CIDR lists, rotate credentials or generate R2 presigned URLs.',
    artifact: 'GET /v1/databases/:id/connection -> Host, Pooler, Scoped Users',
  },
  {
    num: '05',
    title: 'Monitor, Meter & Reconcile',
    summary: 'Track provider telemetry, hourly idempotent usage metering, USD budgets and backups.',
    detail:
      'Scheduled workers reconcile Database Orbit state against live provider states, record hourly usage without double-charging and display estimated spend separately from finalized USD invoices.',
    artifact: 'GET /v1/usage/summary -> Estimated vs Finalized USD Spend',
  },
];

export function InteractiveWorkflowStepper() {
  const [active, setActive] = useState(0);
  const current = WORKFLOW_STEPS[active];

  return (
    <div className="space-y-6">
      <div className="grid gap-2.5 sm:grid-cols-5">
        {WORKFLOW_STEPS.map((step, idx) => {
          const isActive = idx === active;
          return (
            <button
              key={step.num}
              type="button"
              onClick={() => setActive(idx)}
              className={`group relative rounded-lg border p-4 text-left transition-all ${
                isActive
                  ? 'border-[#3978F6] bg-blue-50/60 dark:bg-[#13243D] shadow-sm'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-[#24344B] dark:bg-[#101D30] dark:hover:border-[#3978F6]/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`font-mono text-xs font-semibold ${isActive ? 'text-[#3978F6] dark:text-[#55A6FF]' : 'text-slate-400'}`}>
                  {step.num}
                </span>
                {isActive && <span className="h-2 w-2 rounded-full bg-[#3978F6]" />}
              </div>
              <div className="mt-2 text-xs font-semibold text-slate-900 dark:text-white">{step.title}</div>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={current.num}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18 }}
          className="rounded-xl border border-slate-200 bg-white p-6 dark:border-[#24344B] dark:bg-[#101D30]"
        >
          <div className="grid gap-6 md:grid-cols-12 md:items-center">
            <div className="md:col-span-7 space-y-2">
              <Badge tone="blue">Stage {current.num}</Badge>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{current.title}</h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A8B3C5]">{current.detail}</p>
            </div>
            <div className="md:col-span-5">
              <div className="rounded-lg border border-[#24344B] bg-[#08111F] p-4 font-mono text-xs text-[#55A6FF]">
                <div className="mb-1.5 text-[10px] uppercase tracking-wider text-[#A8B3C5]">Control Plane Trace</div>
                <div className="leading-relaxed text-slate-100">{current.artifact}</div>
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

const CONSOLE_VIEWS = [
  {
    id: 'databases',
    label: 'Database Console',
    icon: Database,
    headline: 'Unified Deployment Lifecycle Across Every Provider',
    description:
      'Filter deployments by provider, engine, region or state. Inspect live hostnames, rotate credentials, configure CIDR rules and require typed confirmation before deleting resources.',
    bullets: ['Tenant-isolated workspaces via X-Organization-Id', 'Explicit capability badges per provider', 'Typed resource-name confirmation for destructive actions'],
    rows: [
      ['orders-prod', 'MongoDB Atlas', 'us-east', 'M20', 'ACTIVE'],
      ['core-postgres', 'Supabase', 'eu-central', 'small', 'ACTIVE'],
      ['ledger-rds', 'Amazon RDS', 'us-west', 'db.m6g.large', 'PROVISIONING'],
    ],
  },
  {
    id: 'security',
    label: 'Security & RBAC',
    icon: KeyRound,
    headline: '8-Role Access Control, MFA & Scoped API Keys',
    description:
      'Enforce TOTP multi-factor authentication, issue least-privilege SHA-256 hashed API keys shown once at creation and keep write-only provider secrets encrypted under Super-Admin governance.',
    bullets: ['AES-256-GCM SecretCipher for external provider credentials', 'Deep recursive secret redaction in structured logs', 'Immutable audit trail with IP, user-agent & X-Request-Id'],
    rows: [
      ['cb_live_a94f1c…', 'databases:read, providers:read', 'CI Read Only', 'SHA-256', 'ACTIVE'],
      ['cb_live_7b21e8…', 'storage:read, storage:write', 'Media Uploader', 'SHA-256', 'ACTIVE'],
      ['SUPER_ADMIN', 'admin:credentials, admin:super', 'Vault Governance', 'MFA Req.', 'ENFORCED'],
    ],
  },
  {
    id: 'billing',
    label: 'USD Billing Ledger',
    icon: CreditCard,
    headline: 'Verified Card Billing & Auditable USD Ledger',
    description:
      'Never trust client redirects. Every subscription charge, PDF invoice, payment retry and refund is confirmed server-side via signed webhooks, then recorded in an internal USD ledger.',
    bullets: ['Retail USD plans decoupled from provider-specific tiers', 'Estimated mid-period usage kept separate from finalized bills', 'Admin margin visibility comparing retail revenue vs. provider costs'],
    rows: [
      ['SUBSCRIPTION_CHARGE', 'Growth Plan (Monthly)', '$99.00', 'Finalized', 'PAID'],
      ['USAGE_CHARGE', 'Storage & Transfer Overage', '$14.40', 'Estimated', 'PENDING'],
      ['PROVIDER_COST', 'Reconciled Provider Allocation', '$57.00', 'Internal', 'RECONCILED'],
    ],
  },
  {
    id: 'backups',
    label: 'Backups & Recovery',
    icon: History,
    headline: 'Provider-Confirmed Snapshots & Honest PITR',
    description:
      'Track manual and scheduled snapshots alongside full restoration history. Point-in-time recovery is surfaced exclusively on providers and tiers that genuinely support it.',
    bullets: ['Backups never marked COMPLETED prior to provider confirmation', 'Automatic final snapshot protection on RDS deletion', 'Documented shared responsibility between Database Orbit & providers'],
    rows: [
      ['snap-atlas-01', 'MongoDB Atlas (M20)', 'Manual Snapshot', '7d retention', 'COMPLETED'],
      ['snap-rds-daily', 'Amazon RDS (PG)', 'Automated + PITR', '14d retention', 'COMPLETED'],
      ['supabase-auto', 'Supabase Project', 'Provider-Managed', 'Platform', 'MANAGED'],
    ],
  },
];

export function ConsolePreviewTabs() {
  const [selected, setSelected] = useState(CONSOLE_VIEWS[0].id);
  const view = CONSOLE_VIEWS.find((v) => v.id === selected) ?? CONSOLE_VIEWS[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {CONSOLE_VIEWS.map((item) => {
          const isSelected = item.id === selected;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item.id)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                isSelected
                  ? 'border-[#3978F6] bg-[#3978F6] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-[#3978F6] dark:border-[#24344B] dark:bg-[#101D30] dark:text-[#A8B3C5] dark:hover:text-white'
              }`}
            >
              <item.icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      <Card className="overflow-hidden">
        <div className="grid lg:grid-cols-12">
          <div className="space-y-4 p-6 lg:col-span-5 border-b border-slate-200 lg:border-b-0 lg:border-r dark:border-[#24344B]">
            <Badge tone="blue">Architecture Preview</Badge>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{view.headline}</h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B3C5]">{view.description}</p>
            <ul className="space-y-2 pt-1 text-xs text-slate-700 dark:text-slate-300">
              {view.bullets.map((b) => (
                <li key={b} className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3978F6]" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-6 lg:col-span-7 bg-slate-50/70 dark:bg-[#08111F]">
            <div className="mb-3 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-[#A8B3C5]">
              <span>console.databaseorbit / {view.id} (illustrative schema view)</span>
              <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3 text-[#3978F6]" /> Tenant-Scoped</span>
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#101D30]">
              <table className="w-full text-left text-xs">
                <tbody className="divide-y divide-slate-200 dark:divide-[#24344B]">
                  {view.rows.map((r) => (
                    <tr key={r[0]}>
                      <td className="px-3.5 py-3 font-mono font-medium text-slate-900 dark:text-white">{r[0]}</td>
                      <td className="px-3.5 py-3 text-slate-600 dark:text-[#A8B3C5]">{r[1]}</td>
                      <td className="px-3.5 py-3 text-slate-600 dark:text-[#A8B3C5]">{r[2]}</td>
                      <td className="px-3.5 py-3 font-mono text-[11px] text-slate-500">{r[3]}</td>
                      <td className="px-3.5 py-3 text-right">
                        <Badge tone={r[4] === 'ACTIVE' || r[4] === 'COMPLETED' || r[4] === 'PAID' || r[4] === 'ENFORCED' ? 'green' : 'blue'}>
                          {r[4]}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}

const FAQS = [
  {
    q: 'Does Database Orbit own the underlying database servers?',
    a: 'No. Database Orbit strictly separates its control plane (identity, workspaces, billing, provisioning, metering and auditing) from external data planes. Your databases and object storage run directly on configured infrastructure providers such as MongoDB Atlas, Supabase, Amazon RDS and Cloudflare R2.',
  },
  {
    q: 'What happens if a provider integration does not have credentials configured yet?',
    a: 'Database Orbit marks the provider as Awaiting Credentials in the console, public status page and API responses. Provisioning requests return a clear 409 PROVIDER_UNCONFIGURED error rather than faking success.',
  },
  {
    q: 'How are provider API credentials and database secrets protected?',
    a: 'All provider credentials, MFA secrets and initial database passwords are encrypted at rest with AES-256-GCM (unique 12-byte IV per payload). Only Super Administrators can write provider credentials, raw secrets are never returned to browsers, and structured logs redact sensitive fields automatically.',
  },
  {
    q: 'Why do Database Orbit retail plans map differently per provider?',
    a: 'Every cloud vendor packages compute and storage differently. Administrators configure per-provider tier mappings and cost estimates on each USD retail plan so Database Orbit can enforce transparent quotas and reconcile margins accurately.',
  },
  {
    q: 'How are backups and point-in-time recovery handled?',
    a: 'Backup features are enabled strictly where the selected provider and tier support them (for example, dedicated M10+ Atlas tiers or Amazon RDS snapshots). Database Orbit never reports a backup as COMPLETED until confirmed by the external provider.',
  },
];

export function TechnicalFaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-[#24344B] dark:border-[#24344B] dark:bg-[#101D30]">
      {FAQS.map((item, idx) => {
        const isOpen = openIndex === idx;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-slate-900 hover:bg-slate-50 dark:text-white dark:hover:bg-[#15243B]"
            >
              <span>{item.q}</span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180 text-[#3978F6]' : ''}`} />
            </button>
            {isOpen && (
              <CardContent className="pt-0 pb-4 text-xs leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
                {item.a}
              </CardContent>
            )}
          </div>
        );
      })}
    </div>
  );
}
