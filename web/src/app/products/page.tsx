import React from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { Badge, Button, Card, CardContent } from '@cloudbase/ui';
import { PublicShell } from '../../components/public-shell';

const CATALOGUE = [
  {
    slug: 'database',
    name: 'Database Orbit Managed Databases',
    tagline: 'Dedicated PostgreSQL 16, MySQL 8.0 and MongoDB 7 instances on Database Orbit Cloud.',
    providers: ['Database Orbit Cloud'],
    features: ['Instant isolated provisioning', 'Dedicated persistent storage volumes', 'Live CPU, memory & disk telemetry', 'One-click connection URIs & password reveal', 'Database user management & password rotation', 'Verified compressed backups & restores'],
  },
  {
    slug: 'mongodb',
    name: 'Database Orbit MongoDB',
    tagline: 'Managed MongoDB 7 document databases with dedicated storage and live monitoring.',
    providers: ['Database Orbit Cloud'],
    features: ['Dedicated MongoDB 7 instances', 'Live CPU & memory scaling', 'Database user creation & password rotation', 'Authenticated connection string retrieval', 'Live container & process metrics', 'On-demand compressed mongodump snapshots & restores'],
  },
  {
    slug: 'postgresql',
    name: 'Database Orbit PostgreSQL & MySQL',
    tagline: 'Managed PostgreSQL 16 and MySQL 8.0 instances engineered for production workloads.',
    providers: ['Database Orbit Cloud'],
    features: ['PostgreSQL 16 & MySQL 8.0 provisioning', 'Dedicated endpoint & port allocation', 'Live health & resource monitoring', 'Compressed pg_dump & mysqldump snapshots', 'Encrypted credentials & live password rotation'],
  },
  {
    slug: 'backend',
    name: 'Database Orbit Backend & Developer API',
    tagline: 'Production database infrastructure paired with RBAC, 2FA and automation APIs.',
    providers: ['Database Orbit Platform'],
    features: ['Dedicated SQL & NoSQL database instances', 'Scoped SHA-256 API keys & RBAC roles', 'Idempotent REST provisioning endpoints', 'Organization workspaces & team invitations', 'Downloadable USD PDF invoices & email receipts'],
  },
  {
    slug: 'enterprise',
    href: '/solutions/enterprise',
    name: 'Database Orbit Enterprise',
    tagline: 'Dedicated multi-organization infrastructure governance and custom server allocations.',
    providers: ['Dedicated Nodes'],
    features: ['Multiple isolated database deployments', 'Organization & role-based access control', 'Dedicated hardware node allocations', 'Custom deployment architecture', 'Enterprise support & custom service agreements'],
  },
];

export default function ProductsPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-3xl space-y-3">
          <Badge tone="blue">Product Catalogue</Badge>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Unified Cloud Infrastructure Products
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
            Database Orbit integrates established infrastructure providers behind one standardized control plane. Capabilities
            reflect what each underlying provider actually supports.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {CATALOGUE.map((item) => (
            <Card key={item.slug} className="flex flex-col justify-between">
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {item.providers.map((p) => (
                      <Badge key={p} tone="neutral">
                        {p}
                      </Badge>
                    ))}
                  </div>
                  <h2 className="text-xl font-semibold text-slate-900 dark:text-white">{item.name}</h2>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B3C5]">{item.tagline}</p>
                </div>

                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  {item.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3978F6]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-2">
                  <Link href={item.href ?? `/products/${item.slug}`}>
                    <Button variant="outline" size="sm">
                      View Details <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </PublicShell>
  );
}
