import React from 'react';
import Link from 'next/link';
import { Layers, Lock, Server } from 'lucide-react';
import { Badge, Button, Card, CardContent } from '@cloudbase/ui';
import { PublicShell } from '../../components/public-shell';

export default function AboutPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
        <div className="space-y-4">
          <Badge tone="blue">About Database Orbit</Badge>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            A Unified Control Plane for Multi-Provider Cloud Infrastructure
          </h1>
          <p className="max-w-3xl text-base leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
            Database Orbit is engineered for developers, agencies, startups and enterprises that need to provision, operate
            and govern managed database and backend services across multiple established cloud providers without
            fragmented tooling.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: Layers,
              title: 'Clear Architectural Boundaries',
              desc: 'We strictly separate Database Orbit’s control plane (identity, workspaces, billing, provisioning, metering and auditing) from external provider data planes where customer databases run.',
            },
            {
              icon: Server,
              title: 'Honest Provider Capabilities',
              desc: 'Every provider adapter exposes explicit capabilities. Database Orbit never pretends to own external infrastructure or fakes readiness before a provider confirms state.',
            },
            {
              icon: Lock,
              title: 'Security by Construction',
              desc: 'Provider secrets are encrypted with AES-256-GCM on the backend, API keys are hashed and scoped, tenant boundaries are enforced on every request and destructive actions require confirmation.',
            },
          ].map((item) => (
            <Card key={item.title}>
              <CardContent className="space-y-3">
                <item.icon className="h-5 w-5 text-[#3978F6] dark:text-[#55A6FF]" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</h2>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B3C5]">{item.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <Link href="/auth/sign-up">
            <Button size="lg">Create Account</Button>
          </Link>
          <Link href="/contact-sales">
            <Button variant="outline" size="lg">Contact Sales</Button>
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
