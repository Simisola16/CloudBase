'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, CreditCard, KeyRound, Lock, RefreshCw, Server, ShieldCheck } from 'lucide-react';
import { Badge, Card, CardContent } from '@cloudbase/ui';

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Create Account & Workspace',
    summary: 'Register, verify your email, enroll Google Authenticator MFA and invite your company team.',
    detail:
      'Every account receives an isolated organization workspace with Owner permissions. Invite developers, admins, or billing managers — they set their own password from the invitation email.',
    artifact: 'POST /v1/auth/register -> Verified Workspace + Team RBAC + MFA',
  },
  {
    num: '02',
    title: 'Pick Plan, OS & Region',
    summary: 'Choose a Cloud VPS tier (4 to 16 CPU cores), Linux or licensed Windows Server, and a global data center.',
    detail:
      'Compare transparent flat monthly USD rates for Linux and Windows Server upfront, choose your preferred data center across US, Europe, UK, Asia-Pacific, or Australia, and set your custom username and password.',
    artifact: 'GET /v1/vps/catalog -> Live Plans + Linux/Windows OS + Regions',
  },
  {
    num: '03',
    title: 'Pay & Auto-Provision',
    summary: 'Complete encrypted USD card checkout to trigger instant automated Cloud VPS provisioning.',
    detail:
      'Your server order is verified server-side, billed in USD with an official PDF invoice emailed immediately, and dispatched for automated cloud server allocation with a dedicated public IPv4 address.',
    artifact: 'POST /v1/vps -> Verified USD Checkout -> PROVISIONING',
  },
  {
    num: '04',
    title: 'Connect via SSH or RDP',
    summary: 'Access your running server using your dedicated IPv4 address, custom username, and encrypted password.',
    detail:
      'Linux servers come online in 1–5 minutes with SSH (port 22) ready; Windows Server instances boot with Remote Desktop (port 3389) ready in 5–15 minutes. Reveal or copy credentials securely anytime.',
    artifact: 'GET /v1/vps/:id/credentials -> IPv4, Port, Username & Secret',
  },
  {
    num: '05',
    title: 'Manage Power, OS & Billing',
    summary: 'Start, stop, reboot, reinstall OS, save cards for auto-renewal, and download PDF invoices.',
    detail:
      'Control your entire VPS fleet from the dashboard or REST API. Trigger reboots or clean OS reinstalls with fresh credentials, track monthly renewals, and keep every action recorded in the audit log.',
    artifact: 'POST /v1/vps/:id/actions -> Start | Stop | Reboot | Reinstall',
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
                  ? 'border-[#3978F6] bg-blue-50/60 shadow-sm dark:bg-[#13243D]'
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
    id: 'vps',
    label: 'Cloud VPS Fleet',
    icon: Server,
    headline: 'Full Lifecycle Control for Linux & Windows Servers',
    description:
      'Deploy dedicated virtual servers across global data centers, inspect live IPv4 addresses, reveal encrypted credentials, and run Start, Stop, Reboot, or clean OS Reinstall from one console.',
    bullets: [
      'Linux (Ubuntu, Debian, Rocky, AlmaLinux) & licensed Windows Server 2022/2025',
      'Custom login username (default: administrator) & password at deploy or reinstall',
      'Dedicated public IPv4 & IPv6 with unmetered port speeds up to 900 Mbps',
    ],
    rows: [
      ['prod-api-us', 'Ubuntu 24.04 LTS', 'us-east', '16 vCPU · 40 GB', 'RUNNING'],
      ['erp-windows-eu', 'Windows Server 2025', 'eu-central', '16 vCPU · 60 GB', 'RUNNING'],
      ['edge-node-uk', 'Debian 12', 'uk-london', '4 vCPU · 8 GB', 'PROVISIONING'],
    ],
  },
  {
    id: 'security',
    label: 'Security & RBAC',
    icon: KeyRound,
    headline: 'Team Workspaces, Google Authenticator 2FA & Scoped API Keys',
    description:
      'Invite company engineers or billing managers with least-privilege roles, enforce TOTP 2FA, and issue SHA-256 hashed API keys scoped specifically to Cloud VPS automation.',
    bullets: [
      'AES-256-GCM encrypted server passwords stored safely at rest',
      'Direct email team invitations with self-service password creation',
      'Immutable audit logs recording every power action, credential reveal & billing event',
    ],
    rows: [
      ['cb_live_a94f1c…', 'Read Cloud Servers', 'Monitoring Bot', 'SHA-256', 'ACTIVE'],
      ['cb_live_7b21e8…', 'Manage Power & Reinstall', 'CI/CD Pipeline', 'SHA-256', 'ACTIVE'],
      ['ORGANIZATION_OWNER', 'Full Workspace + Billing', 'TOTP 2FA', 'Enforced', 'ACTIVE'],
    ],
  },
  {
    id: 'billing',
    label: 'USD Billing & Invoices',
    icon: CreditCard,
    headline: 'Transparent Monthly USD Billing & Instant PDF Receipts',
    description:
      'Every Cloud VPS payment is processed via PCI-DSS encrypted card checkout, confirmed server-side, and paired with an official branded PDF invoice emailed to your billing inbox.',
    bullets: [
      'Flat monthly USD pricing with zero surprise bandwidth overages',
      'Save verified cards in Payment Settings for effortless auto-renewal',
      'Custom Enterprise USD pricing assigned directly by Database Orbit administration',
    ],
    rows: [
      ['INV-2026-1042', 'Cloud Core 16 (Linux)', '$72.00', 'Monthly', 'PAID'],
      ['INV-2026-1043', 'Cloud Core 4 (Windows)', '$39.00', 'Monthly', 'PAID'],
      ['INV-2026-1044', 'Cloud Ultra 16 (Linux)', '$87.00', 'Monthly', 'PAID'],
    ],
  },
  {
    id: 'lifecycle',
    label: 'Power & OS Reinstall',
    icon: RefreshCw,
    headline: 'Instant Power Actions & Fresh OS Reinstalls',
    description:
      'Recover, reboot, or switch operating systems anytime without opening a ticket. Every destructive action is audited and requires confirmation.',
    bullets: [
      '1-click Start, Stop, and Reboot right from your server console',
      'Reinstall with any supported Linux or Windows Server image & new password',
      'Live status updates delivered in-app and via transactional email',
    ],
    rows: [
      ['vps.action.reboot', 'prod-api-us', 'Graceful Reboot', '18s', 'COMPLETED'],
      ['vps.action.reinstall', 'staging-box', 'Ubuntu 24.04 LTS', '2m 10s', 'COMPLETED'],
      ['vps.credentials.reveal', 'erp-windows-eu', 'Audited Access', 'AES-256', 'LOGGED'],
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
          <div className="space-y-4 border-b border-slate-200 p-6 lg:col-span-5 lg:border-b-0 lg:border-r dark:border-[#24344B]">
            <Badge tone="blue">Console Preview</Badge>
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

          <div className="bg-slate-50/70 p-6 lg:col-span-7 dark:bg-[#08111F]">
            <div className="mb-3 flex items-center justify-between font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
              <span>console.databaseorbit / {view.id}</span>
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3 text-[#3978F6]" /> Tenant-Scoped
              </span>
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
                        <Badge
                          tone={
                            r[4] === 'RUNNING' || r[4] === 'ACTIVE' || r[4] === 'COMPLETED' || r[4] === 'PAID'
                              ? 'green'
                              : 'blue'
                          }
                        >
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
    q: 'How fast does a new Linux or Windows Cloud VPS come online?',
    a: 'Linux Cloud VPS servers (Ubuntu, Debian, Rocky Linux, AlmaLinux) typically finish provisioning in 1–5 minutes. Licensed Windows Server 2022 & 2025 instances with Remote Desktop (RDP) ready typically complete in 5–15 minutes. You receive an instant dashboard notification and email once your IPv4 address is active.',
  },
  {
    q: 'Can I choose my own login username and password?',
    a: 'Yes. During deployment (and whenever you reinstall your OS), you can choose your preferred username (default: administrator) and enter your own strong password or generate one with 1 click. Credentials are encrypted with AES-256-GCM and can be revealed securely anytime inside your server console.',
  },
  {
    q: 'Are Windows Server licenses included in the monthly price?',
    a: 'Yes. Every Windows Server monthly price displayed on Database Orbit includes the Windows Server Standard license and Remote Desktop (RDP) access with no hidden licensing add-ons.',
  },
  {
    q: 'Can my company team manage servers together?',
    a: 'Yes. Invite teammates from Dashboard → Team with scoped roles (Developer, Organization Admin, Billing Manager, or Read-Only). Each invited member receives an email link to set their own login password and join your company workspace directly.',
  },
  {
    q: 'How do monthly billing, saved cards, and invoices work?',
    a: 'All Cloud VPS servers are billed monthly in USD via encrypted card checkout. You receive an official branded PDF invoice by email after every payment, and you can manage saved cards, auto-renewal, and receipt preferences in Payment Settings.',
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
