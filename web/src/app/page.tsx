import React from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Building2,
  Code2,
  Cpu,
  Globe,
  HardDrive,
  KeyRound,
  Layers,
  Lock,
  Monitor,
  RefreshCw,
  Server,
  ShieldCheck,
  Terminal,
  Workflow,
} from 'lucide-react';
import { Badge, Button, Card, CardContent } from '@cloudbase/ui';
import { PublicShell } from '../components/public-shell';
import { HeroConsoleWorkbench } from '../components/hero-console-workbench';
import { VpsServerTiers } from '../components/vps-server-tiers';
import { InteractivePlayground } from '../components/interactive-playground';
import { OpenAssistantButton } from '../components/open-assistant-button';
import {
  ConsolePreviewTabs,
  InteractiveWorkflowStepper,
  TechnicalFaqAccordion,
} from '../components/interactive-workflow';

const SECURITY_STRIP = [
  { label: 'AES-256-GCM', detail: 'Encrypted VPS login vault' },
  { label: 'TOTP MFA + RBAC', detail: 'Team roles & invite onboarding' },
  { label: 'Dedicated IPv4', detail: 'Public IPv4 + /64 IPv6 subnet' },
  { label: 'Verified Billing', detail: 'Encrypted USD cards & PDF invoices' },
  { label: 'Full Root & RDP', detail: 'Custom credentials & OS reinstalls' },
];

const VPS_BENTO = [
  {
    href: '/vps',
    icon: Terminal,
    provider: 'Linux Cloud Compute',
    protocol: 'Ubuntu · Debian · Rocky · AlmaLinux',
    title: 'High-Performance Linux Cloud VPS',
    desc: 'Launch dedicated Linux virtual servers with 4 to 16 vCPU cores, up to 64 GB RAM, 1,800 GB SSD storage, unmetered network speeds up to 900 Mbps, and instant root SSH access.',
    span: 'lg:col-span-7',
    tags: ['Ubuntu 24.04', 'Debian 12', 'Rocky & Alma', 'Instant SSH'],
  },
  {
    href: '/vps',
    icon: Monitor,
    provider: 'Windows Cloud Compute',
    protocol: 'Windows Server 2022 & 2025 · RDP',
    title: 'Licensed Windows Server VPS',
    desc: 'Deploy ready-to-use Windows Server cloud instances with Remote Desktop (RDP), custom Administrator credentials, and dedicated IPv4 for remote offices, ERP apps, and trading.',
    span: 'lg:col-span-5',
    tags: ['Windows 2025', 'Windows 2022', 'Ready RDP'],
  },
  {
    href: '/vps',
    icon: Globe,
    provider: 'Global Infrastructure',
    protocol: 'US · Europe · UK · Asia-Pacific',
    title: 'Global Low-Latency Data Centers',
    desc: 'Place your Cloud VPS close to your users across United States (East, Central, West), European Union, United Kingdom, Singapore, Tokyo, and Sydney.',
    span: 'lg:col-span-5',
    tags: ['USA & Europe', 'UK & Asia', 'Dedicated IPv4'],
  },
  {
    href: '/docs/api-reference',
    icon: Code2,
    provider: 'Database Orbit Platform',
    protocol: 'REST API v1 · RBAC + 2FA',
    title: 'Cloud Control Plane, Team Access & REST API',
    desc: 'Automate VPS deployments, power actions, and OS reinstalls with scoped API keys, multi-user company workspaces, live audit logs, and instant downloadable USD PDF invoices.',
    span: 'lg:col-span-7',
    tags: ['REST API v1', 'Scoped API Keys', 'Team RBAC', 'USD PDF Invoices'],
  },
];

const CAPABILITIES = [
  { icon: Server, title: 'Linux & Windows Cloud VPS', desc: 'Provision Ubuntu, Debian, Rocky Linux, AlmaLinux, and licensed Windows Server 2022/2025 from one clean console.' },
  { icon: RefreshCw, title: 'Self-Service Power & OS Reinstall', desc: 'Start, stop, reboot, or cleanly reinstall your server OS with custom login credentials anytime.' },
  { icon: Cpu, title: 'Dedicated Compute & Fast SSD', desc: 'Scale from 4 vCPU / 8 GB RAM up to 16 vCPU / 64 GB RAM and 1,800 GB SSD with up to 900 Mbps unmetered speed.' },
  { icon: Lock, title: 'Encrypted Access & 2FA Security', desc: 'AES-256-GCM credential vault, Google Authenticator MFA, scoped API keys, and company team workspaces.' },
  { icon: Globe, title: 'Global Data Centers', desc: 'Deploy servers across North America, Europe, United Kingdom, Asia-Pacific, and Australia with dedicated IPv4.' },
  { icon: Code2, title: 'Developer REST API', desc: 'Automate Cloud VPS provisioning, power controls, and billing integration via versioned /v1 API endpoints.' },
];

