import React from 'react';
import Link from 'next/link';
import { Building2, Check, Lock, Server, Shield, Users } from 'lucide-react';
import { Badge, Button, Card, CardContent } from '@cloudbase/ui';
import { PublicShell } from '../../../components/public-shell';

const ENTERPRISE_PILLARS = [
  { icon: Building2, title: 'Multi-Organization Workspaces', desc: 'Segregate environments, business units, and client Cloud VPS fleets with strict tenant isolation.' },
  { icon: Users, title: 'Granular Team Access Control', desc: 'Assign Organization Owner, Admin, Developer, and Billing Manager roles with email-invite password onboarding and scoped API keys.' },
  { icon: Server, title: 'High-Core Linux & Windows Fleets', desc: 'Scale up to 16 vCPU cores, 64 GB RAM, 1,800 GB SSD, and 900 Mbps unmetered bandwidth across 8 global regions.' },
  { icon: Lock, title: 'Security & Audit Governance', desc: 'Google Authenticator MFA enforcement, AES-256-GCM encrypted server credentials, and immutable operational audit logs.' },
  { icon: Shield, title: 'Custom USD Enterprise Agreements', desc: 'Tailored billing schedules, custom USD plan assignments, official PDF invoicing, and priority human engineering support.' },
];

export default function EnterprisePage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
        <div className="max-w-3xl space-y-4">
          <Badge tone="blue">Database Orbit Enterprise</Badge>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Enterprise Cloud VPS Infrastructure &amp; Team Governance
          </h1>
          <p className="text-base text-slate-600 dark:text-[#A8B3C5]">
            Deploy and govern multi-region Linux and licensed Windows Server Cloud VPS fleets with unified team access
            controls, transparent USD billing, and dedicated human support.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/contact-sales">
              <Button size="lg">Contact Sales</Button>
            </Link>
            <Link href="/pricing">
              <Button variant="outline" size="lg">Compare VPS Plans</Button>
            </Link>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {ENTERPRISE_PILLARS.map((p) => (
            <Card key={p.title}>
              <CardContent className="space-y-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#3978F6]/10 text-[#3978F6] dark:text-[#55A6FF]">
                  <p.icon className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{p.title}</h2>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B3C5]">{p.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardContent className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Custom Enterprise Cloud VPS Allocation</h2>
              <ul className="grid gap-1.5 text-xs text-slate-600 sm:grid-cols-2 dark:text-[#A8B3C5]">
                {[
                  'Custom Linux & Windows Cloud VPS fleets',
                  'Dedicated IPv4 & high-speed unmetered ports',
                  'Custom CPU, RAM & NVMe/SSD allocations',
                  'Multi-region deployment architecture',
                  'Direct human engineering & live agent support',
                  'Custom USD invoicing & agreements',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-[#3978F6]" /> {item}
                  </li>
                ))}
              </ul>
            </div>
            <Link href="/contact-sales" className="shrink-0">
              <Button size="lg">Request Custom Quote</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </PublicShell>
  );
}
