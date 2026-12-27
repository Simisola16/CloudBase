'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, Monitor, Play, RotateCcw, Terminal } from 'lucide-react';
import { Badge, Button, CodeBlock, Select } from '@cloudbase/ui';
import { apiRequest } from '../lib/api-client';
import { formatBandwidth, formatRam, formatStorage, formatVpsPrice, type VpsCatalogDto } from '../lib/vps-types';

type OsFamilyKey = 'linux' | 'windows';

interface OsProfile {
  label: string;
  protocol: string;
  port: number;
  operatingSystems: Array<{ code: string; name: string }>;
}

const OS_PROFILES: Record<OsFamilyKey, OsProfile> = {
  linux: {
    label: 'Linux Server (SSH)',
    protocol: 'SSH (Port 22)',
    port: 22,
    operatingSystems: [
      { code: 'ubuntu-24.04', name: 'Ubuntu 24.04 LTS' },
      { code: 'ubuntu-22.04', name: 'Ubuntu 22.04 LTS' },
      { code: 'debian-12', name: 'Debian 12 (Bookworm)' },
      { code: 'rocky-9', name: 'Rocky Linux 9' },
      { code: 'almalinux-9', name: 'AlmaLinux 9' },
    ],
  },
  windows: {
    label: 'Windows Server (RDP)',
    protocol: 'RDP (Port 3389)',
    port: 3389,
    operatingSystems: [
      { code: 'windows-2025', name: 'Windows Server 2025 Standard' },
      { code: 'windows-2022', name: 'Windows Server 2022 Standard' },
    ],
  },
};

const VPS_REGIONS = [
  { code: 'us-east', label: 'US East (New York)' },
  { code: 'us-central', label: 'US Central (St. Louis)' },
  { code: 'us-west', label: 'US West (Seattle)' },
  { code: 'eu-central', label: 'European Union (Germany)' },
  { code: 'uk-london', label: 'United Kingdom (London)' },
  { code: 'ap-singapore', label: 'Asia-Pacific (Singapore)' },
  { code: 'ap-tokyo', label: 'Asia-Pacific (Tokyo)' },
  { code: 'au-sydney', label: 'Australia (Sydney)' },
];

const VPS_PLANS = [
  {
    code: 'vps-core-4',
    name: 'Cloud Core 4',
    specs: '4 vCPU · 8 GB RAM · 80 GB SSD · 200 Mbps',
    linuxCents: 2200,
    windowsCents: 3900,
  },
  {
    code: 'vps-core-14',
    name: 'Cloud Core 14',
    specs: '14 vCPU · 14 GB RAM · 1,200 GB SSD · 300 Mbps',
    linuxCents: 6000,
    windowsCents: 8900,
  },
  {
    code: 'vps-core-16',
    name: 'Cloud Core 16',
    specs: '16 vCPU · 40 GB RAM · 1,200 GB SSD · 500 Mbps',
    linuxCents: 7200,
    windowsCents: 11900,
  },
  {
    code: 'vps-pro-16',
    name: 'Cloud Pro 16',
    specs: '16 vCPU · 60 GB RAM · 1,800 GB SSD · 750 Mbps',
    linuxCents: 8000,
    windowsCents: 14900,
  },
  {
    code: 'vps-ultra-16',
    name: 'Cloud Ultra 16',
    specs: '16 vCPU · 64 GB RAM · 1,800 GB SSD · 900 Mbps',
    linuxCents: 8700,
    windowsCents: 16500,
  },
] as const;

const LIFECYCLE_STAGES = [
  { state: 'PENDING_PAYMENT', label: 'Validate Plan, Card & USD Invoice' },
  { state: 'PROVISIONING', label: 'Allocate vCPU, RAM, SSD & IPv4' },
  { state: 'CONFIGURING', label: 'Install OS Image & Login Credentials' },
  { state: 'ACTIVE', label: 'Server Running & Ready for SSH / RDP' },
];

