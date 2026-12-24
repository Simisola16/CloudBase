'use client';

import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Code2, Copy, Eye, EyeOff, Monitor, ShieldCheck, Terminal } from 'lucide-react';
import { Badge, Button, Modal } from '@cloudbase/ui';
import { apiRequest } from '../lib/api-client';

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

interface ConnectionPayload {
  host?: string;
  port?: number;
  database?: string;
  username?: string;
  password?: string;
  uri?: string;
}

type MethodKey = 'driver' | 'shell' | 'gui';
type DriverLang = 'node' | 'python' | 'php';

/**
 * 3-step guided Connect Modal with live connection info and optional privileged password reveal.
 */
export function ConnectDatabaseModal({ open, onClose, deployment }: ConnectModalProps) {
  const [method, setMethod] = useState<MethodKey>('gui');
  const [driverLang, setDriverLang] = useState<DriverLang>('node');
  const [copied, setCopied] = useState(false);
  const [connInfo, setConnInfo] = useState<ConnectionPayload | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [loadingSecret, setLoadingSecret] = useState(false);

  useEffect(() => {
    if (!open || !deployment) {
      setConnInfo(null);
      setRevealed(false);
      return;
    }
    apiRequest<ConnectionPayload>(`/databases/${deployment.id}/connection`)
      .then((res) => setConnInfo(res))
      .catch(() => setConnInfo(null));
  }, [open, deployment?.id]);

  if (!deployment) return null;

  const isMongo = deployment.engine === 'MONGODB';
  const isMysql = deployment.engine === 'MYSQL';
  const isVps = deployment.provider.code === 'orbit-cloud' || deployment.provider.code === 'databasemart-vps';
  const host = connInfo?.host || deployment.host || `${deployment.name}.databaseorbit.internal`;
  const port = connInfo?.port || deployment.port || (isMongo ? 27017 : isMysql ? 3306 : 5432);
  const dbName = connInfo?.database || deployment.name.replace(/[^a-z0-9_]/gi, '_').toLowerCase() || 'app';
  const user = connInfo?.username || '<db_user>';
  const passToken = revealed && connInfo?.password ? encodeURIComponent(connInfo.password) : '<db_password>';

  const uri =
    connInfo?.uri && (!revealed || !connInfo.uri.includes('<PASSWORD>'))
      ? connInfo.uri
      : isMongo
        ? isVps
          ? `mongodb://${user}:${passToken}@${host}:${port}/${dbName}?authSource=admin`
          : `mongodb+srv://${user}:${passToken}@${host}/?retryWrites=true&w=majority`
        : isMysql
          ? `mysql://${user}:${passToken}@${host}:${port}/${dbName}`
          : isVps
            ? `postgresql://${user}:${passToken}@${host}:${port}/${dbName}`
            : `postgresql://${user}:${passToken}@${host}:${port}/${dbName}?sslmode=require`;

  const toggleReveal = async () => {
    if (revealed) {
      setRevealed(false);
      return;
    }
    setLoadingSecret(true);
    try {
      const priv = await apiRequest<ConnectionPayload>(`/databases/${deployment.id}/connection?includePrivileged=true`);
      setConnInfo(priv);
      setRevealed(true);
    } catch {
      setRevealed(false);
    } finally {
      setLoadingSecret(false);
    }
  };

  const snippet = (() => {
    if (method === 'shell') {
      if (isMongo) return `mongosh "${uri}"`;
      if (isMysql) {
        return isVps
          ? `mysql -h ${host} -P ${port} -u ${user} -p ${dbName}`
          : `mysql -h ${host} -P ${port} -u ${user} -p --ssl-mode=REQUIRED ${dbName}`;
      }
      return `psql "${uri}"`;
    }
    if (method === 'gui') {
      return uri;
    }
    if (driverLang === 'node') {
      if (isMongo) {
        return `import { MongoClient } from "mongodb";\nconst client = new MongoClient(process.env.DATABASE_URI!);\nawait client.connect();`;
      }
      if (isMysql) {
        return `import mysql from "mysql2/promise";\nconst pool = mysql.createPool(process.env.DATABASE_URI!);`;
      }
      return isVps
        ? `import { Pool } from "pg";\nconst pool = new Pool({ connectionString: process.env.DATABASE_URI });`
        : `import { Pool } from "pg";\nconst pool = new Pool({ connectionString: process.env.DATABASE_URI, ssl: { rejectUnauthorized: true } });`;
    }
    if (driverLang === 'python') {
      if (isMongo) return `import os\nfrom pymongo import MongoClient\nclient = MongoClient(os.environ["DATABASE_URI"])`;
      if (isMysql) return `import os, pymysql\n# Parse DATABASE_URI or connect with host/port/user/password\nconn = pymysql.connect(host="${host}", port=${port}, user="${user}", password=os.environ["DB_PASSWORD"], database="${dbName}")`;
      return `import os, psycopg\nconn = psycopg.connect(os.environ["DATABASE_URI"])`;
    }
    if (isMongo) return `<?php\n$client = new MongoDB\\Client(getenv("DATABASE_URI"));`;
    return `<?php\n$pdo = new PDO(getenv("DATABASE_URI"));`;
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
          <div className="font-semibold text-slate-900 dark:text-white">1. Connection Endpoint &amp; Credentials</div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#3978F6]" />
              <div>
                <div className="font-medium text-slate-900 dark:text-white">Database Credentials</div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  User: <span className="font-mono text-slate-800 dark:text-slate-200">{user}</span> · DB:{' '}
                  <span className="font-mono text-slate-800 dark:text-slate-200">{dbName}</span>
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-[#24344B] dark:bg-[#08111F]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <div>
                <div className="font-medium text-slate-900 dark:text-white">Dedicated Host &amp; Port</div>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-[#A8B3C5]">
                  {host}:{port}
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
              { id: 'gui' as const, label: 'Connection URI / GUI', sub: isMongo ? 'MongoDB Compass' : 'TablePlus / DBeaver / pgAdmin', icon: Monitor },
              { id: 'shell' as const, label: 'CLI Shell', sub: isMongo ? 'mongosh' : isMysql ? 'mysql CLI' : 'psql', icon: Terminal },
              { id: 'driver' as const, label: 'Application Drivers', sub: 'Node.js, Python, PHP', icon: Code2 },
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
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#24344B] pb-2">
              <Badge tone="blue">{deployment.status === 'ACTIVE' ? 'Live Endpoint' : 'Template (Pending ACTIVE)'}</Badge>
              <div className="flex items-center gap-1.5">
                {deployment.status === 'ACTIVE' && (
                  <Button size="sm" variant="outline" loading={loadingSecret} onClick={toggleReveal}>
                    {revealed ? <><EyeOff className="h-3.5 w-3.5" /> Hide Password</> : <><Eye className="h-3.5 w-3.5" /> Reveal Password</>}
                  </Button>
                )}
                <Button size="sm" variant={copied ? 'secondary' : 'outline'} onClick={copySnippet}>
                  {copied ? <><Check className="h-3.5 w-3.5 text-emerald-500" /> Copied!</> : <><Copy className="h-3.5 w-3.5" /> Copy</>}
                </Button>
              </div>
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
