import React from 'react';
import Link from 'next/link';
import { Globe, Lock, Server } from 'lucide-react';
import { Badge, Button, Card, CardContent } from '@cloudbase/ui';
import { PublicShell } from '../../components/public-shell';

export default function AboutPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
        <div className="space-y-4">
          <Badge tone="blue">About Database Orbit</Badge>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Dedicated Linux &amp; Windows Cloud VPS Hosting Built for Speed and Clarity
          </h1>
          <p className="max-w-3xl text-base leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
            Database Orbit is engineered for developers, agencies, growing businesses, and enterprises that want
            high-performance Linux and licensed Windows Server Cloud VPS hosting with transparent monthly USD pricing,
            global data centers, team access controls, and zero infrastructure friction.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: Server,
              title: 'Full-Control Cloud VPS',
              desc: 'Every Linux and Windows Server ships with dedicated vCPU cores, fast NVMe/SSD storage, a dedicated public IPv4 address, custom login credentials, and instant power & OS reinstall controls.',
            },
            {
              icon: Globe,
              title: 'Global Data Center Footprint',
              desc: 'Deploy close to your team and customers across US East, US Central, US West, Europe, United Kingdom, Singapore, Tokyo, and Sydney with unmetered port speeds up to 900 Mbps.',
            },
            {
              icon: Lock,
              title: 'Security by Construction',
              desc: 'Server credentials and MFA secrets are encrypted at rest with AES-256-GCM, API keys are SHA-256 hashed, company teams are isolated by RBAC workspaces, and all payments are PCI-DSS encrypted.',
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
          <Link href="/vps">
            <Button variant="outline" size="lg">Explore Cloud VPS</Button>
          </Link>
          <Link href="/contact-sales">
            <Button variant="outline" size="lg">Contact Sales</Button>
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
