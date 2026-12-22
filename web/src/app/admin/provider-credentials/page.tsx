'use client';

import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, Input, StatusBadge, useToast } from '@cloudbase/ui';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { apiRequest } from '../../../lib/api-client';

export default function AdminProviderCredentialsPage() {
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();
  const [providers, setProviders] = useState<any[]>([]);
  const [forms, setForms] = useState<Record<string, Record<string, string>>>({});
  const [unlockedFields, setUnlockedFields] = useState<Record<string, boolean>>({});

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
      setProviders(withMeta);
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
    try {
      await apiRequest(`/admin/providers/${code}/credentials`, {
        method: 'PUT',
        body: { label: 'default', credentials: forms[code] ?? {} },
      });
      notify({ tone: 'success', title: 'Encrypted credentials saved', description: `${code} credentials encrypted with AES-256-GCM.` });
      setForms((prev) => ({ ...prev, [code]: {} }));
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Credential update failed', description: (err as Error).message });
    }
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Provider Credentials (Write-Only)</h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
            Super-Admin protected. Secrets are encrypted at rest with AES-256-GCM and are never returned to any browser client.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {providers.map((p) => {
            const fields = [...(p.requiredCredentialFields ?? []), ...(p.optionalCredentialFields ?? [])];
            return (
              <Card key={p.code}>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="flex items-center gap-2"><Lock className="h-4 w-4 text-[#3978F6]" /> {p.name}</CardTitle>
                  <StatusBadge status={p.credMeta?.configured ? 'ACTIVE' : 'AWAITING_CREDENTIALS'} label={p.credMeta?.configured ? 'Configured' : 'Awaiting Credentials'} />
                </CardHeader>
                <CardContent>
                  <form onSubmit={(e) => save(p.code, e)} autoComplete="off" className="space-y-3 text-xs">
                    {fields.map((field: string) => {
                      const isSecret = /secret|token|key/i.test(field);
                      const fieldKey = `${p.code}:${field}`;
                      const inputId = `provider-cred-${p.code}-${field}`;
                      return (
                        <div key={field}>
                          <label htmlFor={inputId} className="mb-1 block font-mono text-[11px] text-slate-600 dark:text-[#A8B3C5]">
                            {field} {p.requiredCredentialFields?.includes(field) ? '*' : '(optional)'}
                          </label>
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
                            placeholder="Write-only (never displayed after save)"
                          />
                        </div>
                      );
                    })}
                    <Button type="submit" size="sm">Encrypt &amp; Save Credentials</Button>
                  </form>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </AdminShell>
  );
}
