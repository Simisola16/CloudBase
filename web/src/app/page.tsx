import React from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Building2,
  Code2,
  Cpu,
  Database,
  HardDrive,
  KeyRound,
  Layers,
  Lock,
  RefreshCw,
  Server,
  ShieldCheck,
  Workflow,
} from 'lucide-react';
import { Badge, Button, Card, CardContent } from '@cloudbase/ui';
import { PublicShell } from '../components/public-shell';
import { HeroConsoleWorkbench } from '../components/hero-console-workbench';
import { ManagedHostingCards } from '../components/managed-hosting-cards';
import { InteractivePlayground } from '../components/interactive-playground';
import { OpenAssistantButton } from '../components/open-assistant-button';
import {
  ConsolePreviewTabs,
  InteractiveWorkflowStepper,
  TechnicalFaqAccordion,
} from '../components/interactive-workflow';

const SECURITY_STRIP = [
  { label: 'AES-256-GCM', detail: 'Encrypted provider secrets' },
  { label: 'TOTP MFA + RBAC', detail: '8 granular platform & org roles' },
  { label: 'Idempotent Queue', detail: 'BullMQ + provider readiness polling' },
  { label: 'Verified Billing', detail: 'Signed payment webhooks & USD ledger' },
  { label: 'OpenTelemetry', detail: 'Request IDs & redacted Pino logs' },
];

const PROVIDER_BENTO = [
  {
    href: '/products/mongodb',
    icon: Server,
    provider: 'MongoDB Atlas',
    protocol: 'Admin API v2 · OAuth2',
    title: 'Managed MongoDB Clusters',
    desc: 'Provision dedicated replica set clusters isolated per Atlas project, manage scoped database users, rotate passwords, configure CIDR network rules and trigger M10+ cloud snapshots.',
    span: 'lg:col-span-7',
    tags: ['Replica Sets', 'Scoped DB Users', 'CIDR Access Lists', 'Process Metrics'],
  },
  {
    href: '/products/postgresql',
    icon: Cpu,
    provider: 'Supabase',
    protocol: 'Management API v1',
    title: 'PostgreSQL & Backend Projects',
    desc: 'Launch full Supabase backend projects with managed PostgreSQL, connection pooling, Auth, Realtime and REST API infrastructure under honest platform-project semantics.',
    span: 'lg:col-span-5',
    tags: ['PostgreSQL', 'Pooler Endpoints', 'Auth & Realtime'],
  },
  {
    href: '/products/database',
    icon: Database,
    provider: 'Amazon RDS',
    protocol: 'AWS SDK v3 + CloudWatch',
    title: 'Encrypted PostgreSQL & MySQL',
    desc: 'Deploy private VPC-placed RDS instances using IAM role chains or restricted credentials, with automated backups, point-in-time recovery, DB snapshots and final-snapshot deletion safety.',
    span: 'lg:col-span-5',
    tags: ['PostgreSQL & MySQL', 'PITR', 'VPC Private'],
  },
  {
    href: '/products/storage',
    icon: HardDrive,
    provider: 'Cloudflare R2',
    protocol: 'S3-Compatible + Presigner',
    title: 'S3-Compatible Object Storage',
    desc: 'Create organization-prefixed buckets, browse objects and issue time-limited presigned PUT/GET URLs (max 1 hour) with bounded usage metering — without ever exposing R2 account keys to clients.',
    span: 'lg:col-span-7',
    tags: ['Presigned URLs', 'Org-Prefixed Buckets', 'S3 API', 'Usage Metering'],
  },
];

const CAPABILITIES = [
  { icon: Database, title: 'Managed databases', desc: 'Provision MongoDB, PostgreSQL and MySQL across supported infrastructure providers from one control plane.' },
  { icon: RefreshCw, title: 'Automated backups', desc: 'Schedule, trigger and track provider-backed snapshots and restore history wherever the underlying provider supports it.' },
  { icon: Layers, title: 'Scalable infrastructure', desc: 'Select regions, compute tiers and high-availability options aligned with each provider’s real capabilities.' },
  { icon: Lock, title: 'Secure connections', desc: 'Encrypted credential storage at rest, scoped API keys, MFA-enforced accounts and strict tenant isolation.' },
  { icon: Activity, title: 'Database monitoring', desc: 'Inspect deployment readiness, reconciliation state, queue jobs and provider-reported telemetry in real time.' },
  { icon: Code2, title: 'Developer APIs', desc: 'Versioned REST API with OpenAPI documentation, idempotency keys, request IDs and granular permission scopes.' },
];

