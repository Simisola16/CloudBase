'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Play, RotateCcw, Terminal, XCircle } from 'lucide-react';
import { Badge, Button, CodeBlock, Select } from '@cloudbase/ui';

type ProviderKey = 'mongodb-atlas' | 'supabase' | 'aws-rds' | 'cloudflare-r2';

interface ProviderProfile {
  code: ProviderKey;
  name: string;
  engines: string[];
  regions: Array<{ code: string; label: string }>;
  tiers: Record<string, string>;
  capabilities: {
    manualBackups: boolean;
    pitr: boolean;
    dbUsers: boolean;
    networkRules: boolean;
  };
  endpoint: string;
}

const PROFILES: Record<ProviderKey, ProviderProfile> = {
  'mongodb-atlas': {
    code: 'mongodb-atlas',
    name: 'MongoDB Atlas',
    engines: ['MONGODB'],
    regions: [
      { code: 'us-east', label: 'US East (N. Virginia)' },
      { code: 'eu-west', label: 'EU West (Ireland)' },
      { code: 'ap-southeast', label: 'Asia Pacific (Singapore)' },
    ],
    tiers: { starter: 'M10', growth: 'M20', professional: 'M30', business: 'M40' },
    capabilities: { manualBackups: true, pitr: false, dbUsers: true, networkRules: true },
    endpoint: '/v1/databases',
  },
  supabase: {
    code: 'supabase',
    name: 'Supabase',
    engines: ['POSTGRESQL'],
    regions: [
      { code: 'us-east', label: 'US East (N. Virginia)' },
      { code: 'eu-central', label: 'EU Central (Frankfurt)' },
      { code: 'ap-southeast', label: 'Asia Pacific (Singapore)' },
    ],
    tiers: { starter: 'micro', growth: 'small', professional: 'medium', business: 'large' },
    capabilities: { manualBackups: false, pitr: false, dbUsers: false, networkRules: false },
    endpoint: '/v1/databases',
  },
  'aws-rds': {
    code: 'aws-rds',
    name: 'Amazon RDS',
    engines: ['POSTGRESQL', 'MYSQL'],
    regions: [
      { code: 'us-east', label: 'US East (us-east-1)' },
      { code: 'us-west', label: 'US West (us-west-2)' },
      { code: 'eu-west', label: 'EU West (eu-west-1)' },
    ],
    tiers: { starter: 'db.t4g.micro', growth: 'db.t4g.small', professional: 'db.m6g.large', business: 'db.m6g.xlarge' },
    capabilities: { manualBackups: true, pitr: true, dbUsers: false, networkRules: false },
    endpoint: '/v1/databases',
  },
  'cloudflare-r2': {
    code: 'cloudflare-r2',
    name: 'Cloudflare R2',
    engines: ['OBJECT_STORAGE'],
    regions: [
      { code: 'auto', label: 'Automatic Location' },
      { code: 'enam', label: 'Eastern North America' },
      { code: 'weur', label: 'Western Europe' },
    ],
    tiers: { starter: 'Standard', growth: 'Standard', professional: 'Standard', business: 'Standard' },
    capabilities: { manualBackups: false, pitr: false, dbUsers: false, networkRules: false },
    endpoint: '/v1/storage/buckets',
  },
};

const LIFECYCLE_STAGES = [
  { state: 'PENDING', label: 'Validate Auth, Quota & Subscription' },
  { state: 'QUEUED', label: 'Persist Idempotent Job -> BullMQ' },
  { state: 'PROVISIONING', label: 'Invoke Adapter & Poll Provider State' },
  { state: 'ACTIVE', label: 'Provider Confirmed Ready & Audited' },
];

