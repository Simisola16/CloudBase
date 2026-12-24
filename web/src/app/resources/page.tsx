import React from 'react';
import Link from 'next/link';
import { BookOpen, Code2, FileCode2, Shield, Terminal } from 'lucide-react';
import { Badge, Card, CardContent } from '@cloudbase/ui';
import { PublicShell } from '../../components/public-shell';

const CAPABILITY_ROWS = [
  ['Dedicated Volume & Port', 'Yes (PostgreSQL 16)', 'Yes (MySQL 8.0)', 'Yes (MongoDB 7)'],
  ['Database Users & Rotation API', 'Yes (SQL Roles)', 'Yes (MySQL Users)', 'Yes (MongoDB Users)'],
  ['Live CPU, RAM & Disk Telemetry', 'Yes', 'Yes', 'Yes'],
  ['On-Demand Compressed Backups', 'Yes (pg_dump .gz)', 'Yes (mysqldump .gz)', 'Yes (mongodump .gz)'],
  ['Verified In-Place Restore', 'Yes', 'Yes', 'Yes'],
  ['Live Compute Resizing', 'Yes', 'Yes', 'Yes'],
];

export default function ResourcesPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
        <div className="max-w-3xl space-y-3">
          <Badge tone="blue">Developer Resources</Badge>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Architecture Guides, API Specs &amp; Provider Matrices
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
            Everything engineers need to integrate Database Orbit into CI/CD pipelines, backend services and multi-tenant
            environments.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {[
            { href: '/docs/getting-started', icon: Terminal, title: 'Quickstart Guide', desc: 'Authenticate, create an organization and provision your first deployment.' },
            { href: '/docs/api-reference', icon: Code2, title: 'REST API Reference', desc: 'Complete /v1 endpoint specification with idempotency and error schemas.' },
            { href: '/docs/sdk-guides', icon: FileCode2, title: 'Multi-Language Examples', desc: 'Production examples in JavaScript, TypeScript, Python and PHP.' },
            { href: '/docs/webhooks', icon: BookOpen, title: 'Webhooks & Events', desc: 'Verified signature handling and idempotent billing reconciliation.' },
          ].map((item) => (
            <Link key={item.title} href={item.href}>
              <Card className="h-full transition-colors hover:border-[#3978F6]">
                <CardContent className="space-y-3">
                  <item.icon className="h-5 w-5 text-[#3978F6] dark:text-[#55A6FF]" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</h2>
                  <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">{item.desc}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Honest Provider Capability Matrix</h2>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
            Database Orbit never claims universal feature parity where underlying providers differ. Each adapter declares its
            true capabilities to the API and console.
          </p>
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#101D30]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-[#24344B] dark:bg-[#0C1728] dark:text-[#A8B3C5]">
                <tr>
                  <th className="px-4 py-3 font-medium">Capability</th>
                  <th className="px-4 py-3 font-medium">PostgreSQL 16</th>
                  <th className="px-4 py-3 font-medium">MySQL 8.0</th>
                  <th className="px-4 py-3 font-medium">MongoDB 7</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#24344B]">
                {CAPABILITY_ROWS.map((row) => (
                  <tr key={row[0]}>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{row[0]}</td>
                    {row.slice(1).map((cell, i) => (
                      <td key={i} className="px-4 py-3 text-slate-600 dark:text-[#A8B3C5]">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <Card>
          <CardContent className="flex items-start gap-3 text-xs text-slate-600 dark:text-[#A8B3C5]">
            <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[#3978F6]" />
            <div className="space-y-1">
              <div className="font-semibold text-slate-900 dark:text-white">Shared Backup &amp; Operational Responsibility</div>
              <p>
                Database Orbit coordinates provisioning requests, backup schedules, retention metadata and restoration audit
                records in its control plane. Underlying physical storage durability, snapshot creation, replication and
                restore execution are performed by the external provider selected for each deployment.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </PublicShell>
  );
}
