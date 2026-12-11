'use client';

import React, { useEffect, useState } from 'react';
import { Button, Card, CardContent, CardHeader, CardTitle, Input, useToast } from '@cloudbase/ui';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { apiRequest } from '../../../lib/api-client';

export default function AdminSettingsPage() {
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();
  const [settings, setSettings] = useState<any[]>([]);
  const [key, setKey] = useState('');
  const [val, setVal] = useState('');
  const [desc, setDesc] = useState('');

  const load = async () => {
    if (!isAdmin) return;
    setSettings(await apiRequest<any[]>('/admin/settings').catch(() => []));
  };
  useEffect(() => {
    if (!isAdmin) return;
    load();
  }, [isAdmin]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let parsed: unknown = val;
      try { parsed = JSON.parse(val); } catch { /* keep string */ }
      await apiRequest(`/admin/settings/${encodeURIComponent(key)}`, { method: 'PUT', body: { value: parsed, description: desc } });
      notify({ tone: 'success', title: 'Setting saved' });
      setKey(''); setVal(''); setDesc('');
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Super-admin required or invalid value', description: (err as Error).message });
    }
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">System Settings</h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">Super-admin protected global configuration settings.</p>
        </div>
        <Card>
          <CardHeader><CardTitle>Upsert Setting</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={save} className="grid gap-3 sm:grid-cols-3">
              <Input required value={key} onChange={(e) => setKey(e.target.value)} placeholder="billing.annualDiscountPercentDefault" />
              <Input required value={val} onChange={(e) => setVal(e.target.value)} placeholder="17" />
              <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Description" />
              <div className="sm:col-span-3"><Button type="submit" size="sm">Save Setting (Super Admin)</Button></div>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="divide-y divide-slate-200 dark:divide-[#24344B] text-xs">
            {settings.map((s) => (
              <div key={s.key} className="flex items-center justify-between py-2.5 gap-4">
                <div>
                  <div className="font-mono font-medium">{s.key}</div>
                  {s.description && <div className="text-slate-500">{s.description}</div>}
                </div>
                <code className="rounded bg-slate-100 px-2 py-1 font-mono dark:bg-[#08111F]">{JSON.stringify(s.value)}</code>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
