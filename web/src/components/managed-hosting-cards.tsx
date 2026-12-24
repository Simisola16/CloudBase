'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Cpu, Database, HardDrive, Server } from 'lucide-react';
import { Badge, Button, Card, CardContent } from '@cloudbase/ui';

type PlanKey = 'starter' | 'growth' | 'professional' | 'business';

const PLAN_SPECS: Record<
  PlanKey,
  { name: string; price: string; instances: string; storage: string; transfer: string; backups: string }
> = {
  starter: { name: 'Starter', price: '$15', instances: '1 instance', storage: '15 GB', transfer: '500 GB', backups: 'Bi-weekly + On-Demand' },
  growth: { name: 'Growth', price: '$39', instances: 'Up to 3', storage: '50 GB', transfer: '1.5 TB', backups: 'Automated' },
  professional: { name: 'Professional', price: '$89', instances: 'Up to 6', storage: '120 GB', transfer: '3 TB', backups: 'Advanced + Restore' },
  business: { name: 'Business', price: '$179', instances: 'Up to 12', storage: '250 GB', transfer: '5 TB', backups: 'Enhanced Policies' },
};

const HOSTING_STACKS = [
  {
    id: 'postgresql',
    name: 'Managed PostgreSQL',
    provider: 'Database Orbit Cloud',
    icon: Database,
    versions: ['PostgreSQL 16', 'PostgreSQL 15'],
    tierByPlan: { starter: '1 vCPU · 1 GB', growth: '2 vCPU · 2 GB', professional: '4 vCPU · 4 GB', business: '6 vCPU · 8 GB' } as Record<PlanKey, string>,
    highlights: ['Dedicated Persistent Volumes', 'Scoped Database Users', 'Compressed pg_dump Backups', 'Live CPU & RAM Telemetry'],
    href: '/products/postgresql',
  },
  {
    id: 'mysql',
    name: 'Managed MySQL',
    provider: 'Database Orbit Cloud',
    icon: Cpu,
    versions: ['MySQL 8.0', 'MySQL 8.4'],
    tierByPlan: { starter: '1 vCPU · 1 GB', growth: '2 vCPU · 2 GB', professional: '4 vCPU · 4 GB', business: '6 vCPU · 8 GB' } as Record<PlanKey, string>,
    highlights: ['Dedicated Port & Endpoint', 'Live Password Rotation', 'On-Demand mysqldump Snapshots', 'In-Place Restores'],
    href: '/products/database',
  },
  {
    id: 'mongodb',
    name: 'Managed MongoDB',
    provider: 'Database Orbit Cloud',
    icon: Server,
    versions: ['MongoDB 7.0', 'MongoDB 8.0'],
    tierByPlan: { starter: '1 vCPU · 1 GB', growth: '2 vCPU · 2 GB', professional: '4 vCPU · 4 GB', business: '6 vCPU · 8 GB' } as Record<PlanKey, string>,
    highlights: ['Isolated Document Nodes', 'Authenticated Connection URIs', 'Database User Management', 'Compressed mongodump Archives'],
    href: '/products/mongodb',
  },
  {
    id: 'backend',
    name: 'Developer API & Teams',
    provider: 'Database Orbit Platform',
    icon: HardDrive,
    versions: ['REST API v1'],
    tierByPlan: { starter: 'Standard', growth: 'Team RBAC', professional: 'Priority', business: 'Dedicated' } as Record<PlanKey, string>,
    highlights: ['Scoped SHA-256 API Keys', 'TOTP 2FA & Audit Trail', 'Live Usage & Budgets', 'Instant USD PDF Invoices'],
    href: '/products/backend',
  },
];

/**
 * CloudClusters-inspired one-click managed database & storage cards with live
 * spec-tier selector and transparent USD pricing.
 */
export function ManagedHostingCards() {
  const [selectedPlan, setSelectedPlan] = useState<PlanKey>('growth');
  const [selectedVersion, setSelectedVersion] = useState<Record<string, string>>({
    mongodb: 'MongoDB 7.0',
    postgresql: 'PostgreSQL 16',
    mysql: 'MySQL 8.0',
    backend: 'REST API v1',
  });

  const spec = PLAN_SPECS[selectedPlan];

  return (
    <div className="space-y-6">
      {/* Plan Tier Selector Bar (CloudClusters flat-tier clarity) */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-3 dark:border-[#24344B] dark:bg-[#101D30]">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(PLAN_SPECS) as PlanKey[]).map((key) => {
            const p = PLAN_SPECS[key];
            const active = key === selectedPlan;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedPlan(key)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#3978F6] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-[#A8B3C5] dark:hover:bg-[#16263E] dark:hover:text-white'
                }`}
              >
                <span>{p.name}</span>
                <span className={`ml-1.5 font-mono ${active ? 'text-blue-100' : 'text-slate-400'}`}>{p.price}/mo</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 px-2 text-xs text-slate-600 dark:text-[#A8B3C5]">
          <span><strong className="text-slate-900 dark:text-white">{spec.instances}</strong></span>
          <span><strong className="text-slate-900 dark:text-white">{spec.storage}</strong> storage</span>
          <span><strong className="text-slate-900 dark:text-white">{spec.transfer}</strong> transfer</span>
          <span><strong className="text-slate-900 dark:text-white">{spec.backups}</strong></span>
        </div>
      </div>

      {/* 4 Engine Launcher Cards */}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {HOSTING_STACKS.map((stack) => (
          <Card key={stack.id} className="flex flex-col justify-between transition-all hover:border-[#3978F6] hover:shadow-md">
            <CardContent className="flex h-full flex-col justify-between space-y-5 p-5">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#3978F6] dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#55A6FF]">
                    <stack.icon className="h-5 w-5" />
                  </div>
                  <Badge tone="blue">{stack.tierByPlan[selectedPlan]}</Badge>
                </div>

                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">{stack.name}</h3>
                  <div className="text-xs text-slate-500 dark:text-[#A8B3C5]">via {stack.provider}</div>
                </div>

                {/* Engine Version Selector */}
                <div className="flex flex-wrap gap-1.5">
                  {stack.versions.map((ver) => {
                    const active = selectedVersion[stack.id] === ver;
                    return (
                      <button
                        key={ver}
                        type="button"
                        onClick={() => setSelectedVersion((prev) => ({ ...prev, [stack.id]: ver }))}
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] transition-colors ${
                          active
                            ? 'border-[#3978F6] bg-[#3978F6]/15 text-[#3978F6] dark:text-[#55A6FF]'
                            : 'border-slate-200 text-slate-500 hover:border-slate-300 dark:border-[#24344B] dark:text-[#A8B3C5]'
                        }`}
                      >
                        {ver}
                      </button>
                    );
                  })}
                </div>

                {/* Spec Summary */}
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xl font-semibold text-slate-900 dark:text-white">{spec.price}</span>
                    <span className="text-[11px] text-slate-500">USD / month</span>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-slate-500 dark:text-[#A8B3C5]">
                    {spec.storage} · {spec.transfer} · {spec.instances}
                  </div>
                </div>

                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-[#A8B3C5]">
                  {stack.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-1.5">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3978F6]" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2 pt-2">
                <Link href={`/auth/sign-up?plan=${selectedPlan}&stack=${stack.id}`} className="block">
                  <Button className="w-full" size="sm">
                    Deploy {stack.name.replace('Managed ', '')} <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
                <Link href={stack.href} className="block text-center text-[11px] text-slate-500 hover:text-[#3978F6] dark:text-[#A8B3C5]">
                  Inspect provider capabilities
                </Link>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
