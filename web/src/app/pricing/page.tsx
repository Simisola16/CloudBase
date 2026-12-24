'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Cloud, Info } from 'lucide-react';
import { Badge, Button, Card, CardContent, Skeleton } from '@cloudbase/ui';
import { annualPriceCents, formatGb, formatUsd } from '@cloudbase/shared';
import { PublicShell } from '../../components/public-shell';
import { PricingCalculator } from '../../components/pricing-calculator';
import { apiRequest } from '../../lib/api-client';

interface PublicPlan {
  code: string;
  name: string;
  description: string | null;
  monthlyPriceCents: number | null;
  dailyPriceCents?: number | null;
  weeklyPriceCents?: number | null;
  annualPriceCents: number | null;
  annualDiscountPercent: number;
  isCustomPricing: boolean;
  entitlements: {
    maxDatabaseInstances: number | null;
    includedStorageGb: number | null;
    includedTransferGb: number | null;
    features: string[];
  };
}

/** Fallback catalogue shown ONLY when the API server is unreachable in preview; live plans always load from /v1/plans. */
const FALLBACK_PLANS: PublicPlan[] = [
  {
    code: 'starter',
    name: 'Starter',
    description: 'For solo developers, side projects, and lightweight production apps on Database Orbit Cloud (USA).',
    monthlyPriceCents: 1500,
    annualPriceCents: annualPriceCents(1500, 17),
    annualDiscountPercent: 17,
    isCustomPricing: false,
    entitlements: {
      maxDatabaseInstances: 1,
      includedStorageGb: 15,
      includedTransferGb: 500,
      features: [
        '1 managed database (PostgreSQL 16, MySQL 8.0 or MongoDB 7)',
        '1 vCPU · 1 GB dedicated RAM allocation',
        '15 GB SSD storage · 500 GB transfer (500 Mbps USA node)',
        'Automated bi-weekly snapshots & on-demand backups',
        'Live CPU/RAM telemetry & instant USD PDF invoices',
      ],
    },
  },
  {
    code: 'growth',
    name: 'Growth',
    description: 'For startups and growing apps running multiple production databases with team access.',
    monthlyPriceCents: 3900,
    annualPriceCents: annualPriceCents(3900, 17),
    annualDiscountPercent: 17,
    isCustomPricing: false,
    entitlements: {
      maxDatabaseInstances: 3,
      includedStorageGb: 50,
      includedTransferGb: 1536,
      features: [
        'Up to 3 managed databases (PostgreSQL, MySQL or MongoDB)',
        '2 vCPU · 2 GB dedicated RAM per database',
        '50 GB SSD storage · 1.5 TB transfer (500 Mbps USA node)',
        'Automated backups & 1-click point-in-time restore',
        'Advanced monitoring, team collaboration & priority email support',
      ],
    },
  },
  {
    code: 'professional',
    name: 'Professional',
    description: 'For scaling SaaS products needing higher compute, generous SSD storage, and priority engineering support.',
    monthlyPriceCents: 8900,
    annualPriceCents: annualPriceCents(8900, 17),
    annualDiscountPercent: 17,
    isCustomPricing: false,
    entitlements: {
      maxDatabaseInstances: 6,
      includedStorageGb: 120,
      includedTransferGb: 3072,
      features: [
        'Up to 6 managed databases (PostgreSQL, MySQL or MongoDB)',
        '4 vCPU · 4 GB dedicated RAM per database',
        '120 GB SSD storage · 3 TB transfer (500 Mbps USA node)',
        'Advanced backup retention & rapid restore workflows',
        'Scoped DB users, RBAC team governance & priority technical support',
      ],
    },
  },
  {
    code: 'business',
    name: 'Business',
    description: 'For high-throughput production teams requiring heavy memory allocation and dedicated support.',
    monthlyPriceCents: 17900,
    annualPriceCents: annualPriceCents(17900, 17),
    annualDiscountPercent: 17,
    isCustomPricing: false,
    entitlements: {
      maxDatabaseInstances: 12,
      includedStorageGb: 250,
      includedTransferGb: 5120,
      features: [
        'Up to 12 managed databases (PostgreSQL, MySQL or MongoDB)',
        '6 vCPU · 8 GB dedicated RAM per database',
        '250 GB SSD storage · 5 TB transfer (500 Mbps USA node)',
        'Enhanced backup policies & priority disaster recovery',
        'Dedicated support channel, audit logs & custom deployment options',
      ],
    },
  },
  {
    code: 'enterprise',
    name: 'Enterprise',
    description: 'Dedicated USA server nodes (16+ CPU cores, 32+ GB RAM, 400+ GB SSD, unmetered bandwidth) and custom agreements.',
    monthlyPriceCents: null,
    annualPriceCents: null,
    annualDiscountPercent: 0,
    isCustomPricing: true,
    entitlements: {
      maxDatabaseInstances: null,
      includedStorageGb: null,
      includedTransferGb: null,
      features: [
        'Dedicated USA compute node (16+ vCPU, 32+ GB RAM, 400+ GB SSD)',
        'Dedicated IPv4 & 500 Mbps unmetered network throughput',
        'Custom resource allocation & isolated deployment architecture',
        'Custom backup schedule, SLA & enterprise security reviews',
        'Direct account management & custom USD billing terms',
      ],
    },
  },
];