export function InteractivePlayground() {
  const [provider, setProvider] = useState<ProviderKey>('mongodb-atlas');
  const [engine, setEngine] = useState('MONGODB');
  const [region, setRegion] = useState('us-east');
  const [plan, setPlan] = useState<'starter' | 'growth' | 'professional' | 'business'>('growth');
  const [name, setName] = useState('orders-production');
  const [highAvailability, setHighAvailability] = useState(true);
  const [simStep, setSimStep] = useState<number>(-1);

  const profile = PROFILES[provider];

  const handleProviderChange = (next: ProviderKey) => {
    setProvider(next);
    setEngine(PROFILES[next].engines[0]);
    setRegion(PROFILES[next].regions[0].code);
    setSimStep(-1);
  };

  useEffect(() => {
    if (simStep < 0 || simStep >= LIFECYCLE_STAGES.length - 1) return;
    const timer = setTimeout(() => setSimStep((s) => s + 1), 850);
    return () => clearTimeout(timer);
  }, [simStep]);

  const isBucket = provider === 'cloudflare-r2';
  const payloadObj = isBucket
    ? { name, region, access: 'PRIVATE' }
    : { provider, engine, name, region, plan, highAvailability };
  const payloadJson = JSON.stringify(payloadObj, null, 2);

  const snippets = [
    {
      language: 'bash',
      label: 'cURL',
      code: `curl -X POST https://api.databaseorbit.example${profile.endpoint} \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: $CLOUDBASE_API_KEY" \\
  -H "Idempotency-Key: deploy-${name}-01" \\
  -d '${JSON.stringify(payloadObj)}'`,
    },
    {
      language: 'typescript',
      label: 'TypeScript',
      code: `const response = await fetch("https://api.databaseorbit.example${profile.endpoint}", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": process.env.CLOUDBASE_API_KEY!,
    "Idempotency-Key": "deploy-${name}-01",
  },
  body: JSON.stringify(${payloadJson.replace(/\n/g, '\n  ')}),
});
const { data } = await response.json();`,
    },
    {
      language: 'python',
      label: 'Python',
      code: `import os, requests

res = requests.post(
    "https://api.databaseorbit.example${profile.endpoint}",
    headers={
        "X-API-Key": os.environ["CLOUDBASE_API_KEY"],
        "Idempotency-Key": "deploy-${name}-01",
    },
    json=${payloadJson.replace(/true/g, 'True').replace(/false/g, 'False')},
    timeout=15,
)`,
    },
  ];

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-[#24344B] dark:bg-[#101D30]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-[#24344B] dark:bg-[#0C1728]">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-[#3978F6]" />
          <span className="text-xs font-semibold text-slate-900 dark:text-white">
            Interactive Provisioning &amp; API Configurator
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(PROFILES) as ProviderKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => handleProviderChange(key)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                provider === key
                  ? 'bg-[#3978F6] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-[#3978F6] dark:border-[#24344B] dark:bg-[#101D30] dark:text-[#A8B3C5] dark:hover:text-white'
              }`}
            >
              {PROFILES[key].name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12">
        {/* Controls */}
        <div className="space-y-4 border-b border-slate-200 p-5 lg:col-span-5 lg:border-b-0 lg:border-r dark:border-[#24344B]">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pg-name" className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                Resource name
              </label>
              <input
                id="pg-name"
                value={name}
                onChange={(e) => setName(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-[#24344B] dark:bg-[#08111F] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="pg-engine" className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                Engine
              </label>
              <Select id="pg-engine" value={engine} onChange={(e) => setEngine(e.target.value)} className="h-8 py-1 text-xs">
                {profile.engines.map((eng) => (
                  <option key={eng} value={eng}>{eng}</option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pg-region" className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                Region
              </label>
              <Select id="pg-region" value={region} onChange={(e) => setRegion(e.target.value)} className="h-8 py-1 text-xs">
                {profile.regions.map((r) => (
                  <option key={r.code} value={r.code}>{r.label}</option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="pg-plan" className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                Retail plan
              </label>
              <Select id="pg-plan" value={plan} onChange={(e) => setPlan(e.target.value as any)} className="h-8 py-1 text-xs">
                <option value="starter">Starter ($29/mo)</option>
                <option value="growth">Growth ($99/mo)</option>
                <option value="professional">Professional ($249/mo)</option>
                <option value="business">Business ($599/mo)</option>
              </Select>
            </div>
          </div>

          {!isBucket && (
            <label className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-xs dark:border-[#24344B] dark:bg-[#08111F]">
              <span className="text-slate-700 dark:text-slate-300">High Availability / Multi-AZ option</span>
              <input
                type="checkbox"
                checked={highAvailability}
                onChange={(e) => setHighAvailability(e.target.checked)}
                className="h-4 w-4 accent-[#3978F6]"
              />
            </label>
          )}

          {/* Honest Capability & Tier Mapping Box */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-2.5 dark:border-[#24344B] dark:bg-[#08111F]">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-[#A8B3C5]">Mapped provider tier</span>
              <Badge tone="blue">{profile.tiers[plan]}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-200 dark:border-[#24344B]">
              {[
                ['Manual Snapshots', profile.capabilities.manualBackups],
                ['Point-in-Time Recovery', profile.capabilities.pitr],
                ['Standalone DB Users', profile.capabilities.dbUsers],
                ['CIDR Access Lists', profile.capabilities.networkRules],
              ].map(([label, ok]) => (
                <div key={String(label)} className="flex items-center gap-1.5 text-[11px]">
                  {ok ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  )}
                  <span className={ok ? 'text-slate-800 dark:text-slate-200' : 'text-slate-400 dark:text-[#6B7C96]'}>
                    {String(label)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* State Machine Simulator */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setSimStep(0)}
            >
              {simStep >= 0 && simStep < LIFECYCLE_STAGES.length - 1 ? (
                <>Running Lifecycle…</>
              ) : simStep === LIFECYCLE_STAGES.length - 1 ? (
                <><RotateCcw className="h-3.5 w-3.5" /> Replay Lifecycle</>
              ) : (
                <><Play className="h-3.5 w-3.5" /> Preview State Machine</>
              )}
            </Button>
            <Link href="/auth/sign-up">
              <Button size="sm">
                Provision in Console <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>

        {/* Live Generated Code & State Pipeline */}
        <div className="flex flex-col justify-between gap-4 p-5 lg:col-span-7 bg-slate-50/40 dark:bg-[#0B1526]">
          <CodeBlock title={`POST ${profile.endpoint}`} snippets={snippets} />

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                Provisioning State Machine (Preview)
              </span>
              <span className="font-mono text-slate-400">202 Accepted &rarr; Provider Confirmed</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-4">
              {LIFECYCLE_STAGES.map((stage, idx) => {
                const reached = simStep >= idx;
                const current = simStep === idx;
                return (
                  <div
                    key={stage.state}
                    className={`rounded-md border px-2.5 py-2 transition-colors ${
                      reached
                        ? 'border-[#3978F6] bg-[#3978F6]/10'
                        : 'border-slate-200 bg-white dark:border-[#24344B] dark:bg-[#101D30]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          reached ? (current ? 'bg-[#55A6FF] animate-pulse' : 'bg-emerald-500') : 'bg-slate-400'
                        }`}
                      />
                      <span className={reached ? 'text-[#3978F6] dark:text-[#55A6FF]' : 'text-slate-600 dark:text-[#A8B3C5]'}>
                        {stage.state}
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] leading-snug text-slate-500 dark:text-[#A8B3C5]">{stage.label}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
