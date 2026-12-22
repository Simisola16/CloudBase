import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Check, Info } from 'lucide-react';
import { Badge, Button, Card, CardContent } from '@cloudbase/ui';
import { PublicShell } from '../../../components/public-shell';

interface ProductSpec {
  name: string;
  subtitle: string;
  providers: string[];
  features: string[];
  caveats: string[];
  apiExample: string;
}

const SPECS: Record<string, ProductSpec> = {
  database: {
    name: 'Database Orbit Managed Databases',
    subtitle: 'Unified database hosting and lifecycle management across MongoDB Atlas, Supabase and Amazon RDS.',
    providers: ['MongoDB Atlas', 'Supabase', 'Amazon RDS'],
    features: [
      'Asynchronous idempotent provisioning via BullMQ workers',
      'Provider-confirmed deployment status reconciliation',
      'Connection management without exposing provider secrets in the browser',
      'Database user management and credential rotation where supported by the provider',
      'Backup management, retention configuration and restore tracking',
      'Usage metering and budget threshold alerts',
    ],
    caveats: [
      'Database Orbit operates the control plane; actual database storage, replication and runtime availability reside on the selected external provider.',
      'Feature availability (such as standalone database users or manual snapshots) is enforced strictly according to each provider’s declared capability matrix.',
    ],
    apiExample: `POST /v1/databases
{
  "provider": "mongodb-atlas",
  "name": "production-db",
  "region": "us-east",
  "plan": "growth"
}`,
  },
  mongodb: {
    name: 'Database Orbit MongoDB',
    subtitle: 'Managed MongoDB clusters provisioned through the official MongoDB Atlas Administration API v2.',
    providers: ['MongoDB Atlas'],
    features: [
      'OAuth 2.0 service account authentication managed exclusively on the backend',
      'Dedicated Atlas project isolation per Database Orbit organization',
      'Replica set cluster provisioning, resizing and deletion',
      'Scoped database user creation and password rotation',
      'CIDR network access list configuration',
      'SRV connection string retrieval and process-level metrics',
      'On-demand cloud backup snapshots and automated restores on dedicated tiers (M10+)',
    ],
    caveats: [
      'Shared tiers (M0/M2/M5/Flex) do not support Atlas cloud backup snapshots; Database Orbit blocks manual backup requests on non-capable tiers instead of faking success.',
      'Point-in-time continuous backup is not enabled by default unless explicitly configured on dedicated tiers.',
    ],
    apiExample: `POST /v1/databases
{
  "provider": "mongodb-atlas",
  "engine": "MONGODB",
  "name": "orders-cluster",
  "region": "us-east",
  "plan": "professional"
}`,
  },
  postgresql: {
    name: 'Database Orbit PostgreSQL',
    subtitle: 'Managed PostgreSQL hosting powered by Supabase projects and Amazon RDS.',
    providers: ['Supabase', 'Amazon RDS'],
    features: [
      'PostgreSQL project provisioning through the Supabase Management API',
      'Standalone encrypted PostgreSQL and MySQL instances on Amazon RDS',
      'Direct and connection-pooler endpoint discovery',
      'Health monitoring and CloudWatch telemetry (on AWS RDS)',
      'Automated & manual DB snapshots with point-in-time recovery (on AWS RDS)',
    ],
    caveats: [
      'Supabase provisions PostgreSQL as part of a managed platform project rather than an independent standalone database server.',
      'On Supabase, backups are provider-managed; on-demand API snapshots and restores are available on Amazon RDS.',
    ],
    apiExample: `POST /v1/databases
{
  "provider": "supabase",
  "engine": "POSTGRESQL",
  "name": "core-postgres",
  "region": "us-east",
  "plan": "growth"
}`,
  },
  backend: {
    name: 'Database Orbit Backend',
    subtitle: 'Backend infrastructure projects combining PostgreSQL, authentication, realtime and API infrastructure.',
    providers: ['Supabase'],
    features: [
      'Managed PostgreSQL database per backend project',
      'Integrated authentication endpoints and client API keys',
      'Auto-exposed REST API infrastructure',
      'Realtime change feeds where supported by the project plan',
      'Integrated file storage alongside Cloudflare R2 buckets',
    ],
    caveats: [
      'Service role keys bypass Row Level Security and are gated behind explicit privileged permission checks.',
    ],
    apiExample: `GET /v1/databases/:id/connection
// Returns PostgreSQL host, pooler host, REST API URL and anon key`,
  },
  storage: {
    name: 'Database Orbit Storage',
    subtitle: 'S3-compatible object storage built on Cloudflare R2 with presigned access and usage tracking.',
    providers: ['Cloudflare R2'],
    features: [
      'Organization-isolated bucket creation and deletion',
      'Time-limited presigned PUT upload and GET download URLs (max 1 hour)',
      'Object browsing, prefix filtering and deletion',
      'Bounded object usage metering and storage consumption monitoring',
      'Private-by-default bucket access policies and S3-compatible endpoint access',
    ],
    caveats: [
      'Cloudflare R2 provider credentials remain encrypted in Database Orbit’s backend; browser clients interact exclusively via short-lived presigned URLs.',
    ],
    apiExample: `POST /v1/storage/buckets
{
  "name": "application-assets",
  "region": "auto",
  "access": "PRIVATE"
}`,
  },
};

export function generateStaticParams() {
  return Object.keys(SPECS).map((slug) => ({ slug }));
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const spec = SPECS[slug];
  if (!spec) notFound();

  return (
    <PublicShell>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
        <Link href="/products" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#3978F6] dark:text-[#A8B3C5]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Product Catalogue
        </Link>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {spec.providers.map((p) => (
              <Badge key={p} tone="blue">
                {p}
              </Badge>
            ))}
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">{spec.name}</h1>
          <p className="max-w-2xl text-base text-slate-600 dark:text-[#A8B3C5]">{spec.subtitle}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/auth/sign-up">
              <Button size="lg">Get Started</Button>
            </Link>
            <Link href="/docs">
              <Button variant="outline" size="lg">Read Documentation</Button>
            </Link>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardContent className="space-y-4">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Supported Capabilities</h2>
              <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
                {spec.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3978F6]" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-4">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">API Request Example</h2>
              <pre className="overflow-x-auto rounded-md border border-[#24344B] bg-[#08111F] p-4 font-mono text-xs text-slate-100">
                <code>{spec.apiExample}</code>
              </pre>
              <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#A8B3C5]">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                  <Info className="h-3.5 w-3.5 text-[#3978F6]" /> Operational Transparency
                </div>
                {spec.caveats.map((c) => (
                  <p key={c}>{c}</p>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </PublicShell>
  );
}
