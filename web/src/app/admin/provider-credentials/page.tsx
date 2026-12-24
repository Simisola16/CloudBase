'use client';

import React, { useEffect, useState } from 'react';
import { ChevronDown, Lock, PlugZap, Server } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, StatusBadge, useToast } from '@cloudbase/ui';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { apiRequest } from '../../../lib/api-client';

const FIELD_HINTS: Record<string, string> = {
  host: 'Server IP address or hostname (e.g. 198.51.100.42)',
  username: 'SSH username (e.g. root)',
  password: 'SSH password (required unless using privateKey)',
  privateKey: 'Optional OpenSSH / PEM private key (leave blank if using password)',
  sshPort: 'Optional SSH port (defaults to 22)',
  publicHost: 'Optional customer DNS hostname (e.g. us1.db.databaseorbit.com)',
  portRangeStart: 'Optional start port (defaults to 20000)',
  portRangeEnd: 'Optional end port (defaults to 29999)',
  backupDir: 'Optional backup path (defaults to /var/backups/database-orbit)',
};

export default function AdminProviderCredentialsPage() {
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();
  const [providers, setProviders] = useState<any[]>([]);
  const [forms, setForms] = useState<Record<string, Record<string, string>>>({});
  const [unlockedFields, setUnlockedFields] = useState<Record<string, boolean>>({});
  const [savingCode, setSavingCode] = useState<string | null>(null);
  const [testingCode, setTestingCode] = useState<string | null>(null);
  const [showLegacy, setShowLegacy] = useState(false);

  const load = async () => {
    if (!isAdmin) return;
    try {
      const list = await apiRequest<any[]>('/admin/providers');
      const withMeta = await Promise.all(
        list.map(async (p) => ({
          ...p,
          credMeta: await apiRequest(`/admin/providers/${p.code}/credentials`).catch(() => null),
        })),
      );
      setProviders(
        withMeta.sort((a, b) => {
          if (a.code === 'orbit-cloud') return -1;
          if (b.code === 'orbit-cloud') return 1;
          return a.name.localeCompare(b.name);
        }),
      );
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load credential metadata', description: (err as Error).message });
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    load();
  }, [isAdmin]);

  const setField = (code: string, field: string, value: string) => {
    setForms((prev) => ({ ...prev, [code]: { ...(prev[code] ?? {}), [field]: value } }));
  };

  const save = async (code: string, e: React.FormEvent) => {
    e.preventDefault();
    setSavingCode(code);
    try {
      await apiRequest(`/admin/providers/${code}/credentials`, {
        method: 'PUT',
        body: { label: 'default', credentials: forms[code] ?? {} },
      });
      notify({
        tone: 'success',
        title: 'Encrypted credentials saved',
        description: `Server credentials encrypted with AES-256-GCM. Click Test Connection to verify live access.`,
      });
      setForms((prev) => ({ ...prev, [code]: {} }));
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Credential update failed', description: (err as Error).message });
    } finally {
      setSavingCode(null);
    }
  };

  const testConnection = async (code: string) => {
    setTestingCode(code);
    try {
      const res = await apiRequest<{ status: string; latencyMs?: number; message?: string }>(
        `/admin/providers/${code}/test`,
        { method: 'POST' },
      );
      notify({
        tone: res.status === 'HEALTHY' ? 'success' : 'error',
        title: `${res.status}`,
        description: res.message || (res.latencyMs ? `Verified live in ${res.latencyMs}ms` : undefined),
      });
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Connection test failed', description: (err as Error).message });
    } finally {
      setTestingCode(null);
    }
  };

  const primaryProviders = providers.filter((p) => p.code === 'orbit-cloud');
  const legacyProviders = providers.filter((p) => p.code !== 'orbit-cloud');

  const renderCard = (p: any, isPrimary: boolean) => {
    const fields = [...(p.requiredCredentialFields ?? []), ...(p.optionalCredentialFields ?? [])];
    return (
      <Card key={p.code} className={isPrimary ? 'border-[#3978F6]/60 md:col-span-2' : undefined}>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            {isPrimary ? <Server className="h-4 w-4 text-[#3978F6]" /> : <Lock className="h-4 w-4 text-[#3978F6]" />}
            <span>{p.name}</span>
            {isPrimary && <Badge tone="blue">Primary Server Node</Badge>}
          </CardTitle>
          <StatusBadge
            status={p.credMeta?.configured ? 'ACTIVE' : 'AWAITING_CREDENTIALS'}
            label={p.credMeta?.configured ? 'Configured' : 'Awaiting Credentials'}
          />
        </CardHeader>
        <CardContent className="space-y-4">
          {isPrimary && (
            <div className="rounded-lg border border-[#3978F6]/30 bg-[#3978F6]/5 px-3.5 py-2.5 text-xs text-slate-700 dark:text-[#C8D5E8]">
              Connect your dedicated Linux server by entering its IP (<code className="font-mono">host</code>), SSH{' '}
              <code className="font-mono">username</code> (e.g. <code className="font-mono">root</code>), and SSH{' '}
              <code className="font-mono">password</code> (or <code className="font-mono">privateKey</code>). Once saved, click{' '}
              <strong>Test Connection</strong> to verify Docker is ready to provision PostgreSQL, MySQL, and MongoDB instances.
            </div>
          )}

          {p.credMeta?.lastTestedAt && (
            <div className="text-[11px] text-slate-500 dark:text-[#A8B3C5]">
              Last health check: <strong className="text-slate-900 dark:text-white">{p.credMeta.lastTestStatus ?? p.healthStatus}</strong>{' '}
              ({new Date(p.credMeta.lastTestedAt).toLocaleString()})
              {p.credMeta.lastTestError && (
                <div className="mt-0.5 text-red-500">{p.credMeta.lastTestError}</div>
              )}
            </div>
          )}

          <form onSubmit={(e) => save(p.code, e)} autoComplete="off" className="space-y-3 text-xs">
            <div className={isPrimary ? 'grid gap-3 sm:grid-cols-2' : 'space-y-3'}>
              {fields.map((field: string) => {
                const isSecret = /secret|token|key|password/i.test(field);
                const isMultilineKey = field === 'privateKey';
                const fieldKey = `${p.code}:${field}`;
                const inputId = `provider-cred-${p.code}-${field}`;
                const placeholder = FIELD_HINTS[field] ?? 'Write-only (never displayed after save)';
                return (
                  <div key={field} className={isMultilineKey && isPrimary ? 'sm:col-span-2' : undefined}>
                    <label htmlFor={inputId} className="mb-1 block font-mono text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                      {field} {p.requiredCredentialFields?.includes(field) ? '*' : '(optional)'}
                    </label>
                    {isMultilineKey ? (
                      <textarea
                        id={inputId}
                        name={`cb_provider_cred_${p.code}_${field}`}
                        rows={3}
                        autoComplete="off"
                        spellCheck={false}
                        data-lpignore="true"
                        data-1p-ignore="true"
                        readOnly={!unlockedFields[fieldKey]}
                        onPointerDown={() => setUnlockedFields((prev) => (prev[fieldKey] ? prev : { ...prev, [fieldKey]: true }))}
                        onFocus={() => setUnlockedFields((prev) => (prev[fieldKey] ? prev : { ...prev, [fieldKey]: true }))}
                        value={forms[p.code]?.[field] ?? ''}
                        onChange={(e) => setField(p.code, field, e.target.value)}
                        placeholder={placeholder}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#3978F6] focus:outline-none dark:border-[#24344B] dark:bg-[#08111F] dark:text-white dark:placeholder:text-slate-500"
                      />
                    ) : (
                      <Input
                        id={inputId}
                        name={`cb_provider_cred_${p.code}_${field}`}
                        type={isSecret ? 'password' : 'text'}
                        autoComplete={isSecret ? 'new-password' : 'off'}
                        spellCheck={false}
                        data-lpignore="true"
                        data-1p-ignore="true"
                        data-form-type="other"
                        readOnly={!unlockedFields[fieldKey]}
                        onPointerDown={() => setUnlockedFields((prev) => (prev[fieldKey] ? prev : { ...prev, [fieldKey]: true }))}
                        onFocus={() => setUnlockedFields((prev) => (prev[fieldKey] ? prev : { ...prev, [fieldKey]: true }))}
                        value={forms[p.code]?.[field] ?? ''}
                        onChange={(e) => setField(p.code, field, e.target.value)}
                        placeholder={placeholder}
                      />
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button type="submit" size="sm" loading={savingCode === p.code}>
                Encrypt &amp; Save Credentials
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={testingCode === p.code}
                onClick={() => testConnection(p.code)}
              >
                <PlugZap className="h-3.5 w-3.5" /> Test Connection
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    );
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Server &amp; Infrastructure Credentials</h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
            Super-Admin protected. Secrets are encrypted at rest with AES-256-GCM and are never returned to any browser client.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {primaryProviders.map((p) => renderCard(p, true))}
        </div>

        {legacyProviders.length > 0 && (
          <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-[#24344B]">
            <button
              type="button"
              onClick={() => setShowLegacy((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-[#A8B3C5] dark:hover:text-white"
            >
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showLegacy ? 'rotate-180' : ''}`} />
              {showLegacy ? 'Hide' : 'Show'} optional external cloud connectors ({legacyProviders.length})
            </button>
            {showLegacy && (
              <div className="grid gap-5 md:grid-cols-2">
                {legacyProviders.map((p) => renderCard(p, false))}
              </div>
            )}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
