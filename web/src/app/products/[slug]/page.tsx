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

const LINUX_VPS_SPEC: ProductSpec = {
  name: 'Database Orbit Linux Cloud VPS',
  subtitle: 'High-performance Ubuntu, Debian, Rocky Linux & AlmaLinux servers with full SSH root access.',
  providers: ['Linux Cloud VPS', 'SSH Port 22'],
  features: [
    'Automated provisioning in 1–5 minutes with dedicated public IPv4 & IPv6',
    '4 to 16 vCPU cores, 8 GB to 64 GB RAM, and 80 GB to 1,800 GB SSD storage',
    'Unmetered port speeds from 200 Mbps up to 900 Mbps',
    'Choose your own login username (default: administrator) and strong password',
    '1-click Start, Stop, Reboot, and clean OS Reinstall from the console',
    'AES-256-GCM encrypted credentials vault and instant USD PDF invoices',
  ],
  caveats: [
    'Every Linux Cloud VPS runs with full sudo/root privileges so you can run Docker, Node.js, Python, web servers, or self-hosted databases cleanly.',
    'Destructive actions such as OS reinstalls or server cancellation require explicit confirmation and are logged to your workspace audit trail.',
  ],
  apiExample: `POST /v1/vps
{
  "label": "prod-linux-01",
  "planCode": "vps-core-16",
  "osCode": "ubuntu-24.04",
  "region": "us-east",
  "username": "administrator"
}`,
};

const WINDOWS_VPS_SPEC: ProductSpec = {
  name: 'Database Orbit Windows Server VPS',
  subtitle: 'Licensed Windows Server 2022 & 2025 Cloud VPS with Remote Desktop (RDP) pre-configured.',
  providers: ['Windows Server', 'RDP Port 3389'],
  features: [
    'Licensed Windows Server 2022 & 2025 Standard editions ready out of the box',
    'Direct Remote Desktop (RDP) login using your custom Administrator credentials',
    'Dedicated public IPv4 address with unmetered bandwidth up to 900 Mbps',
    'High-memory plans up to 16 vCPU cores, 64 GB RAM, and 1,800 GB SSD',
    'Ideal for remote company offices, ERP/accounting apps, and Windows workloads',
    'Self-service Start, Stop, Reboot & OS Reinstall directly in your dashboard',
  ],
  caveats: [
    'Windows Server images typically complete initial provisioning and RDP configuration within 5–15 minutes.',
    'All Windows Server licensing fees are included transparently in the monthly USD rate.',
  ],
  apiExample: `POST /v1/vps
{
  "label": "erp-win-server",
  "planCode": "vps-pro-16",
  "osCode": "windows-2025",
  "region": "eu-central",
  "username": "administrator"
}`,
};

const GLOBAL_NETWORK_SPEC: ProductSpec = {
  name: 'Global Cloud Regions & Networking',
  subtitle: 'Low-latency Cloud VPS deployments across North America, Europe, UK, Asia-Pacific, and Australia.',
  providers: ['8 Global Regions', 'Dedicated IPv4 + IPv6'],
  features: [
    'United States: US East, US Central, and US West data centers',
    'Europe: European Union (Germany) and United Kingdom (London)',
    'Asia-Pacific & Oceania: Singapore, Tokyo, and Sydney',
    'Dedicated public IPv4 address & /64 IPv6 subnet per Cloud VPS',
    'Unmetered network port speeds from 200 Mbps up to 900 Mbps',
  ],
  caveats: [
    'Region availability is validated live via GET /v1/vps/catalog before every deployment.',
  ],
  apiExample: `GET /v1/vps/catalog
// Returns live Cloud VPS plans, Linux/Windows OS images, and global regions`,
};

const DEVELOPER_API_SPEC: ProductSpec = {
  name: 'Cloud VPS Control Plane & REST API',
  subtitle: 'Automate Cloud VPS fleets with scoped API keys, RBAC team workspaces, and audited power controls.',
  providers: ['REST API v1', 'Team RBAC + 2FA'],
  features: [
    'Scoped SHA-256 API keys bound strictly to one company organization',
    'Programmatic server listing, credential retrieval, and power actions',
    'Team member invitations where teammates set their own company login password',
    'Google Authenticator TOTP 2FA and immutable audit logs',
    'Encrypted USD card billing and downloadable PDF receipts',
  ],
  caveats: [
    'API secrets are shown once at creation and stored strictly as SHA-256 hashes.',
  ],
  apiExample: `POST /v1/vps/:id/actions
{
  "action": "reboot"
}`,
};

const SPECS: Record<string, ProductSpec> = {
  'linux-vps': LINUX_VPS_SPEC,
  'windows-vps': WINDOWS_VPS_SPEC,
  'global-network': GLOBAL_NETWORK_SPEC,
  'developer-api': DEVELOPER_API_SPEC,
  // Keep legacy slugs routing cleanly to Cloud VPS specs so no external links 404
  database: LINUX_VPS_SPEC,
  mongodb: LINUX_VPS_SPEC,
  postgresql: LINUX_VPS_SPEC,
  backend: DEVELOPER_API_SPEC,
  storage: GLOBAL_NETWORK_SPEC,
};

export function generateStaticParams() {
  return ['linux-vps', 'windows-vps', 'global-network', 'developer-api'].map((slug) => ({ slug }));
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const spec = SPECS[slug];
  if (!spec) notFound();

  return (
    <PublicShell>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
        <Link href="/products" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#3978F6] dark:text-[#A8B3C5]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Cloud VPS Catalogue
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
            <Link href="/dashboard/vps/new">
              <Button size="lg">Deploy Cloud VPS</Button>
            </Link>
            <Link href="/pricing">
              <Button variant="outline" size="lg">Compare USD Plans</Button>
            </Link>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardContent className="space-y-4">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Included Capabilities</h2>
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
                  <Info className="h-3.5 w-3.5 text-[#3978F6]" /> Operational Details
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
