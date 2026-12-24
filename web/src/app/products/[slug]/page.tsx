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
    subtitle: 'Dedicated PostgreSQL 16, MySQL 8.0 and MongoDB 7 hosting on Database Orbit Cloud.',
    providers: ['Database Orbit Cloud'],
    features: [
      'Asynchronous idempotent provisioning with live readiness verification',
      'Dedicated isolated persistent volumes with CPU & RAM quotas per plan',
      'Encrypted credentials at rest with one-click Connect modal and password reveal',
      'Database user management and live password rotation',
      'On-demand compressed backups, retention controls and verified restores',
      'Usage metering, budget alerts and downloadable USD PDF invoices',
    ],
    caveats: [
      'Every deployment runs in an isolated container with dedicated storage and its own port, and is only marked ACTIVE after passing an engine-level readiness ping.',
      'Destructive actions such as deletion or database restores require explicit typed name confirmation and are recorded in the audit log.',
    ],
    apiExample: `POST /v1/databases
{
  "provider": "orbit-cloud",
  "engine": "POSTGRESQL",
  "name": "production-db",
  "region": "us-central",
  "plan": "growth"
}`,
  },
  mongodb: {
    name: 'Database Orbit MongoDB',
    subtitle: 'Managed MongoDB 7 document databases on dedicated Database Orbit Cloud nodes.',
    providers: ['Database Orbit Cloud'],
    features: [
      'Isolated MongoDB 7 instances with dedicated persistent storage volumes',
      'Live CPU and memory resizing as workloads grow',
      'Database user creation, deletion and live password rotation',
      'Ready-to-use authenticated mongodb:// connection strings',
      'Live CPU, memory, process and storage usage telemetry',
      'On-demand compressed mongodump archives and in-place restores',
    ],
    caveats: [
      'Backups are marked COMPLETED only after the compressed archive is verified on disk with its exact byte size.',
      'Restores use --drop semantics cleanly inside your target instance after typed confirmation.',
    ],
    apiExample: `POST /v1/databases
{
  "provider": "orbit-cloud",
  "engine": "MONGODB",
  "name": "orders-cluster",
  "region": "us-central",
  "plan": "professional"
}`,
  },
  postgresql: {
    name: 'Database Orbit PostgreSQL & MySQL',
    subtitle: 'Managed PostgreSQL 16 and MySQL 8.0 hosting engineered for high reliability.',
    providers: ['Database Orbit Cloud'],
    features: [
      'Dedicated PostgreSQL 16 and MySQL 8.0 instances with persistent volumes',
      'Engine-level readiness verification (pg_isready / mysqladmin ping)',
      'Live CPU, memory and disk telemetry directly from each instance',
      'On-demand compressed pg_dump and mysqldump snapshots with in-place restore',
      'Database user creation and live credential rotation',
    ],
    caveats: [
      'Each instance receives its own isolated credentials encrypted at rest with AES-256-GCM.',
      'Admin credentials can be revealed securely on demand or rotated anytime from the dashboard.',
    ],
    apiExample: `POST /v1/databases
{
  "provider": "orbit-cloud",
  "engine": "POSTGRESQL",
  "name": "core-postgres",
  "region": "us-central",
  "plan": "growth"
}`,
  },
  backend: {
    name: 'Database Orbit Backend',
    subtitle: 'Managed database infrastructure paired with scoped API keys, RBAC workspaces and 2FA security.',
    providers: ['Database Orbit Cloud'],
    features: [
      'Dedicated PostgreSQL, MySQL and MongoDB database instances',
      'Scoped SHA-256 API keys bound strictly to one organization',
      'Idempotent REST API v1 for automated CI/CD provisioning',
      'Team member invitations with 8-role RBAC permissions',
      'Real-time email notifications and downloadable USD PDF invoices',
    ],
    caveats: [
      'Privileged connection endpoints require explicit databases:write permission and are logged to the immutable audit trail.',
    ],
    apiExample: `GET /v1/databases/:id/connection
// Returns dedicated host, port, database, username and connection URI`,
  },
  storage: {
    name: 'Database Orbit Storage',
    subtitle: 'S3-compatible object storage with presigned access URLs and usage tracking.',
    providers: ['S3-Compatible Storage'],
    features: [
      'Organization-isolated bucket creation and deletion',
      'Time-limited presigned PUT upload and GET download URLs (max 1 hour)',
      'Object browsing, prefix filtering and deletion',
      'Bounded object usage metering and storage consumption monitoring',
      'Private-by-default bucket access policies and S3-compatible endpoint access',
    ],
    caveats: [
      'Storage credentials remain encrypted in Database Orbit’s backend; browser clients interact exclusively via short-lived presigned URLs.',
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
