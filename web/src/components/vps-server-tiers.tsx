'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Monitor, Terminal } from 'lucide-react';
import { Badge, Button, Card, CardContent, Skeleton } from '@cloudbase/ui';
import { formatUsd } from '@cloudbase/shared';
import { useAuth } from './providers';
import { apiRequest } from '../lib/api-client';
import {
  formatBandwidth,
  formatRam,
  formatStorage,
  type VpsCatalogDto,
  type VpsOsFamily,
  type VpsPlanDto,
} from '../lib/vps-types';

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

export function VpsServerTiers() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<VpsPlanDto[]>(FALLBACK_VPS_PLANS);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [osFamily, setOsFamily] = useState<VpsOsFamily>('LINUX');

  useEffect(() => {
    let active = true;
    apiRequest<VpsCatalogDto>('/vps/catalog', { organizationId: null })
      .then((data) => {
        if (!active) return;
        if (data && Array.isArray(data.plans) && data.plans.length > 0) {
          setPlans(data.plans);
          setConfigured(Boolean(data.configured));
        }
      })
      .catch(() => {
        // Keep baseline plans on transient API errors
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
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div className="max-w-2xl space-y-2">
          <Badge tone="blue">Monthly USD Pricing</Badge>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Predictable Cloud Server Tiers
          </h2>
          <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
            {osFamily === 'LINUX'
              ? 'All Linux VPS plans include NVMe SSD storage, unmetered network bandwidth, dedicated IPv4, and full root SSH access.'
              : 'All Windows Server plans include licensed Windows Server images, Remote Desktop (RDP) access, NVMe SSD storage, and dedicated IPv4.'}
          </p>
        </div>

        <div className="flex flex-col items-start gap-2.5 md:items-end">
          {/* Linux / Windows Toggle */}
          <div
            role="tablist"
            aria-label="Operating system family"
            className="inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-[#24344B] dark:bg-[#101D30]"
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
          <Link href="/vps" className="text-xs font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
            Explore all VPS OS options, regions &amp; FAQs &rarr;
          </Link>
        </div>
      </div>

      {loading && plans.length === 0 ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-96 w-full" />
          ))}
        </div>
      ) : visiblePlans.length === 0 ? (
        <Card>
          <CardContent className="space-y-3 py-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              No plans are currently listed for {osFamily === 'WINDOWS' ? 'Windows Server' : 'Linux'}.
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
                        <h3 className="text-base font-semibold text-slate-900 dark:text-white">{plan.name}</h3>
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
                        <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">{plan.vcpu} vCPU</div>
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
    </div>
  );
}
