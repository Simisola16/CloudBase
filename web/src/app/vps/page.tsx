'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Cloud,
  Cpu,
  CreditCard,
  FileText,
  Globe,
  HardDrive,
  Info,
  KeyRound,
  Monitor,
  Network,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Terminal,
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
  type VpsOsDto,
  type VpsOsFamily,
  type VpsPlanDto,
  type VpsRegionDto,
} from '../../lib/vps-types';

const FALLBACK_PLANS: VpsPlanDto[] = [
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
    ],
  },
];

const FALLBACK_OPERATING_SYSTEMS: VpsOsDto[] = [
  { code: 'ubuntu-24.04', name: 'Ubuntu 24.04 LTS', family: 'LINUX', description: 'Long-term support Linux distribution ideal for cloud workloads.' },
  { code: 'ubuntu-22.04', name: 'Ubuntu 22.04 LTS', family: 'LINUX', description: 'Battle-tested LTS release with broad package compatibility.' },
  { code: 'debian-12', name: 'Debian 12 (Bookworm)', family: 'LINUX', description: 'Minimal, rock-solid Linux server base.' },
  { code: 'rocky-9', name: 'Rocky Linux 9', family: 'LINUX', description: 'Enterprise-compatible RPM Linux distribution.' },
  { code: 'almalinux-9', name: 'AlmaLinux 9', family: 'LINUX', description: 'Production-grade RHEL-compatible server OS.' },
  { code: 'windows-2022', name: 'Windows Server 2022 Standard', family: 'WINDOWS', description: 'Licensed Windows Server with Remote Desktop (RDP) ready.' },
  { code: 'windows-2025', name: 'Windows Server 2025 Standard', family: 'WINDOWS', description: 'Latest Windows Server release with license included.' },
];

const FALLBACK_REGIONS: VpsRegionDto[] = [
  { code: 'ewr', name: 'New Jersey', country: 'US', continent: 'North America' },
  { code: 'ord', name: 'Chicago', country: 'US', continent: 'North America' },
  { code: 'dfw', name: 'Dallas', country: 'US', continent: 'North America' },
  { code: 'lax', name: 'Los Angeles', country: 'US', continent: 'North America' },
  { code: 'yto', name: 'Toronto', country: 'CA', continent: 'North America' },
  { code: 'lhr', name: 'London', country: 'GB', continent: 'Europe' },
  { code: 'fra', name: 'Frankfurt', country: 'DE', continent: 'Europe' },
  { code: 'ams', name: 'Amsterdam', country: 'NL', continent: 'Europe' },
  { code: 'cdg', name: 'Paris', country: 'FR', continent: 'Europe' },
  { code: 'sgp', name: 'Singapore', country: 'SG', continent: 'Asia-Pacific' },
  { code: 'nrt', name: 'Tokyo', country: 'JP', continent: 'Asia-Pacific' },
  { code: 'syd', name: 'Sydney', country: 'AU', continent: 'Asia-Pacific' },
];

const INCLUDED_FEATURES = [
  {
    icon: HardDrive,
    title: 'NVMe / SSD Storage',
    desc: 'Fast solid-state volumes designed for responsive OS boots, containers, and database I/O.',
  },
  {
    icon: Network,
    title: 'Dedicated IPv4 Address',
    desc: 'Every cloud server ships with its own public IPv4 address for direct SSH, RDP, and DNS routing.',
  },
  {
    icon: KeyRound,
    title: 'Full Root & Administrator Access',
    desc: 'Unrestricted SSH root access on Linux and RDP Administrator login on Windows Server.',
  },
  {
    icon: CreditCard,
    title: 'Automatic Monthly Card Billing',
    desc: 'Predictable monthly USD pricing charged automatically to your saved card with full renewal control.',
  },
  {
    icon: FileText,
    title: 'Instant USD PDF Invoices',
    desc: 'Download itemized USD receipts and invoices directly from your Database Orbit billing console.',
  },
  {
    icon: ShieldCheck,
    title: '99.9% Uptime Target',
    desc: 'Engineered on resilient Database Orbit Cloud compute nodes built for always-on production workloads.',
  },
  {
    icon: RefreshCw,
    title: 'Self-Service Reboot & Reinstall',
    desc: 'Start, stop, reboot, or cleanly reinstall your operating system straight from the dashboard.',
  },
  {
    icon: Clock,
    title: 'Deployed in Minutes',
    desc: 'Automated provisioning delivers Linux servers in 1–3 minutes and Windows servers in 5–10 minutes.',
  },
];

