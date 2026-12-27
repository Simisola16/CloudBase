'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiRequest } from '../lib/api-client';
import { formatBandwidth, formatRam, formatStorage, formatVpsPrice, type VpsCatalogDto } from '../lib/vps-types';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Code2,
  Copy,
  Cpu,
  Globe,
  HardDrive,
  Lock,
  Monitor,
  Plug,
  Rocket,
  Server,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { Badge, Button } from '@cloudbase/ui';

type WorkbenchTab = 'servers' | 'deploy' | 'connect';
type QuickOsId = 'ubuntu-24.04' | 'debian-12' | 'windows-2022' | 'windows-2025';
type PlanId = 'vps-core-4' | 'vps-core-14' | 'vps-core-16' | 'vps-ultra-16';
type SnippetMode = 'ssh' | 'rdp' | 'api' | 'power';

interface PreviewServer {
  id: string;
  osFamily: 'LINUX' | 'WINDOWS';
  osCode: QuickOsId;
  name: string;
  osLabel: string;
  planName: string;
  specs: string;
  region: string;
  badges: string[];
  ip: string;
  port: number;
  username: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PREVIEW_SERVERS: PreviewServer[] = [
  {
    id: 'prod-api-us',
    osFamily: 'LINUX',
    osCode: 'ubuntu-24.04',
    name: 'prod-api-us',
    osLabel: 'Ubuntu 24.04 LTS',
    planName: 'Cloud Core 16',
    specs: '16 vCPU · 40 GB RAM · 1,200 GB SSD',
    region: 'us-east',
    badges: ['500 Mbps Unmetered', 'SSH Port 22'],
    ip: '198.51.100.24',
    port: 22,
    username: 'administrator',
    icon: Terminal,
  },
  {
    id: 'erp-windows-eu',
    osFamily: 'WINDOWS',
    osCode: 'windows-2025',
    name: 'erp-windows-eu',
    osLabel: 'Windows Server 2025',
    planName: 'Cloud Pro 16',
    specs: '16 vCPU · 60 GB RAM · 1,800 GB SSD',
    region: 'eu-central',
    badges: ['Licensed RDP', 'Port 3389'],
    ip: '198.51.100.48',
    port: 3389,
    username: 'administrator',
    icon: Monitor,
  },
  {
    id: 'edge-gateway-uk',
    osFamily: 'LINUX',
    osCode: 'debian-12',
    name: 'edge-gateway-uk',
    osLabel: 'Debian 12 (Bookworm)',
    planName: 'Cloud Core 4',
    specs: '4 vCPU · 8 GB RAM · 80 GB SSD',
    region: 'uk-london',
    badges: ['200 Mbps Port', 'Dedicated IPv4'],
    ip: '198.51.100.72',
    port: 22,
    username: 'administrator',
    icon: Server,
  },
  {
    id: 'compute-node-sg',
    osFamily: 'WINDOWS',
    osCode: 'windows-2022',
    name: 'compute-node-sg',
    osLabel: 'Windows Server 2022',
    planName: 'Cloud Ultra 16',
    specs: '16 vCPU · 64 GB RAM · 1,800 GB SSD',
    region: 'ap-singapore',
    badges: ['900 Mbps Port', 'Dedicated IPv4'],
    ip: '198.51.100.96',
    port: 3389,
    username: 'administrator',
    icon: Cpu,
  },
];

const PLANS: Record<
  PlanId,
  { name: string; linuxPrice: string; windowsPrice: string; specs: string; network: string }
> = {
  'vps-core-4': {
    name: 'Cloud Core 4',
    linuxPrice: '$22',
    windowsPrice: '$39',
    specs: '4 vCPU · 8 GB RAM · 80 GB SSD',
    network: '200 Mbps',
  },
  'vps-core-14': {
    name: 'Cloud Core 14',
    linuxPrice: '$60',
    windowsPrice: '$89',
    specs: '14 vCPU · 14 GB RAM · 1,200 GB SSD',
    network: '300 Mbps',
  },
  'vps-core-16': {
    name: 'Cloud Core 16',
    linuxPrice: '$72',
    windowsPrice: '$119',
    specs: '16 vCPU · 40 GB RAM · 1,200 GB SSD',
    network: '500 Mbps',
  },
  'vps-ultra-16': {
    name: 'Cloud Ultra 16',
    linuxPrice: '$87',
    windowsPrice: '$165',
    specs: '16 vCPU · 64 GB RAM · 1,800 GB SSD',
    network: '900 Mbps',
  },
};

const REGIONS = [
  { id: 'us-east', label: 'US East (New York)' },
  { id: 'eu-central', label: 'European Union (Germany)' },
  { id: 'uk-london', label: 'United Kingdom (London)' },
];

function buildServerSnippet(srv: PreviewServer, mode: SnippetMode): string {
  if (mode === 'api') {
    return `POST /v1/vps\nX-API-Key: cb_live_<prefix>_<secret>\n\n{\n  "label": "${srv.name}",\n  "planCode": "vps-core-16",\n  "osCode": "${srv.osCode}",\n  "region": "${srv.region}",\n  "username": "${srv.username}"\n}`;
  }
  if (mode === 'power') {
    return `# Reboot, start, stop, or reinstall via REST API\ncurl -X POST https://api.databaseorbit.com/v1/vps/${srv.id}/actions \\\n  -H "X-API-Key: $DATABASE_ORBIT_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"action":"reboot"}'`;
  }
  if (mode === 'rdp' || srv.osFamily === 'WINDOWS') {
    return `# Windows Remote Desktop (RDP)\n# Host: ${srv.ip}:${srv.port}\n# Username: ${srv.username}\nmstsc /v:${srv.ip}:${srv.port}`;
  }
  return `# Direct Linux SSH access with your custom credentials\nssh ${srv.username}@${srv.ip} -p ${srv.port}`;
}

export function HeroConsoleWorkbench() {
  const [tab, setTab] = useState<WorkbenchTab>('servers');
  const [selectedSrvId, setSelectedSrvId] = useState<string>(PREVIEW_SERVERS[0].id);
  const [deployOs, setDeployOs] = useState<QuickOsId>('ubuntu-24.04');
  const [livePlans, setLivePlans] = useState<
    Record<string, { name: string; linuxPrice: string; windowsPrice: string; specs: string; network: string }>
  >(() => ({ ...PLANS }));
  const [deployPlan, setDeployPlan] = useState<string>('vps-core-4');
  const [deployRegion, setDeployRegion] = useState<string>('us-east');
  const [snippetMode, setSnippetMode] = useState<SnippetMode>('ssh');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest<VpsCatalogDto>('/vps/catalog')
      .then((cat) => {
        if (!active || !cat?.plans?.length) return;
        const next: Record<string, { name: string; linuxPrice: string; windowsPrice: string; specs: string; network: string }> = {};
        for (const p of cat.plans.slice(0, 4)) {
          next[p.code] = {
            name: p.name,
            linuxPrice: formatVpsPrice(p.monthlyPriceCents),
            windowsPrice: formatVpsPrice(p.windowsMonthlyPriceCents ?? p.monthlyPriceCents),
            specs: `${p.vcpu} vCPU · ${formatRam(p.ramMb)} RAM · ${formatStorage(p.diskGb)} SSD`,
            network: formatBandwidth(p.bandwidthGb),
          };
        }
        setLivePlans(next);
        setDeployPlan((curr) => (next[curr] ? curr : Object.keys(next)[0]));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const selectedSrv = PREVIEW_SERVERS.find((s) => s.id === selectedSrvId) ?? PREVIEW_SERVERS[0];
  const planEntries = Object.entries(livePlans);
  const currentPlan = livePlans[deployPlan] ?? planEntries[0]?.[1] ?? PLANS['vps-core-4'];
  const isWindowsQuick = deployOs.startsWith('windows');
  const quickPrice = isWindowsQuick ? currentPlan.windowsPrice : currentPlan.linuxPrice;
  const snippet = buildServerSnippet(selectedSrv, snippetMode);

  const openConnectFor = (srv: PreviewServer) => {
    setSelectedSrvId(srv.id);
    setSnippetMode(srv.osFamily === 'WINDOWS' ? 'rdp' : 'ssh');
    setTab('connect');
    setCopied(false);
  };

  const openDeployFor = (osCode: QuickOsId) => {
    setDeployOs(osCode);
    setTab('deploy');
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/10 dark:border-[#24344B] dark:bg-[#0B1526] dark:shadow-black/40">
      {/* Console Top Chrome Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-[#24344B] dark:bg-[#0D192B]">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-[#24344B]" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-[#24344B]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#3978F6]" />
          </div>
          <div className="h-3.5 w-px bg-slate-200 dark:bg-[#24344B]" />
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
            <span className="font-semibold text-slate-900 dark:text-white">database-orbit</span>
            <span>/</span>
            <span>vps</span>
            <span>/</span>
            <span className="text-[#3978F6] dark:text-[#55A6FF]">{tab}</span>
          </div>
        </div>

        {/* Interactive Console Mode Switcher */}
        <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 dark:border-[#24344B] dark:bg-[#08111F]">
          {[
            { id: 'servers' as const, label: 'Cloud VPS', icon: Server },
            { id: 'deploy' as const, label: 'Quick Deploy', icon: Rocket },
            { id: 'connect' as const, label: 'SSH / RDP', icon: Plug },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-[#3978F6] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white'
                }`}
              >
                <item.icon className="h-3 w-3" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Workbench Body */}
      <div className="min-h-[370px] p-4 sm:p-5">
        <AnimatePresence mode="wait">
          {tab === 'servers' && (
            <motion.div
              key="servers"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="space-y-3"
            >
              <div className="flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">Active Cloud VPS Fleet</span>
                  <span className="ml-2 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    Linux &amp; Windows Servers
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('deploy')}
                  className="inline-flex items-center gap-1 rounded-md bg-[#3978F6] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#2F6CE6]"
                >
                  + Deploy VPS
                </button>
              </div>

              <div className="space-y-2.5">
                {PREVIEW_SERVERS.map((srv) => {
                  const Icon = srv.icon;
                  const isSelected = srv.id === selectedSrvId;
                  return (
                    <div
                      key={srv.id}
                      onClick={() => setSelectedSrvId(srv.id)}
                      className={`group cursor-pointer rounded-lg border p-3 transition-all ${
                        isSelected
                          ? 'border-[#3978F6] bg-blue-50/50 dark:border-[#3978F6] dark:bg-[#101D30]'
                          : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 dark:border-[#24344B] dark:bg-[#08111F]/70 dark:hover:border-[#3978F6]/50'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${
                              isSelected
                                ? 'border-[#3978F6]/40 bg-[#3978F6]/15 text-[#3978F6] dark:text-[#55A6FF]'
                                : 'border-slate-200 bg-white text-slate-500 dark:border-[#24344B] dark:bg-[#101D30] dark:text-[#A8B3C5]'
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                                {srv.name}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                RUNNING
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                              {srv.osLabel} · {srv.planName} · <span className="font-mono">{srv.region}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openConnectFor(srv);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-[#3978F6] hover:text-[#3978F6] dark:border-[#24344B] dark:bg-[#08111F] dark:text-slate-200 dark:hover:border-[#55A6FF] dark:hover:text-[#55A6FF]"
                          >
                            <Plug className="h-3 w-3" /> {srv.osFamily === 'WINDOWS' ? 'RDP' : 'SSH'}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openDeployFor(srv.osCode);
                            }}
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-[#3978F6] hover:text-[#3978F6] dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#A8B3C5] dark:hover:text-white"
                          >
                            Clone
                          </button>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2 dark:border-[#24344B]/80">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {srv.badges.map((b) => (
                            <span
                              key={`${srv.id}-${b}`}
                              className="inline-flex items-center gap-1 rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-700 dark:bg-[#16263E] dark:text-[#A8B3C5]"
                            >
                              <span className="h-1 w-1 rounded-full bg-[#3978F6]" />
                              {b}
                            </span>
                          ))}
                        </div>
                        <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500">
                          {srv.ip}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {tab === 'deploy' && (
            <motion.div
              key="deploy"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="space-y-4"
            >
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  1. Choose Operating System
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { id: 'ubuntu-24.04' as const, name: 'Ubuntu 24.04', sub: 'Linux · SSH', icon: Terminal },
                    { id: 'debian-12' as const, name: 'Debian 12', sub: 'Linux · SSH', icon: Server },
                    { id: 'windows-2022' as const, name: 'Windows 2022', sub: 'Licensed · RDP', icon: Monitor },
                    { id: 'windows-2025' as const, name: 'Windows 2025', sub: 'Licensed · RDP', icon: HardDrive },
                  ].map((s) => {
                    const active = deployOs === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setDeployOs(s.id)}
                        className={`rounded-lg border p-2.5 text-left transition-colors ${
                          active
                            ? 'border-[#3978F6] bg-[#3978F6]/10'
                            : 'border-slate-200 hover:border-[#3978F6]/50 dark:border-[#24344B] dark:bg-[#08111F]'
                        }`}
                      >
                        <s.icon className={`h-4 w-4 ${active ? 'text-[#3978F6] dark:text-[#55A6FF]' : 'text-slate-400'}`} />
                        <div className="mt-1.5 text-xs font-semibold text-slate-900 dark:text-white">{s.name}</div>
                        <div className="text-[10px] text-slate-500 dark:text-[#A8B3C5]">{s.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">2. Cloud VPS Tier</div>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    {planEntries.map(([pid, p]) => {
                      const active = deployPlan === pid;
                      const price = isWindowsQuick ? p.windowsPrice : p.linuxPrice;
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => setDeployPlan(pid)}
                          className={`rounded-md border px-2.5 py-2 text-left text-xs transition-colors ${
                            active
                              ? 'border-[#3978F6] bg-[#3978F6] text-white'
                              : 'border-slate-200 text-slate-700 hover:border-[#3978F6]/50 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#A8B3C5]'
                          }`}
                        >
                          <div className="font-semibold">{p.name}</div>
                          <div className={`font-mono text-[10px] ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                            {price}/mo
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">3. Data Center Region</div>
                  <div className="mt-2 space-y-1.5">
                    {REGIONS.map((r) => {
                      const active = deployRegion === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setDeployRegion(r.id)}
                          className={`flex w-full items-center justify-between rounded-md border px-2.5 py-2 text-xs transition-colors ${
                            active
                              ? 'border-[#3978F6] bg-[#3978F6]/10 text-slate-900 dark:text-white'
                              : 'border-slate-200 text-slate-600 hover:border-[#3978F6]/50 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#A8B3C5]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <Globe className="h-3.5 w-3.5 text-[#3978F6]" />
                            {r.label}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">{r.id}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Provisioning Summary Box */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-[#24344B] dark:bg-[#08111F]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge tone="blue">{currentPlan.specs}</Badge>
                    <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                      {quickPrice} USD / mo
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    {currentPlan.network} unmetered · Dedicated IPv4 · Custom login credentials
                  </div>
                </div>
                <Link href={`/dashboard/vps/new?plan=${deployPlan}&os=${deployOs}`}>
                  <Button size="sm">
                    Launch Server <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </motion.div>
          )}

          {tab === 'connect' && (
            <motion.div
              key="connect"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="space-y-3.5"
            >
              {/* Select which server to inspect access snippet for */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {PREVIEW_SERVERS.map((srv) => (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => {
                        setSelectedSrvId(srv.id);
                        setSnippetMode(srv.osFamily === 'WINDOWS' ? 'rdp' : 'ssh');
                        setCopied(false);
                      }}
                      className={`rounded-md border px-2 py-1 font-mono text-[10px] transition-colors ${
                        srv.id === selectedSrv.id
                          ? 'border-[#3978F6] bg-[#3978F6]/15 text-[#3978F6] dark:text-[#55A6FF]'
                          : 'border-slate-200 text-slate-500 hover:border-slate-300 dark:border-[#24344B] dark:text-[#A8B3C5]'
                      }`}
                    >
                      {srv.name}
                    </button>
                  ))}
                </div>
                <Badge tone="green">Dedicated IPv4</Badge>
              </div>

              {/* Access mode tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {[
                    { id: 'ssh' as const, label: 'SSH (Linux)', icon: Terminal },
                    { id: 'rdp' as const, label: 'RDP (Windows)', icon: Monitor },
                    { id: 'power' as const, label: 'Power API', icon: Code2 },
                    { id: 'api' as const, label: 'Create API', icon: Rocket },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSnippetMode(m.id);
                        setCopied(false);
                      }}
                      className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        snippetMode === m.id
                          ? 'bg-[#3978F6] text-white'
                          : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-[#101D30] dark:text-[#A8B3C5] dark:hover:text-white'
                      }`}
                    >
                      <m.icon className="h-3 w-3" />
                      {m.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={copyCode}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-[#3978F6] hover:text-[#3978F6] dark:border-[#24344B] dark:text-[#A8B3C5] dark:hover:text-white"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-500" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy snippet
                    </>
                  )}
                </button>
              </div>

              <div className="rounded-lg border border-[#24344B] bg-[#08111F] p-4 text-slate-100">
                <div className="mb-2.5 flex items-center justify-between border-b border-[#24344B] pb-2 text-[10px] font-mono text-[#A8B3C5]">
                  <span>
                    {selectedSrv.osLabel} · {selectedSrv.planName} · {selectedSrv.region}
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <Lock className="h-3 w-3" /> Encrypted vault
                  </span>
                </div>
                <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-blue-100">
                  <code>{snippet}</code>
                </pre>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#A8B3C5]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#3978F6]" />
                <span>
                  Set your own username and password at deployment — stored encrypted with AES-256-GCM and revealable anytime in your console.
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-500 dark:border-[#24344B] dark:bg-[#0D192B] dark:text-[#A8B3C5]">
        <span>Interactive Cloud VPS preview · Deploy real Linux &amp; Windows servers in minutes</span>
        <Link href="/vps" className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]">
          Explore Cloud VPS &rarr;
        </Link>
      </div>
    </div>
  );
}