export function InteractivePlayground() {
  const [osFamily, setOsFamily] = useState<OsFamilyKey>('linux');
  const [osCode, setOsCode] = useState('ubuntu-24.04');
  const [region, setRegion] = useState('us-east');
  const [livePlans, setLivePlans] = useState<
    Array<{ code: string; name: string; specs: string; linuxCents: number; windowsCents: number }>
  >(() => VPS_PLANS.map((p) => ({ ...p })));
  const [planCode, setPlanCode] = useState<string>('vps-core-4');
  const [label, setLabel] = useState('prod-web-01');
  const [username, setUsername] = useState('administrator');
  const [simStep, setSimStep] = useState<number>(-1);

  useEffect(() => {
    let active = true;
    apiRequest<VpsCatalogDto>('/vps/catalog')
      .then((cat) => {
        if (!active || !cat?.plans?.length) return;
        const mapped = cat.plans.map((p) => ({
          code: p.code,
          name: p.name,
          specs: `${p.vcpu} vCPU · ${formatRam(p.ramMb)} RAM · ${formatStorage(p.diskGb)} SSD · ${formatBandwidth(p.bandwidthGb)}`,
          linuxCents: p.monthlyPriceCents,
          windowsCents: p.windowsMonthlyPriceCents ?? p.monthlyPriceCents,
        }));
        setLivePlans(mapped);
        setPlanCode((curr) => (mapped.some((m) => m.code === curr) ? curr : mapped[0].code));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const profile = OS_PROFILES[osFamily];
  const selectedPlan = livePlans.find((p) => p.code === planCode) ?? livePlans[0];
  const monthlyCents = osFamily === 'windows' ? selectedPlan.windowsCents : selectedPlan.linuxCents;

  const handleFamilyChange = (next: OsFamilyKey) => {
    setOsFamily(next);
    setOsCode(OS_PROFILES[next].operatingSystems[0].code);
    setSimStep(-1);
  };

  useEffect(() => {
    if (simStep < 0 || simStep >= LIFECYCLE_STAGES.length - 1) return;
    const timer = setTimeout(() => setSimStep((s) => s + 1), 850);
    return () => clearTimeout(timer);
  }, [simStep]);

  const payloadObj = {
    label: label || 'prod-web-01',
    planCode,
    osCode,
    region,
    username: username || 'administrator',
  };
  const payloadJson = JSON.stringify(payloadObj, null, 2);

  const snippets = [
    {
      language: 'bash',
      label: 'cURL',
      code: `curl -X POST https://api.databaseorbit.com/v1/vps \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: $DATABASE_ORBIT_API_KEY" \\
  -d '${JSON.stringify(payloadObj)}'`,
    },
    {
      language: 'typescript',
      label: 'TypeScript',
      code: `const response = await fetch("https://api.databaseorbit.com/v1/vps", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": process.env.DATABASE_ORBIT_API_KEY!,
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
    "https://api.databaseorbit.com/v1/vps",
    headers={
        "X-API-Key": os.environ["DATABASE_ORBIT_API_KEY"],
    },
    json=${payloadJson},
    timeout=15,
)`,
    },
  ];

  const deployHref = `/dashboard/vps/new?plan=${encodeURIComponent(planCode)}&os=${encodeURIComponent(osCode)}`;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-[#24344B] dark:bg-[#101D30]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-[#24344B] dark:bg-[#0C1728]">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-[#3978F6]" />
          <span className="text-xs font-semibold text-slate-900 dark:text-white">
            Interactive Cloud VPS &amp; API Configurator
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => handleFamilyChange('linux')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              osFamily === 'linux'
                ? 'bg-[#3978F6] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:border-[#3978F6] dark:border-[#24344B] dark:bg-[#101D30] dark:text-[#A8B3C5] dark:hover:text-white'
            }`}
          >
            <Terminal className="h-3 w-3" /> Linux Server (SSH)
          </button>
          <button
            type="button"
            onClick={() => handleFamilyChange('windows')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              osFamily === 'windows'
                ? 'bg-[#3978F6] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:border-[#3978F6] dark:border-[#24344B] dark:bg-[#101D30] dark:text-[#A8B3C5] dark:hover:text-white'
            }`}
          >
            <Monitor className="h-3 w-3" /> Windows Server (RDP)
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12">
        {/* Controls */}
        <div className="space-y-4 border-b border-slate-200 p-5 lg:col-span-5 lg:border-b-0 lg:border-r dark:border-[#24344B]">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="vps-pg-label" className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                Server label
              </label>
              <input
                id="vps-pg-label"
                value={label}
                onChange={(e) => setLabel(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-[#24344B] dark:bg-[#08111F] dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="vps-pg-os" className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                Operating System
              </label>
              <Select id="vps-pg-os" value={osCode} onChange={(e) => setOsCode(e.target.value)} className="h-8 py-1 text-xs">
                {profile.operatingSystems.map((os) => (
                  <option key={os.code} value={os.code}>
                    {os.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="vps-pg-region" className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                Data Center Region
              </label>
              <Select id="vps-pg-region" value={region} onChange={(e) => setRegion(e.target.value)} className="h-8 py-1 text-xs">
                {VPS_REGIONS.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="vps-pg-plan" className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
                Cloud VPS Plan
              </label>
              <Select
                id="vps-pg-plan"
                value={planCode}
                onChange={(e) => setPlanCode(e.target.value)}
                className="h-8 py-1 text-xs"
              >
                {livePlans.map((p) => {
                  const price = osFamily === 'windows' ? p.windowsCents : p.linuxCents;
                  return (
                    <option key={p.code} value={p.code}>
                      {p.name} ({formatVpsPrice(price)}/mo)
                    </option>
                  );
                })}
              </Select>
            </div>
          </div>

          <div>
            <label htmlFor="vps-pg-user" className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-[#A8B3C5]">
              Default Login Username
            </label>
            <input
              id="vps-pg-user"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
              placeholder="administrator"
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-[#24344B] dark:bg-[#08111F] dark:text-white"
            />
          </div>

          {/* Hardware & Capabilities Box */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-2.5 dark:border-[#24344B] dark:bg-[#08111F]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-[#A8B3C5]">Allocated Hardware</span>
              <Badge tone="blue">{formatVpsPrice(monthlyCents)}/mo USD</Badge>
            </div>
            <div className="font-mono text-[11px] font-semibold text-slate-900 dark:text-white">
              {selectedPlan.specs}
            </div>
            <div className="grid grid-cols-2 gap-1.5 border-t border-slate-200 pt-2 dark:border-[#24344B]">
              {[
                'Dedicated IPv4 & IPv6',
                profile.protocol,
                'Power & OS Reinstall',
                'Encrypted Credentials',
              ].map((feat) => (
                <div key={feat} className="flex items-center gap-1.5 text-[11px]">
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  <span className="text-slate-800 dark:text-slate-200">{feat}</span>
                </div>
              ))}
            </div>
          </div>

          {/* State Machine Simulator */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button size="sm" variant="secondary" onClick={() => setSimStep(0)}>
              {simStep >= 0 && simStep < LIFECYCLE_STAGES.length - 1 ? (
                <>Running Lifecycle…</>
              ) : simStep === LIFECYCLE_STAGES.length - 1 ? (
                <>
                  <RotateCcw className="h-3.5 w-3.5" /> Replay Lifecycle
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" /> Preview State Machine
                </>
              )}
            </Button>
            <Link href={deployHref}>
              <Button size="sm">
                Deploy VPS in Console <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>

        {/* Live Generated Code & State Pipeline */}
        <div className="flex flex-col justify-between gap-4 bg-slate-50/40 p-5 lg:col-span-7 dark:bg-[#0B1526]">
          <CodeBlock title="POST /v1/vps" snippets={snippets} />

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold uppercase tracking-wider text-slate-500 dark:text-[#A8B3C5]">
                VPS Provisioning Lifecycle (Preview)
              </span>
              <span className="font-mono text-slate-400">201 Created &rarr; Live IPv4 Assigned</span>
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