const VPS_FAQS = [
  {
    q: 'How fast is my Cloud VPS deployed after payment?',
    a: 'Provisioning starts automatically the moment payment succeeds. Linux instances typically finish in 1–3 minutes, while Windows Server deployments take 5–10 minutes to complete OS setup and licensing.',
  },
  {
    q: 'How do I connect to my Linux or Windows server?',
    a: 'Linux servers connect over SSH on port 22 as root (e.g. ssh root@<your-ip>). Windows servers connect via Remote Desktop (RDP) on port 3389 as Administrator. Initial credentials are encrypted at rest and revealed on demand inside your Database Orbit console.',
  },
  {
    q: 'Are Windows Server licenses included in the monthly price?',
    a: 'Yes. Toggle to Windows Server above to see all-inclusive monthly USD pricing with Windows Server licensing built in — no separate license keys or surprise surcharges.',
  },
  {
    q: 'How does monthly billing, auto-renewal, and cancellation work?',
    a: 'VPS servers are billed monthly in USD to your saved payment card with auto-renew enabled by default. Every renewal generates an instant downloadable PDF invoice. You can disable auto-renew, schedule cancellation at period end, or terminate immediately from your dashboard.',
  },
  {
    q: 'Can I reboot, power off, or reinstall my operating system myself?',
    a: 'Yes. Every Database Orbit Cloud VPS includes self-service power actions (start, stop, reboot) and clean OS reinstalls directly from your server control panel.',
  },
  {
    q: 'Can my company team manage Cloud VPS servers together?',
    a: 'Yes. Invite engineers, administrators, or billing managers from Dashboard → Team. Invited teammates set their own company login password via email and collaborate inside your shared Database Orbit workspace with full audit trails and USD PDF invoices.',
  },
];

