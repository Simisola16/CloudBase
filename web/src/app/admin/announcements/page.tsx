'use client';

import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Textarea, useToast } from '@cloudbase/ui';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { apiRequest } from '../../../lib/api-client';

export default function AdminAnnouncementsPage() {
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();
  const [items, setItems] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [severity, setSeverity] = useState('info');

  const load = async () => {
    if (!isAdmin) return;
    setItems(await apiRequest<any[]>('/admin/announcements').catch(() => []));
  };
  useEffect(() => {
    if (!isAdmin) return;
    load();
  }, [isAdmin]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/admin/announcements', { method: 'POST', body: { title, body, severity, isActive: true } });
    setTitle(''); setBody('');
    notify({ tone: 'success', title: 'Announcement published' });
    load();
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Platform Announcements</h1>
        <Card>
          <CardHeader><CardTitle>New Announcement</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={create} className="space-y-3">
              <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Announcement headline" />
              <Select value={severity} onChange={(e) => setSeverity(e.target.value)}>
                <option value="info">Info</option><option value="warning">Warning</option><option value="critical">Critical</option>
              </Select>
              <Textarea required value={body} onChange={(e) => setBody(e.target.value)} placeholder="Details…" />
              <Button type="submit" size="sm">Publish</Button>
            </form>
          </CardContent>
        </Card>
        <div className="space-y-3">
          {items.map((a) => (
            <Card key={a.id}>
              <CardContent className="flex items-start justify-between gap-4 text-xs">
                <div>
                  <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">{a.title} <Badge>{a.severity}</Badge></div>
                  <p className="mt-1 text-slate-600 dark:text-[#A8B3C5]">{a.body}</p>
                </div>
                <Button variant="ghost" size="sm" onClick={async () => { await apiRequest(`/admin/announcements/${a.id}`, { method: 'DELETE' }); load(); }}>
                  <Trash2 className="h-3.5 w-3.5 text-red-500" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
