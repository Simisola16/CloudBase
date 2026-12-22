'use client';

import React, { useEffect, useState } from 'react';
import { Bot, Plus, Send, Trash2 } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Textarea, useToast } from '@cloudbase/ui';
import { AdminShell, useAdminAccess } from '../../../components/admin-shell';
import { renderFormattedText } from '../../../components/chat-assistant';
import { apiRequest } from '../../../lib/api-client';

export default function AdminAssistantTrainingPage() {
  const { notify } = useToast();
  const { isAdmin } = useAdminAccess();
  const [data, setData] = useState<any>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Operations');
  const [keywords, setKeywords] = useState('');
  const [answer, setAnswer] = useState('');
  const [sourceHref, setSourceHref] = useState('/docs');
  const [testQuery, setTestQuery] = useState('');
  const [testResult, setTestResult] = useState<any>(null);

  const load = async () => {
    if (!isAdmin) return;
    try {
      setData(await apiRequest('/admin/assistant/knowledge'));
    } catch (err) {
      notify({ tone: 'error', title: 'Failed to load assistant knowledge', description: (err as Error).message });
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    load();
  }, [isAdmin]);

  const train = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/assistant/train', {
        method: 'POST',
        body: {
          title,
          category,
          keywords: keywords.split(',').map((k) => k.trim()).filter(Boolean),
          answer,
          sourceHref,
          sourceTitle: title,
        },
      });
      notify({ tone: 'success', title: 'Assistant trained', description: `"${title}" is immediately indexed and searchable.` });
      setTitle('');
      setKeywords('');
      setAnswer('');
      load();
    } catch (err) {
      notify({ tone: 'error', title: 'Training failed', description: (err as Error).message });
    }
  };

  const runTest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setTestResult(await apiRequest('/assistant/chat', { method: 'POST', body: { message: testQuery } }));
    } catch (err) {
      notify({ tone: 'error', title: 'Query test failed', description: (err as Error).message });
    }
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">AI Assistant Training Console</h1>
          <p className="text-xs text-slate-600 dark:text-[#A8B3C5]">
            Inspect the built-in Database Orbit knowledge corpus, train custom runbooks/FAQs persisted in PostgreSQL, and test live retrieval.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Card><CardContent><div className="text-xs text-slate-500">Built-In Trained Topics</div><div className="mt-1 text-2xl font-semibold">{data?.stats?.builtInCount ?? 16}</div></CardContent></Card>
          <Card><CardContent><div className="text-xs text-slate-500">Custom Admin-Trained Docs</div><div className="mt-1 text-2xl font-semibold">{data?.stats?.customCount ?? 0}</div></CardContent></Card>
          <Card><CardContent><div className="text-xs text-slate-500">Retrieval Engine</div><div className="mt-1 text-sm font-semibold text-[#3978F6]">BM25 + Live DB Grounding</div></CardContent></Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Plus className="h-4 w-4 text-[#3978F6]" /> Train New Knowledge Entry</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={train} className="space-y-3">
                <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Topic title (e.g. Dedicated VPC Peering Policy)" />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" />
                  <Input value={sourceHref} onChange={(e) => setSourceHref(e.target.value)} placeholder="/docs/security" />
                </div>
                <Input value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="Comma-separated trigger keywords (e.g. vpc, peering, private link)" />
                <Textarea required value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Authoritative answer returned to users…" />
                <Button type="submit" size="sm">Save &amp; Index Training Data</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Bot className="h-4 w-4 text-[#3978F6]" /> Test Live Retrieval</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={runTest} className="flex gap-2">
                <Input required value={testQuery} onChange={(e) => setTestQuery(e.target.value)} placeholder="Test a question against your trained assistant…" />
                <Button type="submit" size="md"><Send className="h-3.5 w-3.5" /></Button>
              </form>
              {testResult && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-2 dark:border-[#24344B] dark:bg-[#08111F]">
                  <div className="flex items-center justify-between">
                    <Badge tone="blue">Confidence: {Math.round((testResult.confidence ?? 0) * 100)}%</Badge>
                    <span className="font-mono text-[10px] text-slate-400">{testResult.mode}</span>
                  </div>
                  <div className="space-y-1 text-slate-700 dark:text-slate-300">
                    {renderFormattedText(String(testResult.reply ?? ''))}
                  </div>
                  {testResult.codeSnippet?.code && (
                    <pre className="overflow-x-auto rounded border border-slate-200 bg-slate-900 p-2.5 font-mono text-[11px] text-slate-100 dark:border-[#24344B]">
                      <code>{testResult.codeSnippet.code}</code>
                    </pre>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader><CardTitle>Custom Trained Entries ({data?.customDocs?.length ?? 0})</CardTitle></CardHeader>
          <CardContent className="divide-y divide-slate-200 dark:divide-[#24344B] text-xs">
            {(data?.customDocs ?? []).length === 0 ? (
              <p className="text-slate-500">No custom entries trained yet. Use the form above to add organization-specific Q&amp;A knowledge.</p>
            ) : (
              data.customDocs.map((doc: any) => (
                <div key={doc.id} className="flex items-start justify-between gap-4 py-3">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{doc.title} <Badge className="ml-1.5">{doc.category}</Badge></div>
                    <p className="mt-1 text-slate-600 dark:text-[#A8B3C5]">{doc.answer}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await apiRequest(`/admin/assistant/knowledge/${doc.id}`, { method: 'DELETE' });
                      notify({ tone: 'success', title: 'Training document removed' });
                      load();
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-500" />
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