export default function PublicVpsPage() {
  const { user } = useAuth();
  const [catalog, setCatalog] = useState<VpsCatalogDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [fromFallback, setFromFallback] = useState(false);
  const [osFamily, setOsFamily] = useState<VpsOsFamily>('LINUX');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    apiRequest<VpsCatalogDto>('/vps/catalog')
      .then((data) => {
        if (data && Array.isArray(data.plans)) {
          setCatalog({
            configured: Boolean(data.configured),
            plans: data.plans.length > 0 ? data.plans : FALLBACK_PLANS,
            operatingSystems:
              Array.isArray(data.operatingSystems) && data.operatingSystems.length > 0
                ? data.operatingSystems
                : FALLBACK_OPERATING_SYSTEMS,
            regions:
              Array.isArray(data.regions) && data.regions.length > 0
                ? data.regions
                : FALLBACK_REGIONS,
          });
          setFromFallback(false);
        } else {
          setCatalog({
            configured: true,
            plans: FALLBACK_PLANS,
            operatingSystems: FALLBACK_OPERATING_SYSTEMS,
            regions: FALLBACK_REGIONS,
          });
          setFromFallback(true);
        }
      })
      .catch(() => {
        setCatalog({
          configured: true,
          plans: FALLBACK_PLANS,
          operatingSystems: FALLBACK_OPERATING_SYSTEMS,
          regions: FALLBACK_REGIONS,
        });
        setFromFallback(true);
      })
      .finally(() => setLoading(false));
  }, []);

  const configured = catalog?.configured ?? true;
  const allPlans = catalog?.plans ?? FALLBACK_PLANS;
  const operatingSystems = catalog?.operatingSystems ?? FALLBACK_OPERATING_SYSTEMS;
  const regions = catalog?.regions ?? FALLBACK_REGIONS;

  const visiblePlans = useMemo(() => {
    if (osFamily === 'WINDOWS') {
      return allPlans.filter((p) => p.windowsMonthlyPriceCents !== null);
    }
    return allPlans;
  }, [allPlans, osFamily]);

  const linuxOsList = useMemo(
    () => operatingSystems.filter((o) => o.family === 'LINUX'),
    [operatingSystems],
  );
  const windowsOsList = useMemo(
    () => operatingSystems.filter((o) => o.family === 'WINDOWS'),
    [operatingSystems],
  );

  const regionsByContinent = useMemo(() => {
    const groups = new Map<string, VpsRegionDto[]>();
    for (const r of regions) {
      const continent = r.continent || 'Global';
      const existing = groups.get(continent);
      if (existing) existing.push(r);
      else groups.set(continent, [r]);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [regions]);

  const getPlanCtaHref = (planCode: string): string => {
    if (!configured) return '/contact-sales';
    if (user) {
      const defaultOs = osFamily === 'WINDOWS' ? 'windows-2022' : 'ubuntu-24.04';
      return `/dashboard/vps/new?plan=${encodeURIComponent(planCode)}&os=${encodeURIComponent(defaultOs)}`;
    }
    return `/auth/sign-up?plan=${encodeURIComponent(planCode)}`;
  };

  const heroPrimaryHref = !configured
    ? '/contact-sales'
    : user
      ? '/dashboard/vps/new'
      : '/auth/sign-up';

  const popularCode = useMemo(() => {
    if (visiblePlans.length === 0) return null;
    const match =
      visiblePlans.find((p) => p.vcpu === 2 && p.ramMb === 4096) ??
      visiblePlans.find((p) => p.vcpu === 4 && p.ramMb === 8192) ??
      visiblePlans[Math.floor(visiblePlans.length / 2)];
    return match?.code ?? null;
  }, [visiblePlans]);

  return (
    <PublicShell>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 dark:border-[#24344B] cb-grid-pattern">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 left-1/2 h-[420px] w-[780px] -translate-x-1/2 rounded-full bg-[#3978F6]/10 blur-3xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto max-w-3xl text-center space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50/80 px-3 py-1 text-xs font-medium text-[#3978F6] dark:border-[#3978F6]/30 dark:bg-[#3978F6]/10 dark:text-[#55A6FF]">
              <Cloud className="h-3.5 w-3.5" />
              Database Orbit Cloud · Global VPS Hosting
            </div>

            <h1 className="text-4xl font-semibold tracking-[-0.03em] text-slate-900 sm:text-5xl dark:text-white leading-[1.08]">
              Cloud VPS Hosting — Linux &amp; Windows servers deployed in minutes
            </h1>

            <p className="mx-auto max-w-2xl text-base leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
              Launch high-performance NVMe SSD virtual servers on Database Orbit Cloud with dedicated IPv4,
              full SSH root or Windows RDP Administrator access, transparent monthly USD billing, and instant PDF invoices.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <a href="#plans">
                <Button size="lg">
                  Explore VPS Plans <ArrowRight className="h-4 w-4" />
                </Button>
              </a>
              <Link href={heroPrimaryHref}>
                <Button variant="outline" size="lg">
                  {!configured
                    ? 'Contact Sales for Early Access'
                    : user
                      ? 'Deploy a Server Now'
                      : 'Create Free Account'}
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-xs text-slate-500 dark:text-[#A8B3C5]">
              <span className="inline-flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5 text-[#3978F6]" /> Linux SSH in 1–3 min
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Monitor className="h-3.5 w-3.5 text-[#3978F6]" /> Windows Server RDP (license included)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#3978F6]" /> 99.9% uptime target
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-20">
        {/* Launching Soon Banner when backend infrastructure is not yet configured */}
        {!loading && !configured && (
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-amber-300 bg-amber-50 p-5 sm:flex-row sm:items-center dark:border-amber-500/30 dark:bg-amber-500/10">
            <div className="flex items-start gap-3">
              <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                  Database Orbit Cloud VPS — Launching Soon
                </div>
                <p className="text-xs text-amber-900/90 dark:text-amber-200/80">
                  Self-service VPS provisioning is being finalized. Preview our transparent monthly USD tiers below
                  and reach out to our team for early access or priority onboarding.
                </p>
              </div>
            </div>
            <Link href="/contact-sales" className="shrink-0">
              <Button size="sm">Contact Sales &rarr;</Button>
            </Link>
          </div>
        )}

        {/* Fallback notice if API unreachable */}
        {!loading && fromFallback && (
          <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900 dark:border-[#3978F6]/30 dark:bg-[#3978F6]/10 dark:text-[#A8C8FF]">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Displaying baseline Database Orbit Cloud VPS plans and regions. Live availability and pricing sync automatically when connected to the API.
            </span>
          </div>
        )}

        {/* Plans & OS Toggle Section */}
        <section id="plans" className="scroll-mt-24 space-y-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl space-y-2">
              <Badge tone="blue">Monthly USD Pricing</Badge>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                Predictable Cloud Server Tiers
              </h2>
              <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
                {osFamily === 'LINUX'
                  ? 'All Linux VPS plans include NVMe SSD storage, generous monthly transfer, dedicated IPv4, and full root SSH access.'
                  : 'All Windows Server plans include licensed Windows Server images, Remote Desktop (RDP) access, NVMe SSD storage, and dedicated IPv4.'}
              </p>
            </div>

            {/* Linux / Windows Toggle */}
            <div
              role="tablist"
              aria-label="Operating system family"
              className="inline-flex self-start rounded-lg border border-slate-200 bg-white p-1 dark:border-[#24344B] dark:bg-[#101D30]"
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

          {loading ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-96 w-full" />
              ))}
            </div>
          ) : visiblePlans.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center space-y-3">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  No plans are currently listed for {osFamily === 'WINDOWS' ? 'Windows Server' : 'Linux'}.
                </p>
                <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
                  Switch operating system tabs or contact our team for a custom cloud server configuration.
                </p>
                <div className="flex justify-center gap-2 pt-1">
                  <Button variant="outline" size="sm" onClick={() => setOsFamily('LINUX')}>
                    View Linux Plans
                  </Button>
                  <Link href="/contact-sales">
                    <Button size="sm">Contact Sales</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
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
                            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                              {plan.name}
                            </h3>
                            <div className="mt-0.5 text-[11px] font-medium text-[#3978F6] dark:text-[#55A6FF]">
                              {plan.vcpu} vCPU · {formatRam(plan.ramMb)} RAM · {formatStorage(plan.diskGb)} SSD
                            </div>
                          </div>
                          {isPopular && <Badge tone="blue">Popular</Badge>}
                        </div>

                        {plan.description && (
                          <p className="min-h-[36px] text-xs text-slate-600 dark:text-[#A8B3C5]">
                            {plan.description}
                          </p>
                        )}

                        <div>
                          <div className="flex items-baseline gap-1">
                            <span className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                              {formatUsd(priceCents, { showCents: false })}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-[#A8B3C5]">/month</span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                            {osFamily === 'WINDOWS'
                              ? 'Windows Server license included · Billed monthly in USD'
                              : plan.windowsMonthlyPriceCents !== null
                                ? `Windows Server also available (${formatUsd(plan.windowsMonthlyPriceCents, { showCents: false })}/mo)`
                                : 'Linux only · Billed monthly in USD'}
                          </p>
                        </div>

                        {/* Hardware Specs Grid */}
                        <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-xs dark:border-[#24344B] dark:bg-[#08111F]">
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                              Compute
                            </div>
                            <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                              {plan.vcpu} vCPU
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                              Memory
                            </div>
                            <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                              {formatRam(plan.ramMb)} RAM
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                              Storage
                            </div>
                            <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                              {formatStorage(plan.diskGb)} NVMe/SSD
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                              Bandwidth
                            </div>
                            <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                              {formatBandwidth(plan.bandwidthGb)}
                            </div>
                          </div>
                        </div>

                        {/* Plan Highlights */}
                        {plan.highlights.length > 0 && (
                          <ul className="space-y-2 border-t border-slate-200 pt-4 text-xs text-slate-700 dark:border-[#24344B] dark:text-slate-300">
                            {plan.highlights.map((item) => (
                              <li key={item} className="flex items-start gap-2">
                                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3978F6]" />
                                <span>{item}</span>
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
        </section>

        {/* What's Included Feature Grid */}
        <section className="space-y-8">
          <div className="max-w-2xl space-y-2">
            <Badge tone="neutral">Included on Every Server</Badge>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Everything you need to run production servers
            </h2>
            <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
              Every Database Orbit Cloud VPS is provisioned cleanly with full administrative control, automated billing, and self-service lifecycle operations.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {INCLUDED_FEATURES.map((feat) => (
              <Card key={feat.title}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#3978F6] dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#55A6FF]">
                    <feat.icon className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{feat.title}</h3>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
                    {feat.desc}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Supported Operating Systems */}
        <section className="space-y-8">
          <div className="max-w-2xl space-y-2">
            <Badge tone="blue">Operating Systems</Badge>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Choose Linux or Windows Server at launch
            </h2>
            <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
              Deploy clean, up-to-date images in minutes and reinstall anytime from your Database Orbit console.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardContent className="space-y-4 p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3978F6]/10 text-[#3978F6] dark:text-[#55A6FF]">
                      <Terminal className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Linux Distributions
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                        SSH root access · Port 22 · Ready in 1–3 minutes
                      </p>
                    </div>
                  </div>
                  <Badge tone="green">{linuxOsList.length} images</Badge>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {linuxOsList.map((os) => (
                    <div
                      key={os.code}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-[#24344B] dark:bg-[#08111F]"
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {os.name}
                      </div>
                      {os.description && (
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                          {os.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="space-y-4 p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3978F6]/10 text-[#3978F6] dark:text-[#55A6FF]">
                      <Monitor className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        Windows Server
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                        RDP Administrator access · Port 3389 · License included
                      </p>
                    </div>
                  </div>
                  <Badge tone="blue">{windowsOsList.length} images</Badge>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-1">
                  {windowsOsList.map((os) => (
                    <div
                      key={os.code}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-[#24344B] dark:bg-[#08111F]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          {os.name}
                        </span>
                        <Badge tone="blue" className="text-[10px]">
                          License Included
                        </Badge>
                      </div>
                      {os.description && (
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                          {os.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <p className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  Available on plans with 4 GB RAM and above for smooth Windows Server &amp; Remote Desktop performance.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Global Regions Grouped by Continent */}
        <section id="regions" className="scroll-mt-24 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <Badge tone="neutral">Global Footprint</Badge>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                Deploy close to your users worldwide
              </h2>
              <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
                Choose your preferred Database Orbit Cloud region at checkout for low-latency access across North America, Europe, and Asia-Pacific.
              </p>
            </div>
            <Badge tone="blue">
              <Globe className="h-3 w-3" /> {regions.length} Cloud Regions
            </Badge>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {regionsByContinent.map(([continent, list]) => (
              <Card key={continent}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 dark:border-[#24344B]">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {continent}
                    </h3>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                      {list.length} location{list.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {list.map((region) => (
                      <div
                        key={region.code}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-[#24344B] dark:bg-[#08111F]"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {region.name}
                        </span>
                        <span className="font-mono text-[10px] uppercase text-slate-500 dark:text-[#A8B3C5]">
                          {region.country}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* FAQ Accordion */}
        <section className="space-y-8">
          <div className="max-w-2xl space-y-2">
            <Badge tone="neutral">Frequently Asked Questions</Badge>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
              Cloud VPS Hosting FAQ
            </h2>
          </div>

          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-[#24344B] dark:border-[#24344B] dark:bg-[#101D30]">
            {VPS_FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq((prev) => (prev === idx ? null : idx))}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 dark:text-white dark:hover:bg-[#15243B]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#3978F6]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs leading-relaxed text-slate-600 dark:text-[#A8B3C5]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Final CTA */}
        <section>
          <Card className="overflow-hidden border-[#3978F6]/40 bg-gradient-to-br from-[#3978F6]/[0.08] via-white to-white dark:from-[#3978F6]/15 dark:via-[#101D30] dark:to-[#0B1526]">
            <CardContent className="flex flex-col items-start justify-between gap-6 p-8 sm:p-10 md:flex-row md:items-center">
              <div className="max-w-xl space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3978F6] dark:text-[#55A6FF]">
                  <Cpu className="h-3.5 w-3.5" /> Database Orbit Cloud
                </div>
                <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  Ready to launch your Linux or Windows VPS?
                </h2>
                <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
                  Deploy dedicated cloud compute in minutes with transparent USD monthly billing, full administrative access, and unified workspace management.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link href={heroPrimaryHref}>
                  <Button size="lg">
                    {!configured
                      ? 'Contact Sales'
                      : user
                        ? 'Deploy VPS Now'
                        : 'Get Started Free'}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/pricing">
                  <Button variant="outline" size="lg">
                    Compare All VPS Plans
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
    </PublicShell>
  );
}
