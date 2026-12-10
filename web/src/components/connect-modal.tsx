'use client';

import React, { useState } from 'react';
import { Check, CheckCircle2, Code2, Copy, Monitor, ShieldCheck, Terminal } from 'lucide-react';
import { Badge, Button, Modal } from '@cloudbase/ui';

interface ConnectModalProps {
  open: boolean;
  onClose: () => void;
  deployment: {
    id: string;
    name: string;
    engine: string;
    provider: { code: string; name: string };
    host?: string | null;
    port?: number | null;
    status: string;
  } | null;
}

type MethodKey = 'driver' | 'shell' | 'gui';
type DriverLang = 'node' | 'python' | 'php';

/**
 * MongoDB Atlas-inspired 3-step guided Connect Modal:
 * Step 1: Security prerequisites (Database User + IP Access / VPC)
 * Step 2: Connection method (Drivers / CLI Shell / GUI Client)
 * Step 3: Tailored masked snippet with high-feedback Copy button.
 */
export function ConnectDatabaseModal({ open, onClose, deployment }: ConnectModalProps) {
  const [method, setMethod] = useState<MethodKey>('driver');
  const [driverLang, setDriverLang] = useState<DriverLang>('node');
  const [copied, setCopied] = useState(false);

  if (!deployment) return null;

  const isMongo = deployment.engine === 'MONGODB';
  const isMysql = deployment.engine === 'MYSQL';
  const host = deployment.host || `${deployment.name}.cloudbase-provider.internal`;
  const port = deployment.port || (isMongo ? 27017 : isMysql ? 3306 : 5432);
  const uri = isMongo
    ? `mongodb+srv://<db_user>:<db_password>@${host}/?retryWrites=true&w=majority`
    : isMysql
      ? `mysql://<db_user>:<db_password>@${host}:${port}/app`
      : `postgresql://<db_user>:<db_password>@${host}:${port}/postgres?sslmode=require`;

  const snippet = (() => {
    if (method === 'shell') {
      if (isMongo) return `mongosh "${uri}"`;
      if (isMysql) return `mysql -h ${host} -P ${port} -u <db_user> -p --ssl-mode=REQUIRED`;
      return `psql "${uri}"`;
    }
    if (method === 'gui') {
      return uri;
    }
    if (driverLang === 'node') {
      return isMongo
        ? `import { MongoClient } from "mongodb";\nconst client = new MongoClient(process.env.DATABASE_URI!);\nawait client.connect();`
        : `import { Pool } from "pg";\nconst pool = new Pool({ connectionString: process.env.DATABASE_URI, ssl: { rejectUnauthorized: true } });`;
    }
    if (driverLang === 'python') {
      return isMongo
        ? `import os\nfrom pymongo import MongoClient\nclient = MongoClient(os.environ["DATABASE_URI"])`
        : `import os, psycopg\nconn = psycopg.connect(os.environ["DATABASE_URI"])`;
    }
    return isMongo
      ? `<?php\n$client = new MongoDB\\Client(getenv("DATABASE_URI"));`
      : `<?php\n$pdo = new PDO(getenv("DATABASE_URI"));`;
  })();

  const copySnippet = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Connect to ${deployment.name}`}
      description={`${deployment.provider.name} · ${deployment.engine} · Guided secure connection setup`}
      maxWidthClassName="max-w-2xl"
    >
      <div className="space-y-5 text-xs">
        {/* Step 1: Security Prerequisites */}
        <div className="space-y-2">
          <div className="font-semibold text-slate-900 dark:text-white">1. Verify Security Prerequisites</div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#3978F6]" />
              <div>
                <div className="font-medium text-slate-900 dark:text-white">Database Credentials</div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  Create or rotate a user in the Database Users tab. Passwords are never embedded in UI strings.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <div>
                <div className="font-medium text-slate-900 dark:text-white">Network &amp; TLS Encryption</div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  {isMongo
                    ? 'Allow your outbound CIDR block under Network Access.'
                    : 'Encrypted TLS connections enforced by provider policy.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Step 2: Connection Method */}
        <div className="space-y-2">
          <div className="font-semibold text-slate-900 dark:text-white">2. Choose Connection Method</div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {[
              { id: 'driver' as const, label: 'Application Drivers', sub: 'Node.js, Python, PHP', icon: Code2 },
              { id: 'shell' as const, label: 'CLI Shell', sub: isMongo ? 'mongosh' : isMysql ? 'mysql CLI' : 'psql', icon: Terminal },
              { id: 'gui' as const, label: 'GUI Client', sub: isMongo ? 'MongoDB Compass' : 'TablePlus / pgAdmin', icon: Monitor },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMethod(m.id)}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  method === m.id
                    ? 'border-[#3978F6] bg-[#3978F6]/10'
                    : 'border-slate-200 hover:border-[#3978F6]/50 dark:border-[#24344B]'
                }`}
              >
                <m.icon className={`h-4 w-4 ${method === m.id ? 'text-[#3978F6]' : 'text-slate-400'}`} />
                <div className="mt-2 font-semibold text-slate-900 dark:text-white">{m.label}</div>
                <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">{m.sub}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Step 3: Generated Snippet */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-900 dark:text-white">3. Connection URI &amp; Code</span>
            {method === 'driver' && (
              <div className="flex gap-1">
                {(['node', 'python', 'php'] as DriverLang[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setDriverLang(lang)}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                      driverLang === lang ? 'bg-[#3978F6] text-white' : 'bg-slate-100 text-slate-600 dark:bg-[#16263E] dark:text-[#A8B3C5]'
                    }`}
                  >
                    {lang.toUpperCase()}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-[#24344B] bg-[#08111F] p-3.5 text-slate-100">
            <div className="mb-2 flex items-center justify-between border-b border-[#24344B] pb-2">
              <Badge tone="blue">{deployment.status === 'ACTIVE' ? 'Live Endpoint' : 'Template (Pending ACTIVE)'}</Badge>
              <Button size="sm" variant={copied ? 'secondary' : 'outline'} onClick={copySnippet}>
                {copied ? <><Check className="h-3.5 w-3.5 text-emerald-500" /> Copied!</> : <><Copy className="h-3.5 w-3.5" /> Copy</>}
              </Button>
            </div>
            <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed">
              <code>{snippet}</code>
            </pre>
          </div>
        </div>
      </div>
    </Modal>
  );
}