const USE_CASES = [
  { icon: Layers, name: 'SaaS & Web Applications', desc: 'Host production APIs, Docker containers, Node.js, Python, and full-stack apps with predictable monthly USD pricing.' },
  { icon: Monitor, name: 'Remote Windows Workstations', desc: 'Run licensed Windows Server RDP desktops for distributed teams, accounting systems, and internal business portals.' },
  { icon: ShieldCheck, name: 'Financial & Business Systems', desc: 'Enforce Google Authenticator 2FA, immutable audit trails, encrypted credentials, and role-based team access.' },
  { icon: Building2, name: 'Agencies & Enterprise Teams', desc: 'Manage client servers across isolated workspaces, assign team roles, and receive instant PDF invoices.' },
  { icon: HardDrive, name: 'High-Memory Production Workloads', desc: 'Run Docker stacks, ERP systems, high-traffic APIs, and heavy enterprise workloads with full root control and up to 1,800 GB SSD capacity.' },
  { icon: Workflow, name: 'CI/CD & Automation Nodes', desc: 'Spin up high-core build runners, staging environments, and automation servers programmatically via REST API.' },
];

export default function HomePage() {
  return (
    <PublicShell>
      {/* Hero with subtle technical spotlight */}
      <section className="relative overflow-hidden border-b border-slate-200 dark:border-[#24344B] cb-grid-pattern">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-[420px] w-[780px] -translate-x-1/2 rounded-full bg-[#3978F6]/10 blur-3xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-3 py-1 text-xs font-medium text-[#3978F6] dark:border-[#3978F6]/30 dark:bg-[#3978F6]/10 dark:text-[#55A6FF]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#3978F6]" />
                Automated Linux &amp; Windows Cloud VPS
              </div>
              <h1 className="text-4xl font-semibold tracking-[-0.03em] text-slate-900 sm:text-5xl dark:text-white leading-[1.08]">
                High-Performance Cloud VPS. Ready in Minutes.
              </h1>
              <p className="text-base leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
                Launch dedicated Linux &amp; licensed Windows Server Cloud VPS instances with full SSH/RDP root access,
                custom credentials, unmetered network speeds, and flat monthly USD billing from one unified Database Orbit console.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/auth/sign-up">
                  <Button size="lg">
                    Deploy a Server <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/vps">
                  <Button variant="outline" size="lg">
                    Explore Cloud VPS
                  </Button>
                </Link>
                <OpenAssistantButton variant="ghost" size="lg" label="Ask Orbito" />
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#3978F6]" /> Dedicated IPv4 &amp; encrypted credentials
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-[#3978F6]" /> Press <kbd className="rounded border border-slate-300 px-1 font-mono text-[10px] dark:border-[#24344B]">Ctrl K</kbd> to jump anywhere
                </span>
              </div>
            </div>

            <div className="lg:col-span-7">
              <HeroConsoleWorkbench />
            </div>
          </div>
        </div>
      </section>

      {/* Architectural Guarantees Strip */}
      <section className="border-b border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#0B1526]">
        <div className="mx-auto grid max-w-7xl divide-y divide-slate-200 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x dark:divide-[#24344B]">
          {SECURITY_STRIP.map((item) => (
            <div key={item.label} className="px-5 py-4">
              <div className="font-mono text-xs font-semibold text-[#3978F6] dark:text-[#55A6FF]">{item.label}</div>
              <div className="mt-0.5 text-xs text-slate-600 dark:text-[#A8B3C5]">{item.detail}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Predictable Cloud Server Tiers (Live Linux & Windows Cloud VPS Pricing) */}
      <section className="border-b border-slate-200 bg-[#F7F9FC] dark:border-[#24344B] dark:bg-[#08111F]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <VpsServerTiers />
        </div>
      </section>

      {/* Interactive Cloud VPS & API Configurator */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#3978F6] dark:text-[#55A6FF]">
              Developer Experience
            </h2>
            <p className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Configure a Cloud VPS and inspect the exact REST API call.
            </p>
            <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
              Switch between Linux and Windows Server, pick your data center region and hardware tier, and preview the live provisioning lifecycle.
            </p>
          </div>
          <Link href="/docs/api-reference" className="text-xs font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
            Open API Reference &rarr;
          </Link>
        </div>

        <InteractivePlayground />
      </section>

      {/* Cloud VPS Platform Bento */}
      <section className="border-y border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#0C1728]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#3978F6] dark:text-[#55A6FF]">
                Cloud VPS Architecture
              </h2>
              <p className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                Built for speed, reliability, and effortless server management.
              </p>
            </div>
            <Link href="/vps" className="text-xs font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
              Compare all Cloud VPS tiers &rarr;
            </Link>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {VPS_BENTO.map((card) => (
              <Link key={card.title} href={card.href} className={`group ${card.span}`}>
                <Card className="h-full transition-all group-hover:border-[#3978F6] group-hover:shadow-md">
                  <CardContent className="flex h-full flex-col justify-between space-y-5 p-6">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-[#3978F6] dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#55A6FF]">
                            <card.icon className="h-4 w-4" />
                          </div>
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">{card.provider}</span>
                        </div>
                        <Badge tone="neutral">{card.protocol}</Badge>
                      </div>
                      <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{card.title}</h3>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B3C5]">{card.desc}</p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-[#24344B]">
                      <div className="flex flex-wrap gap-1.5">
                        {card.tags.map((t) => (
                          <Badge key={t} tone="blue">{t}</Badge>
                        ))}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#3978F6] dark:text-[#55A6FF]">
                        Explore <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive 5-Step Lifecycle Stepper */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 space-y-8">
        <div className="max-w-2xl space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#3978F6] dark:text-[#55A6FF]">
            How Database Orbit Works
          </h2>
          <p className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            From sign-up to live Linux SSH or Windows RDP in five simple steps.
          </p>
        </div>
        <InteractiveWorkflowStepper />
      </section>

      {/* Interactive Console Showcase */}
      <section className="border-y border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#0C1728]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#3978F6] dark:text-[#55A6FF]">
              Cloud VPS Control Plane
            </h2>
            <p className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Manage servers, team roles, power actions, and USD invoices in one workspace.
            </p>
          </div>
          <ConsolePreviewTabs />
        </div>
      </section>

      {/* Infrastructure Capabilities & Use Cases */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 space-y-16">
        <div>
          <div className="max-w-2xl">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#3978F6] dark:text-[#55A6FF]">
              Core Capabilities
            </h2>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Cloud compute infrastructure engineered for reliability and scale.
            </p>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap) => (
              <Card key={cap.title} className="transition-colors hover:border-[#3978F6]/60">
                <CardContent className="space-y-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-[#3978F6] dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#55A6FF]">
                    <cap.icon className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{cap.title}</h3>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B3C5]">{cap.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        <div>
          <div className="max-w-2xl">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#3978F6] dark:text-[#55A6FF]">
              Use Cases
            </h2>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Trusted by developers, agencies, startups, and global enterprises.
            </p>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {USE_CASES.map((uc) => (
              <Card key={uc.name}>
                <CardContent className="space-y-2.5">
                  <div className="flex items-center gap-2 text-slate-900 dark:text-white">
                    <uc.icon className="h-4 w-4 text-[#3978F6]" />
                    <h3 className="text-sm font-semibold">{uc.name}</h3>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B3C5]">{uc.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Technical FAQ */}
      <section className="border-t border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#0C1728]">
        <div className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-2 text-center">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#3978F6] dark:text-[#55A6FF]">
              Cloud VPS FAQ
            </h2>
            <p className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Clear answers on provisioning, SSH/RDP access, security, and billing.
            </p>
          </div>
          <TechnicalFaqAccordion />
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-slate-200 bg-[#F7F9FC] dark:border-[#24344B] dark:bg-[#101D30]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-16 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Launch your dedicated Cloud VPS today.
            </h2>
            <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
              Compare Linux &amp; Windows Server monthly USD tiers, explore global regions, or create your account in under a minute.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/auth/sign-up">
              <Button size="lg">Create Account</Button>
            </Link>
            <OpenAssistantButton variant="secondary" size="lg" label="Ask Orbito" />
            <Link href="/pricing">
              <Button variant="outline" size="lg">View VPS Pricing</Button>
            </Link>
            <Link href="/contact-sales">
              <Button variant="outline" size="lg">Contact Sales</Button>
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
