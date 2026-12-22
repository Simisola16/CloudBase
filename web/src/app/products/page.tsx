import React from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { Badge, Button, Card, CardContent } from '@cloudbase/ui';
import { PublicShell } from '../../components/public-shell';

const CATALOGUE = [
  {
    slug: 'database',
    name: 'Database Orbit Managed Databases',
    tagline: 'Managed database infrastructure across supported cloud providers.',
    providers: ['MongoDB Atlas', 'Supabase', 'Amazon RDS'],
    features: ['Database provisioning', 'Database instance management', 'Database monitoring', 'Connection management', 'Database user management (where supported)', 'Backups & storage monitoring'],
  },
  {
    slug: 'mongodb',
    name: 'Database Orbit MongoDB',
    tagline: 'Managed MongoDB clusters orchestrated via the official MongoDB Atlas Administration API v2.',
    providers: ['MongoDB Atlas'],
    features: ['Cluster provisioning & configuration', 'Database user management & rotation', 'Network access list management', 'SRV connection string retrieval', 'Cluster process monitoring', 'Cloud backup snapshots on dedicated tiers (M10+)'],
  },
  {
    slug: 'postgresql',
    name: 'Database Orbit PostgreSQL',
    tagline: 'Managed PostgreSQL through Supabase projects and Amazon RDS.',
    providers: ['Supabase', 'Amazon RDS'],
    features: ['PostgreSQL project & instance provisioning', 'Connection & pooler details', 'Database health monitoring', 'Provider-managed & snapshot backups where supported', 'Encrypted storage & credential management'],
  },
  {
    slug: 'backend',
    name: 'Database Orbit Backend',
    tagline: 'Full backend project infrastructure powered by supported platform integrations.',
    providers: ['Supabase'],
    features: ['PostgreSQL database services', 'Authentication integration', 'Auto-generated API infrastructure', 'Realtime services where supported', 'File storage integration & project management'],
  },
  {
    slug: 'storage',
    name: 'Database Orbit Storage',
    tagline: 'S3-compatible object storage backed by Cloudflare R2.',
    providers: ['Cloudflare R2'],
    features: ['Bucket creation & deletion', 'Presigned file upload & download URLs', 'Object listing & management', 'Storage usage metering', 'Access permission controls & S3-compatible API'],
  },
  {
    slug: 'enterprise',
    href: '/solutions/enterprise',
    name: 'Database Orbit Enterprise',
    tagline: 'Dedicated multi-organization infrastructure governance and custom agreements.',
    providers: ['All Configured Providers'],
    features: ['Multiple isolated infrastructure deployments', 'Organization & role-based access control', 'Dedicated infrastructure options', 'Custom deployment architecture', 'Enterprise support & custom service agreements'],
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