export default function PricingPage() {
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [fromFallback, setFromFallback] = useState(false);
  const [interval, setInterval] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');

  useEffect(() => {
    apiRequest<PublicPlan[]>('/plans')
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setPlans(data);
          setFromFallback(false);
        } else {
          setPlans(FALLBACK_PLANS);
          setFromFallback(true);
        }
      })
      .catch(() => {
        setPlans(FALLBACK_PLANS);
        setFromFallback(true);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <PublicShell>
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl space-y-3">
            <Badge tone="blue">Pricing (USD)</Badge>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
              Transparent Retail Infrastructure Plans
            </h1>
            <p className="text-sm text-slate-600 dark:text-[#A8B3C5]">
              All prices are billed in USD. Retail subscriptions include platform entitlements with
              provider-specific resource mappings configured per deployment.
            </p>
          </div>

          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-1 dark:border-[#24344B] dark:bg-[#101D30]">
            <button
              type="button"
              onClick={() => setInterval('MONTHLY')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                interval === 'MONTHLY'
                  ? 'bg-[#3978F6] text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setInterval('ANNUAL')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                interval === 'ANNUAL'
                  ? 'bg-[#3978F6] text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white'
              }`}
            >
              Annual (Discounted)
            </button>
          </div>
        </div>

        {fromFallback && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Live API server unreachable — displaying baseline catalogue definitions. When the Database Orbit API is online,
              prices reflect live values managed from the Administrator Pricing dashboard.
            </span>
          </div>
        )}

        {loading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-96 w-full" />
            ))}
          </div>
        ) : (
          <div
            className={`grid gap-5 md:grid-cols-2 ${
              plans.length <= 3 ? 'lg:grid-cols-3' : plans.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-5'
            }`}
          >
            {plans.map((plan) => {
              const highlight = plan.code === 'growth';
              const isDaily = plan.dailyPriceCents != null;
              const isWeekly = !isDaily && plan.weeklyPriceCents != null;
              const displayCents =
                plan.isCustomPricing
                  ? null
                  : isDaily
                    ? plan.dailyPriceCents!
                    : isWeekly
                      ? plan.weeklyPriceCents!
                      : plan.monthlyPriceCents === null
                        ? null
                        : interval === 'ANNUAL' && plan.annualPriceCents !== null
                          ? Math.round(plan.annualPriceCents / 12)
                          : plan.monthlyPriceCents;
              const unitLabel = isDaily ? '/day' : isWeekly ? '/week' : '/month';

              return (
                <Card
                  key={plan.code}
                  className={`flex flex-col justify-between ${highlight ? 'border-[#3978F6] ring-1 ring-[#3978F6]/30' : ''}`}
                >
                  <CardContent className="flex h-full flex-col justify-between space-y-6">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="text-base font-semibold text-slate-900 dark:text-white">{plan.name}</h2>
                        {highlight && <Badge tone="blue">Popular</Badge>}
                      </div>
                      <p className="min-h-[48px] text-xs text-slate-600 dark:text-[#A8B3C5]">{plan.description}</p>

                      <div>
                        {displayCents !== null ? (
                          <div className="flex items-baseline gap-1">
                            <span className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                              {formatUsd(displayCents, { showCents: isDaily || isWeekly })}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-[#A8B3C5]">{unitLabel}</span>
                          </div>
                        ) : (
                          <div className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                            Custom
                          </div>
                        )}
                        {!isDaily && !isWeekly && interval === 'ANNUAL' && plan.annualPriceCents !== null && plan.annualDiscountPercent > 0 && (
                          <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                            Billed {formatUsd(plan.annualPriceCents, { showCents: false })}/year ({plan.annualDiscountPercent}% off)
                          </p>
                        )}
                      </div>

                      <ul className="space-y-2 border-t border-slate-200 pt-4 text-xs text-slate-700 dark:border-[#24344B] dark:text-slate-300">
                        {plan.entitlements.features.map((f) => (
                          <li key={f} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3978F6]" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Link href={plan.isCustomPricing ? '/contact-sales' : `/auth/sign-up?plan=${plan.code}`} className="block">
                      <Button variant={highlight ? 'primary' : 'outline'} className="w-full">
                        {plan.isCustomPricing ? 'Contact Sales' : `Choose ${plan.name}`}
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* VPS Hosting Banner */}
        <Card className="border-[#3978F6]/30 bg-[#3978F6]/[0.04] dark:bg-[#3978F6]/[0.08]">
          <CardContent className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#3978F6]/15 text-[#3978F6] dark:text-[#55A6FF]">
                <Cloud className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Need a full Linux or Windows VPS?
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-[#A8B3C5]">
                  Deploy dedicated NVMe SSD cloud servers with full root or RDP Administrator access in minutes.
                </p>
              </div>
            </div>
            <Link href="/vps" className="shrink-0">
              <Button variant="outline" size="sm">
                Explore Database Orbit VPS Hosting <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        {/* Interactive USD Workload Estimator */}
        {!loading && plans.length > 0 && (
          <PricingCalculator plans={plans} interval={interval} />
        )}

        {/* Comparison Table */}
        {!loading && plans.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#101D30]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-[#24344B] dark:bg-[#0C1728] dark:text-[#A8B3C5]">
                <tr>
                  <th className="px-4 py-3 font-medium">Entitlement</th>
                  {plans.map((p) => (
                    <th key={p.code} className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#24344B]">
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-700 dark:text-[#A8B3C5]">Database instances</td>
                  {plans.map((p) => (
                    <td key={p.code} className="px-4 py-3 text-slate-900 dark:text-white">
                      {p.entitlements.maxDatabaseInstances ?? 'Custom'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-700 dark:text-[#A8B3C5]">Included storage</td>
                  {plans.map((p) => (
                    <td key={p.code} className="px-4 py-3 text-slate-900 dark:text-white">
                      {p.entitlements.includedStorageGb !== null ? formatGb(p.entitlements.includedStorageGb) : 'Custom'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-slate-700 dark:text-[#A8B3C5]">Included transfer</td>
                  {plans.map((p) => (
                    <td key={p.code} className="px-4 py-3 text-slate-900 dark:text-white">
                      {p.entitlements.includedTransferGb !== null ? formatGb(p.entitlements.includedTransferGb) : 'Custom'}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </PublicShell>
  );
}
