'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Calculator } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@cloudbase/ui';
import { annualPriceCents, formatGb, formatUsd } from '@cloudbase/shared';

interface CalcPlan {
  code: string;
  name: string;
  monthlyPriceCents: number | null;
  annualDiscountPercent: number;
  isCustomPricing: boolean;
  entitlements: {
    maxDatabaseInstances: number | null;
    includedStorageGb: number | null;
    includedTransferGb: number | null;
  };
  overageRates?: {
    storagePerGbCents: number;
    transferPerGbCents: number;
    extraInstanceCents: number;
  };
}

const DEFAULT_RATES: Record<string, { storagePerGbCents: number; transferPerGbCents: number }> = {
  starter: { storagePerGbCents: 25, transferPerGbCents: 5 },
  growth: { storagePerGbCents: 20, transferPerGbCents: 4 },
  professional: { storagePerGbCents: 18, transferPerGbCents: 3 },
  business: { storagePerGbCents: 15, transferPerGbCents: 2 },
};

export function PricingCalculator({
  plans,
  interval,
}: {
  plans: CalcPlan[];
  interval: 'MONTHLY' | 'ANNUAL';
}) {
  const [instances, setInstances] = useState(2);
  const [storageGb, setStorageGb] = useState(50);
  const [transferGb, setTransferGb] = useState(500);

  const maxStandardInstances = useMemo(() => {
    const standard = plans.filter((p) => !p.isCustomPricing && p.monthlyPriceCents !== null);
    return standard.reduce((max, p) => Math.max(max, p.entitlements.maxDatabaseInstances ?? 0), 12);
  }, [plans]);

  const estimate = useMemo(() => {
    const standard = plans.filter((p) => !p.isCustomPricing && p.monthlyPriceCents !== null);
    if (instances > maxStandardInstances) {
      return { custom: true as const, plan: plans.find((p) => p.isCustomPricing) ?? null };
    }

    let best: {
      plan: CalcPlan;
      baseMonthlyCents: number;
      overageCents: number;
      totalMonthlyCents: number;
      storageOverageGb: number;
      transferOverageGb: number;
    } | null = null;

    for (const p of standard) {
      const maxInst = p.entitlements.maxDatabaseInstances ?? 9999;
      if (instances > maxInst) continue;
      const baseMonthlyCents =
        interval === 'ANNUAL'
          ? Math.round(annualPriceCents(p.monthlyPriceCents!, p.annualDiscountPercent) / 12)
          : p.monthlyPriceCents!;
      const rates = p.overageRates ?? DEFAULT_RATES[p.code] ?? { storagePerGbCents: 25, transferPerGbCents: 8 };
      const storageOverageGb = Math.max(0, storageGb - (p.entitlements.includedStorageGb ?? 0));
      const transferOverageGb = Math.max(0, transferGb - (p.entitlements.includedTransferGb ?? 0));
      const overageCents = Math.round(
        storageOverageGb * rates.storagePerGbCents + transferOverageGb * rates.transferPerGbCents,
      );
      const totalMonthlyCents = baseMonthlyCents + overageCents;
      if (!best || totalMonthlyCents < best.totalMonthlyCents) {
        best = { plan: p, baseMonthlyCents, overageCents, totalMonthlyCents, storageOverageGb, transferOverageGb };
      }
    }
    return best ? { custom: false as const, ...best } : { custom: true as const, plan: null };
  }, [plans, instances, storageGb, transferGb, interval]);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-[#0C1728]">
        <CardTitle className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-[#3978F6]" /> Interactive USD Workload Estimator
        </CardTitle>
        <Badge tone="blue">{interval === 'ANNUAL' ? 'Annualized Monthly Estimate' : 'Monthly Estimate'}</Badge>
      </CardHeader>
      <CardContent className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label htmlFor="calc-instances" className="font-medium text-slate-700 dark:text-[#A8B3C5]">
                Managed Database Instances
              </label>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">{instances}</span>
            </div>
            <input
              id="calc-instances"
              type="range"
              min={1}
              max={30}
              value={instances}
              onChange={(e) => setInstances(Number(e.target.value))}
              className="w-full accent-[#3978F6]"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label htmlFor="calc-storage" className="font-medium text-slate-700 dark:text-[#A8B3C5]">
                Total Database &amp; Storage Footprint
              </label>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">{formatGb(storageGb)}</span>
            </div>
            <input
              id="calc-storage"
              type="range"
              min={10}
              max={1000}
              step={10}
              value={storageGb}
              onChange={(e) => setStorageGb(Number(e.target.value))}
              className="w-full accent-[#3978F6]"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label htmlFor="calc-transfer" className="font-medium text-slate-700 dark:text-[#A8B3C5]">
                Monthly Data Transfer
              </label>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">{formatGb(transferGb)}</span>
            </div>
            <input
              id="calc-transfer"
              type="range"
              min={50}
              max={8192}
              step={50}
              value={transferGb}
              onChange={(e) => setTransferGb(Number(e.target.value))}
              className="w-full accent-[#3978F6]"
            />
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50 p-5 lg:col-span-5 dark:border-[#24344B] dark:bg-[#08111F]">
          {estimate.custom ? (
            <div className="space-y-3">
              <Badge tone="blue">Recommended Tier</Badge>
              <div className="text-2xl font-semibold text-slate-900 dark:text-white">Enterprise (Custom USD)</div>
              <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
                Workloads above {maxStandardInstances} database instances receive dedicated USA server node capacity and custom agreements.
              </p>
              <Link href="/contact-sales" className="inline-block pt-2">
                <Button>Contact Enterprise Sales</Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Badge tone="blue">Recommended: {estimate.plan.name}</Badge>
                <span className="font-mono text-xs text-slate-500">USD / month</span>
              </div>
              <div className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                {formatUsd(estimate.totalMonthlyCents, { showCents: true })}
                <span className="text-xs font-normal text-slate-500"> /mo est.</span>
              </div>
              <div className="space-y-1.5 border-t border-slate-200 pt-3 text-xs dark:border-[#24344B]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Base {estimate.plan.name} plan</span>
                  <span className="font-mono text-slate-900 dark:text-white">{formatUsd(estimate.baseMonthlyCents, { showCents: true })}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">
                    Est. overages ({estimate.storageOverageGb} GB storage, {estimate.transferOverageGb} GB transfer)
                  </span>
                  <span className="font-mono text-slate-900 dark:text-white">{formatUsd(estimate.overageCents, { showCents: true })}</span>
                </div>
              </div>
              <Link href={`/auth/sign-up?plan=${estimate.plan.code}`} className="block pt-1">
                <Button className="w-full">Start with {estimate.plan.name}</Button>
              </Link>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
