'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  Check,
  Cpu,
  CreditCard,
  HardDrive,
  Info,
  KeyRound,
  Monitor,
  Network,
  RefreshCw,
  Server,
  ShieldCheck,
  Terminal,
  Wifi,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, Skeleton } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { PublicShell } from '../../components/public-shell';
import { useAuth } from '../../components/providers';
import { apiRequest } from '../../lib/api-client';
import {
  formatBandwidth,
  formatRam,
  formatStorage,
  type VpsCatalogDto,
  type VpsOsFamily,
  type VpsPlanDto,
} from '../../lib/vps-types';

/** Baseline fallback shown ONLY if the API is temporarily unreachable; live pricing loads from /v1/vps/catalog. */
const FALLBACK_VPS_PLANS: VpsPlanDto[] = [
  {
    code: 'vps-core-4',
    name: 'Cloud Core 4',
    description: '4 CPU Cores, 8 GB RAM, 80 GB SSD, and 200 Mbps dedicated connectivity for Linux or Windows.',
    vcpu: 4,
    ramMb: 8192,
    diskGb: 80,
    bandwidthGb: 200,
    monthlyPriceCents: 2200,
    windowsMonthlyPriceCents: 3900,
    highlights: [
      '4 CPU Cores · 8 GB RAM · 80 GB SSD',
      '200 Mbps Unmetered Network · Dedicated IPv4',
      'Full Linux SSH or Windows RDP Administrator access',
      'Self-service Start, Stop, Reboot & OS Reinstall',
    ],
  },
  {
    code: 'vps-core-14',
    name: 'Cloud Core 14',
    description: '14 CPU Cores, 14 GB RAM, 1,200 GB SSD, and 300 Mbps speed for demanding workloads.',
    vcpu: 14,
    ramMb: 14336,
    diskGb: 1200,
    bandwidthGb: 300,
    monthlyPriceCents: 6000,
    windowsMonthlyPriceCents: 8900,
    highlights: [
      '14 CPU Cores · 14 GB RAM · 1,200 GB SSD',
      '300 Mbps Unmetered Network · Dedicated IPv4',
      'Full Linux SSH or Windows RDP Administrator access',
      'Self-service Start, Stop, Reboot & OS Reinstall',
    ],
  },
  {
    code: 'vps-core-16',
    name: 'Cloud Core 16',
    description: '16 CPU Cores, 40 GB RAM, 1,200 GB SSD, and 500 Mbps speed for production apps and remote teams.',
    vcpu: 16,
    ramMb: 40960,
    diskGb: 1200,
    bandwidthGb: 500,
    monthlyPriceCents: 7200,
    windowsMonthlyPriceCents: 11900,
    highlights: [
      '16 CPU Cores · 40 GB RAM · 1,200 GB SSD',
      '500 Mbps Unmetered Network · Dedicated IPv4',
      'Full Linux SSH or Windows RDP Administrator access',
      'Instant PDF invoicing & automated monthly billing',
    ],
  },
  {
    code: 'vps-pro-16',
    name: 'Cloud Pro 16',
    description: '16 CPU Cores, 60 GB RAM, 1,800 GB SSD, and 750 Mbps high-throughput compute.',
    vcpu: 16,
    ramMb: 61440,
    diskGb: 1800,
    bandwidthGb: 750,
    monthlyPriceCents: 8000,
    windowsMonthlyPriceCents: 14900,
    highlights: [
      '16 CPU Cores · 60 GB RAM · 1,800 GB SSD',
      '750 Mbps Unmetered Network · Dedicated IPv4',
      'Full Linux SSH or Windows RDP Administrator access',
      'Priority support & full lifecycle power controls',
    ],
  },
  {
    code: 'vps-ultra-16',
    name: 'Cloud Ultra 16',
    description: 'Flagship 16 CPU Cores, 64 GB RAM, 1,800 GB SSD, and 900 Mbps enterprise cloud server.',
    vcpu: 16,
    ramMb: 65536,
    diskGb: 1800,
    bandwidthGb: 900,
    monthlyPriceCents: 8700,
    windowsMonthlyPriceCents: 16500,
    highlights: [
      '16 CPU Cores · 64 GB RAM · 1,800 GB SSD',
      '900 Mbps Unmetered Network · Dedicated IPv4',
      'Full Linux SSH or Windows RDP Administrator access',
      'Priority engineering support & automated monthly billing',
    ],
  },
];

const INCLUDED_WITH_EVERY_SERVER = [
  {
    icon: Network,
    title: 'Dedicated IPv4 & IPv6',
    desc: 'Every Cloud VPS includes its own dedicated public IPv4 address and IPv6 subnet out of the box.',
  },
  {
    icon: KeyRound,
    title: 'Full Root & Administrator Access',
    desc: 'Choose your own username and password at deployment for instant SSH (Linux) or RDP (Windows).',
  },
  {
    icon: RefreshCw,
    title: 'Self-Service Power & OS Reinstall',
    desc: 'Start, stop, reboot, or cleanly reinstall Ubuntu, Debian, Rocky, AlmaLinux, or Windows Server anytime.',
  },
  {
    icon: CreditCard,
    title: 'Flat Monthly USD Billing',
    desc: 'No hidden bandwidth fees — instant encrypted card checkout with official branded PDF receipts.',
  },
];

