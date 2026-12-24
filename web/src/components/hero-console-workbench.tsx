'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Code2,
  Copy,
  Cpu,
  Database,
  Globe,
  HardDrive,
  Lock,
  Plug,
  Rocket,
  Server,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { Badge, Button } from '@cloudbase/ui';

type WorkbenchTab = 'clusters' | 'deploy' | 'connect';
type StackId = 'mongodb' | 'postgresql' | 'mysql' | 'storage';
type PlanId = 'starter' | 'growth' | 'professional' | 'business';
type SnippetMode = 'node' | 'python' | 'shell' | 'api';

interface PreviewDeployment {
  id: string;
  stack: StackId;
  name: string;
  provider: string;
  providerCode: string;
  engineLabel: string;
  tier: string;
  region: string;
  topology: string[];
  host: string;
  port: number;
  icon: React.ComponentType<{ className?: string }>;
}

const PREVIEW_DEPLOYMENTS: PreviewDeployment[] = [
  {
    id: 'core-postgres-app',
    stack: 'postgresql',
    name: 'core-postgres-app',
    provider: 'Database Orbit Cloud',
    providerCode: 'orbit-cloud',
    engineLabel: 'PostgreSQL 16',
    tier: '2 vCPU · 2 GB RAM',
    region: 'us-central',
    topology: ['Dedicated Volume', 'pg_dump Backups'],
    host: 'us1.db.databaseorbit.com',
    port: 20001,
    icon: Database,
  },
  {
    id: 'ledger-mysql-prod',
    stack: 'mysql',
    name: 'ledger-mysql-prod',
    provider: 'Database Orbit Cloud',
    providerCode: 'orbit-cloud',
    engineLabel: 'MySQL 8.0',
    tier: '4 vCPU · 4 GB RAM',
    region: 'us-east',
    topology: ['Isolated Node', 'mysqldump Snapshots'],
    host: 'us2.db.databaseorbit.com',
    port: 20002,
    icon: Cpu,
  },
  {
    id: 'prod-mongo-primary',
    stack: 'mongodb',
    name: 'prod-mongo-primary',
    provider: 'Database Orbit Cloud',
    providerCode: 'orbit-cloud',
    engineLabel: 'MongoDB 7.0',
    tier: '2 vCPU · 2 GB RAM',
    region: 'eu-west',
    topology: ['Document Store', 'Live Telemetry'],
    host: 'eu1.db.databaseorbit.com',
    port: 20003,
    icon: Server,
  },
  {
    id: 'analytics-pg-read',
    stack: 'storage',
    name: 'analytics-pg-warehouse',
    provider: 'Database Orbit Cloud',
    providerCode: 'orbit-cloud',
    engineLabel: 'PostgreSQL 16',
    tier: '6 vCPU · 8 GB RAM',
    region: 'us-west',
    topology: ['NVMe Storage', 'Live Metrics'],
    host: 'us3.db.databaseorbit.com',
    port: 20004,
    icon: HardDrive,
  },
];

const PLANS: Record<
  PlanId,
  { name: string; price: string; instances: string; storage: string; transfer: string; tierByStack: Record<StackId, string> }
> = {
  starter: {
    name: 'Starter',
    price: '$29',
    instances: '1 instance',
    storage: '10 GB',
    transfer: '100 GB',
    tierByStack: { mongodb: '1 vCPU · 1 GB', postgresql: '1 vCPU · 1 GB', mysql: '1 vCPU · 1 GB', storage: '1 vCPU · 1 GB' },
  },
  growth: {
    name: 'Growth',
    price: '$99',
    instances: 'Up to 3',
    storage: '50 GB',
    transfer: '500 GB',
    tierByStack: { mongodb: '2 vCPU · 2 GB', postgresql: '2 vCPU · 2 GB', mysql: '2 vCPU · 2 GB', storage: '2 vCPU · 2 GB' },
  },
  professional: {
    name: 'Pro',
    price: '$249',
    instances: 'Up to 10',
    storage: '200 GB',
    transfer: '2 TB',
    tierByStack: { mongodb: '4 vCPU · 4 GB', postgresql: '4 vCPU · 4 GB', mysql: '4 vCPU · 4 GB', storage: '4 vCPU · 4 GB' },
  },
  business: {
    name: 'Business',
    price: '$599',
    instances: 'Up to 25',
    storage: '500 GB',
    transfer: '5 TB',
    tierByStack: { mongodb: '6 vCPU · 8 GB', postgresql: '6 vCPU · 8 GB', mysql: '6 vCPU · 8 GB', storage: '6 vCPU · 8 GB' },
  },
};

const REGIONS = [
  { id: 'us-central', label: 'US Central (Dallas, TX)' },
  { id: 'us-east', label: 'US East (New York)' },
  { id: 'eu-west', label: 'EU West (London)' },
];