const USE_CASES = [
  { icon: Layers, name: 'SaaS Platforms', desc: 'Isolate tenant workloads, automate provisioning via API and track infrastructure cost per organization.' },
  { icon: HardDrive, name: 'E-Commerce', desc: 'Run high-availability transactional databases paired with low-latency R2 object storage for media assets.' },
  { icon: ShieldCheck, name: 'Financial Technology', desc: 'Enforce MFA, immutable audit trails, encrypted secrets at rest and explicit destructive-action safeguards.' },
  { icon: Building2, name: 'Enterprise Applications', desc: 'Standardize governance across multiple teams, organizations and external cloud database vendors.' },
  { icon: Workflow, name: 'Mobile Applications', desc: 'Provision backend projects with PostgreSQL, auth integration, realtime endpoints and file storage.' },
  { icon: Activity, name: 'Analytics Platforms', desc: 'Combine operational databases and object storage with metered resource visibility and budget alerts.' },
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
                Multi-Provider DBaaS &amp; BaaS Platform
              </div>
              <h1 className="text-4xl font-semibold tracking-[-0.03em] text-slate-900 sm:text-5xl dark:text-white leading-[1.08]">
                Your Infrastructure. Without the Complexity.
              </h1>
              <p className="text-base leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
                Power your applications with secure, scalable and fully managed database infrastructure. Provision,
                govern and bill across MongoDB Atlas, Supabase, Amazon RDS and Cloudflare R2 from one unified control
                plane.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href="/auth/sign-up">
                  <Button size="lg">
                    Get Started <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/products">
                  <Button variant="outline" size="lg">
                    Explore Platform
                  </Button>
                </Link>
                <OpenAssistantButton variant="ghost" size="lg" label="Ask Database Orbit AI" />
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-slate-500 dark:text-[#A8B3C5]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#3978F6]" /> Control plane / data plane separation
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

      {/* Managed Hosting Launchpad (CloudClusters flat-tier clarity + Atlas provider cards) */}
      <section className="border-b border-slate-200 bg-[#F7F9FC] dark:border-[#24344B] dark:bg-[#08111F]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#3978F6] dark:text-[#55A6FF]">
                Managed Hosting Launchpad
              </h2>
              <p className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                Deploy MongoDB, PostgreSQL, MySQL and R2 with flat USD tiers.
              </p>
              <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
                Compare retail subscription tiers, engine versions and mapped provider hardware classes upfront before
                launching a deployment.
              </p>
            </div>
            <Link href="/pricing" className="text-xs font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
              Compare full USD plans &amp; overages &rarr;
            </Link>
          </div>

          <ManagedHostingCards />
        </div>
      </section>

      {/* Interactive Provisioning & API Configurator */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#3978F6] dark:text-[#55A6FF]">
              Developer Experience
            </h2>
            <p className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Configure a deployment and inspect the exact REST API call.
            </p>
            <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
              Switch providers, regions and plans to see honest capability differences, mapped tiers and the idempotent
              provisioning state machine.
            </p>
          </div>
          <Link href="/docs/api-reference" className="text-xs font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
            Open API Reference &rarr;
          </Link>
        </div>

        <InteractivePlayground />
      </section>

      {/* Asymmetric Multi-Provider Adapter Bento */}
      <section className="border-y border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#0C1728]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#3978F6] dark:text-[#55A6FF]">
                Multi-Provider Adapter Architecture
              </h2>
              <p className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                Standardized orchestration over established cloud infrastructure.
              </p>
            </div>
            <Link href="/products" className="text-xs font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
              Compare all 6 products &rarr;
            </Link>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            {PROVIDER_BENTO.map((card) => (
              <Link key={card.provider} href={card.href} className={`group ${card.span}`}>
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
                        Details <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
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
            Deterministic lifecycle from registration to reconciled production.
          </p>
        </div>
        <InteractiveWorkflowStepper />
      </section>

      {/* Interactive Console Showcase */}
      <section className="border-y border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#0C1728]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#3978F6] dark:text-[#55A6FF]">
              Control Plane Console
            </h2>
            <p className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Inspect deployments, RBAC, USD ledgers and backups in one workspace.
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
              Power your applications with infrastructure built for scale.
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
              Engineered for independent developers, agencies, startups and enterprises.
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
              Architecture &amp; Operations FAQ
            </h2>
            <p className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Clear answers on control-plane separation, security and billing.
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
              Build on infrastructure that grows with you.
            </h2>
            <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
              Estimate your workload in USD, explore the REST API documentation or launch your first workspace.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/auth/sign-up">
              <Button size="lg">Create Account</Button>
            </Link>
            <OpenAssistantButton variant="secondary" size="lg" label="Ask Database Orbit AI" />
            <Link href="/pricing">
              <Button variant="outline" size="lg">Open USD Estimator</Button>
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