export default function PricingPage() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<VpsPlanDto[]>([]);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [fromFallback, setFromFallback] = useState(false);
  const [osFamily, setOsFamily] = useState<VpsOsFamily>('LINUX');

  useEffect(() => {
    let active = true;
    apiRequest<VpsCatalogDto>('/vps/catalog', { organizationId: null })
      .then((data) => {
        if (!active) return;
        if (data && Array.isArray(data.plans) && data.plans.length > 0) {
          setPlans(data.plans);
          setConfigured(Boolean(data.configured));
          setFromFallback(false);
        } else {
          setPlans(FALLBACK_VPS_PLANS);
          setFromFallback(true);
        }
      })
      .catch(() => {
        if (!active) return;
        setPlans(FALLBACK_VPS_PLANS);
        setFromFallback(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visiblePlans = useMemo(() => {
    if (osFamily === 'WINDOWS') {
      return plans.filter((p) => p.windowsMonthlyPriceCents !== null);
    }
    return plans;
  }, [plans, osFamily]);

  const popularCode = useMemo(() => {
    if (visiblePlans.length === 0) return null;
    const mid = visiblePlans.find((p) => p.code === 'vps-core-16') ?? visiblePlans[Math.floor(visiblePlans.length / 2)];
    return mid?.code ?? null;
  }, [visiblePlans]);

  const getPlanCtaHref = (planCode: string) => {
    if (!configured) return '/contact-sales';
    const osQuery = osFamily === 'WINDOWS' ? 'windows' : 'linux';
    const target = `/dashboard/vps/new?plan=${encodeURIComponent(planCode)}&os=${osQuery}`;
    return user ? target : `/auth/sign-up?next=${encodeURIComponent(target)}`;
  };

  return (
    <PublicShell>
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
        {/* Header + OS Toggle */}
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl space-y-3">
            <Badge tone="blue">Cloud VPS Pricing (USD)</Badge>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
              Predictable Cloud Server Tiers
            </h1>
            <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
              {osFamily === 'LINUX'
                ? 'Flat monthly USD pricing for high-performance Linux Cloud VPS servers with dedicated IPv4, NVMe/SSD storage, unmetered network speed, and full root SSH access.'
                : 'Flat monthly USD pricing for licensed Windows Server 2022 & 2025 Cloud VPS instances with Remote Desktop (RDP), dedicated IPv4, and NVMe/SSD storage.'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Operating system family"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1 dark:border-[#24344B] dark:bg-[#101D30]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={osFamily === 'LINUX'}
              onClick={() => setOsFamily('LINUX')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                osFamily === 'LINUX'
                  ? 'bg-[#3978F6] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white'
              }`}
            >
              <Terminal className="h-3.5 w-3.5" /> Linux (SSH)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={osFamily === 'WINDOWS'}
              onClick={() => setOsFamily('WINDOWS')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                osFamily === 'WINDOWS'
                  ? 'bg-[#3978F6] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" /> Windows Server (RDP)
            </button>
          </div>
        </div>

        {fromFallback && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Live pricing catalog is temporarily unreachable — displaying baseline Cloud VPS tiers.
            </span>
          </div>
        )}

        {/* Pricing Cards */}
        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-96 w-full" />
            ))}
          </div>
        ) : (
          <div
            className={`grid gap-5 md:grid-cols-2 ${
              visiblePlans.length === 4 ? 'lg:grid-cols-2 xl:grid-cols-4' : 'lg:grid-cols-3'
            }`}
          >
            {visiblePlans.map((plan) => {
              const priceCents =
                osFamily === 'WINDOWS' && plan.windowsMonthlyPriceCents !== null
                  ? plan.windowsMonthlyPriceCents
                  : plan.monthlyPriceCents;
              const isPopular = plan.code === popularCode;
              const ctaHref = getPlanCtaHref(plan.code);

              return (
                <Card
                  key={plan.code}
                  className={`flex flex-col justify-between transition-colors ${
                    isPopular
                      ? 'border-[#3978F6] ring-1 ring-[#3978F6]/30'
                      : 'hover:border-slate-300 dark:hover:border-[#334A6B]'
                  }`}
                >
                  <CardContent className="flex h-full flex-col justify-between space-y-6">
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-base font-semibold text-slate-900 dark:text-white">{plan.name}</h2>
                          <div className="mt-0.5 text-[11px] font-medium text-[#3978F6] dark:text-[#55A6FF]">
                            {plan.vcpu} vCPU · {formatRam(plan.ramMb)} RAM · {formatStorage(plan.diskGb)} SSD
                          </div>
                        </div>
                        {isPopular && <Badge tone="blue">Popular</Badge>}
                      </div>

                      {plan.description && (
                        <p className="min-h-[36px] text-xs text-slate-600 dark:text-[#A8B3C5]">{plan.description}</p>
                      )}

                      <div>
                        <div className="flex items-baseline gap-1">
                          <span className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                            {formatUsd(priceCents, { showCents: false })}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-[#A8B3C5]">/month USD</span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                          {osFamily === 'WINDOWS'
                            ? `Windows Server license included · Linux from ${formatUsd(plan.monthlyPriceCents, { showCents: false })}/mo`
                            : plan.windowsMonthlyPriceCents !== null
                              ? `Windows Server available at ${formatUsd(plan.windowsMonthlyPriceCents, { showCents: false })}/mo`
                              : 'Linux only · Billed monthly in USD'}
                        </p>
                      </div>

                      {/* Hardware Spec Tiles */}
                      <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-xs dark:border-[#24344B] dark:bg-[#08111F]">
                        <div>
                          <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                            <Cpu className="h-3 w-3 text-[#3978F6]" /> Compute
                          </div>
                          <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">{plan.vcpu} vCPU</div>
                        </div>
                        <div>
                          <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                            <Server className="h-3 w-3 text-[#3978F6]" /> Memory
                          </div>
                          <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                            {formatRam(plan.ramMb)} RAM
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                            <HardDrive className="h-3 w-3 text-[#3978F6]" /> Storage
                          </div>
                          <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                            {formatStorage(plan.diskGb)} SSD
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                            <Wifi className="h-3 w-3 text-[#3978F6]" /> Network
                          </div>
                          <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                            {formatBandwidth(plan.bandwidthGb)}
                          </div>
                        </div>
                      </div>

                      {(plan.highlights ?? []).length > 0 && (
                        <ul className="space-y-2 border-t border-slate-200 pt-4 text-xs text-slate-700 dark:border-[#24344B] dark:text-slate-300">
                          {plan.highlights.map((f) => (
                            <li key={f} className="flex items-start gap-2">
                              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3978F6]" />
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <Link href={ctaHref} className="block">
                      <Button variant={isPopular ? 'primary' : 'outline'} className="w-full">
                        {!configured
                          ? 'Contact Sales'
                          : user
                            ? `Deploy ${plan.name}`
                            : `Get Started with ${plan.name}`}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Hardware & Pricing Comparison Table */}
        {!loading && plans.length > 0 && (
          <div className="space-y-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Full Cloud VPS Comparison (Linux &amp; Windows)
              </h2>
              <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
                Compare CPU cores, RAM, SSD storage, network port speed, and monthly USD pricing side by side.
              </p>
            </div>
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#101D30]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-[#24344B] dark:bg-[#0C1728] dark:text-[#A8B3C5]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Server Plan</th>
                    <th className="px-4 py-3 font-medium">CPU Cores</th>
                    <th className="px-4 py-3 font-medium">Memory (RAM)</th>
                    <th className="px-4 py-3 font-medium">SSD Storage</th>
                    <th className="px-4 py-3 font-medium">Network</th>
                    <th className="px-4 py-3 font-semibold text-slate-900 dark:text-white">Linux / mo</th>
                    <th className="px-4 py-3 font-semibold text-slate-900 dark:text-white">Windows / mo</th>
                    <th className="px-4 py-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-[#24344B]">
                  {plans.map((p) => (
                    <tr key={p.code} className="hover:bg-slate-50/70 dark:hover:bg-[#16263E]/40">
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">{p.name}</td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{p.vcpu} vCPU</td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{formatRam(p.ramMb)}</td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{formatStorage(p.diskGb)}</td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{formatBandwidth(p.bandwidthGb)}</td>
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                        {formatUsd(p.monthlyPriceCents, { showCents: false })}/mo
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white">
                        {p.windowsMonthlyPriceCents !== null
                          ? `${formatUsd(p.windowsMonthlyPriceCents, { showCents: false })}/mo`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={getPlanCtaHref(p.code)}
                          className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]"
                        >
                          Deploy &rarr;
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Included with every Cloud VPS */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {INCLUDED_WITH_EVERY_SERVER.map((item) => (
            <Card key={item.title}>
              <CardContent className="space-y-2 p-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3978F6]/10 text-[#3978F6] dark:text-[#55A6FF]">
                  <item.icon className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B3C5]">{item.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Custom & Enterprise Banner */}
        <Card className="border-[#3978F6]/30 bg-[#3978F6]/[0.04] dark:bg-[#3978F6]/[0.08]">
          <CardContent className="flex flex-col justify-between gap-4 py-6 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#3978F6]/15 text-[#3978F6] dark:text-[#55A6FF]">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Need Custom Specs or Multi-Server Fleet Pricing?
                  </h2>
                  <Badge tone="blue">Enterprise</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-[#A8B3C5]">
                  Talk to our infrastructure team for custom CPU/RAM allocations, private networking, dedicated SLAs, or custom-assigned USD invoicing.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Link href="/vps">
                <Button variant="outline" size="sm">
                  <ShieldCheck className="h-3.5 w-3.5" /> Regions &amp; OS List
                </Button>
              </Link>
              <Link href="/contact-sales">
                <Button size="sm">
                  Contact Sales <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </PublicShell>
  );
}