function buildConnectionSnippet(dep: PreviewDeployment, mode: SnippetMode): string {
  if (dep.stack === 'storage') {
    if (mode === 'api') {
      return `POST /v1/storage/buckets/${dep.name}/upload-url\nX-API-Key: cb_live_<prefix>_<secret>\n\n{ "key": "invoices/2026-04.pdf", "contentType": "application/pdf" }`;
    }
    if (mode === 'shell') {
      return `# Upload directly using time-limited presigned PUT URL (max 1h)\ncurl -X PUT "<presigned_r2_url>" \\\n  -H "Content-Type: application/pdf" --data-binary @report.pdf`;
    }
    if (mode === 'python') {
      return `import requests\n# Database Orbit issues presigned URLs — R2 secrets stay on backend\nr = requests.post(f"{API}/storage/buckets/${dep.name}/download-url",\n  headers={"X-API-Key": API_KEY}, json={"key": "assets/logo.svg"})`;
    }
    return `const { data } = await fetch(\`\${API}/storage/buckets/${dep.name}/upload-url\`, {\n  method: "POST",\n  headers: { "X-API-Key": process.env.CLOUDBASE_API_KEY! },\n  body: JSON.stringify({ key: "uploads/avatar.png" }),\n}).then(r => r.json());`;
  }

  const uri =
    dep.stack === 'mongodb'
      ? `mongodb://<db_user>:<db_password>@${dep.host}:${dep.port}/${dep.name.replace(/-/g, '_')}?authSource=admin`
      : dep.stack === 'mysql'
        ? `mysql://<db_user>:<db_password>@${dep.host}:${dep.port}/${dep.name.replace(/-/g, '_')}`
        : `postgresql://<db_user>:<db_password>@${dep.host}:${dep.port}/${dep.name.replace(/-/g, '_')}`;

  if (mode === 'api') {
    return `POST /v1/databases\nIdempotency-Key: deploy-${dep.name}-01\nX-API-Key: cb_live_<prefix>_<secret>\n\n{\n  "provider": "${dep.providerCode}",\n  "name": "${dep.name}",\n  "region": "${dep.region}",\n  "plan": "growth"\n}`;
  }
  if (mode === 'shell') {
    if (dep.stack === 'mongodb') return `mongosh "${uri}"`;
    if (dep.stack === 'mysql') return `mysql -h ${dep.host} -P ${dep.port} -u <db_user> -p --ssl-mode=REQUIRED`;
    return `psql "${uri}"`;
  }
  if (mode === 'python') {
    if (dep.stack === 'mongodb') {
      return `import os\nfrom pymongo import MongoClient\n\nclient = MongoClient(os.environ["DATABASE_URI"])\nprint(client.admin.command("ping"))`;
    }
    return `import os, psycopg\n\nwith psycopg.connect(os.environ["DATABASE_URI"]) as conn:\n    print(conn.execute("SELECT version()").fetchone())`;
  }
  if (dep.stack === 'mongodb') {
    return `import { MongoClient } from "mongodb";\n\nconst client = new MongoClient(process.env.DATABASE_URI!);\nawait client.connect();\nawait client.db("admin").command({ ping: 1 });`;
  }
  return `import { Pool } from "pg";\n\nconst pool = new Pool({\n  connectionString: process.env.DATABASE_URI,\n  ssl: { rejectUnauthorized: true },\n});`;
}

