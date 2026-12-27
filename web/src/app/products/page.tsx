import React from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { Badge, Button, Card, CardContent } from '@cloudbase/ui';
import { PublicShell } from '../../components/public-shell';

const CATALOGUE = [
  {
    slug: 'linux-vps',
    name: 'Database Orbit Linux Cloud VPS',
    tagline: 'High-performance Ubuntu, Debian, Rocky Linux & AlmaLinux servers starting at $22/mo USD.',
    providers: ['Linux Compute', 'SSH Root Access'],
    features: [
      '4 to 16 vCPU cores & 8 GB to 64 GB RAM',
      '80 GB to 1,800 GB fast NVMe / SSD storage',
      '200 Mbps to 900 Mbps unmetered network ports',
      'Dedicated public IPv4 address & /64 IPv6 subnet',
      'Custom username & password with AES-256-GCM vault',
      '1-click Start, Stop, Reboot & clean OS Reinstall',
    ],
  },
  {
    slug: 'windows-vps',
    name: 'Database Orbit Windows Server VPS',
    tagline: 'Licensed Windows Server 2022 & 2025 Cloud VPS with Remote Desktop (RDP) ready out of the box.',
    providers: ['Windows Server', 'RDP Ready'],
    features: [
      'Windows Server 2022 & 2025 Standard licenses included',
      'Direct Remote Desktop (RDP port 3389) from any device',
      'Custom Administrator username & password at deploy',
      '4 to 16 vCPU cores & up to 64 GB dedicated RAM',
      'Up to 1,800 GB SSD storage for ERP, apps & remote teams',
      'Flat monthly USD pricing with instant PDF invoices',
    ],
  },
  {
    slug: 'global-network',
    name: 'Global Cloud Regions & Networking',
    tagline: 'Deploy Cloud VPS servers close to your customers across 8 major data center regions worldwide.',
    providers: ['Global Footprint', 'Dedicated IPv4'],
    features: [
      'United States (East, Central & West)',
      'European Union (Germany) & United Kingdom (London)',
      'Asia-Pacific (Singapore & Tokyo) & Australia (Sydney)',
      'Unmetered port speeds from 200 Mbps up to 900 Mbps',
      'Dedicated IPv4 + IPv6 included with every server',
    ],
  },
  {
    slug: 'developer-api',
    name: 'Cloud VPS Control Plane & REST API',
    tagline: 'Automate Cloud VPS deployments, power actions, and team governance via versioned /v1 APIs.',
    providers: ['REST API v1', 'Team RBAC + 2FA'],
    features: [
      'Scoped SHA-256 API keys for Cloud VPS automation',
      'Programmatic server listing, power actions & billing access',
      'Company team workspaces with email-invite password setup',
      'Google Authenticator TOTP 2FA & immutable audit logs',
      'Encrypted USD card billing & instant downloadable PDF receipts',
    ],
  },
  {
    slug: 'enterprise',
    href: '/solutions/enterprise',
    name: 'Database Orbit Enterprise Cloud Fleet',
    tagline: 'Custom Cloud VPS allocations, multi-server governance, and tailored USD billing agreements.',
    providers: ['Enterprise Fleet', 'Custom USD Terms'],
    features: [
      'Multi-server Linux & Windows Cloud VPS fleets',
      'Organization workspaces with granular RBAC team roles',
      'Custom-priced USD plans assigned directly to your workspace',
      'Priority human engineering support & live agent chat',
      'Dedicated account management & enterprise onboarding',
    ],
  },
];

export default function ProductsPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-3xl space-y-3">
          <Badge tone="blue">Cloud VPS Catalogue</Badge>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Linux &amp; Windows Cloud VPS Products
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
            Everything you need to deploy, connect to, and scale dedicated Linux and Windows Cloud VPS servers with
            predictable monthly USD pricing and zero hidden fees.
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

                <div className="flex flex-wrap gap-2 pt-2">
                  <Link href={item.href ?? `/products/${item.slug}`}>
                    <Button variant="outline" size="sm">
                      View Details <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                  <Link href="/pricing">
                    <Button size="sm">Compare Pricing</Button>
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