export function HeroConsoleWorkbench() {
  const [tab, setTab] = useState<WorkbenchTab>('clusters');
  const [selectedDepId, setSelectedDepId] = useState<string>(PREVIEW_DEPLOYMENTS[0].id);
  const [deployStack, setDeployStack] = useState<StackId>('mongodb');
  const [deployPlan, setDeployPlan] = useState<PlanId>('growth');
  const [deployRegion, setDeployRegion] = useState<string>('us-east-1');
  const [snippetMode, setSnippetMode] = useState<SnippetMode>('node');
  const [copied, setCopied] = useState(false);

  const selectedDep = PREVIEW_DEPLOYMENTS.find((d) => d.id === selectedDepId) ?? PREVIEW_DEPLOYMENTS[0];
  const currentPlan = PLANS[deployPlan];
  const snippet = buildConnectionSnippet(selectedDep, snippetMode);

  const openConnectFor = (dep: PreviewDeployment) => {
    setSelectedDepId(dep.id);
    setTab('connect');
    setCopied(false);
  };

  const openDeployFor = (stack: StackId) => {
    setDeployStack(stack);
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
            <span className="text-slate-900 font-semibold dark:text-white">database-orbit</span>
            <span>/</span>
            <span>console</span>
            <span>/</span>
            <span className="text-[#3978F6] dark:text-[#55A6FF]">{tab}</span>
          </div>
        </div>

        {/* Interactive Console Mode Switcher */}
        <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 dark:border-[#24344B] dark:bg-[#08111F]">
          {[
            { id: 'clusters' as const, label: 'Deployments', icon: Server },
            { id: 'deploy' as const, label: 'Quick Deploy', icon: Rocket },
            { id: 'connect' as const, label: 'Connect', icon: Plug },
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
          {tab === 'clusters' && (
            <motion.div
              key="clusters"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="space-y-3"
            >
              <div className="flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">Active Workspace Deployments</span>
                  <span className="ml-2 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    Dedicated Database Orbit Cloud nodes
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('deploy')}
                  className="inline-flex items-center gap-1 rounded-md bg-[#3978F6] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#2F6CE6]"
                >
                  + Create
                </button>
              </div>

              <div className="space-y-2.5">
                {PREVIEW_DEPLOYMENTS.map((dep) => {
                  const Icon = dep.icon;
                  const isSelected = dep.id === selectedDepId;
                  return (
                    <div
                      key={dep.id}
                      onClick={() => setSelectedDepId(dep.id)}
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
                                {dep.name}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                READY
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                              {dep.provider} · {dep.engineLabel} · {dep.tier} ·{' '}
                              <span className="font-mono">{dep.region}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openConnectFor(dep);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-[#3978F6] hover:text-[#3978F6] dark:border-[#24344B] dark:bg-[#08111F] dark:text-slate-200 dark:hover:border-[#55A6FF] dark:hover:text-[#55A6FF]"
                          >
                            <Plug className="h-3 w-3" /> Connect
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openDeployFor(dep.stack);
                            }}
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-[#3978F6] hover:text-[#3978F6] dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#A8B3C5] dark:hover:text-white"
                          >
                            Scale
                          </button>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2 dark:border-[#24344B]/80">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {dep.topology.map((node, idx) => (
                            <span
                              key={`${dep.id}-${node}-${idx}`}
                              className="inline-flex items-center gap-1 rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-700 dark:bg-[#16263E] dark:text-[#A8B3C5]"
                            >
                              <span className="h-1 w-1 rounded-full bg-[#3978F6]" />
                              {node}
                            </span>
                          ))}
                        </div>
                        <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500">
                          {dep.host}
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
                  1. Choose Managed Engine
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { id: 'postgresql' as const, name: 'PostgreSQL', sub: 'v16 · SQL', icon: Database },
                    { id: 'mysql' as const, name: 'MySQL 8', sub: 'v8.0 · SQL', icon: Cpu },
                    { id: 'mongodb' as const, name: 'MongoDB', sub: 'v7 · NoSQL', icon: Server },
                    { id: 'storage' as const, name: 'Analytics PG', sub: 'High RAM', icon: HardDrive },
                  ].map((s) => {
                    const active = deployStack === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setDeployStack(s.id)}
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
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">2. Flat USD Tier</div>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    {(Object.keys(PLANS) as PlanId[]).map((pid) => {
                      const p = PLANS[pid];
                      const active = deployPlan === pid;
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
                            {p.price}/mo
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">3. Deployment Region</div>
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
                    <Badge tone="blue">{currentPlan.tierByStack[deployStack]}</Badge>
                    <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                      {currentPlan.price} USD / mo
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                    Includes {currentPlan.instances} · {currentPlan.storage} storage · {currentPlan.transfer} transfer · AES-256-GCM credentials
                  </div>
                </div>
                <Link href={`/auth/sign-up?plan=${deployPlan}&stack=${deployStack}&region=${deployRegion}`}>
                  <Button size="sm">
                    Launch Stack <ArrowRight className="h-3.5 w-3.5" />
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
              {/* Select which deployment to inspect connection code for */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {PREVIEW_DEPLOYMENTS.map((dep) => (
                    <button
                      key={dep.id}
                      type="button"
                      onClick={() => {
                        setSelectedDepId(dep.id);
                        setCopied(false);
                      }}
                      className={`rounded-md border px-2 py-1 font-mono text-[10px] transition-colors ${
                        dep.id === selectedDep.id
                          ? 'border-[#3978F6] bg-[#3978F6]/15 text-[#3978F6] dark:text-[#55A6FF]'
                          : 'border-slate-200 text-slate-500 hover:border-slate-300 dark:border-[#24344B] dark:text-[#A8B3C5]'
                      }`}
                    >
                      {dep.name}
                    </button>
                  ))}
                </div>
                <Badge tone="green">TLS Enforced</Badge>
              </div>

              {/* Driver / Shell / API mode tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {[
                    { id: 'node' as const, label: 'Node.js', icon: Code2 },
                    { id: 'python' as const, label: 'Python', icon: Code2 },
                    { id: 'shell' as const, label: 'CLI Shell', icon: Terminal },
                    { id: 'api' as const, label: 'REST API', icon: Rocket },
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
                    {selectedDep.provider} · {selectedDep.engineLabel} · {selectedDep.region}
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <Lock className="h-3 w-3" /> Passwords masked
                  </span>
                </div>
                <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-blue-100">
                  <code>{snippet}</code>
                </pre>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 dark:border-[#24344B] dark:bg-[#08111F] dark:text-[#A8B3C5]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#3978F6]" />
                <span>
                  Database passwords and API keys are shown once at creation and stored encrypted with AES-256-GCM.
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-500 dark:border-[#24344B] dark:bg-[#0D192B] dark:text-[#A8B3C5]">
        <span>Interactive console preview · Provider adapters activate once credentials are configured</span>
        <Link
          href="/docs/getting-started"
          className="font-medium text-[#3978F6] hover:underline dark:text-[#55A6FF]"
        >
          Read quickstart &rarr;
        </Link>
      </div>
    </div>
  );
}
